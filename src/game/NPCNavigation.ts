import { EXTERIOR_OBSTACLES, STATIC_OBSTACLES, STORE_BOUNDS } from './storeLayout';
import {
  getAllCarOBBs,
  getDriverDoorCandidates,
  getDriverStandPoint,
  isPointBlockedByAnyCar,
  ParkingBayState,
} from './ParkingSystem';

export interface ShelfStop {
  id: string;
  standPos: [number, number]; // [x, z] safe walkway position
  faceYaw: number; // angle facing shelf
  corridorX: number; // nearest open north-south aisle corridor X
}

export interface NavDebugEntry {
  id: string;
  label: string;
  navState: string;
  currentPos: [number, number];
  carId: string | null;
  carPos: [number, number, number] | null;
  driverDoorTarget: [number, number] | null;
  path: Array<[number, number]>;
  currentWaypoint: [number, number] | null;
  remainingDist: number;
  recalcCount: number;
  isStuck: boolean;
  failureReason: string | null;
  updatedAt: number;
}

/** High-frequency developer telemetry map read by 3D NavigationDebugger & F3/F4 HUD */
export const npcNavDebugMap = new Map<string, NavDebugEntry>();

/**
 * Validated collision-free shelf browsing spots across all 9 departments.
 * Every point lies in an open aisle walkway away from STATIC_OBSTACLES.
 */
export const SHELF_BROWSE_STOPS: ShelfStop[] = [
  // Produce Left Promenade (corridor X = -16.4 or -12.2)
  { id: 'stop-apples', standPos: [-16.3, 6.4], faceYaw: -Math.PI / 2, corridorX: -16.3 },
  { id: 'stop-tomatoes', standPos: [-12.2, 7.6], faceYaw: Math.PI / 2, corridorX: -12.2 },
  { id: 'stop-onions', standPos: [-8.6, 7.6], faceYaw: Math.PI / 2, corridorX: -8.6 },

  // Dairy West Wall (corridor X = -16.8)
  { id: 'stop-milk', standPos: [-17.1, -1.5], faceYaw: Math.PI / 2, corridorX: -17.0 },
  { id: 'stop-cheese', standPos: [-17.1, -6.5], faceYaw: Math.PI / 2, corridorX: -17.0 },
  { id: 'stop-eggs', standPos: [-17.1, -13.0], faceYaw: Math.PI / 2, corridorX: -17.0 },

  // Frozen Food North-West (Z = -17.4)
  { id: 'stop-frozen-1', standPos: [-13.2, -17.4], faceYaw: 0, corridorX: -12.2 },
  { id: 'stop-frozen-2', standPos: [-10.0, -17.4], faceYaw: 0, corridorX: -9.5 },

  // Aisle 1 West (Rice & Grains, corridor X = -9.2)
  { id: 'stop-rice', standPos: [-8.8, -2.5], faceYaw: -Math.PI / 2, corridorX: -9.0 },
  { id: 'stop-dal', standPos: [-8.8, -7.5], faceYaw: -Math.PI / 2, corridorX: -9.0 },
  { id: 'stop-salt', standPos: [-8.8, -11.5], faceYaw: -Math.PI / 2, corridorX: -9.0 },

  // Aisle 1 East / Aisle 2 West (Cooking Essentials, corridor X = -3.4)
  { id: 'stop-oil', standPos: [-4.5, -2.5], faceYaw: Math.PI / 2, corridorX: -3.4 },
  { id: 'stop-spices', standPos: [-4.5, -8.5], faceYaw: Math.PI / 2, corridorX: -3.4 },
  { id: 'stop-ketchup', standPos: [-2.2, -4.5], faceYaw: -Math.PI / 2, corridorX: -3.4 },

  // Aisle 2 East / Aisle 3 West (Snacks, corridor X = +3.0)
  { id: 'stop-biscuits', standPos: [1.8, -2.5], faceYaw: Math.PI / 2, corridorX: 3.0 },
  { id: 'stop-chips', standPos: [1.8, -6.5], faceYaw: Math.PI / 2, corridorX: 3.0 },
  { id: 'stop-noodles', standPos: [1.8, -10.5], faceYaw: Math.PI / 2, corridorX: 3.0 },
  { id: 'stop-bhujia', standPos: [4.2, -5.0], faceYaw: -Math.PI / 2, corridorX: 3.0 },

  // Aisle 3 East / Aisle 4 West (Beverages & Household, corridor X = +9.4)
  { id: 'stop-water', standPos: [8.2, -3.0], faceYaw: Math.PI / 2, corridorX: 9.4 },
  { id: 'stop-juice', standPos: [8.2, -7.0], faceYaw: Math.PI / 2, corridorX: 9.4 },
  { id: 'stop-detergent', standPos: [10.6, -4.0], faceYaw: -Math.PI / 2, corridorX: 9.4 },

  // East Chiller & Bakery (corridor X = +16.2)
  { id: 'stop-cola', standPos: [16.8, -4.5], faceYaw: -Math.PI / 2, corridorX: 16.4 },
  { id: 'stop-shampoo', standPos: [15.0, -5.5], faceYaw: Math.PI / 2, corridorX: 16.0 },
  { id: 'stop-bread', standPos: [12.4, 7.2], faceYaw: -Math.PI / 2, corridorX: 12.4 },
  { id: 'stop-cake', standPos: [17.0, 7.2], faceYaw: Math.PI / 2, corridorX: 17.0 },
];

