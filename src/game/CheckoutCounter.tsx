import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CHECKOUT_LANES, SELF_CHECKOUT_KIOSKS } from './storeLayout';
import {
  getCheckoutTowerTexture,
  getConveyorBeltTexture,
  getPOSScreenTexture,
} from './ProceduralTextures';
import { useGameStore } from '../store/useGameStore';
import { getProductById } from './ProductInventory';
import { ProductMesh3D } from './ProductModels';

const CheckoutLaneUnit: React.FC<{
  lane: (typeof CHECKOUT_LANES)[number];
  laneNumber: number;
  beltTexture: THREE.CanvasTexture;
  posScreenTex: THREE.CanvasTexture;
}> = ({ lane, laneNumber, beltTexture, posScreenTex }) => {
  const screen = useGameStore((s) => s.screen);
  const checkoutPhase = useGameStore((s) => s.checkoutPhase);
  const cart = useGameStore((s) => s.cart);
  const checkoutScanningIndex = useGameStore((s) => s.checkoutScanningIndex);
  const laserRef = useRef<THREE.Mesh>(null);
  const towerTex = useMemo(
    () => getCheckoutTowerTexture(laneNumber, lane.isPlayerLane),
    [laneNumber, lane.isPlayerLane]
  );

  const beltItems = useMemo(() => {
    if (!lane.isPlayerLane) return [];
    return Object.values(cart)
      .filter((e) => e.quantity > 0)
      .slice(0, 6)
      .map((e) => getProductById(e.productId))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [cart, lane.isPlayerLane]);

  useFrame((_, delta) => {
    if (lane.isPlayerLane && screen === 'checkout' && checkoutPhase === 'scanning') {
      beltTexture.offset.y -= delta * 0.45;
      if (laserRef.current) {
        const mat = laserRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.55 + Math.sin(performance.now() * 0.025) * 0.4;
      }
    }
  });

  return (
    <group position={lane.counterPos}>
      {/* Main checkout desk body (granite + brushed steel) */}
      <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.08, 0.88, 3.65]} />
        <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.25} />
      </mesh>
      {/* Stainless steel edge trim */}
      <mesh position={[0, 0.89, 0]} receiveShadow>
        <boxGeometry args={[1.12, 0.04, 3.7]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.24} />
      </mesh>

      {/* Moving rubber conveyor belt */}
      <mesh position={[-0.14, 0.918, -0.38]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.56, 2.15]} />
        <meshStandardMaterial map={beltTexture} roughness={0.82} />
      </mesh>

      {/* Barcode scanner glass window + glowing red laser */}
      <mesh position={[-0.14, 0.919, 0.82]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.32, 0.34]} />
        <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.8} />
      </mesh>
      <mesh ref={laserRef} position={[-0.14, 0.925, 0.82]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.26, 0.02]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.85} />
      </mesh>

      {/* Cash register drawer */}
      <mesh position={[0.28, 0.96, 1.05]} castShadow>
        <boxGeometry args={[0.42, 0.12, 0.44]} />
        <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* POS Monitor Stand & Illuminated Display */}
      <mesh position={[0.28, 1.18, 0.85]}>
        <cylinderGeometry args={[0.035, 0.045, 0.38, 10]} />
        <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} />
      </mesh>
      <group position={[0.24, 1.4, 0.82]} rotation={[0, -0.4, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.44, 0.32, 0.04]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, -0.024]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.4, 0.27]} />
          <meshStandardMaterial
            map={posScreenTex}
            emissiveMap={posScreenTex}
            emissive="#ffffff"
            emissiveIntensity={0.5}
          />
        </mesh>
      </group>

      {/* UPI / Card Pinpad Terminal */}
      <group position={[-0.36, 0.96, 1.0]} rotation={[0.35, -0.5, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.1, 0.14, 0.04]} />
          <meshStandardMaterial color="#0f172a" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.03, 0.022]}>
          <planeGeometry args={[0.08, 0.06]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.65} />
        </mesh>
      </group>

      {/* Bagging station & SUPER MART eco-shopping bags */}
      <mesh position={[0, 0.91, 1.45]} receiveShadow>
        <boxGeometry args={[0.96, 0.03, 0.72]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.28} />
      </mesh>
      {[-0.22, 0.18].map((bx, i) => (
        <mesh key={`bag-${i}`} position={[bx, 1.06, 1.46]} castShadow>
          <boxGeometry args={[0.24, 0.28, 0.16]} />
          <meshStandardMaterial color={i === 0 ? '#10b981' : '#f8fafc'} roughness={0.65} />
        </mesh>
      ))}

      {/* Lane overhead illuminated number tower */}
      <mesh position={[-0.42, 1.85, -1.65]}>
        <cylinderGeometry args={[0.028, 0.028, 1.9, 10]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[-0.42, 2.75, -1.65]}>
        <boxGeometry args={[0.46, 0.42, 0.14]} />
        <meshStandardMaterial
          color={lane.isPlayerLane ? '#064e3b' : '#1e293b'}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[-0.42, 2.75, -1.575]}>
        <planeGeometry args={[0.42, 0.38]} />
        <meshStandardMaterial
          map={towerTex}
          emissiveMap={towerTex}
          emissive="#ffffff"
          emissiveIntensity={lane.isPlayerLane ? 0.75 : 0.35}
        />
      </mesh>
      <mesh position={[-0.42, 2.75, -1.725]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.42, 0.38]} />
        <meshStandardMaterial
          map={towerTex}
          emissiveMap={towerTex}
          emissive="#ffffff"
          emissiveIntensity={lane.isPlayerLane ? 0.75 : 0.35}
        />
      </mesh>

      {/* Products physically placed on the conveyor belt during checkout */}
      {lane.isPlayerLane &&
        (screen === 'checkout' || checkoutPhase === 'paid') &&
        beltItems.map((prod, idx) => {
          const zOffset = -1.15 + idx * 0.38 + (checkoutScanningIndex > idx ? 0.55 : 0);
          return (
            <group key={`belt-prod-${prod.id}-${idx}`} position={[-0.14, 0.92, Math.min(zOffset, 1.0)]}>
              <ProductMesh3D product={prod} scale={0.95} />
            </group>
          );
        })}
    </group>
  );
};

