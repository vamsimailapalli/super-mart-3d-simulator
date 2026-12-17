import React, { useMemo } from 'react';
import * as THREE from 'three';
import { TROLLEY_OFFSETS } from './storeLayout';
import { CartEntry } from '../state/gameTypes';
import { getProductById } from './ProductInventory';
import { ProductMesh3D } from './ProductModels';

interface ShoppingTrolleyProps {
  trolleyId: string;
  cartEntries?: Array<Pick<CartEntry, 'productId' | 'placedIds'>>;
  highlighted?: boolean;
  wheelAngle?: number;
  groupRef?: React.RefObject<THREE.Group | null>;
  wheelRefs?: React.MutableRefObject<THREE.Group[]>;
}

const BASKET_SLOTS: Array<[number, number, number]> = [
  [-0.14, 0.37, -0.22],
  [0.0, 0.37, -0.22],
  [0.14, 0.37, -0.22],
  [-0.14, 0.37, -0.02],
  [0.0, 0.37, -0.02],
  [0.14, 0.37, -0.02],
  [-0.14, 0.37, 0.18],
  [0.0, 0.37, 0.18],
  [0.14, 0.37, 0.18],
  // Second layer when more items added
  [-0.12, 0.56, -0.14],
  [0.12, 0.56, -0.14],
  [-0.12, 0.56, 0.08],
  [0.12, 0.56, 0.08],
  [0.0, 0.56, -0.03],
  [-0.08, 0.71, -0.08],
  [0.08, 0.71, 0.05],
];

/**
 * Full-size photorealistic metal supermarket shopping trolley.
 * Local orientation: -Z is front nose of basket, +Z is rear handlebar (height 0.96m, Z +0.48m).
 * Bottom of all 4 wheels sits flush on Y = 0.
 */
