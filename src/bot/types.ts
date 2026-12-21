export type UserRole = 'owner' | 'admin' | 'leader' | 'normaluser';

export type CityOperationalStatus = 'operational' | 'destroyed';

export interface CityInfo {
  id: string;
  name: string;
  population: number;
  isCapital: boolean;
  status?: CityOperationalStatus;
  destroyedAt?: string | null;
  destroyedByCountryId?: string | null;
  destroyedByCountryName?: string | null;
  previousPopulationBeforeNuke?: number | null;
  reconstructionStartedAt?: string | null;
  reconstructionEndsAt?: string | null;
  reconstructionCount?: number;
  populationBoostCount?: number;
  preDestructionBuildingLevels?: Partial<Record<keyof CountryBuildings, number>> | null;
  originalCountryId?: string;
  capturedFromCountryId?: string | null;
  capturedAt?: string | null;
}

export interface CountryStats {
  technology: number;
  welfare: number;
  unemployment: number;
  health: number;
  security: number;
}

export interface CountryEconomy {
  diamonds: number;
  treasury: number;
  economicProfit: number;
  tourismProfit: number;
  workforce: number;
}

export interface CountryResources {
  gasoline: number;
  diesel: number;
  steel: number;
  iron: number;
  uranium: number;
  food: number;
}

export interface BuildingEntry {
  level: number;
  upgradeCost: number;
  count?: number;
}

export interface CountryBuildings {
  dieselRefinery: BuildingEntry;
  steelFactory: BuildingEntry;
  ironFactory: BuildingEntry;
  uraniumMine: BuildingEntry;
  foodFactory: BuildingEntry;
  workerRecruitment: BuildingEntry;
  gasolineFactory: BuildingEntry;
  bank: BuildingEntry;
}

export interface CountryMilitary {
  infantry: number;
  cyberEngineers: number;
  fighters: number;
  bombers: number;
  b2Bombers: number;
  attackHelis: number;
  suicideDrones: number;
  ironDome: number;
  aster: number;
  empDefense: number;
  tanks: number;
  artillery: number;
  antiAir: number;
  toyotaTrucks: number;
  cruiseMissiles: number;
  rockets: number;
  chemicalMissiles: number;
  clusterMissiles: number;
  ballisticMissiles: number;
  icbmMissiles: number;
  nuclearMissiles: number;
  empMissiles: number;
  hypersonicMissiles: number;
  warships: number;
  aircraftCarriers: number;
  patrolBoats: number;
  cargoShips: number;
}

export interface CountryBase {
  targetCountryId: string;
  targetCountryName: string;
  count: number;
}

export interface ForeignBaseRequest {
  id: string;
  requestingCountryId: string;
  requestingCountryName: string;
  hostCountryId: string;
  hostCountryName: string;
  hostCityId: string;
  hostCityName: string;
  hostCityIndex: number;
  proposedBaseName: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  requestedByUserId: number;
  respondedByUserId?: number | null;
  createdAt: string;
  respondedAt?: string | null;
  resultBaseId?: string | null;
}

export type ForeignBaseTransferKey =
  | 'infantry'
  | 'rockets'
  | 'cruiseMissiles'
  | 'clusterMissiles'
  | 'ballisticMissiles'
  | 'icbmMissiles'
  | 'hypersonicMissiles'
  | 'tanks'
  | 'artillery'
  | 'antiAir'
  | 'toyotaTrucks'
  | 'fighters'
  | 'bombers'
  | 'b2Bombers'
  | 'attackHelis'
  | 'suicideDrones';

export interface ForeignBaseCapacityConfig {
  maxInfantry: number;
  maxMissiles: number;
  maxArmorAndVehicles: number;
  maxAirUnits: number;
  categoryCaps?: Partial<Record<ForeignBaseTransferKey, number>>;
}

export interface ForeignMilitaryBase {
  id: string;
  baseName: string;
  ownerCountryId: string;
  ownerCountryName: string;
  hostCountryId: string;
  hostCountryName: string;
  hostCityId: string;
  hostCityName: string;
  hostCityIndex: number;
  status: 'active' | 'suspended' | 'destroyed';
  inventory?: Partial<Record<ForeignBaseTransferKey, number>>;
  createdAt: string;
  baseTransferItem?: ForeignBaseTransferKey;
  baseTransferQty?: number;
  rewardMode?: 'treasury' | 'diamonds' | 'both';
  rewardTreasuryAmount?: number;
  rewardDiamondAmount?: number;
  confirmToken?: string;
  updatedAt: string;
  createdFromRequestId?: string | null;
}

export interface GroundWarRecord {
  id: string;
  attackerCountryId: string;
  attackerCountryName: string;
  defenderCountryId: string;
  defenderCountryName: string;
  targetCityId: string;
  targetCityName: string;
  targetCityIndex: number;
  attackerTroopsInitial: number;
  attackerTroopsRemaining: number;
  defenderTroopsCommitted: number;
  status: 'active' | 'attacker_won' | 'defender_won' | 'ended';
  startedByUserId: number;
  startedAt: string;
  endedAt?: string | null;
}

export interface BaseTroopDeployment {
  id: string;
  baseId: string;
  baseName: string;
  warId: string;
  sendingCountryId: string;
  sendingCountryName: string;
  hostCountryId: string;
  hostCountryName: string;
  troopCount: number;
  deploymentType: 'reinforcement' | 'assistance';
  assistanceRequestId?: string | null;
  deployedByUserId: number;
  deployedAt: string;
}

