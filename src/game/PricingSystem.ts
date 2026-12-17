import { OfferType, ProductCatalogItem, ProductOfferRule } from '../state/gameTypes';

export const DEFAULT_OFFER_RULES: Record<string, ProductOfferRule> = {
  'amul-milk-packet': {
    productId: 'amul-milk-packet',
    offerType: 'none',
    discountPercent: 0,
    offerBadge: '',
  },
  'fortune-oil': {
    productId: 'fortune-oil',
    offerType: 'festival',
    discountPercent: 15,
    offerBadge: 'FESTIVAL 15% OFF',
  },
  'india-gate-rice': {
    productId: 'india-gate-rice',
    offerType: 'percent',
    discountPercent: 12,
    offerBadge: '12% OFF',
  },
  'kashmir-apples': {
    productId: 'kashmir-apples',
    offerType: 'percent',
    discountPercent: 20,
    offerBadge: 'FRESH 20% OFF',
  },
  'lays-magic-masala': {
    productId: 'lays-magic-masala',
    offerType: 'bogo',
    discountPercent: 0,
    offerBadge: 'BUY 1 GET 1',
  },
  'parle-g-biscuits': {
    productId: 'parle-g-biscuits',
    offerType: 'bogo',
    discountPercent: 0,
    offerBadge: 'BUY 1 GET 1',
  },
  'surf-excel': {
    productId: 'surf-excel',
    offerType: 'festival',
    discountPercent: 20,
    offerBadge: 'MEGA 20% OFF',
  },
  'chocolate-cake': {
    productId: 'chocolate-cake',
    offerType: 'percent',
    discountPercent: 15,
    offerBadge: 'BAKERY 15% OFF',
  },
  'real-fruit-juice': {
    productId: 'real-fruit-juice',
    offerType: 'percent',
    discountPercent: 10,
    offerBadge: '10% OFF',
  },
  'cadbury-dairy-milk': {
    productId: 'cadbury-dairy-milk',
    offerType: 'festival',
    discountPercent: 18,
    offerBadge: 'FESTIVE 18% OFF',
  },
  'aashirvaad-atta': {
    productId: 'aashirvaad-atta',
    offerType: 'percent',
    discountPercent: 10,
    offerBadge: '10% OFF',
  },
};

export interface EffectivePriceInfo {
  baseMrp: number;
  effectiveUnitPrice: number;
  offerType: OfferType;
  discountPercent: number;
  offerBadge: string;
  hasDiscount: boolean;
}

export function getEffectiveProductPrice(
  product: ProductCatalogItem,
  rules: Record<string, ProductOfferRule>
): EffectivePriceInfo {
  const rule = rules[product.id];
  const baseMrp = rule?.overridePrice && rule.overridePrice > 0 ? rule.overridePrice : product.price;
  const offerType: OfferType = rule?.offerType ?? 'none';
  const discountPercent = rule?.discountPercent ?? 0;

  if (offerType === 'percent' || offerType === 'festival') {
    const pct = Math.max(0, Math.min(75, discountPercent));
    const effective = Math.max(1, Math.round(baseMrp * (1 - pct / 100)));
    return {
      baseMrp,
      effectiveUnitPrice: effective,
      offerType,
      discountPercent: pct,
      offerBadge: rule?.offerBadge || `${pct}% OFF`,
      hasDiscount: pct > 0,
    };
  }

  if (offerType === 'bogo') {
    return {
      baseMrp,
      effectiveUnitPrice: baseMrp,
      offerType: 'bogo',
      discountPercent: 0,
      offerBadge: rule?.offerBadge || 'BUY 1 GET 1',
      hasDiscount: true,
    };
  }

  return {
    baseMrp,
    effectiveUnitPrice: baseMrp,
    offerType: 'none',
    discountPercent: 0,
    offerBadge: '',
    hasDiscount: false,
  };
}

/**
 * Computes line total from locked cart pricing (supports BOGO: every 2nd unit is free).
 */
export function computeLockedLineTotals(
  quantity: number,
  lockedBasePrice: number,
  lockedEffectiveUnitPrice: number,
  lockedOfferType: OfferType
): { originalTotal: number; finalTotal: number; savings: number } {
  const originalTotal = lockedBasePrice * quantity;
  if (lockedOfferType === 'bogo') {
    const paidQty = Math.ceil(quantity / 2);
    const finalTotal = lockedEffectiveUnitPrice * paidQty;
    return {
      originalTotal,
      finalTotal,
      savings: Math.max(0, originalTotal - finalTotal),
    };
  }
  const finalTotal = lockedEffectiveUnitPrice * quantity;
  return {
    originalTotal,
    finalTotal,
    savings: Math.max(0, originalTotal - finalTotal),
  };
}
