import { create } from 'zustand';
import {
  CameraViewMode,
  CartEntry,
  CharacterAnimState,
  ChatMessage,
  CheckoutMethod,
  GameMode,
  GameScreen,
  GameSettings,
  InteractionPromptState,
  InvoiceData,
  JourneyStage,
  LoyaltyProfile,
  MissionId,
  MissionRequirement,
  OfferType,
  ProductOfferRule,
  QualityPreset,
  QualitySetting,
  RemotePlayerState,
  SatisfactionMetrics,
  SecurityIncident,
  ShelfProductInstance,
  TimeOfDay,
  ToastNotification,
  WeatherCondition,
} from '../state/gameTypes';
import { buildInitialShelfInstances, getProductById } from '../game/ProductInventory';
import { evaluateMissionProgress, MISSION_CATALOG } from '../game/MissionManager';
import { PLAYER_SPAWN, TROLLEY_SPAWNS } from '../game/storeLayout';
import { calculateCartSummary, getCartLineItems } from '../game/CartSystem';
import { DEFAULT_OFFER_RULES, getEffectiveProductPrice } from '../game/PricingSystem';
import {
  applyCompletedPurchaseToLoyalty,
  calculateEarnedPoints,
  getRedeemableDiscount,
  loadLoyaltyProfile,
} from '../game/LoyaltySystem';
import { createBatchDates } from '../game/ExpiryManager';
import { computeCustomerSatisfaction } from '../game/SatisfactionSystem';
import { voiceAnnouncements } from '../game/VoiceAnnouncements';
import { cinematicTelemetry, parkingBays, reserveCarForPlayer, resetParkingBay } from '../game/ParkingSystem';
import { gameRefs } from '../game/gameRefs';

export interface TrolleyRuntimeRecord {
  id: string;
  position: [number, number, number];
  rotationY: number;
  grabbedByPlayer: boolean;
  wheelAngle: number;
}

interface GameStoreState {
  screen: GameScreen;
  mode: GameMode;
  activeMissionId: MissionId;
  missionStartTime: number | null;
  missionRemainingSec: number | null;
  score: number;

  loadingProgress: number;
  loadingLabel: string;
  assetsReady: boolean;

  // Player & Animation telemetry
  playerPosition: [number, number, number];
  playerRotationY: number;
  playerAnimState: CharacterAnimState;
  playerSpeed: number;

  // Trolley system
  trolleys: Record<string, TrolleyRuntimeRecord>;
  grabbedTrolleyId: string | null;
  hasEverGrabbedTrolley: boolean;

  // Inventory, Pricing & Expiry
  shelves: ShelfProductInstance[];
  offerRules: Record<string, ProductOfferRule>;
  cart: Record<string, CartEntry>;
  highlightedShelfId: string | null;
  guidedShelfId: string | null;

  // Action animation triggers
  activePickupEffect: {
    productId: string;
    startPos: [number, number, number];
    startedAt: number;
  } | null;

  // Mission & Checkout
  mission: MissionRequirement[];
  checkoutMethod: CheckoutMethod;
  checkoutCompleted: boolean;
  checkoutScanningIndex: number;
  checkoutScannedItems: Array<{ productId: string; quantity: number; price: number }>;
  checkoutPhase: 'idle' | 'positioning' | 'scanning' | 'ready_to_pay' | 'paid';
  redeemLoyaltyPoints: boolean;
  invoice: InvoiceData | null;
  canExitCompleted: boolean;
  journeyStage: JourneyStage;
  sessionStartedAt: number;
  completionTimeSec: number;
  assignedPlayerCarId: string | null;
  playerCarryingBag: boolean;
  playerBagProductIds: string[];
  exitFadeOpacity: number;
  navigationDiagnostic: string | null;

  // Security & CCTV
  securityAlertActive: boolean;
  securityIncidents: SecurityIncident[];
  cctvModalOpen: boolean;

  // Environment: Time & Weather
  timeOfDay: TimeOfDay;
  weather: WeatherCondition;
  autoWeatherCycle: boolean;
  autoDayNightCycle: boolean;
  navDebugEnabled: boolean;

  // Loyalty & Customer Satisfaction
  loyalty: LoyaltyProfile;
  loyaltyModalOpen: boolean;
  satisfaction: SatisfactionMetrics;
  cleanlinessBoost: number;
  staffAssistBoost: number;
  shelfRefillBoost: number;
  managementModalOpen: boolean;

  // AI Assistant
  assistantModalOpen: boolean;

  // Multiplayer
  multiplayerModalOpen: boolean;
  multiplayerConnected: boolean;
  multiplayerStatus: string;
  localPlayerName: string;
  localPlayerId: string | null;
  remotePlayers: Record<string, RemotePlayerState>;
  chatMessages: ChatMessage[];

  // Prompts & Notifications
  prompt: InteractionPromptState;
  toasts: ToastNotification[];