// ==================== CHECKOUT QUEUE MANAGER ====================

const checkoutQueues: Record<number, string[]> = { 0: [], 1: [], 2: [] };

export function claimCheckoutSlot(npcId: string, laneIndex: number): number {
  const q = (checkoutQueues[laneIndex] ||= []);
  const idx = q.indexOf(npcId);
  if (idx !== -1) return idx;
  q.push(npcId);
  return q.length - 1;
}

export function getCheckoutQueuePosition(npcId: string, laneIndex: number): number {
  const q = checkoutQueues[laneIndex] || [];
  const idx = q.indexOf(npcId);
  return idx === -1 ? 0 : idx;
}

export function releaseCheckoutSlot(npcId: string): void {
  for (const key of Object.keys(checkoutQueues)) {
    const q = checkoutQueues[Number(key)];
    const idx = q.indexOf(npcId);
    if (idx !== -1) q.splice(idx, 1);
  }
}

// ==================== 2D WALKABILITY GRID & A* PATHFINDING ====================

const GRID_MIN_X = -24.0;
const GRID_MAX_X = 24.0;
const GRID_MIN_Z = -24.0;
const GRID_MAX_Z = 54.0;
const CELL_SIZE = 0.5;
const GRID_COLS = Math.round((GRID_MAX_X - GRID_MIN_X) / CELL_SIZE); // 96
const GRID_ROWS = Math.round((GRID_MAX_Z - GRID_MIN_Z) / CELL_SIZE); // 156
const GRID_TOTAL = GRID_COLS * GRID_ROWS; // 14,976 cells

let staticBlockedMask: Uint8Array | null = null;

function worldToGridCol(x: number): number {
  return Math.max(0, Math.min(GRID_COLS - 1, Math.floor((x - GRID_MIN_X) / CELL_SIZE)));
}

function worldToGridRow(z: number): number {
  return Math.max(0, Math.min(GRID_ROWS - 1, Math.floor((z - GRID_MIN_Z) / CELL_SIZE)));
}

function gridColToWorld(c: number): number {
  return GRID_MIN_X + (c + 0.5) * CELL_SIZE;
}

function gridRowToWorld(r: number): number {
  return GRID_MIN_Z + (r + 0.5) * CELL_SIZE;
}

function ensureStaticGrid(): Uint8Array {
  if (staticBlockedMask) return staticBlockedMask;
  const mask = new Uint8Array(GRID_TOTAL);

  for (let r = 0; r < GRID_ROWS; r++) {
    const wz = gridRowToWorld(r);
    for (let c = 0; c < GRID_COLS; c++) {
      const wx = gridColToWorld(c);
      const idx = r * GRID_COLS + c;
      let blocked = false;

      // Perimeter bounds
      if (wz < STORE_BOUNDS.minZ + 0.35 || wz > 53.0) {
        blocked = true;
      } else if (wz < STORE_BOUNDS.doorZ + 0.25 && (wx < STORE_BOUNDS.minX + 0.35 || wx > STORE_BOUNDS.maxX - 0.35)) {
        blocked = true;
      } else if (Math.abs(wz - STORE_BOUNDS.doorZ) < 0.9 && Math.abs(wx) > 1.25) {
        // Storefront glass wall + generous doorway portal clearance around automatic sliding doors
        blocked = true;
      }

      if (!blocked && wz < STORE_BOUNDS.doorZ + 1.2) {
        for (const obs of STATIC_OBSTACLES) {
          const margin = 0.36;
          if (
            Math.abs(wx - obs.center[0]) <= obs.halfExtents[0] + margin &&
            Math.abs(wz - obs.center[2]) <= obs.halfExtents[2] + margin
          ) {
            blocked = true;
            break;
          }
        }
      }

      if (!blocked && wz > STORE_BOUNDS.doorZ - 0.4) {
        for (const obs of EXTERIOR_OBSTACLES) {
          const margin = 0.42;
          if (
            Math.abs(wx - obs.center[0]) <= obs.halfExtents[0] + margin &&
            Math.abs(wz - obs.center[2]) <= obs.halfExtents[2] + margin
          ) {
            blocked = true;
            break;
          }
        }
      }

      mask[idx] = blocked ? 1 : 0;
    }
  }

  staticBlockedMask = mask;
  return mask;
}

