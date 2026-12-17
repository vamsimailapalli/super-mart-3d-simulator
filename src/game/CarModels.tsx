import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CAR_BODY_SPECS, CarBodyType, ParkingBayState } from './ParkingSystem';

// Shared geometries & base materials reused across all parked and departing vehicles
const carGeo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
};

const sharedCarMats = {
  glass: new THREE.MeshPhysicalMaterial({
    color: '#93c5fd',
    transparent: true,
    opacity: 0.44,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 0.85,
  }),
  tire: new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 }),
  alloy: new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.2 }),
  bumper: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 }),
  interior: new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.8 }),
  seat: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.18 }),
  headOff: new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.2 }),
  headOn: new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: '#fef3c7',
    emissiveIntensity: 2.2,
  }),
  brakeOff: new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.3 }),
  brakeOn: new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 2.4,
  }),
  reverseOff: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3 }),
  reverseOn: new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#f8fafc',
    emissiveIntensity: 2.0,
  }),
  indOff: new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.35 }),
  indOn: new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#fbbf24',
    emissiveIntensity: 2.5,
  }),
};

const paintMatCache = new Map<string, THREE.MeshPhysicalMaterial>();
function getCarPaintMat(colorHex: string): THREE.MeshPhysicalMaterial {
  const existing = paintMatCache.get(colorHex);
  if (existing) return existing;
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.22,
    metalness: 0.45,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
  });
  paintMatCache.set(colorHex, mat);
  return mat;
}

interface CarVisualProps {
  bodyType: CarBodyType;
  color: string;
  bayState?: ParkingBayState;
}

/**
 * Detailed 3D vehicle with hinged driver door, interior seat/wheel, spinning wheels,
 * headlights, brake lights, reverse lights, and blinking turn indicators.
 * Local forward = -Z, driver side = -X.
 */
