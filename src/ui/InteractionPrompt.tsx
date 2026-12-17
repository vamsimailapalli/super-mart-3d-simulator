import React from 'react';
import { ShoppingBag, ShoppingCart, CreditCard, LogOut } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export const InteractionPrompt: React.FC = () => {
  const prompt = useGameStore((s) => s.prompt);
  const screen = useGameStore((s) => s.screen);

  if (screen !== 'playing' || !prompt.type) return null;

  const isReleaseOnly = prompt.type === 'releaseTrolley';

  const triggerAction = () => {
    const key = prompt.actionKey === 'F' ? 'F' : 'E';
    window.dispatchEvent(new CustomEvent('supermart:action', { detail: key }));
  };

  if (isReleaseOnly) {
    return (
      <div
        style={{
          position: 'fixed',
          bottom: 68,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 25,
          pointerEvents: 'auto',
        }}
      >
        <button
          onClick={triggerAction}
          className="ios-glass ios-pill ios-btn"
          style={{
            padding: '7px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            color: 'rgba(226, 232, 240, 0.88)',
            fontSize: 12,
          }}
        >
          <span
            style={{
              padding: '2px 7px',
              borderRadius: 6,
              background: 'rgba(255,255,255,0.18)',
              fontWeight: 800,
              color: '#fff',
            }}
          >
            F
          </span>
          <span>Release Trolley</span>
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 92,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 28,
        pointerEvents: 'auto',
      }}
    >
      <div
        onClick={triggerAction}
        className="ios-glass ios-card anim-spring-in"
        style={{
          padding: '12px 18px',
          minWidth: 260,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          cursor: 'pointer',
          border: '1px solid rgba(52, 211, 153, 0.45)',
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: 'linear-gradient(135deg, #10b981, #059669)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {prompt.type === 'trolley' && <ShoppingCart size={20} color="#fff" />}
          {prompt.type === 'product' && <ShoppingBag size={20} color="#fff" />}
          {(prompt.type === 'checkout' || prompt.type === 'self_checkout') && <CreditCard size={20} color="#fff" />}
          {prompt.type === 'exit' && <LogOut size={20} color="#fff" />}
        </div>

        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: '#ffffff' }}>{prompt.title}</span>
            {prompt.priceText && (
              <span style={{ fontSize: 15, fontWeight: 800, color: '#34d399' }}>{prompt.priceText}</span>
            )}
          </div>
          {prompt.badgeText && (
            <div
              style={{
                display: 'inline-block',
                marginTop: 3,
                padding: '1px 7px',
                borderRadius: 6,
                background: '#facc15',
                color: '#0f172a',
                fontSize: 10,
                fontWeight: 800,
              }}
            >
              {prompt.badgeText}
            </div>
          )}
          {prompt.subtitle && (
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 1 }}>{prompt.subtitle}</div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <kbd
              style={{
                padding: '2px 8px',
                borderRadius: 6,
                background: '#ffffff',
                color: '#0f172a',
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              {prompt.actionKey}
            </kbd>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#a7f3d0' }}>{prompt.actionLabel}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