function buildCombinedBlockedMask(includeCars: boolean, carMargin = 0.32): Uint8Array {
  const staticMask = ensureStaticGrid();
  if (!includeCars) return staticMask;

  const combined = new Uint8Array(staticMask);
  const carOBBs = getAllCarOBBs();
  for (const car of carOBBs) {
    const boundR = Math.hypot(car.halfW + carMargin, car.halfL + carMargin);
    const minC = worldToGridCol(car.centerX - boundR);
    const maxC = worldToGridCol(car.centerX + boundR);
    const minR = worldToGridRow(car.centerZ - boundR);
    const maxR = worldToGridRow(car.centerZ + boundR);
    const cosY = Math.cos(car.yaw);
    const sinY = Math.sin(car.yaw);

    for (let r = minR; r <= maxR; r++) {
      const wz = gridRowToWorld(r);
      for (let c = minC; c <= maxC; c++) {
        const idx = r * GRID_COLS + c;
        if (combined[idx]) continue;
        const wx = gridColToWorld(c);
        const dx = wx - car.centerX;
        const dz = wz - car.centerZ;
        const lx = dx * cosY - dz * sinY;
        const lz = dx * sinY + dz * cosY;
        if (Math.abs(lx) <= car.halfW + carMargin && Math.abs(lz) <= car.halfL + carMargin) {
          combined[idx] = 1;
        }
      }
    }
  }
  return combined;
}

function snapToNearestWalkable(
  col: number,
  row: number,
  mask: Uint8Array,
  maxRadiusCells = 6
): [number, number] | null {
  if (!mask[row * GRID_COLS + col]) return [col, row];
  for (let rad = 1; rad <= maxRadiusCells; rad++) {
    let bestC = -1;
    let bestR = -1;
    let bestD = Infinity;
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;
        if (!mask[nr * GRID_COLS + nc]) {
          const d = dc * dc + dr * dr;
          if (d < bestD) {
            bestD = d;
            bestC = nc;
            bestR = nr;
          }
        }
      }
    }
    if (bestC !== -1) return [bestC, bestR];
  }
  return null;
}

function hasGridLineOfSight(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  mask: Uint8Array
): boolean {
  const dist = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(2, Math.ceil(dist / 0.22));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const c = worldToGridCol(x);
    const r = worldToGridRow(z);
    if (mask[r * GRID_COLS + c]) return false;
  }
  return true;
}

export interface AStarResult {
  path: Array<[number, number]>;
  ok: boolean;
  failureReason: string | null;
}

const DIRS: Array<[number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.4142],
  [-1, 1, 1.4142],
  [1, -1, 1.4142],
  [-1, -1, 1.4142],
];

// Reusable typed buffers to avoid allocating thousands of objects per A* query
const gScoreBuf = new Float32Array(GRID_TOTAL);
const fScoreBuf = new Float32Array(GRID_TOTAL);
const parentBuf = new Int32Array(GRID_TOTAL);
const closedBuf = new Uint8Array(GRID_TOTAL);
const inOpenBuf = new Uint8Array(GRID_TOTAL);
const heapArr: number[] = [];

function heapPush(idx: number) {
  heapArr.push(idx);
  let i = heapArr.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (fScoreBuf[heapArr[p]] <= fScoreBuf[heapArr[i]]) break;
    const tmp = heapArr[p];
    heapArr[p] = heapArr[i];
    heapArr[i] = tmp;
    i = p;
  }
}

