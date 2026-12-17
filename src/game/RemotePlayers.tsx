import React, { useEffect, useMemo, useRef } from 'react';
import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RemotePlayerState } from '../state/gameTypes';
import { useGameStore } from '../store/useGameStore';
import { getCachedAnimations } from './CharacterAnimations';
import { ShoppingTrolley } from './ShoppingTrolley';
import { ArmChain, findArmChain, solveTwoBoneArmIK } from './ArmIK';
import { attachHairToHead } from './CharacterHair';
import { TROLLEY_OFFSETS } from './storeLayout';

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

const SingleRemotePlayer: React.FC<{ remote: RemotePlayerState }> = ({ remote }) => {
  const { scene: rpmScene } = useGLTF('/assets/models/rpm_character.glb');
  const rootRef = useRef<THREE.Group>(null);
  const trolleyRef = useRef<THREE.Group>(null);
  const wheelRefs = useRef<THREE.Group[]>([]);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const activeClipRef = useRef<string>('idle');
  const armChainsRef = useRef<{ left: ArmChain | null; right: ArmChain | null }>({
    left: null,
    right: null,
  });

  const posRef = useRef(new THREE.Vector3(...remote.position));
  const yawRef = useRef(remote.rotationY);
  const wheelAngleRef = useRef(0);
  const latestRef = useRef(remote);
  latestRef.current = remote;

  const model = useMemo(() => {
    const clone = SkeletonUtils.clone(rpmScene);
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const m = (mat as THREE.MeshStandardMaterial).clone();
          if (mesh.name.includes('Outfit_Top')) {
            m.color = new THREE.Color(remote.color || '#ef4444');
          } else if (mesh.name.includes('Headwear')) {
            mesh.visible = false;
          }
          mesh.material = m;
        }
      }
    });
    return clone;
  }, [rpmScene, remote.color]);

  useEffect(() => {
    const anims = getCachedAnimations();
    if (!anims) return;
    const mixer = new THREE.AnimationMixer(model);
    mixerRef.current = mixer;
    const m = anims.masculine;
    const map: Record<string, THREE.AnimationAction> = {
      idle: mixer.clipAction(m.idle),
      walk: mixer.clipAction(m.walk),
      fastWalk: mixer.clipAction(m.fastWalk),
      run: mixer.clipAction(m.run),
      pickUp: mixer.clipAction(m.pickUp),
      celebrate: mixer.clipAction(m.celebrate),
    };
    map.idle.play();
    actionsRef.current = map;
    armChainsRef.current = {
      left: findArmChain(model, 'Left'),
      right: findArmChain(model, 'Right'),
    };
    const detachHair = attachHairToHead(model, 'short', '#27201c');
    return () => {
      detachHair();
      mixer.stopAllAction();
    };
  }, [model]);

  const leftGrip = useRef(new THREE.Vector3());
  const rightGrip = useRef(new THREE.Vector3());
  const poleL = useRef(new THREE.Vector3());
  const poleR = useRef(new THREE.Vector3());

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const data = latestRef.current;
    const prevX = posRef.current.x;
    const prevZ = posRef.current.z;

    posRef.current.lerp(new THREE.Vector3(...data.position), Math.min(1, delta * 12));
    yawRef.current = lerpAngle(yawRef.current, data.rotationY, Math.min(1, delta * 12));

    if (rootRef.current) {
      rootRef.current.position.copy(posRef.current);
      rootRef.current.rotation.y = yawRef.current;
    }

    const mixer = mixerRef.current;
    const actions = actionsRef.current;
    if (mixer && actions.idle) {
      let nextClip = 'idle';
      if (data.animState === 'run') nextClip = 'run';
      else if (data.animState === 'fastWalk') nextClip = 'fastWalk';
      else if (data.animState === 'walk' || data.animState === 'pushTrolley') nextClip = 'walk';
      else if (data.animState === 'pickUp' || data.animState === 'holdObject') nextClip = 'pickUp';
      else if (data.animState === 'celebrate') nextClip = 'celebrate';

      if (nextClip !== activeClipRef.current && actions[nextClip]) {
        actions[activeClipRef.current]?.fadeOut(0.2);
        actions[nextClip].reset().fadeIn(0.2).play();
        activeClipRef.current = nextClip;
      }
      mixer.update(delta);
    }

    if (data.hasTrolley && trolleyRef.current) {
      const yaw = yawRef.current;
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const tx = posRef.current.x + fwdX * TROLLEY_OFFSETS.forwardDistance;
      const tz = posRef.current.z + fwdZ * TROLLEY_OFFSETS.forwardDistance;

      trolleyRef.current.position.set(tx, 0, tz);
      trolleyRef.current.rotation.y = yaw;

      const moved = Math.hypot(posRef.current.x - prevX, posRef.current.z - prevZ);
      if (moved > 0.001) {
        wheelAngleRef.current -= moved / TROLLEY_OFFSETS.wheelRadius;
        for (const w of wheelRefs.current) {
          if (w) w.rotation.x = wheelAngleRef.current;
        }
      }

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const lz = TROLLEY_OFFSETS.handleLocalZ;
      const hw = TROLLEY_OFFSETS.gripHalfWidth;
      const hy = TROLLEY_OFFSETS.handleHeight;

      leftGrip.current.set(tx - hw * cosY + lz * sinY, hy, tz + hw * sinY + lz * cosY);
      rightGrip.current.set(tx + hw * cosY + lz * sinY, hy, tz - hw * sinY + lz * cosY);
      poleL.current.set(-fwdX * 0.65 - cosY * 0.35, -0.65, -fwdZ * 0.65 + sinY * 0.35).normalize();
      poleR.current.set(-fwdX * 0.65 + cosY * 0.35, -0.65, -fwdZ * 0.65 - sinY * 0.35).normalize();

      if (armChainsRef.current.left) {
        solveTwoBoneArmIK(armChainsRef.current.left, leftGrip.current, poleL.current, 1.0, 0.9);
      }
      if (armChainsRef.current.right) {
        solveTwoBoneArmIK(armChainsRef.current.right, rightGrip.current, poleR.current, 1.0, 0.9);
      }
    }
  });

  return (
    <>
      <group ref={rootRef} position={remote.position}>
        <group rotation={[0, Math.PI, 0]}>
          <primitive object={model} />
        </group>
        {/* Crisp Floating Player Name Tag */}
        <Html position={[0, 2.08, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <div
            style={{
              padding: '3px 10px',
              borderRadius: 999,
              background: 'rgba(15, 23, 42, 0.85)',
              color: '#ffffff',
              fontSize: 11,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              border: `1px solid ${remote.color}`,
              boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
            }}
          >
            {remote.name} • {remote.cartCount} items
          </div>
        </Html>
      </group>
      {remote.hasTrolley && (
        <ShoppingTrolley
          trolleyId={`remote-trolley-${remote.id}`}
          groupRef={trolleyRef}
          wheelRefs={wheelRefs}
        />
      )}
    </>
  );
};

export const RemotePlayers: React.FC = () => {
  const remotePlayers = useGameStore((s) => s.remotePlayers);
  const list = Object.values(remotePlayers);
  if (list.length === 0) return null;

  return (
    <group name="MultiplayerRemotePlayers">
      {list.map((rp) => (
        <SingleRemotePlayer key={rp.id} remote={rp} />
      ))}
    </group>
  );
};
