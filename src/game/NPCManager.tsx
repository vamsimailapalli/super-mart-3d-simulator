import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getCachedAnimations } from './CharacterAnimations';
import {
  buildCorridorPath,
  buildExitToCarRoute,
  claimCheckoutSlot,
  findAStarPath,
  getCheckoutQueuePosition,
  npcNavDebugMap,
  releaseCheckoutSlot,
  SHELF_BROWSE_STOPS,
} from './NPCNavigation';
import { CustomerAIState, getActiveNPCsForQuality, NPCDefinition } from './CustomerAI';
import { resolveCircleObstaclesXZ } from './collisionUtils';
import { gameRefs } from './gameRefs';
import { ShoppingTrolley } from './ShoppingTrolley';
import { ArmChain, findArmChain, solveTwoBoneArmIK } from './ArmIK';
import { attachHairToHead, HairStyleType } from './CharacterHair';
import { CHECKOUT_LANES, TROLLEY_OFFSETS } from './storeLayout';
import { useGameStore } from '../store/useGameStore';
import { PRODUCT_CATALOG } from './ProductInventory';
import { ProductMesh3D } from './ProductModels';
import { GroceryBag3D } from './GroceryBag3D';
import { npcLivePositions } from './npcRegistry';
import { perfTelemetry } from './DeviceCapabilities';
import {
  cinematicTelemetry,
  getCarDoorFaceYaw,
  getDriverSeatWorldPos,
  getDriverStandPoint,
  ParkingBayState,
  reserveCarForNpc,
} from './ParkingSystem';
import { gameAudio } from './GameAudio';

const _handWorldPos = new THREE.Vector3();

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const HandheldBasket: React.FC = () => (
  <group>
    <mesh castShadow>
      <boxGeometry args={[0.28, 0.17, 0.38]} />
      <meshStandardMaterial color="#059669" roughness={0.48} />
    </mesh>
    <mesh position={[0, 0.09, 0]}>
      <boxGeometry args={[0.26, 0.02, 0.36]} />
      <meshStandardMaterial color="#0f172a" roughness={0.7} />
    </mesh>
  </group>
);

const StockUtilityCart: React.FC = () => (
  <group>
    <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.58, 0.06, 0.96]} />
      <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.56, 0.45]} castShadow>
      <boxGeometry args={[0.56, 0.8, 0.04]} />
      <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
    </mesh>
    <mesh position={[0, 0.38, -0.1]} castShadow>
      <boxGeometry args={[0.48, 0.42, 0.58]} />
      <meshStandardMaterial color="#c49a6c" roughness={0.82} />
    </mesh>
    <mesh position={[0, 0.72, -0.1]} castShadow>
      <boxGeometry args={[0.4, 0.28, 0.46]} />
      <meshStandardMaterial color="#b5895a" roughness={0.82} />
    </mesh>
  </group>
);

const CleaningScrubberCart: React.FC = () => (
  <group>
    <mesh position={[0, 0.22, 0]} castShadow>
      <boxGeometry args={[0.5, 0.34, 0.7]} />
      <meshStandardMaterial color="#0284c7" roughness={0.4} />
    </mesh>
    <mesh position={[0, 0.62, 0.32]} castShadow>
      <boxGeometry args={[0.46, 0.55, 0.04]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.7} />
    </mesh>
    <mesh position={[0, 0.04, -0.32]}>
      <cylinderGeometry args={[0.22, 0.22, 0.06, 16]} />
      <meshStandardMaterial color="#facc15" roughness={0.6} />
    </mesh>
  </group>
);

