import { CartEntry, MissionDefinition, MissionId, MissionRequirement } from '../state/gameTypes';
import { getProductById } from './ProductInventory';
import { computeLockedLineTotals } from './PricingSystem';

export const MISSION_CATALOG: Record<MissionId, MissionDefinition> = {
  essentials: {
    id: 'essentials',
    title: 'Mission 1: Daily Essentials',
    description: 'Collect staple groceries for home and check out cleanly.',
    rewardPoints: 45,
    rewardScore: 500,
    requirements: [
      {
        id: 'req-milk',
        label: 'Buy 1 Milk Packet or Bottle',
        matchProductIds: ['amul-milk-packet', 'amul-gold-bottle'],
        requiredCount: 1,
      },
      {
        id: 'req-rice',
        label: 'Buy 1 Basmati Rice Bag',
        matchProductIds: ['india-gate-rice'],
        requiredCount: 1,
      },
      {
        id: 'req-bread',
        label: 'Buy 1 Bread Packet',
        matchProductIds: ['harvest-bread'],
        requiredCount: 1,
      },
      {
        id: 'req-oil',
        label: 'Buy 1 Cooking Oil Bottle',
        matchProductIds: ['fortune-oil', 'saffola-oil'],
        requiredCount: 1,
      },
      {
        id: 'req-fruit',
        label: 'Buy 1 Fresh Fruit Item',
        matchProductIds: ['kashmir-apples', 'robusta-bananas', 'nagpur-oranges', 'green-grapes'],
        requiredCount: 1,
      },
    ],
  },
  budget_500: {
    id: 'budget_500',
    title: 'Mission 2: ₹500 Smart Budget',
    description: 'Buy at least 4 distinct items (incl. Dairy & Bakery) keeping total <= ₹500!',
    maxBudget: 500,
    rewardPoints: 65,
    rewardScore: 750,
    requirements: [
      {
        id: 'req-b-dairy',
        label: 'Buy 1 Dairy Item',
        matchDepartment: 'dairy',
        requiredCount: 1,
      },
      {
        id: 'req-b-bakery',
        label: 'Buy 1 Bakery Item',
        matchDepartment: 'bakery',
        requiredCount: 1,
      },
      {
        id: 'req-b-snacks',
        label: 'Buy 1 Snacks Item',
        matchDepartment: 'snacks',
        requiredCount: 1,
      },
      {
        id: 'req-b-bev',
        label: 'Buy 1 Beverage Item',
        matchDepartment: 'beverages',
        requiredCount: 1,
      },
    ],
  },
  deal_hunter: {
    id: 'deal_hunter',
    title: 'Mission 3: Deal & Offer Hunter',
    description: 'Find and collect 5 discounted / festival-offer / BOGO products!',
    rewardPoints: 80,
    rewardScore: 900,
    requirements: [
      {
        id: 'req-deals',
        label: 'Collect 5 Discounted / Offer Items',
        matchDiscountedOnly: true,
        requiredCount: 5,
      },
    ],
  },
  express_rush: {
    id: 'express_rush',
    title: 'Mission 4: 120s Express Rush',
    description: 'Grab 4 items fast and complete billing before the timer expires!',
    timeLimitSec: 120,
    rewardPoints: 100,
    rewardScore: 1200,
    requirements: [
      {
        id: 'req-r-milk',
        label: 'Buy 1 Milk',
        matchProductIds: ['amul-milk-packet', 'amul-gold-bottle'],
        requiredCount: 1,
      },
      {
        id: 'req-r-bread',
        label: 'Buy 1 Bread',
        matchProductIds: ['harvest-bread'],
        requiredCount: 1,
      },
      {
        id: 'req-r-snack',
        label: 'Buy 1 Snack',
        matchDepartment: 'snacks',
        requiredCount: 1,
      },
      {
        id: 'req-r-bev',
        label: 'Buy 1 Beverage',
        matchDepartment: 'beverages',
        requiredCount: 1,
      },
    ],
  },
};

export const DEFAULT_SHOPPING_MISSION: MissionRequirement[] = MISSION_CATALOG.essentials.requirements;

export interface MissionRequirementStatus extends MissionRequirement {
  currentCount: number;
  completed: boolean;
}

export function evaluateMissionProgress(
  requirements: MissionRequirement[],
  cart: Record<string, CartEntry>,
  maxBudget?: number
): {
  statuses: MissionRequirementStatus[];
  completedCount: number;
  totalCount: number;
  allCompleted: boolean;
  withinBudget: boolean;
  currentSpend: number;
} {
  let currentSpend = 0;
  for (const entry of Object.values(cart)) {
    if (entry.quantity <= 0) continue;
    const totals = computeLockedLineTotals(
      entry.quantity,
      entry.lockedBasePrice,
      entry.lockedEffectiveUnitPrice,
      entry.lockedOfferType
    );
    currentSpend += totals.finalTotal;
  }

  const statuses: MissionRequirementStatus[] = requirements.map((req) => {
    let count = 0;
    for (const entry of Object.values(cart)) {
      if (entry.quantity <= 0) continue;
      if (req.matchDiscountedOnly) {
        if (entry.lockedOfferType !== 'none') {
          count += entry.quantity;
        }
      } else if (req.matchProductIds && req.matchProductIds.includes(entry.productId)) {
        count += entry.quantity;
      } else if (req.matchDepartment) {
        const prod = getProductById(entry.productId);
        if (prod && prod.department === req.matchDepartment) {
          count += entry.quantity;
        }
      }
    }
    return {
      ...req,
      currentCount: Math.min(count, req.requiredCount),
      completed: count >= req.requiredCount,
    };
  });

  const completedCount = statuses.filter((s) => s.completed).length;
  const withinBudget = maxBudget === undefined || currentSpend <= maxBudget;

  return {
    statuses,
    completedCount,
    totalCount: statuses.length,
    allCompleted: statuses.length > 0 && completedCount === statuses.length && withinBudget,
    withinBudget,
    currentSpend,
  };
}
