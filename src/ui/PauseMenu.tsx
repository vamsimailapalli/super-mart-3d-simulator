import React, { useState } from 'react';
import { Home, Keyboard, Play, RotateCcw, Settings } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from '../game/GameAudio';
import { SettingsMenu } from './SettingsMenu';
import { resetGameRefs } from '../game/gameRefs';

export const PauseMenu: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const setScreen = useGameStore((s) => s.setScreen);
  const restartGame = useGameStore((s) => s.restartGame);
  const [showSettings, setShowSettings] = useState(false);
  const [showControls, setShowControls] = useState(false);

  if (screen !== 'paused') return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        background: 'rgba(6, 10, 18, 0.58)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(360px, 92vw)',
          padding: 26,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          textAlign: 'center',
        }}
      >
        <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Game Paused</h2>

        <button
          className="ios-btn ios-pill"
          onClick={() => {
            gameAudio.playUIClick();
            setScreen('playing');
          }}
          style={{
            padding: '13px 18px',
            background: 'linear-gradient(135deg, #10b981, #059669)',
            color: '#fff',
            fontSize: 15,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Play size={17} fill="#fff" />
          Resume Shopping
        </button>

        <button
          className="ios-btn ios-pill"
          onClick={() => {
            gameAudio.playUIClick();
            resetGameRefs();
            restartGame();
          }}
          style={{
            padding: '12px 18px',
            background: 'rgba(255,255,255,0.1)',
            color: '#fff',
            fontSize: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <RotateCcw size={16} />
          Restart Store
        </button>

        <button
          className="ios-btn ios-pill"
          onClick={() => {
            gameAudio.playUIClick();
            setShowControls((c) => !c);
          }}
          style={{
            padding: '12px 18px',
            background: 'rgba(255,255,255,0.1)',
            color: '#fff',
            fontSize: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Keyboard size={16} />
          Controls Guide
        </button>

        {showControls && (
          <div
            style={{
              textAlign: 'left',
              fontSize: 12,
              background: 'rgba(0,0,0,0.28)',
              padding: 12,
              borderRadius: 12,
              color: 'var(--text-secondary)',
              display: 'grid',
              gridTemplateColumns: 'auto 1fr',
              gap: '5px 12px',
            }}
          >
            <strong style={{ color: '#fff' }}>W A S D</strong><span>Walk / Steer</span>
            <strong style={{ color: '#fff' }}>Shift</strong><span>Run</span>
            <strong style={{ color: '#fff' }}>Mouse / Drag</strong><span>Rotate Camera</span>
            <strong style={{ color: '#fff' }}>Scroll</strong><span>Zoom Camera</span>
            <strong style={{ color: '#fff' }}>C</strong><span>Switch Camera Views</span>
            <strong style={{ color: '#fff' }}>F</strong><span>Grab / Release Trolley</span>
            <strong style={{ color: '#fff' }}>E</strong><span>Pick Product / Checkout</span>
          </div>
        )}

        <button
          className="ios-btn ios-pill"
          onClick={() => {
            gameAudio.playUIClick();
            setShowSettings(true);
          }}
          style={{
            padding: '12px 18px',
            background: 'rgba(255,255,255,0.1)',
            color: '#fff',
            fontSize: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Settings size={16} />
          Sound & Graphics
        </button>

        <button
          className="ios-btn ios-pill"
          onClick={() => {
            gameAudio.playUIClick();
            setScreen('menu');
          }}
          style={{
            padding: '11px 18px',
            background: 'rgba(239, 68, 68, 0.16)',
            color: '#fca5a5',
            fontSize: 13.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Home size={15} />
          Main Menu
        </button>
      </div>

      {showSettings && <SettingsMenu onClose={() => setShowSettings(false)} />}
    </div>
  );
};
