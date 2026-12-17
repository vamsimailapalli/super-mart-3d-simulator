export type QualityPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
export type QualitySetting = 'AUTO' | QualityPreset;

export type GameMode = 'mission' | 'free';

export type MissionId = 'essentials' | 'budget_500' | 'deal_hunter' | 'express_rush';

export type GameScreen = 'loading' | 'menu' | 'playing' | 'paused' | 'checkout' | 'invoice' | 'completed';

export type JourneyStage =
  | 'SHOPPING'
  | 'SHOPPING_COMPLETED'
  | 'CHECKOUT'
  | 'CHECKOUT_COMPLETED'
  | 'PAYMENT_COMPLETED'
  | 'BAG_CREATED'
  | 'WALKING_TO_EXIT'
  | 'EXITED_SUPERMARKET'
  | 'EXITING_SUPERMARKET'
  | 'WALKING_TO_CAR'
  | 'REACHED_CAR'
  | 'ENTERING_CAR'
  | 'CAR_DEPARTING'
  | 'GAME_COMPLETED';

export type CheckoutMethod = 'cashier' | 'self_checkout';

export type CameraViewMode =
  | 'follow'
  | 'wide'
  | 'entrance'
  | 'aisle'
  | 'inspection'
  | 'checkout'
  | 'cinematic_exit';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export type WeatherCondition = 'sunny' | 'cloudy' | 'light_rain' | 'heavy_rain' | 'stormy';

export type OfferType = 'none' | 'percent' | 'bogo' | 'festival';

export type ExpiryStatus = 'fresh' | 'nearing_expiry' | 'expired';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'fastWalk'
  | 'run'
  | 'turnLeft'
  | 'turnRight'
  | 'stop'
  | 'pickUp'
  | 'holdObject'
  | 'pushTrolley'
  | 'pushTrolleyIdle'
  | 'releaseTrolley'
  | 'placeProduct'
  | 'interactCashier'
  | 'celebrate';

export type DepartmentId =
  | 'produce'
  | 'dairy'
  | 'meat'
  | 'grains'
  | 'snacks'
  | 'beverages'
  | 'cooking'
  | 'household'
  | 'bakery'
  | 'frozen';

export type ProductShape =
  | 'pouch'
  | 'bottle'
  | 'carton'
  | 'box'
  | 'bag'
  | 'can'
  | 'jar'
  | 'tub'
  | 'loaf'
  | 'cake'
  | 'fruitRound'
  | 'banana'
  | 'carrot'
  | 'eggCarton'
  | 'tissueRoll'
  | 'chocolate'
  | 'toothpaste'
  | 'toothbrush';

export interface ProductCatalogItem {
  id: string;
  name: string;
  brand: string;
  department: DepartmentId;
  departmentLabel: string;
  unit: string;
  price: number; // Base MRP in INR ₹
  weightKg: number;
  shape: ProductShape;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  labelText: string;
  dimensions: [number, number, number];
  missionCategory?: string;
}

export interface ProductOfferRule {
  productId: string;
  overridePrice?: number;
  offerType: OfferType;
  discountPercent: number; // 0..60
  offerBadge: string;
  expiresInSec?: number;
}

export interface ShelfProductInstance {
  instanceId: string;
  productId: string;
  position: [number, number, number];
  rotationY: number;
  stock: number;
  maxStock: number;
  mfgDate: string;
  expiryDate: string;
  daysUntilExpiry: number;
  expiryStatus: ExpiryStatus;
}

export interface CartEntry {
  productId: string;
  quantity: number;
  placedIds: string[];
  // Locked price snapshot when added so dynamic changes do not alter active cart
  lockedBasePrice: number;
  lockedEffectiveUnitPrice: number;
  lockedOfferType: OfferType;
  lockedOfferBadge: string;
}

export interface MissionRequirement {
  id: string;
  label: string;
  matchProductIds?: string[];
  matchDepartment?: DepartmentId;
  matchDiscountedOnly?: boolean;
  requiredCount: number;
}

export interface MissionDefinition {
  id: MissionId;
  title: string;
  description: string;
  requirements: MissionRequirement[];
  maxBudget?: number;
  timeLimitSec?: number;
  rewardPoints: number;
  rewardScore: number;
}

export interface InvoiceData {
  invoiceNumber: string;
  dateStr: string;
  timeStr: string;
  checkoutMethod: CheckoutMethod;
  items: Array<{
    product: ProductCatalogItem;
    quantity: number;
    unitPrice: number;
    originalLineTotal: number;
    lineTotal: number;
    offerBadge: string;
  }>;
  subtotal: number;
  offerSavings: number;
  loyaltyDiscount: number;
  gst: number;
  grandTotal: number;
  pointsEarned: number;
  pointsRedeemed: number;
  paymentMethod: string;
}

export interface PurchaseHistoryRecord {
  invoiceNumber: string;
  dateStr: string;
  grandTotal: number;
  itemCount: number;
  pointsEarned: number;
  pointsRedeemed: number;
}

export type LoyaltyTier = 'Silver' | 'Gold' | 'Platinum';

export interface LoyaltyProfile {
  memberId: string;
  memberName: string;
  points: number;
  lifetimeSpent: number;
  tier: LoyaltyTier;
  history: PurchaseHistoryRecord[];
}

export interface SecurityIncident {
  id: string;
  timestamp: string;
  cameraName: string;
  message: string;
  severity: 'info' | 'alert';
}

export interface SatisfactionMetrics {
  overallScore: number;
  productAvailability: number;
  shelfOrganization: number;
  checkoutSpeed: number;
  storeCleanliness: number;
  staffAssistance: number;
  feedbackLog: Array<{ id: string; text: string; tone: 'positive' | 'warning' }>;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  color: string;
  position: [number, number, number];
  rotationY: number;
  animState: CharacterAnimState;
  hasTrolley: boolean;
  cartCount: number;
}

export interface InteractionPromptState {
  type: 'trolley' | 'releaseTrolley' | 'product' | 'checkout' | 'self_checkout' | 'exit' | null;
  title: string;
  subtitle?: string;
  priceText?: string;
  badgeText?: string;
  actionKey: string;
  actionLabel: string;
  targetId?: string;
}

export interface ToastNotification {
  id: string;
  title: string;
  detail?: string;
  tone: 'success' | 'info' | 'warning';
}

export interface GameSettings {
  quality: QualityPreset;
  qualitySetting?: QualitySetting;
  resolutionScale: number;
  soundEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  environmentVolume: number;
  voiceAnnouncementsEnabled: boolean;
  cameraSensitivity: number;
  showControlsHint: boolean;
  isFullscreen: boolean;
  autoExitCinematic?: boolean;
}
