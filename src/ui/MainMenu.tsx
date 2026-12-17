import React, { useState } from 'react';
import {
  Compass,
  HelpCircle,
  Play,
  RotateCcw,
  Settings,
  ShoppingCart,
  Sliders,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from '../game/GameAudio';
import { SettingsMenu } from './SettingsMenu';
import { MISSION_CATALOG } from '../game/MissionManager';
import { MissionId } from '../state/gameTypes';

export const MainMenu: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const startGame = useGameStore((s) => s.startGame);
  const restartGame = useGameStore((s) => s.restartGame);
  const hasEverGrabbed = useGameStore((s) => s.hasEverGrabbedTrolley);
  const cart = useGameStore((s) => s.cart);
  const setMultiplayerModalOpen = useGameStore((s) => s.setMultiplayerModalOpen);
  const setManagementModalOpen = useGameStore((s) => s.setManagementModalOpen);

  const [selectedMission, setSelectedMission] = useState<MissionId>('essentials');
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  if (screen !== 'menu') return null;

  const hasProgress = hasEverGrabbed || Object.keys(cart).length > 0;
  const missions = Object.values(MISSION_CATALOG);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 40,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start',
        padding: 'clamp(16px, 4vw, 56px)',
        background:
          'linear-gradient(90deg, rgba(6, 10, 18, 0.86) 0%, rgba(6, 10, 18, 0.48) 54%, rgba(6, 10, 18, 0.1) 100%)',
      }}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(460px, 94vw)',
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: '28px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 16,
              background: 'linear-gradient(135deg, #10b981, #0ea5e9)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 10px 28px rgba(16, 185, 129, 0.35)',
            }}
          >
            <ShoppingCart size={25} color="#fff" />
          </div>
          <div>
            <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.14em', color: '#34d399' }}>
              3D INDIAN HYPERMARKET SIMULATOR
            </div>
            <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.05 }}>
              SUPER MART
            </h1>
          </div>
        </div>

        {/* Mission Selector */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
            SELECT SHOPPING MISSION
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
            {missions.map((m) => {
              const active = selectedMission === m.id;
              return (
                <button
                  key={m.id}
                  className="ios-btn"
                  onClick={() => setSelectedMission(m.id)}
                  style={{
                    padding: '9px 10px',
                    borderRadius: 12,
                    textAlign: 'left',
                    background: active ? 'rgba(16, 185, 129, 0.24)' : 'rgba(255,255,255,0.06)',
                    border: active ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.1)',
                    color: '#fff',
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 700 }}>{m.title}</div>
                  <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>+{m.rewardPoints} Loyalty Pts</div>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {hasProgress && (
            <button
              className="ios-btn ios-pill"
              onClick={() => {
                gameAudio.unlock();
                gameAudio.playUIClick();
                useGameStore.getState().setScreen('playing');
              }}
              style={{
                padding: '13px 20px',
                background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                color: '#fff',
                fontSize: 15,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
              }}
            >
              <Play size={18} fill="#fff" />
              Continue Shopping
            </button>
          )}

          <button
            className="ios-btn ios-pill"
            onClick={() => {
              gameAudio.unlock();
              gameAudio.playUIClick();
              if (hasProgress) restartGame();
              startGame('mission', selectedMission);
            }}
            style={{
              padding: '14px 20px',
              background: 'linear-gradient(135deg, #10b981, #059669)',
              color: '#fff',
              fontSize: 15.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              boxShadow: '0 10px 28px rgba(16, 185, 129, 0.32)',
            }}
          >
            <Sparkles size={18} />
            Play Shopping Mission
          </button>

          <button
            className="ios-btn ios-pill"
            onClick={() => {
              gameAudio.unlock();
              gameAudio.playUIClick();
              if (hasProgress) restartGame();
              startGame('free');
            }}
            style={{
              padding: '12px 20px',
              background: 'rgba(255, 255, 255, 0.12)',
              color: '#f8fafc',
              fontSize: 14,
              border: '1px solid rgba(255,255,255,0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <Compass size={17} />
            Free Shopping Mode
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 2 }}>
            <button
              className="ios-btn ios-pill"
              onClick={() => {
                gameAudio.unlock();
                gameAudio.playUIClick();
                setMultiplayerModalOpen(true);
              }}
              style={{
                padding: '10px 12px',
                background: 'rgba(56, 189, 248, 0.16)',
                color: '#bae6fd',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Users size={15} />
              Multiplayer
            </button>

            <button
              className="ios-btn ios-pill"
              onClick={() => {
                gameAudio.unlock();
                gameAudio.playUIClick();
                setManagementModalOpen(true);
              }}
              style={{
                padding: '10px 12px',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#e2e8f0',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Sliders size={15} />
              Store Ops
            </button>

            <button
              className="ios-btn ios-pill"
              onClick={() => {
                gameAudio.unlock();
                gameAudio.playUIClick();
                setShowHowToPlay(true);
              }}
              style={{
                padding: '10px 12px',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#e2e8f0',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <HelpCircle size={15} />
              How to Play
            </button>

            <button
              className="ios-btn ios-pill"
              onClick={() => {
                gameAudio.unlock();
                gameAudio.playUIClick();
                setShowSettings(true);
              }}
              style={{
                padding: '10px 12px',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#e2e8f0',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Settings size={15} />
              Settings
            </button>
          </div>

          {hasProgress && (
            <button
              className="ios-btn ios-pill"
              onClick={() => {
                gameAudio.playUIClick();
                restartGame();
                useGameStore.getState().setScreen('menu');
              }}
              style={{
                padding: '9px 14px',
                background: 'transparent',
                color: 'rgba(248, 113, 113, 0.9)',
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <RotateCcw size={14} />
              Reset Store Session
            </button>
          )}
        </div>
      </div>

      {showHowToPlay && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 55,
            background: 'rgba(5, 8, 15, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div className="ios-glass ios-card anim-spring-in" style={{ width: 'min(480px, 94vw)', padding: 26 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ fontSize: 20, fontWeight: 700 }}>How to Play SUPER MART</h2>
              <button
                className="ios-btn ios-pill"
                onClick={() => setShowHowToPlay(false)}
                style={{ width: 32, height: 32, background: 'rgba(255,255,255,0.12)', color: '#fff' }}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5, color: 'var(--text-secondary)' }}>
              <div>1. <strong style={{ color: '#fff' }}>Enter the Store:</strong> Walk with <kbd>W A S D</kbd> (<kbd>Shift</kbd> to run). Doors open automatically.</div>
              <div>2. <strong style={{ color: '#fff' }}>Grab a Trolley:</strong> Press <kbd>F</kbd> at the Trolley Bay to grip the handle.</div>
              <div>3. <strong style={{ color: '#fff' }}>Pick Fresh & Discounted Products:</strong> Press <kbd>E</kbd> near shelves. Ask the AI Assistant to locate any item!</div>
              <div>4. <strong style={{ color: '#fff' }}>Cashier or Self-Checkout:</strong> Head to Billing Lane 1 or Self-Checkout Kiosks and press <kbd>E</kbd>.</div>
              <div>5. <strong style={{ color: '#fff' }}>Camera & Extras:</strong> Press <kbd>C</kbd> for camera modes, explore Day/Night, Weather, CCTV, Loyalty Card & Multiplayer!</div>
            </div>
          </div>
        </div>
      )}

      {showSettings && <SettingsMenu onClose={() => setShowSettings(false)} />}
    </div>
  );
};
