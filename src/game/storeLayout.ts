import { DepartmentId } from '../state/gameTypes';

/**
 * Single source of truth for supermarket spatial layout (metric scale: 1 unit = 1 meter).
 */
export const STORE_BOUNDS = {
  minX: -19.5,
  maxX: 19.5,
  minZ: -23.5,
  maxZ: 19.8,
  exteriorMinX: -32.0,
  exteriorMaxX: 32.0,
  exteriorMaxZ: 55.5,
  ceilingHeight: 5.4,
  doorZ: 20.0,
  doorHalfWidth: 2.3,
};

export const PLAYER_SPAWN = {
  position: [0, 0, 23.2] as [number, number, number],
  rotationY: 0,
};

export interface TrolleySpawnSpec {
  id: string;
  position: [number, number, number];
  rotationY: number;
}

export const TROLLEY_SPAWNS: TrolleySpawnSpec[] = [
  { id: 'trolley-1', position: [-3.8, 0, 16.6], rotationY: 0 },
  { id: 'trolley-2', position: [-5.1, 0, 16.6], rotationY: 0 },
  { id: 'trolley-3', position: [-6.4, 0, 16.6], rotationY: 0 },
  { id: 'trolley-4', position: [-7.7, 0, 16.6], rotationY: 0 },
  { id: 'trolley-5', position: [-3.8, 0, 14.9], rotationY: 0 },
  { id: 'trolley-6', position: [-5.1, 0, 14.9], rotationY: 0 },
];

export const CHECKOUT_LANES = [
  {
    id: 'lane-1',
    isPlayerLane: true,
    counterPos: [2.2, 0, 12.6] as [number, number, number],
    playerStandPos: [1.15, 0, 12.6] as [number, number, number],
    trolleyParkPos: [1.15, 0, 11.4] as [number, number, number],
    cashierPos: [2.55, 0, 12.45] as [number, number, number],
    beltStart: [2.0, 0.92, 11.55] as [number, number, number],
    beltEnd: [2.0, 0.92, 13.05] as [number, number, number],
    scannerPos: [2.0, 0.93, 13.18] as [number, number, number],
  },
  {
    id: 'lane-2',
    isPlayerLane: false,
    counterPos: [6.0, 0, 12.6] as [number, number, number],
    playerStandPos: [4.95, 0, 12.6] as [number, number, number],
    trolleyParkPos: [4.95, 0, 11.4] as [number, number, number],
    cashierPos: [6.35, 0, 12.45] as [number, number, number],
    beltStart: [5.8, 0.92, 11.55] as [number, number, number],
    beltEnd: [5.8, 0.92, 13.05] as [number, number, number],
    scannerPos: [5.8, 0.93, 13.18] as [number, number, number],
  },
  {
    id: 'lane-3',
    isPlayerLane: false,
    counterPos: [9.8, 0, 12.6] as [number, number, number],
    playerStandPos: [8.75, 0, 12.6] as [number, number, number],
    trolleyParkPos: [8.75, 0, 11.4] as [number, number, number],
    cashierPos: [10.15, 0, 12.45] as [number, number, number],
    beltStart: [9.6, 0.92, 11.55] as [number, number, number],
    beltEnd: [9.6, 0.92, 13.05] as [number, number, number],
    scannerPos: [9.6, 0.93, 13.18] as [number, number, number],
  },
];

export const SELF_CHECKOUT_KIOSKS = [
  {
    id: 'self-kiosk-1',
    position: [-1.4, 0, 12.8] as [number, number, number],
    standPos: [-1.4, 0, 11.8] as [number, number, number],
  },
  {
    id: 'self-kiosk-2',
    position: [-3.3, 0, 12.8] as [number, number, number],
    standPos: [-3.3, 0, 11.8] as [number, number, number],
  },
];

export interface DepartmentZoneInfo {
  id: DepartmentId;
  label: string;
  hindiSub: string;
  center: [number, number];
  color: string;
}

