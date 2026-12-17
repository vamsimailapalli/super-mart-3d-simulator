import React from 'react';
import { Award, CreditCard, History, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { getRedeemableDiscount } from '../game/LoyaltySystem';

export const LoyaltyCardModal: React.FC = () => {
  const open = useGameStore((s) => s.loyaltyModalOpen);
  const setOpen = useGameStore((s) => s.setLoyaltyModalOpen);
  const loyalty = useGameStore((s) => s.loyalty);

  if (!open) return null;

  const redeemInfo = getRedeemableDiscount(loyalty.points);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 52,
        background: 'rgba(5, 8, 15, 0.62)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={() => setOpen(false)}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(440px, 95vw)',
          maxHeight: '88vh',
          overflowY: 'auto',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Award size={20} color="#fbbf24" />
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>SUPER MART Loyalty Card</h2>
          </div>
          <button
            className="ios-btn ios-pill"
            onClick={() => setOpen(false)}
            style={{ width: 32, height: 32, background: 'rgba(255,255,255,0.1)', color: '#fff' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Apple-Wallet Style Digital Card */}
        <div
          style={{
            borderRadius: 18,
            padding: 20,
            background:
              loyalty.tier === 'Platinum'
                ? 'linear-gradient(135deg, #1e293b, #475569)'
                : loyalty.tier === 'Gold'
                  ? 'linear-gradient(135deg, #92400e, #d97706)'
                  : 'linear-gradient(135deg, #065f46, #0ea5e9)',
            boxShadow: '0 16px 36px rgba(0,0,0,0.4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', opacity: 0.85 }}>
                SUPER MART REWARDS
              </div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{loyalty.tier} Member</div>
            </div>
            <CreditCard size={24} opacity={0.9} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              <div style={{ fontSize: 11, opacity: 0.8 }}>MEMBER ID</div>
              <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.06em' }}>{loyalty.memberId}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, opacity: 0.8 }}>REWARD POINTS</div>
              <div style={{ fontSize: 26, fontWeight: 900 }}>{loyalty.points} pts</div>
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '11px 14px',
            borderRadius: 14,
            background: 'rgba(255,255,255,0.06)',
            fontSize: 12.5,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Sparkles size={17} color="#34d399" />
          <div>
            <div>Earn <strong>5 pts per ₹100</strong> spent. Redeem <strong>100 pts for ₹20 off</strong> at Checkout!</div>
            <div style={{ fontSize: 11.5, color: redeemInfo.canRedeem ? '#34d399' : '#fbbf24', marginTop: 2 }}>
              {redeemInfo.canRedeem
                ? 'Voucher Ready! Toggle Loyalty Redemption inside Checkout.'
                : `Earn ${100 - loyalty.points} more pts to unlock your next ₹20 discount.`}
            </div>
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
            <History size={14} />
            PURCHASE HISTORY ({loyalty.history.length})
          </div>
          {loyalty.history.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', padding: '8px 0' }}>
              No completed receipts yet. Finish checkout to earn loyalty points!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {loyalty.history.slice(0, 6).map((h) => (
                <div
                  key={h.invoiceNumber}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.05)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{h.invoiceNumber}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {h.dateStr} • {h.itemCount} items
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700 }}>₹{h.grandTotal}</div>
                    <div style={{ fontSize: 11, color: '#34d399' }}>+{h.pointsEarned} pts</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
