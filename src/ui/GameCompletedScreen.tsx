import React from 'react';
import { Award, CheckCircle2, Clock, Home, LogOut, RotateCcw, ShoppingBag, Smile } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { MISSION_CATALOG } from '../game/MissionManager';
import { gameAudio } from '../game/GameAudio';
import { resetGameRefs } from '../game/gameRefs';

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export const GameCompletedScreen: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const exitFadeOpacity = useGameStore((s) => s.exitFadeOpacity);
  const invoice = useGameStore((s) => s.invoice);
  const mode = useGameStore((s) => s.mode);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const completionTimeSec = useGameStore((s) => s.completionTimeSec);
  const satisfaction = useGameStore((s) => s.satisfaction);
  const restartGame = useGameStore((s) => s.restartGame);
  const setScreen = useGameStore((s) => s.setScreen);
  const pushToast = useGameStore((s) => s.pushToast);

  const missionName =
    mode === 'mission'
      ? MISSION_CATALOG[activeMissionId]?.title || 'Grocery Mission'
      : 'Free Shopping Mode';

  const totalItems = invoice
    ? invoice.items.reduce((acc, row) => acc + row.quantity, 0)
    : 0;

  return (
    <>
      {/* Smooth fade-to-black curtain before Game Completed opens */}
      {exitFadeOpacity > 0.01 && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 70,
            background: '#020617',
            opacity: exitFadeOpacity,
            pointerEvents: 'none',
            transition: 'opacity 0.2s linear',
          }}
        />
      )}

      {screen === 'completed' && invoice && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 75,
            background: 'radial-gradient(circle at top, rgba(6, 78, 59, 0.92), rgba(2, 6, 23, 0.98))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            className="ios-glass ios-card anim-spring-in"
            style={{
              width: 'min(520px, 95vw)',
              padding: '32px 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
              textAlign: 'center',
              borderColor: 'rgba(52, 211, 153, 0.4)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  background: 'rgba(16, 185, 129, 0.2)',
                  border: '2px solid #34d399',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CheckCircle2 size={36} color="#34d399" />
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: '0.16em',
                  color: '#34d399',
                }}
              >
                SUPER MART
              </div>
              <h1 style={{ margin: 0, fontSize: 30, fontWeight: 900, color: '#ffffff' }}>
                GAME COMPLETED!
              </h1>
              <p style={{ margin: 0, fontSize: 14.5, color: '#cbd5e1' }}>
                Shopping completed successfully!
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 10,
                textAlign: 'left',
              }}
            >
              <div style={{ padding: '11px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.06)' }}>
                <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <ShoppingBag size={12} color="#34d399" /> TOTAL ITEMS
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>{totalItems} Items</div>
              </div>

              <div style={{ padding: '11px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.06)' }}>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>TOTAL AMOUNT SPENT</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#34d399', marginTop: 2 }}>
                  ₹{invoice.grandTotal}
                </div>
              </div>

              <div style={{ padding: '11px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.06)' }}>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>SHOPPING MISSION</div>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 3 }}>{missionName}</div>
              </div>

              <div style={{ padding: '11px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.06)' }}>
                <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={12} color="#38bdf8" /> COMPLETION TIME
                </div>
                <div style={{ fontSize: 15, fontWeight: 800, marginTop: 3 }}>
                  {formatDuration(completionTimeSec)}
                </div>
              </div>

              <div style={{ padding: '11px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.06)' }}>
                <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Smile size={12} color="#fbbf24" /> SATISFACTION SCORE
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#fde68a', marginTop: 2 }}>
                  {satisfaction.overallScore} / 100
                </div>
              </div>

              <div style={{ padding: '11px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.06)' }}>
                <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Award size={12} color="#fbbf24" /> REWARD BONUS
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#fbbf24', marginTop: 2 }}>
                  +{invoice.pointsEarned} Pts
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
              <button
                className="ios-btn ios-pill"
                onClick={() => {
                  gameAudio.playUIClick();
                  resetGameRefs();
                  restartGame();
                }}
                style={{
                  padding: '14px 18px',
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  color: '#fff',
                  fontSize: 15,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <RotateCcw size={17} />
                PLAY AGAIN
              </button>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  className="ios-btn ios-pill"
                  onClick={() => {
                    gameAudio.playUIClick();
                    resetGameRefs();
                    restartGame();
                    setScreen('menu');
                  }}
                  style={{
                    padding: '11px 14px',
                    background: 'rgba(255,255,255,0.12)',
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Home size={15} />
                  MAIN MENU
                </button>

                <button
                  className="ios-btn ios-pill"
                  onClick={() => {
                    gameAudio.playUIClick();
                    window.close();
                    // Browsers restrict window.close() on user-opened tabs -> fall back cleanly to Main Menu
                    resetGameRefs();
                    restartGame();
                    setScreen('menu');
                    pushToast(
                      'Session Closed',
                      'Browser prevented closing tab directly — returned to Main Menu.',
                      'info'
                    );
                  }}
                  style={{
                    padding: '11px 14px',
                    background: 'rgba(239, 68, 68, 0.22)',
                    border: '1px solid rgba(239, 68, 68, 0.4)',
                    color: '#fecaca',
                    fontSize: 13,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <LogOut size={15} />
                  EXIT GAME
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