function heapPop(): number {
  const top = heapArr[0];
  const last = heapArr.pop()!;
  if (heapArr.length > 0) {
    heapArr[0] = last;
    let i = 0;
    const len = heapArr.length;
    while (true) {
      let best = i;
      const l = i * 2 + 1;
      const r = i * 2 + 2;
      if (l < len && fScoreBuf[heapArr[l]] < fScoreBuf[heapArr[best]]) best = l;
      if (r < len && fScoreBuf[heapArr[r]] < fScoreBuf[heapArr[best]]) best = r;
      if (best === i) break;
      const tmp = heapArr[i];
      heapArr[i] = heapArr[best];
      heapArr[best] = tmp;
      i = best;
    }
  }
  return top;
}

/**
 * Full-coverage A* pathfinder spanning the interior aisles, automatic doors,
 * exterior entrance plaza, parking walkways, and vehicle stalls.
 */
export function findAStarPath(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  options?: { includeCars?: boolean; carMargin?: number }
): AStarResult {
  const includeCars = options?.includeCars ?? (fromZ > 20 || toZ > 20);
  const mask = buildCombinedBlockedMask(includeCars, options?.carMargin ?? 0.32);

  const rawSC = worldToGridCol(fromX);
  const rawSR = worldToGridRow(fromZ);
  const rawGC = worldToGridCol(toX);
  const rawGR = worldToGridRow(toZ);

  const startSnapped = snapToNearestWalkable(rawSC, rawSR, mask, 6);
  const goalSnapped = snapToNearestWalkable(rawGC, rawGR, mask, 6);

  if (!startSnapped) {
    return {
      path: [[toX, toZ]],
      ok: false,
      failureReason: `Start pos (${fromX.toFixed(1)}, ${fromZ.toFixed(1)}) trapped inside obstacle`,
    };
  }
  if (!goalSnapped) {
    return {
      path: [[toX, toZ]],
      ok: false,
      failureReason: `Target pos (${toX.toFixed(1)}, ${toZ.toFixed(1)}) obstructed`,
    };
  }

  const [sc, sr] = startSnapped;
  const [gc, gr] = goalSnapped;
  const startIdx = sr * GRID_COLS + sc;
  const goalIdx = gr * GRID_COLS + gc;

  if (startIdx === goalIdx) {
    return { path: [[toX, toZ]], ok: true, failureReason: null };
  }

  gScoreBuf.fill(Infinity);
  fScoreBuf.fill(Infinity);
  parentBuf.fill(-1);
  closedBuf.fill(0);
  inOpenBuf.fill(0);
  heapArr.length = 0;

  gScoreBuf[startIdx] = 0;
  fScoreBuf[startIdx] = Math.hypot(gc - sc, gr - sr);
  heapPush(startIdx);
  inOpenBuf[startIdx] = 1;

  let found = false;
  let iterations = 0;
  const MAX_ITERS = 16000;

  while (heapArr.length > 0 && iterations < MAX_ITERS) {
    iterations++;
    const curr = heapPop();
    inOpenBuf[curr] = 0;
    if (curr === goalIdx) {
      found = true;
      break;
    }
    closedBuf[curr] = 1;

    const cc = curr % GRID_COLS;
    const cr = (curr / GRID_COLS) | 0;

    for (const [dc, dr, stepCost] of DIRS) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;
      const nIdx = nr * GRID_COLS + nc;
      if (closedBuf[nIdx] || mask[nIdx]) continue;
      // Prevent corner-cutting diagonally through blocked orthogonal cells
      if (dc !== 0 && dr !== 0) {
        if (mask[cr * GRID_COLS + nc] || mask[nr * GRID_COLS + cc]) continue;
      }

      const tentG = gScoreBuf[curr] + stepCost;
      if (tentG < gScoreBuf[nIdx]) {
        parentBuf[nIdx] = curr;
        gScoreBuf[nIdx] = tentG;
        fScoreBuf[nIdx] = tentG + Math.hypot(gc - nc, gr - nr);
        if (!inOpenBuf[nIdx]) {
          heapPush(nIdx);
          inOpenBuf[nIdx] = 1;
        }
      }
    }
  }

  if (!found) {
    return {
      path: [[toX, toZ]],
      ok: false,
      failureReason: `No clear A* route from (${fromX.toFixed(1)},${fromZ.toFixed(1)}) to (${toX.toFixed(1)},${toZ.toFixed(1)})`,
    };
  }

  // Reconstruct world points
  const rawPts: Array<[number, number]> = [];
  let trace = goalIdx;
  while (trace !== -1 && trace !== startIdx) {
    const tc = trace % GRID_COLS;
    const tr = (trace / GRID_COLS) | 0;
    rawPts.push([gridColToWorld(tc), gridRowToWorld(tr)]);
    trace = parentBuf[trace];
  }
  rawPts.reverse();
  if (rawPts.length > 0) {
    rawPts[rawPts.length - 1] = [toX, toZ];
  } else {
    rawPts.push([toX, toZ]);
  }

  // String-pull line-of-sight smoothing for natural straight-line walking
  const smoothed: Array<[number, number]> = [];
  let anchorX = fromX;
  let anchorZ = fromZ;
  let i = 0;
  while (i < rawPts.length) {
    let furthest = i;
    for (let j = i + 1; j < rawPts.length; j++) {
      if (hasGridLineOfSight(anchorX, anchorZ, rawPts[j][0], rawPts[j][1], mask)) {
        furthest = j;
      } else {
        break;
      }
    }
    smoothed.push(rawPts[furthest]);
    anchorX = rawPts[furthest][0];
    anchorZ = rawPts[furthest][1];
    i = furthest + 1;
  }

  return { path: smoothed, ok: true, failureReason: null };
}

