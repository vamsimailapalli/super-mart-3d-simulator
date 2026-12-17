import * as THREE from 'three';

export type CarBodyType = 'sedan' | 'suv' | 'hatchback' | 'crossover';

export const CAR_BODY_SPECS: Record<
  CarBodyType,
  {
    w: number;
    l: number;
    bodyH: number;
    cabinH: number;
    cabinL: number;
    cabinZ: number;
    roofRails: boolean;
  }
> = {
  sedan: { w: 1.84, l: 4.3, bodyH: 0.54, cabinH: 0.52, cabinL: 2.15, cabinZ: 0.12, roofRails: false },
  suv: { w: 1.94, l: 4.45, bodyH: 0.64, cabinH: 0.62, cabinL: 2.65, cabinZ: 0.24, roofRails: true },
  hatchback: { w: 1.76, l: 3.75, bodyH: 0.52, cabinH: 0.54, cabinL: 2.15, cabinZ: 0.22, roofRails: false },
  crossover: { w: 1.86, l: 4.15, bodyH: 0.58, cabinH: 0.56, cabinL: 2.38, cabinZ: 0.2, roofRails: true },
};

export interface CarOBB {
  id: string;
  centerX: number;
  centerZ: number;
  yaw: number;
  halfW: number;
  halfL: number;
}

export type CarStatus =
  | 'parked'
  | 'reserved'
  | 'door_open'
  | 'boarding'
  | 'engine_starting'
  | 'reversing'
  | 'departing'
  | 'away';

export interface ParkingBayState {
  id: string;
  bodyType: CarBodyType;
  color: string;
  plate: string;
  parkedPos: [number, number, number];
  parkedYaw: number;
  exitDirection: 1 | -1; // +1 = Eastbound (+X), -1 = Westbound (-X)
  status: CarStatus;
  assignedNpcId: string | null;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  wheelAngle: number;
  doorAngle: number; // 0 = closed, ~1.12 rad = open
  headlightsOn: boolean;
  brakeLightsOn: boolean;
  reverseLightsOn: boolean;
  indicatorDir: 'none' | 'left' | 'right';
  phaseTimer: number;
  opacity: number;
  respawnTimer: number;
}

export interface ScenicCarSpec {
  id: string;
  bodyType: CarBodyType;
  color: string;
  pos: [number, number, number];
  yaw: number;
}

export const SCENIC_PARKED_CARS: ScenicCarSpec[] = [
  { id: 'scenic-1', bodyType: 'sedan', color: '#475569', pos: [-17.2, 0, 35.6], yaw: 0 },
  { id: 'scenic-2', bodyType: 'hatchback', color: '#0f766e', pos: [17.2, 0, 35.6], yaw: 0 },
  { id: 'scenic-3', bodyType: 'suv', color: '#1e293b', pos: [-12.8, 0, 48.2], yaw: Math.PI },
  { id: 'scenic-4', bodyType: 'crossover', color: '#7c2d12', pos: [-4.0, 0, 48.2], yaw: Math.PI },
  { id: 'scenic-5', bodyType: 'sedan', color: '#1d4ed8', pos: [8.4, 0, 48.2], yaw: Math.PI },
];

const INITIAL_CUSTOMER_BAYS: Array<{
  id: string;
  bodyType: CarBodyType;
  color: string;
  plate: string;
  x: number;
  z: number;
  exitDirection: 1 | -1;
}> = [
  { id: 'bay-1', bodyType: 'sedan', color: '#1e3a8a', plate: 'TS 09 SM 1024', x: -12.8, z: 35.6, exitDirection: -1 },
  { id: 'bay-2', bodyType: 'suv', color: '#e2e8f0', plate: 'TS 07 EA 4412', x: -8.4, z: 35.6, exitDirection: -1 },
  { id: 'bay-3', bodyType: 'hatchback', color: '#b91c1c', plate: 'TS 08 GB 8891', x: -4.0, z: 35.6, exitDirection: -1 },
  { id: 'bay-4', bodyType: 'crossover', color: '#64748b', plate: 'TS 09 CX 3307', x: 4.0, z: 35.6, exitDirection: 1 },
  { id: 'bay-5', bodyType: 'sedan', color: '#065f46', plate: 'TS 10 MK 5519', x: 8.4, z: 35.6, exitDirection: 1 },
  { id: 'bay-6', bodyType: 'suv', color: '#d97706', plate: 'TS 09 UV 7102', x: 12.8, z: 35.6, exitDirection: 1 },
];

