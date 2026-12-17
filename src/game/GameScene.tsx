import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { SupermarketLighting } from './SupermarketLighting';
import { SupermarketEnvironment } from './SupermarketEnvironment';
import { ParkingLot } from './ParkingLot';
import { ProductModels } from './ProductModels';
import { CheckoutCounter } from './CheckoutCounter';
import { Cashier } from './Cashier';
import { PlayerController } from './PlayerController';
import { TrolleyController } from './TrolleyController';
import { PlayerCharacter } from './PlayerCharacter';
import { CameraController } from './CameraController';
import { NPCManager } from './NPCManager';
import { CheckoutSystem } from './CheckoutSystem';
import { WeatherAndTimeSystem } from './WeatherSystem';
import { SecuritySystem } from './SecuritySystem';
import { RemotePlayers } from './RemotePlayers';
import { NavigationDebugger } from './NavigationDebugger';
import { voiceAnnouncements } from './VoiceAnnouncements';
import { preloadCharacterAnimations } from './CharacterAnimations';
import { detectWebGLCapabilities, perfTelemetry } from './DeviceCapabilities';
import { setGlobalTextureAnisotropy, disposeAllProceduralTextures } from './ProceduralTextures';
import { disposeProductAssets } from './ProductAssets';
import { useGameStore } from '../store/useGameStore';
import { evaluateMissionProgress, MISSION_CATALOG } from './MissionManager';
import { CHECKOUT_LANES } from './storeLayout';
import { gameRefs } from './gameRefs';

/**
 * 3D Checkout guidance arrow hovering softly above player/checkout lane once shopping
 * list is complete or when player has items ready to bill.
 */
const CheckoutGuideBeacon: React.FC = () => {
  const mode = useGameStore((s) => s.mode);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const mission = useGameStore((s) => s.mission);
  const cart = useGameStore((s) => s.cart);
  const checkoutCompleted = useGameStore((s) => s.checkoutCompleted);
  const screen = useGameStore((s) => s.screen);

  const arrowRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const shouldGuideToCheckout = useMemo(() => {
    if (checkoutCompleted || screen !== 'playing') return false;
    if (mode === 'mission') {
      const mDef = MISSION_CATALOG[activeMissionId];
      return evaluateMissionProgress(mission, cart, mDef?.maxBudget).allCompleted;
    }
    return Object.values(cart).some((e) => e.quantity > 0);
  }, [mode, activeMissionId, mission, cart, checkoutCompleted, screen]);

  useFrame(() => {
    const t = performance.now() * 0.003;
    if (ringRef.current && shouldGuideToCheckout) {
      ringRef.current.position.y = 0.03;
      const s = 1 + Math.sin(t * 2) * 0.12;
      ringRef.current.scale.set(s, s, 1);
    }
    if (arrowRef.current && shouldGuideToCheckout) {
      const target = CHECKOUT_LANES[0].playerStandPos;
      const dx = target[0] - gameRefs.playerPos.x;
      const dz = target[2] - gameRefs.playerPos.z;
      const yaw = Math.atan2(dx, dz);
      arrowRef.current.position.set(gameRefs.playerPos.x, 2.28 + Math.sin(t * 2) * 0.08, gameRefs.playerPos.z);
      arrowRef.current.rotation.y = yaw;
    }
  });

  if (!shouldGuideToCheckout) return null;

  const lanePos = CHECKOUT_LANES[0].playerStandPos;
  return (
    <group>
      {/* Pulsing green checkout floor beacon at Lane 1 */}
      <mesh ref={ringRef} position={[lanePos[0], 0.03, lanePos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.72, 32]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.8} side={THREE.DoubleSide} />
      </mesh>
      {/* Floating directional arrow pointing toward Billing Counter */}
      <group ref={arrowRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.1, 0.28, 12]} />
          <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={1.2} />
        </mesh>
      </group>
    </group>
  );
};

