import React, { useEffect, useState } from 'react';
import { Film, SkipForward } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { cinematicTelemetry, parkingBays } from '../game/ParkingSystem';
import { npcLivePositions } from '../game/npcRegistry';
import { gameAudio } from '../game/GameAudio';

export function startCustomerExitCinematic(): boolean {
  const store = useGameStore.getState();
  if (store.screen !== 'playing') return false;

  // Find a customer currently exiting/walking/boarding/departing
  let targetNpcId = cinematicTelemetry.canWatchLatestNpcId;
  let targetBay = parkingBays.find((b) => b.assignedNpcId === targetNpcId);

  if (!targetBay || targetBay.status === 'away' || targetBay.status === 'parked') {
    targetBay = parkingBays.find(
      (b) => b.assignedNpcId && b.status !== 'parked' && b.status !== 'away'
    );
    targetNpcId = targetBay?.assignedNpcId || null;
  }

  if (!targetNpcId || !targetBay) {
    store.pushToast(
      'No Customer Exiting Yet',
      'Wait for an NPC shopper to finish paying at checkout, then press V to watch.',
      'info'
    );
    return false;
  }

  const live = npcLivePositions.get(targetNpcId);
  if (live) {
    cinematicTelemetry.npcPos.copy(live.pos);
    cinematicTelemetry.npcYaw = live.yaw;
  }
  cinematicTelemetry.active = true;
  cinematicTelemetry.npcId = targetNpcId;
  cinematicTelemetry.bayId = targetBay.id;
  cinematicTelemetry.carPos.copy(targetBay.pos);
  cinematicTelemetry.carYaw = targetBay.yaw;
  cinematicTelemetry.shotIndex = 1;
  cinematicTelemetry.shotTitle = 'CAMERA 1 — Supermarket Exit';

  store.setCameraViewMode('cinematic_exit');
  return true;
}

export function stopCustomerExitCinematic(): void {
  cinematicTelemetry.active = false;
  cinematicTelemetry.npcId = null;
  cinematicTelemetry.bayId = null;
  const store = useGameStore.getState();
  if (store.cameraViewMode === 'cinematic_exit') {
    store.setCameraViewMode('follow');
  }
}

/**
 * Non-intrusive letterbox HUD overlay shown only during the 5-shot
 * Customer Exit & Car Departure cinematic, with Space/Skip control.
 */
export const CinematicOverlay: React.FC = () => {
  const cameraViewMode = useGameStore((s) => s.cameraViewMode);
  const screen = useGameStore((s) => s.screen);
  const [shotInfo, setShotInfo] = useState({
    index: 1,
    title: 'CAMERA 1 — Supermarket Exit',
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const store = useGameStore.getState();
      if (store.screen !== 'playing') return;

      if (e.code === 'KeyV') {
        if (cinematicTelemetry.active && store.cameraViewMode === 'cinematic_exit') {
          stopCustomerExitCinematic();
          gameAudio.playUIClick();
        } else {
          if (startCustomerExitCinematic()) gameAudio.playUIClick();
        }
      } else if (e.code === 'Space' && cinematicTelemetry.active && store.cameraViewMode === 'cinematic_exit') {
        e.preventDefault();
        stopCustomerExitCinematic();
        gameAudio.playUIClick();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (cameraViewMode !== 'cinematic_exit') return undefined;
    const id = window.setInterval(() => {
      setShotInfo({
        index: cinematicTelemetry.shotIndex,
        title: cinematicTelemetry.shotTitle,
      });
    }, 150);
    return () => window.clearInterval(id);
  }, [cameraViewMode]);

  if (screen !== 'playing' || cameraViewMode !== 'cinematic_exit' || !cinematicTelemetry.active) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      {/* Top Cinematic Letterbox Bar */}
      <div
        style={{
          height: 54,
          background: 'rgba(5, 8, 15, 0.88)',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 22px',
          pointerEvents: 'auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Film size={16} color="#34d399" />
          <span style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: '0.06em', color: '#34d399' }}>
            {shotInfo.title.toUpperCase()}
          </span>
        </div>

        <button
          className="ios-btn ios-pill"
          onClick={() => {
            gameAudio.playUIClick();
            stopCustomerExitCinematic();
          }}
          style={{
            padding: '7px 14px',
            background: 'rgba(255,255,255,0.14)',
            color: '#fff',
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <SkipForward size={14} />
          <span>Skip Cinematic (Space)</span>
        </button>
      </div>

      {/* Bottom Cinematic Letterbox Bar */}
      <div
        style={{
          height: 46,
          background: 'rgba(5, 8, 15, 0.88)',
          borderTop: '1px solid rgba(255,255,255,0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
        }}
      >
        {[1, 2, 3, 4, 5].map((num) => (
          <div
            key={num}
            style={{
              width: num === shotInfo.index ? 28 : 10,
              height: 6,
              borderRadius: 999,
              background: num === shotInfo.index ? '#34d399' : 'rgba(255,255,255,0.22)',
              transition: 'all 0.25s ease',
            }}
          />
        ))}
      </div>
    </div>
  );
};
