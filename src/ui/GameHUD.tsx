import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bot,
  Camera,
  Film,
  Pause,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sliders,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { computeCartSummary, useGameStore } from '../store/useGameStore';
import { startCustomerExitCinematic } from '../ui/CinematicOverlay';
import { MiniMap } from '../game/MiniMap';
import { ShoppingList } from './ShoppingList';
import { InteractionPrompt } from './InteractionPrompt';
import { CartPanel } from './CartPanel';
import { evaluateMissionProgress, MISSION_CATALOG } from '../game/MissionManager';
import { gameAudio } from '../game/GameAudio';
import { TROLLEY_OFFSETS } from '../game/storeLayout';
import { voiceAnnouncements } from '../game/VoiceAnnouncements';

const MobileTouchControls: React.FC = () => {
  const setMobileMove = useGameStore((s) => s.setMobileMove);
  const setMobileSprint = useGameStore((s) => s.setMobileSprint);
  const grabbedTrolleyId = useGameStore((s) => s.grabbedTrolleyId);
  const prompt = useGameStore((s) => s.prompt);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement>(null);

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860);

  if (!isTouchDevice) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    setKnob({ x: dx, y: dy });
    setMobileMove(dx / maxR, -dy / maxR);
  };

  return (
    <>
      <div
        ref={padRef}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) updateStick(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) updateStick(t.clientX, t.clientY);
        }}
        onTouchEnd={() => {
          setKnob({ x: 0, y: 0 });
          setMobileMove(0, 0);
        }}
        className="ios-glass"
        style={{
          position: 'fixed',
          bottom: 'max(24px, env(safe-area-inset-bottom))',
          left: 22,
          width: 112,
          height: 112,
          borderRadius: '50%',
          zIndex: 30,
          pointerEvents: 'auto',
          touchAction: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: 46,
            height: 46,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.85)',
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
          }}
        />
      </div>

      <div
        style={{
          position: 'fixed',
          bottom: 'max(28px, env(safe-area-inset-bottom))',
          right: 22,
          zIndex: 30,
          display: 'flex',
          gap: 10,
          pointerEvents: 'auto',
        }}
      >
        <button
          className="ios-glass ios-pill ios-btn"
          onTouchStart={() => setMobileSprint(true)}
          onTouchEnd={() => setMobileSprint(false)}
          style={{ padding: '12px 14px', color: '#fff', fontSize: 12 }}
        >
          RUN
        </button>
        <button
          className="ios-glass ios-pill ios-btn"
          onClick={() => window.dispatchEvent(new CustomEvent('supermart:action', { detail: 'F' }))}
          style={{
            padding: '12px 14px',
            background: grabbedTrolleyId ? 'rgba(245, 158, 11, 0.8)' : 'rgba(16, 185, 129, 0.8)',
            color: '#fff',
            fontSize: 12,
          }}
        >
          {grabbedTrolleyId ? 'RELEASE' : 'TROLLEY'}
        </button>
        {prompt.type && prompt.type !== 'trolley' && prompt.type !== 'releaseTrolley' && (
          <button
            className="ios-glass ios-pill ios-btn"
            onClick={() => window.dispatchEvent(new CustomEvent('supermart:action', { detail: 'E' }))}
            style={{
              padding: '12px 16px',
              background: '#10b981',
              color: '#fff',
              fontSize: 12,
            }}
          >
            PICK / ACT
          </button>
        )}
      </div>
    </>
  );
};

