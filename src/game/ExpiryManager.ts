import { ExpiryStatus, ShelfProductInstance } from '../state/gameTypes';

function formatIsoDate(date: Date): string {
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function computeExpiryStatus(daysUntilExpiry: number): ExpiryStatus {
  if (daysUntilExpiry <= 0) return 'expired';
  if (daysUntilExpiry <= 5) return 'nearing_expiry';
  return 'fresh';
}

export function createBatchDates(daysUntilExpiry: number): {
  mfgDate: string;
  expiryDate: string;
  daysUntilExpiry: number;
  expiryStatus: ExpiryStatus;
} {
  const now = new Date();
  const mfg = new Date(now.getTime() - 25 * 86400000);
  const exp = new Date(now.getTime() + daysUntilExpiry * 86400000);
  return {
    mfgDate: formatIsoDate(mfg),
    expiryDate: formatIsoDate(exp),
    daysUntilExpiry,
    expiryStatus: computeExpiryStatus(daysUntilExpiry),
  };
}

export function summarizeExpiryInventory(shelves: ShelfProductInstance[]) {
  let freshCount = 0;
  let nearingCount = 0;
  let expiredCount = 0;
  let lowStockCount = 0;

  for (const s of shelves) {
    if (s.expiryStatus === 'expired') expiredCount += 1;
    else if (s.expiryStatus === 'nearing_expiry') nearingCount += 1;
    else freshCount += 1;
    if (s.stock <= 4) lowStockCount += 1;
  }

  return { freshCount, nearingCount, expiredCount, lowStockCount };
}