export const CheckoutCounter: React.FC = () => {
  const beltTex = useMemo(() => getConveyorBeltTexture(), []);
  const posScreenTex = useMemo(() => getPOSScreenTexture(), []);
  const canExitCompleted = useGameStore((s) => s.canExitCompleted);
  const securityAlertActive = useGameStore((s) => s.securityAlertActive);
  const prompt = useGameStore((s) => s.prompt);

  return (
    <group name="BillingArea">
      {CHECKOUT_LANES.map((lane, idx) => (
        <CheckoutLaneUnit
          key={lane.id}
          lane={lane}
          laneNumber={idx + 1}
          beltTexture={beltTex}
          posScreenTex={posScreenTex}
        />
      ))}

      {/* Self-Checkout Express Kiosks */}
      {SELF_CHECKOUT_KIOSKS.map((kiosk) => {
        const isHighlighted = prompt.type === 'self_checkout' && prompt.targetId === kiosk.id;
        return (
          <group key={kiosk.id} position={kiosk.position}>
            {/* Kiosk Base Cabinet */}
            <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.78, 0.9, 0.65]} />
              <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.3} />
            </mesh>
            {/* Stainless Countertop & Bagging Scale */}
            <mesh position={[0, 0.92, 0]}>
              <boxGeometry args={[0.82, 0.04, 0.68]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
            </mesh>
            {/* Touchscreen Terminal Head */}
            <mesh position={[0, 1.38, 0.14]} rotation={[-0.25, 0, 0]} castShadow>
              <boxGeometry args={[0.48, 0.36, 0.06]} />
              <meshStandardMaterial color="#1e293b" roughness={0.3} />
            </mesh>
            <mesh position={[0, 1.38, 0.105]} rotation={[-0.25, Math.PI, 0]}>
              <planeGeometry args={[0.42, 0.3]} />
              <meshStandardMaterial
                color="#0ea5e9"
                emissive={isHighlighted ? '#10b981' : '#38bdf8'}
                emissiveIntensity={0.85}
              />
            </mesh>
            {/* Flatbed Barcode Scanner Laser */}
            <mesh position={[0.16, 0.945, -0.08]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.24, 0.24]} />
              <meshStandardMaterial color="#020617" roughness={0.1} />
            </mesh>
            <mesh position={[0.16, 0.95, -0.08]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.2, 0.015]} />
              <meshBasicMaterial color="#ef4444" />
            </mesh>
            {/* Highlight beacon */}
            {isHighlighted && (
              <mesh position={[0, 0.02, -0.65]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.38, 0.46, 28]} />
                <meshBasicMaterial color="#10b981" transparent opacity={0.85} side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* EAS Security Exit Pedestals (flash RED on theft-prevention alert) */}
      {[-0.65, 1.65].map((px, idx) => (
        <group key={`eas-${idx}`} position={[px, 0, 18.6]}>
          <mesh position={[0, 0.78, 0]} castShadow>
            <boxGeometry args={[0.08, 1.56, 0.44]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[0, 1.52, 0]}>
            <boxGeometry args={[0.09, 0.08, 0.45]} />
            <meshStandardMaterial
              color={securityAlertActive ? '#ef4444' : canExitCompleted ? '#10b981' : '#38bdf8'}
              emissive={securityAlertActive ? '#ef4444' : canExitCompleted ? '#10b981' : '#38bdf8'}
              emissiveIntensity={securityAlertActive ? 2.2 : 1.1}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};
