import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import { QualityPreset, TimeOfDay, WeatherCondition } from '../state/gameTypes';
import { gameAudio } from './GameAudio';
import { gameRefs } from './gameRefs';
import {
  getMoonTexture,
  getRadialGlowTexture,
  getSoftCloudTexture,
} from './ProceduralTextures';

const RAIN_COUNT_MAP: Record<QualityPreset, number> = {
  LOW: 180,
  MEDIUM: 440,
  HIGH: 780,
  ULTRA: 1120,
};

const SPLASH_COUNT_MAP: Record<QualityPreset, number> = {
  LOW: 0,
  MEDIUM: 40,
  HIGH: 95,
  ULTRA: 150,
};

const TIME_PHASE_TARGETS: Record<TimeOfDay, number> = {
  night: 0.03,
  morning: 0.275,
  afternoon: 0.5,
  evening: 0.728,
};

const WEATHER_PARAMS: Record<
  WeatherCondition,
  { cloudCover: number; cloudDarkness: number; rain: number; fogDensity: number }
> = {
  sunny: { cloudCover: 0.16, cloudDarkness: 0.0, rain: 0.0, fogDensity: 0.0 },
  cloudy: { cloudCover: 0.7, cloudDarkness: 0.28, rain: 0.0, fogDensity: 0.28 },
  light_rain: { cloudCover: 0.85, cloudDarkness: 0.48, rain: 0.44, fogDensity: 0.48 },
  heavy_rain: { cloudCover: 0.96, cloudDarkness: 0.74, rain: 0.85, fogDensity: 0.74 },
  stormy: { cloudCover: 1.0, cloudDarkness: 0.92, rain: 1.0, fogDensity: 0.9 },
};

/**
 * Shared 60fps environmental telemetry read cleanly by SupermarketLighting, ParkingLot,
 * and SupermarketEnvironment without triggering React re-renders every frame.
 */
export const environmentTelemetry = {
  solarPhase: 0.5, // 0..1 daily cycle (0.25 sunrise, 0.5 noon, 0.75 sunset, 0 midnight)
  sunElevation: 0.9,
  dayFactor: 1.0,
  nightFactor: 0.0,
  twilightFactor: 0.0,
  cloudCover: 0.16,
  cloudDarkness: 0.0,
  rainIntensity: 0.0,
  wetness: 0.0,
  lightningFlash: 0.0,
  sunDir: new THREE.Vector3(0.35, 0.85, 0.38).normalize(),
  moonDir: new THREE.Vector3(-0.35, -0.85, 0.38).normalize(),
  sunKeyPos: new THREE.Vector3(14, 28, 22),
  keyLightColor: new THREE.Color('#fffaf0'),
  keyLightIntensity: 1.55,
  hemiSkyColor: new THREE.Color('#f8fbff'),
  hemiIntensity: 0.92,
  ambientIntensity: 0.34,
  interiorBoost: 1.0,
  fogColor: new THREE.Color('#9ecdf5'),
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function wrapPhaseDelta(from: number, to: number): number {
  let d = to - from;
  while (d > 0.5) d -= 1;
  while (d < -0.5) d += 1;
  return d;
}

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uTwilightColor;
  uniform float uTwilight;
  uniform float uSunGlow;
  uniform float uLightning;

  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.15, 1.0);
    float up = clamp(h, 0.0, 1.0);

    vec3 col = mix(uHorizonColor, uMidColor, pow(up, 0.42));
    col = mix(col, uZenithColor, pow(up, 1.15));

    // Warm sunrise/sunset horizon atmospheric scatter
    float sunAlign = max(dot(dir, normalize(uSunDir)), 0.0);
    float horizonBand = exp(-max(h, 0.0) * 6.5);
    col += uTwilightColor * uTwilight * horizonBand * (0.45 + 0.65 * pow(sunAlign, 2.0));

    // Subtle realistic solar aureole & Mie forward scatter
    float aureole = pow(sunAlign, 18.0) * 0.36 + pow(sunAlign, 4.0) * 0.10;
    col += uTwilightColor * aureole * uSunGlow;

    // Storm sky sheet lightning illumination
    col += vec3(0.75, 0.85, 1.0) * uLightning * (0.35 + 0.65 * pow(up, 0.6));

    // Below-horizon earth shadow
    if (h < 0.0) {
      col = mix(uHorizonColor * 0.72, uHorizonColor * 0.32, smoothstep(0.0, -0.15, h));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const STARS_VERTEX_SHADER = `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uOpacity;
  varying float vTwinkle;
  varying vec3 vColor;

  void main() {
    vColor = aColor;
    vTwinkle = (0.62 + 0.38 * sin(uTime * 1.9 + aPhase)) * uOpacity;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (260.0 / max(10.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STARS_FRAGMENT_SHADER = `
  varying float vTwinkle;
  varying vec3 vColor;

  void main() {
    if (vTwinkle <= 0.01) discard;
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, d);
    gl_FragColor = vec4(vColor, soft * vTwinkle);
  }