  // Settings & Camera
  settings: GameSettings;
  cameraViewMode: CameraViewMode;
  cartPanelOpen: boolean;
  controlsModalOpen: boolean;

  // Virtual touch inputs
  mobileMove: { x: number; y: number };
  mobileSprint: boolean;

  // Journey / Car Departure Ending Actions
  setJourneyStage: (stage: JourneyStage) => void;
  setPlayerCarryingBag: (carrying: boolean) => void;
  setExitFadeOpacity: (opacity: number) => void;
  setNavigationDiagnostic: (msg: string | null) => void;
  beginPlayerExitSequence: () => boolean;
  completeFinalGameEnding: () => void;

  // Actions
  setScreen: (screen: GameScreen) => void;
  setCameraViewMode: (mode: CameraViewMode) => void;
  cycleCameraViewMode: () => void;
  startGame: (mode: GameMode, missionId?: MissionId) => void;
  restartGame: () => void;
  setLoadingState: (progress: number, label: string, ready?: boolean) => void;
  setPlayerTelemetry: (pos: [number, number, number], rotY: number, anim: CharacterAnimState, speed: number) => void;
  setPlayerAnimState: (anim: CharacterAnimState) => void;
  tickMissionTimer: () => void;

  grabTrolley: (trolleyId: string) => void;
  releaseTrolley: () => void;
  updateTrolleyPose: (trolleyId: string, pos: [number, number, number], rotY: number, wheelAngle: number) => void;

  setHighlightedShelfId: (id: string | null) => void;
  setGuidedShelfId: (id: string | null) => void;
  pickProductFromShelf: (shelfInstanceId: string) => boolean;
  returnProductToStore: (productId: string) => boolean;
  clearActivePickupEffect: () => void;

  // Pricing & Expiry & Employee Actions
  updateProductOffer: (productId: string, offerType: OfferType, discountPercent: number, overridePrice?: number) => void;
  restockShelfByEmployee: (shelfInstanceId: string) => void;
  removeExpiredByEmployee: (shelfInstanceId: string) => void;
  recordEmployeeActionBoost: (kind: 'clean' | 'assist' | 'refill') => void;

  // Security & Environment
  triggerSecurityAlert: (cameraName: string, message: string) => void;
  clearSecurityAlert: () => void;
  setTimeOfDay: (time: TimeOfDay) => void;
  setWeather: (weather: WeatherCondition) => void;
  setAutoWeatherCycle: (enabled: boolean) => void;
  setAutoDayNightCycle: (enabled: boolean) => void;
  setNavDebugEnabled: (enabled: boolean) => void;

  setPrompt: (prompt: InteractionPromptState) => void;
  pushToast: (title: string, detail?: string, tone?: ToastNotification['tone']) => void;
  dismissToast: (id: string) => void;

  startCheckoutSequence: (method?: CheckoutMethod) => void;
  advanceCheckoutScan: () => void;
  setRedeemLoyaltyPoints: (redeem: boolean) => void;
  completeDemoPayment: (method: string) => void;
  finishExitStore: () => void;

  // UI Modal Toggles
  setCartPanelOpen: (open: boolean) => void;
  setControlsModalOpen: (open: boolean) => void;
  setCCTVModalOpen: (open: boolean) => void;
  setLoyaltyModalOpen: (open: boolean) => void;
  setManagementModalOpen: (open: boolean) => void;
  setAssistantModalOpen: (open: boolean) => void;
  setMultiplayerModalOpen: (open: boolean) => void;

  // Multiplayer actions
  setMultiplayerConnection: (connected: boolean, status: string, localId?: string | null) => void;
  setLocalPlayerName: (name: string) => void;
  setRemotePlayers: (players: Record<string, RemotePlayerState>) => void;
  addChatMessage: (msg: ChatMessage) => void;

  updateSettings: (partial: Partial<GameSettings>) => void;
  setQualityPreset: (quality: QualitySetting, resolvedAutoPreset?: QualityPreset) => void;
  setMobileMove: (x: number, y: number) => void;
  setMobileSprint: (sprint: boolean) => void;
}

function createInitialTrolleys(): Record<string, TrolleyRuntimeRecord> {
  const map: Record<string, TrolleyRuntimeRecord> = {};
  for (const spec of TROLLEY_SPAWNS) {
    map[spec.id] = {
      id: spec.id,
      position: [...spec.position],
      rotationY: spec.rotationY,
      grabbedByPlayer: false,
      wheelAngle: 0,
    };
  }
  return map;
}

let placedCounter = 0;

function recomputeSatisfaction(state: {
  shelves: ShelfProductInstance[];
  cleanlinessBoost: number;
  staffAssistBoost: number;
  shelfRefillBoost: number;
}): SatisfactionMetrics {
  return computeCustomerSatisfaction({
    shelves: state.shelves,
    queueLength: 2,
    cleanlinessBoost: state.cleanlinessBoost,
    staffAssistBoost: state.staffAssistBoost,
    shelfRefillBoost: state.shelfRefillBoost,
  });
}

