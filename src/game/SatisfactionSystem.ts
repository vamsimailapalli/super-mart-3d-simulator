import { SatisfactionMetrics, ShelfProductInstance } from '../state/gameTypes';

export function computeCustomerSatisfaction(params: {
  shelves: ShelfProductInstance[];
  queueLength: number;
  cleanlinessBoost: number;
  staffAssistBoost: number;
  shelfRefillBoost: number;
}): SatisfactionMetrics {
  const { shelves, queueLength, cleanlinessBoost, staffAssistBoost, shelfRefillBoost } = params;

  const totalShelves = Math.max(1, shelves.length);
  const stockedValid = shelves.filter((s) => s.stock > 0 && s.expiryStatus !== 'expired').length;
  const expiredCount = shelves.filter((s) => s.expiryStatus === 'expired').length;
  const emptyCount = shelves.filter((s) => s.stock === 0).length;

  const productAvailability = Math.round(
    Math.min(100, Math.max(40, (stockedValid / totalShelves) * 100 - expiredCount * 5))
  );
  const shelfOrganization = Math.round(
    Math.min(100, Math.max(50, 86 + shelfRefillBoost - emptyCount * 4 - expiredCount * 6))
  );
  const checkoutSpeed = Math.round(Math.min(100, Math.max(45, 96 - queueLength * 9)));
  const storeCleanliness = Math.round(Math.min(100, Math.max(60, 88 + cleanlinessBoost)));
  const staffAssistance = Math.round(Math.min(100, Math.max(65, 89 + staffAssistBoost)));

  const overallScore = Math.round(
    (productAvailability + shelfOrganization + checkoutSpeed + storeCleanliness + staffAssistance) / 5
  );

  const feedbackLog: SatisfactionMetrics['feedbackLog'] = [];

  if (expiredCount > 0) {
    feedbackLog.push({
      id: 'fb-exp',
      text: `${expiredCount} shelf batch flagged expired — dispatch staff to remove.`,
      tone: 'warning',
    });
  }
  if (emptyCount > 0) {
    feedbackLog.push({
      id: 'fb-empty',
      text: `${emptyCount} rack needs restocking from storage.`,
      tone: 'warning',
    });
  }
  if (queueLength >= 3) {
    feedbackLog.push({
      id: 'fb-queue',
      text: 'Customers notice busy checkout queues — Self-Checkout helps speed up billing!',
      tone: 'warning',
    });
  }
  if (overallScore >= 85) {
    feedbackLog.push({
      id: 'fb-happy',
      text: 'Shoppers love the clean aisles, fresh produce, and active Indian grocery deals!',
      tone: 'positive',
    });
  }
  if (cleanlinessBoost > 2) {
    feedbackLog.push({
      id: 'fb-clean',
      text: 'Customers appreciate the spotless polished floors.',
      tone: 'positive',
    });
  }

  return {
    overallScore,
    productAvailability,
    shelfOrganization,
    checkoutSpeed,
    storeCleanliness,
    staffAssistance,
    feedbackLog,
  };
}