export const CarModel3D: React.FC<CarVisualProps> = ({ bodyType, color, bayState }) => {
  const rootRef = useRef<THREE.Group>(null);
  const doorPivotRef = useRef<THREE.Group>(null);
  const wheelRefs = useRef<THREE.Group[]>([]);
  const leftIndRef = useRef<THREE.Mesh[]>([]);
  const rightIndRef = useRef<THREE.Mesh[]>([]);
  const headRefs = useRef<THREE.Mesh[]>([]);
  const brakeRefs = useRef<THREE.Mesh[]>([]);
  const reverseRefs = useRef<THREE.Mesh[]>([]);

  const spec = CAR_BODY_SPECS[bodyType];
  const paintMat = useMemo(() => getCarPaintMat(color), [color]);

  useFrame((state) => {
    if (!bayState || !rootRef.current) return;

    rootRef.current.position.copy(bayState.pos);
    rootRef.current.rotation.y = bayState.yaw;
    rootRef.current.visible = bayState.status !== 'away';

    if (doorPivotRef.current) {
      doorPivotRef.current.rotation.y = -bayState.doorAngle; // swings outward on -X side
    }

    for (const w of wheelRefs.current) {
      if (w) w.rotation.x = bayState.wheelAngle;
    }

    const blinkOn = Math.sin(state.clock.elapsedTime * 12) > 0;
    const headMat = bayState.headlightsOn ? sharedCarMats.headOn : sharedCarMats.headOff;
    const brakeMat = bayState.brakeLightsOn ? sharedCarMats.brakeOn : sharedCarMats.brakeOff;
    const revMat = bayState.reverseLightsOn ? sharedCarMats.reverseOn : sharedCarMats.reverseOff;
    const lIndMat =
      bayState.indicatorDir === 'left' && blinkOn ? sharedCarMats.indOn : sharedCarMats.indOff;
    const rIndMat =
      bayState.indicatorDir === 'right' && blinkOn ? sharedCarMats.indOn : sharedCarMats.indOff;

    for (const m of headRefs.current) if (m) m.material = headMat;
    for (const m of brakeRefs.current) if (m) m.material = brakeMat;
    for (const m of reverseRefs.current) if (m) m.material = revMat;
    for (const m of leftIndRef.current) if (m) m.material = lIndMat;
    for (const m of rightIndRef.current) if (m) m.material = rIndMat;
  });

  const wheelY = 0.31;
  const frontZ = -spec.l * 0.31;
  const rearZ = spec.l * 0.31;
  const trackX = spec.w * 0.46;
  const bodyCenterY = 0.24 + spec.bodyH / 2;
  const cabinCenterY = 0.24 + spec.bodyH + spec.cabinH / 2 - 0.04;

  return (
    <group ref={rootRef} position={bayState ? undefined : [0, 0, 0]}>
      {/* Lower Chassis & Bumpers */}
      <mesh
        position={[0, bodyCenterY, 0]}
        scale={[spec.w, spec.bodyH, spec.l]}
        geometry={carGeo.box}
        material={paintMat}
        castShadow
        receiveShadow
      />
      <mesh
        position={[0, 0.24, -spec.l / 2 + 0.04]}
        scale={[spec.w * 0.98, 0.18, 0.14]}
        geometry={carGeo.box}
        material={sharedCarMats.bumper}
      />
      <mesh
        position={[0, 0.24, spec.l / 2 - 0.04]}
        scale={[spec.w * 0.98, 0.18, 0.14]}
        geometry={carGeo.box}
        material={sharedCarMats.bumper}
      />
      {/* Front Grille */}
      <mesh
        position={[0, 0.44, -spec.l / 2 - 0.01]}
        scale={[spec.w * 0.46, 0.2, 0.04]}
        geometry={carGeo.box}
        material={sharedCarMats.bumper}
      />

      {/* Interior Cabin Tub, Driver Seat & Steering Wheel (visible when door opens) */}
      <mesh
        position={[0, 0.35, 0.1]}
        scale={[spec.w * 0.82, 0.14, spec.cabinL * 0.9]}
        geometry={carGeo.box}
        material={sharedCarMats.interior}
      />
      {/* Driver Seat (-X side) */}
      <group position={[-0.36, 0.48, -0.05]}>
        <mesh scale={[0.46, 0.12, 0.48]} geometry={carGeo.box} material={sharedCarMats.seat} />
        <mesh position={[0, 0.32, 0.2]} rotation={[0.14, 0, 0]} scale={[0.44, 0.54, 0.12]} geometry={carGeo.box} material={sharedCarMats.seat} />
      </group>
      {/* Passenger Seat (+X side) */}
      <group position={[0.36, 0.48, -0.05]}>
        <mesh scale={[0.46, 0.12, 0.48]} geometry={carGeo.box} material={sharedCarMats.seat} />
        <mesh position={[0, 0.32, 0.2]} rotation={[0.14, 0, 0]} scale={[0.44, 0.54, 0.12]} geometry={carGeo.box} material={sharedCarMats.seat} />
      </group>
      {/* Steering Wheel */}
      <mesh position={[-0.36, 0.78, -0.45]} rotation={[0.42, 0, 0]} scale={[0.3, 0.04, 0.3]} geometry={carGeo.cyl} material={sharedCarMats.bumper} />

      {/* Cabin Roof & Pillars */}
      <mesh
        position={[0, cabinCenterY + spec.cabinH * 0.42, spec.cabinZ]}
        scale={[spec.w * 0.82, 0.08, spec.cabinL * 0.82]}
        geometry={carGeo.box}
        material={paintMat}
        castShadow
      />
      {/* Windshield & Rear Window */}
      <mesh
        position={[0, cabinCenterY, spec.cabinZ - spec.cabinL * 0.43]}
        rotation={[-0.45, 0, 0]}
        scale={[spec.w * 0.78, spec.cabinH * 0.92, 0.04]}
        geometry={carGeo.box}
        material={sharedCarMats.glass}
      />
      <mesh
        position={[0, cabinCenterY, spec.cabinZ + spec.cabinL * 0.43]}
        rotation={[0.4, 0, 0]}
        scale={[spec.w * 0.78, spec.cabinH * 0.92, 0.04]}
        geometry={carGeo.box}
        material={sharedCarMats.glass}
      />
      {/* Right Side Cabin Glass (+X) */}
      <mesh
        position={[spec.w * 0.42, cabinCenterY, spec.cabinZ]}
        scale={[0.04, spec.cabinH * 0.78, spec.cabinL * 0.74]}
        geometry={carGeo.box}
        material={sharedCarMats.glass}
      />
      {/* Left Rear Window (-X, behind driver door) */}
      <mesh
        position={[-spec.w * 0.42, cabinCenterY, spec.cabinZ + spec.cabinL * 0.2]}
        scale={[0.04, spec.cabinH * 0.78, spec.cabinL * 0.32]}
        geometry={carGeo.box}
        material={sharedCarMats.glass}
      />

      {/* Roof Rails for SUV / Crossover */}
      {spec.roofRails &&
        [-0.35 * spec.w, 0.35 * spec.w].map((rx, idx) => (
          <mesh
            key={`rail-${idx}`}
            position={[rx, cabinCenterY + spec.cabinH * 0.5, spec.cabinZ]}
            scale={[0.05, 0.06, spec.cabinL * 0.72]}
            geometry={carGeo.box}
            material={sharedCarMats.chrome}
          />
        ))}

      {/* Hinged Driver Door (-X side, pivoted at front A-pillar) */}
      <group
        ref={doorPivotRef}
        position={[-spec.w / 2 + 0.02, bodyCenterY, -0.52]}
      >
        {/* Door Lower Metal Panel */}
        <mesh
          position={[0, 0, 0.48]}
          scale={[0.07, spec.bodyH * 0.9, 0.96]}
          geometry={carGeo.box}
          material={paintMat}
          castShadow
        />
        {/* Door Window Frame & Glass */}
        <mesh
          position={[0.02, spec.bodyH * 0.5 + spec.cabinH * 0.38, 0.48]}
          scale={[0.04, spec.cabinH * 0.74, 0.84]}
          geometry={carGeo.box}
          material={sharedCarMats.glass}
        />
        {/* Chrome Door Handle & Side Mirror */}
        <mesh
          position={[-0.045, 0.14, 0.78]}
          scale={[0.03, 0.04, 0.14]}
          geometry={carGeo.box}
          material={sharedCarMats.chrome}
        />
        <mesh
          position={[-0.1, spec.bodyH * 0.46, 0.14]}
          scale={[0.14, 0.08, 0.1]}
          geometry={carGeo.box}
          material={paintMat}
        />
      </group>

      {/* Passenger Side Mirror (+X) */}
      <mesh
        position={[spec.w / 2 + 0.08, bodyCenterY + spec.bodyH * 0.46, -0.38]}
        scale={[0.14, 0.08, 0.1]}
        geometry={carGeo.box}
        material={paintMat}
      />

      {/* Headlights (-Z front) */}
      {[-spec.w * 0.34, spec.w * 0.34].map((hx, idx) => (
        <mesh
          key={`head-${idx}`}
          ref={(el) => {
            if (el) headRefs.current[idx] = el;
          }}
          position={[hx, 0.52, -spec.l / 2 - 0.01]}
          scale={[0.3, 0.14, 0.04]}
          geometry={carGeo.box}
          material={sharedCarMats.headOff}
        />
      ))}

      {/* Brake Lights (+Z rear) */}
      {[-spec.w * 0.35, spec.w * 0.35].map((bx, idx) => (
        <mesh
          key={`brake-${idx}`}
          ref={(el) => {
            if (el) brakeRefs.current[idx] = el;
          }}
          position={[bx, 0.54, spec.l / 2 + 0.01]}
          scale={[0.28, 0.12, 0.04]}
          geometry={carGeo.box}
          material={sharedCarMats.brakeOff}
        />
      ))}

      {/* Reverse White Tail Lights (+Z inner) */}
      {[-spec.w * 0.2, spec.w * 0.2].map((rx, idx) => (
        <mesh
          key={`rev-${idx}`}
          ref={(el) => {
            if (el) reverseRefs.current[idx] = el;
          }}
          position={[rx, 0.54, spec.l / 2 + 0.01]}
          scale={[0.12, 0.09, 0.04]}
          geometry={carGeo.box}
          material={sharedCarMats.reverseOff}
        />
      ))}

      {/* Left & Right Amber Turn Indicators (Front & Rear) */}
      {[
        { z: -spec.l / 2 - 0.01, idx: 0 },
        { z: spec.l / 2 + 0.01, idx: 1 },
      ].map(({ z, idx }) => (
        <React.Fragment key={`ind-${idx}`}>
          <mesh
            ref={(el) => {
              if (el) leftIndRef.current[idx] = el;
            }}
            position={[-spec.w * 0.44, 0.44, z]}
            scale={[0.12, 0.08, 0.045]}
            geometry={carGeo.box}
            material={sharedCarMats.indOff}
          />
          <mesh
            ref={(el) => {
              if (el) rightIndRef.current[idx] = el;
            }}
            position={[spec.w * 0.44, 0.44, z]}
            scale={[0.12, 0.08, 0.045]}
            geometry={carGeo.box}
            material={sharedCarMats.indOff}
          />
        </React.Fragment>
      ))}

      {/* 4 Wheels + Alloy Rims */}
      {[
        [-trackX, wheelY, frontZ],
        [trackX, wheelY, frontZ],
        [-trackX, wheelY, rearZ],
        [trackX, wheelY, rearZ],
      ].map(([wx, wy, wz], idx) => (
        <group
          key={`car-wheel-${idx}`}
          position={[wx, wy, wz]}
          ref={(el) => {
            if (el) wheelRefs.current[idx] = el;
          }}
        >
          <mesh
            rotation={[0, 0, Math.PI / 2]}
            scale={[0.62, 0.22, 0.62]}
            geometry={carGeo.cyl}
            material={sharedCarMats.tire}
            castShadow
          />
          <mesh
            rotation={[0, 0, Math.PI / 2]}
            scale={[0.38, 0.24, 0.38]}
            geometry={carGeo.cyl}
            material={sharedCarMats.alloy}
          />
        </group>
      ))}
    </group>
  );
};
