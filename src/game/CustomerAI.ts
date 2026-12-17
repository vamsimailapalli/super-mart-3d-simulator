import { QualityPreset } from '../state/gameTypes';

export type NPCRole =
  | 'soloMale'
  | 'soloFemale'
  | 'coupleLead'
  | 'couplePartner'
  | 'parent'
  | 'child'
  | 'elderly'
  | 'student'
  | 'securityGuard'
  | 'stockWorker'
  | 'stockCartWorker'
  | 'floorCleaner'
  | 'staffAssistant';

export type CustomerAIState =
  | 'ENTERING'
  | 'WALKING_TO_SHELF'
  | 'BROWSING_SHELF'
  | 'EXAMINING_PRODUCT'
  | 'PLACING_IN_BASKET'
  | 'CHATTING'
  | 'QUEUEING_CHECKOUT'
  | 'PAYING'
  | 'EXITING'
  | 'WALKING_TO_EXIT'
  | 'EXITED_SUPERMARKET'
  | 'WALKING_TO_CAR'
  | 'REACHED_CAR'
  | 'OPENING_DOOR'
  | 'ENTERING_CAR'
  | 'IN_CAR_DEPARTING'
  | 'STAFF_DUTY'
  | 'EMP_FETCH_STORAGE'
  | 'EMP_RESTOCK_SHELF'
  | 'EMP_CLEAN_AISLE'
  | 'SEC_RESPOND_ALERT';

export type CarryMode = 'none' | 'trolley' | 'basket' | 'stockCart' | 'cleaningCart';

export interface NPCDefinition {
  id: string;
  role: NPCRole;
  gender: 'male' | 'female';
  useMichelleMesh?: boolean;
  shirtColor: string;
  pantsColor: string;
  skinHex?: string;
  hairCap?: boolean;
  beard?: boolean;
  scale: [number, number, number];
  carryMode: CarryMode;
  baseSpeed: number;
  startPos: [number, number];
  startYaw: number;
  followPartnerId?: string;
  partnerSideOffset?: number;
  fixedStation?: {
    pos: [number, number];
    yaw: number;
    anim: 'idle' | 'talk' | 'pick';
  };
  minQuality: QualityPreset;
  initialStopIndex: number;
  initialStopsVisited?: number;
  checkoutLaneIndex: 1 | 2;
}

const SKIN_TONES = ['#d8a27c', '#c68b59', '#9f663b', '#e6b89c', '#b67a4f'];