export interface BaseAssistanceRequest {
  id: string;
  baseId: string;
  baseName: string;
  requestingHostCountryId: string;
  requestingHostCountryName: string;
  ownerCountryId: string;
  ownerCountryName: string;
  hostCityId: string;
  hostCityName: string;
  warId: string;
  requestedTroops: number;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  requestedByUserId: number;
  respondedByUserId?: number | null;
  createdAt: string;
  respondedAt?: string | null;
}

export interface Country {
  id: string;
  name: string;
  flag: string;
  groupId: number | null;
  groupTitle?: string | null;
  groupInitialized: boolean;
  leaderId: number | null;
  leaderUsername: string | null;
  leaderName: string | null;
  leaderAssignedAt?: string | null;
  leaderSetByCommand: boolean;
  isSuperpower: boolean;
  superpowerBonusApplied?: boolean;
  appliedSuperpowerBonus?: {
    treasury: number;
    diamonds: number;
    workforce: number;
    economicProfit: number;
    resources: CountryResources;
    military: Partial<CountryMilitary>;
  };
  status: string;
  cities: CityInfo[];
  stats: CountryStats;
  economy: CountryEconomy;
  resources: CountryResources;
  buildings: CountryBuildings;
  military: CountryMilitary;
  bases: CountryBase[];
  shopItems: string[];
  seaRadioactiveUntil?: string | null;
  cyberEspionageUses?: number;
  /** @deprecated Legacy unlimited flag replaced by cyberEspionageUses */
  cyberEspionageUnlocked?: boolean;
}

export type ColonizationCategoryKey =
  | 'diesel'
  | 'steel'
  | 'iron'
  | 'uranium'
  | 'food'
  | 'workforce'
  | 'gasoline'
  | 'bank';

export type ColonizationStatus =
  | 'pending'
  | 'active'
  | 'rejected'
  | 'cancelled'
  | 'expired';

export interface ColonizationAgreement {
  id: string;
  superpowerCountryId: string;
  superpowerCountryName: string;
  targetCountryId: string;
  targetCountryName: string;
  categoryKey: ColonizationCategoryKey;
  superpowerSharePercent: number;
  targetSharePercent: number;
  status: ColonizationStatus;
  requestedByUserId: number;
  respondedByUserId?: number | null;
  cancelledByUserId?: number | null;
  createdAt: string;
  expiresAt: string;
  acceptedAt?: string | null;
  rejectedAt?: string | null;
  cancelledAt?: string | null;
  lastProcessedCycleKey?: string | null;
  lastSuperpowerAmount?: number;
  lastTargetAmount?: number;
}

export interface LeaderHistoryRecord {
  id: string;
  countryId: string;
  countryName: string;
  countryFlag: string;
  leaderId: number;
  leaderName: string;
  leaderUsername?: string | null;
  assignedAt: string;
  assignedBy: number;
  assignedMethod: 'setleader' | 'owner_panel' | 'web_panel' | 'migration';
  demotedAt: string | null;
  demotedBy?: number | null;
  demoteReason?: string | null;
}

export interface AdminRecord {
  userId: number;
  username?: string;
  fullName: string;
  addedBy: number;
  addedAt: string;
}

export interface BotUserRecord {
  userId: number;
  username?: string;
  fullName: string;
  firstSeenAt: string;
  lastSeenAt: string;
  messageCount: number;
  channelVerified?: boolean;
  channelVerifiedAt?: string | null;
  hasPrivateChat?: boolean;
}

export interface BannedUserRecord {
  userId: number;
  username?: string;
  fullName?: string;
  reason: string;
  bannedBy: number;
  bannedAt: string;
}

export interface ShopPurchaseRecord {
  id: string;
  countryId: string;
  countryName: string;
  buyerId: number;
  buyerName: string;
  itemName: string;
  cost: number;
  currency: 'diamonds' | 'treasury';
  purchasedAt: string;
}

export interface BroadcastFailedTarget {
  countryId: string;
  countryName: string;
  chatId: number;
  error: string;
}

export interface BroadcastRecord {
  id: string;
  senderId: number;
  message: string;
  photoFileId?: string | null;
  buttonText?: string | null;
  buttonUrl?: string | null;
  sentToUsers: number;
  sentToGroups: number;
  failedCount: number;
  deliveredGroupNames?: string[];
  failedGroups?: BroadcastFailedTarget[];
  sentAt: string;
}

export interface GlobalRewardRecord {
  id: string;
  idempotencyKey?: string | null;
  rewardType: 'treasury' | 'diamonds' | 'both';
  treasuryAmount: number;
  diamondAmount: number;
  recipientCountryIds: string[];
  recipientCountryNames: string[];
  skippedCountryIds: string[];
  distributedBy: number;
  distributedAt: string;
}

export interface WeeklyUpgradeNotificationDelivery {
  countryId: string;
  countryName: string;
  groupId: number;
  reportHtml: string;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  messageId?: number;
  error?: string;
  lastAttemptAt?: string;
  deliveredAt?: string;
}

