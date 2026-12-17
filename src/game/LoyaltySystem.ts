import { LoyaltyProfile, LoyaltyTier, PurchaseHistoryRecord } from '../state/gameTypes';

const STORAGE_KEY = 'supermart_loyalty_v1';

export function computeLoyaltyTier(lifetimeSpent: number): LoyaltyTier {
  if (lifetimeSpent >= 5000) return 'Platinum';
  if (lifetimeSpent >= 1500) return 'Gold';
  return 'Silver';
}

export function calculateEarnedPoints(grandTotal: number): number {
  // Rule: Every ₹100 spent earns 5 reward points
  return Math.floor(grandTotal / 100) * 5;
}

export function getRedeemableDiscount(points: number): { canRedeem: boolean; discountInr: number; pointsCost: number } {
  // Rule: 100 points can be redeemed for ₹20 discount
  if (points >= 100) {
    return { canRedeem: true, discountInr: 20, pointsCost: 100 };
  }
  return { canRedeem: false, discountInr: 0, pointsCost: 100 };
}

export function loadLoyaltyProfile(): LoyaltyProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LoyaltyProfile;
      if (parsed && parsed.memberId) return parsed;
    }
  } catch {
    // Ignore storage errors in private contexts
  }

  const initial: LoyaltyProfile = {
    memberId: 'SM-IND-849201',
    memberName: 'Valued Shopper',
    points: 120, // Starter welcome points so player can try redeeming 100 pts right away or earn more!
    lifetimeSpent: 0,
    tier: 'Silver',
    history: [],
  };
  saveLoyaltyProfile(initial);
  return initial;
}

export function saveLoyaltyProfile(profile: LoyaltyProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues
  }
}

export function applyCompletedPurchaseToLoyalty(
  profile: LoyaltyProfile,
  record: PurchaseHistoryRecord
): LoyaltyProfile {
  const nextPoints = Math.max(0, profile.points - record.pointsRedeemed + record.pointsEarned);
  const nextSpent = profile.lifetimeSpent + record.grandTotal;
  const updated: LoyaltyProfile = {
    ...profile,
    points: nextPoints,
    lifetimeSpent: nextSpent,
    tier: computeLoyaltyTier(nextSpent),
    history: [record, ...profile.history].slice(0, 20),
  };
  saveLoyaltyProfile(updated);
  return updated;
}