export const parkingBays: ParkingBayState[] = INITIAL_CUSTOMER_BAYS.map((b) => ({
  id: b.id,
  bodyType: b.bodyType,
  color: b.color,
  plate: b.plate,
  parkedPos: [b.x, 0, b.z],
  parkedYaw: 0,
  exitDirection: b.exitDirection,
  status: 'parked',
  assignedNpcId: null,
  pos: new THREE.Vector3(b.x, 0, b.z),
  yaw: 0,
  speed: 0,
  wheelAngle: 0,
  doorAngle: 0,
  headlightsOn: false,
  brakeLightsOn: false,
  reverseLightsOn: false,
  indicatorDir: 'none',
  phaseTimer: 0,
  opacity: 1,
  respawnTimer: 0,
}));

export const cinematicTelemetry = {
  active: false,
  npcId: null as string | null,
  bayId: null as string | null,
  shotIndex: 1 as 1 | 2 | 3 | 4 | 5,
  shotTitle: 'CAMERA 1 — Supermarket Exit',
  npcPos: new THREE.Vector3(0, 0, 20),
  npcYaw: Math.PI,
  carPos: new THREE.Vector3(4, 0, 35.6),
  carYaw: 0,
  canWatchLatestNpcId: null as string | null,
  canWatchLatestBayId: null as string | null,
};

export function reserveCarForNpc(npcId: string): ParkingBayState | null {
  // Check if already assigned
  const existing = parkingBays.find((b) => b.assignedNpcId === npcId);
  if (existing) return existing;

  const free = parkingBays.find((b) => b.status === 'parked' && !b.assignedNpcId);
  if (!free) return null;

  free.status = 'reserved';
  free.assignedNpcId = npcId;
  free.pos.set(...free.parkedPos);
  free.yaw = free.parkedYaw;
  free.doorAngle = 0;
  free.headlightsOn = false;
  free.brakeLightsOn = false;
  free.reverseLightsOn = false;
  free.indicatorDir = 'none';
  free.speed = 0;
  free.opacity = 1;
  return free;
}

export function reserveCarForPlayer(): ParkingBayState | null {
  const existing = parkingBays.find((b) => b.assignedNpcId === '__PLAYER__');
  if (existing) return existing;

  // Prefer bay-4 or bay-5 (right-center easy view), fallback to any parked bay
  const preferred =
    parkingBays.find((b) => b.id === 'bay-4' && b.status === 'parked' && !b.assignedNpcId) ||
    parkingBays.find((b) => b.id === 'bay-5' && b.status === 'parked' && !b.assignedNpcId) ||
    parkingBays.find((b) => b.status === 'parked' && !b.assignedNpcId);

  if (!preferred) {
    // Reclaim a bay cleanly if all 6 bays are mid-cycle so the player always has an available car
    const fallback = parkingBays[3];
    resetParkingBay(fallback);
    fallback.status = 'reserved';
    fallback.assignedNpcId = '__PLAYER__';
    return fallback;
  }

  preferred.status = 'reserved';
  preferred.assignedNpcId = '__PLAYER__';
  preferred.pos.set(...preferred.parkedPos);
  preferred.yaw = preferred.parkedYaw;
  preferred.doorAngle = 0;
  preferred.headlightsOn = false;
  preferred.brakeLightsOn = false;
  preferred.reverseLightsOn = false;
  preferred.indicatorDir = 'none';
  preferred.speed = 0;
  preferred.opacity = 1;
  return preferred;
}

export function getParkingBayById(bayId: string | null): ParkingBayState | undefined {
  if (!bayId) return undefined;
  return parkingBays.find((b) => b.id === bayId);
}

