import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import { CHECKOUT_LANES, TROLLEY_OFFSETS, TROLLEY_SPAWNS } from './storeLayout';
import { gameRefs } from './gameRefs';
import { ShoppingTrolley } from './ShoppingTrolley';

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

const SingleTrolleyController: React.FC<{
  trolleyId: string;
  initialPos: [number, number, number];
  initialYaw: number;
}> = ({ trolleyId, initialPos, initialYaw }) => {
  const groupRef = useRef<THREE.Group>(null);
  const wheelRefs = useRef<THREE.Group[]>([]);
  const prevPosRef = useRef(new THREE.Vector3(...initialPos));

  const grabbedTrolleyId = useGameStore((s) => s.grabbedTrolleyId);
  const prompt = useGameStore((s) => s.prompt);
  const cart = useGameStore((s) => s.cart);
  const screen = useGameStore((s) => s.screen);

  const isGrabbed = grabbedTrolleyId === trolleyId;
  const isHighlighted = !isGrabbed && prompt.type === 'trolley' && prompt.targetId === trolleyId;
  const cartEntries = isGrabbed ? Object.values(cart).filter((e) => e.quantity > 0) : [];

  useEffect(() => {
    gameRefs.trolleys[trolleyId] = {
      pos: new THREE.Vector3(...initialPos),
      yaw: initialYaw,
      wheelAngle: 0,
      grabBlend: 0,
    };
  }, [trolleyId, initialPos, initialYaw]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const live = gameRefs.trolleys[trolleyId];
    const grp = groupRef.current;
    if (!live || !grp) return;

    // Reset sync if store restarted
    const storeRecord = useGameStore.getState().trolleys[trolleyId];
    if (
      storeRecord &&
      !isGrabbed &&
      Math.hypot(storeRecord.position[0] - live.pos.x, storeRecord.position[2] - live.pos.z) > 2.0
    ) {
      live.pos.set(...storeRecord.position);
      live.yaw = storeRecord.rotationY;
    }

    if (isGrabbed) {
      if (screen === 'checkout' || screen === 'invoice') {
        // Park nicely at Checkout Lane 1 during billing
        const park = CHECKOUT_LANES[0].trolleyParkPos;
        live.pos.lerp(new THREE.Vector3(park[0], 0, park[2]), Math.min(1, delta * 8));
        live.yaw = lerpAngle(live.yaw, 0, Math.min(1, delta * 8));
      } else {
        // Smooth grab transition without sudden teleportation
        live.grabBlend = Math.min(1, live.grabBlend + delta * 5.5);

        const yaw = gameRefs.playerYaw;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);

        const targetX = gameRefs.playerPos.x + fwdX * TROLLEY_OFFSETS.forwardDistance;
        const targetZ = gameRefs.playerPos.z + fwdZ * TROLLEY_OFFSETS.forwardDistance;

        const blendFactor = live.grabBlend < 0.99 ? Math.min(1, delta * 12) : 1;
        live.pos.x = THREE.MathUtils.lerp(live.pos.x, targetX, blendFactor);
        live.pos.y = 0;
        live.pos.z = THREE.MathUtils.lerp(live.pos.z, targetZ, blendFactor);
        live.yaw = live.grabBlend < 0.99 ? lerpAngle(live.yaw, yaw, Math.min(1, delta * 12)) : yaw;
      }

      // Compute exact world positions for Left & Right handlebar grips (for Arm IK!)
      const cosY = Math.cos(live.yaw);
      const sinY = Math.sin(live.yaw);
      const localZ = TROLLEY_OFFSETS.handleLocalZ;
      const hw = TROLLEY_OFFSETS.gripHalfWidth;
      const hy = TROLLEY_OFFSETS.handleHeight;

      // Rotate local (lx, hy, localZ) by Y rotation live.yaw:
      // worldX = pos.x + lx * cosY + localZ * sinY
      // worldZ = pos.z - lx * sinY + localZ * cosY
      gameRefs.handleLeftWorld.set(
        live.pos.x - hw * cosY + localZ * sinY,
        hy,
        live.pos.z + hw * sinY + localZ * cosY
      );
      gameRefs.handleRightWorld.set(
        live.pos.x + hw * cosY + localZ * sinY,
        hy,
        live.pos.z - hw * sinY + localZ * cosY
      );
    }

    // Rotate wheels proportional to actual ground travel distance
    const dx = live.pos.x - prevPosRef.current.x;
    const dz = live.pos.z - prevPosRef.current.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.0005) {
      const fwdX = -Math.sin(live.yaw);
      const fwdZ = -Math.cos(live.yaw);
      const sign = dx * fwdX + dz * fwdZ >= 0 ? -1 : 1;
      live.wheelAngle += (sign * dist) / TROLLEY_OFFSETS.wheelRadius;
      for (const w of wheelRefs.current) {
        if (w) w.rotation.x = live.wheelAngle;
      }
    }
    prevPosRef.current.copy(live.pos);

    grp.position.copy(live.pos);
    grp.rotation.y = live.yaw;
  });

  return (
    <ShoppingTrolley
      trolleyId={trolleyId}
      cartEntries={cartEntries}
      highlighted={isHighlighted}
      groupRef={groupRef}
      wheelRefs={wheelRefs}
    />
  );
};

export const TrolleyController: React.FC = () => {
  return (
    <group name="SupermarketTrolleys">
      {TROLLEY_SPAWNS.map((spec) => (
        <SingleTrolleyController
          key={spec.id}
          trolleyId={spec.id}
          initialPos={spec.position}
          initialYaw={spec.rotationY}
        />
      ))}
    </group>
  );
};