export const ALL_NPCS: NPCDefinition[] = [
  // 1-5: Store Staff, Security Guard, Shelf Refill & Floor Cleaner Employees
  {
    id: 'staff-security',
    role: 'securityGuard',
    gender: 'male',
    shirtColor: '#1e3a8a',
    pantsColor: '#0f172a',
    skinHex: SKIN_TONES[2],
    hairCap: true,
    beard: true,
    scale: [1.04, 1.03, 1.04],
    carryMode: 'none',
    baseSpeed: 1.55,
    startPos: [2.85, 18.6],
    startYaw: Math.PI * 0.88,
    fixedStation: { pos: [2.85, 18.6], yaw: Math.PI * 0.88, anim: 'idle' },
    minQuality: 'LOW',
    initialStopIndex: 0,
    checkoutLaneIndex: 1,
  },
  {
    id: 'staff-stock-aisle',
    role: 'stockWorker',
    gender: 'male',
    shirtColor: '#059669',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[1],
    hairCap: false,
    beard: false,
    scale: [1.0, 1.0, 1.0],
    carryMode: 'none',
    baseSpeed: 1.25,
    startPos: [-2.2, -5.8],
    startYaw: -Math.PI / 2,
    minQuality: 'LOW',
    initialStopIndex: 13,
    checkoutLaneIndex: 1,
  },
  {
    id: 'staff-stock-cart',
    role: 'stockCartWorker',
    gender: 'male',
    shirtColor: '#0d9488',
    pantsColor: '#334155',
    skinHex: SKIN_TONES[0],
    hairCap: true,
    beard: false,
    scale: [1.02, 1.01, 1.02],
    carryMode: 'stockCart',
    baseSpeed: 1.05,
    startPos: [9.4, -17.2],
    startYaw: Math.PI / 2,
    minQuality: 'LOW',
    initialStopIndex: 18,
    checkoutLaneIndex: 2,
  },
  {
    id: 'staff-cleaner',
    role: 'floorCleaner',
    gender: 'male',
    shirtColor: '#0284c7',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[3],
    hairCap: true,
    scale: [0.98, 0.99, 0.98],
    carryMode: 'cleaningCart',
    baseSpeed: 0.95,
    startPos: [-3.4, 10.3],
    startYaw: Math.PI / 2,
    minQuality: 'LOW',
    initialStopIndex: 11,
    checkoutLaneIndex: 1,
  },
  {
    id: 'staff-helper',
    role: 'staffAssistant',
    gender: 'female',
    shirtColor: '#059669',
    pantsColor: '#0f172a',
    skinHex: SKIN_TONES[0],
    scale: [0.93, 0.96, 0.91],
    carryMode: 'none',
    baseSpeed: 0,
    startPos: [13.0, 15.8],
    startYaw: -0.6,
    fixedStation: { pos: [13.0, 15.8], yaw: -0.6, anim: 'talk' },
    minQuality: 'LOW',
    initialStopIndex: 0,
    checkoutLaneIndex: 1,
  },

  // 6-12: Core Shoppers (Men, Women, Elderly, Students)
  {
    id: 'cust-man-1',
    role: 'soloMale',
    gender: 'male',
    shirtColor: '#dc2626',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[0],
    beard: true,
    scale: [1.0, 1.0, 1.0],
    carryMode: 'trolley',
    baseSpeed: 1.25,
    startPos: [-3.4, 8.2],
    startYaw: 0,
    minQuality: 'LOW',
    initialStopIndex: 11,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-woman-1',
    role: 'soloFemale',
    gender: 'female',
    shirtColor: '#7c3aed',
    pantsColor: '#0f172a',
    skinHex: SKIN_TONES[1],
    scale: [0.93, 0.95, 0.91],
    carryMode: 'basket',
    baseSpeed: 1.28,
    startPos: [3.0, 8.5],
    startYaw: 0,
    minQuality: 'LOW',
    initialStopIndex: 14,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-man-2',
    role: 'soloMale',
    gender: 'male',
    shirtColor: '#0284c7',
    pantsColor: '#475569',
    skinHex: SKIN_TONES[2],
    scale: [1.03, 0.99, 1.03],
    carryMode: 'trolley',
    baseSpeed: 1.18,
    startPos: [-16.3, 4.0],
    startYaw: 0,
    minQuality: 'LOW',
    initialStopIndex: 4,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-woman-2',
    role: 'soloFemale',
    gender: 'female',
    shirtColor: '#be185d',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[3],
    scale: [0.94, 0.95, 0.92],
    carryMode: 'trolley',
    baseSpeed: 1.2,
    startPos: [9.4, -1.0],
    startYaw: Math.PI,
    minQuality: 'LOW',
    initialStopIndex: 20,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-elderly-1',
    role: 'elderly',
    gender: 'male',
    shirtColor: '#e2e8f0',
    pantsColor: '#334155',
    skinHex: SKIN_TONES[1],
    beard: true,
    scale: [0.97, 0.96, 0.97],
    carryMode: 'basket',
    baseSpeed: 0.88,
    startPos: [-9.0, -5.0],
    startYaw: 0,
    minQuality: 'LOW',
    initialStopIndex: 8,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-student-1',
    role: 'student',
    gender: 'male',
    shirtColor: '#f59e0b',
    pantsColor: '#0f172a',
    skinHex: SKIN_TONES[4],
    hairCap: true,
    scale: [0.98, 1.01, 0.98],
    carryMode: 'basket',
    baseSpeed: 1.48,
    startPos: [3.0, -4.5],
    startYaw: 0,
    minQuality: 'LOW',
    initialStopIndex: 16,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-queue-1',
    role: 'soloMale',
    gender: 'male',
    shirtColor: '#4f46e5',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[0],
    scale: [1.0, 1.0, 1.0],
    carryMode: 'basket',
    baseSpeed: 1.2,
    startPos: [4.95, 11.4],
    startYaw: Math.PI,
    minQuality: 'LOW',
    initialStopIndex: 2,
    initialStopsVisited: 2,
    checkoutLaneIndex: 1,
  },

  // 13-18: Couples, Parent + Child Family & Additional Shoppers (MEDIUM: 18)
  {
    id: 'cust-couple-a',
    role: 'coupleLead',
    gender: 'male',
    shirtColor: '#1d4ed8',
    pantsColor: '#334155',
    skinHex: SKIN_TONES[1],
    scale: [1.01, 1.0, 1.01],
    carryMode: 'trolley',
    baseSpeed: 1.15,
    startPos: [-3.4, -2.0],
    startYaw: 0,
    minQuality: 'MEDIUM',
    initialStopIndex: 12,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-couple-b',
    role: 'couplePartner',
    gender: 'female',
    shirtColor: '#db2777',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[0],
    scale: [0.93, 0.95, 0.91],
    carryMode: 'none',
    baseSpeed: 1.2,
    startPos: [-2.7, -2.0],
    startYaw: 0,
    followPartnerId: 'cust-couple-a',
    partnerSideOffset: 0.68,
    minQuality: 'MEDIUM',
    initialStopIndex: 12,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-parent-1',
    role: 'parent',
    gender: 'female',
    shirtColor: '#0f766e',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[0],
    scale: [0.94, 0.96, 0.92],
    carryMode: 'trolley',
    baseSpeed: 1.12,
    startPos: [-12.2, 6.2],
    startYaw: 0,
    minQuality: 'MEDIUM',
    initialStopIndex: 1,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-child-1',
    role: 'child',
    gender: 'male',
    shirtColor: '#22c55e',
    pantsColor: '#1d4ed8',
    skinHex: SKIN_TONES[0],
    scale: [0.66, 0.66, 0.66],
    carryMode: 'none',
    baseSpeed: 1.25,
    startPos: [-11.55, 6.4],
    startYaw: 0,
    followPartnerId: 'cust-parent-1',
    partnerSideOffset: 0.62,
    minQuality: 'MEDIUM',
    initialStopIndex: 1,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-woman-3',
    role: 'soloFemale',
    gender: 'female',
    shirtColor: '#ea580c',
    pantsColor: '#334155',
    skinHex: SKIN_TONES[2],
    scale: [0.94, 0.95, 0.92],
    carryMode: 'basket',
    baseSpeed: 1.22,
    startPos: [16.2, 5.0],
    startYaw: Math.PI,
    minQuality: 'MEDIUM',
    initialStopIndex: 23,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-queue-2',
    role: 'soloFemale',
    gender: 'female',
    shirtColor: '#0891b2',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[4],
    scale: [0.94, 0.95, 0.92],
    carryMode: 'basket',
    baseSpeed: 1.18,
    startPos: [8.75, 11.4],
    startYaw: Math.PI,
    minQuality: 'MEDIUM',
    initialStopIndex: 5,
    checkoutLaneIndex: 2,
  },

  // 19-24: HIGH Quality additional shoppers & staff
  {
    id: 'cust-entering-1',
    role: 'soloMale',
    gender: 'male',
    shirtColor: '#6d28d9',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[3],
    beard: true,
    scale: [1.02, 1.02, 1.02],
    carryMode: 'trolley',
    baseSpeed: 1.25,
    startPos: [-0.8, 17.5],
    startYaw: 0,
    minQuality: 'HIGH',
    initialStopIndex: 0,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-student-2',
    role: 'student',
    gender: 'female',
    shirtColor: '#06b6d4',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[1],
    scale: [0.93, 0.95, 0.91],
    carryMode: 'basket',
    baseSpeed: 1.42,
    startPos: [16.2, -5.0],
    startYaw: 0,
    minQuality: 'HIGH',
    initialStopIndex: 21,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-elderly-2',
    role: 'elderly',
    gender: 'female',
    shirtColor: '#b45309',
    pantsColor: '#475569',
    skinHex: SKIN_TONES[1],
    scale: [0.94, 0.94, 0.94],
    carryMode: 'basket',
    baseSpeed: 0.86,
    startPos: [-12.2, -17.0],
    startYaw: Math.PI,
    minQuality: 'HIGH',
    initialStopIndex: 6,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-man-3',
    role: 'soloMale',
    gender: 'male',
    shirtColor: '#15803d',
    pantsColor: '#0f172a',
    skinHex: SKIN_TONES[4],
    scale: [1.05, 1.0, 1.05],
    carryMode: 'trolley',
    baseSpeed: 1.2,
    startPos: [-9.0, 9.8],
    startYaw: 0,
    minQuality: 'HIGH',
    initialStopIndex: 9,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-woman-4',
    role: 'soloFemale',
    gender: 'female',
    shirtColor: '#0369a1',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[0],
    scale: [0.96, 0.97, 0.96],
    carryMode: 'none',
    baseSpeed: 1.24,
    startPos: [12.4, 13.5],
    startYaw: 0,
    minQuality: 'HIGH',
    initialStopIndex: 24,
    checkoutLaneIndex: 2,
  },
  {
    id: 'staff-stock-2',
    role: 'stockWorker',
    gender: 'female',
    shirtColor: '#059669',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[2],
    scale: [0.96, 0.97, 0.96],
    carryMode: 'none',
    baseSpeed: 1.22,
    startPos: [8.4, -7.2],
    startYaw: -Math.PI / 2,
    minQuality: 'HIGH',
    initialStopIndex: 19,
    checkoutLaneIndex: 2,
  },

  // 25-30: ULTRA Quality bustling peak-hour crowd
  {
    id: 'cust-parent-2',
    role: 'parent',
    gender: 'male',
    shirtColor: '#991b1b',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[2],
    beard: true,
    scale: [1.02, 1.01, 1.02],
    carryMode: 'trolley',
    baseSpeed: 1.15,
    startPos: [3.0, 10.2],
    startYaw: 0,
    minQuality: 'ULTRA',
    initialStopIndex: 15,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-child-2',
    role: 'child',
    gender: 'female',
    shirtColor: '#ec4899',
    pantsColor: '#334155',
    skinHex: SKIN_TONES[2],
    scale: [0.64, 0.64, 0.64],
    carryMode: 'none',
    baseSpeed: 1.3,
    startPos: [3.65, 10.4],
    startYaw: 0,
    followPartnerId: 'cust-parent-2',
    partnerSideOffset: 0.62,
    minQuality: 'ULTRA',
    initialStopIndex: 15,
    checkoutLaneIndex: 1,
  },
  {
    id: 'cust-couple-c',
    role: 'coupleLead',
    gender: 'male',
    shirtColor: '#0f766e',
    pantsColor: '#475569',
    skinHex: SKIN_TONES[3],
    scale: [1.0, 1.02, 1.0],
    carryMode: 'basket',
    baseSpeed: 1.22,
    startPos: [-3.4, -15.5],
    startYaw: Math.PI,
    minQuality: 'ULTRA',
    initialStopIndex: 13,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-couple-d',
    role: 'couplePartner',
    gender: 'female',
    shirtColor: '#f43f5e',
    pantsColor: '#0f172a',
    skinHex: SKIN_TONES[3],
    scale: [0.95, 0.96, 0.95],
    carryMode: 'none',
    baseSpeed: 1.25,
    startPos: [-2.75, -15.5],
    startYaw: Math.PI,
    followPartnerId: 'cust-couple-c',
    partnerSideOffset: 0.66,
    minQuality: 'ULTRA',
    initialStopIndex: 13,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-man-4',
    role: 'soloMale',
    gender: 'male',
    shirtColor: '#4338ca',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[1],
    scale: [0.99, 0.99, 0.99],
    carryMode: 'trolley',
    baseSpeed: 1.26,
    startPos: [9.4, -12.0],
    startYaw: 0,
    minQuality: 'ULTRA',
    initialStopIndex: 19,
    checkoutLaneIndex: 2,
  },
  {
    id: 'cust-student-3',
    role: 'student',
    gender: 'male',
    shirtColor: '#10b981',
    pantsColor: '#1e293b',
    skinHex: SKIN_TONES[4],
    scale: [1.01, 1.0, 1.01],
    carryMode: 'none',
    baseSpeed: 1.4,
    startPos: [-16.3, -10.5],
    startYaw: 0,
    minQuality: 'ULTRA',
    initialStopIndex: 3,
    checkoutLaneIndex: 1,
  },
];

const QUALITY_RANK: Record<QualityPreset, number> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
  ULTRA: 3,
};

export function getActiveNPCsForQuality(quality: QualityPreset): NPCDefinition[] {
  const rank = QUALITY_RANK[quality];
  return ALL_NPCS.filter((npc) => QUALITY_RANK[npc.minQuality] <= rank);
}