`;

function spawnOutdoorDropPos(): { x: number; z: number } {
  // Choose front parking apron (85% probability) or visible side lanes outside walls (15%)
  if (Math.random() < 0.85) {
    return {
      x: (Math.random() - 0.5) * 68,
      z: 20.8 + Math.random() * 35.0,
    };
  }
  const side = Math.random() < 0.5 ? -1 : 1;
  return {
    x: side * (21.2 + Math.random() * 12.0),
    z: -16 + Math.random() * 36.0,
  };
}

function isInsideSupermarketRoof(x: number, z: number): boolean {
  return x >= -20.5 && x <= 20.5 && z >= -24.5 && z <= 20.6;
}

const WEATHER_SCHEDULE: Array<{ cond: WeatherCondition; minSec: number; maxSec: number }> = [
  { cond: 'sunny', minSec: 45, maxSec: 75 },
  { cond: 'cloudy', minSec: 18, maxSec: 28 },
  { cond: 'light_rain', minSec: 24, maxSec: 36 },
  { cond: 'heavy_rain', minSec: 18, maxSec: 28 },
  { cond: 'stormy', minSec: 16, maxSec: 24 },
  { cond: 'light_rain', minSec: 14, maxSec: 22 },
  { cond: 'cloudy', minSec: 16, maxSec: 26 },
];

// Color scratch palette to ensure zero per-frame Color allocations
const _dayZenith = new THREE.Color('#1d6ec9');
const _dayMid = new THREE.Color('#5da9e9');
const _dayHorizon = new THREE.Color('#bde0fe');
const _twilightZenith = new THREE.Color('#1e2956');
const _twilightMid = new THREE.Color('#6b4d77');
const _twilightHorizon = new THREE.Color('#f4935c');
const _nightZenith = new THREE.Color('#040814');
const _nightMid = new THREE.Color('#0a152e');
const _nightHorizon = new THREE.Color('#152442');
const _overcastColor = new THREE.Color('#475569');
const _stormSkyTint = new THREE.Color('#1f2937');
const _zenithCol = new THREE.Color();
const _midCol = new THREE.Color();
const _horizonCol = new THREE.Color();
const _sunTint = new THREE.Color();
const _cloudTint = new THREE.Color();

export const WeatherAndTimeSystem: React.FC = () => {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const autoWeatherCycle = useGameStore((s) => s.autoWeatherCycle);
  const autoDayNightCycle = useGameStore((s) => s.autoDayNightCycle);
  const quality = useGameStore((s) => s.settings.quality);

  const skyMatRef = useRef<THREE.ShaderMaterial>(null);
  const starMatRef = useRef<THREE.ShaderMaterial>(null);
  const starsPointsRef = useRef<THREE.Points>(null);
  const sunGroupRef = useRef<THREE.Group>(null);
  const sunDiscMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sunGlowMatRef = useRef<THREE.SpriteMaterial>(null);
  const moonGroupRef = useRef<THREE.Group>(null);
  const moonDiscMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const moonGlowMatRef = useRef<THREE.SpriteMaterial>(null);
  const cloudsGroupRef = useRef<THREE.Group>(null);
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const splashRef = useRef<THREE.InstancedMesh>(null);
  const lightningLightRef = useRef<THREE.PointLight>(null);

  const weatherTimerRef = useRef(50);
  const scheduleIndexRef = useRef(0);
  const lightningTimerRef = useRef(4.5);
  const lastAudioSyncRef = useRef(0);

  const moonTex = useMemo(() => getMoonTexture(), []);
  const sunGlowTex = useMemo(
    () => getRadialGlowTexture('sun', 'rgba(255,250,232,0.9)', 'rgba(255,214,130,0.32)'),
    []
  );
  const moonGlowTex = useMemo(
    () => getRadialGlowTexture('moon', 'rgba(226,232,240,0.5)', 'rgba(148,163,184,0.14)'),
    []
  );
  const cloudTex = useMemo(() => getSoftCloudTexture(), []);

  const skyUniforms = useMemo(
    () => ({
      uZenithColor: { value: new THREE.Color('#1d6ec9') },
      uMidColor: { value: new THREE.Color('#5da9e9') },
      uHorizonColor: { value: new THREE.Color('#bde0fe') },
      uSunDir: { value: new THREE.Vector3(0.3, 0.85, 0.4).normalize() },
      uTwilightColor: { value: new THREE.Color('#ffaa5b') },
      uTwilight: { value: 0.0 },
      uSunGlow: { value: 1.0 },
      uLightning: { value: 0.0 },
    }),
    []
  );

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    }),
    []
  );

  const starGeo = useMemo(() => {
    const count = 1500;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const palette = [
      [1.0, 1.0, 1.0],
      [0.82, 0.9, 1.0],
      [1.0, 0.93, 0.82],
      [0.75, 0.85, 1.0],
    ];
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.06 + Math.random() * 0.94); // upper hemisphere only
      const r = 144;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      sizes[i] = 0.85 + Math.pow(Math.random(), 2.2) * 2.4;
      phases[i] = Math.random() * Math.PI * 2;
      const c = palette[i % palette.length];
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    return g;
  }, []);

  const cloudSpecs = useMemo(() => {
    const arr: Array<{
      x: number;
      y: number;
      z: number;
      scaleX: number;
      scaleY: number;
      speed: number;
      threshold: number;
    }> = [];
    for (let i = 0; i < 20; i++) {
      const angle = ((i + 0.3) / 20) * Math.PI * 1.3 - Math.PI * 0.15;
      const dist = 54 + (i % 4) * 16;
      arr.push({
        x: Math.cos(angle) * dist * 1.15 - 10,
        y: 23 + (i % 5) * 3.6,
        z: 24 + Math.sin(angle) * dist * 0.72,
        scaleX: 22 + (i % 4) * 9,
        scaleY: 11 + (i % 3) * 4.5,
        speed: 0.45 + (i % 5) * 0.16,
        threshold: (i % 10) / 11,
      });
    }
    return arr;
  }, []);

  const maxRain = RAIN_COUNT_MAP[quality];
  const rainDrops = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; speed: number; len: number }> = [];
    for (let i = 0; i < 1120; i++) {
      const pt = spawnOutdoorDropPos();
      arr.push({
        x: pt.x,
        y: Math.random() * 18,
        z: pt.z,
        speed: 14.5 + Math.random() * 6.5,
        len: 0.68 + Math.random() * 0.45,
      });
    }
    return arr;
  }, []);

  const maxSplashes = SPLASH_COUNT_MAP[quality];
  const splashes = useMemo(() => {
    const arr: Array<{ x: number; z: number; phase: number; speed: number }> = [];
    for (let i = 0; i < 150; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 48,
        z: 21.2 + Math.random() * 31.0,
        phase: Math.random(),
        speed: 2.2 + Math.random() * 1.6,
      });
    }
    return arr;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const idx = WEATHER_SCHEDULE.findIndex((s) => s.cond === weather);
    if (idx !== -1) {
      scheduleIndexRef.current = idx;
      const entry = WEATHER_SCHEDULE[idx];
      weatherTimerRef.current =
        entry.minSec + Math.random() * (entry.maxSec - entry.minSec);
    }
    lightningTimerRef.current = 3.5 + Math.random() * 5.0;
  }, [weather]);

  useFrame((state, rawDelta) => {
    const store = useGameStore.getState();
    if (store.screen === 'paused') return;
    const delta = Math.min(rawDelta, 0.05);

    // 1. Natural occasional weather cycle
    if (autoWeatherCycle && store.screen === 'playing') {
      weatherTimerRef.current -= delta;
      if (weatherTimerRef.current <= 0) {
        scheduleIndexRef.current = (scheduleIndexRef.current + 1) % WEATHER_SCHEDULE.length;
        const nextEntry = WEATHER_SCHEDULE[scheduleIndexRef.current];
        weatherTimerRef.current =
          nextEntry.minSec + Math.random() * (nextEntry.maxSec - nextEntry.minSec);
        if (nextEntry.cond !== store.weather) {
          store.setWeather(nextEntry.cond);
        }
      }
    }

    // 2. Continuous Solar / Lunar Phase progression or smooth preset glide
    if (autoDayNightCycle && store.screen === 'playing') {
      environmentTelemetry.solarPhase = (environmentTelemetry.solarPhase + delta * 0.0042) % 1;
      const p = environmentTelemetry.solarPhase;
      const autoTod: TimeOfDay =
        p >= 0.21 && p < 0.36
          ? 'morning'
          : p >= 0.36 && p < 0.66
            ? 'afternoon'
            : p >= 0.66 && p < 0.81
              ? 'evening'
              : 'night';
      if (autoTod !== store.timeOfDay) {
        store.setTimeOfDay(autoTod);
      }
    } else {
      const targetPhase = TIME_PHASE_TARGETS[timeOfDay];
      const phaseDiff = wrapPhaseDelta(environmentTelemetry.solarPhase, targetPhase);
      if (Math.abs(phaseDiff) > 0.0005) {
        const step = Math.sign(phaseDiff) * Math.min(Math.abs(phaseDiff), delta * 0.14);
        environmentTelemetry.solarPhase = (environmentTelemetry.solarPhase + step + 1) % 1;
      }
    }

    const solarAngle = (environmentTelemetry.solarPhase - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(solarAngle);
    environmentTelemetry.sunElevation = sunElev;
    environmentTelemetry.sunDir.set(Math.cos(solarAngle) * 0.88, sunElev, 0.42).normalize();
    environmentTelemetry.moonDir.set(-Math.cos(solarAngle) * 0.82, -sunElev, 0.46).normalize();

    const dayFactor = smoothstep(-0.08, 0.22, sunElev);
    const nightFactor = smoothstep(0.08, -0.18, sunElev);
    const twilightFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.04) / 0.24, 0, 1);
    environmentTelemetry.dayFactor = dayFactor;
    environmentTelemetry.nightFactor = nightFactor;
    environmentTelemetry.twilightFactor = twilightFactor;

    // 3. Gradual weather blending: clouds appear before rain starts, rain stops before sky clears
    const targetW = WEATHER_PARAMS[weather] || WEATHER_PARAMS.sunny;
    const cloudLerpRate = targetW.cloudCover > environmentTelemetry.cloudCover ? 0.28 : 0.18;
    environmentTelemetry.cloudCover = THREE.MathUtils.lerp(
      environmentTelemetry.cloudCover,
      targetW.cloudCover,
      Math.min(1, delta * cloudLerpRate)
    );
    environmentTelemetry.cloudDarkness = THREE.MathUtils.lerp(
      environmentTelemetry.cloudDarkness,
      targetW.cloudDarkness,
      Math.min(1, delta * 0.25)
    );

    const cloudGate = smoothstep(0.45, 0.78, environmentTelemetry.cloudCover);
    const effectiveTargetRain = targetW.rain > 0 ? targetW.rain * cloudGate : 0;
    const rainLerpRate = effectiveTargetRain > environmentTelemetry.rainIntensity ? 0.32 : 0.45;
    environmentTelemetry.rainIntensity = THREE.MathUtils.lerp(
      environmentTelemetry.rainIntensity,
      effectiveTargetRain,
      Math.min(1, delta * rainLerpRate)
    );

    const targetWet = environmentTelemetry.rainIntensity > 0.1 ? Math.min(1, 0.45 + environmentTelemetry.rainIntensity * 0.6) : 0;
    const wetRate = targetWet > environmentTelemetry.wetness ? 0.18 : 0.045;
    environmentTelemetry.wetness = THREE.MathUtils.lerp(
      environmentTelemetry.wetness,
      targetWet,
      Math.min(1, delta * wetRate)
    );

    // 4. Lightning & thunder during stormy conditions
    if (weather === 'stormy' && environmentTelemetry.rainIntensity > 0.65) {
      lightningTimerRef.current -= delta;
      if (lightningTimerRef.current <= 0) {
        environmentTelemetry.lightningFlash = 1.0;
        lightningTimerRef.current = 4.5 + Math.random() * 6.5;
        gameAudio.playThunder();
      } else {
        environmentTelemetry.lightningFlash = THREE.MathUtils.lerp(
          environmentTelemetry.lightningFlash,
          0,
          Math.min(1, delta * 8.5)
        );
      }
    } else {
      environmentTelemetry.lightningFlash = 0;
    }

    if (lightningLightRef.current) {
      lightningLightRef.current.intensity = environmentTelemetry.lightningFlash * 55;
    }

    // 5. Compute harmonized sky palette & directional lighting
    _zenithCol.copy(_nightZenith).lerp(_dayZenith, dayFactor).lerp(_twilightZenith, twilightFactor * 0.65);
    _midCol.copy(_nightMid).lerp(_dayMid, dayFactor).lerp(_twilightMid, twilightFactor * 0.68);
    _horizonCol.copy(_nightHorizon).lerp(_dayHorizon, dayFactor).lerp(_twilightHorizon, twilightFactor * 0.85);

    const overcastMix = environmentTelemetry.cloudDarkness * (0.45 + 0.55 * dayFactor);
    _zenithCol.lerp(_overcastColor, overcastMix * 0.72).lerp(_stormSkyTint, environmentTelemetry.cloudDarkness * 0.35);
    _midCol.lerp(_overcastColor, overcastMix * 0.68).lerp(_stormSkyTint, environmentTelemetry.cloudDarkness * 0.3);
    _horizonCol.lerp(_overcastColor, overcastMix * 0.55).lerp(_stormSkyTint, environmentTelemetry.cloudDarkness * 0.25);

    environmentTelemetry.fogColor.copy(_horizonCol).lerp(_midCol, 0.35);

    if (skyMatRef.current) {
      skyUniforms.uZenithColor.value.copy(_zenithCol);
      skyUniforms.uMidColor.value.copy(_midCol);
      skyUniforms.uHorizonColor.value.copy(_horizonCol);
      skyUniforms.uSunDir.value.copy(environmentTelemetry.sunDir);
      _sunTint.set('#ffedd5').lerp(new THREE.Color('#ff8a3d'), twilightFactor * 0.85);
      skyUniforms.uTwilightColor.value.copy(_sunTint);
      skyUniforms.uTwilight.value = twilightFactor * (1 - environmentTelemetry.cloudDarkness * 0.7);
      skyUniforms.uSunGlow.value =
        dayFactor * (1 - environmentTelemetry.cloudDarkness * 0.85) * smoothstep(-0.04, 0.14, sunElev);
      skyUniforms.uLightning.value = environmentTelemetry.lightningFlash;
    }

    // Scene background & atmospheric fog
    if (state.scene.background instanceof THREE.Color) {
      state.scene.background.copy(environmentTelemetry.fogColor);
    }
    if (state.scene.fog && state.scene.fog instanceof THREE.Fog) {
      state.scene.fog.color.copy(environmentTelemetry.fogColor);
      state.scene.fog.near = 44 - environmentTelemetry.rainIntensity * 14;
      state.scene.fog.far = 135 - environmentTelemetry.rainIntensity * 45;
    }

    // Key directional sunlight / moonlight position & intensity
    const useMoonKey = sunElev < -0.02;
    const activeDir = useMoonKey ? environmentTelemetry.moonDir : environmentTelemetry.sunDir;
    environmentTelemetry.sunKeyPos.set(
      activeDir.x * 36,
      Math.max(10, Math.abs(activeDir.y) * 36),
      Math.max(16, activeDir.z * 38)
    );

    const weatherDim = 1 - environmentTelemetry.cloudDarkness * 0.56;
    if (useMoonKey) {
      environmentTelemetry.keyLightColor.set('#93c5fd');
      environmentTelemetry.keyLightIntensity = 0.28 + 0.18 * nightFactor * (1 - environmentTelemetry.cloudDarkness * 0.5);
    } else {
      environmentTelemetry.keyLightColor
        .set('#fff9ee')
        .lerp(new THREE.Color('#ffab6e'), twilightFactor * 0.78);
      environmentTelemetry.keyLightIntensity = (0.65 + 0.95 * dayFactor) * weatherDim;
    }
    environmentTelemetry.hemiSkyColor
      .copy(_nightMid)
      .lerp(new THREE.Color('#f0f7ff'), dayFactor)
      .lerp(new THREE.Color('#fed7aa'), twilightFactor * 0.45);
    environmentTelemetry.hemiIntensity = (0.42 + 0.54 * dayFactor) * (1 - environmentTelemetry.cloudDarkness * 0.25);
    environmentTelemetry.ambientIntensity = 0.34 + 0.08 * nightFactor;
    environmentTelemetry.interiorBoost = 0.95 + 0.7 * nightFactor + twilightFactor * 0.3;

    // 6. Sun Visual Object
    if (sunGroupRef.current && sunDiscMatRef.current && sunGlowMatRef.current) {
      sunGroupRef.current.position.copy(environmentTelemetry.sunDir).multiplyScalar(134);
      const sunVis =
        smoothstep(-0.04, 0.08, sunElev) * (1 - environmentTelemetry.cloudDarkness * 0.88);
      sunGroupRef.current.visible = sunVis > 0.02;
      if (sunGroupRef.current.visible) {
        sunDiscMatRef.current.color.set('#fffef5').lerp(new THREE.Color('#ff9d47'), twilightFactor * 0.75);
        sunDiscMatRef.current.opacity = sunVis;
        sunGlowMatRef.current.color.copy(sunDiscMatRef.current.color);
        sunGlowMatRef.current.opacity = sunVis * 0.58;
      }
    }

    // 7. Moon & Starfield Visuals (visible dusk & night, strictly zero during bright daytime)
    if (moonGroupRef.current && moonDiscMatRef.current && moonGlowMatRef.current) {
      moonGroupRef.current.position.copy(environmentTelemetry.moonDir).multiplyScalar(136);
      const moonVis =
        nightFactor *
        smoothstep(-0.05, 0.14, environmentTelemetry.moonDir.y) *
        (1 - environmentTelemetry.cloudDarkness * 0.78);
      moonGroupRef.current.visible = moonVis > 0.02;
      if (moonGroupRef.current.visible) {
        moonDiscMatRef.current.opacity = moonVis;
        moonGlowMatRef.current.opacity = moonVis * 0.42;
      }
    }

    if (starMatRef.current && starsPointsRef.current) {
      const starVis = nightFactor * (1 - environmentTelemetry.cloudCover * 0.85);
      starsPointsRef.current.visible = starVis > 0.015;
      if (starsPointsRef.current.visible) {
        starUniforms.uTime.value = state.clock.elapsedTime;
        starUniforms.uOpacity.value = starVis;
        starsPointsRef.current.rotation.y += delta * 0.0025;
      }
    }

    // 8. Volumetric Cloud Sprites
    if (cloudsGroupRef.current) {
      _cloudTint
        .set('#ffffff')
        .lerp(new THREE.Color('#ffcaa0'), twilightFactor * 0.55)
        .lerp(new THREE.Color('#1e293b'), nightFactor * 0.78)
        .lerp(new THREE.Color('#475569'), environmentTelemetry.cloudDarkness * 0.85);
      const children = cloudsGroupRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const sp = children[i] as THREE.Sprite;
        const spec = cloudSpecs[i];
        sp.position.x += spec.speed * delta;
        if (sp.position.x > 88) sp.position.x = -88;
        const layerVis = THREE.MathUtils.clamp(
          (environmentTelemetry.cloudCover - spec.threshold * 0.65) * 1.9,
          0,
          0.86
        );
        sp.visible = layerVis > 0.02;
        if (sp.visible) {
          sp.material.color.copy(_cloudTint);
          sp.material.opacity = layerVis;
        }
      }
    }

    // 9. Outdoor-Only Rain Streaks (strictly excluded from supermarket interior)
    const activeDrops = Math.floor(maxRain * environmentTelemetry.rainIntensity);
    if (rainRef.current) {
      rainRef.current.visible = activeDrops > 0;
      if (activeDrops > 0) {
        rainRef.current.count = activeDrops;
        const windTilt = 0.06 + environmentTelemetry.rainIntensity * 0.1;
        const speedBoost = 0.8 + environmentTelemetry.rainIntensity * 0.45;
        for (let i = 0; i < activeDrops; i++) {
          const drop = rainDrops[i];
          drop.y -= drop.speed * speedBoost * delta;
          drop.x += windTilt * 3.8 * delta;
          if (drop.y < 0.08 || isInsideSupermarketRoof(drop.x, drop.z)) {
            const pt = spawnOutdoorDropPos();
            drop.x = pt.x;
            drop.z = pt.z;
            drop.y = 14 + Math.random() * 5;
          }
          dummy.position.set(drop.x, drop.y, drop.z);
          dummy.rotation.set(0, 0, windTilt);
          dummy.scale.set(1, drop.len, 1);
          dummy.updateMatrix();
          rainRef.current.setMatrixAt(i, dummy.matrix);
        }
        rainRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 10. Ground Rain Splashes (High/Ultra outdoor asphalt & plaza only)
    const activeSplashes = Math.floor(maxSplashes * environmentTelemetry.rainIntensity);
    if (splashRef.current) {
      splashRef.current.visible = activeSplashes > 0;
      if (activeSplashes > 0) {
        splashRef.current.count = activeSplashes;
        for (let i = 0; i < activeSplashes; i++) {
          const sp = splashes[i];
          sp.phase = (sp.phase + delta * sp.speed) % 1;
          const sc = 0.25 + sp.phase * 1.15;
          dummy.position.set(sp.x, 0.012, sp.z);
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.scale.set(sc, sc, 1);
          dummy.updateMatrix();
          splashRef.current.setMatrixAt(i, dummy.matrix);
        }
        splashRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 11. Spatial Rainfall Audio (~10Hz update)
    const now = performance.now();
    if (now - lastAudioSyncRef.current > 100) {
      lastAudioSyncRef.current = now;
      const playerOutdoors = gameRefs.playerPos.z > 20.0;
      gameAudio.updateRainAmbience(environmentTelemetry.rainIntensity, playerOutdoors);
    }
  });

  return (
    <group name="WeatherAndTime">
      <color attach="background" args={['#9ecdf5']} />
      <fog attach="fog" args={['#9ecdf5', 44, 135]} />

      {/* Dynamic Atmospheric Gradient Sky Dome */}
      <mesh frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[152, 32, 20]} />
        <shaderMaterial
          ref={skyMatRef}
          vertexShader={SKY_VERTEX_SHADER}
          fragmentShader={SKY_FRAGMENT_SHADER}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Realistic Daytime Sun & Subtle Corona */}
      <group ref={sunGroupRef}>
        <mesh renderOrder={-8}>
          <sphereGeometry args={[3.1, 20, 16]} />
          <meshBasicMaterial ref={sunDiscMatRef} color="#fffef5" transparent fog={false} />
        </mesh>
        <sprite scale={[24, 24, 1]} renderOrder={-7}>
          <spriteMaterial
            ref={sunGlowMatRef}
            map={sunGlowTex}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </sprite>
      </group>

      {/* Realistic Nighttime Moon & Glow */}
      <group ref={moonGroupRef} visible={false}>
        <sprite scale={[5.6, 5.6, 1]} renderOrder={-8}>
          <spriteMaterial ref={moonDiscMatRef} map={moonTex} transparent fog={false} />
        </sprite>
        <sprite scale={[16, 16, 1]} renderOrder={-7}>
          <spriteMaterial
            ref={moonGlowMatRef}
            map={moonGlowTex}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </sprite>
      </group>

      {/* Real 3D Twinkling Starfield (Night Only) */}
      <points ref={starsPointsRef} geometry={starGeo} frustumCulled={false} visible={false}>
        <shaderMaterial
          ref={starMatRef}
          vertexShader={STARS_VERTEX_SHADER}
          fragmentShader={STARS_FRAGMENT_SHADER}
          uniforms={starUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Layered Soft Volumetric Cloud Clusters */}
      <group ref={cloudsGroupRef}>
        {cloudSpecs.map((c, idx) => (
          <sprite
            key={`sky-cloud-${idx}`}
            position={[c.x, c.y, c.z]}
            scale={[c.scaleX, c.scaleY, 1]}
          >
            <spriteMaterial map={cloudTex} transparent opacity={0.4} depthWrite={false} />
          </sprite>
        ))}
      </group>

      {/* Instanced Animated Rain Streaks (Outside Supermarket Only) */}
      <instancedMesh ref={rainRef} args={[undefined, undefined, maxRain]} frustumCulled={false}>
        <boxGeometry args={[0.016, 0.52, 0.016]} />
        <meshBasicMaterial color="#dbeafe" transparent opacity={0.5} depthWrite={false} />
      </instancedMesh>

      {/* Instanced Ground Rain Ripples */}
      {maxSplashes > 0 && (
        <instancedMesh ref={splashRef} args={[undefined, undefined, maxSplashes]} frustumCulled={false}>
          <ringGeometry args={[0.05, 0.09, 10]} />
          <meshBasicMaterial
            color="#e0f2fe"
            transparent
            opacity={0.34}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </instancedMesh>
      )}

      {/* Storm lightning flash */}
      <pointLight ref={lightningLightRef} position={[0, 22, 34]} intensity={0} distance={80} color="#e0f2fe" />
    </group>
  );
};
