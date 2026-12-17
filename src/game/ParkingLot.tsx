import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { QualityPreset } from '../state/gameTypes';
import { useGameStore } from '../store/useGameStore';
import { CarModel3D } from './CarModels';
import { getParkingPuddleRoughnessTexture } from './ProceduralTextures';
import { environmentTelemetry } from './WeatherSystem';
import {
  cinematicTelemetry,
  isExitLaneClearForBay,
  parkingBays,
  resetParkingBay,
  SCENIC_PARKED_CARS,
} from './ParkingSystem';
import { gameAudio } from './GameAudio';

function getSignTexture(title: string, bg: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Complete outdoor supermarket parking lot, exit road, streetlights, trees, signage,
 * scenic parked vehicles, and real-time departing vehicle animation state machine.
 */
export const ParkingLot: React.FC<{ quality: QualityPreset }> = ({ quality }) => {
  const screen = useGameStore((s) => s.screen);

  const asphaltMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const puddleMatsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const lampBulbMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const lampLightsRef = useRef<THREE.PointLight[]>([]);

  const puddleRoughTex = useMemo(() => getParkingPuddleRoughnessTexture(), []);
  const parkSignTex = useMemo(() => getSignTexture('PARKING →', '#0f172a', '#38bdf8'), []);
  const exitRoadSignTex = useMemo(() => getSignTexture('EXIT ROAD ↗', '#064e3b', '#10b981'), []);

  // Drive departing vehicles smoothly every frame + update wet asphalt & night lighting refs
  useFrame((_, rawDelta) => {
    const wet = environmentTelemetry.wetness;
    if (asphaltMatRef.current) {
      asphaltMatRef.current.color.set('#2c333f').lerp(new THREE.Color('#171f2b'), wet * 0.85);
      asphaltMatRef.current.roughness = THREE.MathUtils.lerp(0.86, 0.28, wet);
      asphaltMatRef.current.metalness = THREE.MathUtils.lerp(0.05, 0.34, wet);
      asphaltMatRef.current.envMapIntensity = THREE.MathUtils.lerp(0.8, 1.8, wet);
    }

    const puddleAlpha = Math.max(0, (wet - 0.12) * 0.82);
    for (const pm of puddleMatsRef.current) {
      if (pm) {
        pm.opacity = puddleAlpha;
      }
    }

    const darkFactor = THREE.MathUtils.clamp(
      environmentTelemetry.nightFactor + environmentTelemetry.twilightFactor * 0.65,
      0,
      1
    );
    for (const lm of lampBulbMatsRef.current) {
      if (lm) lm.emissiveIntensity = 0.4 + darkFactor * 2.4;
    }
    for (const pl of lampLightsRef.current) {
      if (pl) pl.intensity = darkFactor * 16;
    }

    if (screen === 'paused') return;
    const delta = Math.min(rawDelta, 0.05);

    for (const bay of parkingBays) {
      if (bay.status === 'door_open') {
        bay.doorAngle = THREE.MathUtils.lerp(bay.doorAngle, 1.12, Math.min(1, delta * 6.5));
      } else if (bay.status === 'boarding') {
        bay.doorAngle = THREE.MathUtils.lerp(bay.doorAngle, 0, Math.min(1, delta * 4.5));
      } else if (bay.status === 'engine_starting') {
        bay.doorAngle = 0;
        bay.headlightsOn = true;
        bay.brakeLightsOn = true;
        bay.indicatorDir = bay.exitDirection > 0 ? 'right' : 'left';
        bay.phaseTimer -= delta;
        if (bay.phaseTimer <= 0 && isExitLaneClearForBay(bay)) {
          bay.status = 'reversing';
          bay.phaseTimer = 0;
          bay.reverseLightsOn = true;
          bay.brakeLightsOn = false;
          bay.speed = 0;
        }
      } else if (bay.status === 'reversing') {
        // Reverse smoothly from z=35.6 out onto z=41.5 while turning onto exit road
        const targetZ = 41.5;
        const progress = THREE.MathUtils.clamp((bay.pos.z - bay.parkedPos[2]) / (targetZ - bay.parkedPos[2]), 0, 1);
        bay.speed = THREE.MathUtils.lerp(bay.speed, 3.2, Math.min(1, delta * 3.5));
        bay.pos.z += bay.speed * delta * (1 - progress * 0.35);
        bay.pos.x += bay.exitDirection * bay.speed * delta * 0.42 * progress;

        // Rotate smoothly toward exit direction (-PI/2 = East +X, +PI/2 = West -X)
        const targetYaw = bay.exitDirection > 0 ? -Math.PI / 2 : Math.PI / 2;
        bay.yaw = THREE.MathUtils.lerp(0, targetYaw, Math.min(1, progress * 1.18));
        bay.wheelAngle += bay.speed * delta * 2.8;

        if (bay.pos.z >= targetZ - 0.12) {
          bay.pos.z = targetZ;
          bay.yaw = targetYaw;
          bay.status = 'departing';
          bay.reverseLightsOn = false;
          bay.brakeLightsOn = true;
          bay.phaseTimer = 0.35; // brief brake flash as driver shifts to Drive
          bay.speed = 0.6;
        }
      } else if (bay.status === 'departing') {
        if (bay.phaseTimer > 0) {
          bay.phaseTimer -= delta;
          bay.brakeLightsOn = true;
        } else {
          bay.brakeLightsOn = false;
          bay.speed = THREE.MathUtils.lerp(bay.speed, 11.5, Math.min(1, delta * 1.6));
          bay.pos.x += bay.exitDirection * bay.speed * delta;
          bay.wheelAngle -= bay.speed * delta * 3.1;
          if (Math.abs(bay.pos.x) > 18) {
            bay.indicatorDir = 'none';
          }
          if (Math.abs(bay.pos.x) > 64) {
            bay.status = 'away';
            bay.respawnTimer = 10.0;
            bay.assignedNpcId = null;
          }
        }
      } else if (bay.status === 'away') {
        bay.respawnTimer -= delta;
        if (bay.respawnTimer <= 0) {
          resetParkingBay(bay);
        }
      }

      // Sync active cinematic car target
      if (cinematicTelemetry.active && cinematicTelemetry.bayId === bay.id) {
        cinematicTelemetry.carPos.copy(bay.pos);
        cinematicTelemetry.carYaw = bay.yaw;
      }
    }
  });

  // Trigger subtle engine start sound helper exposed cleanly via ParkingSystem state if needed
  React.useEffect(() => {
    const id = window.setInterval(() => {
      if (!cinematicTelemetry.active) return;
      const bay = parkingBays.find((b) => b.id === cinematicTelemetry.bayId);
      if (bay && bay.status === 'engine_starting' && bay.phaseTimer > 0.8) {
        gameAudio.playCarEngineStart?.();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  return (
    <group name="SupermarketParkingLot">
      {/* Main Outdoor Asphalt Deck & Exit Road (z = 26.5 to z = 62.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.015, 44.5]} receiveShadow>
        <planeGeometry args={[144, 36]} />
        <meshStandardMaterial
          ref={asphaltMatRef}
          color="#2c333f"
          roughnessMap={puddleRoughTex}
          roughness={0.86}
          metalness={0.05}
        />
      </mesh>

      {/* Reflective Outdoor Road Puddles (smoothly appear as wetness increases) */}
      {[
        { pos: [-5.8, -0.001, 32.8] as [number, number, number], rx: 2.2, rz: 1.4 },
        { pos: [6.2, -0.001, 39.8] as [number, number, number], rx: 3.1, rz: 1.6 },
        { pos: [-11.5, -0.001, 42.2] as [number, number, number], rx: 2.7, rz: 1.3 },
        { pos: [1.8, -0.001, 29.4] as [number, number, number], rx: 1.9, rz: 1.1 },
        { pos: [13.8, -0.001, 43.2] as [number, number, number], rx: 2.4, rz: 1.4 },
      ].map((p, idx) => (
        <mesh
          key={`puddle-${idx}`}
          rotation={[-Math.PI / 2, 0, idx * 0.4]}
          position={p.pos}
          scale={[p.rx, p.rz, 1]}
        >
          <circleGeometry args={[1, 20]} />
          <meshPhysicalMaterial
            ref={(el) => {
              if (el) puddleMatsRef.current[idx] = el;
            }}
            color="#0f172a"
            roughness={0.04}
            metalness={0.38}
            clearcoat={1.0}
            clearcoatRoughness={0.03}
            envMapIntensity={2.3}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Pedestrian Crosswalk Stripes across Entrance Driveway */}
      {[-2.0, -1.0, 0, 1.0, 2.0].map((cx, i) => (
        <mesh key={`xwalk-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[cx, -0.004, 28.2]} receiveShadow>
          <planeGeometry args={[0.52, 2.6]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.75} />
        </mesh>
      ))}

      {/* Raised Concrete Curb Edge along Storefront Plaza */}
      <mesh position={[0, 0.06, 26.55]} receiveShadow>
        <boxGeometry args={[42, 0.12, 0.3]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
      </mesh>

      {/* Parking Bay Painted Stall Lines (Front Customer Row z=33.2..38.0 & Outer Row z=45.8..50.6) */}
      {[-19.4, -15.0, -10.6, -6.2, -1.8, 1.8, 6.2, 10.6, 15.0, 19.4].map((lx, i) => (
        <React.Fragment key={`stall-${i}`}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[lx, -0.004, 35.6]}>
            <planeGeometry args={[0.12, 4.8]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.7} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[lx, -0.004, 48.2]}>
            <planeGeometry args={[0.12, 4.8]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Yellow Road Centerline along Main Exit Road (z = 41.5) */}
      {Array.from({ length: 24 }).map((_, idx) => {
        const dx = -58 + idx * 5.0;
        return (
          <mesh key={`dash-${idx}`} rotation={[-Math.PI / 2, 0, 0]} position={[dx, -0.004, 41.5]}>
            <planeGeometry args={[2.4, 0.14]} />
            <meshStandardMaterial color="#facc15" roughness={0.7} />
          </mesh>
        );
      })}

      {/* Outer Grass Lawn & Perimeter Sidewalk Curb (z = 52.5..62.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.008, 57.5]} receiveShadow>
        <planeGeometry args={[144, 10]} />
        <meshStandardMaterial color="#15803d" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.08, 52.5]} receiveShadow>
        <boxGeometry args={[144, 0.16, 0.36]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.8} />
      </mesh>

      {/* Streetlights */}
      {[
        [-19, 31.2],
        [0, 31.2],
        [19, 31.2],
        [-19, 52.2],
        [0, 52.2],
        [19, 52.2],
      ].map(([sx, sz], idx) => (
        <group key={`lamp-${idx}`} position={[sx, 0, sz]}>
          <mesh position={[0, 2.9, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.12, 5.8, 10]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, 5.75, sz < 40 ? 0.5 : -0.5]}>
            <boxGeometry args={[0.36, 0.12, 1.1]} />
            <meshStandardMaterial color="#475569" metalness={0.7} />
          </mesh>
          <mesh position={[0, 5.68, sz < 40 ? 0.85 : -0.85]}>
            <boxGeometry args={[0.28, 0.04, 0.42]} />
            <meshStandardMaterial
              ref={(el) => {
                if (el) lampBulbMatsRef.current[idx] = el;
              }}
              color="#fffbeb"
              emissive="#fef3c7"
              emissiveIntensity={0.45}
            />
          </mesh>
          {quality !== 'LOW' && idx % 2 === 0 && (
            <pointLight
              ref={(el) => {
                if (el) lampLightsRef.current[idx] = el;
              }}
              position={[0, 5.3, sz < 40 ? 0.8 : -0.8]}
              intensity={0}
              distance={20}
              decay={2}
              color="#fef3c7"
            />
          )}
        </group>
      ))}

      {/* Outdoor Landscaping Trees */}
      {[
        [-22.5, 29.0],
        [22.5, 29.0],
        [-26, 54.5],
        [-12, 54.5],
        [12, 54.5],
        [26, 54.5],
      ].map(([tx, tz], idx) => (
        <group key={`tree-${idx}`} position={[tx, 0, tz]}>
          <mesh position={[0, 1.2, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.24, 2.4, 8]} />
            <meshStandardMaterial color="#5c4033" roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.2, 0]} castShadow>
            <dodecahedronGeometry args={[1.35, 1]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#15803d' : '#166534'} roughness={0.85} />
          </mesh>
          <mesh position={[0.45, 2.6, 0.3]} castShadow>
            <dodecahedronGeometry args={[0.9, 1]} />
            <meshStandardMaterial color="#16a34a" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Road & Parking Wayfinding Signs */}
      {[
        { pos: [-7.5, 0, 27.2] as [number, number, number], tex: parkSignTex },
        { pos: [19.8, 0, 39.2] as [number, number, number], tex: exitRoadSignTex },
      ].map((sg, idx) => (
        <group key={`road-sign-${idx}`} position={sg.pos}>
          <mesh position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 2.4, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} />
          </mesh>
          <mesh position={[0, 2.2, 0]} castShadow>
            <boxGeometry args={[1.3, 0.65, 0.06]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 2.2, 0.036]}>
            <planeGeometry args={[1.22, 0.58]} />
            <meshStandardMaterial map={sg.tex} />
          </mesh>
          <mesh position={[0, 2.2, -0.036]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.22, 0.58]} />
            <meshStandardMaterial map={sg.tex} />
          </mesh>
        </group>
      ))}

      {/* Active Customer Departing Cars (6 Interactive Bays) */}
      {parkingBays.map((bay) => (
        <CarModel3D key={bay.id} bodyType={bay.bodyType} color={bay.color} bayState={bay} />
      ))}

      {/* Scenic Static Parked Vehicles */}
      {SCENIC_PARKED_CARS.map((sc) => (
        <group key={sc.id} position={sc.pos} rotation={[0, sc.yaw, 0]}>
          <CarModel3D bodyType={sc.bodyType} color={sc.color} />
        </group>
      ))}
    </group>
  );
};