export const GameHUD: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const mode = useGameStore((s) => s.mode);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const mission = useGameStore((s) => s.mission);
  const cart = useGameStore((s) => s.cart);
  const grabbedTrolleyId = useGameStore((s) => s.grabbedTrolleyId);
  const checkoutCompleted = useGameStore((s) => s.checkoutCompleted);
  const securityAlertActive = useGameStore((s) => s.securityAlertActive);
  const loyalty = useGameStore((s) => s.loyalty);
  const multiplayerConnected = useGameStore((s) => s.multiplayerConnected);
  const remotePlayers = useGameStore((s) => s.remotePlayers);
  const toasts = useGameStore((s) => s.toasts);
  const settings = useGameStore((s) => s.settings);
  const cameraViewMode = useGameStore((s) => s.cameraViewMode);

  const setScreen = useGameStore((s) => s.setScreen);
  const setCartPanelOpen = useGameStore((s) => s.setCartPanelOpen);
  const setAssistantModalOpen = useGameStore((s) => s.setAssistantModalOpen);
  const setLoyaltyModalOpen = useGameStore((s) => s.setLoyaltyModalOpen);
  const setCCTVModalOpen = useGameStore((s) => s.setCCTVModalOpen);
  const setManagementModalOpen = useGameStore((s) => s.setManagementModalOpen);
  const setMultiplayerModalOpen = useGameStore((s) => s.setMultiplayerModalOpen);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const cycleCameraViewMode = useGameStore((s) => s.cycleCameraViewMode);

  const cartSummary = useMemo(() => computeCartSummary(cart), [cart]);
  const mDef = MISSION_CATALOG[activeMissionId];
  const missionState = useMemo(
    () => evaluateMissionProgress(mission, cart, mDef?.maxBudget),
    [mission, cart, mDef?.maxBudget]
  );

  if (screen !== 'playing') return null;

  let objectiveText = 'Explore SUPER MART & shop freely';
  if (checkoutCompleted) {
    objectiveText = 'Shopping Complete! Exit via Main Sliding Doors';
  } else if (!grabbedTrolleyId) {
    objectiveText = 'Enter store & press F at Trolley Bay to grab a trolley';
  } else if (mode === 'mission') {
    objectiveText = missionState.allCompleted
      ? 'List complete! Head to Cashier Lane 1 or Self-Checkout'
      : `Collect items (${missionState.completedCount}/${missionState.totalCount})`;
  } else if (cartSummary.itemCount > 0) {
    objectiveText = 'Shop aisles or head to Cashier / Self-Checkout';
  }

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 20 }}>
      {/* TOP-LEFT: SUPER MART Logo, Objective & Smart Trolley Telemetry */}
      <div
        style={{
          position: 'fixed',
          top: 'max(14px, env(safe-area-inset-top))',
          left: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
          pointerEvents: 'auto',
        }}
      >
        <div
          className="ios-glass ios-pill"
          style={{
            padding: '8px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #10b981, #0ea5e9)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShoppingBag size={15} color="#fff" />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.04em' }}>SUPER MART</div>
            <div style={{ fontSize: 11, color: '#a7f3d0', fontWeight: 600 }}>{objectiveText}</div>
          </div>
        </div>

        {/* Smart Trolley Capacity & Weight Indicator */}
        {grabbedTrolleyId && (
          <div
            className="ios-glass"
            style={{
              width: 256,
              padding: '9px 13px',
              borderRadius: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700 }}>
              <span style={{ color: '#34d399' }}>SMART TROLLEY</span>
              <span>
                {cartSummary.itemCount}/{TROLLEY_OFFSETS.maxCapacityItems} • {cartSummary.totalWeightKg} kg
              </span>
            </div>
            <div style={{ height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.12)' }}>
              <div
                style={{
                  height: '100%',
                  width: `${cartSummary.capacityPercent}%`,
                  borderRadius: 999,
                  background: '#38bdf8',
                }}
              />
            </div>
          </div>
        )}

        <ShoppingList />
      </div>

      {/* TOP-RIGHT: Cart, AI Assistant, Loyalty, CCTV, Store Ops, Multiplayer, Camera, Sound, Pause */}
      <div
        style={{
          position: 'fixed',
          top: 'max(14px, env(safe-area-inset-top))',
          right: 16,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 8,
          maxWidth: '58vw',
          pointerEvents: 'auto',
        }}
      >
        <button
          className="ios-glass ios-pill ios-btn"
          onClick={() => {
            gameAudio.playUIClick();
            setCartPanelOpen(true);
          }}
          style={{
            padding: '8px 14px',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <ShoppingCart size={16} color="#34d399" />
          <span style={{ fontSize: 13, fontWeight: 700 }}>{cartSummary.itemCount}</span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span style={{ fontSize: 13.5, fontWeight: 800, color: '#34d399' }}>₹{cartSummary.totalAmount}</span>
        </button>

        <button
          className="ios-glass ios-pill ios-btn"
          title="AI Shopping Assistant"
          onClick={() => {
            gameAudio.playUIClick();
            setAssistantModalOpen(true);
          }}
          style={{
            padding: '0 12px',
            height: 36,
            color: '#bae6fd',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11.5,
          }}
        >
          <Bot size={15} color="#38bdf8" />
          <span>Assistant</span>
        </button>

        <button
          className="ios-glass ios-pill ios-btn"
          title="Loyalty Card & Points"
          onClick={() => {
            gameAudio.playUIClick();
            setLoyaltyModalOpen(true);
          }}
          style={{
            padding: '0 11px',
            height: 36,
            color: '#fde68a',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 11.5,
          }}
        >
          <Award size={15} color="#fbbf24" />
          <span>{loyalty.points} pts</span>
        </button>

        <button
          className="ios-glass ios-pill ios-btn"
          title="Store Management (Expiry, Offers, Time, Weather, Satisfaction)"
          onClick={() => {
            gameAudio.playUIClick();
            setManagementModalOpen(true);
          }}
          style={{
            padding: '0 11px',
            height: 36,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 11.5,
          }}
        >
          <Sliders size={14} color="#34d399" />
          <span>Manage</span>
        </button>

        <button
          className="ios-glass ios-pill ios-btn"
          title="CCTV & Security Monitor"
          onClick={() => {
            gameAudio.playUIClick();
            setCCTVModalOpen(true);
          }}
          style={{
            width: 36,
            height: 36,
            color: securityAlertActive ? '#fca5a5' : '#fff',
            borderColor: securityAlertActive ? '#ef4444' : undefined,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ShieldCheck size={16} color={securityAlertActive ? '#ef4444' : '#34d399'} />
        </button>

        <button
          className="ios-glass ios-pill ios-btn"
          title="Multiplayer Shopping Lobby"
          onClick={() => {
            gameAudio.playUIClick();
            setMultiplayerModalOpen(true);
          }}
          style={{
            padding: '0 11px',
            height: 36,
            color: multiplayerConnected ? '#34d399' : '#fff',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 11.5,
          }}
        >
          <Users size={14} />
          <span>{multiplayerConnected ? Object.keys(remotePlayers).length + 1 : 'Co-op'}</span>
        </button>

        <button
          className="ios-glass ios-pill ios-btn"
          title="Watch Customer Exit & Car Departure (V)"
          onClick={() => {
            gameAudio.playUIClick();
            startCustomerExitCinematic();
          }}
          style={{
            padding: '0 11px',
            height: 36,
            color: '#a7f3d0',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 11.5,
          }}
        >
          <Film size={14} color="#34d399" />
          <span>Exit Cam</span>
        </button>

        <button
          className="ios-glass ios-pill ios-btn"
          title="Cycle Camera View (C)"
          onClick={() => {
            gameAudio.playUIClick();
            cycleCameraViewMode();
          }}
          style={{
            padding: '0 11px',
            height: 36,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 11.5,
          }}
        >
          <Camera size={14} color="#38bdf8" />
          <span style={{ textTransform: 'capitalize' }}>{cameraViewMode}</span>
        </button>

        <button
          className="ios-glass ios-pill ios-btn"
          title="Toggle Sound & PA Announcements"
          onClick={() => {
            const next = !settings.soundEnabled;
            updateSettings({ soundEnabled: next });
            gameAudio.setSettings(
              next,
              settings.sfxVolume,
              settings.musicVolume,
              settings.environmentVolume
            );
            voiceAnnouncements.setEnabled(settings.voiceAnnouncementsEnabled, next);
          }}
          style={{
            width: 36,
            height: 36,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {settings.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>

        <button
          className="ios-glass ios-pill ios-btn"
          title="Pause (Esc)"
          onClick={() => {
            gameAudio.playUIClick();
            setScreen('paused');
          }}
          style={{
            width: 36,
            height: 36,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Pause size={15} />
        </button>
      </div>

      {/* Security Theft-Prevention Alert Banner */}
      {securityAlertActive && (
        <div
          className="ios-glass ios-pill anim-spring-in"
          style={{
            position: 'fixed',
            top: 68,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 20px',
            background: 'rgba(185, 28, 28, 0.85)',
            borderColor: '#fca5a5',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            zIndex: 38,
          }}
        >
          <AlertTriangle size={18} color="#fef08a" />
          <span style={{ fontSize: 13, fontWeight: 700 }}>
            SECURITY ALERT: Unpaid items near Exit! Guard responding — please check out at Lane 1 or Self-Checkout.
          </span>
        </div>
      )}

      {/* TOP-CENTER: Animated Toast Notifications */}
      <div
        style={{
          position: 'fixed',
          top: securityAlertActive ? 118 : 66,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          alignItems: 'center',
          zIndex: 35,
        }}
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="ios-glass ios-pill anim-spring-in"
            style={{
              padding: '9px 18px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              borderColor:
                t.tone === 'success'
                  ? 'rgba(52, 211, 153, 0.55)'
                  : t.tone === 'warning'
                    ? 'rgba(251, 191, 36, 0.55)'
                    : 'rgba(148, 163, 184, 0.35)',
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background:
                  t.tone === 'success' ? '#10b981' : t.tone === 'warning' ? '#f59e0b' : '#38bdf8',
              }}
            />
            <div>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{t.title}</span>
              {t.detail && (
                <span style={{ fontSize: 12, color: 'var(--text-secondary)', marginLeft: 8 }}>{t.detail}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* BOTTOM-RIGHT: Interactive Store MiniMap */}
      <div
        style={{
          position: 'fixed',
          bottom: 18,
          right: 18,
          pointerEvents: 'auto',
        }}
      >
        <MiniMap />
      </div>

      {/* BOTTOM-CENTER: Keyboard Controls Hint */}
      {settings.showControlsHint && (
        <div
          className="ios-glass ios-pill"
          style={{
            position: 'fixed',
            bottom: 18,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '7px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            fontSize: 11.5,
            color: 'var(--text-secondary)',
            whiteSpace: 'nowrap',
          }}
        >
          <span><strong style={{ color: '#fff' }}>WASD</strong> Walk</span>
          <span><strong style={{ color: '#fff' }}>Shift</strong> Run</span>
          <span><strong style={{ color: '#fff' }}>Mouse</strong> Look</span>
          <span><strong style={{ color: '#38bdf8' }}>C</strong> Camera</span>
          <span><strong style={{ color: '#34d399' }}>F</strong> Trolley</span>
          <span><strong style={{ color: '#34d399' }}>E</strong> Pick / Bill</span>
          <span><strong style={{ color: '#fff' }}>Esc</strong> Pause</span>
        </div>
      )}

      <InteractionPrompt />
      <CartPanel />
      <MobileTouchControls />
    </div>
  );
};
