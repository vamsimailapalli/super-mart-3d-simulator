import React, { useEffect, useState } from 'react';
import { Line } from '@react-three/drei';
import { useGameStore } from '../store/useGameStore';
import { NavDebugEntry, npcNavDebugMap } from './NPCNavigation';

/**
 * Developer-only 3D navigation visualizer (toggle via F4 or inside F3 Dev Monitor).
 * Draws live NPC/Player paths, current waypoints, car centers, and dynamic driver-door targets.
 */
export const NavigationDebugger: React.FC = () => {
  const navDebugEnabled = useGameStore((s) => s.navDebugEnabled);
  const setNavDebugEnabled = useGameStore((s) => s.setNavDebugEnabled);
  const [entries, setEntries] = useState<NavDebugEntry[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'F4' && !e.repeat) {
        e.preventDefault();
        const curr = useGameStore.getState().navDebugEnabled;
        setNavDebugEnabled(!curr);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setNavDebugEnabled]);

  useEffect(() => {
    if (!navDebugEnabled) {
      setEntries([]);
      return undefined;
    }
    const id = window.setInterval(() => {
      const arr: NavDebugEntry[] = [];
      for (const entry of npcNavDebugMap.values()) {
        // Highlight exiting-to-car agents first, then up to 4 active shoppers
        if (
          entry.carId ||
          entry.id === '__PLAYER__' ||
          entry.isStuck ||
          entry.navState === 'QUEUEING_CHECKOUT' ||
          arr.length < 6
        ) {
          arr.push({
            ...entry,
            path: entry.path.map((p) => [p[0], p[1]]),
          });
        }
      }
      setEntries(arr);
    }, 180);
    return () => window.clearInterval(id);
  }, [navDebugEnabled]);

  if (!navDebugEnabled) return null;

  return (
    <group name="NavigationDebugger3D">
      {entries.map((entry) => {
        const linePts: Array<[number, number, number]> = [
          [entry.currentPos[0], 0.22, entry.currentPos[1]],
          ...entry.path.map((pt) => [pt[0], 0.22, pt[1]] as [number, number, number]),
        ];
        const lineColor = entry.isStuck
          ? '#ef4444'
          : entry.carId
            ? '#34d399'
            : '#38bdf8';

        return (
          <group key={`navdbg-${entry.id}`}>
            {/* Current NPC / Player Position Pillar */}
            <mesh position={[entry.currentPos[0], 0.16, entry.currentPos[1]]}>
              <cylinderGeometry args={[0.24, 0.24, 0.18, 12]} />
              <meshBasicMaterial color={entry.isStuck ? '#ef4444' : '#38bdf8'} wireframe />
            </mesh>

            {/* Visible Path Polyline */}
            {linePts.length >= 2 && (
              <Line points={linePts} color={lineColor} lineWidth={2.5} />
            )}

            {/* Next Waypoint Marker */}
            {entry.currentWaypoint && (
              <mesh position={[entry.currentWaypoint[0], 0.28, entry.currentWaypoint[1]]}>
                <boxGeometry args={[0.2, 0.2, 0.2]} />
                <meshBasicMaterial color="#06b6d4" />
              </mesh>
            )}

            {/* Driver Door Target Marker (Green Ring + Stem) */}
            {entry.driverDoorTarget && (
              <group position={[entry.driverDoorTarget[0], 0.06, entry.driverDoorTarget[1]]}>
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.28, 0.42, 20]} />
                  <meshBasicMaterial color="#22c55e" />
                </mesh>
                <mesh position={[0, 0.6, 0]}>
                  <cylinderGeometry args={[0.04, 0.04, 1.2, 8]} />
                  <meshBasicMaterial color="#22c55e" />
                </mesh>
              </group>
            )}

            {/* Assigned Car Position Beacon */}
            {entry.carPos && (
              <mesh
                position={[entry.carPos[0], 0.08, entry.carPos[2]]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={[1.15, 1.32, 24]} />
                <meshBasicMaterial color="#f59e0b" />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
};
