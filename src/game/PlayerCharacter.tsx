import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CharacterAnimState } from '../state/gameTypes';
import { getCachedAnimations } from './CharacterAnimations';
import { ArmChain, findArmChain, solveTwoBoneArmIK } from './ArmIK';
import { attachHairToHead } from './CharacterHair';
import { gameRefs } from './gameRefs';
import { useGameStore } from '../store/useGameStore';
import { GroceryBag3D } from './GroceryBag3D';

const _poleLeft = new THREE.Vector3();
const _poleRight = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _footScratch = new THREE.Vector3();
const _handBagScratch = new THREE.Vector3();

/**
 * Realistic human player character with full skeletal rig, smooth AnimationMixer
 * state machine across all 14 states, speed-matched foot cadence, and real-time
 * 2-bone analytical Arm IK that locks both hands onto the shopping trolley handle.
 */
export const PlayerCharacter: React.FC = () => {
  const { scene: rpmScene } = useGLTF('/assets/models/rpm_character.glb');
  const rootGroupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const activeClipKeyRef = useRef<string>('idle');
  const armChainsRef = useRef<{ left: ArmChain | null; right: ArmChain | null }>({
    left: null,
    right: null,
  });
  const spineBoneRef = useRef<THREE.Object3D | null>(null);
  const spineBaseBoneRef = useRef<THREE.Object3D | null>(null);
  const footBonesRef = useRef<{ left: THREE.Object3D | null; right: THREE.Object3D | null }>({
    left: null,
    right: null,
  });
  const bagGroupRef = useRef<THREE.Group>(null);

  const playerModel = useMemo(() => {
    const clone = SkeletonUtils.clone(rpmScene);
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;

        // Style player in a crisp modern casual shopper outfit (warm navy polo + chinos)
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const clonedMat = (mat as THREE.MeshStandardMaterial).clone();
          if (mesh.name.includes('Outfit_Top')) {
            clonedMat.color = new THREE.Color('#2563eb');
            clonedMat.roughness = 0.72;
          } else if (mesh.name.includes('Outfit_Bottom')) {
            clonedMat.color = new THREE.Color('#334155');
            clonedMat.roughness = 0.78;
          } else if (mesh.name.includes('Outfit_Footwear')) {
            clonedMat.color = new THREE.Color('#f8fafc');
            clonedMat.roughness = 0.55;
          } else if (mesh.name.includes('Headwear')) {
            // Keep clean visible face/hair without obscuring sunglasses/hat if any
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

    const mixer = new THREE.AnimationMixer(playerModel);
    mixerRef.current = mixer;

    const m = anims.masculine;
    const map: Record<string, THREE.AnimationAction> = {
      idle: mixer.clipAction(m.idle),
      walk: mixer.clipAction(m.walk),
      fastWalk: mixer.clipAction(m.fastWalk),
      run: mixer.clipAction(m.run),
      walkBack: mixer.clipAction(m.walkBack),
      turnLeft: mixer.clipAction(m.turnLeft),
      turnRight: mixer.clipAction(m.turnRight),
      talk: mixer.clipAction(m.talk),
      celebrate: mixer.clipAction(m.celebrate),
      pickUp: mixer.clipAction(m.pickUp),
      placeProduct: mixer.clipAction(m.placeProduct),
    };

    map.pickUp.setLoop(THREE.LoopOnce, 1);
    map.pickUp.clampWhenFinished = false;
    map.placeProduct.setLoop(THREE.LoopOnce, 1);
    map.placeProduct.clampWhenFinished = false;

    map.idle.play();
    actionsRef.current = map;
    activeClipKeyRef.current = 'idle';

    armChainsRef.current = {
      left: findArmChain(playerModel, 'Left'),
      right: findArmChain(playerModel, 'Right'),
    };
    spineBoneRef.current = playerModel.getObjectByName('Spine1') || null;
    spineBaseBoneRef.current = playerModel.getObjectByName('Spine') || null;
    footBonesRef.current = {
      left: playerModel.getObjectByName('LeftToeBase') || playerModel.getObjectByName('LeftFoot') || null,
      right: playerModel.getObjectByName('RightToeBase') || playerModel.getObjectByName('RightFoot') || null,
    };

    const detachHair = attachHairToHead(playerModel, 'parted', '#1e1b18');

    return () => {
      detachHair();
      mixer.stopAllAction();
    };
  }, [playerModel]);

  const screen = useGameStore((s) => s.screen);
  const checkoutPhase = useGameStore((s) => s.checkoutPhase);
  const playerCarryingBag = useGameStore((s) => s.playerCarryingBag);
  const playerBagProductIds = useGameStore((s) => s.playerBagProductIds);
  const journeyStage = useGameStore((s) => s.journeyStage);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (!rootGroupRef.current) return;

    // Sync world transform from physics controller
    rootGroupRef.current.position.copy(gameRefs.playerPos);
    rootGroupRef.current.rotation.y = gameRefs.playerYaw;

    const mixer = mixerRef.current;
    const actions = actionsRef.current;
    if (!mixer || !actions.idle) return;

    // Select locomotion / state-machine clip
    const state: CharacterAnimState = gameRefs.playerAnim;
    let targetClipKey = 'idle';
    let timeScale = 1.0;

    if (screen === 'checkout') {
      targetClipKey = checkoutPhase === 'scanning' ? 'placeProduct' : 'talk';
    } else if (screen === 'invoice') {
      targetClipKey = 'celebrate';
    } else if (
      journeyStage === 'REACHED_CAR' ||
      journeyStage === 'ENTERING_CAR' ||
      journeyStage === 'CAR_DEPARTING'
    ) {
      targetClipKey = 'idle';
    } else {
      switch (state) {
        case 'walk':
        case 'pushTrolley': {
          targetClipKey = 'walk';
          timeScale = THREE.MathUtils.clamp(gameRefs.playerSpeed / 1.75, 0.65, 1.45);
          break;
        }
        case 'fastWalk': {
          targetClipKey = 'fastWalk';
          timeScale = THREE.MathUtils.clamp(gameRefs.playerSpeed / 2.8, 0.85, 1.3);
          break;
        }
        case 'run': {
          targetClipKey = 'run';
          timeScale = THREE.MathUtils.clamp(gameRefs.playerSpeed / 4.2, 0.85, 1.3);
          break;
        }
        case 'turnLeft': {
          targetClipKey = 'turnLeft';
          timeScale = 1.0;
          break;
        }
        case 'turnRight': {
          targetClipKey = 'turnRight';
          timeScale = 1.0;
          break;
        }
        case 'pickUp':
        case 'holdObject': {
          targetClipKey = 'pickUp';
          break;
        }
        case 'placeProduct': {
          targetClipKey = 'placeProduct';
          break;
        }
        case 'interactCashier': {
          targetClipKey = 'talk';
          break;
        }
        case 'celebrate': {
          targetClipKey = 'celebrate';
          break;
        }
        case 'stop':
        case 'releaseTrolley':
        case 'pushTrolleyIdle':
        case 'idle':
        default: {
          targetClipKey = 'idle';
          break;
        }
      }
    }

    // Smooth cross-fade between animation clips
    if (targetClipKey !== activeClipKeyRef.current && actions[targetClipKey]) {
      const prevAction = actions[activeClipKeyRef.current];
      const nextAction = actions[targetClipKey];
      nextAction.reset();
      nextAction.setEffectiveTimeScale(timeScale);
      nextAction.setEffectiveWeight(1);
      nextAction.play();
      if (prevAction && prevAction !== nextAction) {
        prevAction.crossFadeTo(nextAction, 0.2, true);
      }
      activeClipKeyRef.current = targetClipKey;
    } else if (actions[activeClipKeyRef.current]) {
      actions[activeClipKeyRef.current].setEffectiveTimeScale(timeScale);
    }

    mixer.update(delta);

    // Subtle natural torso forward lean while pushing trolley (brings shoulders cleanly into IK range)
    if (gameRefs.handleGripWeight > 0.05) {
      if (spineBaseBoneRef.current) spineBaseBoneRef.current.rotation.x += 0.1 * gameRefs.handleGripWeight;
      if (spineBoneRef.current) spineBoneRef.current.rotation.x += 0.1 * gameRefs.handleGripWeight;
    }

    // Smoothly blend hand-to-handle IK weight with snappy lock when pushing
    const wantsTrolleyHands =
      Boolean(gameRefs.grabbedTrolleyId) &&
      screen === 'playing' &&
      state !== 'pickUp' &&
      state !== 'holdObject' &&
      state !== 'placeProduct';

    if (wantsTrolleyHands) {
      gameRefs.handleGripWeight =
        gameRefs.handleGripWeight > 0.94
          ? 1.0
          : THREE.MathUtils.lerp(gameRefs.handleGripWeight, 1.0, Math.min(1, delta * 16));
    } else {
      gameRefs.handleGripWeight = THREE.MathUtils.lerp(
        gameRefs.handleGripWeight,
        0,
        Math.min(1, delta * 12)
      );
    }

    // Compute world pole vectors (elbows point backward, downward, and slightly outward)
    const yaw = gameRefs.playerYaw;
    _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    _right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    if (gameRefs.handleGripWeight > 0.01) {
      _poleLeft.copy(_forward).multiplyScalar(-0.65).addScaledVector(_right, -0.35).setY(-0.65).normalize();
      _poleRight.copy(_forward).multiplyScalar(-0.65).addScaledVector(_right, 0.35).setY(-0.65).normalize();

      if (armChainsRef.current.left) {
        solveTwoBoneArmIK(
          armChainsRef.current.left,
          gameRefs.handleLeftWorld,
          _poleLeft,
          gameRefs.handleGripWeight,
          1.0
        );
      }
      if (armChainsRef.current.right) {
        solveTwoBoneArmIK(
          armChainsRef.current.right,
          gameRefs.handleRightWorld,
          _poleRight,
          gameRefs.handleGripWeight,
          1.0
        );
      }
    } else if (gameRefs.pickupReachWeight > 0.01 && armChainsRef.current.right) {
      // Right hand IK reach during product pickup
      _poleRight.copy(_forward).multiplyScalar(-0.45).addScaledVector(_right, 0.5).setY(-0.7).normalize();
      solveTwoBoneArmIK(
        armChainsRef.current.right,
        gameRefs.pickupReachTarget,
        _poleRight,
        gameRefs.pickupReachWeight,
        0.8
      );
    }

    // Record exact live hand & foot bone positions for verification & telemetry
    if (armChainsRef.current.left) {
      armChainsRef.current.left.hand.getWorldPosition(gameRefs.leftHandWorld);
    }
    if (armChainsRef.current.right) {
      armChainsRef.current.right.hand.getWorldPosition(gameRefs.rightHandWorld);
    }
    if (footBonesRef.current.left) {
      footBonesRef.current.left.getWorldPosition(_footScratch);
      gameRefs.leftFootY = _footScratch.y;
    }
    if (footBonesRef.current.right) {
      footBonesRef.current.right.getWorldPosition(_footScratch);
      gameRefs.rightFootY = _footScratch.y;
    }

    // Sync carried grocery bag cleanly to player's right hand bone
    if (bagGroupRef.current) {
      bagGroupRef.current.visible = playerCarryingBag;
      if (playerCarryingBag) {
        if (armChainsRef.current.right) {
          armChainsRef.current.right.hand.getWorldPosition(_handBagScratch);
          bagGroupRef.current.position.copy(_handBagScratch);
        } else {
          bagGroupRef.current.position.set(
            gameRefs.playerPos.x + 0.24,
            0.78,
            gameRefs.playerPos.z
          );
        }
        bagGroupRef.current.rotation.y = gameRefs.playerYaw;
      }
    }
  });

  return (
    <>
      <group ref={rootGroupRef} name="PlayerCharacterRoot">
        {/* Rotate RPM model 180° around Y so local -Z is facing forward consistently */}
        <group rotation={[0, Math.PI, 0]}>
          <primitive object={playerModel} />
        </group>
      </group>
      <group ref={bagGroupRef} visible={false}>
        <GroceryBag3D productIds={playerBagProductIds} />
      </group>
    </>
  );
};
