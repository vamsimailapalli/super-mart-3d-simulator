import React, { useEffect, useState } from 'react';
import { Activity, Navigation, X } from 'lucide-react';
import { perfTelemetry } from '../game/DeviceCapabilities';
import { NavDebugEntry, npcNavDebugMap } from '../game/NPCNavigation';
import { useGameStore } from '../store/useGameStore';

/**
 * Developer-only live renderer & memory monitor (toggle with F3 or from Settings).
 */
export const PerformanceMonitor: React.FC<{
  visible?: boolean;
  onToggle?: () => void;
}> = ({ visible: controlledVisible, onToggle }) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledVisible ?? internalOpen;
  const quality = useGameStore((s) => s.settings.quality);
  const qualitySetting = useGameStore((s) => s.settings.qualitySetting || s.settings.quality);
  const journeyStage = useGameStore((s) => s.journeyStage);
  const navigationDiagnostic = useGameStore((s) => s.navigationDiagnostic);
  const navDebugEnabled = useGameStore((s) => s.navDebugEnabled);
  const setNavDebugEnabled = useGameStore((s) => s.setNavDebugEnabled);
  const weather = useGameStore((s) => s.weather);
  const timeOfDay = useGameStore((s) => s.timeOfDay);

  const [snap, setSnap] = useState({ ...perfTelemetry });
  const [navRows, setNavRows] = useState<NavDebugEntry[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'F3' && !e.repeat) {
        e.preventDefault();
        if (onToggle) onToggle();
        else setInternalOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggle]);

  useEffect(() => {
    if (!open && !navDebugEnabled) return undefined;
    const id = window.setInterval(() => {
      setSnap({ ...perfTelemetry });
      if (navDebugEnabled) {
        const list = Array.from(npcNavDebugMap.values())
          .sort((a, b) => (b.carId ? 1 : 0) - (a.carId ? 1 : 0) || a.id.localeCompare(b.id))
          .slice(0, 6);
        setNavRows(list);
      }
    }, 280);
    return () => window.clearInterval(id);
  }, [open, navDebugEnabled]);

  if (!open && !navDebugEnabled) return null;

  const fpsColor = snap.fps >= 52 ? '#34d399' : snap.fps >= 32 ? '#fbbf24' : '#f87171';

  return (
    <div
      className="ios-glass"
      style={{
        position: 'fixed',
        top: 64,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 65,
        width: 'min(390px, 92vw)',
        padding: '12px 14px',
        borderRadius: 14,
        background: 'rgba(6, 12, 24, 0.88)',
        border: '1px solid rgba(56, 189, 248, 0.35)',
        color: '#e2e8f0',
        fontSize: 11.5,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        pointerEvents: 'auto',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#38bdf8' }}>
          <Activity size={14} />
          <span>DEV PERFORMANCE MONITOR (F3)</span>
        </div>
        <button
          onClick={() => (onToggle ? onToggle() : setInternalOpen(false))}
          style={{
            background: 'rgba(255,255,255,0.08)',
            border: 'none',
            borderRadius: 6,
            color: '#cbd5e1',
            width: 22,
            height: 22,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
          aria-label="Close Performance Monitor"
        >
          <X size={13} />
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px 12px' }}>
        <div>
          FPS: <strong style={{ color: fpsColor }}>{snap.fps}</strong> ({snap.frameTimeMs.toFixed(1)} ms)
        </div>
        <div>
          Preset: <strong style={{ color: '#a7f3d0' }}>{qualitySetting === 'AUTO' ? `AUTO → ${quality}` : quality}</strong>
        </div>
        <div>
          Draw Calls: <strong>{snap.drawCalls}</strong>
        </div>
        <div>
          Triangles: <strong>{snap.triangles.toLocaleString()}</strong>
        </div>
        <div>
          Active NPCs: <strong>{snap.activeNpcCount}</strong>
        </div>
        <div>
          Textures / Geo: <strong>{snap.textures}</strong> / <strong>{snap.geometries}</strong>
        </div>
        <div>
          JS Heap: <strong>{snap.heapUsedMb > 0 ? `${snap.heapUsedMb} MB` : 'N/A'}</strong>
        </div>
        <div>
          Aniso / TexMax: <strong>{snap.maxAnisotropy}x</strong> / <strong>{snap.maxTextureSize}</strong>
        </div>
      </div>

      <div
        style={{
          marginTop: 7,
          paddingTop: 6,
          borderTop: '1px solid rgba(148,163,184,0.2)',
          color: '#94a3b8',
          fontSize: 10.5,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
        title={snap.gpuRenderer}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          Stage: <strong style={{ color: '#38bdf8' }}>{journeyStage}</strong> • {timeOfDay} / {weather}
        </span>
        <button
          onClick={() => setNavDebugEnabled(!navDebugEnabled)}
          style={{
            background: navDebugEnabled ? '#10b981' : 'rgba(56, 189, 248, 0.16)',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            borderRadius: 6,
            color: '#fff',
            fontSize: 10,
            padding: '2px 7px',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <Navigation size={11} />
          {navDebugEnabled ? 'F4 Nav ON' : 'F4 Nav'}
        </button>
      </div>
      {navigationDiagnostic && (
        <div style={{ marginTop: 4, color: '#fbbf24', fontSize: 10.5 }}>
          Nav Diagnostic: {navigationDiagnostic}
        </div>
      )}
      {navDebugEnabled && (
        <div
          style={{
            marginTop: 8,
            paddingTop: 6,
            borderTop: '1px solid rgba(56,189,248,0.25)',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            maxHeight: 170,
            overflowY: 'auto',
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: '#34d399' }}>
            NAV DEBUGGER (NPC / PLAYER → CAR DOOR)
          </div>
          {navRows.map((row) => (
            <div
              key={row.id}
              style={{
                padding: '4px 6px',
                borderRadius: 6,
                background: row.isStuck ? 'rgba(239,68,68,0.18)' : 'rgba(255,255,255,0.05)',
                fontSize: 9.8,
                lineHeight: 1.35,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ color: '#e2e8f0' }}>{row.id}</strong>
                <span style={{ color: row.carId ? '#34d399' : '#38bdf8' }}>{row.navState}</span>
              </div>
              <div style={{ color: '#cbd5e1' }}>
                Pos: ({row.currentPos[0].toFixed(1)}, {row.currentPos[1].toFixed(1)})
                {row.currentWaypoint
                  ? ` → WP (${row.currentWaypoint[0].toFixed(1)}, ${row.currentWaypoint[1].toFixed(1)})`
                  : ''}
                {` • Rem: ${row.remainingDist.toFixed(1)}m`}
              </div>
              {row.carId && row.carPos && row.driverDoorTarget && (
                <div style={{ color: '#fde68a' }}>
                  Car {row.carId} ({row.carPos[0].toFixed(1)}, {row.carPos[2].toFixed(1)}) → Door (
                  {row.driverDoorTarget[0].toFixed(1)}, {row.driverDoorTarget[1].toFixed(1)}) • Recalcs:{' '}
                  {row.recalcCount}
                </div>
              )}
              {row.failureReason && (
                <div style={{ color: '#fca5a5' }}>Reason: {row.failureReason}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