/**
 * Generates an obstacle-free multi-point interior path using the shared A* navgrid.
 */
export function buildCorridorPath(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  _targetCorridorX?: number
): Array<[number, number]> {
  return findAStarPath(fromX, fromZ, toX, toZ, { includeCars: false }).path;
}

export interface ExitToCarRouteResult {
  path: Array<[number, number]>;
  targetPos: [number, number];
  ok: boolean;
  failureReason: string | null;
}

/**
 * Computes a complete obstacle-checked A* route from checkout -> automatic glass doors
 * -> parking walkway -> dynamic driver's door spot OUTSIDE the assigned car.
 */
export function buildExitToCarRoute(
  fromX: number,
  fromZ: number,
  bay: ParkingBayState
): ExitToCarRouteResult {
  const candidates = getDriverDoorCandidates(bay);
  const insideStore = fromZ < STORE_BOUNDS.doorZ + 0.8;

  for (const cand of candidates) {
    const blockedCar = isPointBlockedByAnyCar(cand[0], cand[1], 0.25);
    if (blockedCar) continue;

    if (insideStore) {
      // Route explicitly through the center of the automatic sliding door portal (0.0, 21.2)
      const doorPortalX = 0.0;
      const doorPortalZ = 21.4;
      const leg1 = findAStarPath(fromX, fromZ, doorPortalX, doorPortalZ, {
        includeCars: false,
      });
      const leg2 = findAStarPath(doorPortalX, doorPortalZ, cand[0], cand[1], {
        includeCars: true,
        carMargin: 0.30,
      });
      if (leg1.ok && leg2.ok && leg1.path.length > 0 && leg2.path.length > 0) {
        return {
          path: [...leg1.path, ...leg2.path],
          targetPos: cand,
          ok: true,
          failureReason: null,
        };
      }
    } else {
      const res = findAStarPath(fromX, fromZ, cand[0], cand[1], {
        includeCars: true,
        carMargin: 0.30,
      });
      if (res.ok && res.path.length > 0) {
        return { path: res.path, targetPos: cand, ok: true, failureReason: null };
      }
    }
  }

  // Fallback via entrance doorway hub if direct route was momentarily congested
  const [sx, sz] = getDriverStandPoint(bay);
  const resToDoor = findAStarPath(fromX, fromZ, 0.0, 21.4, { includeCars: false });
  const resFromDoor = findAStarPath(0.0, 21.4, sx, sz, { includeCars: true, carMargin: 0.24 });
  const combined = [...resToDoor.path, ...resFromDoor.path];
  return {
    path: combined.length > 0 ? combined : [[0.0, 20.0], [sx, 30.2], [sx, sz]],
    targetPos: [sx, sz],
    ok: resToDoor.ok && resFromDoor.ok,
    failureReason: resFromDoor.failureReason || resToDoor.failureReason,
  };
}

/** Backwards-compatible helper signature for direct waypoint callers */
export function buildExitToCarPath(
  fromX: number,
  fromZ: number,
  driverStandX: number,
  driverStandZ: number
): Array<[number, number]> {
  return findAStarPath(fromX, fromZ, driverStandX, driverStandZ, {
    includeCars: true,
    carMargin: 0.30,
  }).path;
}
