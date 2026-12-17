import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { gameRefs } from './gameRefs';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from './GameAudio';

/**
 * Simulated Security & Theft Detection System:
 * Monitors unpaid cart items crossing the EAS Security Exit Gates (Z > 18.0).
 * Logs incidents in CCTV monitor & triggers Security Guard NPC response.
 */
export const SecuritySystem: React.FC = () => {
  const lastAlertAt = useRef(0);

  useFrame(() => {
    const store = useGameStore.getState();
    if (store.screen !== 'playing') return;

    const pz = gameRefs.playerPos.z;
    const cartCount = Object.values(store.cart).reduce((acc, e) => acc + e.quantity, 0);

    // Trigger theft-prevention alert if unpaid items approach/cross exit gate
    if (cartCount > 0 && !store.checkoutCompleted && pz > 18.0 && pz < 21.5) {
      const now = performance.now();
      if (!store.securityAlertActive || now - lastAlertAt.current > 6500) {
        lastAlertAt.current = now;
        gameAudio.playBarcodeBeep();
        store.triggerSecurityAlert(
          'CAM-01 Entrance Gate',
          `Unpaid merchandise (${cartCount} items) detected near EAS Exit! Please complete billing first.`
        );
      }
    } else if (store.securityAlertActive && (pz < 16.5 || store.checkoutCompleted || cartCount === 0)) {
      store.clearSecurityAlert();
    }
  });

  return null;
};