const SceneCapabilitiesAndTelemetry: React.FC = () => {
  const { gl } = useThree();
  const framesRef = useRef(0);
  const accumTimeRef = useRef(0);

  useEffect(() => {
    const caps = detectWebGLCapabilities(gl);
    setGlobalTextureAnisotropy(caps.maxAnisotropy);
    const store = useGameStore.getState();
    if ((store.settings.qualitySetting || 'AUTO') === 'AUTO') {
      store.setQualityPreset('AUTO', caps.recommendedPreset);
    }

    return () => {
      disposeAllProceduralTextures();
      disposeProductAssets();
    };
  }, [gl]);

  useFrame((_, delta) => {
    framesRef.current += 1;
    accumTimeRef.current += delta;

    if (accumTimeRef.current >= 0.35) {
      const avgMs = (accumTimeRef.current / framesRef.current) * 1000;
      const fps = Math.round(framesRef.current / accumTimeRef.current);
      const settings = useGameStore.getState().settings;
      const perfAny = performance as unknown as { memory?: { usedJSHeapSize: number } };

      perfTelemetry.fps = fps;
      perfTelemetry.frameTimeMs = avgMs;
      perfTelemetry.drawCalls = gl.info.render.calls;
      perfTelemetry.triangles = gl.info.render.triangles;
      perfTelemetry.textures = gl.info.memory.textures;
      perfTelemetry.geometries = gl.info.memory.geometries;
      perfTelemetry.activePreset = settings.quality;
      perfTelemetry.qualitySetting = settings.qualitySetting || settings.quality;
      perfTelemetry.heapUsedMb = perfAny.memory
        ? Math.round(perfAny.memory.usedJSHeapSize / (1024 * 1024))
        : 0;

      framesRef.current = 0;
      accumTimeRef.current = 0;
    }
  });

  return null;
};

export const GameScene: React.FC = () => {
  const quality = useGameStore((s) => s.settings.quality);
  const resolutionScale = useGameStore((s) => s.settings.resolutionScale);
  const setLoadingState = useGameStore((s) => s.setLoadingState);
  const screen = useGameStore((s) => s.screen);

  useEffect(() => {
    voiceAnnouncements.setHooks((text) => {
      useGameStore.getState().pushToast('Store Announcement', text, 'info');
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    const bootAssets = async () => {
      try {
        setLoadingState(20, 'Loading photorealistic human characters...');
        await Promise.all([
          useGLTF.preload('/assets/models/rpm_character.glb'),
          useGLTF.preload('/assets/models/michelle.glb'),
        ]);
        await preloadCharacterAnimations((pct, label) => {
          if (mounted) setLoadingState(pct, label);
        });
        if (mounted) {
          setLoadingState(100, 'SUPER MART Ready', true);
        }
      } catch (err) {
        console.warn('Asset preload fallback triggered:', err);
        if (mounted) {
          setLoadingState(100, 'SUPER MART Ready', true);
        }
      }
    };
    bootAssets();
    return () => {
      mounted = false;
    };
  }, [setLoadingState]);

  const dpr = useMemo(() => {
    const base = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.6) : 1;
    return Math.max(0.65, Math.min(1.6, base * resolutionScale));
  }, [resolutionScale]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        background: '#0a0f1a',
      }}
    >
      <Canvas
        shadows={quality !== 'LOW'}
        dpr={dpr}
        camera={{ fov: 55, near: 0.12, far: 185, position: [0, 3.0, 27.5] }}
        gl={{
          antialias: quality !== 'LOW',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
          powerPreference: 'high-performance',
        }}
        onClick={() => {
          if (screen === 'playing' && !useGameStore.getState().cartPanelOpen) {
            const canvas = document.querySelector('canvas');
            if (canvas && !('ontouchstart' in window) && document.pointerLockElement !== canvas) {
              try {
                const res = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
                if (res && typeof res.catch === 'function') {
                  res.catch(() => {});
                }
              } catch {
                // Drag orbit fallback always active
              }
            }
          }
        }}
      >
        <WeatherAndTimeSystem />
        <SupermarketLighting quality={quality} />
        <SceneCapabilitiesAndTelemetry />
        <Suspense fallback={null}>
          <Physics gravity={[0, -9.81, 0]}>
            <SupermarketEnvironment quality={quality} />
            {/* Deterministic per-frame order: Controller -> Trolley -> Character IK -> Camera */}
            <PlayerController />
            <TrolleyController />
            <PlayerCharacter />
            <CameraController />
          </Physics>

          <ProductModels />
          <ParkingLot quality={quality} />
          <CheckoutCounter />
          <Cashier />
          <NPCManager />
          <RemotePlayers />
          <NavigationDebugger />
          <CheckoutGuideBeacon />
        </Suspense>
        <CheckoutSystem />
        <SecuritySystem />
      </Canvas>
    </div>
  );
};