export function isExitLaneClearForBay(bay: ParkingBayState): boolean {
  for (const other of parkingBays) {
    if (other.id === bay.id) continue;
    if (other.status === 'reversing' || other.status === 'departing') {
      if (Math.abs(other.pos.z - 41.2) < 4.5 && Math.abs(other.pos.x - bay.pos.x) < 10.5) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Transforms a point from vehicle local coordinates (forward = -Z, driver = -X)
 * into world XZ using the vehicle's live position and orientation.
 */
export function carLocalToWorldXZ(
  carPos: { x: number; z: number },
  carYaw: number,
  localX: number,
  localZ: number
): [number, number] {
  const cosY = Math.cos(carYaw);
  const sinY = Math.sin(carYaw);
  return [
    carPos.x + localX * cosY + localZ * sinY,
    carPos.z - localX * sinY + localZ * cosY,
  ];
}

export function getDriverStandPoint(bay: ParkingBayState): [number, number] {
  const spec = CAR_BODY_SPECS[bay.bodyType];
  // Clearly outside chassis half-width + door swing clearance (0.62m beyond body side)
  const localStandX = -(spec.w * 0.5 + 0.62);
  const localStandZ = -0.10;
  return carLocalToWorldXZ(bay.pos, bay.yaw, localStandX, localStandZ);
}

/**
 * Returns primary + backup walkable exterior spots beside the driver's door
 * in case another NPC temporarily crowds the primary position.
 */
export function getDriverDoorCandidates(bay: ParkingBayState): Array<[number, number]> {
  const spec = CAR_BODY_SPECS[bay.bodyType];
  const baseX = -(spec.w * 0.5 + 0.62);
  return [
    carLocalToWorldXZ(bay.pos, bay.yaw, baseX, -0.10),
    carLocalToWorldXZ(bay.pos, bay.yaw, baseX - 0.30, -0.15),
    carLocalToWorldXZ(bay.pos, bay.yaw, baseX, 0.35),
    carLocalToWorldXZ(bay.pos, bay.yaw, baseX, -0.55),
  ];
}

export function getDriverDoorHingeWorldPos(bay: ParkingBayState): [number, number] {
  const spec = CAR_BODY_SPECS[bay.bodyType];
  return carLocalToWorldXZ(bay.pos, bay.yaw, -(spec.w * 0.5), -0.10);
}

export function getCarDoorFaceYaw(bay: ParkingBayState): number {
  const [sx, sz] = getDriverStandPoint(bay);
  const [dx, dz] = getDriverDoorHingeWorldPos(bay);
  return Math.atan2(-(dx - sx), -(dz - sz));
}

export function getDriverSeatWorldPos(bay: ParkingBayState): [number, number, number] {
  const [wx, wz] = carLocalToWorldXZ(bay.pos, bay.yaw, -0.36, -0.12);
  return [wx, 0.42, wz];
}

export function getAllCarOBBs(excludeBayId?: string): CarOBB[] {
  const obbs: CarOBB[] = [];
  for (const bay of parkingBays) {
    if (bay.id === excludeBayId || bay.status === 'away') continue;
    const spec = CAR_BODY_SPECS[bay.bodyType];
    obbs.push({
      id: bay.id,
      centerX: bay.pos.x,
      centerZ: bay.pos.z,
      yaw: bay.yaw,
      halfW: spec.w * 0.5,
      halfL: spec.l * 0.5,
    });
  }
  for (const sc of SCENIC_PARKED_CARS) {
    const spec = CAR_BODY_SPECS[sc.bodyType];
    obbs.push({
      id: sc.id,
      centerX: sc.pos[0],
      centerZ: sc.pos[2],
      yaw: sc.yaw,
      halfW: spec.w * 0.5,
      halfL: spec.l * 0.5,
    });
  }
  return obbs;
}

export function isPointBlockedByAnyCar(
  worldX: number,
  worldZ: number,
  margin: number,
  excludeBayId?: string
): CarOBB | null {
  for (const obb of getAllCarOBBs(excludeBayId)) {
    const dx = worldX - obb.centerX;
    const dz = worldZ - obb.centerZ;
    const cosY = Math.cos(obb.yaw);
    const sinY = Math.sin(obb.yaw);
    // Project world delta into car local XZ frame
    const localX = dx * cosY - dz * sinY;
    const localZ = dx * sinY + dz * cosY;
    if (Math.abs(localX) < obb.halfW + margin && Math.abs(localZ) < obb.halfL + margin) {
      return obb;
    }
  }
  return null;
}

export function resetParkingBay(bay: ParkingBayState): void {
  bay.status = 'parked';
  bay.assignedNpcId = null;
  bay.pos.set(...bay.parkedPos);
  bay.yaw = bay.parkedYaw;
  bay.speed = 0;
  bay.wheelAngle = 0;
  bay.doorAngle = 0;
  bay.headlightsOn = false;
  bay.brakeLightsOn = false;
  bay.reverseLightsOn = false;
  bay.indicatorDir = 'none';
  bay.phaseTimer = 0;
  bay.opacity = 1;
  bay.respawnTimer = 0;
}