export interface WeeklyProductionRecord {
  id: string;
  cycleKey: string;
  weekLabel: string;
  chatId: number;
  countryIds: string[];
  countryNames: string[];
  totals: Partial<Record<UpgradeResourceKey, number>>;
  upgradedCountriesCount?: number;
  totalUpgradesApplied?: number;
  totalLevelsProcessed?: number;
  totalUnitsProduced?: number;
  skippedCountries?: Array<{ countryId: string; countryName: string; reason: string }>;
  failedCountries?: Array<{ countryId: string; countryName: string; error: string }>;
  notificationDeliveries?: WeeklyUpgradeNotificationDelivery[];
  executedBy: number;
  executedAt: string;
}

export interface ScheduledPanelDeletionRecord {
  chatId: number | string;
  messageId: number;
  deleteAt: number;
}

export interface CyberEspionageConfig {
  enabled: boolean;
  costs: UpgradeCostItem[];
}

export interface ChangelogRecord {
  id: string;
  version: string;
  title: string;
  changes: string[];
  createdAt: string;
  publishedAt?: string | null;
  publishedChannelId?: string | null;
  notifiedOwnerIds?: number[];
}

export interface StatementRecord {
  id: string;
  countryId: string;
  countryName: string;
  authorId: number;
  authorName: string;
  authorRank: string;
  text: string;
  renderedHtml?: string;
  photoFileId?: string | null;
  likes?: number[];
  deletedAt?: string | null;
  deletedBy?: number | null;
  channelId: string | null;
  publishedAt: string;
}

export type UpgradeResourceKey =
  | 'food'
  | 'treasury'
  | 'workforce'
  | 'iron'
  | 'steel'
  | 'gasoline'
  | 'diesel'
  | 'uranium'
  | 'diamonds';

export type UpgradeTargetKey =
  | 'workforce'
  | 'gasoline'
  | 'diesel'
  | 'iron'
  | 'uranium'
  | 'food'
  | 'steel'
  | 'bank'
  | 'infantry'
  | 'cyberEngineers'
  | 'fighters'
  | 'bombers'
  | 'b2Bombers'
  | 'attackHelis'
  | 'suicideDrones'
  | 'ironDome'
  | 'aster'
  | 'empDefense'
  | 'antiAir'
  | 'rockets'
  | 'cruiseMissiles'
  | 'chemicalMissiles'
  | 'clusterMissiles'
  | 'ballisticMissiles'
  | 'icbmMissiles'
  | 'nuclearMissiles'
  | 'empMissiles'
  | 'hypersonicMissiles';

export type MissilePowerKey =
  | 'rockets'
  | 'cruiseMissiles'
  | 'chemicalMissiles'
  | 'clusterMissiles'
  | 'ballisticMissiles'
  | 'icbmMissiles'
  | 'nuclearMissiles'
  | 'empMissiles'
  | 'hypersonicMissiles';

export interface MissilePowerConfig {
  id: MissilePowerKey;
  label: string;
  interceptionProbability: number;
  populationLossPercent: number;
  treasuryLossPercent: number;
  /** @deprecated Legacy fixed-number damage kept only for migration compatibility */
  populationDamage?: number;
  /** @deprecated Legacy fixed-number damage kept only for migration compatibility */
  treasuryDamage?: number;
}

export interface UpgradeCostItem {
  resource: UpgradeResourceKey;
  amount: number;
  enabled?: boolean;
}

export interface UpgradeRecipe {
  id: UpgradeTargetKey;
  category?: 'resources' | 'military' | 'defense' | 'missiles';
  label: string;
  gainAmount: number;
  costs: UpgradeCostItem[];
}

export type MarketItemKey =
  | 'gasoline'
  | 'workforce'
  | 'diesel'
  | 'steel'
  | 'iron'
  | 'uranium'
  | 'food';

export interface MarketItemConfig {
  id: string;
  label: string;
  targetResource?: UpgradeResourceKey;
  enabled?: boolean;
  packSize: number;
  buyCosts: UpgradeCostItem[];
  sellPrice: number;
  sellResource?: UpgradeResourceKey;
  trendPercent: number;
  dailyLimit?: number;
  dailyRemaining?: number;
  dailySold?: number;
  totalSold?: number;
  lastResetDate?: string | null;
  lastSuggestionNote?: string;
}

export interface MarketTransactionRecord {
  id: string;
  itemId: string;
  itemLabel: string;
  type: 'buy' | 'sell' | 'owner_adjust' | 'owner_reset' | 'daily_reset';
  countryId?: string | null;
  countryName?: string | null;
  userId?: number | null;
  quantity: number;
  unitPrice?: number;
  totalAmount?: number;
  remainingBefore?: number;
  remainingAfter?: number;
  note?: string;
  createdAt: string;
}

export interface BotMarketSuggestionItem {
  itemId: string;
  label: string;
  trendPercent: number;
  samplePacks: number;
  sampleSummary: string;
}

export interface PendingMarketSuggestion {
  id: string;
  generatedAt: string;
  headline: string;
  items: BotMarketSuggestionItem[];
}

export type TradeItemCategory = 'resources' | 'missiles' | 'military';

export interface TradeRouteLimitConfig {
  maxPerShipment: number;
  maxPerCycle: number;
  cycleWindowSeconds: number;
  enabledCategories: Record<TradeItemCategory, boolean>;
  perItemMaxShipment?: Partial<Record<TradeableItemKey, number>>;
}

