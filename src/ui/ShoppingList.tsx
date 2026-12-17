import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Circle, Clock, ListChecks, Wallet } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { evaluateMissionProgress, MISSION_CATALOG } from '../game/MissionManager';

export const ShoppingList: React.FC = () => {
  const mode = useGameStore((s) => s.mode);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const mission = useGameStore((s) => s.mission);
  const cart = useGameStore((s) => s.cart);
  const missionRemainingSec = useGameStore((s) => s.missionRemainingSec);
  const checkoutCompleted = useGameStore((s) => s.checkoutCompleted);
  const [collapsed, setCollapsed] = useState(false);

  const mDef = MISSION_CATALOG[activeMissionId];
  const progress = useMemo(
    () => evaluateMissionProgress(mission, cart, mDef?.maxBudget),
    [mission, cart, mDef?.maxBudget]
  );

  if (mode !== 'mission') return null;

  const pct = progress.totalCount > 0 ? (progress.completedCount / progress.totalCount) * 100 : 0;

  return (
    <div
      className="ios-glass ios-card"
      style={{
        width: 256,
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        pointerEvents: 'auto',
      }}
    >
      <button
        onClick={() => setCollapsed((c) => !c)}
        style={{
          background: 'transparent',
          border: 'none',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <ListChecks size={15} color="#34d399" />
          <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.03em' }}>
            {mDef?.title || 'SHOPPING LIST'}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#34d399' }}>
            {progress.completedCount}/{progress.totalCount}
          </span>
          {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </div>
      </button>

      {/* Timer or Budget Badges */}
      {(missionRemainingSec !== null || mDef?.maxBudget) && (
        <div style={{ display: 'flex', gap: 6, fontSize: 11 }}>
          {missionRemainingSec !== null && (
            <div
              style={{
                flex: 1,
                padding: '4px 8px',
                borderRadius: 8,
                background: missionRemainingSec <= 25 ? 'rgba(239,68,68,0.22)' : 'rgba(56,189,248,0.16)',
                color: missionRemainingSec <= 25 ? '#fca5a5' : '#bae6fd',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontWeight: 700,
              }}
            >
              <Clock size={12} />
              {missionRemainingSec}s left
            </div>
          )}
          {mDef?.maxBudget && (
            <div
              style={{
                flex: 1,
                padding: '4px 8px',
                borderRadius: 8,
                background: progress.withinBudget ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.22)',
                color: progress.withinBudget ? '#a7f3d0' : '#fca5a5',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontWeight: 700,
              }}
            >
              <Wallet size={12} />
              ₹{progress.currentSpend} / ₹{mDef.maxBudget}
            </div>
          )}
        </div>
      )}

      {/* Progress bar */}
      <div style={{ height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: progress.allCompleted ? '#10b981' : 'linear-gradient(90deg, #38bdf8, #10b981)',
            transition: 'width 0.3s ease',
          }}
        />
      </div>

      {!collapsed && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
          {progress.statuses.map((st) => (
            <div
              key={st.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 11.5,
                color: st.completed ? 'rgba(167, 243, 208, 0.9)' : 'rgba(241, 245, 249, 0.88)',
                textDecoration: st.completed ? 'line-through' : 'none',
                opacity: st.completed ? 0.78 : 1,
              }}
            >
              {st.completed ? (
                <CheckCircle2 size={14} color="#10b981" style={{ flexShrink: 0 }} />
              ) : (
                <Circle size={14} color="rgba(148, 163, 184, 0.75)" style={{ flexShrink: 0 }} />
              )}
              <span style={{ lineHeight: 1.25 }}>
                {st.label}
                {st.requiredCount > 1 ? ` (${st.currentCount}/${st.requiredCount})` : ''}
              </span>
            </div>
          ))}

          {progress.allCompleted && !checkoutCompleted && (
            <div
              style={{
                marginTop: 4,
                padding: '7px 9px',
                borderRadius: 10,
                background: 'rgba(16, 185, 129, 0.2)',
                border: '1px solid rgba(52, 211, 153, 0.45)',
                fontSize: 11,
                fontWeight: 600,
                color: '#a7f3d0',
              }}
            >
              Mission Ready! Go to Cashier Lane 1 or Self-Checkout.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
