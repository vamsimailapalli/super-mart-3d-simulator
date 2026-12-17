import React from 'react';
import { AlertCircle, Car, CheckCircle2, Printer, RotateCcw, ShoppingBag } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from '../game/GameAudio';
import { resetGameRefs } from '../game/gameRefs';
import { evaluateMissionProgress, MISSION_CATALOG } from '../game/MissionManager';

export const InvoiceScreen: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const invoice = useGameStore((s) => s.invoice);
  const mode = useGameStore((s) => s.mode);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const mission = useGameStore((s) => s.mission);
  const cart = useGameStore((s) => s.cart);
  const beginPlayerExitSequence = useGameStore((s) => s.beginPlayerExitSequence);
  const setScreen = useGameStore((s) => s.setScreen);
  const restartGame = useGameStore((s) => s.restartGame);

  if (screen !== 'invoice' || !invoice) return null;

  const mDef = MISSION_CATALOG[activeMissionId];
  const missionProg =
    mode === 'mission'
      ? evaluateMissionProgress(mission, cart, mDef?.maxBudget)
      : { allCompleted: true };
  const canDepartAndComplete = mode !== 'mission' || missionProg.allCompleted;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(6, 10, 18, 0.58)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="ios-glass-light ios-card anim-spring-in"
        style={{
          width: 'min(460px, 95vw)',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 26,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <CheckCircle2 size={34} color="#059669" />
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#065f46' }}>Payment Confirmed!</div>
            <div style={{ fontSize: 12.5, color: '#475569' }}>Thank You for Shopping at SUPER MART</div>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px dashed #cbd5e1',
            borderBottom: '1px dashed #cbd5e1',
            padding: '10px 0',
            fontSize: 12,
            color: '#334155',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 4,
          }}
        >
          <div><strong>SUPER MART INDIA</strong></div>
          <div style={{ textAlign: 'right' }}><strong>{invoice.invoiceNumber}</strong></div>
          <div>Date: {invoice.dateStr}</div>
          <div style={{ textAlign: 'right' }}>Time: {invoice.timeStr}</div>
          <div>
            Channel: {invoice.checkoutMethod === 'self_checkout' ? 'Self-Checkout' : 'Cashier Lane 1'}
          </div>
          <div style={{ textAlign: 'right' }}>Mode: {invoice.paymentMethod}</div>
        </div>

        {/* Itemized Table */}
        <div style={{ fontSize: 12.5 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.8fr 0.5fr 0.7fr 0.8fr',
              fontWeight: 700,
              color: '#475569',
              paddingBottom: 6,
              borderBottom: '1px solid #e2e8f0',
            }}
          >
            <span>Product</span>
            <span style={{ textAlign: 'center' }}>Qty</span>
            <span style={{ textAlign: 'right' }}>Price</span>
            <span style={{ textAlign: 'right' }}>Total</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            {invoice.items.map(({ product, quantity, unitPrice, lineTotal, offerBadge }) => (
              <div
                key={product.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1.8fr 0.5fr 0.7fr 0.8fr',
                  color: '#0f172a',
                }}
              >
                <span style={{ fontWeight: 600 }}>
                  {product.name}
                  {offerBadge ? (
                    <span style={{ display: 'block', fontSize: 10, color: '#059669' }}>{offerBadge}</span>
                  ) : null}
                </span>
                <span style={{ textAlign: 'center' }}>{quantity}</span>
                <span style={{ textAlign: 'right' }}>₹{unitPrice}</span>
                <span style={{ textAlign: 'right', fontWeight: 700 }}>₹{lineTotal}</span>
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid #cbd5e1',
            paddingTop: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            fontSize: 13,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
            <span>Subtotal</span>
            <span>₹{invoice.subtotal}</span>
          </div>
          {invoice.offerSavings > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669' }}>
              <span>Offer Savings</span>
              <span>-₹{invoice.offerSavings}</span>
            </div>
          )}
          {invoice.loyaltyDiscount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b45309' }}>
              <span>Loyalty Discount</span>
              <span>-₹{invoice.loyaltyDiscount}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
            <span>GST (5%)</span>
            <span>₹{invoice.gst}</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 18,
              fontWeight: 800,
              color: '#0f172a',
              marginTop: 4,
            }}
          >
            <span>Grand Total</span>
            <span>₹{invoice.grandTotal}</span>
          </div>
          <div
            style={{
              marginTop: 6,
              padding: '7px 10px',
              borderRadius: 10,
              background: '#ecfdf5',
              color: '#065f46',
              fontSize: 12,
              fontWeight: 700,
              textAlign: 'center',
            }}
          >
            +{invoice.pointsEarned} Loyalty Reward Points Credited!
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
          {!canDepartAndComplete && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#fef3c7',
                border: '1px solid #f59e0b',
                color: '#92400e',
                fontSize: 12,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <AlertCircle size={16} />
              <span>
                Some mission objectives are still incomplete! Collect remaining items to complete the mission.
              </span>
            </div>
          )}

          <button
            className="ios-btn ios-pill"
            onClick={() => {
              gameAudio.playUIClick();
              if (canDepartAndComplete) {
                beginPlayerExitSequence();
              } else {
                setScreen('playing');
              }
            }}
            style={{
              padding: '13px 18px',
              background: canDepartAndComplete
                ? 'linear-gradient(135deg, #10b981, #059669)'
                : 'linear-gradient(135deg, #f59e0b, #d97706)',
              color: '#fff',
              fontSize: 14.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            {canDepartAndComplete ? <Car size={17} /> : <ShoppingBag size={17} />}
            {canDepartAndComplete
              ? 'Carry Bags to Car & Drive Home'
              : 'Continue Shopping (Finish Mission)'}
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              className="ios-btn ios-pill"
              onClick={() => window.print?.()}
              style={{
                padding: '10px 12px',
                background: '#e2e8f0',
                color: '#0f172a',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Printer size={14} />
              Print Receipt
            </button>
            <button
              className="ios-btn ios-pill"
              onClick={() => {
                gameAudio.playUIClick();
                resetGameRefs();
                restartGame();
              }}
              style={{
                padding: '10px 12px',
                background: '#e2e8f0',
                color: '#0f172a',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <RotateCcw size={14} />
              Shop Again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
