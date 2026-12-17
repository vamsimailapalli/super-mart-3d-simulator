import { CartEntry, ProductCatalogItem } from '../state/gameTypes';
import { getProductById } from './ProductInventory';
import { computeLockedLineTotals } from './PricingSystem';
import { TROLLEY_OFFSETS } from './storeLayout';

export interface CartSummary {
  itemCount: number;
  uniqueCount: number;
  totalWeightKg: number;
  capacityPercent: number;
  originalSubtotal: number;
  offerSavings: number;
  subtotal: number;
  loyaltyDiscount: number;
  gst: number;
  grandTotal: number;
}

export function calculateCartSummary(
  cart: Record<string, CartEntry>,
  loyaltyDiscountInr = 0
): CartSummary {
  let itemCount = 0;
  let uniqueCount = 0;
  let totalWeightKg = 0;
  let originalSubtotal = 0;
  let subtotal = 0;
  let offerSavings = 0;

  for (const entry of Object.values(cart)) {
    if (entry.quantity <= 0) continue;
    uniqueCount += 1;
    itemCount += entry.quantity;
    const product = getProductById(entry.productId);
    if (product) {
      totalWeightKg += product.weightKg * entry.quantity;
    }
    const line = computeLockedLineTotals(
      entry.quantity,
      entry.lockedBasePrice,
      entry.lockedEffectiveUnitPrice,
      entry.lockedOfferType
    );
    originalSubtotal += line.originalTotal;
    subtotal += line.finalTotal;
    offerSavings += line.savings;
  }

  const loyaltyDiscount = Math.min(subtotal, Math.max(0, loyaltyDiscountInr));
  const taxable = Math.max(0, subtotal - loyaltyDiscount);
  const gst = Math.round(taxable * 0.05);
  const grandTotal = taxable + gst;
  const capacityPercent = Math.min(100, Math.round((itemCount / TROLLEY_OFFSETS.maxCapacityItems) * 100));

  return {
    itemCount,
    uniqueCount,
    totalWeightKg: Number(totalWeightKg.toFixed(2)),
    capacityPercent,
    originalSubtotal,
    offerSavings,
    subtotal,
    loyaltyDiscount,
    gst,
    grandTotal,
  };
}

export function getCartLineItems(cart: Record<string, CartEntry>): Array<{
  product: ProductCatalogItem;
  quantity: number;
  unitPrice: number;
  originalLineTotal: number;
  lineTotal: number;
  offerBadge: string;
}> {
  return Object.values(cart)
    .filter((e) => e.quantity > 0)
    .map((e) => {
      const product = getProductById(e.productId);
      if (!product) return null;
      const line = computeLockedLineTotals(
        e.quantity,
        e.lockedBasePrice,
        e.lockedEffectiveUnitPrice,
        e.lockedOfferType
      );
      return {
        product,
        quantity: e.quantity,
        unitPrice: e.lockedEffectiveUnitPrice,
        originalLineTotal: line.originalTotal,
        lineTotal: line.finalTotal,
        offerBadge: e.lockedOfferBadge,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
}