export const DEPARTMENT_ZONES: DepartmentZoneInfo[] = [
  { id: 'produce', label: 'Fruits & Vegetables', hindiSub: 'Fresh Farm Produce', center: [-13.5, 6.2], color: '#22c55e' },
  { id: 'dairy', label: 'Dairy & Eggs', hindiSub: 'Chilled Fresh Milk', center: [-17.5, -8.0], color: '#38bdf8' },
  { id: 'meat', label: 'Fresh Meat & Deli', hindiSub: 'Hygienic Chilled Cuts', center: [-17.2, -21.0], color: '#ef4444' },
  { id: 'frozen', label: 'Frozen Foods', hindiSub: 'Ice Cream & Frozen', center: [-11.5, -20.0], color: '#60a5fa' },
  { id: 'grains', label: 'Rice & Grains', hindiSub: 'Atta, Dal & Staples', center: [-7.2, -7.0], color: '#f59e0b' },
  { id: 'cooking', label: 'Cooking Essentials', hindiSub: 'Oils, Spices & Sauces', center: [-3.4, -7.0], color: '#ef4444' },
  { id: 'snacks', label: 'Snacks & Biscuits', hindiSub: 'Chips, Noodles & Sweets', center: [1.0, -7.0], color: '#a855f7' },
  { id: 'beverages', label: 'Beverages', hindiSub: 'Juices, Water & Drinks', center: [7.0, -7.0], color: '#06b6d4' },
  { id: 'household', label: 'Household Care', hindiSub: 'Soaps, Detergents & Clean', center: [13.0, -7.0], color: '#14b8a6' },
  { id: 'bakery', label: 'Artisan Bakery', hindiSub: 'Fresh Bread & Cakes', center: [14.5, 6.2], color: '#fb923c' },
];

export interface BoxObstacle {
  id: string;
  center: [number, number, number];
  halfExtents: [number, number, number];
}

export const STATIC_OBSTACLES: BoxObstacle[] = [
  // Center gondola aisles
  { id: 'gondola-1', center: [-6.6, 1.08, -7.2], halfExtents: [0.68, 1.08, 8.0] },
  { id: 'gondola-2', center: [-0.2, 1.08, -7.2], halfExtents: [0.68, 1.08, 8.0] },
  { id: 'gondola-3', center: [6.2, 1.08, -7.2], halfExtents: [0.68, 1.08, 8.0] },
  { id: 'gondola-4', center: [12.6, 1.08, -7.2], halfExtents: [0.68, 1.08, 8.0] },

  // Produce island tables
  { id: 'produce-island-1', center: [-14.2, 0.55, 7.6], halfExtents: [1.35, 0.55, 1.85] },
  { id: 'produce-island-2', center: [-10.4, 0.55, 7.6], halfExtents: [1.1, 0.55, 1.85] },
  { id: 'produce-island-3', center: [-14.2, 0.55, 2.5], halfExtents: [1.35, 0.55, 1.3] },

  // Bakery displays
  { id: 'bakery-counter-1', center: [14.8, 0.72, 7.6], halfExtents: [1.5, 0.72, 1.6] },
  { id: 'bakery-rack-2', center: [14.8, 0.9, 3.2], halfExtents: [1.2, 0.9, 1.3] },

  // West wall dairy chillers & Meat Deli chiller
  { id: 'dairy-chiller-1', center: [-18.9, 1.25, -4.0], halfExtents: [0.65, 1.25, 5.2] },
  { id: 'dairy-chiller-2', center: [-18.9, 1.25, -14.8], halfExtents: [0.65, 1.25, 4.4] },
  { id: 'meat-chiller-1', center: [-18.9, 1.25, -21.4], halfExtents: [0.65, 1.25, 1.8] },

  // East wall beverage chillers
  { id: 'bev-chiller-1', center: [18.9, 1.25, -7.2], halfExtents: [0.65, 1.25, 7.0] },

  // North wall frozen food freezers
  { id: 'frozen-wall-1', center: [-10.5, 0.6, -22.6], halfExtents: [5.5, 0.6, 0.75] },
  { id: 'frozen-island-1', center: [-11.5, 0.55, -19.3], halfExtents: [3.4, 0.55, 0.85] },

  // North wall back-aisle staple shelves
  { id: 'north-shelf-1', center: [4.0, 1.1, -22.8], halfExtents: [7.5, 1.1, 0.65] },

  // Cashier checkout lanes
  { id: 'checkout-1', center: [2.2, 0.52, 12.6], halfExtents: [0.58, 0.52, 1.9] },
  { id: 'checkout-2', center: [6.0, 0.52, 12.6], halfExtents: [0.58, 0.52, 1.9] },
  { id: 'checkout-3', center: [9.8, 0.52, 12.6], halfExtents: [0.58, 0.52, 1.9] },

  // Self-checkout kiosks
  { id: 'self-kiosk-1', center: [-1.4, 0.75, 12.8], halfExtents: [0.42, 0.75, 0.36] },
  { id: 'self-kiosk-2', center: [-3.3, 0.75, 12.8], halfExtents: [0.42, 0.75, 0.36] },

  // Entrance info board, basket stand, help desk, security room, back stock pallet
  { id: 'info-board', center: [4.2, 1.0, 17.6], halfExtents: [0.7, 1.0, 0.25] },
  { id: 'basket-rack', center: [-1.8, 0.45, 17.7], halfExtents: [0.42, 0.45, 0.42] },
  { id: 'help-desk', center: [14.8, 0.55, 16.2], halfExtents: [1.3, 0.55, 0.55] },
  { id: 'security-room', center: [18.3, 1.4, 16.5], halfExtents: [1.1, 1.4, 1.6] },
  { id: 'stock-pallet', center: [16.8, 0.6, -21.8], halfExtents: [1.4, 0.6, 1.0] },
];

