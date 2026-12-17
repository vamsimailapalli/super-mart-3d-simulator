import React, { useState } from 'react';
import { AlertTriangle, Camera, ShieldCheck, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { CameraViewMode } from '../state/gameTypes';

const CCTV_FEEDS: Array<{ id: string; label: string; zone: string; camMode: CameraViewMode }> = [
  { id: 'cam-1', label: 'CAM-01 • Entrance & EAS Gate', zone: 'Main Doors & Trolley Bay', camMode: 'entrance' },
  { id: 'cam-2', label: 'CAM-02 • Billing & Self-Checkout', zone: 'Checkout Lanes 1-3', camMode: 'checkout' },
  { id: 'cam-3', label: 'CAM-03 • Hypermarket Overview', zone: 'All Central Aisles', camMode: 'wide' },
  { id: 'cam-4', label: 'CAM-04 • Player Aisle View', zone: 'Live Shopper Tracker', camMode: 'aisle' },
];

export const CCTVPanel: React.FC = () => {
  const open = useGameStore((s) => s.cctvModalOpen);
  const setOpen = useGameStore((s) => s.setCCTVModalOpen);
  const securityAlertActive = useGameStore((s) => s.securityAlertActive);
  const incidents = useGameStore((s) => s.securityIncidents);
  const clearSecurityAlert = useGameStore((s) => s.clearSecurityAlert);
  const setCameraViewMode = useGameStore((s) => s.setCameraViewMode);
  const [activeCam, setActiveCam] = useState(CCTV_FEEDS[0].id);

  if (!open) return null;

  const selected = CCTV_FEEDS.find((c) => c.id === activeCam) ?? CCTV_FEEDS[0];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 52,
        background: 'rgba(5, 8, 15, 0.58)',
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
          width: 'min(560px, 95vw)',
          maxHeight: '88vh',
          overflowY: 'auto',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <ShieldCheck size={20} color={securityAlertActive ? '#ef4444' : '#34d399'} />
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>Security & CCTV Monitoring Room</h2>
          </div>
          <button
            className="ios-btn ios-pill"
            onClick={() => setOpen(false)}
            style={{ width: 32, height: 32, background: 'rgba(255,255,255,0.1)', color: '#fff' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Camera Feed Selector */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {CCTV_FEEDS.map((cam) => {
            const active = cam.id === activeCam;
            return (
              <button
                key={cam.id}
                className="ios-btn"
                onClick={() => {
                  setActiveCam(cam.id);
                  setCameraViewMode(cam.camMode);
                }}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  textAlign: 'left',
                  background: active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255,255,255,0.06)',
                  border: active ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                  color: '#fff',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700 }}>
                  <Camera size={13} color="#38bdf8" />
                  {cam.label}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{cam.zone}</div>
              </button>
            );
          })}
        </div>

        <div
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: securityAlertActive ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.14)',
            border: `1px solid ${securityAlertActive ? 'rgba(239,68,68,0.5)' : 'rgba(16,185,129,0.4)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 12.5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} color={securityAlertActive ? '#fca5a5' : '#34d399'} />
            <span>
              <strong>{selected.label}:</strong>{' '}
              {securityAlertActive
                ? 'ALERT! Unpaid merchandise near Exit Gate — Guard responding!'
                : 'Live 3D camera synced. All sectors normal.'}
            </span>
          </div>
          {securityAlertActive && (
            <button
              className="ios-btn ios-pill"
              onClick={clearSecurityAlert}
              style={{ padding: '5px 10px', background: '#ef4444', color: '#fff', fontSize: 11 }}
            >
              Acknowledge
            </button>
          )}
        </div>

        {/* Incident Log */}
        <div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
            SECURITY EVENT LOG
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 190, overflowY: 'auto' }}>
            {incidents.map((inc) => (
              <div
                key={inc.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: inc.severity === 'alert' ? 'rgba(239,68,68,0.14)' : 'rgba(255,255,255,0.05)',
                  fontSize: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                  <span style={{ color: inc.severity === 'alert' ? '#fca5a5' : '#93c5fd' }}>
                    {inc.cameraName}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{inc.timestamp}</span>
                </div>
                <div style={{ marginTop: 2 }}>{inc.message}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
