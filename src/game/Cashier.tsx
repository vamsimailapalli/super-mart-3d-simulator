import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CHECKOUT_LANES } from './storeLayout';
import { getCachedAnimations } from './CharacterAnimations';
import { attachHairToHead } from './CharacterHair';
import { useGameStore } from '../store/useGameStore';

/**
 * Realistic human Cashier standing at the billing counters.
 * Uses real cloned RPM/Michelle rigged character with SUPER MART green vest color variant.
 */
const CashierModel: React.FC<{
  position: [number, number, number];
  rotationY: number;
  isPlayerCashier: boolean;
}> = ({ position, rotationY, isPlayerCashier }) => {
  const { scene: rpmScene } = useGLTF('/assets/models/rpm_character.glb');
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<{ idle?: THREE.AnimationAction; talk?: THREE.AnimationAction }>({});

  const screen = useGameStore((s) => s.screen);
  const checkoutPhase = useGameStore((s) => s.checkoutPhase);

  const clonedModel = useMemo(() => {
    const clone = SkeletonUtils.clone(rpmScene);
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const clonedMat = (mat as THREE.MeshStandardMaterial).clone();
          // Give cashier SUPER MART emerald uniform top & dark trousers
          if (mesh.name.includes('Outfit_Top')) {
            clonedMat.color = new THREE.Color('#059669');
          } else if (mesh.name.includes('Outfit_Bottom')) {
            clonedMat.color = new THREE.Color('#1e293b');
          } else if (mesh.name.includes('Headwear')) {
            // Hide cap on cashier for clean professional face visibility
            mesh.visible = false;
          }
          mesh.material = clonedMat;
        }
      }
    });
    return clone;
  }, [rpmScene]);

  useEffect(() => {
    const anims = getCachedAnimations();
    if (!anims) return;
    const mixer = new THREE.AnimationMixer(clonedModel);
    mixerRef.current = mixer;

    const idleAct = mixer.clipAction(anims.masculine.idle);
    const talkAct = mixer.clipAction(anims.masculine.talk);
    idleAct.play();
    actionsRef.current = { idle: idleAct, talk: talkAct };

    const detachHair = attachHairToHead(clonedModel, 'short', '#1e1b18');

    return () => {
      detachHair();
      mixer.stopAllAction();
    };
  }, [clonedModel]);

  useFrame((_, delta) => {
    if (!mixerRef.current) return;
    const isInteracting = isPlayerCashier && (screen === 'checkout' || checkoutPhase === 'paid');
    const { idle, talk } = actionsRef.current;

    if (idle && talk) {
      if (isInteracting && !talk.isRunning()) {
        talk.reset().fadeIn(0.25).play();
        idle.fadeOut(0.25);
      } else if (!isInteracting && !idle.isRunning()) {
        idle.reset().fadeIn(0.35).play();
        talk.fadeOut(0.35);
      }
    }

    mixerRef.current.update(Math.min(delta, 0.05));
  });

  return (
    <group ref={groupRef} position={position} rotation={[0, rotationY, 0]}>
      <primitive object={clonedModel} />
    </group>
  );
};

export const Cashier: React.FC = () => {
  return (
    <group name="StoreCashiers">
      {CHECKOUT_LANES.map((lane) => (
        <CashierModel
          key={`cashier-${lane.id}`}
          position={lane.cashierPos}
          rotationY={-Math.PI / 2} // Facing left (-X) toward customer & conveyor belt
          isPlayerCashier={lane.isPlayerLane}
        />
      ))}
    </group>
  );
};
