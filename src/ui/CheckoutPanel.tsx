import React from 'react';
import { Award, Banknote, CheckCircle2, CreditCard, QrCode, ScanLine, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { getProductById } from '../game/ProductInventory';
import { gameAudio } from '../game/GameAudio';
import { calculateCartSummary } from '../game/CartSystem';
import { getRedeemableDiscount } from '../game/LoyaltySystem';

export const CheckoutPanel: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const checkoutMethod = useGameStore((s) => s.checkoutMethod);
  const checkoutPhase = useGameStore((s) => s.checkoutPhase);
  const scannedItems = useGameStore((s) => s.checkoutScannedItems);
  const cart = useGameStore((s) => s.cart);
  const loyalty = useGameStore((s) => s.loyalty);
  const redeemLoyaltyPoints = useGameStore((s) => s.redeemLoyaltyPoints);
  const setRedeemLoyaltyPoints = useGameStore((s) => s.setRedeemLoyaltyPoints);
  const completeDemoPayment = useGameStore((s) => s.completeDemoPayment);
  const setScreen = useGameStore((s) => s.setScreen);

  if (screen !== 'checkout') return null;

  const totalUnique = Object.values(cart).filter((e) => e.quantity > 0).length;
  const redeemCheck = getRedeemableDiscount(loyalty.points);
  const applyRedeem = redeemLoyaltyPoints && redeemCheck.canRedeem;
  const summary = calculateCartSummary(cart, applyRedeem ? redeemCheck.discountInr : 0);

  const handleDemoPay = (method: string) => {
    gameAudio.playCheckoutSuccess();
    completeDemoPayment(method);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 44,
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'center',
        padding: '24px',
        pointerEvents: 'auto',
      }}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(435px, 94vw)',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ScanLine size={20} color="#34d399" />
            <div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>
                {checkoutMethod === 'self_checkout'
                  ? 'Express Self-Checkout Kiosk'
                  : 'POS Billing Register • Lane 1'}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {checkoutPhase === 'scanning'
                  ? `Scanning items (${scannedItems.length}/${totalUnique})...`
                  : 'All items scanned! Select payment option.'}
              </div>
            </div>
          </div>
          {checkoutPhase !== 'scanning' && (
            <button
              className="ios-btn ios-pill"
              onClick={() => setScreen('playing')}
              style={{ width: 32, height: 32, background: 'rgba(255,255,255,0.1)', color: '#fff' }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Live Scanned Feed */}
        <div
          style={{
            background: 'rgba(8, 13, 24, 0.72)',
            borderRadius: 14,
            padding: 12,
            maxHeight: 195,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          {scannedItems.map((si) => {
            const prod = getProductById(si.productId);
            const entry = cart[si.productId];
            if (!prod) return null;
            return (
              <div
                key={si.productId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12.5,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <CheckCircle2 size={14} color="#10b981" />
                  <span>
                    {prod.name} <span style={{ color: 'var(--text-secondary)' }}>×{si.quantity}</span>
                    {entry?.lockedOfferBadge && (
                      <span style={{ color: '#facc15', fontSize: 10.5, marginLeft: 5 }}>
                        [{entry.lockedOfferBadge}]
                      </span>
                    )}
                  </span>
                </div>
                <span style={{ fontWeight: 700 }}>₹{si.price * si.quantity}</span>
              </div>
            );
          })}
          {checkoutPhase === 'scanning' && (
            <div style={{ fontSize: 12, color: '#38bdf8', textAlign: 'center', padding: 6 }}>
              Barcode Laser Scanner Active...
            </div>
          )}
        </div>

        {/* Loyalty Redemption */}
        {checkoutPhase === 'ready_to_pay' && (
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '9px 12px',
              borderRadius: 12,
              background: 'rgba(251, 191, 36, 0.12)',
              border: '1px solid rgba(251, 191, 36, 0.3)',
              fontSize: 12,
              cursor: redeemCheck.canRedeem ? 'pointer' : 'default',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Award size={16} color="#fbbf24" />
              <span>
                {redeemCheck.canRedeem
                  ? `Redeem 100 Loyalty Pts for -₹20 (You have ${loyalty.points} pts)`
                  : `Loyalty Balance: ${loyalty.points}/100 pts for ₹20 off`}
              </span>
            </div>
            {redeemCheck.canRedeem && (
              <input
                type="checkbox"
                checked={redeemLoyaltyPoints}
                onChange={(e) => setRedeemLoyaltyPoints(e.target.checked)}
              />
            )}
          </label>
        )}

        {/* Bill Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
            <span>Subtotal ({summary.itemCount} items)</span>
            <span>₹{summary.subtotal}</span>
          </div>
          {summary.offerSavings > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#34d399' }}>
              <span>Festival / Offer Savings</span>
              <span>-₹{summary.offerSavings}</span>
            </div>
          )}
          {summary.loyaltyDiscount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fbbf24' }}>
              <span>Loyalty Points Redeemed</span>
              <span>-₹{summary.loyaltyDiscount}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
            <span>GST (5%)</span>
            <span>₹{summary.gst}</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 19,
              fontWeight: 800,
              borderTop: '1px solid rgba(255,255,255,0.14)',
              paddingTop: 8,
              marginTop: 2,
            }}
          >
            <span>Grand Total</span>
            <span style={{ color: '#34d399' }}>₹{summary.grandTotal}</span>
          </div>
        </div>

        {/* Demo Payment Buttons */}
        {checkoutPhase === 'ready_to_pay' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              className="ios-btn ios-pill"
              onClick={() => handleDemoPay('Demo UPI Pay')}
              style={{
                padding: '13px 16px',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                color: '#fff',
                fontSize: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <QrCode size={17} />
              Complete Demo UPI Payment (₹{summary.grandTotal})
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                className="ios-btn ios-pill"
                onClick={() => handleDemoPay('Demo Card')}
                style={{
                  padding: '11px 12px',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#fff',
                  fontSize: 12.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <CreditCard size={15} />
                Demo Card
              </button>
              <button
                className="ios-btn ios-pill"
                onClick={() => handleDemoPay('Demo Cash')}
                style={{
                  padding: '11px 12px',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#fff',
                  fontSize: 12.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Banknote size={15} />
                Demo Cash
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
