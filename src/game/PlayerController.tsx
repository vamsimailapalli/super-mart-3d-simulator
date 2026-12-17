import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, RapierRigidBody, useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { gameRefs } from './gameRefs';
import { resolveCircleObstaclesXZ } from './collisionUtils';
import { CHECKOUT_LANES, SELF_CHECKOUT_KIOSKS, TROLLEY_OFFSETS } from './storeLayout';
import { useGameStore } from '../store/useGameStore';
import { getProductById } from './ProductInventory';
import { gameAudio } from './GameAudio';
import { CharacterAnimState } from '../state/gameTypes';
import { getEffectiveProductPrice } from './PricingSystem';
import { buildExitToCarRoute, npcNavDebugMap } from './NPCNavigation';
import {
  cinematicTelemetry,
  getCarDoorFaceYaw,
  getDriverSeatWorldPos,
  getDriverStandPoint,
  getParkingBayById,
} from './ParkingSystem';

const WALK_SPEED = 2.05;
const FAST_WALK_SPEED = 2.95;
const RUN_SPEED = 4.6;
const TROLLEY_PUSH_SPEED = 1.95;
const TROLLEY_RUN_SPEED = 3.15;

// Reusable scratch vectors to avoid per-frame GC allocations
const _nextPosScratch = new THREE.Vector3();
const _trolleyTestScratch = new THREE.Vector3();

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(current: number, target: number, t: number): number {
  const diff = normalizeAngle(target - current);
  return normalizeAngle(current + diff * t);
}

/**
 * Kinematic Rapier character controller + input dispatcher (WASD, Shift, E, F, Esc)
 * + coordinated trolley-follow sweep + proximity interaction detection.
 */