const SingleCustomerNPC: React.FC<{ def: NPCDefinition }> = ({ def }) => {
  const { scene: rpmScene } = useGLTF('/assets/models/rpm_character.glb');
  const { scene: michelleScene } = useGLTF('/assets/models/michelle.glb');

  const rootRef = useRef<THREE.Group>(null);
  const trolleyRef = useRef<THREE.Group>(null);
  const stockCartRef = useRef<THREE.Group>(null);
  const cleanCartRef = useRef<THREE.Group>(null);
  const basketRef = useRef<THREE.Group>(null);
  const bagGroupRef = useRef<THREE.Group>(null);
  const heldItemRef = useRef<THREE.Group>(null);
  const rightHandBoneRef = useRef<THREE.Object3D | null>(null);
  const wheelRefs = useRef<THREE.Group[]>([]);
  const lodFrameSkipRef = useRef(0);
  const lodAccumDeltaRef = useRef(0);
  const assignedBayRef = useRef<ParkingBayState | null>(null);
  const carryingBagRef = useRef(false);
  const doorSoundPlayedRef = useRef(false);
  const boardStartPosRef = useRef(new THREE.Vector3());
  const boardStartYawRef = useRef(0);
  const walkStuckTimerRef = useRef(0);
  const lastProgressPosRef = useRef(new THREE.Vector3());
  const recalcCountRef = useRef(0);
  const failureReasonRef = useRef<string | null>(null);
  const driverTargetRef = useRef<[number, number] | null>(null);
  const navGoalRef = useRef<[number, number] | null>(null);
  const queueSlotRef = useRef(0);
  const [bagProductIds, setBagProductIds] = useState<string[]>([]);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<{
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    talk?: THREE.AnimationAction;
    pick?: THREE.AnimationAction;
  }>({});
  const armChainsRef = useRef<{ left: ArmChain | null; right: ArmChain | null }>({
    left: null,
    right: null,
  });

  const posRef = useRef(new THREE.Vector3(def.startPos[0], 0, def.startPos[1]));
  const yawRef = useRef(def.startYaw);
  const initialState: CustomerAIState =
    def.role === 'floorCleaner'
      ? 'EMP_CLEAN_AISLE'
      : def.role === 'stockWorker'
        ? 'EMP_RESTOCK_SHELF'
        : def.fixedStation
          ? 'STAFF_DUTY'
          : 'WALKING_TO_SHELF';
  const aiStateRef = useRef<CustomerAIState>(initialState);
  const stateTimerRef = useRef(1.2 + (def.initialStopIndex % 4) * 0.6);
  const pathRef = useRef<Array<[number, number]>>([]);
  const stopIdxRef = useRef(def.initialStopIndex % SHELF_BROWSE_STOPS.length);
  const targetShelfIdRef = useRef<string | null>(null);
  const stopsVisitedRef = useRef(def.initialStopsVisited ?? 0);
  const wheelAngleRef = useRef(0);
  const activeClipRef = useRef<'idle' | 'walk' | 'talk' | 'pick'>('idle');
  const collectedIdsRef = useRef<Array<{ productId: string; quantity: number; placedIds: string[] }>>([]);
  const [trolleyCartEntries, setTrolleyCartEntries] = useState<
    Array<{ productId: string; quantity: number; placedIds: string[] }>
  >([]);

  useEffect(() => {
    npcLivePositions.set(def.id, {
      pos: posRef.current.clone(),
      yaw: yawRef.current,
      state: aiStateRef.current,
    });
    if (!def.fixedStation && !def.followPartnerId) {
      const stop = SHELF_BROWSE_STOPS[stopIdxRef.current];
      navGoalRef.current = stop.standPos;
      pathRef.current = buildCorridorPath(
        posRef.current.x,
        posRef.current.z,
        stop.standPos[0],
        stop.standPos[1],
        stop.corridorX
      );
    }
    return () => {
      npcLivePositions.delete(def.id);
      npcNavDebugMap.delete(def.id);
      releaseCheckoutSlot(def.id);
    };
  }, [def]);

  const { npcModel, clonedMaterials } = useMemo(() => {
    const baseScene = def.useMichelleMesh ? michelleScene : rpmScene;
    const clone = SkeletonUtils.clone(baseScene);
    const mats: THREE.Material[] = [];

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = true;

        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const m = (mat as THREE.MeshStandardMaterial).clone();
          if (!def.useMichelleMesh) {
            if (mesh.name.includes('Outfit_Top')) {
              m.color = new THREE.Color(def.shirtColor);
            } else if (mesh.name.includes('Outfit_Bottom')) {
              m.color = new THREE.Color(def.pantsColor);
            } else if (mesh.name.includes('Skin') && def.skinHex) {
              m.color = new THREE.Color(def.skinHex);
            } else if (mesh.name.includes('Headwear')) {
              mesh.visible = Boolean(def.hairCap);
            } else if (mesh.name.includes('Beard')) {
              mesh.visible = Boolean(def.beard) && def.gender === 'male';
              if (def.role === 'elderly') m.color = new THREE.Color('#cbd5e1');
            }
          } else {
            m.color = new THREE.Color(def.shirtColor).lerp(new THREE.Color('#ffffff'), 0.45);
          }
          mesh.material = m;
          mats.push(m);
        }
      }
    });
    return { npcModel: clone, clonedMaterials: mats };
  }, [rpmScene, michelleScene, def]);

  useEffect(() => {
    return () => {
      clonedMaterials.forEach((m) => m.dispose());
    };
  }, [clonedMaterials]);

  useEffect(() => {
    const anims = getCachedAnimations();
    if (!anims) return;
    const mixer = new THREE.AnimationMixer(npcModel);
    mixerRef.current = mixer;

    if (def.useMichelleMesh) {
      const sourceClone = SkeletonUtils.clone(rpmScene);
      const boneMap: Record<string, string> = {};
      npcModel.traverse((o) => {
        if (o.name.startsWith('mixamorig:')) {
          boneMap[o.name] = o.name.replace('mixamorig:', '');
        }
      });

      const retargetOpts = {
        names: boneMap,
        hip: 'Hips',
        hipInfluence: new THREE.Vector3(0, 0, 0),
        preserveBonePositions: true,
        preserveBoneMatrix: false,
        useTargetMatrix: true,
        fps: 24,
      };

      const sourceMesh = sourceClone.getObjectByProperty('type', 'SkinnedMesh') as THREE.SkinnedMesh | undefined;
      const targetMesh = npcModel.getObjectByProperty('type', 'SkinnedMesh') as THREE.SkinnedMesh | undefined;

      if (sourceMesh && targetMesh) {
        const fixNames = (clip: THREE.AnimationClip) => {
          for (const t of clip.tracks) t.name = t.name.replace(/^\.bones\[([^\]]+)\]/, '$1');
          return clip;
        };
        const idleAct = mixer.clipAction(
          fixNames(SkeletonUtils.retargetClip(targetMesh, sourceMesh.skeleton, anims.feminine.idle, retargetOpts))
        );
        const walkAct = mixer.clipAction(
          fixNames(SkeletonUtils.retargetClip(targetMesh, sourceMesh.skeleton, anims.feminine.walk, retargetOpts))
        );
        const talkAct = mixer.clipAction(
          fixNames(SkeletonUtils.retargetClip(targetMesh, sourceMesh.skeleton, anims.feminine.talk, retargetOpts))
        );
        const pickAct = mixer.clipAction(
          fixNames(SkeletonUtils.retargetClip(targetMesh, sourceMesh.skeleton, anims.feminine.pickUp, retargetOpts))
        );
        idleAct.play();
        actionsRef.current = { idle: idleAct, walk: walkAct, talk: talkAct, pick: pickAct };
      }
    } else {
      const set = def.gender === 'female' ? anims.feminine : anims.masculine;
      const idleAct = mixer.clipAction(set.idle);
      const walkAct = mixer.clipAction(set.walk);
      const talkAct = mixer.clipAction(set.talk);
      const pickAct = mixer.clipAction(set.pickUp);
      idleAct.time = (def.initialStopIndex * 0.4) % 2.0;
      idleAct.play();
      actionsRef.current = { idle: idleAct, walk: walkAct, talk: talkAct, pick: pickAct };
    }

    armChainsRef.current = {
      left: findArmChain(npcModel, 'Left'),
      right: findArmChain(npcModel, 'Right'),
    };
    rightHandBoneRef.current =
      npcModel.getObjectByName('RightHand') ||
      npcModel.getObjectByName('mixamorig:RightHand') ||
      null;

    const femaleStyles: HairStyleType[] = ['bob', 'ponytail', 'bun', 'curly'];
    const maleStyles: HairStyleType[] = ['short', 'parted', 'curly'];
    const hairStyle: HairStyleType = def.hairCap
      ? 'none'
      : def.gender === 'female'
        ? femaleStyles[def.initialStopIndex % femaleStyles.length]
        : maleStyles[def.initialStopIndex % maleStyles.length];
    const hairColor =
      def.role === 'elderly'
        ? '#cbd5e1'
        : ['#1e1b18', '#3b2416', '#111827', '#4a2e1b'][def.initialStopIndex % 4];
    const detachHair = !def.useMichelleMesh ? attachHairToHead(npcModel, hairStyle, hairColor) : () => {};

    return () => {
      detachHair();
      mixer.stopAllAction();
    };
  }, [npcModel, rpmScene, def]);

  const leftGrip = useRef(new THREE.Vector3());
  const rightGrip = useRef(new THREE.Vector3());
  const poleL = useRef(new THREE.Vector3());
  const poleR = useRef(new THREE.Vector3());

  const switchClip = (next: 'idle' | 'walk' | 'talk' | 'pick', speedScale = 1.0) => {
    if (activeClipRef.current === next) {
      if (next === 'walk' && actionsRef.current.walk) {
        actionsRef.current.walk.setEffectiveTimeScale(speedScale);
      }
      return;
    }
    const prevAct = actionsRef.current[activeClipRef.current];
    const nextAct = actionsRef.current[next];
    if (!nextAct) return;
    nextAct.reset().setEffectiveTimeScale(speedScale).fadeIn(0.24).play();
    prevAct?.fadeOut(0.24);
    activeClipRef.current = next;
  };

  useFrame((_, rawDelta) => {
    const frameDelta = Math.min(rawDelta, 0.05);
    const grp = rootRef.current;
    const mixer = mixerRef.current;
    if (!grp || !mixer) return;

    const distToPlayer = Math.hypot(
      posRef.current.x - gameRefs.playerPos.x,
      posRef.current.z - gameRefs.playerPos.z
    );

    const isOutdoorOrCinematic =
      aiStateRef.current === 'WALKING_TO_CAR' ||
      aiStateRef.current === 'REACHED_CAR' ||
      aiStateRef.current === 'OPENING_DOOR' ||
      aiStateRef.current === 'ENTERING_CAR' ||
      aiStateRef.current === 'IN_CAR_DEPARTING' ||
      (cinematicTelemetry.active && cinematicTelemetry.npcId === def.id);

    // Distance-based LOD update throttling for distant indoor NPCs (>20m)
    if (!isOutdoorOrCinematic && distToPlayer > 20) {
      lodAccumDeltaRef.current += frameDelta;
      lodFrameSkipRef.current = (lodFrameSkipRef.current + 1) % 3;
      if (lodFrameSkipRef.current !== 0) return;
    }
    const delta = !isOutdoorOrCinematic && distToPlayer > 20 ? Math.min(0.14, lodAccumDeltaRef.current) : frameDelta;
    lodAccumDeltaRef.current = 0;

    const store = useGameStore.getState();
    let isMoving = false;
    let showHeldItem = false;

    const moveAlongPath = (speed: number, includeCars = false): boolean => {
      if (pathRef.current.length === 0) return true;
      const [wx, wz] = pathRef.current[0];
      const dx = wx - posRef.current.x;
      const dz = wz - posRef.current.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.36) {
        pathRef.current.shift();
        walkStuckTimerRef.current = 0;
        lastProgressPosRef.current.copy(posRef.current);
        return pathRef.current.length === 0;
      }

      isMoving = true;
      let steerX = dx / dist;
      let steerZ = dz / dist;

      // Soft separation from player (only if not directly blocking door throat)
      const pdx = posRef.current.x - gameRefs.playerPos.x;
      const pdz = posRef.current.z - gameRefs.playerPos.z;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist < 1.35 && pDist > 0.05) {
        const push = ((1.35 - pDist) / 1.35) * 0.75;
        steerX += (pdx / pDist) * push;
        steerZ += (pdz / pDist) * push;
      }

      // Soft separation from unrelated NPCs (skip coupled family/partner pairs & stationary checkout payers)
      for (const [otherId, other] of npcLivePositions.entries()) {
        if (otherId === def.id || otherId === def.followPartnerId) continue;
        // Skip opposite link if this NPC is followed by otherId (partner walks alongside)
        if (other.state === 'ENTERING' || other.state === 'IN_CAR_DEPARTING') continue;
        const ndx = posRef.current.x - other.pos.x;
        const ndz = posRef.current.z - other.pos.z;
        const nDist = Math.hypot(ndx, ndz);
        if (nDist < 0.82 && nDist > 0.04) {
          const push = ((0.82 - nDist) / 0.82) * 0.65;
          steerX += (ndx / nDist) * push;
          steerZ += (ndz / nDist) * push;
        }
      }
      const sLen = Math.hypot(steerX, steerZ) || 1;
      steerX /= sLen;
      steerZ /= sLen;

      const step = Math.min(dist, speed * delta);
      posRef.current.x += steerX * step;
      posRef.current.z += steerZ * step;

      const rad = def.carryMode === 'trolley' ? 0.40 : 0.30;
      const hitWallOrCar = resolveCircleObstaclesXZ(
        posRef.current,
        rad,
        false,
        includeCars && posRef.current.z > 29.0
      );

      // Universal stuck detection & dynamic A* route recalculation across ALL walking states
      const movedDist = Math.hypot(
        posRef.current.x - lastProgressPosRef.current.x,
        posRef.current.z - lastProgressPosRef.current.z
      );
      if (movedDist > 0.16) {
        lastProgressPosRef.current.copy(posRef.current);
        walkStuckTimerRef.current = 0;
        failureReasonRef.current = null;
      } else {
        walkStuckTimerRef.current += delta;
        if (walkStuckTimerRef.current > 1.8) {
          recalcCountRef.current += 1;
          failureReasonRef.current = hitWallOrCar
            ? posRef.current.z > 29.0
              ? 'Obstructed by parking vehicle/prop — recalculating A*'
              : 'Obstructed by store shelf/wall — recalculating A*'
            : 'Crowd congestion blocking waypoint — recalculating A*';

          const goal = navGoalRef.current;
          if (assignedBayRef.current && aiStateRef.current === 'WALKING_TO_CAR') {
            const route = buildExitToCarRoute(posRef.current.x, posRef.current.z, assignedBayRef.current);
            pathRef.current = route.path;
            driverTargetRef.current = route.targetPos;
            navGoalRef.current = route.targetPos;
            if (!route.ok && route.failureReason) {
              failureReasonRef.current = route.failureReason;
            }
          } else if (goal) {
            const reroute = findAStarPath(posRef.current.x, posRef.current.z, goal[0], goal[1], {
              includeCars,
            });
            pathRef.current = reroute.path;
          }
          walkStuckTimerRef.current = 0;
          lastProgressPosRef.current.copy(posRef.current);
        }
      }

      const tYaw = Math.atan2(-steerX, -steerZ);
      yawRef.current = normalizeAngle(
        yawRef.current + normalizeAngle(tYaw - yawRef.current) * Math.min(1, delta * 6.5)
      );
      switchClip('walk', speed / 1.5);
      return false;
    };

    // 1. Security Guard AI (stands near entrance OR walks toward player on Theft Alert)
    if (def.role === 'securityGuard' && def.fixedStation) {
      if (store.securityAlertActive) {
        const dx = gameRefs.playerPos.x - posRef.current.x;
        const dz = gameRefs.playerPos.z - posRef.current.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1.7) {
          isMoving = true;
          posRef.current.x += (dx / dist) * def.baseSpeed * delta;
          posRef.current.z += (dz / dist) * def.baseSpeed * delta;
          resolveCircleObstaclesXZ(posRef.current, 0.34, false);
          yawRef.current = Math.atan2(-dx, -dz);
          switchClip('walk', 1.1);
        } else {
          yawRef.current = Math.atan2(-dx, -dz);
          switchClip('talk');
        }
      } else {
        const dx = def.fixedStation.pos[0] - posRef.current.x;
        const dz = def.fixedStation.pos[1] - posRef.current.z;
        if (Math.hypot(dx, dz) > 0.3) {
          isMoving = true;
          posRef.current.x += (dx / Math.hypot(dx, dz)) * def.baseSpeed * delta;
          posRef.current.z += (dz / Math.hypot(dx, dz)) * def.baseSpeed * delta;
          yawRef.current = Math.atan2(-dx, -dz);
          switchClip('walk', 1.0);
        } else {
          yawRef.current = def.fixedStation.yaw + Math.sin(performance.now() * 0.0007) * 0.28;
          switchClip('idle');
        }
      }
    }
    // 2. Stationary Staff Assistant
    else if (def.fixedStation) {
      yawRef.current = def.fixedStation.yaw;
      switchClip('talk');
    }
    // 3. Employee Shelf Refill / Expiry Cleanup AI
    else if (def.role === 'stockWorker') {
      const state = aiStateRef.current;
      if (state === 'EMP_FETCH_STORAGE') {
        if (moveAlongPath(def.baseSpeed)) {
          // Picked supply crate -> walk to flagged shelf
          const flagged = store.shelves.find(
            (s) => s.instanceId === targetShelfIdRef.current
          ) || store.shelves.find((s) => s.stock <= 4 || s.expiryStatus === 'expired');
          if (flagged) {
            targetShelfIdRef.current = flagged.instanceId;
            pathRef.current = buildCorridorPath(
              posRef.current.x,
              posRef.current.z,
              flagged.position[0] + (flagged.position[0] > 0 ? -0.9 : 0.9),
              flagged.position[2],
              flagged.position[0] > 0 ? 9.4 : -3.4
            );
            aiStateRef.current = 'EMP_RESTOCK_SHELF';
          } else {
            aiStateRef.current = 'EMP_RESTOCK_SHELF';
            stateTimerRef.current = 3.0;
          }
        }
      } else {
        if (moveAlongPath(def.baseSpeed)) {
          switchClip('pick');
          stateTimerRef.current -= delta;
          if (stateTimerRef.current <= 0) {
            if (targetShelfIdRef.current) {
              const targetShelf = store.shelves.find((s) => s.instanceId === targetShelfIdRef.current);
              if (targetShelf?.expiryStatus === 'expired') {
                store.removeExpiredByEmployee(targetShelfIdRef.current);
              } else {
                store.restockShelfByEmployee(targetShelfIdRef.current);
              }
              targetShelfIdRef.current = null;
            } else {
              store.recordEmployeeActionBoost('refill');
            }
            // Check if any shelf needs restock or expired cleanup
            const nextNeeds = store.shelves.find(
              (s) => s.expiryStatus === 'expired' || s.stock <= 4
            );
            if (nextNeeds) {
              targetShelfIdRef.current = nextNeeds.instanceId;
              pathRef.current = buildCorridorPath(posRef.current.x, posRef.current.z, 15.2, -19.5, 16.0);
              aiStateRef.current = 'EMP_FETCH_STORAGE';
            } else {
              stopIdxRef.current = (stopIdxRef.current + 5) % SHELF_BROWSE_STOPS.length;
              const stop = SHELF_BROWSE_STOPS[stopIdxRef.current];
              pathRef.current = buildCorridorPath(
                posRef.current.x,
                posRef.current.z,
                stop.standPos[0],
                stop.standPos[1],
                stop.corridorX
              );
              stateTimerRef.current = 2.8;
            }
          }
        }
      }
    }
    // 4. Floor Cleaner Employee Patrol
    else if (def.role === 'floorCleaner') {
      if (moveAlongPath(def.baseSpeed)) {
        store.recordEmployeeActionBoost('clean');
        stopIdxRef.current = (stopIdxRef.current + 4) % SHELF_BROWSE_STOPS.length;
        const stop = SHELF_BROWSE_STOPS[stopIdxRef.current];
        pathRef.current = buildCorridorPath(
          posRef.current.x,
          posRef.current.z,
          stop.standPos[0],
          stop.standPos[1],
          stop.corridorX
        );
      }
    }
    // 5. Partner / Child following Lead Shopper
    else if (def.followPartnerId) {
      const lead = npcLivePositions.get(def.followPartnerId);
      if (lead) {
        if (lead.state === 'IN_CAR_DEPARTING') {
          // Sit beside lead shopper in the passenger seat while car drives away
          const cosY = Math.cos(lead.yaw);
          const sinY = Math.sin(lead.yaw);
          const lx = 0.72; // passenger seat (+X offset relative to driver)
          posRef.current.set(
            lead.pos.x + lx * cosY,
            0.34,
            lead.pos.z - lx * sinY
          );
          yawRef.current = lead.yaw;
          switchClip('idle');
        } else {
          const rightX = Math.cos(lead.yaw);
          const rightZ = -Math.sin(lead.yaw);
          const offset = def.partnerSideOffset ?? 0.65;
          const targetX = lead.pos.x + rightX * offset;
          const targetZ = lead.pos.z + rightZ * offset;

          const dx = targetX - posRef.current.x;
          const dz = targetZ - posRef.current.z;
          const dist = Math.hypot(dx, dz);

          if (dist > 0.25) {
            isMoving = true;
            const step = Math.min(dist, def.baseSpeed * 1.15 * delta);
            posRef.current.x += (dx / dist) * step;
            posRef.current.z += (dz / dist) * step;
            if (posRef.current.z < 20.5) {
              resolveCircleObstaclesXZ(posRef.current, 0.28, false);
            }
            const tYaw = Math.atan2(-dx, -dz);
            yawRef.current = normalizeAngle(
              yawRef.current + normalizeAngle(tYaw - yawRef.current) * Math.min(1, delta * 7)
            );
            switchClip('walk', def.baseSpeed / 1.45);
          } else {
            yawRef.current = normalizeAngle(
              yawRef.current + normalizeAngle(lead.yaw - yawRef.current) * Math.min(1, delta * 5)
            );
            switchClip(lead.state === 'BROWSING_SHELF' || lead.state === 'CHATTING' ? 'talk' : 'idle');
          }
        }
      }
    }
    // 6. Autonomous Customer & Stock Cart AI
    else {
      const state = aiStateRef.current;

      if (state === 'ENTERING') {
        if (moveAlongPath(def.baseSpeed, true)) {
          const nextIdx = Math.floor(Math.random() * SHELF_BROWSE_STOPS.length);
          stopIdxRef.current = nextIdx;
          const stop = SHELF_BROWSE_STOPS[nextIdx];
          navGoalRef.current = stop.standPos;
          pathRef.current = buildCorridorPath(
            posRef.current.x,
            posRef.current.z,
            stop.standPos[0],
            stop.standPos[1],
            stop.corridorX
          );
          aiStateRef.current = 'WALKING_TO_SHELF';
        }
      } else if (state === 'WALKING_TO_SHELF') {
        if (moveAlongPath(def.baseSpeed)) {
          aiStateRef.current = 'BROWSING_SHELF';
          stateTimerRef.current = 1.6 + Math.random() * 1.4;
        }
      } else if (state === 'BROWSING_SHELF') {
        const stop = SHELF_BROWSE_STOPS[stopIdxRef.current];
        yawRef.current = normalizeAngle(
          yawRef.current + normalizeAngle(stop.faceYaw - yawRef.current) * Math.min(1, delta * 6)
        );
        switchClip('idle');
        stateTimerRef.current -= delta;
        if (stateTimerRef.current <= 0) {
          aiStateRef.current = 'EXAMINING_PRODUCT';
          stateTimerRef.current = 1.4;
          switchClip('pick');
        }
      } else if (state === 'EXAMINING_PRODUCT') {
        showHeldItem = true;
        stateTimerRef.current -= delta;
        if (stateTimerRef.current <= 0) {
          if (def.carryMode === 'trolley' && collectedIdsRef.current.length < 6) {
            const p =
              PRODUCT_CATALOG[(stopIdxRef.current + collectedIdsRef.current.length) % PRODUCT_CATALOG.length];
            collectedIdsRef.current.push({
              productId: p.id,
              quantity: 1,
              placedIds: [`${def.id}-${collectedIdsRef.current.length}`],
            });
            setTrolleyCartEntries([...collectedIdsRef.current]);
          }
          aiStateRef.current = 'PLACING_IN_BASKET';
          stateTimerRef.current = 0.85;
          switchClip('talk');
        }
      } else if (state === 'PLACING_IN_BASKET') {
        stateTimerRef.current -= delta;
        if (stateTimerRef.current <= 0) {
          stopsVisitedRef.current += 1;
          if (def.role !== 'stockCartWorker' && stopsVisitedRef.current >= 3) {
            const lane = CHECKOUT_LANES[def.checkoutLaneIndex];
            const slotIdx = claimCheckoutSlot(def.id, def.checkoutLaneIndex);
            queueSlotRef.current = slotIdx;
            const queueGoal: [number, number] = [
              lane.playerStandPos[0],
              lane.playerStandPos[2] - 0.5 - slotIdx * 1.15,
            ];
            navGoalRef.current = queueGoal;
            pathRef.current = buildCorridorPath(
              posRef.current.x,
              posRef.current.z,
              queueGoal[0],
              queueGoal[1],
              lane.playerStandPos[0]
            );
            walkStuckTimerRef.current = 0;
            lastProgressPosRef.current.copy(posRef.current);
            aiStateRef.current = 'QUEUEING_CHECKOUT';
          } else {
            stopIdxRef.current =
              (stopIdxRef.current + 3 + Math.floor(Math.random() * 7)) % SHELF_BROWSE_STOPS.length;
            const stop = SHELF_BROWSE_STOPS[stopIdxRef.current];
            navGoalRef.current = stop.standPos;
            pathRef.current = buildCorridorPath(
              posRef.current.x,
              posRef.current.z,
              stop.standPos[0],
              stop.standPos[1],
              stop.corridorX
            );
            walkStuckTimerRef.current = 0;
            lastProgressPosRef.current.copy(posRef.current);
            aiStateRef.current = 'WALKING_TO_SHELF';
          }
        }
      } else if (state === 'QUEUEING_CHECKOUT') {
        const lane = CHECKOUT_LANES[def.checkoutLaneIndex];
        const liveSlot = getCheckoutQueuePosition(def.id, def.checkoutLaneIndex);
        if (liveSlot !== queueSlotRef.current) {
          queueSlotRef.current = liveSlot;
          const nextGoal: [number, number] = [
            lane.playerStandPos[0],
            lane.playerStandPos[2] - 0.5 - liveSlot * 1.15,
          ];
          navGoalRef.current = nextGoal;
          pathRef.current = buildCorridorPath(
            posRef.current.x,
            posRef.current.z,
            nextGoal[0],
            nextGoal[1],
            lane.playerStandPos[0]
          );
        }
        if (moveAlongPath(def.baseSpeed)) {
          if (liveSlot === 0) {
            aiStateRef.current = 'PAYING';
            stateTimerRef.current = 2.6;
          } else {
            // Politely wait in checkout queue until customer ahead finishes
            switchClip('idle');
            yawRef.current = normalizeAngle(
              yawRef.current + normalizeAngle(Math.PI - yawRef.current) * Math.min(1, delta * 5)
            );
          }
        }
      } else if (state === 'PAYING') {
        yawRef.current = normalizeAngle(
          yawRef.current + normalizeAngle(-Math.PI / 2 - yawRef.current) * Math.min(1, delta * 5)
        );
        switchClip('talk');
        stateTimerRef.current -= delta;
        if (stateTimerRef.current <= 0) {
          releaseCheckoutSlot(def.id);
          // Checkout complete -> pack groceries into shopping bag and assign parked car
          const purchased =
            collectedIdsRef.current.length > 0
              ? collectedIdsRef.current.map((c) => c.productId)
              : [
                  PRODUCT_CATALOG[def.initialStopIndex % PRODUCT_CATALOG.length].id,
                  PRODUCT_CATALOG[(def.initialStopIndex + 5) % PRODUCT_CATALOG.length].id,
                ];
          setBagProductIds(purchased);
          carryingBagRef.current = true;
          doorSoundPlayedRef.current = false;

          const bay = def.role !== 'stockCartWorker' ? reserveCarForNpc(def.id) : null;
          if (bay) {
            assignedBayRef.current = bay;
            const route = buildExitToCarRoute(posRef.current.x, posRef.current.z, bay);
            pathRef.current = route.path;
            driverTargetRef.current = route.targetPos;
            navGoalRef.current = route.targetPos;
            failureReasonRef.current = route.failureReason;
            walkStuckTimerRef.current = 0;
            lastProgressPosRef.current.copy(posRef.current);
            aiStateRef.current = 'WALKING_TO_CAR';

            // Register latest exiting customer so player can optionally watch or auto-cinematic runs
            cinematicTelemetry.canWatchLatestNpcId = def.id;
            cinematicTelemetry.canWatchLatestBayId = bay.id;
            if (store.settings.autoExitCinematic && !cinematicTelemetry.active && store.screen === 'playing') {
              cinematicTelemetry.active = true;
              cinematicTelemetry.npcId = def.id;
              cinematicTelemetry.bayId = bay.id;
              cinematicTelemetry.shotIndex = 1;
              cinematicTelemetry.shotTitle = 'CAMERA 1 — Supermarket Exit';
              store.setCameraViewMode('cinematic_exit');
            }
          } else {
            navGoalRef.current = [0.2, 23.2];
            pathRef.current = buildCorridorPath(posRef.current.x, posRef.current.z, 0.2, 23.2, 0.2);
            aiStateRef.current = 'EXITING';
          }
        }
      } else if (state === 'WALKING_TO_CAR') {
        const bay = assignedBayRef.current;
        if (!bay) {
          aiStateRef.current = 'EXITING';
        } else {
          // Keep driver door target synchronized dynamically with car position & yaw
          const liveTarget = getDriverStandPoint(bay);
          driverTargetRef.current = liveTarget;
          navGoalRef.current = liveTarget;

          const reached = moveAlongPath(def.baseSpeed, true);

          if (cinematicTelemetry.active && cinematicTelemetry.npcId === def.id) {
            if (posRef.current.z < 20.4) {
              cinematicTelemetry.shotIndex = 1;
              cinematicTelemetry.shotTitle = 'CAMERA 1 — Supermarket Exit';
            } else if (posRef.current.z < 24.4) {
              cinematicTelemetry.shotIndex = 1;
              cinematicTelemetry.shotTitle = 'CAMERA 1 — Exited Automatic Doors';
            } else {
              cinematicTelemetry.shotIndex = 2;
              cinematicTelemetry.shotTitle = 'CAMERA 2 — Walking to Parking Lot';
            }
          }

          if (reached) {
            const distToDoor = Math.hypot(liveTarget[0] - posRef.current.x, liveTarget[1] - posRef.current.z);
            if (distToDoor > 0.75) {
              // Not yet physically beside the car door -> recompute A* leg
              const route = buildExitToCarRoute(posRef.current.x, posRef.current.z, bay);
              pathRef.current = route.path;
              failureReasonRef.current = `Closing final ${distToDoor.toFixed(1)}m gap to driver door`;
            } else {
              pathRef.current = [];
              failureReasonRef.current = null;
              aiStateRef.current = 'REACHED_CAR';
              stateTimerRef.current = 0.38;
            }
          }
        }
      } else if (state === 'REACHED_CAR') {
        const bay = assignedBayRef.current;
        if (bay) {
          const faceDoorYaw = getCarDoorFaceYaw(bay);
          yawRef.current = normalizeAngle(
            yawRef.current + normalizeAngle(faceDoorYaw - yawRef.current) * Math.min(1, delta * 9)
          );
          switchClip('idle');
        }
        stateTimerRef.current -= delta;
        if (stateTimerRef.current <= 0 && bay) {
          aiStateRef.current = 'OPENING_DOOR';
          stateTimerRef.current = 0.95;
          bay.status = 'door_open';
        }
      } else if (state === 'OPENING_DOOR') {
        const bay = assignedBayRef.current;
        if (bay) {
          const faceDoorYaw = getCarDoorFaceYaw(bay);
          yawRef.current = normalizeAngle(
            yawRef.current + normalizeAngle(faceDoorYaw - yawRef.current) * Math.min(1, delta * 8)
          );
        }
        switchClip('pick');
        if (!doorSoundPlayedRef.current) {
          doorSoundPlayedRef.current = true;
          gameAudio.playCarDoorSound();
        }
        if (cinematicTelemetry.active && cinematicTelemetry.npcId === def.id) {
          cinematicTelemetry.shotIndex = 3;
          cinematicTelemetry.shotTitle = 'CAMERA 3 — Getting Into Car';
        }
        stateTimerRef.current -= delta;
        if (stateTimerRef.current <= 0 && bay) {
          boardStartPosRef.current.copy(posRef.current);
          boardStartYawRef.current = yawRef.current;
          carryingBagRef.current = false; // grocery bag placed inside vehicle
          bay.status = 'boarding';
          aiStateRef.current = 'ENTERING_CAR';
          stateTimerRef.current = 1.15;
        }
      } else if (state === 'ENTERING_CAR') {
        const bay = assignedBayRef.current;
        if (bay) {
          const progress = THREE.MathUtils.clamp(1 - stateTimerRef.current / 1.15, 0, 1);
          const [sx, sy, sz] = getDriverSeatWorldPos(bay);
          posRef.current.set(
            THREE.MathUtils.lerp(boardStartPosRef.current.x, sx, progress),
            THREE.MathUtils.lerp(0, sy - 0.08, progress),
            THREE.MathUtils.lerp(boardStartPosRef.current.z, sz, progress)
          );
          yawRef.current = normalizeAngle(
            boardStartYawRef.current + normalizeAngle(bay.yaw - boardStartYawRef.current) * progress
          );
          switchClip('idle');
        }
        stateTimerRef.current -= delta;
        if (stateTimerRef.current <= 0 && bay) {
          bay.status = 'engine_starting';
          bay.phaseTimer = 1.0;
          gameAudio.playCarDoorSound();
          setTimeout(() => gameAudio.playCarEngineStart(), 250);
          aiStateRef.current = 'IN_CAR_DEPARTING';
        }
      } else if (state === 'IN_CAR_DEPARTING') {
        const bay = assignedBayRef.current;
        if (bay && bay.status !== 'away') {
          // Keep NPC seated inside the moving vehicle's driver seat using live vehicle transform
          const [sx, sy, sz] = getDriverSeatWorldPos(bay);
          posRef.current.set(sx, sy - 0.08, sz);
          yawRef.current = bay.yaw;
          switchClip('idle');

          if (cinematicTelemetry.active && cinematicTelemetry.npcId === def.id) {
            if (bay.status === 'departing' && Math.abs(bay.pos.x) > 9.5) {
              cinematicTelemetry.shotIndex = 5;
              cinematicTelemetry.shotTitle = 'CAMERA 5 — Wide Cinematic Departure';
            } else {
              cinematicTelemetry.shotIndex = 4;
              cinematicTelemetry.shotTitle = 'CAMERA 4 — Car Starting & Pulling Out';
            }
          }
        } else {
          // Vehicle exited scene -> exit cinematic cleanly & respawn NPC as new arriving customer
          if (cinematicTelemetry.active && cinematicTelemetry.npcId === def.id) {
            cinematicTelemetry.active = false;
            cinematicTelemetry.npcId = null;
            cinematicTelemetry.bayId = null;
            if (store.cameraViewMode === 'cinematic_exit') {
              store.setCameraViewMode('follow');
            }
          }
          assignedBayRef.current = null;
          driverTargetRef.current = null;
          navGoalRef.current = [0, 15.5];
          collectedIdsRef.current = [];
          setTrolleyCartEntries([]);
          setBagProductIds([]);
          carryingBagRef.current = false;
          stopsVisitedRef.current = 0;
          posRef.current.set((Math.random() - 0.5) * 1.8, 0, 23.5);
          posRef.current.y = 0;
          pathRef.current = [[0, 15.5]];
          aiStateRef.current = 'ENTERING';
        }
      } else if (state === 'EXITING') {
        if (moveAlongPath(def.baseSpeed, true)) {
          collectedIdsRef.current = [];
          setTrolleyCartEntries([]);
          setBagProductIds([]);
          carryingBagRef.current = false;
          stopsVisitedRef.current = 0;
          posRef.current.set((Math.random() - 0.5) * 2.2, 0, 23.5);
          pathRef.current = [[0, 15.5]];
          aiStateRef.current = 'ENTERING';
        }
      }
    }

    if (cinematicTelemetry.active && cinematicTelemetry.npcId === def.id) {
      cinematicTelemetry.npcPos.copy(posRef.current);
      cinematicTelemetry.npcYaw = yawRef.current;
    }

    const liveEntry = npcLivePositions.get(def.id);
    if (liveEntry) {
      liveEntry.pos.copy(posRef.current);
      liveEntry.yaw = yawRef.current;
      liveEntry.state = aiStateRef.current;
    }

    // Report navigation debug telemetry for customer & exit agents
    if (!def.fixedStation && !def.followPartnerId) {
      const targetPt = driverTargetRef.current || navGoalRef.current;
      const remDist = targetPt
        ? Math.hypot(targetPt[0] - posRef.current.x, targetPt[1] - posRef.current.z)
        : 0;
      const bay = assignedBayRef.current;
      const reportedNavState =
        aiStateRef.current === 'WALKING_TO_CAR'
          ? posRef.current.z < 19.6
            ? 'WALKING_TO_EXIT'
            : posRef.current.z < 22.8
              ? 'EXITED_SUPERMARKET'
              : 'WALKING_TO_CAR'
          : aiStateRef.current;

      npcNavDebugMap.set(def.id, {
        id: def.id,
        label: def.role,
        navState: reportedNavState,
        currentPos: [posRef.current.x, posRef.current.z],
        carId: bay ? bay.id : null,
        carPos: bay ? [bay.pos.x, bay.pos.y, bay.pos.z] : null,
        driverDoorTarget: driverTargetRef.current,
        path: pathRef.current.slice(0, 10),
        currentWaypoint: pathRef.current.length > 0 ? pathRef.current[0] : null,
        remainingDist: remDist,
        recalcCount: recalcCountRef.current,
        isStuck: walkStuckTimerRef.current > 1.2,
        failureReason: failureReasonRef.current,
        updatedAt: performance.now(),
      });
    }

    grp.position.copy(posRef.current);
    grp.rotation.y = yawRef.current;
    mixer.update(delta);

    // Sync grocery shopping bag directly to the NPC's right hand bone during walking
    if (bagGroupRef.current) {
      const showBag = carryingBagRef.current;
      bagGroupRef.current.visible = showBag;
      if (showBag) {
        if (rightHandBoneRef.current) {
          rightHandBoneRef.current.getWorldPosition(_handWorldPos);
          bagGroupRef.current.position.copy(_handWorldPos);
        } else {
          bagGroupRef.current.position.set(posRef.current.x + 0.24, 0.78, posRef.current.z);
        }
        bagGroupRef.current.rotation.y = yawRef.current;
      }
    }

    if (heldItemRef.current) {
      heldItemRef.current.visible = showHeldItem;
    }

    if (basketRef.current) {
      const yaw = yawRef.current;
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      basketRef.current.position.set(
        posRef.current.x - rightX * 0.34,
        0.58 * def.scale[1],
        posRef.current.z - rightZ * 0.34
      );
      basketRef.current.rotation.y = yaw;
    }

    const showTrolleyOut =
      !carryingBagRef.current &&
      aiStateRef.current !== 'WALKING_TO_CAR' &&
      aiStateRef.current !== 'REACHED_CAR' &&
      aiStateRef.current !== 'OPENING_DOOR' &&
      aiStateRef.current !== 'ENTERING_CAR' &&
      aiStateRef.current !== 'IN_CAR_DEPARTING';

    if (
      showTrolleyOut &&
      (def.carryMode === 'trolley' || def.carryMode === 'stockCart' || def.carryMode === 'cleaningCart') &&
      (trolleyRef.current || stockCartRef.current || cleanCartRef.current)
    ) {
      const yaw = yawRef.current;
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const tx = posRef.current.x + fwdX * TROLLEY_OFFSETS.forwardDistance;
      const tz = posRef.current.z + fwdZ * TROLLEY_OFFSETS.forwardDistance;

      if (trolleyRef.current) {
        trolleyRef.current.visible = true;
        trolleyRef.current.position.set(tx, 0, tz);
        trolleyRef.current.rotation.y = yaw;
      }
      if (stockCartRef.current) {
        stockCartRef.current.position.set(tx, 0, tz);
        stockCartRef.current.rotation.y = yaw;
      }
      if (cleanCartRef.current) {
        cleanCartRef.current.position.set(tx, 0, tz);
        cleanCartRef.current.rotation.y = yaw;
      }

      if (isMoving) {
        wheelAngleRef.current -= (def.baseSpeed * delta) / TROLLEY_OFFSETS.wheelRadius;
        for (const w of wheelRefs.current) {
          if (w) w.rotation.x = wheelAngleRef.current;
        }
      }

      if (aiStateRef.current !== 'EXAMINING_PRODUCT' && distToPlayer < 14) {
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const lz = TROLLEY_OFFSETS.handleLocalZ;
        const hw = TROLLEY_OFFSETS.gripHalfWidth;
        const hy = TROLLEY_OFFSETS.handleHeight * def.scale[1];

        leftGrip.current.set(tx - hw * cosY + lz * sinY, hy, tz + hw * sinY + lz * cosY);
        rightGrip.current.set(tx + hw * cosY + lz * sinY, hy, tz - hw * sinY + lz * cosY);
        poleL.current.set(-fwdX * 0.65 - cosY * 0.35, -0.65, -fwdZ * 0.65 + sinY * 0.35).normalize();
        poleR.current.set(-fwdX * 0.65 + cosY * 0.35, -0.65, -fwdZ * 0.65 - sinY * 0.35).normalize();

        if (armChainsRef.current.left) {
          solveTwoBoneArmIK(armChainsRef.current.left, leftGrip.current, poleL.current, 0.95, 0.9);
        }
        if (armChainsRef.current.right) {
          solveTwoBoneArmIK(armChainsRef.current.right, rightGrip.current, poleR.current, 0.95, 0.9);
        }
      }
    } else if (trolleyRef.current) {
      trolleyRef.current.visible = false;
    }
  });

  const heldProduct = useMemo(
    () => PRODUCT_CATALOG[(def.initialStopIndex + 3) % PRODUCT_CATALOG.length],
    [def.initialStopIndex]
  );

  return (
    <>
      <group ref={rootRef} scale={def.scale}>
        <group rotation={[0, Math.PI, 0]}>
          <primitive object={npcModel} />
        </group>
        <group ref={heldItemRef} position={[0.2, 1.12, -0.36]} visible={false}>
          <ProductMesh3D product={heldProduct} scale={0.82} />
        </group>
      </group>

      <group ref={bagGroupRef} visible={false}>
        <GroceryBag3D productIds={bagProductIds} />
      </group>

      {def.carryMode === 'trolley' && (
        <ShoppingTrolley
          trolleyId={`npc-trolley-${def.id}`}
          cartEntries={trolleyCartEntries}
          groupRef={trolleyRef}
          wheelRefs={wheelRefs}
        />
      )}
      {def.carryMode === 'stockCart' && (
        <group ref={stockCartRef}>
          <StockUtilityCart />
        </group>
      )}
      {def.carryMode === 'cleaningCart' && (
        <group ref={cleanCartRef}>
          <CleaningScrubberCart />
        </group>
      )}
      {def.carryMode === 'basket' && (
        <group ref={basketRef}>
          <HandheldBasket />
        </group>
      )}
    </>
  );
};

export const NPCManager: React.FC = () => {
  const quality = useGameStore((s) => s.settings.quality);
  const activeNPCs = useMemo(() => getActiveNPCsForQuality(quality), [quality]);

  useEffect(() => {
    perfTelemetry.activeNpcCount = activeNPCs.length;
  }, [activeNPCs]);

  return (
    <group name="NPCShoppersAndStaff">
      {activeNPCs.map((def) => (
        <SingleCustomerNPC key={def.id} def={def} />
      ))}
    </group>
  );
};
