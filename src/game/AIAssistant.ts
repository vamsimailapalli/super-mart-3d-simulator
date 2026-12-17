import { MissionDefinition, ProductCatalogItem, ProductOfferRule, ShelfProductInstance } from '../state/gameTypes';
import { PRODUCT_CATALOG } from './ProductInventory';
import { getEffectiveProductPrice } from './PricingSystem';

export interface AssistantReply {
  text: string;
  matchedProducts: Array<{
    product: ProductCatalogItem;
    effectivePrice: number;
    offerBadge: string;
    shelfId?: string;
    position?: [number, number, number];
  }>;
}

const DEPARTMENT_HINTS: Record<string, string> = {
  produce: 'Front-Left Wing (Wooden Produce Islands)',
  dairy: 'West Wall Refrigerated Chillers (Left Side)',
  meat: 'North-West Chilled Deli & Meat Counter',
  frozen: 'North-West Glass-Top Chest Freezers',
  grains: 'Aisle 1 West (Rice, Atta, Dal & Staples)',
  cooking: 'Aisle 1 East & Aisle 2 West (Oils, Spices & Sauces)',
  snacks: 'Aisle 2 East & Aisle 3 West (Biscuits, Chips & Chocolates)',
  beverages: 'Aisle 3 East & East Wall Beverage Coolers',
  household: 'Aisle 4 (Soaps, Detergents & Cleaning)',
  bakery: 'Front-Right Wing (Artisan Bakery Display)',
};

export function queryAIAssistant(
  queryRaw: string,
  shelves: ShelfProductInstance[],
  offerRules: Record<string, ProductOfferRule>,
  activeMission?: MissionDefinition
): AssistantReply {
  const q = queryRaw.trim().toLowerCase();

  const findShelfForProduct = (productId: string) =>
    shelves.find((s) => s.productId === productId && s.stock > 0 && s.expiryStatus !== 'expired');

  const enrichProduct = (p: ProductCatalogItem) => {
    const eff = getEffectiveProductPrice(p, offerRules);
    const sh = findShelfForProduct(p.id);
    return {
      product: p,
      effectivePrice: eff.effectiveUnitPrice,
      offerBadge: eff.offerBadge,
      shelfId: sh?.instanceId,
      position: sh?.position,
    };
  };

  // 1. Budget query (e.g. "under ₹100", "below 50", "cheap")
  const underMatch = q.match(/(?:under|below|less than|within|max)\s*₹?\s*(\d+)/i);
  if (underMatch || q.includes('budget') || q.includes('cheap')) {
    const cap = underMatch ? parseInt(underMatch[1], 10) : 100;
    const list = PRODUCT_CATALOG.map(enrichProduct)
      .filter((x) => x.effectivePrice <= cap && x.shelfId)
      .sort((a, b) => a.effectivePrice - b.effectivePrice)
      .slice(0, 6);

    return {
      text:
        list.length > 0
          ? `Here are top fresh products currently available under ₹${cap}. Click "Guide Me" on any item to highlight its aisle!`
          : `No active in-stock products found under ₹${cap}. Try ₹150 or higher.`,
      matchedProducts: list,
    };
  }

  // 2. Discounts / offers query
  if (q.includes('discount') || q.includes('offer') || q.includes('deal') || q.includes('sale') || q.includes('festival')) {
    const deals = PRODUCT_CATALOG.map(enrichProduct)
      .filter((x) => Boolean(x.offerBadge) && x.shelfId)
      .slice(0, 6);
    return {
      text:
        deals.length > 0
          ? `We have ${deals.length} active festival & discount offers right now! Here are the best savings:`
          : 'No active promotional offers at this moment.',
      matchedProducts: deals,
    };
  }

  // 3. Mission explanation query
  if (q.includes('mission') || q.includes('list') || q.includes('objective') || q.includes('challenge')) {
    if (activeMission) {
      return {
        text: `Active Challenge — ${activeMission.title}: ${activeMission.description} Reward: +${activeMission.rewardPoints} loyalty points & ${activeMission.rewardScore} pts.`,
        matchedProducts: [],
      };
    }
    return {
      text: 'You are in Free Shopping Mode! Explore all 10 departments or switch missions from the Main Menu.',
      matchedProducts: [],
    };
  }

  // 4. Checkout / loyalty help
  if (q.includes('checkout') || q.includes('bill') || q.includes('pay') || q.includes('self')) {
    return {
      text: 'You can bill your items either at Traditional Cashier Lane 1 (front-center) or at the Express Self-Checkout Kiosks on the front-left of the billing area!',
      matchedProducts: [],
    };
  }
  if (q.includes('loyalty') || q.includes('point') || q.includes('card')) {
    return {
      text: 'Every ₹100 spent earns 5 Loyalty Reward Points. Once you reach 100 points, redeem them at checkout for an instant ₹20 discount!',
      matchedProducts: [],
    };
  }

  // 5. Product & Department search
  const tokens = q
    .replace(/[^\w\s₹]/g, ' ')
    .replace(/\b(where|can|i|find|is|are|the|buy|get|show|me|price|of|please|recommend|suggest)\b/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const scored = PRODUCT_CATALOG.map((p) => {
    const hay = `${p.name} ${p.brand} ${p.department} ${p.departmentLabel} ${p.labelText}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 2;
      if (p.name.toLowerCase().includes(tok)) score += 3;
    }
    return { p, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => enrichProduct(x.p));

  if (scored.length > 0) {
    const top = scored[0];
    const hint = DEPARTMENT_HINTS[top.product.department] || top.product.departmentLabel;
    return {
      text: `${top.product.name} (${top.product.unit}) is ₹${top.effectivePrice}${
        top.offerBadge ? ` [${top.offerBadge}]` : ''
      }. Find it in ${hint}. Click "Guide Me" to highlight it in 3D!`,
      matchedProducts: scored,
    };
  }

  return {
    text: 'I can help locate any product (e.g. "Where is milk?", "Where is cooking oil?"), find items "under ₹100", list "active discounts", or explain missions!',
    matchedProducts: [],
  };
}
