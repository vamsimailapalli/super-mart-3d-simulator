import React, { useMemo } from 'react';
import { useGameStore } from '../store/useGameStore';
import { CHECKOUT_LANES, DEPARTMENT_ZONES, STATIC_OBSTACLES } from './storeLayout';
import { evaluateMissionProgress, MISSION_CATALOG } from './MissionManager';

const MAP_W = 168;
const MAP_H = 192;

function toMapX(wx: number) {
  return ((wx + 20) / 40) * MAP_W;
}
function toMapY(wz: number) {
  return ((wz + 24) / 50) * MAP_H;
}

export const MiniMap: React.FC = () => {
  const playerPosition = useGameStore((s) => s.playerPosition);
  const playerRotationY = useGameStore((s) => s.playerRotationY);
  const trolleys = useGameStore((s) => s.trolleys);
  const grabbedTrolleyId = useGameStore((s) => s.grabbedTrolleyId);
  const mode = useGameStore((s) => s.mode);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const mission = useGameStore((s) => s.mission);
  const cart = useGameStore((s) => s.cart);
  const shelves = useGameStore((s) => s.shelves);
  const guidedShelfId = useGameStore((s) => s.guidedShelfId);
  const remotePlayers = useGameStore((s) => s.remotePlayers);
  const checkoutCompleted = useGameStore((s) => s.checkoutCompleted);

  const showCheckoutRoute = useMemo(() => {
    if (checkoutCompleted) return false;
    if (mode === 'mission') {
      const mDef = MISSION_CATALOG[activeMissionId];
      return evaluateMissionProgress(mission, cart, mDef?.maxBudget).allCompleted;
    }
    return Object.values(cart).some((e) => e.quantity > 0);
  }, [mode, activeMissionId, mission, cart, checkoutCompleted]);

  const guidedShelf = useMemo(
    () => (guidedShelfId ? shelves.find((s) => s.instanceId === guidedShelfId) : undefined),
    [guidedShelfId, shelves]
  );

  const px = toMapX(playerPosition[0]);
  const py = toMapY(playerPosition[2]);
  const deg = (-playerRotationY * 180) / Math.PI;
  const lane1 = CHECKOUT_LANES[0].playerStandPos;
  const cx = toMapX(lane1[0]);
  const cy = toMapY(lane1[2]);

  return (
    <div
      className="ios-glass ios-card"
      style={{
        padding: '10px',
        width: MAP_W + 20,
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '10px',
          fontWeight: 700,
          letterSpacing: '0.08em',
          color: 'rgba(226, 232, 240, 0.8)',
          textTransform: 'uppercase',
        }}
      >
        <span>Store Map</span>
        <span style={{ color: '#34d399' }}>
          {checkoutCompleted ? 'Go to Exit' : showCheckoutRoute ? 'To Billing' : 'Live'}
        </span>
      </div>

      <svg
        width={MAP_W}
        height={MAP_H}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        style={{
          background: 'rgba(9, 14, 24, 0.85)',
          borderRadius: '14px',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {/* Store Interior Floor Boundary */}
        <rect
          x={toMapX(-19.5)}
          y={toMapY(-23.5)}
          width={toMapX(19.5) - toMapX(-19.5)}
          height={toMapY(20.0) - toMapY(-23.5)}
          fill="rgba(30, 41, 59, 0.55)"
          stroke="rgba(148, 163, 184, 0.35)"
          strokeWidth={1}
        />

        {/* Entrance / Exit Door Highlight */}
        <rect
          x={toMapX(-2.3)}
          y={toMapY(19.6)}
          width={toMapX(2.3) - toMapX(-2.3)}
          height={4}
          fill="#38bdf8"
        />
        <text x={toMapX(0)} y={toMapY(23.5)} textAnchor="middle" fill="#94a3b8" fontSize="8" fontWeight="700">
          ENTRANCE / EXIT
        </text>

        {/* Department Colored Zone Dots */}
        {DEPARTMENT_ZONES.map((z) => (
          <circle
            key={z.id}
            cx={toMapX(z.center[0])}
            cy={toMapY(z.center[1])}
            r={3.5}
            fill={z.color}
            opacity={0.7}
          />
        ))}

        {/* Shelves & Counters */}
        {STATIC_OBSTACLES.map((obs) => {
          const x = toMapX(obs.center[0] - obs.halfExtents[0]);
          const y = toMapY(obs.center[2] - obs.halfExtents[2]);
          const w = Math.max(2, toMapX(obs.center[0] + obs.halfExtents[0]) - x);
          const h = Math.max(2, toMapY(obs.center[2] + obs.halfExtents[2]) - y);
          const isCheckout = obs.id.startsWith('checkout');
          return (
            <rect
              key={obs.id}
              x={x}
              y={y}
              width={w}
              height={h}
              rx={1}
              fill={isCheckout ? '#10b981' : 'rgba(148, 163, 184, 0.42)'}
            />
          );
        })}

        {/* Trolleys */}
        {Object.values(trolleys).map((t) => {
          const isMine = t.id === grabbedTrolleyId;
          return (
            <circle
              key={t.id}
              cx={toMapX(t.position[0])}
              cy={toMapY(t.position[2])}
              r={isMine ? 3.5 : 2.3}
              fill={isMine ? '#fbbf24' : '#cbd5e1'}
              stroke="#0f172a"
              strokeWidth={0.8}
            />
          );
        })}

        {/* Checkout Route Guidance Line */}
        {showCheckoutRoute && (
          <>
            <line
              x1={px}
              y1={py}
              x2={cx}
              y2={cy}
              stroke="#10b981"
              strokeWidth={2}
              strokeDasharray="4 3"
            />
            <circle cx={cx} cy={cy} r={6} fill="rgba(16, 185, 129, 0.35)" stroke="#10b981" strokeWidth={1.5} />
          </>
        )}

        {/* Guided Product Route (AI Assistant) */}
        {guidedShelf && (
          <>
            <line
              x1={px}
              y1={py}
              x2={toMapX(guidedShelf.position[0])}
              y2={toMapY(guidedShelf.position[2])}
              stroke="#38bdf8"
              strokeWidth={1.8}
              strokeDasharray="3 3"
            />
            <circle
              cx={toMapX(guidedShelf.position[0])}
              cy={toMapY(guidedShelf.position[2])}
              r={5}
              fill="rgba(56, 189, 248, 0.35)"
              stroke="#38bdf8"
              strokeWidth={1.5}
            />
          </>
        )}

        {/* Remote Multiplayer Players */}
        {Object.values(remotePlayers).map((rp) => (
          <circle
            key={rp.id}
            cx={toMapX(rp.position[0])}
            cy={toMapY(rp.position[2])}
            r={3.5}
            fill={rp.color}
            stroke="#ffffff"
            strokeWidth={1}
          />
        ))}

        {/* Player Marker + Facing Cone */}
        <g transform={`translate(${px}, ${py}) rotate(${deg})`}>
          <polygon points="0,-12 -6,0 6,0" fill="rgba(56, 189, 248, 0.35)" />
          <circle cx={0} cy={0} r={4.2} fill="#38bdf8" stroke="#ffffff" strokeWidth={1.5} />
        </g>
      </svg>
    </div>
  );
};