export const ShoppingTrolley: React.FC<ShoppingTrolleyProps> = ({
  cartEntries = [],
  highlighted = false,
  groupRef,
  wheelRefs,
}) => {
  const steelMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#dbe2ea',
        metalness: 0.88,
        roughness: 0.2,
      }),
    []
  );

  const darkAccentMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: highlighted ? '#10b981' : '#0f766e',
        roughness: 0.42,
        metalness: 0.12,
      }),
    [highlighted]
  );

  const rubberMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#1e293b',
        roughness: 0.85,
      }),
    []
  );

  // Flatten cart items into individual 3D items arranged cleanly inside the basket
  const visualItems = useMemo(() => {
    const out: Array<{ uid: string; productId: string; slot: [number, number, number]; rotY: number }> = [];
    let idx = 0;
    for (const entry of cartEntries) {
      for (const uid of entry.placedIds) {
        const slot = BASKET_SLOTS[idx % BASKET_SLOTS.length];
        const extraLayer = Math.floor(idx / BASKET_SLOTS.length) * 0.14;
        out.push({
          uid,
          productId: entry.productId,
          slot: [slot[0], slot[1] + extraLayer, slot[2]],
          rotY: ((idx * 37) % 10) * 0.12 - 0.5,
        });
        idx += 1;
      }
    }
    return out;
  }, [cartEntries]);

  const wheelPositions: Array<[number, number, number]> = [
    [-0.24, TROLLEY_OFFSETS.wheelRadius, -0.36],
    [0.24, TROLLEY_OFFSETS.wheelRadius, -0.36],
    [-0.26, TROLLEY_OFFSETS.wheelRadius, 0.34],
    [0.26, TROLLEY_OFFSETS.wheelRadius, 0.34],
  ];

  return (
    <group ref={groupRef}>
      {/* ==================== 4 CASTER WHEELS (touching Y=0) ==================== */}
      {wheelPositions.map(([wx, wy, wz], idx) => (
        <group key={`wheel-${idx}`} position={[wx, wy, wz]}>
          {/* Metal caster fork */}
          <mesh position={[0, 0.055, 0]} material={steelMat} castShadow>
            <cylinderGeometry args={[0.018, 0.022, 0.09, 10]} />
          </mesh>
          {/* Rotating wheel assembly */}
          <group
            ref={(el) => {
              if (wheelRefs && el) wheelRefs.current[idx] = el;
            }}
          >
            <mesh rotation={[0, 0, Math.PI / 2]} material={rubberMat} castShadow>
              <cylinderGeometry args={[TROLLEY_OFFSETS.wheelRadius, TROLLEY_OFFSETS.wheelRadius, 0.032, 16]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} material={steelMat}>
              <cylinderGeometry args={[0.032, 0.032, 0.036, 12]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* ==================== LOWER CHASSIS FRAME ==================== */}
      <mesh position={[-0.25, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]} material={steelMat} castShadow>
        <cylinderGeometry args={[0.014, 0.014, 0.78, 10]} />
      </mesh>
      <mesh position={[0.25, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]} material={steelMat} castShadow>
        <cylinderGeometry args={[0.014, 0.014, 0.78, 10]} />
      </mesh>
      <mesh position={[0, 0.15, -0.38]} rotation={[0, 0, Math.PI / 2]} material={steelMat}>
        <cylinderGeometry args={[0.014, 0.014, 0.5, 10]} />
      </mesh>
      <mesh position={[0, 0.15, 0.36]} rotation={[0, 0, Math.PI / 2]} material={steelMat}>
        <cylinderGeometry args={[0.014, 0.014, 0.52, 10]} />
      </mesh>

      {/* Rear angled upright frame supporting basket & handlebar */}
      {[-0.25, 0.25].map((rx, idx) => (
        <mesh
          key={`rear-post-${idx}`}
          position={[rx, 0.55, 0.41]}
          rotation={[0.16, 0, 0]}
          material={steelMat}
          castShadow
        >
          <cylinderGeometry args={[0.015, 0.015, 0.84, 10]} />
        </mesh>
      ))}
      {/* Front basket support struts */}
      {[-0.21, 0.21].map((fx, idx) => (
        <mesh
          key={`front-post-${idx}`}
          position={[fx, 0.26, -0.26]}
          rotation={[-0.25, 0, 0]}
          material={steelMat}
        >
          <cylinderGeometry args={[0.012, 0.012, 0.24, 8]} />
        </mesh>
      ))}

      {/* ==================== HANDLEBAR (Exact IK target at Y=0.96, Z=+0.48) ==================== */}
      <group position={[0, TROLLEY_OFFSETS.handleHeight, TROLLEY_OFFSETS.handleLocalZ]}>
        {/* Steel end elbows */}
        <mesh rotation={[0, 0, Math.PI / 2]} material={steelMat} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 0.54, 12]} />
        </mesh>
        {/* Molded grip sleeve */}
        <mesh rotation={[0, 0, Math.PI / 2]} material={darkAccentMat} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 0.44, 14]} />
        </mesh>
        {/* Smart-Cart Digital Display Pod on Handlebar */}
        <group position={[0, 0.032, -0.02]} rotation={[-0.55, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.14, 0.06, 0.018]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <planeGeometry args={[0.12, 0.044]} />
            <meshStandardMaterial
              color={visualItems.length > 0 ? '#10b981' : '#38bdf8'}
              emissive={visualItems.length > 0 ? '#10b981' : '#38bdf8'}
              emissiveIntensity={0.65}
            />
          </mesh>
        </group>
      </group>

      {/* ==================== WIREFRAME METAL BASKET ==================== */}
      <group position={[0, 0.35, -0.03]}>
        {/* Basket bottom deck wires */}
        {[-0.2, -0.1, 0, 0.1, 0.2].map((bx, i) => (
          <mesh key={`bw-z-${i}`} position={[bx, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={steelMat}>
            <cylinderGeometry args={[0.005, 0.005, 0.78, 6]} />
          </mesh>
        ))}
        {[-0.35, -0.2, -0.05, 0.1, 0.25, 0.36].map((bz, i) => (
          <mesh key={`bw-x-${i}`} position={[0, 0, bz]} rotation={[0, 0, Math.PI / 2]} material={steelMat}>
            <cylinderGeometry args={[0.005, 0.005, 0.5, 6]} />
          </mesh>
        ))}

        {/* Top basket rim rails (Y = 0.48 above bottom -> world Y = 0.83) */}
        <mesh position={[-0.26, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]} material={steelMat} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.82, 8]} />
        </mesh>
        <mesh position={[0.26, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]} material={steelMat} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.82, 8]} />
        </mesh>
        <mesh position={[0, 0.48, -0.41]} rotation={[0, 0, Math.PI / 2]} material={steelMat} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.52, 8]} />
        </mesh>
        <mesh position={[0, 0.48, 0.4]} rotation={[0, 0, Math.PI / 2]} material={steelMat} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.52, 8]} />
        </mesh>

        {/* Mid horizontal perimeter wire */}
        <mesh position={[-0.255, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]} material={steelMat}>
          <cylinderGeometry args={[0.006, 0.006, 0.8, 6]} />
        </mesh>
        <mesh position={[0.255, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]} material={steelMat}>
          <cylinderGeometry args={[0.006, 0.006, 0.8, 6]} />
        </mesh>
        <mesh position={[0, 0.24, -0.4]} rotation={[0, 0, Math.PI / 2]} material={steelMat}>
          <cylinderGeometry args={[0.006, 0.006, 0.5, 6]} />
        </mesh>

        {/* Side vertical basket ribs */}
        {[-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36].map((rz, idx) => (
          <React.Fragment key={`side-rib-${idx}`}>
            <mesh position={[-0.255, 0.24, rz]} material={steelMat}>
              <cylinderGeometry args={[0.005, 0.005, 0.48, 6]} />
            </mesh>
            <mesh position={[0.255, 0.24, rz]} material={steelMat}>
              <cylinderGeometry args={[0.005, 0.005, 0.48, 6]} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Front vertical basket ribs */}
        {[-0.2, -0.1, 0, 0.1, 0.2].map((rx, idx) => (
          <mesh key={`front-rib-${idx}`} position={[rx, 0.24, -0.4]} material={steelMat}>
            <cylinderGeometry args={[0.005, 0.005, 0.48, 6]} />
          </mesh>
        ))}

        {/* Child seat backrest & plastic corner bumpers */}
        <mesh position={[0, 0.24, 0.36]} rotation={[-0.12, 0, 0]} material={darkAccentMat}>
          <boxGeometry args={[0.46, 0.34, 0.018]} />
        </mesh>
        <mesh position={[-0.26, 0.48, -0.41]} material={darkAccentMat}>
          <boxGeometry args={[0.05, 0.045, 0.05]} />
        </mesh>
        <mesh position={[0.26, 0.48, -0.41]} material={darkAccentMat}>
          <boxGeometry args={[0.05, 0.045, 0.05]} />
        </mesh>

        {/* Highlight beacon ring on floor when player approaches to grab */}
        {highlighted && (
          <mesh position={[0, -0.34, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.48, 0.55, 32]} />
            <meshBasicMaterial color="#10b981" transparent opacity={0.85} side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>

      {/* ==================== PHYSICAL GROCERY ITEMS INSIDE BASKET ==================== */}
      {visualItems.map((item) => {
        const prod = getProductById(item.productId);
        if (!prod) return null;
        return (
          <group key={item.uid} position={item.slot} rotation={[0, item.rotY, 0]}>
            <ProductMesh3D product={prod} scale={0.82} />
          </group>
        );
      })}
    </group>
  );
};
