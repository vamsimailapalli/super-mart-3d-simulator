import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export const LoadingScreen: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const progress = useGameStore((s) => s.loadingProgress);
  const label = useGameStore((s) => s.loadingLabel);

  if (screen !== 'loading') return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at 50% 35%, #132238 0%, #070b14 75%)',
        padding: '24px',
      }}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(440px, 92vw)',
          padding: '34px 30px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '18px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 20,
            background: 'linear-gradient(135deg, #10b981, #059669)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 12px 30px rgba(16, 185, 129, 0.38)',
          }}
        >
          <ShoppingBag size={32} color="#ffffff" />
        </div>

        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '0.04em' }}>SUPER MART</h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: 4 }}>
            Experience Shopping Like Never Before
          </p>
        </div>

        <div style={{ width: '100%', marginTop: 6 }}>
          <div
            style={{
              height: 8,
              width: '100%',
              background: 'rgba(255,255,255,0.1)',
              borderRadius: 999,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.min(100, Math.max(8, progress))}%`,
                background: 'linear-gradient(90deg, #10b981, #38bdf8)',
                borderRadius: 999,
                transition: 'width 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginTop: 8,
            }}
          >
            <span>{label}</span>
            <span style={{ fontWeight: 700, color: '#34d399' }}>{Math.round(progress)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
