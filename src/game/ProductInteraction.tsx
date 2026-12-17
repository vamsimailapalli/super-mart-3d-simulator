import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import { getProductById } from './ProductInventory';
import { ProductMesh3D } from './ProductModels';
import { gameRefs } from './gameRefs';

const _startVec = new THREE.Vector3();
const _handVec = new THREE.Vector3();
const _endVec = new THREE.Vector3();
const _currVec = new THREE.Vector3();

/**
 * Renders the real 3D product held in the player's hand during pickup
 * and smoothly arcs it into the shopping trolley basket.
 */
export const ProductInteraction: React.FC = () => {
  const activePickupEffect = useGameStore((s) => s.activePickupEffect);
  const clearActivePickupEffect = useGameStore((s) => s.clearActivePickupEffect);
  const flyingRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!activePickupEffect || !flyingRef.current) return;
    const elapsed = (performance.now() - activePickupEffect.startedAt) / 720;
    if (elapsed >= 1) {
      clearActivePickupEffect();
      return;
    }

    const grabbedId = gameRefs.grabbedTrolleyId;
    const tState = grabbedId ? gameRefs.trolleys[grabbedId] : null;
    if (tState) {
      _endVec.set(tState.pos.x, 0.72, tState.pos.z);
    } else {
      _endVec.set(gameRefs.playerPos.x, 1.05, gameRefs.playerPos.z);
    }

    _startVec.set(
      activePickupEffect.startPos[0],
      activePickupEffect.startPos[1] + 0.1,
      activePickupEffect.startPos[2]
    );
    _handVec.copy(gameRefs.rightHandWorld);
    if (_handVec.lengthSq() < 0.01) {
      _handVec.set(gameRefs.playerPos.x, 1.15, gameRefs.playerPos.z);
    }

    if (elapsed < 0.52) {
      // Phase 1: Shelf -> Player's right hand (briefly held visibly in-hand)
      const t = Math.min(1, elapsed / 0.34);
      _currVec.lerpVectors(_startVec, _handVec, t);
    } else {
      // Phase 2: Hand -> Trolley basket arc
      const t = (elapsed - 0.52) / 0.48;
      _currVec.lerpVectors(_handVec, _endVec, t);
      _currVec.y += Math.sin(t * Math.PI) * 0.28;
    }

    flyingRef.current.position.copy(_currVec);
    flyingRef.current.rotation.y = gameRefs.playerYaw + elapsed * Math.PI;
  });

  if (!activePickupEffect) return null;
  const flyingProduct = getProductById(activePickupEffect.productId);
  if (!flyingProduct) return null;

  return (
    <group ref={flyingRef} position={activePickupEffect.startPos}>
      <ProductMesh3D product={flyingProduct} highlighted />
    </group>
  );
};
