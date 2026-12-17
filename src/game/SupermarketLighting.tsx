import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { QualityPreset } from '../state/gameTypes';
import { environmentTelemetry } from './WeatherSystem';

interface SupermarketLightingProps {
  quality: QualityPreset;
}

export const SupermarketLighting: React.FC<SupermarketLightingProps> = ({ quality }) => {
  const shadowSize =
    quality === 'ULTRA' ? 2048 : quality === 'HIGH' ? 1536 : quality === 'MEDIUM' ? 1024 : 512;
  const enableShadows = quality !== 'LOW';

  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const interiorDirRef = useRef<THREE.DirectionalLight>(null);
  const pointRefs = useRef<THREE.PointLight[]>([]);

  useFrame(() => {
    if (hemiRef.current) {
      hemiRef.current.color.copy(environmentTelemetry.hemiSkyColor);
      hemiRef.current.intensity = environmentTelemetry.hemiIntensity;
    }
    if (ambientRef.current) {
      ambientRef.current.intensity = environmentTelemetry.ambientIntensity;
    }
    if (keyLightRef.current) {
      keyLightRef.current.position.copy(environmentTelemetry.sunKeyPos);
      keyLightRef.current.color.copy(environmentTelemetry.keyLightColor);
      keyLightRef.current.intensity = environmentTelemetry.keyLightIntensity;
    }
    const boost = environmentTelemetry.interiorBoost;
    if (interiorDirRef.current) {
      interiorDirRef.current.intensity = 0.78 * boost;
    }
    const baseIntensities = [13, 13, 14, 13, 11, 10];
    for (let i = 0; i < pointRefs.current.length; i++) {
      const pl = pointRefs.current[i];
      if (pl) pl.intensity = (baseIntensities[i] ?? 12) * boost;
    }
  });

  return (
    <>
      {/* Balanced hemisphere sky/floor bounce driven smoothly by WeatherSystem */}
      <hemisphereLight ref={hemiRef} args={['#f8fbff', '#b2a898', 0.92]} />
      <ambientLight ref={ambientRef} intensity={0.34} color="#fffdf8" />

      {/* Main celestial key light (Sun or Moon) entering storefront & casting consistent shadows */}
      <directionalLight
        ref={keyLightRef}
        position={[14, 28, 22]}
        intensity={1.55}
        color="#fffaf0"
        castShadow={enableShadows}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-near={1}
        shadow-camera-far={95}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={42}
        shadow-camera-bottom={-28}
        shadow-bias={-0.00035}
      />

      {/* Interior overhead illumination (stays bright & welcoming at night!) */}
      <directionalLight ref={interiorDirRef} position={[-10, 16, -12]} intensity={0.78} color="#eef5ff" />

      {quality !== 'LOW' && (
        <>
          <pointLight
            ref={(el) => {
              if (el) pointRefs.current[0] = el;
            }}
            position={[-13.5, 4.3, 6.5]}
            intensity={13}
            distance={17}
            decay={2}
            color="#ffedd5"
          />
          <pointLight
            ref={(el) => {
              if (el) pointRefs.current[1] = el;
            }}
            position={[14.5, 4.3, 6.5]}
            intensity={13}
            distance={17}
            decay={2}
            color="#fde68a"
          />
          <pointLight
            ref={(el) => {
              if (el) pointRefs.current[2] = el;
            }}
            position={[2.2, 4.3, 12.6]}
            intensity={14}
            distance={17}
            decay={2}
            color="#f8fbff"
          />
          <pointLight
            ref={(el) => {
              if (el) pointRefs.current[3] = el;
            }}
            position={[0, 4.5, -6.5]}
            intensity={13}
            distance={22}
            decay={2}
            color="#fffdf7"
          />
          {(quality === 'HIGH' || quality === 'ULTRA') && (
            <>
              <pointLight
                ref={(el) => {
                  if (el) pointRefs.current[4] = el;
                }}
                position={[-16.5, 3.8, -8]}
                intensity={11}
                distance={16}
                decay={2}
                color="#dbeafe"
              />
              <pointLight
                ref={(el) => {
                  if (el) pointRefs.current[5] = el;
                }}
                position={[16.5, 3.8, -8]}
                intensity={10}
                distance={16}
                decay={2}
                color="#e0f2fe"
              />
            </>
          )}
        </>
      )}

      {(quality === 'HIGH' || quality === 'ULTRA') && (
        <ContactShadows
          position={[0, 0.003, 0]}
          opacity={quality === 'ULTRA' ? 0.28 : 0.22}
          scale={48}
          blur={2.0}
          far={2.6}
          resolution={quality === 'ULTRA' ? 512 : 256}
          frames={1}
        />
      )}

      <Environment resolution={quality === 'ULTRA' ? 256 : 128} frames={1}>
        <group rotation={[-Math.PI / 3, 0, 0]}>
          <Lightformer form="rect" intensity={2.5} color="#ffffff" scale={[26, 7, 1]} position={[0, 10, 0]} />
          <Lightformer
            form="rect"
            intensity={1.7}
            color="#e6f2ff"
            scale={[20, 5, 1]}
            position={[-15, 6, 4]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#fff3dc"
            scale={[20, 5, 1]}
            position={[15, 6, -4]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.95}
            color="#cbd5e1"
            scale={[34, 34, 1]}
            position={[0, -5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </group>
      </Environment>
    </>
  );
};