export const EXTERIOR_OBSTACLES: BoxObstacle[] = [
  // Entrance canopy pillars & decorative planters
  { id: 'ext-pillar-w', center: [-5.6, 1.5, 22.9], halfExtents: [0.35, 1.5, 0.35] },
  { id: 'ext-planter-w', center: [-5.6, 0.5, 24.0], halfExtents: [0.58, 0.5, 0.58] },
  { id: 'ext-pillar-e', center: [5.6, 1.5, 22.9], halfExtents: [0.35, 1.5, 0.35] },
  { id: 'ext-planter-e', center: [5.6, 0.5, 24.0], halfExtents: [0.58, 0.5, 0.58] },
  // Parking lot streetlights & wayfinding signs
  { id: 'lamp-w-front', center: [-19.0, 1.5, 31.2], halfExtents: [0.25, 1.5, 0.25] },
  { id: 'lamp-c-front', center: [0.0, 1.5, 31.2], halfExtents: [0.25, 1.5, 0.25] },
  { id: 'lamp-e-front', center: [19.0, 1.5, 31.2], halfExtents: [0.25, 1.5, 0.25] },
  { id: 'lamp-w-back', center: [-19.0, 1.5, 52.2], halfExtents: [0.25, 1.5, 0.25] },
  { id: 'lamp-c-back', center: [0.0, 1.5, 52.2], halfExtents: [0.25, 1.5, 0.25] },
  { id: 'lamp-e-back', center: [19.0, 1.5, 52.2], halfExtents: [0.25, 1.5, 0.25] },
  { id: 'park-sign-w', center: [-7.5, 1.2, 27.2], halfExtents: [0.7, 1.2, 0.22] },
  { id: 'exit-sign-e', center: [19.8, 1.2, 39.2], halfExtents: [0.7, 1.2, 0.22] },
  // Landscaping trees
  { id: 'tree-w-plaza', center: [-22.5, 1.5, 29.0], halfExtents: [0.6, 1.5, 0.6] },
  { id: 'tree-e-plaza', center: [22.5, 1.5, 29.0], halfExtents: [0.6, 1.5, 0.6] },
];

export const TROLLEY_OFFSETS = {
  forwardDistance: 0.88,
  handleLocalZ: 0.48,
  handleHeight: 1.02,
  gripHalfWidth: 0.21,
  basketCenterY: 0.56,
  basketHalfW: 0.22,
  basketHalfL: 0.26,
  wheelRadius: 0.065,
  maxCapacityItems: 20,
};