export const PlayerController: React.FC = () => {
  const rbRef = useRef<RapierRigidBody>(null);
  const { rapier, world } = useRapier();
  const charControllerRef = useRef<ReturnType<typeof world.createCharacterController> | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const lastHudSyncRef = useRef(0);
  const exitToastFiredRef = useRef(false);
  const exitPathRef = useRef<Array<[number, number]>>([]);
  const exitCarSubStageRef = useRef<'none' | 'reached_car' | 'open_door' | 'boarding' | 'engine' | 'driving' | 'fading'>('none');
  const exitSubTimerRef = useRef(0);
  const exitBoardStartPosRef = useRef(new THREE.Vector3());
  const exitBoardStartYawRef = useRef(0);
  const exitStuckTimerRef = useRef(0);
  const exitRecalcCountRef = useRef(0);
  const exitFailReasonRef = useRef<string | null>(null);
  const exitDoorTargetRef = useRef<[number, number] | null>(null);
  const exitLastProgPosRef = useRef(new THREE.Vector3());

  // Initialize Rapier KinematicCharacterController
  useEffect(() => {
    const controller = world.createCharacterController(0.02);
    controller.enableAutostep(0.25, 0.2, true);
    controller.setSlideEnabled(true);
    controller.setApplyImpulsesToDynamicBodies(true);
    charControllerRef.current = controller;

    return () => {
      try {
        world.removeCharacterController(controller);
      } catch {
        // World may already be torn down on unmount
      }
      charControllerRef.current = null;
    };
  }, [rapier, world]);

  // Trigger interaction actions (also exposed via custom event for mobile button!)
  useEffect(() => {
    const handleInteractAction = (kind: 'E' | 'F') => {
      const store = useGameStore.getState();
      if (store.screen !== 'playing') return;
      gameAudio.unlock();

      if (kind === 'F') {
        if (store.grabbedTrolleyId) {
          gameRefs.grabbedTrolleyId = null;
          store.releaseTrolley();
          gameAudio.playTrolleyGrab(false);
          gameRefs.animLockState = 'releaseTrolley';
          gameRefs.animLockUntil = performance.now() + 360;
          return;
        }
        // Find nearest free trolley within 2.35m
        let bestId: string | null = null;
        let bestDist = 2.35;
        for (const [tid, tState] of Object.entries(gameRefs.trolleys)) {
          const tRec = store.trolleys[tid];
          if (tRec?.grabbedByPlayer) continue;
          const d = Math.hypot(
            tState.pos.x - gameRefs.playerPos.x,
            tState.pos.z - gameRefs.playerPos.z
          );
          if (d < bestDist) {
            bestDist = d;
            bestId = tid;
          }
        }
        if (bestId) {
          // Gently orient player toward trolley without teleporting
          const tState = gameRefs.trolleys[bestId];
          const dx = tState.pos.x - gameRefs.playerPos.x;
          const dz = tState.pos.z - gameRefs.playerPos.z;
          if (dx * dx + dz * dz > 0.04) {
            gameRefs.playerYaw = Math.atan2(-dx, -dz);
            tState.yaw = gameRefs.playerYaw;
          }
          tState.grabBlend = 0;
          gameRefs.grabbedTrolleyId = bestId;
          store.grabTrolley(bestId);
          gameAudio.playTrolleyGrab(true);
        }
        return;
      }

      if (kind === 'E') {
        const prompt = store.prompt;
        if (prompt.type === 'checkout') {
          gameAudio.playUIClick();
          store.startCheckoutSequence('cashier');
          return;
        }
        if (prompt.type === 'self_checkout') {
          gameAudio.playUIClick();
          store.startCheckoutSequence('self_checkout');
          return;
        }
        if (prompt.type === 'exit') {
          gameAudio.playCheckoutSuccess();
          store.pushToast(
            'Thank You for Visiting SUPER MART!',
            'Shopping journey completed. You can continue exploring or restart from Menu.',
            'success'
          );
          return;
        }
        if (prompt.type === 'product' && prompt.targetId) {
          const shelf = store.shelves.find((s) => s.instanceId === prompt.targetId);
          if (shelf) {
            // Face the product slightly if stationary
            const dx = shelf.position[0] - gameRefs.playerPos.x;
            const dz = shelf.position[2] - gameRefs.playerPos.z;
            if (Math.hypot(dx, dz) > 0.15) {
              gameRefs.playerYaw = Math.atan2(-dx, -dz);
            }
            const picked = store.pickProductFromShelf(shelf.instanceId);
            if (picked) {
              gameAudio.playPickup();
              gameRefs.pickupReachTarget.set(shelf.position[0], shelf.position[1] + 0.12, shelf.position[2]);
              gameRefs.pickupStartedAt = performance.now();
              gameRefs.animLockState = 'pickUp';
              gameRefs.animLockUntil = performance.now() + 740;
            }
          }
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      keysRef.current[code] = true;

      const store = useGameStore.getState();
      if (code === 'Escape') {
        if (store.screen === 'playing') {
          if (document.pointerLockElement) document.exitPointerLock();
          store.setScreen('paused');
        } else if (store.screen === 'paused') {
          store.setScreen('playing');
        }
        return;
      }

      if (e.repeat) return;
      if (code === 'KeyF') handleInteractAction('F');
      if (code === 'KeyE') handleInteractAction('E');
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const onCustomAction = (ev: Event) => {
      const custom = ev as CustomEvent<'E' | 'F'>;
      if (custom.detail === 'E' || custom.detail === 'F') {
        handleInteractAction(custom.detail);
      }
    };

    const onBlur = () => {
      keysRef.current = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('supermart:action', onCustomAction);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('supermart:action', onCustomAction);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const store = useGameStore.getState();
    const rb = rbRef.current;

    if (!rb) return;

    // Keep Rapier rigidbody synced if store reset happened
    const isFreeRoamStage =
      store.journeyStage === 'SHOPPING' || store.journeyStage === 'SHOPPING_COMPLETED';
    const curTr = rb.translation();
    if (isFreeRoamStage && Math.hypot(curTr.x - gameRefs.playerPos.x, curTr.z - gameRefs.playerPos.z) > 2.5) {
      rb.setNextKinematicTranslation({ x: gameRefs.playerPos.x, y: 0.85, z: gameRefs.playerPos.z });
    }

    if (isFreeRoamStage) {
      exitPathRef.current = [];
      exitCarSubStageRef.current = 'none';
      exitStuckTimerRef.current = 0;
      exitRecalcCountRef.current = 0;
      exitFailReasonRef.current = null;
      exitDoorTargetRef.current = null;
      npcNavDebugMap.delete('__PLAYER__');
    }

    if (store.screen !== 'playing') {
      gameAudio.updateTrolleyRoll(0, false);
      return;
    }

    // ==================== PLAYER AUTOMATED EXIT & CAR DEPARTURE SEQUENCE ====================
    if (
      store.journeyStage === 'WALKING_TO_EXIT' ||
      store.journeyStage === 'EXITED_SUPERMARKET' ||
      store.journeyStage === 'EXITING_SUPERMARKET' ||
      store.journeyStage === 'WALKING_TO_CAR' ||
      store.journeyStage === 'REACHED_CAR' ||
      store.journeyStage === 'ENTERING_CAR' ||
      store.journeyStage === 'CAR_DEPARTING'
    ) {
      gameAudio.updateTrolleyRoll(0, false);
      const bay = getParkingBayById(store.assignedPlayerCarId);
      if (!bay) {
        store.setNavigationDiagnostic('Assigned player parking bay not found.');
        return;
      }

      // Initialize validated A* exit path once on arrival into WALKING_TO_EXIT
      if (
        (store.journeyStage === 'WALKING_TO_EXIT' ||
          store.journeyStage === 'EXITED_SUPERMARKET' ||
          store.journeyStage === 'EXITING_SUPERMARKET' ||
          store.journeyStage === 'WALKING_TO_CAR') &&
        exitCarSubStageRef.current === 'none'
      ) {
        if (exitPathRef.current.length === 0) {
          const route = buildExitToCarRoute(gameRefs.playerPos.x, gameRefs.playerPos.z, bay);
          exitPathRef.current = route.path;
          exitDoorTargetRef.current = route.targetPos;
          exitFailReasonRef.current = route.failureReason;
          exitLastProgPosRef.current.copy(gameRefs.playerPos);
          exitStuckTimerRef.current = 0;
        }

        const [wx, wz] = exitPathRef.current[0];
        const dx = wx - gameRefs.playerPos.x;
        const dz = wz - gameRefs.playerPos.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.35) {
          exitPathRef.current.shift();
          exitStuckTimerRef.current = 0;
          exitLastProgPosRef.current.copy(gameRefs.playerPos);
          if (exitPathRef.current.length === 0) {
            const liveDoor = getDriverStandPoint(bay);
            const gapToDoor = Math.hypot(liveDoor[0] - gameRefs.playerPos.x, liveDoor[1] - gameRefs.playerPos.z);
            if (gapToDoor > 0.75) {
              const reroute = buildExitToCarRoute(gameRefs.playerPos.x, gameRefs.playerPos.z, bay);
              exitPathRef.current = reroute.path;
              exitDoorTargetRef.current = reroute.targetPos;
            } else {
              // Physically reached assigned car's driver door -> stop & face door
              exitCarSubStageRef.current = 'reached_car';
              exitSubTimerRef.current = 0.38;
              gameRefs.playerSpeed = 0;
              gameRefs.playerAnim = 'idle';
              store.setJourneyStage('REACHED_CAR');
              cinematicTelemetry.shotIndex = 3;
              cinematicTelemetry.shotTitle = 'CAMERA 3 — Reached Car Door';
            }
          }
        } else {
          const walkSpd = 2.0;
          const sx = (dx / dist) * walkSpd * delta;
          const sz = (dz / dist) * walkSpd * delta;
          gameRefs.playerPos.x += sx;
          gameRefs.playerPos.z += sz;
          resolveCircleObstaclesXZ(gameRefs.playerPos, 0.30, false, gameRefs.playerPos.z > 29.0);
          gameRefs.playerSpeed = walkSpd;
          const targetYaw = Math.atan2(-dx, -dz);
          gameRefs.playerYaw = lerpAngle(gameRefs.playerYaw, targetYaw, Math.min(1, delta * 8));
          gameRefs.playerAnim = 'walk';
          gameAudio.updateFootstep(walkSpd, false);
          rb.setNextKinematicTranslation({ x: gameRefs.playerPos.x, y: 0.85, z: gameRefs.playerPos.z });

          // Update journey stage cleanly along path (interior -> exited doors -> parking lot)
          if (gameRefs.playerPos.z < 20.0) {
            if (store.journeyStage !== 'WALKING_TO_EXIT') store.setJourneyStage('WALKING_TO_EXIT');
            cinematicTelemetry.shotIndex = 1;
            cinematicTelemetry.shotTitle = 'CAMERA 1 — Supermarket Exit';
          } else if (gameRefs.playerPos.z <= 23.8) {
            if (store.journeyStage !== 'EXITED_SUPERMARKET') store.setJourneyStage('EXITED_SUPERMARKET');
            cinematicTelemetry.shotIndex = 1;
            cinematicTelemetry.shotTitle = 'CAMERA 1 — Exited Automatic Doors';
          } else {
            if (store.journeyStage !== 'WALKING_TO_CAR') store.setJourneyStage('WALKING_TO_CAR');
            cinematicTelemetry.shotIndex = 2;
            cinematicTelemetry.shotTitle = 'CAMERA 2 — Walking to Your Car';
          }

          // Timeout / stuck recovery watchdog with full A* reroute
          if (Math.hypot(gameRefs.playerPos.x - exitLastProgPosRef.current.x, gameRefs.playerPos.z - exitLastProgPosRef.current.z) > 0.18) {
            exitLastProgPosRef.current.copy(gameRefs.playerPos);
            exitStuckTimerRef.current = 0;
            exitFailReasonRef.current = null;
          } else {
            exitStuckTimerRef.current += delta;
            if (exitStuckTimerRef.current > 2.0) {
              exitRecalcCountRef.current += 1;
              exitFailReasonRef.current = 'Player exit route blocked — recalculating A* path';
              store.setNavigationDiagnostic(exitFailReasonRef.current);
              const route = buildExitToCarRoute(gameRefs.playerPos.x, gameRefs.playerPos.z, bay);
              exitPathRef.current = route.path;
              exitDoorTargetRef.current = route.targetPos;
              exitStuckTimerRef.current = 0;
              exitLastProgPosRef.current.copy(gameRefs.playerPos);
            }
          }
        }
      } else if (exitCarSubStageRef.current === 'reached_car') {
        gameRefs.playerSpeed = 0;
        gameRefs.playerAnim = 'idle';
        gameRefs.playerYaw = lerpAngle(gameRefs.playerYaw, getCarDoorFaceYaw(bay), Math.min(1, delta * 9));
        exitSubTimerRef.current -= delta;
        if (exitSubTimerRef.current <= 0) {
          exitCarSubStageRef.current = 'open_door';
          exitSubTimerRef.current = 0.95;
          bay.status = 'door_open';
          gameAudio.playCarDoorSound();
          store.setJourneyStage('ENTERING_CAR');
          cinematicTelemetry.shotIndex = 3;
          cinematicTelemetry.shotTitle = 'CAMERA 3 — Opening Car Door';
        }
      } else if (exitCarSubStageRef.current === 'open_door') {
        gameRefs.playerSpeed = 0;
        gameRefs.playerYaw = lerpAngle(gameRefs.playerYaw, getCarDoorFaceYaw(bay), Math.min(1, delta * 8));
        gameRefs.playerAnim = 'pickUp';
        exitSubTimerRef.current -= delta;
        if (exitSubTimerRef.current <= 0) {
          exitBoardStartPosRef.current.copy(gameRefs.playerPos);
          exitBoardStartYawRef.current = gameRefs.playerYaw;
          store.setPlayerCarryingBag(false); // Bag placed inside vehicle
          bay.status = 'boarding';
          exitCarSubStageRef.current = 'boarding';
          exitSubTimerRef.current = 1.15;
        }
      } else if (exitCarSubStageRef.current === 'boarding') {
        const progress = THREE.MathUtils.clamp(1 - exitSubTimerRef.current / 1.15, 0, 1);
        const [dsx, dsy, dsz] = getDriverSeatWorldPos(bay);
        gameRefs.playerPos.set(
          THREE.MathUtils.lerp(exitBoardStartPosRef.current.x, dsx, progress),
          THREE.MathUtils.lerp(0, dsy - 0.08, progress),
          THREE.MathUtils.lerp(exitBoardStartPosRef.current.z, dsz, progress)
        );
        gameRefs.playerYaw = lerpAngle(exitBoardStartYawRef.current, bay.yaw, progress);
        gameRefs.playerAnim = 'idle';
        exitSubTimerRef.current -= delta;
        if (exitSubTimerRef.current <= 0) {
          bay.status = 'engine_starting';
          bay.phaseTimer = 1.0;
          gameAudio.playCarDoorSound();
          setTimeout(() => gameAudio.playCarEngineStart(), 250);
          exitCarSubStageRef.current = 'engine';
          exitSubTimerRef.current = 1.05;
          store.setJourneyStage('CAR_DEPARTING');
          cinematicTelemetry.shotIndex = 4;
          cinematicTelemetry.shotTitle = 'CAMERA 4 — Starting Engine & Reversing';
        }
      } else if (exitCarSubStageRef.current === 'engine' || exitCarSubStageRef.current === 'driving') {
        // Keep player seated cleanly in moving car's driver seat using live vehicle transform
        const [dsx, dsy, dsz] = getDriverSeatWorldPos(bay);
        gameRefs.playerPos.set(dsx, dsy - 0.08, dsz);
        gameRefs.playerYaw = bay.yaw;
        gameRefs.playerAnim = 'idle';

        if (bay.status === 'departing' && Math.abs(bay.pos.x) > 9.5) {
          cinematicTelemetry.shotIndex = 5;
          cinematicTelemetry.shotTitle = 'CAMERA 5 — Driving Away from SUPER MART';
        }
        if (bay.status === 'away') {
          exitCarSubStageRef.current = 'fading';
          exitSubTimerRef.current = 0.9;
        }
      } else if (exitCarSubStageRef.current === 'fading') {
        exitSubTimerRef.current -= delta;
        const fadeVal = THREE.MathUtils.clamp(1 - exitSubTimerRef.current / 0.9, 0, 1);
        store.setExitFadeOpacity(fadeVal);
        if (exitSubTimerRef.current <= 0) {
          exitCarSubStageRef.current = 'none';
          npcNavDebugMap.delete('__PLAYER__');
          store.completeFinalGameEnding();
        }
      }

      const tgt = exitDoorTargetRef.current || getDriverStandPoint(bay);
      npcNavDebugMap.set('__PLAYER__', {
        id: '__PLAYER__',
        label: 'Player Exit',
        navState: store.journeyStage,
        currentPos: [gameRefs.playerPos.x, gameRefs.playerPos.z],
        carId: bay.id,
        carPos: [bay.pos.x, bay.pos.y, bay.pos.z],
        driverDoorTarget: tgt,
        path: exitPathRef.current.slice(0, 10),
        currentWaypoint: exitPathRef.current.length > 0 ? exitPathRef.current[0] : null,
        remainingDist: Math.hypot(tgt[0] - gameRefs.playerPos.x, tgt[1] - gameRefs.playerPos.z),
        recalcCount: exitRecalcCountRef.current,
        isStuck: exitStuckTimerRef.current > 1.2,
        failureReason: exitFailReasonRef.current,
        updatedAt: performance.now(),
      });

      if (cinematicTelemetry.active && cinematicTelemetry.npcId === '__PLAYER__') {
        cinematicTelemetry.npcPos.copy(gameRefs.playerPos);
        cinematicTelemetry.npcYaw = gameRefs.playerYaw;
        cinematicTelemetry.carPos.copy(bay.pos);
        cinematicTelemetry.carYaw = bay.yaw;
      }
      return;
    }

    // Read WASD + Arrow keys + mobile virtual joystick
    const keys = keysRef.current;
    let inZ = 0;
    let inX = 0;
    if (keys['KeyW'] || keys['ArrowUp']) inZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) inZ += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) inX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) inX += 1;

    // Mobile joystick contribution
    if (Math.abs(store.mobileMove.x) > 0.05 || Math.abs(store.mobileMove.y) > 0.05) {
      inX += store.mobileMove.x;
      inZ -= store.mobileMove.y;
    }

    const inputLen = Math.hypot(inX, inZ);
    const hasInput = inputLen > 0.05;
    const normX = hasInput ? inX / Math.max(1, inputLen) : 0;
    const normZ = hasInput ? inZ / Math.max(1, inputLen) : 0;

    const isSprinting = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || store.mobileSprint);
    const hasTrolley = Boolean(gameRefs.grabbedTrolleyId);
    const maxSpeed = hasTrolley
      ? isSprinting
        ? TROLLEY_RUN_SPEED
        : TROLLEY_PUSH_SPEED
      : isSprinting
        ? RUN_SPEED
        : inputLen > 0.85
          ? WALK_SPEED
          : FAST_WALK_SPEED;

    // Camera-relative world movement direction
    const camYaw = gameRefs.cameraYaw;
    const camFwdX = -Math.sin(camYaw);
    const camFwdZ = -Math.cos(camYaw);
    const camRightX = Math.cos(camYaw);
    const camRightZ = -Math.sin(camYaw);

    // Note: inZ = -1 means W (forward along camFwd)
    const wishX = camRightX * normX + camFwdX * -normZ;
    const wishZ = camRightZ * normX + camFwdZ * -normZ;

    const accel = hasInput ? 11.5 : 13.0;
    const targetVx = wishX * maxSpeed;
    const targetVz = wishZ * maxSpeed;

    gameRefs.playerVel.x = THREE.MathUtils.lerp(gameRefs.playerVel.x, targetVx, Math.min(1, delta * accel));
    gameRefs.playerVel.z = THREE.MathUtils.lerp(gameRefs.playerVel.z, targetVz, Math.min(1, delta * accel));

    const speed = Math.hypot(gameRefs.playerVel.x, gameRefs.playerVel.z);
    gameRefs.playerSpeed = speed;
    gameRefs.isRunning = isSprinting && speed > 2.4;

    // Smooth yaw turning toward movement direction
    const prevYaw = gameRefs.playerYaw;
    if (hasInput && Math.hypot(wishX, wishZ) > 0.1) {
      const targetYaw = Math.atan2(-wishX, -wishZ);
      const turnRate = hasTrolley ? 5.2 : 10.5;
      gameRefs.playerYaw = lerpAngle(gameRefs.playerYaw, targetYaw, Math.min(1, delta * turnRate));
    }
    gameRefs.turnDelta = normalizeAngle(gameRefs.playerYaw - prevYaw);

    // Compute desired movement step
    let stepX = gameRefs.playerVel.x * delta;
    let stepZ = gameRefs.playerVel.z * delta;

    // Use Rapier KinematicCharacterController for authoritative wall/shelf collision
    const controller = charControllerRef.current;
    const collider = rb.collider(0);
    if (controller && collider) {
      controller.computeColliderMovement(collider, { x: stepX, y: -0.05, z: stepZ });
      const corrected = controller.computedMovement();
      stepX = corrected.x;
      stepZ = corrected.z;
    }

    _nextPosScratch.set(
      gameRefs.playerPos.x + stepX,
      0,
      gameRefs.playerPos.z + stepZ
    );

    // If pushing a trolley, validate the trolley footprint against walls & shelves too
    if (hasTrolley && gameRefs.grabbedTrolleyId) {
      const fwdX = -Math.sin(gameRefs.playerYaw);
      const fwdZ = -Math.cos(gameRefs.playerYaw);
      _trolleyTestScratch.set(
        _nextPosScratch.x + fwdX * TROLLEY_OFFSETS.forwardDistance,
        0,
        _nextPosScratch.z + fwdZ * TROLLEY_OFFSETS.forwardDistance
      );

      const preX = _trolleyTestScratch.x;
      const preZ = _trolleyTestScratch.z;
      const trolleyHit = resolveCircleObstaclesXZ(_trolleyTestScratch, 0.43, false);

      if (trolleyHit) {
        // Transfer obstacle resistance back to player-trolley assembly so trolley never clips!
        _nextPosScratch.x += _trolleyTestScratch.x - preX;
        _nextPosScratch.z += _trolleyTestScratch.z - preZ;
      }
    }

    // Also keep player outside static obstacles, outdoor props & parked vehicles
    resolveCircleObstaclesXZ(_nextPosScratch, 0.34, false, true);

    // Collide softly against ungrabbed parked trolleys
    for (const [tid, tState] of Object.entries(gameRefs.trolleys)) {
      if (tid === gameRefs.grabbedTrolleyId) continue;
      const dx = _nextPosScratch.x - tState.pos.x;
      const dz = _nextPosScratch.z - tState.pos.z;
      const dist = Math.hypot(dx, dz);
      const minDist = 0.72;
      if (dist < minDist && dist > 1e-4) {
        const push = minDist - dist;
        _nextPosScratch.x += (dx / dist) * push;
        _nextPosScratch.z += (dz / dist) * push;
      }
    }

    gameRefs.playerPos.copy(_nextPosScratch);
    rb.setNextKinematicTranslation({ x: _nextPosScratch.x, y: 0.85, z: _nextPosScratch.z });

    // Update pickup reach -> product inspection curve
    const now = performance.now();
    if (now < gameRefs.animLockUntil && gameRefs.animLockState === 'pickUp') {
      const elapsed = (now - gameRefs.pickupStartedAt) / 740;
      if (elapsed < 0.48) {
        // Phase 1: Reach hand toward shelf product
        gameRefs.pickupReachWeight = Math.sin((elapsed / 0.48) * Math.PI);
      } else {
        // Phase 2: Brief product inspection pose near chest before dropping in trolley
        const fwdX = -Math.sin(gameRefs.playerYaw);
        const fwdZ = -Math.cos(gameRefs.playerYaw);
        const rightX = Math.cos(gameRefs.playerYaw);
        const rightZ = -Math.sin(gameRefs.playerYaw);
        gameRefs.pickupReachTarget.set(
          _nextPosScratch.x + fwdX * 0.42 + rightX * 0.18,
          1.22,
          _nextPosScratch.z + fwdZ * 0.42 + rightZ * 0.18
        );
        gameRefs.pickupReachWeight = Math.sin(((elapsed - 0.48) / 0.52) * Math.PI);
      }
    } else {
      gameRefs.pickupReachWeight = THREE.MathUtils.lerp(gameRefs.pickupReachWeight, 0, delta * 12);
    }

    // Determine character animation state machine
    let anim: CharacterAnimState = 'idle';
    if (now < gameRefs.animLockUntil && gameRefs.animLockState) {
      if (gameRefs.animLockState === 'pickUp' && now - gameRefs.pickupStartedAt > 350) {
        anim = 'holdObject';
      } else {
        anim = gameRefs.animLockState;
      }
    } else if (hasTrolley) {
      anim = speed > 0.22 ? 'pushTrolley' : 'pushTrolleyIdle';
    } else if (speed > 3.4) {
      anim = 'run';
    } else if (speed > 2.35) {
      anim = 'fastWalk';
    } else if (speed > 0.22) {
      anim = 'walk';
    } else if (Math.abs(gameRefs.turnDelta) > 0.02) {
      anim = gameRefs.turnDelta > 0 ? 'turnLeft' : 'turnRight';
    } else if (gameRefs.playerSpeed > 0.08 && !hasInput) {
      anim = 'stop';
    } else {
      anim = 'idle';
    }
    gameRefs.playerAnim = anim;

    // Audio updates (footsteps & trolley wheel roll)
    gameAudio.updateFootstep(speed, isSprinting && !hasTrolley);
    gameAudio.updateTrolleyRoll(speed, hasTrolley);

    // ==================== CONTEXT-SENSITIVE PROXIMITY INTERACTION ====================
    store.tickMissionTimer();

    // 1. Check nearby Checkout Counter (Lane 1) & Self-Checkout Kiosks
    const lane1 = CHECKOUT_LANES[0];
    const distCheckout = Math.hypot(
      _nextPosScratch.x - lane1.playerStandPos[0],
      _nextPosScratch.z - lane1.playerStandPos[2]
    );
    let nearSelfKioskId: string | null = null;
    for (const kiosk of SELF_CHECKOUT_KIOSKS) {
      const dk = Math.hypot(_nextPosScratch.x - kiosk.standPos[0], _nextPosScratch.z - kiosk.standPos[2]);
      if (dk < 1.85) {
        nearSelfKioskId = kiosk.id;
        break;
      }
    }
    const cartItemCount = Object.values(store.cart).reduce((acc, e) => acc + e.quantity, 0);

    // 2. Check nearby Exit Doors after payment
    if (store.canExitCompleted && _nextPosScratch.z > 18.8 && !exitToastFiredRef.current) {
      exitToastFiredRef.current = true;
      gameAudio.playCheckoutSuccess();
      store.pushToast(
        'Thank You for Shopping at SUPER MART!',
        'You exited with your groceries. Use Pause Menu to restart or browse.',
        'success'
      );
    }

    if (nearSelfKioskId && cartItemCount > 0 && !store.checkoutCompleted) {
      store.setHighlightedShelfId(null);
      store.setPrompt({
        type: 'self_checkout',
        title: 'Express Self-Checkout Kiosk',
        subtitle: `${cartItemCount} item${cartItemCount > 1 ? 's' : ''} • Touchscreen self-scan`,
        actionKey: 'E',
        actionLabel: 'Press E for Self-Checkout',
        targetId: nearSelfKioskId,
      });
    } else if (distCheckout < 2.25 && cartItemCount > 0 && !store.checkoutCompleted) {
      store.setHighlightedShelfId(null);
      store.setPrompt({
        type: 'checkout',
        title: 'Billing Counter • Lane 1',
        subtitle: `${cartItemCount} item${cartItemCount > 1 ? 's' : ''} ready for cashier scan`,
        actionKey: 'E',
        actionLabel: 'Press E to Checkout',
      });
    } else {
      // 3. Check nearby ungrabbed Trolley (within 2.35m)
      let nearTrolleyId: string | null = null;
      let minTDist = 2.35;
      if (!gameRefs.grabbedTrolleyId) {
        for (const [tid, tState] of Object.entries(gameRefs.trolleys)) {
          if (store.trolleys[tid]?.grabbedByPlayer) continue;
          const d = Math.hypot(tState.pos.x - _nextPosScratch.x, tState.pos.z - _nextPosScratch.z);
          if (d < minTDist) {
            minTDist = d;
            nearTrolleyId = tid;
          }
        }
      }

      // 4. Check nearby Product Shelf (within 2.65m and generally in front)
      let bestShelfId: string | null = null;
      let bestShelfScore = 999;
      for (const shelf of store.shelves) {
        const dx = shelf.position[0] - _nextPosScratch.x;
        const dz = shelf.position[2] - _nextPosScratch.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.65) {
          const fwdX = -Math.sin(gameRefs.playerYaw);
          const fwdZ = -Math.cos(gameRefs.playerYaw);
          const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, d);
          if (dot > -0.35) {
            const score = d - dot * 0.45;
            if (score < bestShelfScore) {
              bestShelfScore = score;
              bestShelfId = shelf.instanceId;
            }
          }
        }
      }

      if (bestShelfId) {
        const shelf = store.shelves.find((s) => s.instanceId === bestShelfId);
        const prod = shelf ? getProductById(shelf.productId) : undefined;
        store.setHighlightedShelfId(bestShelfId);
        if (prod && shelf) {
          const eff = getEffectiveProductPrice(prod, store.offerRules);
          const expTag =
            shelf.expiryStatus === 'expired'
              ? 'EXPIRED (Unavailable)'
              : shelf.expiryStatus === 'nearing_expiry'
                ? `Use soon (${shelf.daysUntilExpiry}d left)`
                : `Exp: ${shelf.expiryDate}`;
          store.setPrompt({
            type: 'product',
            title: prod.name,
            subtitle: `${prod.unit} • Stock: ${shelf.stock} • ${expTag}`,
            priceText: `₹${eff.effectiveUnitPrice}`,
            badgeText: eff.offerBadge || undefined,
            actionKey: 'E',
            actionLabel:
              shelf.expiryStatus === 'expired'
                ? 'Expired — Staff Removal Needed'
                : gameRefs.grabbedTrolleyId
                  ? 'Press E to Pick'
                  : 'Grab Trolley (F) first',
            targetId: shelf.instanceId,
          });
        }
      } else {
        store.setHighlightedShelfId(null);
        if (nearTrolleyId) {
          store.setPrompt({
            type: 'trolley',
            title: 'Shopping Trolley',
            subtitle: 'Full-size steel hypermarket cart',
            actionKey: 'F',
            actionLabel: 'Press F to Grab Shopping Trolley',
            targetId: nearTrolleyId,
          });
        } else if (store.canExitCompleted && _nextPosScratch.z > 17.2) {
          store.setPrompt({
            type: 'exit',
            title: 'Store Exit',
            subtitle: 'Walk outside through the sliding doors',
            actionKey: 'E',
            actionLabel: 'Exit SUPER MART',
          });
        } else if (gameRefs.grabbedTrolleyId) {
          store.setPrompt({
            type: 'releaseTrolley',
            title: 'Pushing Trolley',
            subtitle: 'Approach shelves and press E to pick items',
            actionKey: 'F',
            actionLabel: 'Press F to Release Trolley',
          });
        } else {
          store.setPrompt({ type: null, title: '', actionKey: '', actionLabel: '' });
        }
      }
    }

    // Throttled HUD & Minimap sync (~10 Hz)
    if (now - lastHudSyncRef.current > 100) {
      lastHudSyncRef.current = now;
      store.setPlayerTelemetry(
        [_nextPosScratch.x, _nextPosScratch.y, _nextPosScratch.z],
        gameRefs.playerYaw,
        anim,
        speed
      );
      if (gameRefs.grabbedTrolleyId) {
        const t = gameRefs.trolleys[gameRefs.grabbedTrolleyId];
        if (t) {
          store.updateTrolleyPose(
            gameRefs.grabbedTrolleyId,
            [t.pos.x, t.pos.y, t.pos.z],
            t.yaw,
            t.wheelAngle
          );
        }
      }
    }
  });

  return (
    <RigidBody
      ref={rbRef}
      type="kinematicPosition"
      colliders={false}
      position={[0, 0.85, 23.2]}
      enabledRotations={[false, false, false]}
    >
      <CapsuleCollider args={[0.52, 0.3]} />
    </RigidBody>
  );
};