export interface TradeLimitsConfig {
  air: TradeRouteLimitConfig;
  sea: TradeRouteLimitConfig;
}

export interface CampaignTransitBaseRef {
  baseId: string;
  baseName: string;
  hostCountryId: string;
  hostCountryName: string;
  hostCityId: string;
  hostCityName: string;
}

export interface LandExpeditionRecord {
  id: string;
  attackerCountryId: string;
  attackerCountryName: string;
  targetCountryId: string;
  targetCountryName: string;
  targetCityId: string;
  targetCityName: string;
  transitCountryIds?: string[];
  transitRouteNames?: string[];
  transitBaseRefs?: CampaignTransitBaseRef[];
  selectedAttackerUnits?: ConventionalMilitaryUnitKey[];
  declaration: string;
  channelId: string | null;
  status: 'pending_decision' | 'simulating' | 'attacker_won' | 'attacker_lost' | 'cancelled';
  startedByUserId: number;
  decidedByUserId?: number | null;
  decidedAt?: string | null;
  createdAt: string;
  expiresAt: string;
  capturedTreasuryReward?: number;
  notificationDeliveries?: Array<{
    userId: number;
    ok: boolean;
    error?: string;
    attemptedAt: string;
  }>;
  simulation?: CampaignSimulationState;
}

export type ConventionalMilitaryUnitKey =
  | 'fighters'
  | 'bombers'
  | 'b2Bombers'
  | 'attackHelis'
  | 'suicideDrones'
  | 'infantry'
  | 'tanks'
  | 'artillery'
  | 'toyotaTrucks'
  | 'antiAir'
  | 'ironDome'
  | 'aster'
  | 'empDefense'
  | 'warships'
  | 'aircraftCarriers'
  | 'patrolBoats';

export type MilitaryUnitPowerMultipliers = Partial<Record<ConventionalMilitaryUnitKey, number>>;

export interface CampaignCombatBreakdown {
  airSuperiority: number;
  offensiveAir: number;
  groundPower: number;
  defensePower: number;
  navalPower: number;
  totalPower: number;
}

export interface CampaignPhaseEvent {
  phase: 1 | 2 | 3 | 4 | 5;
  elapsedSeconds: number;
  text: string;
}

export interface CampaignTrackedMessage {
  role: 'channel' | 'attacker' | 'defender';
  chatId: number | string;
  messageId: number;
}

export interface CampaignSimulationState {
  startedAtMs: number;
  endsAtMs: number;
  completedPhase: 1 | 2 | 3 | 4 | 5;
  finalizedAt?: string | null;
  powerMultipliersSnapshot: Record<ConventionalMilitaryUnitKey, number>;
  attackerUnitsInitial: Record<ConventionalMilitaryUnitKey, number>;
  defenderUnitsInitial: Record<ConventionalMilitaryUnitKey, number>;
  attackerBreakdown: CampaignCombatBreakdown;
  defenderBreakdown: CampaignCombatBreakdown;
  navalRelevant: boolean;
  transitCount?: number;
  supplyFactor?: number;
  selectedAttackerUnits?: ConventionalMilitaryUnitKey[];
  interceptionRatePercent: number;
  airSuperioritySide: 'attacker' | 'defender' | 'contested' | 'none';
  phase2SuccessRatio: number;
  phase3SuccessRatio: number;
  phase4BalanceScore: number;
  events: CampaignPhaseEvent[];
  trackedMessages: CampaignTrackedMessage[];
  pendingAttackerLosses?: Partial<Record<ConventionalMilitaryUnitKey, number>>;
  pendingDefenderLosses?: Partial<Record<ConventionalMilitaryUnitKey, number>>;
  airInterceptedCount?: number;
  navalEngaged?: boolean;
  attackerLosses?: Partial<Record<ConventionalMilitaryUnitKey, number>>;
  defenderLosses?: Partial<Record<ConventionalMilitaryUnitKey, number>>;
  cityCasualties?: number;
  winProbabilityPercent?: number;
  winner?: 'attacker_won' | 'attacker_lost';
  finalReportHtml?: string;
}

export interface LockedTreasuryReward {
  id: string;
  expeditionId: string;
  attackerCountryId: string;
  attackerCountryName: string;
  sourceCountryId: string;
  sourceCountryName: string;
  cityId: string;
  cityName: string;
  amount: number;
  baselineSecurity: number;
  baselineWelfare: number;
  requiredSecurityGain: number;
  requiredWelfareGain: number;
  status: 'locked' | 'unlocked';
  capturedAt: string;
  unlockedAt?: string | null;
}

export interface CityOwnershipHistoryRecord {
  id: string;
  cityId: string;
  cityName: string;
  fromCountryId: string;
  fromCountryName: string;
  toCountryId: string;
  toCountryName: string;
  expeditionId: string;
  transferredAt: string;
}

export type TradeableItemKey =
  | 'workforce'
  | 'treasury'
  | 'gasoline'
  | 'diesel'
  | 'steel'
  | 'iron'
  | 'uranium'
  | 'food'
  | 'infantry'
  | 'fighters'
  | 'bombers'
  | 'attackHelis'
  | 'suicideDrones'
  | 'b2Bombers'
  | 'tanks'
  | 'artillery'
  | 'antiAir'
  | 'toyotaTrucks'
  | 'warships'
  | 'aircraftCarriers'
  | 'patrolBoats'
  | 'cargoShips'
  | 'rockets'
  | 'cruiseMissiles'
  | 'chemicalMissiles'
  | 'clusterMissiles'
  | 'ballisticMissiles'
  | 'icbmMissiles'
  | 'empMissiles'
  | 'hypersonicMissiles';

