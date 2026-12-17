import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { gameRefs } from './gameRefs';
import { clampCameraRay } from './collisionUtils';
import { useGameStore } from '../store/useGameStore';
import { CameraViewMode } from '../state/gameTypes';
import { cinematicTelemetry, getParkingBayById } from './ParkingSystem';

const CAMERA_MODE_LABELS: Record<CameraViewMode, string> = {
  follow: 'Third-Person Follow',
  aisle: 'Aisle Close-Up',
  wide: 'Wide Supermarket View',
  entrance: 'Entrance Architectural View',
  inspection: 'Product Inspection View',
  checkout: 'Checkout Counter View',
  cinematic_exit: 'Customer Departure Cinematic',
};

/**
 * Advanced Third-Person & Cinematic Camera Controller:
 * - Mouse orbit (pointer lock + drag fallback), scroll zoom, touch drag
 * - Real wall & shelf collision prevention
 * - Multi-mode camera presets via [C] key or HUD toggle
 */
export const CameraController: React.FC = () => {
  const { camera, gl } = useThree();
  const isDraggingRef = useRef(false);
  const lastTouchRef = useRef<{ x: number; y: number } | null>(null);
  const desiredPosVec = useRef(new THREE.Vector3());
  const focusVec = useRef(new THREE.Vector3());
  const staticTargetVec = useRef(new THREE.Vector3());
  const staticLookVec = useRef(new THREE.Vector3());

  useEffect(() => {
    const dom = gl.domElement;

    const applyLookDelta = (dx: number, dy: number) => {
      const store = useGameStore.getState();
      if (store.screen !== 'playing') return;
      const sens = 0.0028 * store.settings.cameraSensitivity;
      gameRefs.cameraYaw -= dx * sens;
      gameRefs.cameraPitch = THREE.MathUtils.clamp(
        gameRefs.cameraPitch + dy * sens,
        -0.15,
        0.85
      );
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 && e.button !== 2) return;
      const store = useGameStore.getState();
      if (store.screen !== 'playing' || store.cartPanelOpen) return;
      isDraggingRef.current = true;
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === dom || isDraggingRef.current) {
        applyLookDelta(e.movementX, e.movementY);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (useGameStore.getState().screen !== 'playing') return;
      gameRefs.cameraDistance = THREE.MathUtils.clamp(
        gameRefs.cameraDistance + e.deltaY * 0.0025,
        2.1,
        6.2
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.code !== 'KeyC') return;
      const store = useGameStore.getState();
      if (store.screen !== 'playing') return;
      store.cycleCameraViewMode();
      const nextMode = useGameStore.getState().cameraViewMode;
      store.pushToast(`Camera: ${CAMERA_MODE_LABELS[nextMode]}`, 'Press C to switch camera angles', 'info');
    };

    const onTouchStart = (e: TouchEvent) => {
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        if (t.clientX > window.innerWidth * 0.42) {
          lastTouchRef.current = { x: t.clientX, y: t.clientY };
          break;
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!lastTouchRef.current) return;
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        if (t.clientX > window.innerWidth * 0.42) {
          const dx = t.clientX - lastTouchRef.current.x;
          const dy = t.clientY - lastTouchRef.current.y;
          lastTouchRef.current = { x: t.clientX, y: t.clientY };
          applyLookDelta(dx * 1.4, dy * 1.4);
          break;
        }
      }
    };

    const onTouchEnd = () => {
      lastTouchRef.current = null;
    };

    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('keydown', onKeyDown);
    dom.addEventListener('wheel', onWheel, { passive: true });
    dom.addEventListener('touchstart', onTouchStart, { passive: true });
    dom.addEventListener('touchmove', onTouchMove, { passive: true });
    dom.addEventListener('touchend', onTouchEnd);

    return () => {
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
    };
  }, [gl]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const store = useGameStore.getState();

    // Menu live entrance flyby
    if (store.screen === 'menu') {
      const t = performance.now() * 0.00018;
      camera.position.set(Math.sin(t) * 5.2, 3.1, 27.5 + Math.cos(t) * 1.2);
      camera.lookAt(0, 1.8, 12);
      return;
    }

    // Dedicated Billing Counter close-up
    if (store.screen === 'checkout' || store.screen === 'invoice' || store.cameraViewMode === 'checkout') {
      staticTargetVec.current.set(0.45, 2.08, 14.45);
      staticLookVec.current.set(2.15, 1.18, 12.45);
      camera.position.lerp(staticTargetVec.current, Math.min(1, delta * 5.5));
      gameRefs.cameraLookAt.lerp(staticLookVec.current, Math.min(1, delta * 5.5));
      camera.lookAt(gameRefs.cameraLookAt);
      return;
    }

    if (store.cameraViewMode === 'entrance') {
      staticTargetVec.current.set(4.5, 3.3, 25.8);
      staticLookVec.current.set(0, 1.7, 16.5);
      camera.position.lerp(staticTargetVec.current, Math.min(1, delta * 5.5));
      gameRefs.cameraLookAt.lerp(staticLookVec.current, Math.min(1, delta * 5.5));
      camera.lookAt(gameRefs.cameraLookAt);
      return;
    }

    // 5-Shot Customer Shopping Exit & Car Departure Cinematic
    if (store.cameraViewMode === 'cinematic_exit' && cinematicTelemetry.active) {
      const npcPos = cinematicTelemetry.npcPos;
      const npcYaw = cinematicTelemetry.npcYaw;
      const bay = getParkingBayById(cinematicTelemetry.bayId);
      const carPos = bay ? bay.pos : cinematicTelemetry.carPos;
      const exitDir = bay ? bay.exitDirection : 1;

      if (cinematicTelemetry.shotIndex === 1) {
        // CAMERA 1 — Supermarket Exit (outside glass doors looking at customer exiting with bag)
        staticTargetVec.current.set(3.4, 2.05, 25.6);
        staticLookVec.current.set(npcPos.x, 1.25, npcPos.z);
      } else if (cinematicTelemetry.shotIndex === 2) {
        // CAMERA 2 — Follow Shot behind walking customer toward parking lot
        const fwdX = -Math.sin(npcYaw);
        const fwdZ = -Math.cos(npcYaw);
        const rightX = Math.cos(npcYaw);
        const rightZ = -Math.sin(npcYaw);
        staticTargetVec.current.set(
          npcPos.x - fwdX * 3.1 + rightX * 0.55,
          2.0,
          npcPos.z - fwdZ * 3.1 + rightZ * 0.55
        );
        staticLookVec.current.set(npcPos.x + fwdX * 1.2, 1.25, npcPos.z + fwdZ * 1.2);
      } else if (cinematicTelemetry.shotIndex === 3) {
        // CAMERA 3 — Side View (opening driver door & sitting inside car)
        staticTargetVec.current.set(carPos.x - 4.3, 1.48, carPos.z + 1.9);
        staticLookVec.current.set(carPos.x - 0.5, 0.95, carPos.z - 0.15);
      } else if (cinematicTelemetry.shotIndex === 4) {
        // CAMERA 4 — Rear Three-Quarter View (engine start, brake/reverse lights & pulling out)
        staticTargetVec.current.set(carPos.x - exitDir * 3.9, 1.95, carPos.z + 5.6);
        staticLookVec.current.set(carPos.x, 0.85, carPos.z);
      } else {
        // CAMERA 5 — Wide Cinematic Shot (car driving away with SUPER MART visible in background)
        staticTargetVec.current.set(carPos.x + exitDir * 9.5, 4.2, 53.0);
        staticLookVec.current.set(carPos.x * 0.45, 1.5, 31.0);
      }

      camera.position.lerp(staticTargetVec.current, Math.min(1, delta * 3.6));
      gameRefs.cameraLookAt.lerp(staticLookVec.current, Math.min(1, delta * 4.2));
      camera.lookAt(gameRefs.cameraLookAt);
      return;
    }

    const px = gameRefs.playerPos.x;
    const pz = gameRefs.playerPos.z;
    const yaw = gameRefs.cameraYaw;
    const isInspecting = gameRefs.playerAnim === 'holdObject';

    const pitch =
      store.cameraViewMode === 'wide'
        ? 0.52
        : store.cameraViewMode === 'aisle' || store.cameraViewMode === 'inspection'
          ? 0.14
          : gameRefs.cameraPitch;

    const dist =
      store.cameraViewMode === 'wide'
        ? 6.4
        : store.cameraViewMode === 'inspection'
          ? 1.95
          : store.cameraViewMode === 'aisle'
            ? 2.25
            : isInspecting
              ? Math.max(2.1, gameRefs.cameraDistance - 0.9)
              : gameRefs.cameraDistance;

    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const shoulderOffset =
      store.cameraViewMode === 'inspection'
        ? 0.44
        : store.cameraViewMode === 'aisle'
          ? 0.38
          : 0.28;

    focusVec.current.set(px + rightX * shoulderOffset, 1.48, pz + rightZ * shoulderOffset);

    const horiz = Math.cos(pitch) * dist;
    const vert = Math.sin(pitch) * dist;

    desiredPosVec.current.set(
      focusVec.current.x + Math.sin(yaw) * horiz,
      focusVec.current.y + vert,
      focusVec.current.z + Math.cos(yaw) * horiz
    );

    const safeCameraPos = clampCameraRay(focusVec.current, desiredPosVec.current);

    gameRefs.cameraCurrentPos.lerp(safeCameraPos, Math.min(1, delta * 14));
    gameRefs.cameraLookAt.lerp(focusVec.current, Math.min(1, delta * 16));

    camera.position.copy(gameRefs.cameraCurrentPos);
    camera.lookAt(gameRefs.cameraLookAt);
  });

  return null;
};