const initialShelves = buildInitialShelfInstances();

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'loading',
  mode: 'mission',
  activeMissionId: 'essentials',
  missionStartTime: null,
  missionRemainingSec: null,
  score: 0,

  loadingProgress: 10,
  loadingLabel: 'Initializing 3D Engine...',
  assetsReady: false,

  playerPosition: [...PLAYER_SPAWN.position],
  playerRotationY: PLAYER_SPAWN.rotationY,
  playerAnimState: 'idle',
  playerSpeed: 0,

  trolleys: createInitialTrolleys(),
  grabbedTrolleyId: null,
  hasEverGrabbedTrolley: false,

  shelves: initialShelves,
  offerRules: { ...DEFAULT_OFFER_RULES },
  cart: {},
  highlightedShelfId: null,
  guidedShelfId: null,
  activePickupEffect: null,

  mission: MISSION_CATALOG.essentials.requirements,
  checkoutMethod: 'cashier',
  checkoutCompleted: false,
  checkoutScanningIndex: 0,
  checkoutScannedItems: [],
  checkoutPhase: 'idle',
  redeemLoyaltyPoints: false,
  invoice: null,
  canExitCompleted: false,
  journeyStage: 'SHOPPING',
  sessionStartedAt: Date.now(),
  completionTimeSec: 0,
  assignedPlayerCarId: null,
  playerCarryingBag: false,
  playerBagProductIds: [],
  exitFadeOpacity: 0,
  navigationDiagnostic: null,

  securityAlertActive: false,
  securityIncidents: [
    {
      id: 'sec-init',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      cameraName: 'CAM-01 Entrance',
      message: 'EAS Security System armed & monitoring all 4 store sectors.',
      severity: 'info',
    },
  ],
  cctvModalOpen: false,

  timeOfDay: 'afternoon',
  weather: 'sunny',
  autoWeatherCycle: true,
  autoDayNightCycle: false,
  navDebugEnabled: false,

  loyalty: loadLoyaltyProfile(),
  loyaltyModalOpen: false,
  cleanlinessBoost: 2,
  staffAssistBoost: 2,
  shelfRefillBoost: 2,
  satisfaction: recomputeSatisfaction({
    shelves: initialShelves,
    cleanlinessBoost: 2,
    staffAssistBoost: 2,
    shelfRefillBoost: 2,
  }),
  managementModalOpen: false,

  assistantModalOpen: false,

  multiplayerModalOpen: false,
  multiplayerConnected: false,
  multiplayerStatus: 'Offline (Singleplayer)',
  localPlayerName: `Shopper-${Math.floor(100 + Math.random() * 899)}`,
  localPlayerId: null,
  remotePlayers: {},
  chatMessages: [],

  prompt: { type: null, title: '', actionKey: '', actionLabel: '' },
  toasts: [],

  settings: {
    quality: 'HIGH',
    qualitySetting: 'AUTO',
    resolutionScale: 1.0,
    soundEnabled: true,
    sfxVolume: 0.75,
    musicVolume: 0.35,
    environmentVolume: 0.55,
    voiceAnnouncementsEnabled: true,
    cameraSensitivity: 1.0,
    showControlsHint: true,
    isFullscreen: false,
    autoExitCinematic: false,
  },
  cameraViewMode: 'follow',
  cartPanelOpen: false,
  controlsModalOpen: false,

  mobileMove: { x: 0, y: 0 },
  mobileSprint: false,

  setScreen: (screen) => set({ screen }),
  setCameraViewMode: (cameraViewMode) => set({ cameraViewMode }),
  cycleCameraViewMode: () =>
    set((s) => {
      const order: CameraViewMode[] = ['follow', 'aisle', 'wide', 'entrance', 'inspection', 'checkout'];
      const idx = (order.indexOf(s.cameraViewMode) + 1) % order.length;
      return { cameraViewMode: order[idx] };
    }),

  startGame: (mode, missionId = 'essentials') => {
    const state = get();
    const mDef = MISSION_CATALOG[missionId] ?? MISSION_CATALOG.essentials;
    set({
      mode,
      activeMissionId: missionId,
      mission: mDef.requirements,
      missionStartTime: mDef.timeLimitSec ? Date.now() : null,
      missionRemainingSec: mDef.timeLimitSec ?? null,
      sessionStartedAt: Date.now(),
      completionTimeSec: 0,
      journeyStage: 'SHOPPING',
      assignedPlayerCarId: null,
      playerCarryingBag: false,
      playerBagProductIds: [],
      exitFadeOpacity: 0,
      navigationDiagnostic: null,
      screen: 'playing',
      cartPanelOpen: false,
      controlsModalOpen: false,
    });
    const announcement =
      mode === 'mission'
        ? `Welcome to SUPER MART! ${mDef.title} started.`
        : 'Welcome to SUPER MART! Enjoy free shopping across all ten departments.';
    state.pushToast(
      mode === 'mission' ? mDef.title : 'Free Shopping Mode',
      mode === 'mission' ? mDef.description : 'Explore all departments freely at your own pace.',
      'info'
    );
    voiceAnnouncements.announce(announcement, true);
  },

  restartGame: () => {
    const freshShelves = buildInitialShelfInstances();
    const state = get();
    const mDef = MISSION_CATALOG[state.activeMissionId] ?? MISSION_CATALOG.essentials;
    parkingBays.forEach(resetParkingBay);
    cinematicTelemetry.active = false;
    cinematicTelemetry.npcId = null;
    cinematicTelemetry.bayId = null;
    set({
      screen: 'playing',
      playerPosition: [...PLAYER_SPAWN.position],
      playerRotationY: PLAYER_SPAWN.rotationY,
      playerAnimState: 'idle',
      playerSpeed: 0,
      trolleys: createInitialTrolleys(),
      grabbedTrolleyId: null,
      hasEverGrabbedTrolley: false,
      shelves: freshShelves,
      cart: {},
      highlightedShelfId: null,
      guidedShelfId: null,
      activePickupEffect: null,
      missionStartTime: state.mode === 'mission' && mDef.timeLimitSec ? Date.now() : null,
      missionRemainingSec: state.mode === 'mission' && mDef.timeLimitSec ? mDef.timeLimitSec : null,
      checkoutCompleted: false,
      checkoutScanningIndex: 0,
      checkoutScannedItems: [],
      checkoutPhase: 'idle',
      redeemLoyaltyPoints: false,
      invoice: null,
      canExitCompleted: false,
      journeyStage: 'SHOPPING',
      sessionStartedAt: Date.now(),
      completionTimeSec: 0,
      assignedPlayerCarId: null,
      playerCarryingBag: false,
      playerBagProductIds: [],
      exitFadeOpacity: 0,
      navigationDiagnostic: null,
      securityAlertActive: false,
      cartPanelOpen: false,
      satisfaction: recomputeSatisfaction({
        shelves: freshShelves,
        cleanlinessBoost: 2,
        staffAssistBoost: 2,
        shelfRefillBoost: 2,
      }),
      prompt: { type: null, title: '', actionKey: '', actionLabel: '' },
    });
  },

  setLoadingState: (loadingProgress, loadingLabel, ready) =>
    set((s) => ({
      loadingProgress,
      loadingLabel,
      assetsReady: ready ?? s.assetsReady,
      screen: ready && s.screen === 'loading' ? 'menu' : s.screen,
    })),

  setPlayerTelemetry: (playerPosition, playerRotationY, playerAnimState, playerSpeed) =>
    set({ playerPosition, playerRotationY, playerAnimState, playerSpeed }),

  setPlayerAnimState: (playerAnimState) => set({ playerAnimState }),

  tickMissionTimer: () => {
    const state = get();
    if (
      state.screen !== 'playing' ||
      state.mode !== 'mission' ||
      !state.missionStartTime ||
      state.checkoutCompleted
    ) {
      return;
    }
    const mDef = MISSION_CATALOG[state.activeMissionId];
    if (!mDef?.timeLimitSec) return;
    const elapsedSec = Math.floor((Date.now() - state.missionStartTime) / 1000);
    const rem = Math.max(0, mDef.timeLimitSec - elapsedSec);
    if (rem !== state.missionRemainingSec) {
      set({ missionRemainingSec: rem });
      if (rem === 0) {
        state.pushToast('Time Up!', 'Express Rush timer expired — finish checkout or restart!', 'warning');
      }
    }
  },

  grabTrolley: (trolleyId) => {
    const state = get();
    const target = state.trolleys[trolleyId];
    if (!target || target.grabbedByPlayer) return;
    set((s) => ({
      grabbedTrolleyId: trolleyId,
      hasEverGrabbedTrolley: true,
      playerAnimState: 'pushTrolleyIdle',
      trolleys: {
        ...s.trolleys,
        [trolleyId]: { ...s.trolleys[trolleyId], grabbedByPlayer: true },
      },
    }));
    state.pushToast('Trolley Grabbed', 'Walk with WASD to push. Press F anytime to release.', 'success');
  },

  releaseTrolley: () => {
    const state = get();
    const id = state.grabbedTrolleyId;
    if (!id) return;
    set((s) => ({
      grabbedTrolleyId: null,
      playerAnimState: 'releaseTrolley',
      trolleys: {
        ...s.trolleys,
        [id]: { ...s.trolleys[id], grabbedByPlayer: false },
      },
    }));
    state.pushToast('Trolley Released', 'You can pick it back up anytime with F.', 'info');
  },

  updateTrolleyPose: (trolleyId, position, rotationY, wheelAngle) =>
    set((s) => {
      const existing = s.trolleys[trolleyId];
      if (!existing) return s;
      return {
        trolleys: {
          ...s.trolleys,
          [trolleyId]: { ...existing, position, rotationY, wheelAngle },
        },
      };
    }),

  setHighlightedShelfId: (highlightedShelfId) =>
    set((s) => (s.highlightedShelfId === highlightedShelfId ? s : { highlightedShelfId })),
  setGuidedShelfId: (guidedShelfId) =>
    set((s) => (s.guidedShelfId === guidedShelfId ? s : { guidedShelfId })),

  pickProductFromShelf: (shelfInstanceId) => {
    const state = get();
    const shelfIndex = state.shelves.findIndex((sh) => sh.instanceId === shelfInstanceId);
    if (shelfIndex === -1) return false;

    const shelf = state.shelves[shelfIndex];
    if (shelf.expiryStatus === 'expired') {
      state.pushToast(
        'Expired Product Blocked',
        'Employee alerted to remove expired batch from shelf.',
        'warning'
      );
      return false;
    }

    if (shelf.stock <= 0) {
      state.pushToast('Out of Stock', 'Store employee notified to refill this shelf.', 'warning');
      return false;
    }

    const product = getProductById(shelf.productId);
    if (!product) return false;

    if (!state.grabbedTrolleyId) {
      state.pushToast(
        'Grab a Shopping Trolley First!',
        'Approach a trolley near the entrance and press F to push it.',
        'warning'
      );
      return false;
    }

    const priceInfo = getEffectiveProductPrice(product, state.offerRules);

    const updatedShelves = [...state.shelves];
    updatedShelves[shelfIndex] = { ...shelf, stock: shelf.stock - 1 };

    const existingCart = state.cart[product.id];
    placedCounter += 1;
    const placedUid = `${product.id}-item-${placedCounter}`;
    const updatedEntry: CartEntry = existingCart
      ? {
          ...existingCart,
          quantity: existingCart.quantity + 1,
          placedIds: [...existingCart.placedIds, placedUid],
        }
      : {
          productId: product.id,
          quantity: 1,
          placedIds: [placedUid],
          lockedBasePrice: priceInfo.baseMrp,
          lockedEffectiveUnitPrice: priceInfo.effectiveUnitPrice,
          lockedOfferType: priceInfo.offerType,
          lockedOfferBadge: priceInfo.offerBadge,
        };

    const nextCart = { ...state.cart, [product.id]: updatedEntry };
    const nextGuided = state.guidedShelfId === shelf.instanceId ? null : state.guidedShelfId;

    set({
      shelves: updatedShelves,
      cart: nextCart,
      guidedShelfId: nextGuided,
      playerAnimState: 'pickUp',
      activePickupEffect: {
        productId: product.id,
        startPos: [...shelf.position],
        startedAt: performance.now(),
      },
      satisfaction: recomputeSatisfaction({
        shelves: updatedShelves,
        cleanlinessBoost: state.cleanlinessBoost,
        staffAssistBoost: state.staffAssistBoost,
        shelfRefillBoost: state.shelfRefillBoost,
      }),
    });

    state.pushToast(
      `Added ${product.name}`,
      `₹${priceInfo.effectiveUnitPrice}${priceInfo.offerBadge ? ` (${priceInfo.offerBadge})` : ''} • Placed inside trolley`,
      'success'
    );

    if (state.mode === 'mission') {
      const mDef = MISSION_CATALOG[state.activeMissionId];
      const before = evaluateMissionProgress(state.mission, state.cart, mDef.maxBudget);
      const after = evaluateMissionProgress(state.mission, nextCart, mDef.maxBudget);
      if (!before.allCompleted && after.allCompleted) {
        set({ journeyStage: 'SHOPPING_COMPLETED' });
        state.pushToast(
          'Shopping List Complete!',
          'Proceed to Cashier Lane 1 or Self-Checkout to complete billing.',
          'success'
        );
        voiceAnnouncements.announce('Your shopping checklist is complete! Please proceed to billing.');
      } else if (mDef.maxBudget && !after.withinBudget) {
        state.pushToast(
          'Budget Exceeded!',
          `Current cart ₹${after.currentSpend} exceeds ₹${mDef.maxBudget} mission limit. Remove items in Cart.`,
          'warning'
        );
      }
    }

    return true;
  },

  returnProductToStore: (productId) => {
    const state = get();
    const existing = state.cart[productId];
    if (!existing || existing.quantity <= 0) return false;

    const nextCart = { ...state.cart };
    if (existing.quantity === 1) {
      delete nextCart[productId];
    } else {
      nextCart[productId] = {
        ...existing,
        quantity: existing.quantity - 1,
        placedIds: existing.placedIds.slice(0, -1),
      };
    }

    const shelfIdx = state.shelves.findIndex((sh) => sh.productId === productId);
    const updatedShelves = [...state.shelves];
    if (shelfIdx !== -1) {
      updatedShelves[shelfIdx] = {
        ...updatedShelves[shelfIdx],
        stock: Math.min(updatedShelves[shelfIdx].maxStock, updatedShelves[shelfIdx].stock + 1),
      };
    }

    const product = getProductById(productId);
    set({
      cart: nextCart,
      shelves: updatedShelves,
      satisfaction: recomputeSatisfaction({
        shelves: updatedShelves,
        cleanlinessBoost: state.cleanlinessBoost,
        staffAssistBoost: state.staffAssistBoost,
        shelfRefillBoost: state.shelfRefillBoost,
      }),
    });
    if (product) {
      state.pushToast(`Removed ${product.name}`, 'Item returned from trolley to shelf', 'info');
    }
    return true;
  },

  clearActivePickupEffect: () => set({ activePickupEffect: null }),

  updateProductOffer: (productId, offerType, discountPercent, overridePrice) =>
    set((s) => {
      const badge =
        offerType === 'bogo'
          ? 'BUY 1 GET 1'
          : offerType === 'festival'
            ? `FESTIVAL ${discountPercent}% OFF`
            : offerType === 'percent' && discountPercent > 0
              ? `${discountPercent}% OFF`
              : '';
      return {
        offerRules: {
          ...s.offerRules,
          [productId]: {
            productId,
            offerType,
            discountPercent,
            overridePrice,
            offerBadge: badge,
          },
        },
      };
    }),

  restockShelfByEmployee: (shelfInstanceId) =>
    set((s) => {
      const updated = s.shelves.map((sh) =>
        sh.instanceId === shelfInstanceId ? { ...sh, stock: sh.maxStock } : sh
      );
      const nextBoost = Math.min(10, s.shelfRefillBoost + 2);
      return {
        shelves: updated,
        shelfRefillBoost: nextBoost,
        satisfaction: recomputeSatisfaction({
          shelves: updated,
          cleanlinessBoost: s.cleanlinessBoost,
          staffAssistBoost: s.staffAssistBoost,
          shelfRefillBoost: nextBoost,
        }),
      };
    }),

  removeExpiredByEmployee: (shelfInstanceId) =>
    set((s) => {
      const freshBatch = createBatchDates(45);
      const updated = s.shelves.map((sh) =>
        sh.instanceId === shelfInstanceId ? { ...sh, ...freshBatch, stock: sh.maxStock } : sh
      );
      const nextBoost = Math.min(10, s.shelfRefillBoost + 2);
      return {
        shelves: updated,
        shelfRefillBoost: nextBoost,
        satisfaction: recomputeSatisfaction({
          shelves: updated,
          cleanlinessBoost: s.cleanlinessBoost,
          staffAssistBoost: s.staffAssistBoost,
          shelfRefillBoost: nextBoost,
        }),
      };
    }),

  recordEmployeeActionBoost: (kind) =>
    set((s) => {
      const cleanlinessBoost = kind === 'clean' ? Math.min(10, s.cleanlinessBoost + 1) : s.cleanlinessBoost;
      const staffAssistBoost = kind === 'assist' ? Math.min(10, s.staffAssistBoost + 1) : s.staffAssistBoost;
      const shelfRefillBoost = kind === 'refill' ? Math.min(10, s.shelfRefillBoost + 1) : s.shelfRefillBoost;
      return {
        cleanlinessBoost,
        staffAssistBoost,
        shelfRefillBoost,
        satisfaction: recomputeSatisfaction({
          shelves: s.shelves,
          cleanlinessBoost,
          staffAssistBoost,
          shelfRefillBoost,
        }),
      };
    }),

  triggerSecurityAlert: (cameraName, message) =>
    set((s) => {
      const incident: SecurityIncident = {
        id: `sec-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        cameraName,
        message,
        severity: 'alert',
      };
      return {
        securityAlertActive: true,
        securityIncidents: [incident, ...s.securityIncidents].slice(0, 15),
      };
    }),

  clearSecurityAlert: () => set({ securityAlertActive: false }),

  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  setWeather: (weather) => set({ weather }),
  setAutoWeatherCycle: (autoWeatherCycle) => set({ autoWeatherCycle }),
  setAutoDayNightCycle: (autoDayNightCycle) => set({ autoDayNightCycle }),
  setNavDebugEnabled: (navDebugEnabled) => set({ navDebugEnabled }),

  setPrompt: (prompt) =>
    set((s) => {
      if (
        s.prompt.type === prompt.type &&
        s.prompt.targetId === prompt.targetId &&
        s.prompt.title === prompt.title
      ) {
        return s;
      }
      return { prompt };
    }),

  pushToast: (title, detail, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({
      toasts: [...s.toasts.slice(-3), { id, title, detail, tone }],
    }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3600);
  },

  dismissToast: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),

  startCheckoutSequence: (method = 'cashier') => {
    const state = get();
    const entries = Object.values(state.cart).filter((e) => e.quantity > 0);
    if (entries.length === 0) {
      state.pushToast('Empty Trolley', 'Pick up at least one grocery item before checkout.', 'warning');
      return;
    }

    set({
      screen: 'checkout',
      journeyStage: 'CHECKOUT',
      checkoutMethod: method,
      checkoutPhase: 'scanning',
      checkoutScanningIndex: 0,
      checkoutScannedItems: [],
      playerAnimState: 'placeProduct',
      cartPanelOpen: false,
    });
  },

  advanceCheckoutScan: () => {
    const state = get();
    const entries = Object.values(state.cart).filter((e) => e.quantity > 0);
    if (state.checkoutPhase !== 'scanning') return;

    if (state.checkoutScanningIndex < entries.length) {
      const entry = entries[state.checkoutScanningIndex];
      const nextScanned = [
        ...state.checkoutScannedItems,
        {
          productId: entry.productId,
          quantity: entry.quantity,
          price: entry.lockedEffectiveUnitPrice,
        },
      ];
      const nextIdx = state.checkoutScanningIndex + 1;
      const doneScanning = nextIdx >= entries.length;
      set({
        checkoutScannedItems: nextScanned,
        checkoutScanningIndex: nextIdx,
        checkoutPhase: doneScanning ? 'ready_to_pay' : 'scanning',
        playerAnimState: doneScanning ? 'interactCashier' : 'placeProduct',
      });
    }
  },

  setRedeemLoyaltyPoints: (redeemLoyaltyPoints) => set({ redeemLoyaltyPoints }),

  completeDemoPayment: (method) => {
    const state = get();
    const items = getCartLineItems(state.cart);
    const redeemCheck = getRedeemableDiscount(state.loyalty.points);
    const applyRedeem = state.redeemLoyaltyPoints && redeemCheck.canRedeem;
    const summary = calculateCartSummary(state.cart, applyRedeem ? redeemCheck.discountInr : 0);

    const now = new Date();
    const invoiceNumber = `SM-${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${Math.floor(100000 + Math.random() * 900000)}`;

    const pointsEarned = calculateEarnedPoints(summary.grandTotal);
    const pointsRedeemed = applyRedeem ? redeemCheck.pointsCost : 0;

    // Award Mission bonus points if mission complete
    let missionBonusPts = 0;
    let missionScoreBonus = 0;
    if (state.mode === 'mission') {
      const mDef = MISSION_CATALOG[state.activeMissionId];
      const mProg = evaluateMissionProgress(state.mission, state.cart, mDef.maxBudget);
      if (mProg.allCompleted) {
        missionBonusPts = mDef.rewardPoints;
        missionScoreBonus = mDef.rewardScore;
      }
    }

    const totalPointsEarned = pointsEarned + missionBonusPts;
    const updatedLoyalty = applyCompletedPurchaseToLoyalty(state.loyalty, {
      invoiceNumber,
      dateStr: now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      grandTotal: summary.grandTotal,
      itemCount: summary.itemCount,
      pointsEarned: totalPointsEarned,
      pointsRedeemed,
    });

    const invoice: InvoiceData = {
      invoiceNumber,
      dateStr: now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      timeStr: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      checkoutMethod: state.checkoutMethod,
      items,
      subtotal: summary.subtotal,
      offerSavings: summary.offerSavings,
      loyaltyDiscount: summary.loyaltyDiscount,
      gst: summary.gst,
      grandTotal: summary.grandTotal,
      pointsEarned: totalPointsEarned,
      pointsRedeemed,
      paymentMethod: method,
    };

    set({
      checkoutPhase: 'paid',
      checkoutCompleted: true,
      canExitCompleted: true,
      journeyStage: 'CHECKOUT_COMPLETED',
      securityAlertActive: false,
      loyalty: updatedLoyalty,
      score: state.score + summary.grandTotal + missionScoreBonus,
      invoice,
      screen: 'invoice',
      playerAnimState: 'celebrate',
    });

    voiceAnnouncements.announce('Thank you for shopping at SUPER MART! Please proceed with your grocery bags to the parking lot.', true);
  },

  setJourneyStage: (journeyStage) => set({ journeyStage }),
  setPlayerCarryingBag: (playerCarryingBag) => set({ playerCarryingBag }),
  setExitFadeOpacity: (exitFadeOpacity) => set({ exitFadeOpacity }),
  setNavigationDiagnostic: (navigationDiagnostic) => set({ navigationDiagnostic }),

  beginPlayerExitSequence: () => {
    const state = get();
    if (!state.invoice || !state.checkoutCompleted) {
      state.pushToast('Checkout Required', 'Complete billing & payment before heading to your car.', 'warning');
      return false;
    }
    if (
      state.journeyStage === 'WALKING_TO_EXIT' ||
      state.journeyStage === 'EXITED_SUPERMARKET' ||
      state.journeyStage === 'EXITING_SUPERMARKET' ||
      state.journeyStage === 'WALKING_TO_CAR' ||
      state.journeyStage === 'REACHED_CAR' ||
      state.journeyStage === 'ENTERING_CAR' ||
      state.journeyStage === 'CAR_DEPARTING'
    ) {
      return false; // prevent duplicate trigger
    }

    // Generate realistic shopping bag items from purchased invoice
    const bagIds = state.invoice.items.map((it) => it.product.id);
    const bay = reserveCarForPlayer();
    if (!bay) {
      state.setNavigationDiagnostic('No parking bay available for player departure.');
      return false;
    }

    // Park/release trolley inside checkout bay so hands are free for grocery bags
    const grabbedId = state.grabbedTrolleyId;
    const nextTrolleys = { ...state.trolleys };
    if (grabbedId && nextTrolleys[grabbedId]) {
      nextTrolleys[grabbedId] = { ...nextTrolleys[grabbedId], grabbedByPlayer: false };
    }
    gameRefs.grabbedTrolleyId = null;

    // Arm the 5-shot cinematic exit camera cleanly on the player
    cinematicTelemetry.active = true;
    cinematicTelemetry.npcId = '__PLAYER__';
    cinematicTelemetry.bayId = bay.id;
    cinematicTelemetry.shotIndex = 1;
    cinematicTelemetry.shotTitle = 'CAMERA 1 — Supermarket Exit';
    cinematicTelemetry.npcPos.copy(gameRefs.playerPos);
    cinematicTelemetry.npcYaw = gameRefs.playerYaw;
    cinematicTelemetry.carPos.copy(bay.pos);
    cinematicTelemetry.carYaw = bay.yaw;

    set({
      trolleys: nextTrolleys,
      grabbedTrolleyId: null,
      playerBagProductIds: bagIds,
      playerCarryingBag: true,
      assignedPlayerCarId: bay.id,
      journeyStage: 'WALKING_TO_EXIT',
      screen: 'playing',
      cameraViewMode: 'cinematic_exit',
      exitFadeOpacity: 0,
      navigationDiagnostic: null,
    });
    return true;
  },

  completeFinalGameEnding: () => {
    const state = get();
    // Guard: never trigger GAME COMPLETED before invoice, car assignment & departure finish
    if (!state.invoice || !state.checkoutCompleted || !state.assignedPlayerCarId) {
      state.setNavigationDiagnostic('Blocked premature GAME_COMPLETED transition.');
      return;
    }
    cinematicTelemetry.active = false;
    cinematicTelemetry.npcId = null;
    cinematicTelemetry.bayId = null;
    const elapsedSec = Math.max(1, Math.round((Date.now() - state.sessionStartedAt) / 1000));
    set({
      journeyStage: 'GAME_COMPLETED',
      completionTimeSec: elapsedSec,
      screen: 'completed',
      cameraViewMode: 'follow',
      exitFadeOpacity: 0,
    });
  },

  finishExitStore: () => {
    get().beginPlayerExitSequence();
  },

  setCartPanelOpen: (cartPanelOpen) => set({ cartPanelOpen }),
  setControlsModalOpen: (controlsModalOpen) => set({ controlsModalOpen }),
  setCCTVModalOpen: (cctvModalOpen) => set({ cctvModalOpen }),
  setLoyaltyModalOpen: (loyaltyModalOpen) => set({ loyaltyModalOpen }),
  setManagementModalOpen: (managementModalOpen) => set({ managementModalOpen }),
  setAssistantModalOpen: (assistantModalOpen) => set({ assistantModalOpen }),
  setMultiplayerModalOpen: (multiplayerModalOpen) => set({ multiplayerModalOpen }),

  setMultiplayerConnection: (multiplayerConnected, multiplayerStatus, localId) =>
    set((s) => ({
      multiplayerConnected,
      multiplayerStatus,
      localPlayerId: localId !== undefined ? localId : s.localPlayerId,
    })),
  setLocalPlayerName: (localPlayerName) => set({ localPlayerName }),
  setRemotePlayers: (remotePlayers) => set({ remotePlayers }),
  addChatMessage: (msg) =>
    set((s) => ({
      chatMessages: [...s.chatMessages.slice(-24), msg],
    })),

  updateSettings: (partial) => set((s) => ({ settings: { ...s.settings, ...partial } })),
  setQualityPreset: (qualitySetting, resolvedAutoPreset) => {
    const resolved: QualityPreset =
      qualitySetting === 'AUTO' ? resolvedAutoPreset || 'HIGH' : qualitySetting;
    const scaleMap: Record<QualityPreset, number> = {
      LOW: 0.72,
      MEDIUM: 0.88,
      HIGH: 1.0,
      ULTRA: 1.0,
    };
    set((s) => ({
      settings: {
        ...s.settings,
        quality: resolved,
        qualitySetting,
        resolutionScale: scaleMap[resolved],
      },
    }));
  },
  setMobileMove: (x, y) => set({ mobileMove: { x, y } }),
  setMobileSprint: (mobileSprint) => set({ mobileSprint }),
}));

export function computeCartSummary(cart: Record<string, CartEntry>) {
  const { itemCount, subtotal, totalWeightKg, capacityPercent, offerSavings } = calculateCartSummary(cart);
  return { itemCount, totalAmount: subtotal, totalWeightKg, capacityPercent, offerSavings };
}