export type TradeAttackMissileKey =
  | 'rockets'
  | 'cruiseMissiles'
  | 'ballisticMissiles'
  | 'icbmMissiles'
  | 'clusterMissiles'
  | 'chemicalMissiles';

export type TradeRouteType = 'sea' | 'air';

export interface TradeOfferRecord {
  id: string;
  fromCountryId: string;
  fromCountryName: string;
  fromCityName: string;
  toCountryId: string;
  toCountryName: string;
  toCityName: string;
  route: TradeRouteType;
  offerItem: TradeableItemKey;
  offerAmount: number;
  wantItem: TradeableItemKey;
  wantAmount: number;
  createdByLeaderId: number;
  createdByLeaderName: string;
  acceptedByLeaderId?: number;
  acceptedByLeaderName?: string;
  status: 'pending_approval' | 'in_transit' | 'completed' | 'rejected' | 'destroyed';
  channelChatId?: number | string | null;
  channelMessageId?: number | null;
  groupRequestMessageId?: number | null;
  createdAt: string;
  startedAt?: string;
  arrivesAt?: string;
  completedAt?: string;
  destroyedByCountryId?: string;
  destroyedByCountryName?: string;
  destroyedByMissileKey?: TradeAttackMissileKey;
  destroyedAt?: string;
  radioactiveSeaTriggered?: boolean;
}

export interface ShopPackage {
  id: string;
  diamonds: number;
  priceToman: number;
  title?: string;
}

