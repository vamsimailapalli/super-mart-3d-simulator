import * as THREE from 'three';
import { CharacterAnimState } from '../state/gameTypes';

export interface TrolleyLiveState {
  pos: THREE.Vector3;
  yaw: number;
  wheelAngle: number;
  grabBlend: number;
}

/**
 * High-frequency 60fps mutable state shared between physics, character IK,
 * trolley controller, and third-person camera without triggering React re-renders.
 */
export const gameRefs = {
  playerPos: new THREE.Vector3(0, 0, 23.2),
  playerYaw: 0, // 0 = facing -Z (North into store)
  playerVel: new THREE.Vector3(0, 0, 0),
  playerSpeed: 0,
  playerAnim: 'idle' as CharacterAnimState,
  isRunning: false,
  turnDelta: 0,
  animLockUntil: 0,
  animLockState: null as CharacterAnimState | null,

  // Third-person camera state
  cameraYaw: 0, // behind player looking -Z
  cameraPitch: 0.24, // slight downward angle over shoulder
  cameraDistance: 3.55,
  cameraCurrentPos: new THREE.Vector3(0.3, 2.2, 26.8),
  cameraLookAt: new THREE.Vector3(0, 1.45, 23.2),

  // Trolley live world positions
  trolleys: {} as Record<string, TrolleyLiveState>,
  grabbedTrolleyId: null as string | null,

  // Exact world grip points on currently grabbed trolley handlebar
  handleLeftWorld: new THREE.Vector3(),
  handleRightWorld: new THREE.Vector3(),
  handleGripWeight: 0,

  // Live character hand & foot bone telemetry
  leftHandWorld: new THREE.Vector3(),
  rightHandWorld: new THREE.Vector3(),
  leftFootY: 0,
  rightFootY: 0,

  // Right-hand reach target when picking up a grocery product
  pickupReachTarget: new THREE.Vector3(),
  pickupReachWeight: 0,
  pickupStartedAt: 0,
};

export function resetGameRefs() {
  gameRefs.playerPos.set(0, 0, 23.2);
  gameRefs.playerYaw = 0;
  gameRefs.playerVel.set(0, 0, 0);
  gameRefs.playerSpeed = 0;
  gameRefs.playerAnim = 'idle';
  gameRefs.isRunning = false;
  gameRefs.turnDelta = 0;
  gameRefs.animLockUntil = 0;
  gameRefs.animLockState = null;
  gameRefs.cameraYaw = 0;
  gameRefs.cameraPitch = 0.24;
  gameRefs.cameraDistance = 3.55;
  gameRefs.grabbedTrolleyId = null;
  gameRefs.handleGripWeight = 0;
  gameRefs.pickupReachWeight = 0;
}
