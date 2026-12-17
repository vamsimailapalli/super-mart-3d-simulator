import React from 'react';
import { Minus, ShoppingCart, Trash2, X } from 'lucide-react';
import { computeCartSummary, useGameStore } from '../store/useGameStore';
import { getProductById } from '../game/ProductInventory';
import { gameAudio } from '../game/GameAudio';
import { computeLockedLineTotals } from '../game/PricingSystem';

export const CartPanel: React.FC = () => {
  const open = useGameStore((s) => s.cartPanelOpen);
  const setOpen = useGameStore((s) => s.setCartPanelOpen);
  const cart = useGameStore((s) => s.cart);
  const returnProductToStore = useGameStore((s) => s.returnProductToStore);

  if (!open) return null;

  const entries = Object.values(cart).filter((e) => e.quantity > 0);
  const summary = computeCartSummary(cart);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 42,
        background: 'rgba(5, 8, 15, 0.35)',
        display: 'flex',
        justifyContent: 'flex-end',
        padding: 18,
      }}
      onClick={() => setOpen(false)}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(370px, 92vw)',
          height: '100%',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingCart size={20} color="#34d399" />
            <div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>Smart Trolley Basket</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {summary.itemCount} items • {summary.totalWeightKg} kg • {summary.capacityPercent}% full
              </div>
            </div>
          </div>
          <button
            className="ios-btn ios-pill"
            onClick={() => setOpen(false)}
            style={{ width: 32, height: 32, background: 'rgba(255,255,255,0.1)', color: '#fff' }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {entries.length === 0 ? (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
                textAlign: 'center',
                gap: 8,
                fontSize: 13,
              }}
            >
              <ShoppingCart size={34} opacity={0.35} />
              <span>Your trolley is currently empty.</span>
              <span style={{ fontSize: 11.5 }}>Walk up to shelves and press E to pick products.</span>
            </div>
          ) : (
            entries.map((entry) => {
              const prod = getProductById(entry.productId);
              if (!prod) return null;
              const line = computeLockedLineTotals(
                entry.quantity,
                entry.lockedBasePrice,
                entry.lockedEffectiveUnitPrice,
                entry.lockedOfferType
              );
              return (
                <div
                  key={entry.productId}
                  style={{
                    padding: '11px 12px',
                    borderRadius: 14,
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                      {prod.name}{' '}
                      {entry.lockedOfferBadge && (
                        <span style={{ fontSize: 10, color: '#facc15', marginLeft: 4 }}>
                          [{entry.lockedOfferBadge}]
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      {prod.unit} • ₹{entry.lockedEffectiveUnitPrice} × {entry.quantity} ={' '}
                      <strong style={{ color: '#34d399' }}>₹{line.finalTotal}</strong>
                    </div>
                  </div>
                  <button
                    className="ios-btn ios-pill"
                    title="Return 1 item to shelf"
                    onClick={() => {
                      gameAudio.playUIClick();
                      returnProductToStore(entry.productId);
                    }}
                    style={{
                      width: 32,
                      height: 32,
                      background: 'rgba(239, 68, 68, 0.16)',
                      color: '#fca5a5',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {entry.quantity === 1 ? <Trash2 size={14} /> : <Minus size={14} />}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div
          style={{
            borderTop: '1px solid rgba(255,255,255,0.12)',
            paddingTop: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          {summary.offerSavings > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#34d399' }}>
              <span>Active Offer Savings</span>
              <span>-₹{summary.offerSavings}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Estimated Subtotal</span>
            <span style={{ fontSize: 20, fontWeight: 800, color: '#34d399' }}>₹{summary.totalAmount}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