export interface ShopOrder {
  id: string;
  countryId: string;
  countryName: string;
  buyerId: number;
  buyerName: string;
  packageId: string;
  diamonds: number;
  priceToman: number;
  status:
    | 'awaiting_confirm'
    | 'awaiting_receipt'
    | 'pending_review'
    | 'approved'
    | 'rejected'
    | 'cancelled';
  receiptText?: string;
  receiptPhotoFileId?: string;
  debugIsPhoto?: boolean;
  reviewedBy?: number;
  reviewedByName?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface BackupMeta {
  filename: string;
  createdAt: string;
  type: 'auto' | 'manual';
  sizeBytes: number;
}

export interface CountryDevelopmentConfig {
  maxTechnology: number;
  maxSecurity: number;
  maxHealth: number;
  maxUnemployment: number;
  maxWelfare: number;
  techGainPerUpgrade: number;
  techCostTable: number[];
  techExtraStepCost: number;
  buildingMaxLevel: number;
  buildingTechRequirements: Record<string, number>;
  securityWorkforceCost: number;
  securityGain: number;
  healthMoneyCost: number;
  healthGain: number;
  unemploymentMoneyCost: number;
  unemploymentWorkforceCost: number;
  unemploymentReduction: number;
  welfareMoneyCost: number;
  welfareBaseGain: number;
  welfareGoodHealthThreshold: number;
  welfareHighHealthBonus: number;
  welfareLowHealthThreshold: number;
  welfareLowHealthPenalty: number;
  welfareGoodSecurityThreshold: number;
  welfareHighSecurityBonus: number;
  welfareLowSecurityThreshold: number;
  welfareLowSecurityPenalty: number;
  welfareHighUnemploymentThreshold: number;
  welfareHighUnemploymentPenalty: number;
  welfareEconomicBonusThreshold: number;
  welfareEconomicBonus: number;
  welfareOnHealthUpgrade: number;
  welfareOnSecurityUpgrade: number;
  welfareOnUnemploymentFix: number;
  welfarePenaltyOnAttack: number;
}

export interface MissileNuclearConfig {
  /** Balanced global upper interception cap (10..99%, does not override explicit 0% or 100% rules) */
  maxInterceptionCap: number;
  /** Air defense contribution weight multiplier (0..200, default 100%) */
  defenseStrengthWeight: number;
  /** @deprecated Legacy single global probability retained only for DB v4->v5 migration */
  interceptionProbability?: number;
  nuclearPopulationLossPercent: number;
  nuclearTreasuryLossPercent: number;
  nuclearWelfarePenalty: number;
  reconstructionMoneyCost: number;
  reconstructionWorkforceCost: number;
  reconstructionDurationSeconds: number;
}

export interface MissileAttackRecord {
  id: string;
  idempotencyKey?: string | null;
  attackerCountryId: string;
  attackerCountryName: string;
  targetCountryId: string;
  targetCountryName: string;
  targetCityId?: string | null;
  targetCityName?: string | null;
  tradeId?: string | null;
  missileKey: MissilePowerKey;
  launchCount: number;
  baseInterceptionProbability?: number;
  interceptionProbabilityUsed: number;
  defenseStrengthUsed?: number;
  interceptedCount: number;
  penetratedCount: number;
  popLossPercentUsed?: number;
  treasuryLossPercentUsed?: number;
  popKilled: number;
  treasuryLost: number;
  cityDestroyed: boolean;
  createdAt: string;
}

export interface CityReconstructionRecord {
  id: string;
  countryId: string;
  countryName: string;
  cityId: string;
  cityName: string;
  cityIndex: number;
  moneyCost: number;
  workforceCost: number;
  durationSeconds: number;
  startedByUserId: number;
  status: 'in_progress' | 'completed';
  startedAt: string;
  endsAt: string;
  completedAt?: string | null;
}

export interface BotSettings {
  botEnabled: boolean;
  mainChannelId: string;
  statementChannelId: string | null;
  updatesChannelId: string | null;
  eventsChannelId: string | null;
  tradeChannelId: string | null;
  tradeTransitSeconds: number;
  tradeSeaPhoto: string | null;
  tradeAirPhoto: string | null;
  tradeSeaLaunchText: string;
  tradeAirLaunchText: string;
  paymentDebugChannelId: string | null;
  supportId: string | null;
  paymentCardNumber: string;
  paymentCardHolder: string;
  setLeaderScope: 'per_country' | 'global';
  globalLeaderSetUsed: boolean;
  lastAutoBackupDate: string | null;
  lastAutoBackupAt: string | null;
  developmentConfig?: CountryDevelopmentConfig;
  missileConfig?: MissileNuclearConfig;
  foreignBaseLimits?: ForeignBaseCapacityConfig;
  cyberEspionageConfig?: CyberEspionageConfig;
  landExpeditionImageFileId?: string | null;
  colonizationRequestExpirySeconds?: number;
  tradeLimitsConfig?: TradeLimitsConfig;
  channelLinksBroadcastIntervalSeconds?: number;
  mainGroupId?: string | number | null;
  mainGroupTopicId?: number | null;
  mainGroupReportTime?: string;
  mainGroupReportEnabled?: boolean;
  mainGroupReportTimezone?: string;
  lastMainGroupReportDate?: string | null;
  marketResetTime?: string;
  marketResetTimezone?: string;
  lastMarketResetDate?: string | null;
  lastGlobalUpgradeAt?: string | null;
  globalUpgradeCooldownUntil?: string | null;
  militaryUnitPowerMultipliers?: MilitaryUnitPowerMultipliers;
  customEmojiMap?: Record<string, string>;
  customEmojisEnabled?: boolean;
  customEmojiMenuLocked?: boolean;
  customEmojiButtonsEnabled?: boolean;
  groundCampaignsEnabled?: boolean;
  missileAttacksEnabled?: boolean;
  populationBoostConfig?: PopulationBoostConfig;
  topRankingsConfig?: TopRankingsConfig;
  complaintGroupId?: string | number | null;
  complaintTopicId?: number | null;
}

export type TopRankingCategoryKey =
  | 'treasury'
  | 'missiles'
  | 'military'
  | 'population'
  | 'technology'
  | 'buildings'
  | 'diamonds'
  | 'resources';

export interface TopRankingsConfig {
  enabled: boolean;
  sendTime: string;
  timezone: string;
  topCount: number;
  showValues: boolean;
  categories: TopRankingCategoryKey[];
  lastSentDate?: string | null;
}

export interface ComplaintRecord {
  id: string;
  countryId: string;
  countryName: string;
  countryFlag?: string;
  leaderId: number;
  leaderName: string;
  leaderUsername?: string | null;
  targetLabel: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  reviewedById?: number | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
}

export interface PopulationBoostConfig {
  enabled: boolean;
  populationStep: number;
  baseFoodCost: number;
  foodCostIncrement: number;
}

export interface ActivePanelRecord {
  chatId: number | string;
  messageId: number;
  ownerUserId: number;
  isPhoto?: boolean;
  expiresAt: number;
}

export interface UserSession {
  action:
    | 'awaiting_country_field'
    | 'awaiting_city_field'
    | 'awaiting_add_country'
    | 'awaiting_add_admin'
    | 'awaiting_broadcast'
    | 'awaiting_ban_user'
    | 'awaiting_unban_user'
    | 'awaiting_import_db'
    | 'awaiting_channel_id'
    | 'awaiting_statement_channel'
    | 'awaiting_updates_channel'
    | 'awaiting_updates_post'
    | 'awaiting_events_channel'
    | 'awaiting_statement_text'
    | 'awaiting_upgrade_cost_amount'
    | 'awaiting_upgrade_gain_amount'
    | 'awaiting_missile_power_pop'
    | 'awaiting_missile_power_treasury'
    | 'awaiting_missile_power_interception'
    | 'awaiting_missile_power_pop_pct'
    | 'awaiting_missile_power_trs_pct'
    | 'awaiting_missile_launch_count'
    | 'awaiting_payment_receipt'
    | 'awaiting_payment_debug_channel'
    | 'awaiting_support_id'
    | 'awaiting_payment_card'
    | 'awaiting_shop_pkg_price'
    | 'awaiting_shop_pkg_add'
    | 'awaiting_market_pack_size'
    | 'awaiting_market_buy_amount'
    | 'awaiting_market_sell_price'
    | 'awaiting_market_trend_percent'
    | 'awaiting_market_trade_qty'
    | 'awaiting_trade_channel'
    | 'awaiting_trade_sea_photo'
    | 'awaiting_trade_air_photo'
    | 'awaiting_trade_sea_text'
    | 'awaiting_trade_air_text'
    | 'awaiting_trade_offer_qty'
    | 'awaiting_trade_want_qty'
    | 'awaiting_dev_cfg_value'
    | 'awaiting_foreign_base_name'
    | 'awaiting_foreign_base_rename'
    | 'awaiting_ground_war_troops'
    | 'awaiting_base_deploy_troops'
    | 'awaiting_base_assist_troops'
    | 'awaiting_missile_cfg_value'
    | 'awaiting_global_reward_treasury'
    | 'awaiting_global_reward_diamonds'
    | 'awaiting_base_transfer_qty'
    | 'awaiting_base_limit_value'
    | 'selecting_expedition_units'
    | 'awaiting_expedition_declaration'
    | 'awaiting_cyber_cost_amt'
    | 'awaiting_land_expedition_image'
    | 'awaiting_trade_limit_value'
    | 'awaiting_add_country'
    | 'awaiting_main_group_id'
    | 'awaiting_main_group_report_time'
    | 'awaiting_market_daily_limit'
    | 'awaiting_market_adjust_inventory'
    | 'awaiting_market_reset_time'
    | 'awaiting_market_add_item'
    | 'awaiting_market_unit_buy_price'
    | 'awaiting_market_unit_sell_price'
    | 'awaiting_mil_power_percent'
    | 'awaiting_custom_emoji_value'
    | 'awaiting_custom_emoji_pair'
    | 'awaiting_pop_boost_cfg'
    | 'awaiting_top_rankings_time'
    | 'awaiting_top_rankings_count'
    | 'awaiting_complaint_group'
    | 'awaiting_complaint_text';
  complaintTargetLabel?: string;
  milUnitKey?: ConventionalMilitaryUnitKey;
  customEmojiTarget?: string;
  colonizationCategory?: ColonizationCategoryKey;
  originMessageId?: number;
  countryId?: string;
  targetCountryId?: string;
  cityIndex?: number;
  baseId?: string;
  warId?: string;
  proposedName?: string;
  troopAmount?: number;
  tradeFromCityIdx?: number;
  tradeToCityIdx?: number;
  tradeRoute?: TradeRouteType;
  tradeOfferItem?: TradeableItemKey;
  tradeOfferAmount?: number;
  tradeWantItem?: TradeableItemKey;
  tradeWantAmount?: number;
  upgradeId?: UpgradeTargetKey;
  missileKey?: MissilePowerKey;
  marketItemId?: string;
  tradeMode?: 'buy' | 'sell';
  marketCustomQty?: number;
  orderId?: string;
  packageId?: string;
  costIndex?: number;
  fieldPath?: string;
  fieldLabel?: string;
  baseTransferItem?: ForeignBaseTransferKey;
  baseTransferQty?: number;
  rewardMode?: 'treasury' | 'diamonds' | 'both';
  rewardTreasuryAmount?: number;
  rewardDiamondAmount?: number;
  confirmToken?: string;
  expeditionDeclaration?: string;
  selectedCampaignUnits?: ConventionalMilitaryUnitKey[];
  returnContext?: 'own' | 'grp_adj';
  updatedAt: string;
}

export interface CountryDefaultTemplate {
  id: string;
  name: string;
  flag: string;
  missilesScale: number;
  status: string;
  cities: Array<{
    id: string;
    name: string;
    population: number;
    isCapital: boolean;
  }>;
  stats: CountryStats;
  economy: CountryEconomy;
  resources: CountryResources;
  buildings: CountryBuildings;
  military: CountryMilitary;
  shopItems: string[];
}

export interface CountryDefaultRecord {
  countryId: string;
  templateVersion?: number;
  normal: CountryDefaultTemplate;
  superpower: CountryDefaultTemplate;
  createdAt: string;
}

export interface WopDatabase {
  version: number;
  baseTransferItem?: ForeignBaseTransferKey;
  baseTransferQty?: number;
  rewardMode?: 'treasury' | 'diamonds' | 'both';
  rewardTreasuryAmount?: number;
  rewardDiamondAmount?: number;
  confirmToken?: string;
  updatedAt: string;
  countries: Country[];
  countryDefaults?: Record<string, CountryDefaultRecord>;
  leaderHistory: LeaderHistoryRecord[];
  admins: AdminRecord[];
  users: Record<string, BotUserRecord>;
  bannedUsers: Record<string, BannedUserRecord>;
  shopPurchases: ShopPurchaseRecord[];
  shopPackages: ShopPackage[];
  shopOrders: ShopOrder[];
  broadcasts: BroadcastRecord[];
  statements: StatementRecord[];
  upgradeRecipes: UpgradeRecipe[];
  missilePowers: MissilePowerConfig[];
  marketItems: MarketItemConfig[];
  pendingMarketSuggestion?: PendingMarketSuggestion | null;
  trades: TradeOfferRecord[];
  foreignBaseRequests: ForeignBaseRequest[];
  foreignMilitaryBases: ForeignMilitaryBase[];
  groundWars: GroundWarRecord[];
  baseTroopDeployments: BaseTroopDeployment[];
  baseAssistanceRequests: BaseAssistanceRequest[];
  missileAttackRecords?: MissileAttackRecord[];
  cityReconstructions?: CityReconstructionRecord[];
  globalRewards?: GlobalRewardRecord[];
  weeklyProductionLogs?: WeeklyProductionRecord[];
  changelogs?: ChangelogRecord[];
  colonizations?: ColonizationAgreement[];
  landExpeditions?: LandExpeditionRecord[];
  lockedTreasuryRewards?: LockedTreasuryReward[];
  cityOwnershipHistory?: CityOwnershipHistoryRecord[];
  complaints?: ComplaintRecord[];
  lastChannelLinksBroadcastAt?: string | null;
  processedChannelBroadcastCycles?: Record<string, string>;
  processedMissileCallbacks?: Record<string, string>;
  processedRewardKeys?: Record<string, string>;
  processedBaseTransfers?: Record<string, string>;
  processedBaseDeployments?: Record<string, string>;
  processedWeeklyCycles?: Record<string, string>;
  processedExpeditions?: Record<string, string>;
  processedEspionageDiscoveries?: Record<string, string>;
  processedEspionageCallbacks?: Record<string, string>;
  processedMainGroupReportDates?: Record<string, string>;
  processedTopRankingsDates?: Record<string, string>;
  processedMarketResetDates?: Record<string, string>;
  marketTransactions?: MarketTransactionRecord[];
  settings: BotSettings;
  sessions: Record<string, UserSession>;
  activePanels?: Record<string, ActivePanelRecord>;
  scheduledPanelDeletions?: ScheduledPanelDeletionRecord[];
  webOwners?: WebOwnerAccount[];
  webSessions?: WebAuthSessionRecord[];
  webTrustedDevices?: WebTrustedDeviceRecord[];
}

export interface WebOwnerAccount {
  id: string;
  username: string;
  ownerTelegramId: number;
  passwordHash: string | null;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
  passwordChangedAt?: string | null;
  lastLoginAt?: string | null;
}

export interface WebAuthSessionRecord {
  id: string;
  tokenHash: string;
  ownerAccountId: string;
  ownerUsername: string;
  ownerTelegramId: number;
  trustedDeviceId?: string | null;
  deviceLabel: string;
  userAgent: string;
  lastIp: string;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  revokedAt?: string | null;
}

export interface WebTrustedDeviceRecord {
  id: string;
  tokenHash: string;
  ownerAccountId: string;
  ownerUsername: string;
  ownerTelegramId: number;
  deviceLabel: string;
  userAgent: string;
  lastIp: string;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  rotatedAt?: string | null;
  revokedAt?: string | null;
}

export interface InlineButton {
  text: string;
  callback_data?: string;
  url?: string;
  icon_custom_emoji_id?: string;
}

export interface TelegramMessageEntity {
  type: string;
  offset: number;
  length: number;
  custom_emoji_id?: string;
  url?: string;
  language?: string;
}

export type InlineKeyboard = InlineButton[][];

export interface IncomingTelegramUser {
  id: number;
  is_bot?: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
}

export interface IncomingTelegramChat {
  id: number;
  type: 'private' | 'group' | 'supergroup' | 'channel';
  title?: string;
  username?: string;
}

export interface IncomingTelegramMessage {
  message_id: number;
  date?: number;
  message_thread_id?: number;
  from?: IncomingTelegramUser;
  chat: IncomingTelegramChat;
  text?: string;
  caption?: string;
  entities?: TelegramMessageEntity[];
  caption_entities?: TelegramMessageEntity[];
  photoFileId?: string;
  reply_to_message?: {
    message_id: number;
    from?: IncomingTelegramUser;
    text?: string;
  };
  new_chat_members?: IncomingTelegramUser[];
  documentContent?: string;
  documentName?: string;
  isChannelMember?: boolean;
  verifiedMainGroupCheck?: {
    groupId: string | number;
    resolvedGroupId?: number;
    ok: boolean;
    error?: string;
  };
}

export interface IncomingCallbackQuery {
  id: string;
  from: IncomingTelegramUser;
  data?: string;
  fromIsChannelAdmin?: boolean;
  isChannelMember?: boolean;
  message?: {
    message_id: number;
    message_thread_id?: number;
    chat: IncomingTelegramChat;
    text?: string;
    caption?: string;
    hasPhoto?: boolean;
  };
}

export interface BotAction {
  type:
    | 'sendMessage'
    | 'sendPhoto'
    | 'editMessageText'
    | 'editMessageCaption'
    | 'deleteMessage'
    | 'answerCallbackQuery'
    | 'sendDocument'
    | 'broadcastNotice'
    | 'setChatTitle';
  chatId?: number | string;
  statusEmoji?: '🟠' | '🟢' | '🔴';
  messageId?: number;
  messageThreadId?: number;
  replyToMessageId?: number;
  parseMode?: 'HTML';
  callbackQueryId?: string;
  text?: string;
  photoFileId?: string;
  photoAssetPath?: string;
  tradeChannelTrackId?: string;
  trackPanel?: { ownerUserId: number; clear?: boolean };
  replyMarkup?: InlineKeyboard;
  broadcastDelivery?: {
    broadcastId: string;
    countryId: string;
    countryName: string;
  };
  broadcastSummaryTarget?: {
    broadcastId: string;
    ownerChatId: number | string;
    totalTargets: number;
  };
  weeklyUpgradeDelivery?: {
    recordId: string;
    countryId: string;
    countryName: string;
    groupId: number;
  };
  weeklyUpgradeSummaryTarget?: {
    recordId: string;
    triggerChatId: number | string;
    actorUserId: number;
  };
  campaignTrackTarget?: {
    expeditionId: string;
    role: 'channel' | 'attacker' | 'defender';
  };
  documentFilename?: string;
  documentContent?: string;
  showAlert?: boolean;
}
