import React, { useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from './GameAudio';

/**
 * Drives the checkout conveyor scanning sequence with authentic barcode scanner beeps.
 */
export const CheckoutSystem: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const checkoutPhase = useGameStore((s) => s.checkoutPhase);
  const checkoutScanningIndex = useGameStore((s) => s.checkoutScanningIndex);
  const cart = useGameStore((s) => s.cart);
  const advanceCheckoutScan = useGameStore((s) => s.advanceCheckoutScan);

  useEffect(() => {
    if (screen !== 'checkout' || checkoutPhase !== 'scanning') return;
    const totalUniqueItems = Object.values(cart).filter((e) => e.quantity > 0).length;
    if (checkoutScanningIndex >= totalUniqueItems) return;

    const timer = setTimeout(() => {
      gameAudio.playBarcodeBeep();
      advanceCheckoutScan();
    }, 540);

    return () => clearTimeout(timer);
  }, [screen, checkoutPhase, checkoutScanningIndex, cart, advanceCheckoutScan]);

  return null;
};
