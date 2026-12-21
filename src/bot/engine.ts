import { DEFAULT_MAIN_CHANNEL_ID, getLiveBotUsername, getMainChannelIdFromEnv, getOwnerIds } from './config.ts';
import {
  UI_EMOJI_CATALOG,
  formatBotActionsVisuals,
  getConfiguredCustomEmojiMap,
  getTelegramHtmlVisibleLength,
  renderUiEmoji,
  setCustomEmojiMap,
} from './ui.ts';
import {
  AIR_DEFENSE_LABELS,
  ALL_MISSILE_THREATS,
  B2_STEALTH_INTERCEPTION_RATES,
  DEFENSE_INTERCEPTION_RATES,
  calculateAirDefenseInterception,
  getSortedDefenseRatesForMissile,
  isAirDefenseKey,
  resolveMissileAttackEngagement,
  simulateDefenseEngagement,
} from './defense.ts';
import {
  applyBotMarketSuggestion,
  clampTrendPercent,
  formatTrendBadge,
  generateBotMarketSuggestion,
  getEffectiveBuyCosts,
  getEffectiveSellPrice,
  getMarketItemDailyLimit,
  getMarketItemDailyRemaining,
  getMarketItemDailySold,
  getMarketItemTargetResource,
  getMarketTotalBuyCosts,
  getMarketTotalSellPayout,
  getMarketUnitBuyRates,
  getMarketUnitSellRate,
  isMarketItemEnabled,
  isMarketItemKey,
  isMarketItemSoldOut,
  normalizeItemToDirectUnitPricing,
  recordMarketTransaction,
  runMarketDailyResetForDb,
} from './market.ts';
import {
  buildLeaderReportHtml,
  buildLeaderReportTxt,
  buildOwnerLeadersSummaryText,
  recordLeaderAssigned,
  recordLeaderDemoted,
} from './leaders.ts';
import {
  clampStatValue,
  createBackupSnapshot,
  exportDatabaseJson,
  importDatabaseJson,
  loadDatabase,
  normalizeCyberEspionageConfig,
  normalizeForeignBaseLimits,
  normalizeMissileConfig,
  normalizeTradeLimitsConfig,
  resetDatabase,
  saveDatabase,
  scheduleDatabaseFlush,
} from './store.ts';
import {
  ALL_PERMITTED_BASE_TRANSFER_KEYS,
  PERMITTED_BASE_TRANSFER_META,
  PROHIBITED_BASE_TRANSFER_KEYS,
  areCountriesInActiveConflict,
  createBaseAssistanceRequestAtomic,
  createForeignBaseRequestAtomic,
  deployTroopsThroughForeignBaseAtomic,
  destroyInstallationsInCityAtomic,
  getActiveForeignBaseInCity,
  getBaseInventoryGroupUsage,
  getBaseTransferRemainingCapacity,
  getCountryOwnedForeignBases,
  getCountryPowerClassification,
  getForeignBaseLimits,
  getForeignBasesHostedInCountry,
  getRelevantActiveGroundWarsForCountry,
  hasPendingBaseRequestForCity,
  isPermittedBaseTransferKey,
  isPureNumericInput,
  normalizeDigits,
  resolveForeignBaseRequestAtomic,
  resolveGroundWarBattleAtomic,
  startGroundWarAtomic,
  transferToForeignBaseAtomic,
} from './bases.ts';
import {
  ALL_TOP_RANKING_CATEGORIES,
  createDefaultDevelopmentConfig,
  createDefaultForeignBaseLimits,
  createDefaultMissileConfig,
  createDefaultPopulationBoostConfig,
  createDefaultTopRankingsConfig,
  createDefaultTradeLimitsConfig,
} from './devDefaults.ts';
import {
  createNewCountryAtomic,
  resetAllCountriesAtomic,
  resetSingleCountryAtomic,
  setCountrySuperpowerAtomic,
} from './seed.ts';
import {
  CONVENTIONAL_MILITARY_UNITS,
  buildCampaignInitialTrackerText,
  calculateSideCombatBreakdown,
  clampMilitaryMultiplier,
  getMilitaryPowerMultipliers,
  initializeCampaignSimulation,
  snapshotCountryConventionalUnits,
} from './campaign.ts';
import {
  evaluateExpeditionAccess,
  getTransitCountryBaseState,
} from './borders.ts';
import {
  PROHIBITED_NUCLEAR_TRADE_ITEMS,
  SEA_RADIOACTIVE_DURATION_MS,
  TRADEABLE_ITEMS,
  TRADE_ATTACK_MISSILES,
  addCountryTradeItemStock,
  completeTradeDelivery,
  formatRemainingDuration,
  formatTradeDurationLabel,
  formatTradeLaunchCaption,
  getCountryTradeItemStock,
  getEffectiveTradeMaxPerShipment,
  getSeaRadioactiveRemainingMs,
  getTradeAttackMissileLabel,
  getTradeCycleUsage,
  getTradeLimitsConfig,
  getTradeRouteLimitConfig,
  getTradeableItemLabel,
  isTradeAttackMissileKey,
  isTradeableItemKey,
  resolveTradeChannelTarget,
  resolveTradeMedia,
  validateTradeItemAgainstLimits,
} from './trade.ts';

const lastGroupMessageIds = new Map<string, number>();
import type {
  BotAction,
  CampaignTransitBaseRef,
  ChangelogRecord,
  CityInfo,
  CityOwnershipHistoryRecord,
  ColonizationAgreement,
  ColonizationCategoryKey,
  ComplaintRecord,
  ConventionalMilitaryUnitKey,
  Country,
  CountryBuildings,
  CountryDevelopmentConfig,
  CyberEspionageConfig,
  ForeignBaseCapacityConfig,
  ForeignBaseTransferKey,
  ForeignMilitaryBase,
  GlobalRewardRecord,
  GroundWarRecord,
  IncomingCallbackQuery,
  IncomingTelegramChat,
  IncomingTelegramMessage,
  IncomingTelegramUser,
  InlineButton,
  InlineKeyboard,
  LandExpeditionRecord,
  LockedTreasuryReward,
  MarketItemConfig,
  MarketItemKey,
  MissileNuclearConfig,
  MissilePowerConfig,
  MissilePowerKey,
  PendingMarketSuggestion,
  PopulationBoostConfig,
  ShopOrder,
  ShopPackage,
  TelegramMessageEntity,
  TopRankingCategoryKey,
  TopRankingsConfig,
  TradeAttackMissileKey,
  TradeItemCategory,
  TradeLimitsConfig,
  TradeOfferRecord,
  TradeRouteLimitConfig,
  TradeRouteType,
  TradeableItemKey,
  UpgradeRecipe,
  UpgradeResourceKey,
  UpgradeTargetKey,
  UserRole,
  UserSession,
  WeeklyProductionRecord,
  WeeklyUpgradeNotificationDelivery,
  WopDatabase,
} from './types.ts';

const RESOURCE_LABELS: Record<UpgradeResourceKey, string> = {
  food: '🌾 مواد غذایی',
  treasury: '💰 پول (خزانه)',
  workforce: '👷 نیروی کار',
  iron: '⛓ آهن',
  steel: '⚙️ فولاد',
  gasoline: '⛽️ بنزین',
  diesel: '🛢 گازوئیل',
  uranium: '☢️ اورانیوم',
  diamonds: '💎 الماس',
};

const ALL_RESOURCE_KEYS: UpgradeResourceKey[] = [
  'food',
  'treasury',
  'workforce',
  'iron',
  'steel',
  'gasoline',
  'diesel',
  'uranium',
  'diamonds',
];

function getCountryResourceAmount(country: Country, key: UpgradeResourceKey): number {
  switch (key) {
    case 'treasury':
      return country.economy.treasury;
    case 'diamonds':
      return country.economy.diamonds;
    case 'workforce':
      return country.economy.workforce;
    case 'food':
      return country.resources.food;
    case 'iron':
      return country.resources.iron;
    case 'steel':
      return country.resources.steel;
    case 'gasoline':
      return country.resources.gasoline;
    case 'diesel':
      return country.resources.diesel;
    case 'uranium':
      return country.resources.uranium;
  }
}

function addCountryResourceAmount(country: Country, key: UpgradeResourceKey, delta: number): void {
  switch (key) {
    case 'treasury':
      country.economy.treasury += delta;
      break;
    case 'diamonds':
      country.economy.diamonds += delta;
      break;
    case 'workforce':
      country.economy.workforce += delta;
      break;
    case 'food':
      country.resources.food += delta;
      break;
    case 'iron':
      country.resources.iron += delta;
      break;
    case 'steel':
      country.resources.steel += delta;
      break;
    case 'gasoline':
      country.resources.gasoline += delta;
      break;
    case 'diesel':
      country.resources.diesel += delta;
      break;
    case 'uranium':
      country.resources.uranium += delta;
      break;
  }
}

function getCountryTargetStock(country: Country, target: UpgradeTargetKey): number {
  switch (target) {
    case 'workforce':
      return country.economy.workforce;
    case 'bank':
      return country.buildings.bank.level;
    case 'gasoline':
    case 'diesel':
    case 'iron':
    case 'uranium':
    case 'food':
    case 'steel':
      return country.resources[target];
    case 'infantry':
    case 'cyberEngineers':
    case 'fighters':
    case 'bombers':
    case 'b2Bombers':
    case 'attackHelis':
    case 'suicideDrones':
    case 'ironDome':
    case 'aster':
    case 'empDefense':
    case 'antiAir':
    case 'rockets':
    case 'cruiseMissiles':
    case 'chemicalMissiles':
    case 'clusterMissiles':
    case 'ballisticMissiles':
    case 'icbmMissiles':
    case 'nuclearMissiles':
    case 'empMissiles':
    case 'hypersonicMissiles':
      return country.military[target];
  }
}

function addCountryTargetStock(country: Country, target: UpgradeTargetKey, delta: number): void {
  switch (target) {
    case 'workforce':
      country.economy.workforce += delta;
      break;
    case 'bank':
      country.economy.economicProfit += delta;
      break;
    case 'gasoline':
    case 'diesel':
    case 'iron':
    case 'uranium':
    case 'food':
    case 'steel':
      country.resources[target] += delta;
      break;
    case 'infantry':
    case 'cyberEngineers':
    case 'fighters':
    case 'bombers':
    case 'b2Bombers':
    case 'attackHelis':
    case 'suicideDrones':
    case 'ironDome':
    case 'aster':
    case 'empDefense':
    case 'antiAir':
    case 'rockets':
    case 'cruiseMissiles':
    case 'chemicalMissiles':
    case 'clusterMissiles':
    case 'ballisticMissiles':
    case 'icbmMissiles':
    case 'nuclearMissiles':
    case 'empMissiles':
    case 'hypersonicMissiles':
      country.military[target] += delta;
      break;
  }
}

function getBuildingForUpgradeTarget(
  country: Country,
  target: UpgradeTargetKey,
): { name: string; entry: { level: number; upgradeCost: number; count?: number } } | null {
  switch (target) {
    case 'workforce':
      return { name: 'استخدام نیروی کار', entry: country.buildings.workerRecruitment };
    case 'gasoline':
      return { name: 'کارخانه بنزین', entry: country.buildings.gasolineFactory };
    case 'diesel':
      return { name: 'پالایشگاه گازوئیل', entry: country.buildings.dieselRefinery };
    case 'iron':
      return { name: 'کارخانه آهن', entry: country.buildings.ironFactory };
    case 'uranium':
      return { name: 'معدن اورانیوم', entry: country.buildings.uraniumMine };
    case 'food':
      return { name: 'کارخانه مواد غذایی', entry: country.buildings.foodFactory };
    case 'steel':
      return { name: 'کارخانه فولاد', entry: country.buildings.steelFactory };
    case 'bank':
      return { name: 'بانک ملی', entry: country.buildings.bank };
    default:
      return null;
  }
}

type UpgradeCategory = 'resources' | 'military' | 'defense' | 'missiles';

const MISSILE_POWER_KEYS: MissilePowerKey[] = [
  'rockets',
  'cruiseMissiles',
  'chemicalMissiles',
  'clusterMissiles',
  'ballisticMissiles',
  'icbmMissiles',
  'nuclearMissiles',
  'empMissiles',
  'hypersonicMissiles',
];

function isMissilePowerKey(key: string): key is MissilePowerKey {
  return (MISSILE_POWER_KEYS as string[]).includes(key);
}

function getMissilePower(db: WopDatabase, key: MissilePowerKey): MissilePowerConfig {
  const found = db.missilePowers.find((m) => m.id === key);
  if (found) {
    return {
      ...found,
      interceptionProbability:
        typeof found.interceptionProbability === 'number' && Number.isFinite(found.interceptionProbability)
          ? Math.max(0, Math.min(100, found.interceptionProbability))
          : 25,
      populationLossPercent:
        typeof found.populationLossPercent === 'number' && Number.isFinite(found.populationLossPercent)
          ? Math.max(0, Math.min(100, found.populationLossPercent))
          : 5,
      treasuryLossPercent:
        typeof found.treasuryLossPercent === 'number' && Number.isFinite(found.treasuryLossPercent)
          ? Math.max(0, Math.min(100, found.treasuryLossPercent))
          : 4,
    };
  }
  return {
    id: key,
    label: ALL_MISSILE_THREATS.find((m) => m.key === key)?.label ?? key,
    interceptionProbability: 25,
    populationLossPercent: 5,
    treasuryLossPercent: 4,
  };
}

/**
 * Determines eligible active registered countries using existing game registration/activity fields:
 * a country must have a linked Telegram group AND active initialization or an assigned leader,
 * and must not have an inactive status.
 */
export function getEligibleActiveCountries(db: WopDatabase): Country[] {
  const seenIds = new Set<string>();
  const active: Country[] = [];
  for (const country of db.countries) {
    if (seenIds.has(country.id)) continue;
    seenIds.add(country.id);
    if (country.groupId === null || !Number.isFinite(country.groupId)) continue;
    if (!country.groupInitialized && country.leaderId === null) continue;
    if (/غیرفعال|inactive|disabled/i.test(country.status || '')) continue;
    active.push(country);
  }
  return active;
}

export function distributeGlobalRewardAtomic(
  db: WopDatabase,
  params: {
    rewardType: 'treasury' | 'diamonds' | 'both';
    treasuryAmount: number;
    diamondAmount: number;
    actorUserId: number;
    idempotencyKey?: string;
  },
):
  | {
      ok: true;
      record: GlobalRewardRecord;
      eligibleCountries: Country[];
      skippedCountries: Country[];
      actions: BotAction[];
    }
  | { ok: false; error: string } {
  const { rewardType, actorUserId, idempotencyKey } = params;
  if (!isOwner(actorUserId)) {
    return { ok: false, error: '⛔ فقط مالک ربات مجاز به توزیع پاداش همگانی است.' };
  }
  if (idempotencyKey && db.processedRewardKeys?.[idempotencyKey]) {
    return {
      ok: false,
      error: '⚠️ این پاداش همگانی قبلاً تایید و توزیع شده است و امکان توزیع مجدد وجود ندارد.',
    };
  }

  const trs = rewardType === 'diamonds' ? 0 : Math.floor(params.treasuryAmount);
  const dia = rewardType === 'treasury' ? 0 : Math.floor(params.diamondAmount);
  if ((rewardType === 'treasury' || rewardType === 'both') && (!Number.isFinite(params.treasuryAmount) || !Number.isInteger(params.treasuryAmount) || trs <= 0)) {
    return { ok: false, error: '⚠️ مبلغ پول خزانه باید عددی صحیح و بزرگتر از صفر باشد.' };
  }
  if ((rewardType === 'diamonds' || rewardType === 'both') && (!Number.isFinite(params.diamondAmount) || !Number.isInteger(params.diamondAmount) || dia <= 0)) {
    return { ok: false, error: '⚠️ تعداد الماس باید عددی صحیح و بزرگتر از صفر باشد.' };
  }

  const eligible = getEligibleActiveCountries(db);
  const eligibleIdSet = new Set(eligible.map((c) => c.id));
  const skippedCountries = db.countries.filter((c) => !eligibleIdSet.has(c.id));

  if (eligible.length === 0) {
    return {
      ok: false,
      error: '⚠️ هیچ کشور فعال و ثبت‌شده‌ای برای دریافت پاداش همگانی یافت نشد.',
    };
  }

  const rewardedIds = new Set<string>();
  const recipientCountryIds: string[] = [];
  const recipientCountryNames: string[] = [];
  const actions: BotAction[] = [];
  const seenGroupChats = new Set<number>();

  for (const country of eligible) {
    if (rewardedIds.has(country.id)) continue;
    rewardedIds.add(country.id);
    if (trs > 0) country.economy.treasury += trs;
    if (dia > 0) country.economy.diamonds += dia;
    recipientCountryIds.push(country.id);
    recipientCountryNames.push(country.name);

    if (country.groupId !== null && !seenGroupChats.has(country.groupId)) {
      seenGroupChats.add(country.groupId);
      const rewardLines: string[] = [];
      if (trs > 0) rewardLines.push(`💰 <b>خزانه افزوده‌شده:</b> <b>+${formatNumber(trs)}</b> (خزانه جدید: <b>${formatNumber(country.economy.treasury)}</b>)`);
      if (dia > 0) rewardLines.push(`💎 <b>الماس افزوده‌شده:</b> <b>+${formatNumber(dia)}</b> (الماس جدید: <b>${formatNumber(country.economy.diamonds)}</b>)`);
      actions.push({
        type: 'sendMessage',
        chatId: country.groupId,
        parseMode: 'HTML',
        text: [
          `🎁 <b>پاداش همگانی سازمان ملل برای کشور ${escapeHtml(country.name)}!</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          ...rewardLines,
          '━━━━━━━━━━━━━━━━━━━━',
          '✨ <i>این پاداش توسط مدیریت ربات WOP به تمام کشورهای فعال اهدا شد.</i>',
        ].join('\n'),
      });
    }
  }

  const record: GlobalRewardRecord = {
    id: `rwd_${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
    idempotencyKey: idempotencyKey ?? null,
    rewardType,
    treasuryAmount: trs,
    diamondAmount: dia,
    recipientCountryIds,
    recipientCountryNames,
    skippedCountryIds: skippedCountries.map((c) => c.id),
    distributedBy: actorUserId,
    distributedAt: new Date().toISOString(),
  };
  if (!Array.isArray(db.globalRewards)) db.globalRewards = [];
  db.globalRewards.unshift(record);
  if (db.globalRewards.length > 150) {
    db.globalRewards = db.globalRewards.slice(0, 150);
  }
  if (idempotencyKey) {
    if (!db.processedRewardKeys) db.processedRewardKeys = {};
    db.processedRewardKeys[idempotencyKey] = record.id;
    const keys = Object.keys(db.processedRewardKeys);
    if (keys.length > 300) {
      for (const oldKey of keys.slice(0, keys.length - 300)) {
        delete db.processedRewardKeys[oldKey];
      }
    }
  }

  saveDatabase(db);
  return { ok: true, record, eligibleCountries: eligible, skippedCountries, actions };
}

function computePercentageLossFromImpact(
  currentAmount: number,
  percentPerHit: number,
  penetratedHits: number,
): { effectivePercent: number; actualLoss: number } {
  if (currentAmount <= 0 || percentPerHit <= 0 || penetratedHits <= 0) {
    return { effectivePercent: 0, actualLoss: 0 };
  }
  const singlePct = Math.max(0, Math.min(100, percentPerHit));
  const effectiveRatio = 1 - Math.pow(1 - singlePct / 100, penetratedHits);
  const effectivePercent = Math.round(effectiveRatio * 10000) / 100;
  const actualLoss = Math.min(
    currentAmount,
    Math.max(0, Math.round(currentAmount * effectiveRatio)),
  );
  return { effectivePercent, actualLoss };
}

function parseBroadcastInput(rawText: string): {
  bodyText: string;
  buttonText: string | null;
  buttonUrl: string | null;
  replyMarkup?: InlineKeyboard;
} {
  const lines = rawText.split(/\r?\n/);
  let buttonText: string | null = null;
  let buttonUrl: string | null = null;
  const keptLines: string[] = [];

  for (const line of lines) {
    const m = line.trim().match(/^(?:\[)?(?:دکمه|button)\s*:\s*([^|\]]+?)\s*\|\s*(https?:\/\/\S+?)(?:\])?$/i);
    if (m && !buttonUrl) {
      buttonText = m[1].trim();
      buttonUrl = m[2].trim();
    } else {
      keptLines.push(line);
    }
  }

  const bodyText = keptLines.join('\n').trim();
  const replyMarkup: InlineKeyboard | undefined =
    buttonText && buttonUrl ? [[{ text: buttonText, url: buttonUrl }]] : undefined;
  return { bodyText, buttonText, buttonUrl, replyMarkup };
}

function getRecipeCategory(recipe: UpgradeRecipe): UpgradeCategory {
  if (recipe.category) return recipe.category;
  if (isMissilePowerKey(recipe.id)) return 'missiles';
  if (['ironDome', 'aster', 'empDefense', 'antiAir'].includes(recipe.id)) return 'defense';
  return ['workforce', 'bank', 'gasoline', 'diesel', 'iron', 'uranium', 'food', 'steel'].includes(recipe.id)
    ? 'resources'
    : 'military';
}

function getDevConfig(db: WopDatabase): CountryDevelopmentConfig {
  const defaults = createDefaultDevelopmentConfig();
  const raw = db.settings.developmentConfig;
  if (!raw) return defaults;
  const maxTech = clampStatValue(raw.maxTechnology ?? defaults.maxTechnology, 100);
  const maxSec = clampStatValue(raw.maxSecurity ?? defaults.maxSecurity, 100);
  const maxHealth = clampStatValue(raw.maxHealth ?? defaults.maxHealth, 100);
  const maxUnemp = clampStatValue(raw.maxUnemployment ?? defaults.maxUnemployment, 100);
  const maxWelf = clampStatValue(raw.maxWelfare ?? defaults.maxWelfare, 100);
  return {
    ...defaults,
    ...raw,
    maxTechnology: maxTech > 0 ? maxTech : 100,
    maxSecurity: maxSec > 0 ? maxSec : 100,
    maxHealth: maxHealth > 0 ? maxHealth : 100,
    maxUnemployment: maxUnemp > 0 ? maxUnemp : 100,
    maxWelfare: maxWelf > 0 ? maxWelf : 100,
    techCostTable:
      Array.isArray(raw.techCostTable) && raw.techCostTable.length > 0
        ? raw.techCostTable.map((v) => Math.max(0, Math.round(Number(v) || 0)))
        : defaults.techCostTable,
    buildingTechRequirements: {
      ...defaults.buildingTechRequirements,
      ...(raw.buildingTechRequirements ?? {}),
    },
  };
}

function getNextTechUpgradeCost(country: Country, cfg: CountryDevelopmentConfig): number {
  const table = cfg.techCostTable.length > 0 ? cfg.techCostTable : [300_000];
  const stepIndex = Math.max(0, Math.floor(country.stats.technology / Math.max(1, cfg.techGainPerUpgrade)));
  if (stepIndex < table.length) {
    return table[stepIndex];
  }
  const extraSteps = stepIndex - table.length + 1;
  return table[table.length - 1] + extraSteps * Math.max(0, cfg.techExtraStepCost);
}

function getRequiredTechForBuildingLevel(cfg: CountryDevelopmentConfig, targetLevel: number): number {
  if (targetLevel <= 1) return 0;
  const direct = cfg.buildingTechRequirements[String(targetLevel)];
  if (Number.isFinite(direct)) return clampStatValue(direct, 100);
  return clampStatValue((targetLevel - 1) * 10, 100);
}

const countryUpgradeLocks = new Set<string>();

interface BuildingProgressionProfile {
  baseTreasuryCapital: number;
  treasuryMultipliers: readonly number[];
  materialMultipliers: readonly number[];
  gainMultipliers: readonly number[];
}

// Balanced, building-purpose-aware progression curves for Levels 1..10 (index 0 = Lvl 1, index 1 = Lvl 2 = 1.00x base)
const BUILDING_PROGRESSION_PROFILES: Record<string, BuildingProgressionProfile> = {
  bank: {
    baseTreasuryCapital: 1_000_000,
    treasuryMultipliers: [0.75, 1.0, 1.5, 2.15, 3.0, 4.0, 5.2, 6.6, 8.2, 10.0],
    materialMultipliers: [0.75, 1.0, 1.5, 2.15, 3.0, 4.0, 5.2, 6.6, 8.2, 10.0],
    gainMultipliers: [0.85, 1.0, 1.4, 1.9, 2.5, 3.2, 4.0, 5.0, 6.2, 7.6],
  },
  uranium: {
    baseTreasuryCapital: 400_000,
    treasuryMultipliers: [0.7, 1.0, 1.55, 2.3, 3.3, 4.6, 6.25, 8.25, 10.6, 13.5],
    materialMultipliers: [0.75, 1.0, 1.4, 1.9, 2.5, 3.25, 4.1, 5.1, 6.25, 7.6],
    gainMultipliers: [0.85, 1.0, 1.3, 1.65, 2.05, 2.5, 3.0, 3.6, 4.3, 5.1],
  },
  steel: {
    baseTreasuryCapital: 300_000,
    treasuryMultipliers: [0.7, 1.0, 1.5, 2.15, 3.0, 4.05, 5.3, 6.8, 8.6, 10.7],
    materialMultipliers: [0.75, 1.0, 1.35, 1.8, 2.35, 3.0, 3.75, 4.6, 5.6, 6.75],
    gainMultipliers: [0.85, 1.0, 1.25, 1.55, 1.9, 2.3, 2.75, 3.25, 3.8, 4.4],
  },
  gasoline: {
    baseTreasuryCapital: 280_000,
    treasuryMultipliers: [0.7, 1.0, 1.45, 2.05, 2.8, 3.75, 4.9, 6.25, 7.85, 9.7],
    materialMultipliers: [0.75, 1.0, 1.32, 1.72, 2.2, 2.78, 3.45, 4.22, 5.1, 6.1],
    gainMultipliers: [0.85, 1.0, 1.25, 1.55, 1.9, 2.3, 2.75, 3.25, 3.8, 4.4],
  },
  diesel: {
    baseTreasuryCapital: 280_000,
    treasuryMultipliers: [0.7, 1.0, 1.45, 2.05, 2.8, 3.75, 4.9, 6.25, 7.85, 9.7],
    materialMultipliers: [0.75, 1.0, 1.32, 1.72, 2.2, 2.78, 3.45, 4.22, 5.1, 6.1],
    gainMultipliers: [0.85, 1.0, 1.25, 1.55, 1.9, 2.3, 2.75, 3.25, 3.8, 4.4],
  },
  iron: {
    baseTreasuryCapital: 220_000,
    treasuryMultipliers: [0.7, 1.0, 1.4, 1.95, 2.65, 3.5, 4.55, 5.8, 7.25, 8.9],
    materialMultipliers: [0.75, 1.0, 1.3, 1.68, 2.15, 2.7, 3.35, 4.1, 4.95, 5.9],
    gainMultipliers: [0.85, 1.0, 1.22, 1.48, 1.78, 2.12, 2.5, 2.92, 3.38, 3.9],
  },
  food: {
    baseTreasuryCapital: 150_000,
    treasuryMultipliers: [0.7, 1.0, 1.35, 1.8, 2.38, 3.08, 3.92, 4.9, 6.05, 7.4],
    materialMultipliers: [0.75, 1.0, 1.25, 1.55, 1.92, 2.35, 2.85, 3.42, 4.08, 4.85],
    gainMultipliers: [0.85, 1.0, 1.22, 1.48, 1.78, 2.12, 2.5, 2.92, 3.38, 3.9],
  },
  workforce: {
    baseTreasuryCapital: 20_000,
    treasuryMultipliers: [0.7, 1.0, 1.4, 1.9, 2.55, 3.35, 4.3, 5.45, 6.8, 8.4],
    materialMultipliers: [0.75, 1.0, 1.25, 1.55, 1.92, 2.35, 2.85, 3.42, 4.08, 4.85],
    gainMultipliers: [0.85, 1.0, 1.22, 1.48, 1.78, 2.12, 2.5, 2.92, 3.38, 3.9],
  },
};

function interpolateProgressionFactor(curve: readonly number[], targetLevel: number): number {
  const lvl = Math.max(1, Math.floor(targetLevel));
  if (lvl <= curve.length) {
    return curve[lvl - 1];
  }
  const last = curve[curve.length - 1];
  return last * (1 + 0.25 * (lvl - curve.length));
}

function roundScaledUpgradeValue(raw: number): number {
  if (raw <= 0) return 0;
  if (raw >= 1_000_000) return Math.round(raw / 10_000) * 10_000;
  if (raw >= 50_000) return Math.round(raw / 1_000) * 1_000;
  if (raw >= 1_000) return Math.round(raw / 50) * 50;
  return Math.max(1, Math.round(raw));
}

interface ComputedUpgradeSpec {
  isBuilding: boolean;
  buildingName?: string;
  currentLevel: number;
  nextLevel: number;
  maxLevel: number;
  isMaxLevel: boolean;
  requiredTech: number;
  techOk: boolean;
  costs: Array<{ resource: UpgradeResourceKey; amount: number }>;
  immediateGain: number;
  weeklyRateGain: number;
  nextTotalWeeklyOutput: number;
}

function computeUpgradeSpecForCountry(
  country: Country,
  recipe: UpgradeRecipe,
  devCfg: CountryDevelopmentConfig,
): ComputedUpgradeSpec {
  const bInfo = getBuildingForUpgradeTarget(country, recipe.id);
  const activeCosts = recipe.costs.filter((c) => c.enabled !== false);
  if (!bInfo) {
    return {
      isBuilding: false,
      currentLevel: 0,
      nextLevel: 0,
      maxLevel: 0,
      isMaxLevel: false,
      requiredTech: 0,
      techOk: true,
      costs: activeCosts.map((c) => ({ resource: c.resource, amount: Math.max(0, Math.round(c.amount)) })),
      immediateGain: Math.max(1, Math.round(recipe.gainAmount)),
      weeklyRateGain: 0,
      nextTotalWeeklyOutput: 0,
    };
  }

  const currentLevel = Math.max(0, Math.floor(bInfo.entry.level ?? 0));
  const maxLevel = Math.max(1, devCfg.buildingMaxLevel);
  const isMaxLevel = currentLevel >= maxLevel;
  const nextLevel = isMaxLevel ? currentLevel : currentLevel + 1;
  const requiredTech = isMaxLevel ? 0 : getRequiredTechForBuildingLevel(devCfg, nextLevel);
  const techOk = isMaxLevel ? true : country.stats.technology >= requiredTech;

  const profile = BUILDING_PROGRESSION_PROFILES[recipe.id] ?? BUILDING_PROGRESSION_PROFILES.iron;
  const tMult = interpolateProgressionFactor(profile.treasuryMultipliers, nextLevel);
  const mMult = interpolateProgressionFactor(profile.materialMultipliers, nextLevel);
  const gMult = interpolateProgressionFactor(profile.gainMultipliers, nextLevel);

  const scaledCosts: Array<{ resource: UpgradeResourceKey; amount: number }> = [];
  const hasExplicitTreasuryEntry = recipe.costs.some((c) => c.resource === 'treasury');

  if (!hasExplicitTreasuryEntry && profile.baseTreasuryCapital > 0) {
    scaledCosts.push({
      resource: 'treasury',
      amount: roundScaledUpgradeValue(profile.baseTreasuryCapital * tMult),
    });
  }

  for (const c of activeCosts) {
    const mult = c.resource === 'treasury' ? tMult : mMult;
    scaledCosts.push({
      resource: c.resource,
      amount: roundScaledUpgradeValue(c.amount * mult),
    });
  }

  const prodSpec = BUILDING_PRODUCTION_TABLE.find((s) => s.resourceKey === recipe.id);
  const weeklyRateGain = prodSpec ? prodSpec.ratePerLevel : 0;
  const buildingCount = bInfo.entry.count !== undefined ? Math.max(0, Math.floor(bInfo.entry.count)) : 1;
  const nextTotalWeeklyOutput = weeklyRateGain * Math.max(1, buildingCount) * nextLevel;
  const immediateGain = roundScaledUpgradeValue(recipe.gainAmount * gMult);

  return {
    isBuilding: true,
    buildingName: bInfo.name,
    currentLevel,
    nextLevel,
    maxLevel,
    isMaxLevel,
    requiredTech,
    techOk,
    costs: scaledCosts,
    immediateGain,
    weeklyRateGain: weeklyRateGain * Math.max(1, buildingCount),
    nextTotalWeeklyOutput,
  };
}

function getRoleProgressMultiplier(currentVal: number, maxVal: number, isInverse = false): number {
  const safeMax = Math.max(1, maxVal);
  const progress = isInverse
    ? Math.max(0, Math.min(safeMax, safeMax - currentVal))
    : Math.max(0, Math.min(safeMax, currentVal));
  const ratio = progress / safeMax;
  if (ratio >= 0.8) return 2.45;
  if (ratio >= 0.6) return 1.95;
  if (ratio >= 0.4) return 1.55;
  if (ratio >= 0.2) return 1.25;
  return 1.0;
}

function getNextSecurityUpgradeCost(country: Country, cfg: CountryDevelopmentConfig): number {
  const mult = getRoleProgressMultiplier(country.stats.security, cfg.maxSecurity, false);
  return roundScaledUpgradeValue(cfg.securityWorkforceCost * mult);
}

function getNextHealthUpgradeCost(country: Country, cfg: CountryDevelopmentConfig): number {
  const mult = getRoleProgressMultiplier(country.stats.health, cfg.maxHealth, false);
  return roundScaledUpgradeValue(cfg.healthMoneyCost * mult);
}

function getNextUnemploymentUpgradeCosts(
  country: Country,
  cfg: CountryDevelopmentConfig,
): { moneyCost: number; workforceCost: number } {
  const mult = getRoleProgressMultiplier(country.stats.unemployment, cfg.maxUnemployment, true);
  return {
    moneyCost: roundScaledUpgradeValue(cfg.unemploymentMoneyCost * mult),
    workforceCost: roundScaledUpgradeValue(cfg.unemploymentWorkforceCost * mult),
  };
}

function getNextWelfareUpgradeCost(country: Country, cfg: CountryDevelopmentConfig): number {
  const mult = getRoleProgressMultiplier(country.stats.welfare, cfg.maxWelfare, false);
  return roundScaledUpgradeValue(cfg.welfareMoneyCost * mult);
}

function computeWelfareGainBreakdown(
  country: Country,
  cfg: CountryDevelopmentConfig,
): {
  totalGain: number;
  baseGain: number;
  healthBonus: number;
  securityBonus: number;
  unemploymentMod: number;
  economyBonus: number;
} {
  const baseGain = Math.max(1, cfg.welfareBaseGain);
  const healthBonus =
    country.stats.health >= cfg.welfareGoodHealthThreshold
      ? cfg.welfareHighHealthBonus
      : country.stats.health <= cfg.welfareLowHealthThreshold
        ? -cfg.welfareLowHealthPenalty
        : 0;
  const securityBonus =
    country.stats.security >= cfg.welfareGoodSecurityThreshold
      ? cfg.welfareHighSecurityBonus
      : country.stats.security <= cfg.welfareLowSecurityThreshold
        ? -cfg.welfareLowSecurityPenalty
        : 0;
  const unemploymentMod =
    country.stats.unemployment >= cfg.welfareHighUnemploymentThreshold
      ? -cfg.welfareHighUnemploymentPenalty
      : country.stats.unemployment <= 15
        ? 1
        : 0;
  const economyBonus =
    country.economy.economicProfit >= cfg.welfareEconomicBonusThreshold ? cfg.welfareEconomicBonus : 0;
  const totalGain = Math.max(1, baseGain + healthBonus + securityBonus + unemploymentMod + economyBonus);
  return { totalGain, baseGain, healthBonus, securityBonus, unemploymentMod, economyBonus };
}

type DevStatKey = 'technology' | 'security' | 'health' | 'unemployment' | 'welfare';

function buildStatBar(value: number, max = 100): string {
  const v = clampStatValue(value, max);
  const filled = Math.round((v / Math.max(1, max)) * 10);
  return `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, 10 - filled))} ${formatNumber(v)}/${formatNumber(max)}`;
}

function getUnlockedBuildingLevelHint(tech: number, cfg: CountryDevelopmentConfig): number {
  let unlocked = 1;
  for (let lvl = 2; lvl <= cfg.buildingMaxLevel; lvl += 1) {
    if (tech >= getRequiredTechForBuildingLevel(cfg, lvl)) {
      unlocked = lvl;
    } else {
      break;
    }
  }
  return unlocked;
}

function getCyberEspionageConfig(db: WopDatabase): CyberEspionageConfig {
  return normalizeCyberEspionageConfig(db.settings.cyberEspionageConfig);
}

function splitLabelEmoji(labeledText: string): { emoji: string; name: string } {
  const trimmed = labeledText.trim();
  const spaceIdx = trimmed.indexOf(' ');
  if (spaceIdx === -1) return { emoji: '', name: trimmed };
  return {
    emoji: trimmed.slice(0, spaceIdx).trim(),
    name: trimmed.slice(spaceIdx + 1).trim(),
  };
}

function formatResourceNameAmountEmoji(resKey: UpgradeResourceKey, amount: number): string {
  const { emoji, name } = splitLabelEmoji(RESOURCE_LABELS[resKey] || resKey);
  return `${name} ${formatNumber(amount)}${emoji ? ` ${emoji}` : ''}`;
}

function formatTradeCargoNameAmountEmoji(itemKey: TradeableItemKey, amount: number): string {
  const item = TRADEABLE_ITEMS.find((i) => i.key === itemKey);
  const emoji = item ? splitLabelEmoji(item.label).emoji : '📦';
  const name = item?.shortLabel || String(itemKey);
  return `${name} ${formatNumber(amount)}${emoji ? ` ${emoji}` : ''}`;
}

function getCyberEspionageUses(country: Country): number {
  return Math.max(0, Math.floor(country.cyberEspionageUses ?? 0));
}

function buildCyberEspionageBuyText(db: WopDatabase, country: Country): string {
  const cfg = getCyberEspionageConfig(db);
  const activeCosts = cfg.costs.filter((c) => c.enabled !== false && c.amount > 0);
  const uses = getCyberEspionageUses(country);

  const costLines =
    activeCosts.length > 0
      ? activeCosts.map((c) => {
          const owned = getCountryResourceAmount(country, c.resource);
          const ok = owned >= c.amount;
          return `▫️ ${escapeHtml(formatResourceNameAmountEmoji(c.resource, c.amount))} — موجودی: <b>${formatNumber(owned)}</b> ${ok ? '✅' : '❌ کمبود'}`;
        })
      : ['<i>بدون هزینه منبع (رایگان)</i>'];

  return [
    `🖥 <b>مهندسی سایبری — ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `⚙️ <b>وضعیت سیستم:</b> ${cfg.enabled ? '🟢 فعال' : '🔴 غیرفعال'}`,
    `🔢 <b>سهمیه موجود:</b> <b>${formatNumber(uses)}</b> عدد ${uses > 0 ? '✅' : '🔒'}`,
    '━━━━━━━━━━━━━━━━━━━━',
    '📦 <b>هزینه هر ۱ سهمیه:</b>',
    ...costLines,
  ].join('\n');
}

function buildCyberEspionageBuyKeyboard(
  db: WopDatabase,
  country: Country,
  panelOwnerId: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const cfg = getCyberEspionageConfig(db);
  const uses = getCyberEspionageUses(country);
  const rows: InlineKeyboard = [];
  if (cfg.enabled) {
    rows.push([{ text: '🛒 خرید ۱ عدد مهندسی سایبری', callback_data: `${p}:cyber_buy_exec` }]);
  }
  if (uses > 0) {
    rows.push([{ text: `🔍 اسکن تجارت‌های فعال (${formatNumber(uses)} عدد موجود)`, callback_data: `${p}:cyber_esp` }]);
  }
  rows.push([{ text: '🔙 بازگشت به بخش رول', callback_data: `${p}:role` }]);
  return rows;
}

function executeCyberEspionageScanAtomic(
  db: WopDatabase,
  spyCountry: Country,
  callbackId?: string,
):
  | {
      ok: true;
      reportHtml: string;
      alertSummary: string;
      groupNotifications: BotAction[];
      activeCount: number;
      remainingUses: number;
    }
  | { ok: false; error: string } {
  const cfg = getCyberEspionageConfig(db);
  if (!cfg.enabled) {
    return { ok: false, error: '⛔ سیستم مهندسی سایبری در حال حاضر توسط مالک غیرفعال است.' };
  }
  if (callbackId && db.processedEspionageCallbacks?.[callbackId]) {
    return { ok: false, error: '⚠️ این درخواست اسکن سایبری قبلاً پردازش شده است.' };
  }
  const currentUses = getCyberEspionageUses(spyCountry);
  if (currentUses <= 0) {
    return {
      ok: false,
      error: '⛔ موجودی مهندسی سایبری شما صفر (۰ عدد) است! ابتدا از بخش «🎭 رول» سهمیه جدید خریداری کنید.',
    };
  }

  // Deduct 1 unit atomically and record callback idempotency before emitting results
  const remainingUses = currentUses - 1;
  spyCountry.cyberEspionageUses = remainingUses;
  if (callbackId) {
    if (!db.processedEspionageCallbacks) db.processedEspionageCallbacks = {};
    db.processedEspionageCallbacks[callbackId] = new Date().toISOString();
    const cbKeys = Object.keys(db.processedEspionageCallbacks);
    if (cbKeys.length > 500) {
      for (const oldKey of cbKeys.slice(0, cbKeys.length - 500)) {
        delete db.processedEspionageCallbacks[oldKey];
      }
    }
  }

  const nowMs = Date.now();
  const activeTrades = db.trades.filter(
    (t) =>
      t.status === 'in_transit' &&
      (!t.arrivesAt || (Number.isFinite(Date.parse(t.arrivesAt)) && nowMs < Date.parse(t.arrivesAt))),
  );

  const airTrades = activeTrades.filter((t) => t.route === 'air');
  const seaTrades = activeTrades.filter((t) => t.route === 'sea');

  const formatTradeLine = (t: TradeOfferRecord, idx: number): string => {
    const c1 = db.countries.find((c) => c.id === t.fromCountryId);
    const c2 = db.countries.find((c) => c.id === t.toCountryId);
    const name1 = `${c1?.flag ? `${c1.flag} ` : ''}${t.fromCountryName}`;
    const name2 = `${c2?.flag ? `${c2.flag} ` : ''}${t.toCountryName}`;
    const offerStr = formatTradeCargoNameAmountEmoji(t.offerItem, t.offerAmount);
    const wantStr = formatTradeCargoNameAmountEmoji(t.wantItem, t.wantAmount);
    return [
      `${idx + 1}. <b>${escapeHtml(name1)} ↔ ${escapeHtml(name2)}</b>`,
      `   📦 <b>محموله ارسالی:</b> ${escapeHtml(offerStr)}`,
      `   🔁 <b>درخواستی متقابل:</b> ${escapeHtml(wantStr)}`,
    ].join('\n');
  };

  const reportHtml = [
    `🖥 <b>گزارش مهندسی سایبری — ${escapeHtml(spyCountry.flag)} ${escapeHtml(spyCountry.name)}</b>`,
    `🔢 <b>سهمیه باقی‌مانده:</b> <b>${formatNumber(remainingUses)} عدد</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `✈️ <b>تجارت‌های هوایی فعال (${airTrades.length}):</b>`,
    ...(airTrades.length > 0 ? airTrades.map(formatTradeLine) : ['<i>هیچ کاروان هوایی فعالی در مسیر نیست.</i>']),
    '━━━━━━━━━━━━━━━━━━━━',
    `🚢 <b>تجارت‌های دریایی فعال (${seaTrades.length}):</b>`,
    ...(seaTrades.length > 0 ? seaTrades.map(formatTradeLine) : ['<i>هیچ کاروان دریایی فعالی در مسیر نیست.</i>']),
  ].join('\n');

  if (!db.processedEspionageDiscoveries) db.processedEspionageDiscoveries = {};
  const groupNotifications: BotAction[] = [];

  for (const t of activeTrades) {
    const discKey = `${spyCountry.id}:${t.id}`;
    if (db.processedEspionageDiscoveries[discKey]) continue;
    db.processedEspionageDiscoveries[discKey] = new Date().toISOString();

    if (spyCountry.groupId !== null) {
      const c1 = db.countries.find((c) => c.id === t.fromCountryId);
      const c2 = db.countries.find((c) => c.id === t.toCountryId);
      const name1 = `${c1?.flag ? `${c1.flag} ` : ''}${t.fromCountryName}`;
      const name2 = `${c2?.flag ? `${c2.flag} ` : ''}${t.toCountryName}`;
      const routeLabel = t.route === 'air' ? '✈️ تجارت هوایی' : '🚢 تجارت دریایی';
      const notifHtml = [
        '🔍 <b>کشف محموله تجاری فعال</b>',
        '━━━━━━━━━━━━━━━━━━━━',
        `<b>نوع مسیر:</b> ${routeLabel}`,
        `<b>کشورها:</b> ${escapeHtml(name1)} ↔ ${escapeHtml(name2)}`,
        `<b>محموله:</b> ${escapeHtml(formatTradeCargoNameAmountEmoji(t.offerItem, t.offerAmount))}`,
        `<b>محموله متقابل:</b> ${escapeHtml(formatTradeCargoNameAmountEmoji(t.wantItem, t.wantAmount))}`,
      ].join('\n');

      groupNotifications.push({
        type: 'sendMessage',
        chatId: spyCountry.groupId,
        parseMode: 'HTML',
        text: notifHtml,
      });
    }
  }

  saveDatabase(db);

  const alertSummary =
    activeTrades.length === 0
      ? `🔍 اسکن سایبری انجام شد: کاروان فعالی یافت نشد. (باقی‌مانده: ${remainingUses} عدد)`
      : `🔍 ${activeTrades.length} کاروان فعال کشف شد (✈️ ${airTrades.length} | 🚢 ${seaTrades.length}). باقی‌مانده: ${remainingUses} عدد.`;

  return {
    ok: true,
    reportHtml,
    alertSummary,
    groupNotifications,
    activeCount: activeTrades.length,
    remainingUses,
  };
}

function buildOwnerCyberConfigText(db: WopDatabase): string {
  const cfg = getCyberEspionageConfig(db);
  const costLines =
    cfg.costs.length > 0
      ? cfg.costs.map((c, idx) => {
          const badge = c.enabled === false ? '🔴 غیرفعال' : '🟢 فعال';
          return `${idx + 1}. ${escapeHtml(formatResourceNameAmountEmoji(c.resource, c.amount))} — (${badge})`;
        })
      : ['<i>هیچ شرط منبعی تعریف نشده است.</i>'];

  return [
    '🖥 <b>تنظیمات مهندسی سایبری (Cyber Espionage)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `⚙️ <b>وضعیت سیستم:</b> ${cfg.enabled ? '🟢 <b>فعال</b>' : '🔴 <b>غیرفعال</b>'}`,
    '',
    '📦 <b>هزینه و منابع مورد نیاز خرید برای هر کشور:</b>',
    ...costLines,
  ].join('\n');
}

function buildOwnerCyberConfigKeyboard(db: WopDatabase): InlineKeyboard {
  const cfg = getCyberEspionageConfig(db);
  const rows: InlineKeyboard = [
    [
      {
        text: cfg.enabled ? '🔴 غیرفعال کردن سیستم سایبری' : '🟢 فعال کردن سیستم سایبری',
        callback_data: 'cybercfg:toggle_sys',
      },
    ],
  ];

  cfg.costs.forEach((c, idx) => {
    const labelStr = formatResourceNameAmountEmoji(c.resource, c.amount);
    rows.push([
      { text: `🔄 ${labelStr}`, callback_data: `cybercfg:res:${idx}` },
      { text: '✏️ مقدار', callback_data: `cybercfg:amt:${idx}` },
      { text: '🗑 حذف', callback_data: `cybercfg:del:${idx}` },
    ]);
  });

  rows.push([{ text: '➕ افزودن منبع مورد نیاز', callback_data: 'cybercfg:add' }]);
  rows.push([{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }]);
  return rows;
}

function buildRoleDashboardText(db: WopDatabase, country: Country, rank: 'leader' | 'admin' | 'normaluser'): string {
  const cfg = getDevConfig(db);
  const nextTechCost = getNextTechUpgradeCost(country, cfg);
  const nextSecurityCost = getNextSecurityUpgradeCost(country, cfg);
  const nextHealthCost = getNextHealthUpgradeCost(country, cfg);
  const nextUnemploymentCosts = getNextUnemploymentUpgradeCosts(country, cfg);
  const nextWelfareCost = getNextWelfareUpgradeCost(country, cfg);
  const unlockedLvl = getUnlockedBuildingLevelHint(country.stats.technology, cfg);
  const wBreakdown = computeWelfareGainBreakdown(country, cfg);
  const lockedRewards = (db.lockedTreasuryRewards ?? []).filter(
    (r) => r.attackerCountryId === country.id && r.status === 'locked',
  );
  const lockedLines =
    lockedRewards.length > 0
      ? [
          '',
          '🔒 <b>پاداش‌های قفل‌شده تصاحب شهر (۱۰٪ خزانه هدف):</b>',
          ...lockedRewards.map((r) => {
            const needSec = Math.max(0, r.baselineSecurity + r.requiredSecurityGain - country.stats.security);
            const needWel = Math.max(0, r.baselineWelfare + r.requiredWelfareGain - country.stats.welfare);
            return (
              `• شهر <b>${escapeHtml(r.cityName)}</b>: <b>${formatNumber(r.amount)}</b> 💰` +
              ` (باقی‌مانده: 🛡 امنیت +${needSec} | ❤️ رفاه +${needWel})`
            );
          }),
        ]
      : [];

  return [
    `🎭 <b>وضعیت رول و شاخص‌های کشور ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    [
      '<blockquote>',
      '🔬 <b>تکنولوژی</b>',
      '',
      `📊 وضعیت: <code>${buildStatBar(country.stats.technology, cfg.maxTechnology)}</code>`,
      `🏗 سقف لول ساختمان‌ها: <b>${unlockedLvl}</b> از <b>${cfg.buildingMaxLevel}</b>`,
      '',
      `💰 ارتقای بعدی (+${cfg.techGainPerUpgrade}): ${country.stats.technology >= cfg.maxTechnology ? '<b>تکمیل شده ✅</b>' : `<b>${formatNumber(nextTechCost)}</b> پول`}`,
      '</blockquote>',
    ].join('\n').replace('<blockquote>\n', '<blockquote>').replace('\n</blockquote>', '</blockquote>'),
    [
      '<blockquote>',
      '🛡 <b>امنیت</b>',
      '',
      `📊 وضعیت: <code>${buildStatBar(country.stats.security, cfg.maxSecurity)}</code>`,
      '',
      `👷 ارتقای بعدی (+${cfg.securityGain}): ${country.stats.security >= cfg.maxSecurity ? '<b>تکمیل شده ✅</b>' : `<b>${formatNumber(nextSecurityCost)}</b> نیروی کار`}`,
      '</blockquote>',
    ].join('\n').replace('<blockquote>\n', '<blockquote>').replace('\n</blockquote>', '</blockquote>'),
    [
      '<blockquote>',
      '🏥 <b>بهداشت</b>',
      '',
      `📊 وضعیت: <code>${buildStatBar(country.stats.health, cfg.maxHealth)}</code>`,
      '',
      `💰 ارتقای بعدی (+${cfg.healthGain}): ${country.stats.health >= cfg.maxHealth ? '<b>تکمیل شده ✅</b>' : `<b>${formatNumber(nextHealthCost)}</b> پول`}`,
      '</blockquote>',
    ].join('\n').replace('<blockquote>\n', '<blockquote>').replace('\n</blockquote>', '</blockquote>'),
    [
      '<blockquote>',
      '📉 <b>نرخ بیکاری</b>',
      '',
      `📊 وضعیت: <code>${buildStatBar(country.stats.unemployment, cfg.maxUnemployment)}</code> <i>(کمتر = بهتر)</i>`,
      '',
      `💼 اشتغال‌زایی (-${cfg.unemploymentReduction}%): ${country.stats.unemployment <= 0 ? '<b>بیکاری ۰٪ ✅</b>' : `<b>${formatNumber(nextUnemploymentCosts.moneyCost)}</b> پول + <b>${formatNumber(nextUnemploymentCosts.workforceCost)}</b> نیروی کار`}`,
      '</blockquote>',
    ].join('\n').replace('<blockquote>\n', '<blockquote>').replace('\n</blockquote>', '</blockquote>'),
    [
      '<blockquote>',
      '❤️ <b>رفاه عمومی و رضایت مردم</b>',
      '',
      `📊 وضعیت: <code>${buildStatBar(country.stats.welfare, cfg.maxWelfare)}</code>`,
      '',
      `🌟 طرح رفاه (+${wBreakdown.totalGain}): ${country.stats.welfare >= cfg.maxWelfare ? '<b>تکمیل شده ✅</b>' : `<b>${formatNumber(nextWelfareCost)}</b> پول`}`,
      '</blockquote>',
    ].join('\n').replace('<blockquote>\n', '<blockquote>').replace('\n</blockquote>', '</blockquote>'),
    [
      '<blockquote>',
      '🖥 <b>مهندسی سایبری</b>',
      '',
      `📦 سهمیه موجود: <b>${formatNumber(getCyberEspionageUses(country))}</b> عدد`,
      '</blockquote>',
    ].join('\n').replace('<blockquote>\n', '<blockquote>').replace('\n</blockquote>', '</blockquote>'),
    ...lockedLines,
    ...(rank === 'leader'
      ? ['━━━━━━━━━━━━━━━━━━━━', '<b>بخش مورد نظر را برای ارتقا انتخاب کنید:</b>']
      : []),
  ].join('\n');
}

function buildRoleDashboardKeyboard(
  country: Country,
  rank: 'leader' | 'admin' | 'normaluser',
  panelOwnerId: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  if (rank !== 'leader') {
    return [[{ text: '🔙 بازگشت به پنل', callback_data: `${p}:home` }]];
  }
  const cyberUses = getCyberEspionageUses(country);
  return [
    [
      { text: `🔬 ارتقا تکنولوژی (${country.stats.technology}/100)`, callback_data: `${p}:dev_v:technology` },
      { text: `🛡 ارتقا امنیت (${country.stats.security}/100)`, callback_data: `${p}:dev_v:security` },
    ],
    [
      { text: `🏥 ارتقا بهداشت (${country.stats.health}/100)`, callback_data: `${p}:dev_v:health` },
      { text: `📉 کاهش بیکاری (${country.stats.unemployment}%)`, callback_data: `${p}:dev_v:unemployment` },
    ],
    [{ text: `❤️ طرح رفاه و رضایت مردم (${country.stats.welfare}/100)`, callback_data: `${p}:dev_v:welfare` }],
    [
      {
        text: `🖥 مهندسی سایبری (${formatNumber(cyberUses)} عدد)`,
        callback_data: `${p}:cyber_buy`,
      },
    ],
    [{ text: '🔙 بازگشت به پنل', callback_data: `${p}:home` }],
  ];
}

function buildDevConfirmText(db: WopDatabase, country: Country, stat: DevStatKey): string {
  const cfg = getDevConfig(db);
  if (stat === 'technology') {
    const cost = getNextTechUpgradeCost(country, cfg);
    const nextTech = Math.min(cfg.maxTechnology, country.stats.technology + cfg.techGainPerUpgrade);
    const curLvl = getUnlockedBuildingLevelHint(country.stats.technology, cfg);
    const nextLvl = getUnlockedBuildingLevelHint(nextTech, cfg);
    const enough = country.economy.treasury >= cost;
    return [
      `🔬 <b>پژوهش و ارتقای تکنولوژی — ${escapeHtml(country.name)}</b>`,
      '━━━━━━━━━━━━━━━━━━━━',
      `📊 <b>تکنولوژی فعلی:</b> <b>${country.stats.technology} / ${cfg.maxTechnology}</b>`,
      `⬆️ <b>پس از ارتقا:</b> <b>${nextTech} / ${cfg.maxTechnology}</b> (+${cfg.techGainPerUpgrade})`,
      `🏗 <b>سقف لول مجاز ساختمان‌ها:</b> لول <b>${curLvl}</b> ⬅️ لول <b>${nextLvl}</b>`,
      '━━━━━━━━━━━━━━━━━━━━',
      `💰 <b>هزینه مورد نیاز (پله‌ای):</b> <b>${formatNumber(cost)}</b> پول`,
      `🏦 <b>موجودی خزانه شما:</b> <b>${formatNumber(country.economy.treasury)}</b>  ${enough ? '✅' : '❌ کمبود'}`,
      '',
      '<i>تکنولوژی سقف لول ساختمان‌ها (بانک، کارخانه‌ها و استخدام نیرو) را تعیین می‌کند.</i>',
    ].join('\n');
  }
  if (stat === 'security') {
    const reqCost = getNextSecurityUpgradeCost(country, cfg);
    const nextVal = Math.min(cfg.maxSecurity, country.stats.security + cfg.securityGain);
    const enough = country.economy.workforce >= reqCost;
    return [
      `🛡 <b>تقویت امنیت داخلی کشور — ${escapeHtml(country.name)}</b>`,
      '━━━━━━━━━━━━━━━━━━━━',
      `📊 <b>امنیت فعلی:</b> <b>${country.stats.security} / ${cfg.maxSecurity}</b>`,
      `⬆️ <b>پس از ارتقا:</b> <b>${nextVal} / ${cfg.maxSecurity}</b> (+${cfg.securityGain})`,
      `❤️ <b>تاثیر مثبت بر رضایت مردم:</b> <b>+${cfg.welfareOnSecurityUpgrade}</b> رفاه`,
      '━━━━━━━━━━━━━━━━━━━━',
      `👷 <b>نیروی کار مورد نیاز (پلکانی):</b> <b>${formatNumber(reqCost)}</b>`,
      `📦 <b>نیروی کار فعلی شما:</b> <b>${formatNumber(country.economy.workforce)}</b>  ${enough ? '✅' : '❌ کمبود'}`,
    ].join('\n');
  }
  if (stat === 'health') {
    const reqCost = getNextHealthUpgradeCost(country, cfg);
    const nextVal = Math.min(cfg.maxHealth, country.stats.health + cfg.healthGain);
    const enough = country.economy.treasury >= reqCost;
    return [
      `🏥 <b>توسعه شبکه بهداشت و درمان — ${escapeHtml(country.name)}</b>`,
      '━━━━━━━━━━━━━━━━━━━━',
      `📊 <b>درصد بهداشت فعلی:</b> <b>${country.stats.health}% / ${cfg.maxHealth}%</b>`,
      `⬆️ <b>پس از ارتقا:</b> <b>${nextVal}% / ${cfg.maxHealth}%</b> (+${cfg.healthGain}%)`,
      `❤️ <b>تاثیر مثبت بر رضایت مردم:</b> <b>+${cfg.welfareOnHealthUpgrade}</b> رفاه`,
      '━━━━━━━━━━━━━━━━━━━━',
      `💰 <b>بودجه مورد نیاز (پلکانی):</b> <b>${formatNumber(reqCost)}</b> پول`,
      `🏦 <b>خزانه فعلی شما:</b> <b>${formatNumber(country.economy.treasury)}</b>  ${enough ? '✅' : '❌ کمبود'}`,
    ].join('\n');
  }
  if (stat === 'unemployment') {
    const reqCosts = getNextUnemploymentUpgradeCosts(country, cfg);
    const nextVal = Math.max(0, country.stats.unemployment - cfg.unemploymentReduction);
    const enoughMoney = country.economy.treasury >= reqCosts.moneyCost;
    const enoughWorkforce = country.economy.workforce >= reqCosts.workforceCost;
    return [
      `📉 <b>برنامه اشتغال‌زایی و کاهش بیکاری — ${escapeHtml(country.name)}</b>`,
      '━━━━━━━━━━━━━━━━━━━━',
      `📊 <b>نرخ بیکاری فعلی:</b> <b>${country.stats.unemployment}%</b>`,
      `⬇️ <b>پس از اجرا:</b> <b>${nextVal}%</b> (-${cfg.unemploymentReduction}%)`,
      `❤️ <b>تاثیر مثبت بر رضایت مردم:</b> <b>+${cfg.welfareOnUnemploymentFix}</b> رفاه`,
      '━━━━━━━━━━━━━━━━━━━━',
      `💰 <b>بودجه مورد نیاز (پلکانی):</b> <b>${formatNumber(reqCosts.moneyCost)}</b> پول (موجودی: <b>${formatNumber(country.economy.treasury)}</b> ${enoughMoney ? '✅' : '❌'})`,
      `👷 <b>نیروی کار مورد نیاز (پلکانی):</b> <b>${formatNumber(reqCosts.workforceCost)}</b> (موجودی: <b>${formatNumber(country.economy.workforce)}</b> ${enoughWorkforce ? '✅' : '❌'})`,
    ].join('\n');
  }
  const reqWelfareCost = getNextWelfareUpgradeCost(country, cfg);
  const w = computeWelfareGainBreakdown(country, cfg);
  const nextVal = Math.min(cfg.maxWelfare, country.stats.welfare + w.totalGain);
  const enough = country.economy.treasury >= reqWelfareCost;
  return [
    `❤️ <b>طرح بهبود رفاه عمومی و رضایت شهروندان — ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `📊 <b>رفاه فعلی:</b> <b>${country.stats.welfare} / ${cfg.maxWelfare}</b>`,
    `⬆️ <b>پس از سرمایه‌گذاری:</b> <b>${nextVal} / ${cfg.maxWelfare}</b> (<b>+${w.totalGain}</b>)`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🧾 <b>جزئیات محاسبه بازدهی رفاه:</b>`,
    `▫️ اثر پایه طرح: <b>+${w.baseGain}</b>`,
    `▫️ تاثیر بهداشت (${country.stats.health}%): <b>${w.healthBonus >= 0 ? `+${w.healthBonus}` : w.healthBonus}</b>`,
    `▫️ تاثیر امنیت (${country.stats.security}): <b>${w.securityBonus >= 0 ? `+${w.securityBonus}` : w.securityBonus}</b>`,
    `▫️ تاثیر بیکاری (${country.stats.unemployment}%): <b>${w.unemploymentMod >= 0 ? `+${w.unemploymentMod}` : w.unemploymentMod}</b>`,
    `▫️ رونق اقتصادی: <b>${w.economyBonus > 0 ? `+${w.economyBonus}` : '۰'}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `💰 <b>هزینه مورد نیاز (پلکانی):</b> <b>${formatNumber(reqWelfareCost)}</b> پول`,
    `🏦 <b>موجودی خزانه شما:</b> <b>${formatNumber(country.economy.treasury)}</b>  ${enough ? '✅' : '❌ کمبود'}`,
  ].join('\n');
}

function buildDevConfirmKeyboard(panelOwnerId: number, stat: DevStatKey): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  return [
    [{ text: '✅ تایید و اجرای ارتقا', callback_data: `${p}:dev_x:${stat}` }],
    [{ text: '🔙 بازگشت به بخش رول', callback_data: `${p}:role` }],
  ];
}

function buildDevConfigText(db: WopDatabase): string {
  const cfg = getDevConfig(db);
  return [
    '📊 <b>تنظیمات سیستم تکنولوژی، ساختمان‌ها و شاخص‌های رول (۰ تا ۱۰۰)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🔬 <b>تکنولوژی (+${cfg.techGainPerUpgrade} هر بار):</b> جدول پلکانی: <code>${cfg.techCostTable.join(' , ')}</code>`,
    `   └ افزایش هر پله پس از جدول: <b>${formatNumber(cfg.techExtraStepCost)}</b> | سقف: <b>${cfg.maxTechnology}</b>`,
    `🏗 <b>سقف لول ساختمان‌ها:</b> <b>${cfg.buildingMaxLevel}</b> (پیش‌نیاز لول ۲..${cfg.buildingMaxLevel} قابل ویرایش)`,
    `🛡 <b>امنیت (+${cfg.securityGain}):</b> هزینه <b>${formatNumber(cfg.securityWorkforceCost)}</b> نیروی کار | سقف: <b>${cfg.maxSecurity}</b> (+${cfg.welfareOnSecurityUpgrade} رفاه)`,
    `🏥 <b>بهداشت (+${cfg.healthGain}%):</b> هزینه <b>${formatNumber(cfg.healthMoneyCost)}</b> پول | سقف: <b>${cfg.maxHealth}</b> (+${cfg.welfareOnHealthUpgrade} رفاه)`,
    `📉 <b>کاهش بیکاری (-${cfg.unemploymentReduction}%):</b> <b>${formatNumber(cfg.unemploymentMoneyCost)}</b> پول + <b>${formatNumber(cfg.unemploymentWorkforceCost)}</b> نیروی کار (+${cfg.welfareOnUnemploymentFix} رفاه)`,
    `❤️ <b>رفاه عمومی (سقف ${cfg.maxWelfare}):</b> هزینه <b>${formatNumber(cfg.welfareMoneyCost)}</b> پول | پایه: <b>+${cfg.welfareBaseGain}</b> | افت در حمله: <b>-${cfg.welfarePenaltyOnAttack}</b>`,
    `   └ پاداش بهداشت بالا / امنیت بالا / منفی بیکاری: <b>+${cfg.welfareHighHealthBonus}</b> / <b>+${cfg.welfareHighSecurityBonus}</b> / <b>-${cfg.welfareHighUnemploymentPenalty}</b>`,
  ].join('\n');
}

function buildDevConfigKeyboard(
  ownerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  const p = `devcfg`;
  const backCb = backMode === 'grp' ? `grp:${ownerId}:home` : 'own:home';
  return [
    [
      { text: '🔬 جدول هزینه تکنولوژی', callback_data: `${p}:edit:${ownerId}:techCostTable:${backMode}` },
      { text: '➕ افزایش پله‌ای بعد جدول', callback_data: `${p}:edit:${ownerId}:techExtraStepCost:${backMode}` },
    ],
    [
      { text: '🏗 پیش‌نیاز تکنولوژی ساختمان‌ها', callback_data: `${p}:breqs:${ownerId}:${backMode}` },
      { text: '🔝 سقف لول ساختمان‌ها', callback_data: `${p}:edit:${ownerId}:buildingMaxLevel:${backMode}` },
    ],
    [
      { text: '🛡 هزینه نیروی کار امنیت', callback_data: `${p}:edit:${ownerId}:securityWorkforceCost:${backMode}` },
      { text: '🏥 هزینه پول بهداشت', callback_data: `${p}:edit:${ownerId}:healthMoneyCost:${backMode}` },
    ],
    [
      { text: '📉 هزینه پول اشتغال', callback_data: `${p}:edit:${ownerId}:unemploymentMoneyCost:${backMode}` },
      { text: '👷 نیروی کار اشتغال', callback_data: `${p}:edit:${ownerId}:unemploymentWorkforceCost:${backMode}` },
    ],
    [
      { text: '❤️ هزینه طرح رفاه', callback_data: `${p}:edit:${ownerId}:welfareMoneyCost:${backMode}` },
      { text: '💥 افت رفاه در حمله', callback_data: `${p}:edit:${ownerId}:welfarePenaltyOnAttack:${backMode}` },
    ],
    [
      { text: '🌟 سود پایه رفاه', callback_data: `${p}:edit:${ownerId}:welfareBaseGain:${backMode}` },
      { text: '⚖️ ضریب بهداشت/امنیت/بیکاری', callback_data: `${p}:weights:${ownerId}:${backMode}` },
    ],
    [{ text: '🔙 بازگشت', callback_data: backCb }],
  ];
}

function buildBuildingTechReqsText(db: WopDatabase): string {
  const cfg = getDevConfig(db);
  const lines: string[] = [];
  for (let lvl = 2; lvl <= cfg.buildingMaxLevel; lvl += 1) {
    const req = getRequiredTechForBuildingLevel(cfg, lvl);
    lines.push(`▫️ <b>ساختمان لول ${lvl}:</b> تکنولوژی مورد نیاز = <b>${req}</b>`);
  }
  return [
    '🏗 <b>تنظیم تکنولوژی مورد نیاز برای ارتقای ساختمان‌ها</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    ...lines,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>روی هر لول کلیک کنید تا تکنولوژی لازم برای ارتقا به آن لول را تغییر دهید:</b>',
  ].join('\n');
}

function buildBuildingTechReqsKeyboard(
  db: WopDatabase,
  ownerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  const cfg = getDevConfig(db);
  const rows: InlineKeyboard = [];
  let row: InlineButton[] = [];
  for (let lvl = 2; lvl <= cfg.buildingMaxLevel; lvl += 1) {
    const req = getRequiredTechForBuildingLevel(cfg, lvl);
    row.push({
      text: `لول ${lvl} (تک ${req})`,
      callback_data: `devcfg:edit:${ownerId}:req_${lvl}:${backMode}`,
    });
    if (row.length === 2) {
      rows.push(row);
      row = [];
    }
  }
  if (row.length > 0) rows.push(row);
  rows.push([{ text: '🔙 بازگشت به تنظیمات توسعه', callback_data: `devcfg:open:${ownerId}:${backMode}` }]);
  return rows;
}

function buildDefenseInterceptionMatrixText(country?: Country): string {
  const missileLines = ALL_MISSILE_THREATS.map((missile) => {
    const sorted = getSortedDefenseRatesForMissile(missile.key);
    const ratesStr = sorted
      .map((item) => `${item.label}: <b>${item.rate}%</b>`)
      .join('  |  ');
    return `▫️ <b>${missile.label}:</b>\n   ${ratesStr}`;
  });

  const stockHeader = country
    ? [
        `🛡 <b>گنبد آهنین:</b> <b>${formatNumber(country.military.ironDome)}</b>  |  🔰 <b>آستر:</b> <b>${formatNumber(country.military.aster)}</b>`,
        `⚡ <b>الکترومغناطیسی:</b> <b>${formatNumber(country.military.empDefense)}</b>  |  🎯 <b>ضدهوایی:</b> <b>${formatNumber(country.military.antiAir)}</b>`,
        '━━━━━━━━━━━━━━━━━━━━',
      ].join('\n')
    : '';

  return [
    '📊 <b>جدول درصد رهگیری کل موشک‌ها با پدافندها</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    stockHeader,
    missileLines.join('\n\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    `🛸 <b>بمب‌افکن پنهان‌کار B-2:</b> 🔰 آستر: <b>${B2_STEALTH_INTERCEPTION_RATES.aster}%</b>  |  ⚡ الکترومغناطیسی: <b>${B2_STEALTH_INTERCEPTION_RATES.empDefense}%</b>  |  🛡 گنبد آهنین و 🎯 ضدهوایی: <b>۰٪ (حتی با ۱۰۰۰ عدد غیرقابل رهگیری)</b>`,
    '⚠️ <b>قانون تلفات:</b> <b>در حملات، کل پدافندها یکجا نابود نمی‌شوند و فقط بخشی آسیب می‌بینند.</b>',
    '⚓️ <b>پدافند دریایی (ناوها) از پدافند هوایی/موشکی مجزا است.</b>',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildUpgradeCategoryHubText(db: WopDatabase, country: Country): string {
  const resCount = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === 'resources').length;
  const milCount = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === 'military').length;
  const defCount = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === 'defense').length;
  const mslCount = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === 'missiles').length;
  return [
    `📈 <b>بخش ارتقا و توسعه کشور ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `⛽️ <b>منابع و نیروی کار:</b> <b>${resCount} بخش زیرساختی</b>`,
    `🪖 <b>نیروی انسانی و هوایی:</b> <b>${milCount} یگان نظامی</b>`,
    `🛡 <b>پدافند هوایی و موشکی:</b> <b>${defCount} سامانه پدافندی</b>`,
    `🚀 <b>قدرت موشکی:</b> <b>${mslCount} نوع موشک و راکت</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>لطفاً دسته مورد نظر خود را انتخاب کنید:</b>',
  ].join('\n');
}

function buildUpgradeCategoryHubKeyboard(panelOwnerId: number): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  return [
    [{ text: '⛽️ منابع، غذا، نیروی کار و بانک', callback_data: `${p}:upg_cat:resources` }],
    [{ text: '🪖 نیروی انسانی و هوایی', callback_data: `${p}:upg_cat:military` }],
    [{ text: '🛡 پدافند هوایی و موشکی', callback_data: `${p}:upg_cat:defense` }],
    [{ text: '🚀 قدرت موشکی (تولید موشک)', callback_data: `${p}:upg_cat:missiles` }],
    [{ text: '👥 بالا بردن جمعیت شهرها (+۳۰۰,۰۰۰)', callback_data: `${p}:pop_boost` }],
    [{ text: '🔙 بازگشت به پنل', callback_data: `${p}:home` }],
  ];
}

function buildUpgradeMenuText(
  db: WopDatabase,
  country: Country,
  category: UpgradeCategory,
): string {
  const cfg = getDevConfig(db);
  const items = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === category);
  const title =
    category === 'resources'
      ? `⛽️ <b>ارتقا منابع، نیروی کار و بانک — ${escapeHtml(country.name)}</b>`
      : category === 'defense'
        ? `🛡 <b>پدافند هوایی و موشکی — ${escapeHtml(country.name)}</b>`
        : category === 'missiles'
          ? `🚀 <b>تولید و توسعه قدرت موشکی — ${escapeHtml(country.name)}</b>`
          : `🪖 <b>تولید نیروی انسانی و هوایی — ${escapeHtml(country.name)}</b>`;

  const blocks = items.map((r) => {
    const spec = computeUpgradeSpecForCountry(country, r, cfg);
    const costLines =
      spec.costs.length > 0
        ? spec.costs.map((c) => `${RESOURCE_LABELS[c.resource]} مورد نیاز: <b>${formatNumber(c.amount)}</b>`)
        : ['<i>بدون هزینه فعال</i>'];

    if (spec.isBuilding) {
      if (spec.isMaxLevel) {
        const body = [
          `<b>${escapeHtml(r.label)}</b>`,
          '',
          `📊 سطح فعلی: <b>${spec.currentLevel}</b> (حداکثر سطح ✅)`,
          ...(spec.weeklyRateGain > 0
            ? [`📈 تولید هفتگی فعلی: <b>+${formatNumber(spec.currentLevel * spec.weeklyRateGain)}</b>`]
            : []),
        ].join('\n');
        return `<blockquote>${body}</blockquote>`;
      }

      const techLine = `🔬 تکنولوژی مورد نیاز: <b>لول ${spec.nextLevel} (حداقل ${spec.requiredTech}) ${spec.techOk ? '✅' : '🔒'}</b>`;
      const benefitParts = [
        `<b>+${formatNumber(spec.immediateGain)}</b> فوری`,
        ...(spec.weeklyRateGain > 0 ? [`<b>+${formatNumber(spec.weeklyRateGain)}</b> تولید هفتگی`] : []),
      ];
      const body = [
        `<b>${escapeHtml(r.label)}</b>`,
        '',
        `📊 سطح فعلی: <b>${spec.currentLevel}</b>`,
        `⬆️ سطح بعدی: <b>${spec.nextLevel}</b>`,
        techLine,
        '',
        ...costLines,
        '',
        `📈 سود ارتقای بعدی: ${benefitParts.join('  |  ')}`,
      ].join('\n');
      return `<blockquote>${body}</blockquote>`;
    }

    const stock = getCountryTargetStock(country, r.id);
    const body = [
      `<b>${escapeHtml(r.label)}</b>`,
      '',
      `📦 موجودی فعلی: <b>${formatNumber(stock)}</b>`,
      '',
      ...costLines,
      '',
      `📈 تعداد تولید: <b>+${formatNumber(spec.immediateGain)}</b>`,
    ].join('\n');
    return `<blockquote>${body}</blockquote>`;
  });

  return [
    title,
    '━━━━━━━━━━━━━━━━━━━━',
    blocks.join('\n\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>برای اجرا یا مشاهده جزئیات، گزینه مورد نظر را انتخاب کنید:</b>',
  ].join('\n');
}

function buildUpgradeMenuKeyboard(
  db: WopDatabase,
  panelOwnerId: number,
  category: UpgradeCategory,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const items = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === category);
  const rows: InlineKeyboard = [];
  for (let i = 0; i < items.length; i += 2) {
    const row = [items[i], items[i + 1]]
      .filter(Boolean)
      .map((r) => ({
        text: r.label,
        callback_data: `${p}:upg_view:${r.id}`,
      }));
    rows.push(row);
  }
  rows.push([{ text: '🔙 بازگشت به دسته‌بندی ارتقا', callback_data: `${p}:upgrade` }]);
  return rows;
}

function buildUpgradeDetailText(db: WopDatabase, country: Country, recipe: UpgradeRecipe): string {
  const cfg = getDevConfig(db);
  const currentStock = getCountryTargetStock(country, recipe.id);
  const spec = computeUpgradeSpecForCountry(country, recipe, cfg);
  const costLines =
    spec.costs.length > 0
      ? spec.costs.map((c) => {
          const owned = getCountryResourceAmount(country, c.resource);
          const enough = owned >= c.amount;
          const status = enough ? '✅ <b>کافی</b>' : `❌ <b>کمبود (${formatNumber(c.amount - owned)})</b>`;
          return `▫️ <b>${RESOURCE_LABELS[c.resource]}</b>\n   نیاز: <b>${formatNumber(c.amount)}</b>  |  موجودی: <b>${formatNumber(owned)}</b>  |  ${status}`;
        })
      : ['▫️ <i>بدون پیش‌نیاز فعال</i>'];

  const isDefense = isAirDefenseKey(recipe.id);
  const isMissile = isMissilePowerKey(recipe.id);
  let buildingTechLine = '';
  if (spec.isBuilding) {
    if (spec.isMaxLevel) {
      buildingTechLine = `\n🔒 <b>سقف لول:</b> این ساختمان به حداکثر لول مجاز (<b>${spec.maxLevel}</b>) رسیده است.`;
    } else {
      buildingTechLine = `\n🔬 <b>تکنولوژی مورد نیاز برای لول ${spec.nextLevel}:</b> <b>${spec.requiredTech}</b> (تکنولوژی فعلی: <b>${country.stats.technology}</b> ${spec.techOk ? '✅' : '❌ پایین'})`;
    }
  }
  const benefitSummary = spec.isBuilding
    ? spec.isMaxLevel
      ? `📈 <b>تولید هفتگی فعلی:</b> <b>+${formatNumber(spec.currentLevel * spec.weeklyRateGain)}</b> در چرخه`
      : `🎁 <b>پاداش ارتقا به لول ${spec.nextLevel}:</b> <b>+${formatNumber(spec.immediateGain)}</b> فوری${spec.weeklyRateGain > 0 ? ` + <b>+${formatNumber(spec.weeklyRateGain)}</b> تولید هفتگی (کل هفتگی بعدی: <b>${formatNumber(spec.nextTotalWeeklyOutput)}</b>)` : ''}`
    : `🎁 <b>افزایش در هر تولید:</b> <b>+${formatNumber(spec.immediateGain)}</b>`;

  const headerInfo = spec.isBuilding
    ? `🏗 <b>ساختمان:</b> ${escapeHtml(spec.buildingName || recipe.label)} (سطح <b>${spec.currentLevel}/${spec.maxLevel}</b>${spec.isMaxLevel ? '' : ` ⬅️ <b>${spec.nextLevel}</b>`})\n📦 <b>موجودی فعلی:</b> <b>${formatNumber(currentStock)}</b>\n${benefitSummary}${buildingTechLine}`
    : `${isDefense ? '🛡 <b>سامانه پدافند:</b>' : isMissile ? '🚀 <b>نوع موشک:</b>' : '🪖 <b>یگان نظامی:</b>'} ${escapeHtml(recipe.label)}\n📦 <b>تعداد فعلی:</b> <b>${formatNumber(currentStock)}</b>\n${benefitSummary}`;

  const blocks = [
    `📈 <b>ارتقا ${escapeHtml(recipe.label)} — ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    headerInfo,
    '━━━━━━━━━━━━━━━━━━━━',
    `🧾 <b>${spec.isBuilding && !spec.isMaxLevel ? `منابع مورد نیاز برای لول ${spec.nextLevel}` : 'منابع مورد نیاز'}:</b>`,
    costLines.join('\n\n'),
  ];

  if (isAirDefenseKey(recipe.id)) {
    const defKey = recipe.id;
    blocks.push(
      '━━━━━━━━━━━━━━━━━━━━',
      `🛡 <b>عملکرد ${AIR_DEFENSE_LABELS[defKey]}:</b> سامانه دفاع هوایی/موشکی فعال برای حفاظت از شهرهای کشور در برابر حملات هوایی و موشکی.`,
    );
  }

  if (isMissilePowerKey(recipe.id)) {
    blocks.push(
      '━━━━━━━━━━━━━━━━━━━━',
      '💥 <b>قدرت و میزان دقیق خسارت پس از شلیک و اصابت به هدف مشخص می‌شود.</b>',
    );
  }

  return blocks.join('\n');
}

function buildUpgradeConfigHubText(db: WopDatabase): string {
  const resCount = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === 'resources').length;
  const milCount = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === 'military').length;
  const defCount = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === 'defense').length;
  const mslCount = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === 'missiles').length;
  return [
    '⚙️ <b>تنظیم هزینه‌ها، محصولات ارتقا و قدرت موشک‌ها</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `⛽️ <b>منابع و نیروی کار:</b> <b>${resCount}</b> مورد`,
    `🪖 <b>نیروی انسانی و هوایی:</b> <b>${milCount}</b> مورد`,
    `🛡 <b>پدافند هوایی و موشکی:</b> <b>${defCount}</b> مورد`,
    `🚀 <b>تولید قدرت موشکی:</b> <b>${mslCount}</b> مورد`,
    `🎯 <b>قدرت تخریب موشک‌ها:</b> <b>${db.missilePowers.length}</b> موشک`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>دسته مورد نظر را برای ویرایش انتخاب کنید:</b>',
  ].join('\n');
}

function buildUpgradeConfigHubKeyboard(
  ownerId: number,
  backCallback: string,
  backMode: 'own' | 'grp' = 'own',
): InlineKeyboard {
  return [
    [{ text: '⛽️ تنظیم منابع و نیروی کار', callback_data: `upgedit:cat:${ownerId}:resources` }],
    [{ text: '🪖 تنظیم نیروی انسانی و هوایی', callback_data: `upgedit:cat:${ownerId}:military` }],
    [{ text: '🛡 تنظیم پدافند هوایی و موشکی', callback_data: `upgedit:cat:${ownerId}:defense` }],
    [{ text: '🚀 تنظیم هزینه تولید موشک‌ها', callback_data: `upgedit:cat:${ownerId}:missiles` }],
    [{ text: '🎯 تنظیم قدرت تخریب موشک‌ها', callback_data: `mslpwr:list:${ownerId}:${backMode}` }],
    [{ text: '🏛 تنظیم بازار آزاد و نرخ منابع', callback_data: `mktedit:list:${ownerId}:${backMode}` }],
    [{ text: '🔙 بازگشت', callback_data: backCallback }],
  ];
}

function buildUpgradeConfigListText(db: WopDatabase, category: UpgradeCategory): string {
  const items = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === category);
  const title =
    category === 'resources'
      ? '⛽️ <b>تنظیم هزینه‌های منابع و نیروی کار</b>'
      : category === 'defense'
        ? '🛡 <b>تنظیم هزینه‌های پدافند هوایی و موشکی</b>'
        : category === 'missiles'
          ? '🚀 <b>تنظیم هزینه‌های تولید قدرت موشکی</b>'
          : '🪖 <b>تنظیم هزینه‌های نیروی انسانی و هوایی</b>';

  const lines = items.map((r) => {
    const costSummary = r.costs
      .map(
        (c) =>
          `${c.enabled === false ? '⛔ ' : ''}${RESOURCE_LABELS[c.resource]} (<b>${formatNumber(c.amount)}</b>${c.enabled === false ? ' غیرفعال' : ''})`,
      )
      .join('  +  ');
    return `▫️ <b>${escapeHtml(r.label)}</b> (<b>+${formatNumber(r.gainAmount)}</b>)\n   ${costSummary}`;
  });
  return [
    title,
    '━━━━━━━━━━━━━━━━━━━━',
    lines.join('\n\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>آیتم مورد نظر را برای ویرایش انتخاب کنید:</b>',
  ].join('\n');
}

function buildUpgradeConfigListKeyboard(
  db: WopDatabase,
  ownerId: number,
  category: UpgradeCategory,
): InlineKeyboard {
  const items = db.upgradeRecipes.filter((r) => getRecipeCategory(r) === category);
  const rows: InlineKeyboard = [];
  for (let i = 0; i < items.length; i += 2) {
    const row = [items[i], items[i + 1]]
      .filter(Boolean)
      .map((r) => ({
        text: r.label,
        callback_data: `upgedit:item:${ownerId}:${r.id}`,
      }));
    rows.push(row);
  }
  rows.push([{ text: '🔙 بازگشت به دسته‌بندی', callback_data: `upgedit:list:${ownerId}` }]);
  return rows;
}

function buildUpgradeRecipeEditText(recipe: UpgradeRecipe): string {
  const isBuildingRecipe = ['workforce', 'gasoline', 'diesel', 'iron', 'uranium', 'food', 'steel', 'bank'].includes(recipe.id);
  const costLines = recipe.costs.map((c, idx) => {
    const activeBadge = c.enabled === false ? '⛔ غیرفعال' : '🟢 فعال';
    return `🔹 <b>شرط ${idx + 1} (${activeBadge}):</b> ${RESOURCE_LABELS[c.resource]}  —  <b>${formatNumber(c.amount)}</b>`;
  });
  return [
    `⚙️ <b>ویرایش فرمول ارتقا: ${escapeHtml(recipe.label)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🎁 <b>مقدار افزایش پایه در ارتقا:</b> <b>+${formatNumber(recipe.gainAmount)}</b>`,
    ...(isBuildingRecipe
      ? ['📈 <i>برای ساختمان‌ها، مقادیر فوق مبنای سطح ۱⬅️۲ بوده و در سطوح بالاتر به‌صورت پلکانی افزایش می‌یابند.</i>']
      : []),
    '',
    ...costLines,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>گزینه مورد نظر را برای ویرایش انتخاب کنید:</b>',
  ].join('\n');
}

function buildUpgradeRecipeEditKeyboard(
  recipe: UpgradeRecipe,
  ownerId: number,
): InlineKeyboard {
  const category = getRecipeCategory(recipe);
  const rows: InlineKeyboard = [
    [{ text: `🎁 تغییر مقدار افزایش (+${formatNumber(recipe.gainAmount)})`, callback_data: `upgedit:edit_gain:${ownerId}:${recipe.id}` }],
  ];

  recipe.costs.forEach((cost, idx) => {
    const isActive = cost.enabled !== false;
    rows.push([
      {
        text: isActive ? `🟢 شرط ${idx + 1}: فعال` : `⛔ شرط ${idx + 1}: غیرفعال`,
        callback_data: `upgedit:toggle_cost:${ownerId}:${recipe.id}:${idx}`,
      },
      {
        text: `✏️ مقدار (${formatNumber(cost.amount)})`,
        callback_data: `upgedit:edit_amt:${ownerId}:${recipe.id}:${idx}`,
      },
      {
        text: `🔄 محصول`,
        callback_data: `upgedit:pick_res:${ownerId}:${recipe.id}:${idx}`,
      },
    ]);
  });

  const manageRow: InlineButton[] = [];
  if (recipe.costs.length < 4) {
    manageRow.push({
      text: '➕ افزودن شرط جدید',
      callback_data: `upgedit:add_cost:${ownerId}:${recipe.id}`,
    });
  }
  if (recipe.costs.length > 1) {
    manageRow.push({
      text: '🗑 حذف آخرین شرط',
      callback_data: `upgedit:del_cost:${ownerId}:${recipe.id}`,
    });
  }
  if (manageRow.length > 0) rows.push(manageRow);

  rows.push([{ text: '🔙 بازگشت به لیست دسته', callback_data: `upgedit:cat:${ownerId}:${category}` }]);
  return rows;
}

function buildResourcePickerKeyboard(
  ownerId: number,
  upgradeId: UpgradeTargetKey,
  costIdx: number,
): InlineKeyboard {
  const rows: InlineKeyboard = [];
  for (let i = 0; i < ALL_RESOURCE_KEYS.length; i += 3) {
    const row = ALL_RESOURCE_KEYS.slice(i, i + 3).map((resKey) => ({
      text: RESOURCE_LABELS[resKey],
      callback_data: `upgedit:set_res:${ownerId}:${upgradeId}:${costIdx}:${resKey}`,
    }));
    rows.push(row);
  }
  rows.push([{ text: '🔙 بازگشت', callback_data: `upgedit:item:${ownerId}:${upgradeId}` }]);
  return rows;
}

function getMissileConfig(db: WopDatabase): MissileNuclearConfig {
  return normalizeMissileConfig(db.settings.missileConfig ?? createDefaultMissileConfig());
}

export function isCityDestroyed(city: CityInfo | undefined | null): boolean {
  if (!city) return true;
  if (city.status === 'destroyed') return true;
  return Math.max(0, Math.floor(city.population ?? 0)) <= 0;
}

function getCityStatusBadge(city: CityInfo): string {
  return isCityDestroyed(city) ? '💀 Destroyed (نابودشده)' : '🟢 عملیاتی';
}

export function isCountryDestroyed(country: Country): boolean {
  if (country.cities.every((c) => isCityDestroyed(c))) return true;
  if (country.status === 'destroyed') return true;
  return /نابود|تخریب\s*کامل|destroyed|inactive|غیرفعال/i.test(country.status || '');
}

export function resolveCountryTitleStatus(country: Country): {
  emoji: '🟠' | '🟢' | '🔴';
  state: 'superpower' | 'active' | 'destroyed';
} {
  if (isCountryDestroyed(country)) {
    return { emoji: '🔴', state: 'destroyed' };
  }
  if (country.isSuperpower) {
    return { emoji: '🟠', state: 'superpower' };
  }
  return { emoji: '🟢', state: 'active' };
}

export function applyStatusEmojiToGroupTitle(rawTitle: string, emoji: '🟠' | '🟢' | '🔴'): string {
  const cleaned = rawTitle
    .replace(/^\s*(?:[🟠🟢🔴🟡⚪️🟣🔵⚫️🟤]\s*)+/u, '')
    .trim();
  const base = cleaned || 'گروه کشور';
  return `${emoji} ${base}`.slice(0, 128);
}

export function syncCountryGroupTitleAction(country: Country, observedTitle?: string): BotAction | null {
  if (country.groupId === null) return null;
  const { emoji } = resolveCountryTitleStatus(country);
  const baseTitle = observedTitle?.trim() || country.groupTitle?.trim() || '';
  if (baseTitle) {
    const nextTitle = applyStatusEmojiToGroupTitle(baseTitle, emoji);
    if (baseTitle === nextTitle && country.groupTitle === nextTitle) {
      return null;
    }
    country.groupTitle = nextTitle;
    return {
      type: 'setChatTitle',
      chatId: country.groupId,
      text: nextTitle,
      statusEmoji: emoji,
    };
  }
  return {
    type: 'setChatTitle',
    chatId: country.groupId,
    statusEmoji: emoji,
  };
}

function getCountryPendingRequestsCount(db: WopDatabase, countryId: string): number {
  expireStaleColonizationRequests(db);
  const baseReqs = (db.foreignBaseRequests ?? []).filter(
    (r) => r.hostCountryId === countryId && r.status === 'pending',
  ).length;
  const assistReqs = (db.baseAssistanceRequests ?? []).filter(
    (r) => r.ownerCountryId === countryId && r.status === 'pending',
  ).length;
  const tradeReqs = (db.trades ?? []).filter(
    (t) => t.toCountryId === countryId && t.status === 'pending_approval',
  ).length;
  const colReqs = (db.colonizations ?? []).filter(
    (a) => a.targetCountryId === countryId && a.status === 'pending',
  ).length;
  return baseReqs + assistReqs + tradeReqs + colReqs;
}

type PendingRequestItem =
  | { kind: 'fbase'; id: string; title: string; fromName: string; location: string; createdAt: string; details: string }
  | { kind: 'fbassist'; id: string; title: string; fromName: string; location: string; createdAt: string; details: string }
  | { kind: 'trade'; id: string; title: string; fromName: string; location: string; createdAt: string; details: string }
  | { kind: 'colony'; id: string; title: string; fromName: string; location: string; createdAt: string; details: string };

function getPendingRequestsForCountry(db: WopDatabase, countryId: string): PendingRequestItem[] {
  const items: PendingRequestItem[] = [];
  for (const r of db.foreignBaseRequests ?? []) {
    if (r.hostCountryId === countryId && r.status === 'pending') {
      items.push({
        kind: 'fbase',
        id: r.id,
        title: `🏗 احداث پایگاه خارجی (${r.proposedBaseName})`,
        fromName: r.requestingCountryName,
        location: `شهر ${r.hostCityName}`,
        createdAt: r.createdAt,
        details: `نام پیشنهادی پایگاه: ${r.proposedBaseName} | موقعیت: شهر ${r.hostCityName}`,
      });
    }
  }
  for (const a of db.baseAssistanceRequests ?? []) {
    if (a.ownerCountryId === countryId && a.status === 'pending') {
      const war = (db.groundWars ?? []).find((w) => w.id === a.warId);
      items.push({
        kind: 'fbassist',
        id: a.id,
        title: `🆘 درخواست کمک نظامی (${formatNumber(a.requestedTroops)} نیرو)`,
        fromName: a.requestingHostCountryName,
        location: `پایگاه ${a.baseName} (شهر ${a.hostCityName})`,
        createdAt: a.createdAt,
        details: `تعداد درخواستی: ${formatNumber(a.requestedTroops)} نیرو${war ? ` | جبهه: ${war.attackerCountryName} ⚔️ ${war.defenderCountryName}` : ''}`,
      });
    }
  }
  for (const t of db.trades ?? []) {
    if (t.toCountryId === countryId && t.status === 'pending_approval') {
      items.push({
        kind: 'trade',
        id: t.id,
        title: `🤝 پیشنهاد تجارت (${t.route === 'sea' ? '🚢 دریایی' : '✈️ هوایی'})`,
        fromName: t.fromCountryName,
        location: `از ${t.fromCityName} به ${t.toCityName}`,
        createdAt: t.createdAt,
        details: `دریافتی شما: ${formatNumber(t.offerAmount)} ${getTradeableItemLabel(t.offerItem)} | پرداختی شما: ${formatNumber(t.wantAmount)} ${getTradeableItemLabel(t.wantItem)}`,
      });
    }
  }
  for (const ag of db.colonizations ?? []) {
    if (ag.targetCountryId === countryId && ag.status === 'pending') {
      const cat = getColonizationCategoryMeta(ag.categoryKey);
      items.push({
        kind: 'colony',
        id: ag.id,
        title: `🌍 درخواست استعمار (${cat?.emoji ?? '📦'} ${cat?.label ?? ag.categoryKey})`,
        fromName: ag.superpowerCountryName,
        location: ag.targetCountryName,
        createdAt: ag.createdAt,
        details: `تقسیم سود هفتگی: ${ag.superpowerSharePercent}% ابرقدرت / ${ag.targetSharePercent}% کشور شما`,
      });
    }
  }
  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return items;
}

function buildLeaderRequestsText(db: WopDatabase, country: Country): string {
  const items = getPendingRequestsForCountry(db, country.id);
  if (items.length === 0) {
    return [
      `📨 <b>صندوق درخواست‌های کشور ${escapeHtml(country.name)}</b>`,
      '━━━━━━━━━━━━━━━━━━━━',
      '📭 در حال حاضر هیچ درخواست معلقی وجود ندارد.',
    ].join('\n');
  }
  const lines = items.map((item, idx) => {
    return (
      `${idx + 1}. <b>${escapeHtml(item.title)}</b>\n` +
      `   🏳️ <b>متقاضی:</b> ${escapeHtml(item.fromName)}  |  📍 ${escapeHtml(item.location)}\n` +
      `   📝 ${escapeHtml(item.details)}`
    );
  });
  return [
    `📨 <b>صندوق درخواست‌های کشور ${escapeHtml(country.name)}</b> (<b>${items.length}</b> مورد)`,
    '━━━━━━━━━━━━━━━━━━━━',
    lines.join('\n\n'),
  ].join('\n');
}

function buildLeaderRequestsKeyboard(
  db: WopDatabase,
  country: Country,
  panelOwnerId: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const items = getPendingRequestsForCountry(db, country.id);
  const rows: InlineKeyboard = items.slice(0, 12).map((item) => [
    {
      text: `🔍 ${item.title.slice(0, 28)} — ${item.fromName}`,
      callback_data: `${p}:req_v:${item.kind}:${item.id}`,
    },
  ]);
  rows.push([{ text: '🔙 بازگشت به پنل', callback_data: `${p}:home` }]);
  return rows;
}

function buildLeaderRequestDetailText(
  item: PendingRequestItem,
  country: Country,
): string {
  return [
    `📨 <b>جزئیات درخواست کشور ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `📋 <b>نوع درخواست:</b> <b>${escapeHtml(item.title)}</b>`,
    `🏳️ <b>کشور متقاضی:</b> <b>${escapeHtml(item.fromName)}</b>`,
    `📍 <b>موقعیت:</b> <b>${escapeHtml(item.location)}</b>`,
    `📝 <b>جزئیات:</b> ${escapeHtml(item.details)}`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>تصمیم خود را انتخاب کنید:</b>',
  ].join('\n');
}

function buildLeaderRequestDetailKeyboard(
  item: PendingRequestItem,
  panelOwnerId: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  return [
    [
      { text: '✅ تایید', callback_data: `${p}:req_act:${item.kind}:yes:${item.id}` },
      { text: '❌ رد', callback_data: `${p}:req_act:${item.kind}:no:${item.id}` },
    ],
    [{ text: '🔙 بازگشت به لیست درخواست‌ها', callback_data: `${p}:requests` }],
  ];
}

function restoreCountryBuildingsFromCity(
  country: Country,
  city: CityInfo,
): void {
  const saved = city.preDestructionBuildingLevels;
  if (saved) {
    const keys = Object.keys(country.buildings) as Array<keyof CountryBuildings>;
    for (const k of keys) {
      const prevLvl = saved[k];
      if (typeof prevLvl === 'number' && Number.isFinite(prevLvl)) {
        country.buildings[k].level = Math.max(country.buildings[k].level, prevLvl);
      }
    }
    city.preDestructionBuildingLevels = null;
  }
  if (
    typeof city.previousPopulationBeforeNuke === 'number' &&
    city.previousPopulationBeforeNuke > 0
  ) {
    const minRecovered = Math.round(city.previousPopulationBeforeNuke * 0.25);
    if (city.population < minRecovered) {
      city.population = minRecovered;
    }
  }
}

function buildMissileNuclearConfigText(db: WopDatabase): string {
  const cfg = getMissileConfig(db);
  return [
    '🛡 <b>تنظیمات بالانس پدافند هوایی و خسارت هسته‌ای</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🛡 <b>سقف حداکثر احتمال رهگیری (Cap):</b> <b>${cfg.maxInterceptionCap}%</b> (قانون ۰٪ و ۱۰۰٪ مستقل است)`,
    `⚖️ <b>ضریب قدرت پدافند هوایی:</b> <b>${cfg.defenseStrengthWeight}%</b> (تاثیر پدافند و تکنولوژی)`,
    `☢️ <b>تلفات جمعیت هسته‌ای (پایه):</b> <b>${cfg.nuclearPopulationLossPercent}%</b>`,
    `💰 <b>خسارت خزانه هسته‌ای (پایه):</b> <b>${cfg.nuclearTreasuryLossPercent}%</b>`,
    `❤️ <b>افت رفاه حمله هسته‌ای:</b> <b>-${cfg.nuclearWelfarePenalty}</b>`,
    '💥 <i>نابودی شهرها بر اثر حمله هسته‌ای دائمی است و قابل بازسازی نیستند.</i>',
  ].join('\n');
}

function buildMissileNuclearConfigKeyboard(
  ownerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  const p = 'mslpwr';
  return [
    [
      { text: '🛡 سقف حداکثر رهگیری (%)', callback_data: `${p}:mcfg:${ownerId}:maxInterceptionCap:${backMode}` },
      { text: '⚖️ ضریب قدرت پدافند (%)', callback_data: `${p}:mcfg:${ownerId}:defenseStrengthWeight:${backMode}` },
    ],
    [
      { text: '👥 تلفات جمعیت اتمی (%)', callback_data: `${p}:mcfg:${ownerId}:nuclearPopulationLossPercent:${backMode}` },
      { text: '💰 خسارت خزانه اتمی (%)', callback_data: `${p}:mcfg:${ownerId}:nuclearTreasuryLossPercent:${backMode}` },
    ],
    [
      { text: '❤️ افت رفاه اتمی', callback_data: `${p}:mcfg:${ownerId}:nuclearWelfarePenalty:${backMode}` },
    ],
    [{ text: '🔙 بازگشت به لیست موشک‌ها', callback_data: `${p}:list:${ownerId}:${backMode}` }],
  ];
}

function buildMissilePowerListText(db: WopDatabase): string {
  const mCfg = getMissileConfig(db);
  const lines = db.missilePowers.map((raw) => {
    const m = getMissilePower(db, raw.id);
    return `▫️ <b>${escapeHtml(m.label)}</b>\n   🎯 رهگیری پایه: <b>${m.interceptionProbability}%</b>  |  👥 تلفات شهر: <b>${m.populationLossPercent}%</b>  |  💰 خسارت خزانه: <b>${m.treasuryLossPercent}%</b>`;
  });
  return [
    '🎯 <b>تنظیم قدرت درصدی و احتمال رهگیری هر موشک</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🛡 <b>سقف بالانس پدافند:</b> <b>${mCfg.maxInterceptionCap}%</b>  |  ⚖️ <b>ضریب پدافند:</b> <b>${mCfg.defenseStrengthWeight}%</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    lines.join('\n\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>هر موشک احتمال رهگیری و درصد تلفات/خسارت مستقل دارد. برای ویرایش روی موشک مورد نظر کلیک کنید:</b>',
  ].join('\n');
}

function buildMissilePowerListKeyboard(
  db: WopDatabase,
  ownerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  const rows: InlineKeyboard = [
    [{ text: '🛡 تنظیمات بالانس پدافند هوایی و هسته‌ای', callback_data: `mslpwr:ncfg:${ownerId}:${backMode}` }],
  ];
  for (let i = 0; i < db.missilePowers.length; i += 2) {
    const row = [db.missilePowers[i], db.missilePowers[i + 1]]
      .filter(Boolean)
      .map((m) => {
        const pw = getMissilePower(db, m.id);
        return {
          text: `${pw.label} (${pw.interceptionProbability}%)`,
          callback_data: `mslpwr:item:${ownerId}:${pw.id}:${backMode}`,
        };
      });
    rows.push(row);
  }
  const backCallback = backMode === 'grp' ? `upgedit:list:${ownerId}` : 'own:upg_cfg';
  rows.push([{ text: '🔙 بازگشت', callback_data: backCallback }]);
  return rows;
}

function buildMissilePowerDetailText(power: MissilePowerConfig): string {
  return [
    `🎯 <b>تنظیمات اختصاصی: ${escapeHtml(power.label)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🎯 <b>احتمال رهگیری پایه این موشک:</b> <b>${power.interceptionProbability}%</b> <i>(۰٪ = غیرقابل رهگیری، ۱۰۰٪ = رهگیری کامل با پدافند فعال)</i>`,
    `👥 <b>درصد تلفات جمعیت شهر (هر اصابت):</b> <b>${power.populationLossPercent}%</b> از جمعیت فعلی شهر`,
    `💰 <b>درصد خسارت خزانه (هر اصابت):</b> <b>${power.treasuryLossPercent}%</b> از خزانه فعلی کشور`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>گزینه مورد نظر را برای ویرایش انتخاب کنید:</b>',
  ].join('\n');
}

function buildMissilePowerDetailKeyboard(
  power: MissilePowerConfig,
  ownerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  return [
    [
      {
        text: `🎯 احتمال رهگیری این موشک (${power.interceptionProbability}%)`,
        callback_data: `mslpwr:edit_int:${ownerId}:${power.id}:${backMode}`,
      },
    ],
    [
      {
        text: `👥 درصد تلفات جمعیت شهر (${power.populationLossPercent}%)`,
        callback_data: `mslpwr:edit_pop_pct:${ownerId}:${power.id}:${backMode}`,
      },
    ],
    [
      {
        text: `💰 درصد خسارت خزانه (${power.treasuryLossPercent}%)`,
        callback_data: `mslpwr:edit_trs_pct:${ownerId}:${power.id}:${backMode}`,
      },
    ],
    [{ text: '🔙 بازگشت به لیست موشک‌ها', callback_data: `mslpwr:list:${ownerId}:${backMode}` }],
  ];
}

function buildForeignBaseLimitsText(db: WopDatabase): string {
  const lim = getForeignBaseLimits(db);
  return [
    '🏗 <b>تنظیمات ظرفیت پایگاه‌های نظامی خارجی</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🪖 <b>حداکثر پیاده‌نظام هر پایگاه:</b> <b>${formatNumber(lim.maxInfantry)}</b> نفر`,
    `🚀 <b>حداکثر موشک مجاز در هر پایگاه:</b> <b>${formatNumber(lim.maxMissiles)}</b> فروند`,
    `🚜 <b>حداکثر تجهیزات زمینی/زرهی/پدافند:</b> <b>${formatNumber(lim.maxArmorAndVehicles)}</b> دستگاه`,
    `✈️ <b>حداکثر واحدهای هوایی هر پایگاه:</b> <b>${formatNumber(lim.maxAirUnits)}</b> فروند`,
    '━━━━━━━━━━━━━━━━━━━━',
    '⛔ <i>انتقال سلاح‌های هسته‌ای، شیمیایی و الکترومغناطیسی همیشه توسط سیستم مسدود است.</i>',
  ].join('\n');
}

function buildForeignBaseLimitsKeyboard(): InlineKeyboard {
  return [
    [
      { text: '🪖 سقف پیاده‌نظام', callback_data: 'fbasecfg:edit:maxInfantry' },
      { text: '🚀 سقف موشک‌ها', callback_data: 'fbasecfg:edit:maxMissiles' },
    ],
    [
      { text: '🚜 سقف زرهی و زمینی', callback_data: 'fbasecfg:edit:maxArmorAndVehicles' },
      { text: '✈️ سقف واحدهای هوایی', callback_data: 'fbasecfg:edit:maxAirUnits' },
    ],
    [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
  ];
}

function buildGlobalRewardsHomeText(db: WopDatabase): string {
  const active = getEligibleActiveCountries(db);
  const recent = (db.globalRewards ?? []).slice(0, 5);
  const historyLines =
    recent.length > 0
      ? recent.map((r, i) => {
          const typeLabel =
            r.rewardType === 'both'
              ? '💰 خزانه + 💎 الماس'
              : r.rewardType === 'treasury'
                ? '💰 پول خزانه'
                : '💎 الماس';
          const amtParts: string[] = [];
          if (r.treasuryAmount > 0) amtParts.push(`+${formatNumber(r.treasuryAmount)} پول`);
          if (r.diamondAmount > 0) amtParts.push(`+${formatNumber(r.diamondAmount)} الماس`);
          return `${i + 1}. <b>${typeLabel}</b> (${amtParts.join('، ')}) — <b>${r.recipientCountryIds.length}</b> کشور`;
        })
      : ['<i>هنوز هیچ پاداش همگانی ثبت نشده است.</i>'];
  return [
    '🎁 <b>سیستم پاداش همگانی (Global Rewards)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🟢 <b>کشورهای فعال واجد شرایط فعلی:</b> <b>${active.length}</b> کشور از <b>${db.countries.length}</b> کشور`,
    `📜 <b>تعداد کل توزیع‌های ثبت‌شده:</b> <b>${(db.globalRewards ?? []).length}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>آخرین سوابق پاداش همگانی:</b>',
    ...historyLines,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>نوع پاداش مورد نظر را انتخاب کنید:</b>',
  ].join('\n');
}

function buildGlobalRewardsHomeKeyboard(): InlineKeyboard {
  return [
    [
      { text: '💰 پاداش پول خزانه', callback_data: 'own:rwd_type:treasury' },
      { text: '💎 پاداش الماس', callback_data: 'own:rwd_type:diamonds' },
    ],
    [{ text: '💰💎 هر دو با هم (خزانه + الماس)', callback_data: 'own:rwd_type:both' }],
    [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
  ];
}

function buildMissileTargetListText(attacker: Country, targets: Country[]): string {
  const listStr = targets
    .map((c) => `▫️ <b>${escapeHtml(c.name)}</b>`)
    .join('\n');

  return [
    `🚀 <b>عملیات حمله موشکی — کشور مهاجم: ${escapeHtml(attacker.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    listStr,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>مرحله ۱ از ۴: کشور هدف را انتخاب کنید:</b>',
  ].join('\n');
}

function buildMissileTargetListKeyboard(
  panelOwnerId: number,
  targets: Country[],
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const rows: InlineKeyboard = [];
  for (let i = 0; i < targets.length; i += 2) {
    const row = [targets[i], targets[i + 1]]
      .filter(Boolean)
      .map((c) => ({
        text: c.name,
        callback_data: `${p}:msl_target:${c.id}`,
      }));
    rows.push(row);
  }
  rows.push([{ text: '🔙 بازگشت به پنل', callback_data: `${p}:home` }]);
  return rows;
}

function buildMissileCityListText(attacker: Country, target: Country): string {
  const cityLines = target.cities.map(
    (city, idx) =>
      `${idx + 1}️⃣ ${city.isCapital ? '👑' : '🏙'} <b>${escapeHtml(city.name)}</b>${city.isCapital ? ' (پایتخت)' : ''}`,
  );
  return [
    `🎯 <b>انتخاب شهر هدف در کشور ${escapeHtml(target.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🚀 <b>مهاجم:</b> <b>${escapeHtml(attacker.name)}</b>`,
    '',
    ...cityLines,
    '━━━━━━━━━━━━━━━━━━━━',
    '⚠️ <b>توجه:</b> <b>در صورت اصابت موشک، فقط خزانه ملی کشور هدف و جمعیت همین شهر انتخاب‌شده آسیب می‌بینند و سایر شهرها در امان می‌مانند.</b>',
    '<b>مرحله ۲ از ۴: شهر هدف را انتخاب کنید:</b>',
  ].join('\n');
}

function buildMissileCityListKeyboard(
  panelOwnerId: number,
  target: Country,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const rows: InlineKeyboard = target.cities
    .map<InlineButton[] | null>((city, idx) =>
      isCityDestroyed(city)
        ? null
        : [
            {
              text: `${city.isCapital ? '👑' : '🏙'} ${city.name}`,
              callback_data: `${p}:msl_city:${target.id}:${idx}`,
            },
          ],
    )
    .filter((r): r is InlineButton[] => r !== null);
  rows.push([{ text: '🔙 تغییر کشور هدف', callback_data: `${p}:missile` }]);
  return rows;
}

function buildMissileTypeListText(
  db: WopDatabase,
  attacker: Country,
  target: Country,
  cityIdx: number,
): string {
  const city = target.cities[cityIdx];
  const lines = MISSILE_POWER_KEYS.map((key) => {
    const stock = attacker.military[key];
    const pw = getMissilePower(db, key);
    return `▫️ <b>${escapeHtml(pw.label)}</b> — موجودی: <b>${formatNumber(stock)}</b>`;
  });

  return [
    `🚀 <b>انتخاب نوع موشک برای حمله به شهر ${escapeHtml(city.name)} (${escapeHtml(target.name)})</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    lines.join('\n\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>مرحله ۳ از ۴: موشک مورد نظر را انتخاب کنید:</b>',
  ].join('\n');
}

function buildMissileTypeListKeyboard(
  db: WopDatabase,
  panelOwnerId: number,
  attacker: Country,
  targetId: string,
  cityIdx: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const rows: InlineKeyboard = [];
  for (let i = 0; i < MISSILE_POWER_KEYS.length; i += 2) {
    const row = [MISSILE_POWER_KEYS[i], MISSILE_POWER_KEYS[i + 1]]
      .filter(Boolean)
      .map((key) => {
        const pw = getMissilePower(db, key);
        const stock = attacker.military[key];
        return {
          text: `${pw.label} (${formatNumber(stock)})`,
          callback_data: `${p}:msl_type:${targetId}:${cityIdx}:${key}`,
        };
      });
    rows.push(row);
  }
  rows.push([{ text: '🔙 بازگشت به انتخاب شهر', callback_data: `${p}:msl_target:${targetId}` }]);
  return rows;
}

function buildMissileCountPromptText(
  db: WopDatabase,
  attacker: Country,
  target: Country,
  cityIdx: number,
  missileKey: MissilePowerKey,
): string {
  const city = target.cities[cityIdx];
  const pw = getMissilePower(db, missileKey);
  const stock = attacker.military[missileKey];

  return [
    `🎯 <b>تایید و انتخاب تعداد شلیک — ${escapeHtml(pw.label)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🚀 <b>کشور مهاجم:</b> <b>${escapeHtml(attacker.name)}</b>`,
    `🏙 <b>هدف دقیق:</b> شهر <b>${escapeHtml(city.name)}</b> در کشور <b>${escapeHtml(target.name)}</b>`,
    `📦 <b>موجودی فعلی شما:</b> <b>${formatNumber(stock)}</b> فروند`,
    '━━━━━━━━━━━━━━━━━━━━',
    '💥 <b>میزان تلفات و خسارت دقیق پس از اصابت موشک به شهر هدف نمایش داده می‌شود.</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>مرحله ۴ از ۴: تعداد فروند شلیک را انتخاب کنید یا به صورت دستی وارد نمایید:</b>',
  ].join('\n');
}

function buildMissileCountPromptKeyboard(
  panelOwnerId: number,
  targetId: string,
  cityIdx: number,
  missileKey: MissilePowerKey,
  stock: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const presets = [1, 5, 10, 25, stock].filter(
    (n, idx, arr) => n > 0 && n <= stock && arr.indexOf(n) === idx,
  );
  const presetRow = presets.map((n) => ({
    text: n === stock && presets.length > 1 ? `🔥 شلیک همه (${formatNumber(n)})` : `🚀 ${formatNumber(n)} فروند`,
    callback_data: `${p}:msl_fire:${targetId}:${cityIdx}:${missileKey}:${n}`,
  }));

  const rows: InlineKeyboard = [];
  for (let i = 0; i < presetRow.length; i += 2) {
    rows.push(presetRow.slice(i, i + 2));
  }
  rows.push([
    {
      text: '⌨️ وارد کردن تعداد دلخواه',
      callback_data: `${p}:msl_custom:${targetId}:${cityIdx}:${missileKey}`,
    },
  ]);
  rows.push([
    {
      text: '🔙 تغییر نوع موشک',
      callback_data: `${p}:msl_city:${targetId}:${cityIdx}`,
    },
  ]);
  return rows;
}

function computeDynamicMissileImpact(basePerHit: number, penetrated: number): number {
  if (penetrated <= 0 || basePerHit <= 0) return 0;

  let total = 0;
  if (penetrated <= 200) {
    for (let i = 0; i < penetrated; i++) {
      // Realistic +/- 22% per-impact variance so results are never identical nor unrealistic
      const factor = 0.78 + Math.random() * 0.44;
      total += basePerHit * factor;
    }
  } else {
    const stdFactor = 0.44 / Math.sqrt(12 * penetrated);
    const u1 = Math.max(1e-7, Math.random());
    const u2 = Math.random();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const avgFactor = Math.min(1.22, Math.max(0.78, 1 + z * stdFactor));
    total = basePerHit * penetrated * avgFactor;
  }

  return Math.max(1, Math.round(total));
}

export function formatCountryDisplayName(country: Country): string {
  const flag = country.flag?.trim() || '';
  const name = country.name?.trim() || '';
  if (flag && name && !name.startsWith(flag)) {
    return `${flag} ${name}`;
  }
  return name || flag || 'کشور';
}

export function formatClickableUser(
  userId: number | null | undefined,
  name: string,
  flag?: string,
): string {
  const safeName = escapeHtml(name.trim() || 'کاربر');
  const flagPart = flag && flag.trim() ? ` ${escapeHtml(flag.trim())}` : '';
  if (typeof userId === 'number' && Number.isFinite(userId) && userId > 0) {
    return `<a href="tg://user?id=${Math.trunc(userId)}">${safeName}</a>${flagPart}`;
  }
  return `<b>${safeName}</b>${flagPart}`;
}

export function normalizeChannelIdentifier(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  if (/^-\d+$/.test(trimmed)) return trimmed;
  if (trimmed.startsWith('@')) {
    const uname = trimmed.slice(1).trim();
    return uname ? `@${uname}` : '';
  }
  const tmeMatch = trimmed.match(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_+/=-]+)\/?(?:\?.*)?$/i);
  if (tmeMatch) {
    const slug = tmeMatch[1].replace(/\/+$/, '');
    if (/^[A-Za-z0-9_]{3,64}$/.test(slug)) {
      return `@${slug}`;
    }
    return `https://t.me/${slug}`;
  }
  if (/^[A-Za-z0-9_]{3,64}$/.test(trimmed)) {
    return `@${trimmed}`;
  }
  return trimmed;
}

export function formatReadableChannelLink(rawChannelId: string | number | null | undefined): string {
  if (rawChannelId === null || rawChannelId === undefined) return '—';
  const normalized = normalizeChannelIdentifier(rawChannelId);
  if (!normalized) return '—';
  if (normalized.startsWith('@')) {
    const uname = normalized.slice(1).trim();
    if (/^[A-Za-z0-9_]{3,64}$/.test(uname)) {
      return `<a href="https://t.me/${uname}">@${escapeHtml(uname)}</a>`;
    }
    return escapeHtml(normalized);
  }
  const tmeMatch = normalized.match(/^(?:https?:\/\/)?t\.me\/([A-Za-z0-9_+/=-]+)$/i);
  if (tmeMatch) {
    const slug = tmeMatch[1];
    return `<a href="https://t.me/${escapeHtml(slug)}">https://t.me/${escapeHtml(slug)}</a>`;
  }
  const privMatch = normalized.match(/^-100(\d+)$/);
  if (privMatch) {
    return `<a href="https://t.me/c/${privMatch[1]}/1">${escapeHtml(normalized)}</a>`;
  }
  return escapeHtml(normalized);
}

export function checkAndUnlockExpeditionRewards(
  db: WopDatabase,
  country: Country,
  nowMs = Date.now(),
): LockedTreasuryReward[] {
  if (!Array.isArray(db.lockedTreasuryRewards) || db.lockedTreasuryRewards.length === 0) {
    return [];
  }
  const unlocked: LockedTreasuryReward[] = [];
  const nowIso = new Date(nowMs).toISOString();
  for (const reward of db.lockedTreasuryRewards) {
    if (reward.attackerCountryId !== country.id || reward.status !== 'locked') continue;
    const reqSec = reward.baselineSecurity + Math.max(1, reward.requiredSecurityGain || 3);
    const reqWel = reward.baselineWelfare + Math.max(1, reward.requiredWelfareGain || 3);
    if (country.stats.security >= reqSec && country.stats.welfare >= reqWel) {
      reward.status = 'unlocked';
      reward.unlockedAt = nowIso;
      country.economy.treasury = Math.max(0, Math.round(country.economy.treasury + reward.amount));
      unlocked.push(reward);
    }
  }
  return unlocked;
}

function executeMissileLaunch(params: {
  db: WopDatabase;
  attacker: Country;
  target: Country;
  cityIdx: number;
  missileKey: MissilePowerKey;
  launchCount: number;
  senderName: string;
  senderId?: number;
  idempotencyKey?: string;
}): {
  reportHtml: string;
  targetAlertHtml: string;
  eventsChannelHtml: string;
  summaryText: string;
  extraActions?: BotAction[];
} {
  const { db, attacker, target, cityIdx, missileKey, launchCount, senderName, senderId, idempotencyKey } = params;
  if (db.settings.missileAttacksEnabled === false) {
    throw new Error('⛔ امکان حمله موشکی هم‌اکنون توسط مدیریت (مالک/ادمین) بسته شده است.');
  }
  const city = target.cities[cityIdx];
  if (!city) throw new Error('شهر هدف یافت نشد.');
  if (isCityDestroyed(city)) {
    throw new Error(`⛔ شهر ${city.name} قبلاً به‌طور کامل نابود شده و غیرقابل هدف‌گیری است!`);
  }
  if (attacker.id === target.id) throw new Error('نمی‌توانید به کشور خودتان حمله موشکی کنید.');

  if (idempotencyKey && db.processedMissileCallbacks?.[idempotencyKey]) {
    const prevId = db.processedMissileCallbacks[idempotencyKey];
    const prevRec = (db.missileAttackRecords ?? []).find((r) => r.id === prevId);
    const summaryText = prevRec
      ? `⚠️ این حمله موشکی قبلاً پردازش شده است (${prevRec.penetratedCount} اصابت، ${prevRec.interceptedCount} رهگیری).`
      : '⚠️ این حمله موشکی قبلاً ثبت و پردازش شده است.';
    return {
      reportHtml: `⚠️ <b>${escapeHtml(summaryText)}</b>`,
      targetAlertHtml: '',
      eventsChannelHtml: '',
      summaryText,
    };
  }

  const count = Math.floor(launchCount);
  if (!Number.isFinite(count) || count <= 0) {
    throw new Error('تعداد شلیک باید عددی صحیح و بزرگتر از صفر باشد.');
  }

  const available = attacker.military[missileKey];
  if (available < count) {
    throw new Error(`موجودی موشک کافی نیست! موجودی فعلی: ${formatNumber(available)} فروند`);
  }

  const power = getMissilePower(db, missileKey);
  const mCfg = getMissileConfig(db);

  // Deduct missiles from attacker
  attacker.military[missileKey] = available - count;

  // Single unified intelligent interception engagement (per-missile base prob + operational air defense)
  const operationalReadiness = 1.0;
  const engagement = resolveMissileAttackEngagement({
    threat: missileKey,
    incomingCount: count,
    baseInterceptionProbability: power.interceptionProbability,
    defenderCounts: {
      ironDome: target.military.ironDome,
      aster: target.military.aster,
      empDefense: target.military.empDefense,
      antiAir: target.military.antiAir,
    },
    defenderTechnology: target.stats.technology,
    defenderSecurity: target.stats.security,
    operationalReadiness,
    maxInterceptionCap: mCfg.maxInterceptionCap,
    defenseStrengthWeight: mCfg.defenseStrengthWeight,
  });

  const totalIntercepted = engagement.intercepted;
  const totalPenetrated = engagement.penetrated;

  target.military.ironDome = Math.max(0, target.military.ironDome - engagement.defenseLosses.ironDome);
  target.military.aster = Math.max(0, target.military.aster - engagement.defenseLosses.aster);
  target.military.empDefense = Math.max(0, target.military.empDefense - engagement.defenseLosses.empDefense);
  target.military.antiAir = Math.max(0, target.military.antiAir - engagement.defenseLosses.antiAir);

  let popKilled = 0;
  let treasuryLost = 0;
  let popLossPctUsed = 0;
  let trsLossPctUsed = 0;
  let cityDestroyedByNuke = false;
  const extraActions: BotAction[] = [];
  let destroyedForeignBaseCount = 0;
  const devCfg = getDevConfig(db);

  if (totalPenetrated > 0) {
    // Moment-of-impact percentage calculation on target city's current population and target country's current treasury
    const popPctBase =
      missileKey === 'nuclearMissiles'
        ? Math.max(power.populationLossPercent, mCfg.nuclearPopulationLossPercent)
        : power.populationLossPercent;
    const trsPctBase =
      missileKey === 'nuclearMissiles'
        ? Math.max(power.treasuryLossPercent, mCfg.nuclearTreasuryLossPercent)
        : power.treasuryLossPercent;

    const popImpact = computePercentageLossFromImpact(city.population, popPctBase, totalPenetrated);
    const trsImpact = computePercentageLossFromImpact(target.economy.treasury, trsPctBase, totalPenetrated);

    popKilled = popImpact.actualLoss;
    treasuryLost = trsImpact.actualLoss;
    popLossPctUsed = popImpact.effectivePercent;
    trsLossPctUsed = trsImpact.effectivePercent;

    const preHitPopulation = city.population;
    city.population = Math.max(0, city.population - popKilled);
    target.economy.treasury = Math.max(0, target.economy.treasury - treasuryLost);

    if (missileKey === 'nuclearMissiles' || city.population <= 0) {
      cityDestroyedByNuke = missileKey === 'nuclearMissiles';
      if (missileKey === 'nuclearMissiles') {
        city.previousPopulationBeforeNuke = preHitPopulation;
      } else {
        city.population = 0;
      }
      city.status = 'destroyed';
      city.destroyedAt = new Date().toISOString();
      city.destroyedByCountryId = attacker.id;
      city.destroyedByCountryName = attacker.name;
      city.reconstructionStartedAt = null;
      city.reconstructionEndsAt = null;

      // Destroy all installations & foreign military bases located inside the destroyed city (without harming other operational cities)
      const destReport = destroyInstallationsInCityAtomic(db, target, city.id);
      destroyedForeignBaseCount = destReport.destroyedForeignBases.length;
      for (const fBase of destReport.destroyedForeignBases) {
        const baseOwnerCountry = db.countries.find((c) => c.id === fBase.ownerCountryId);
        if (baseOwnerCountry && baseOwnerCountry.groupId !== null) {
          extraActions.push({
            type: 'sendMessage',
            chatId: baseOwnerCountry.groupId,
            parseMode: 'HTML',
            text: [
              missileKey === 'nuclearMissiles'
                ? '☢️💥 <b>تخریب پایگاه نظامی خارجی بر اثر حمله هسته‌ای!</b>'
                : '💀💥 <b>تخریب پایگاه نظامی خارجی بر اثر نابودی کامل شهر!</b>',
              '━━━━━━━━━━━━━━━━━━━━',
              `🏰 <b>پایگاه:</b> <b>${escapeHtml(fBase.baseName)}</b>`,
              `📍 <b>موقعیت:</b> شهر <b>${escapeHtml(city.name)}</b> (${escapeHtml(target.name)})`,
              '⚠️ <i>این شهر به‌طور دائمی نابود شده است و کلیه تأسیسات و نیروهای مستقر در پایگاه آن منهدم شدند.</i>',
            ].join('\n'),
          });
        }
      }

      // If ALL cities of the country are permanently destroyed, mark country destroyed & update group title emoji to 🔴
      if (isCountryDestroyed(target)) {
        target.status = 'نابودشده';
        const bKeys = Object.keys(target.buildings) as Array<keyof CountryBuildings>;
        for (const k of bKeys) {
          target.buildings[k].level = 0;
        }
        const titleAct = syncCountryGroupTitleAction(target);
        if (titleAct) extraActions.push(titleAct);
      }

      if (missileKey === 'nuclearMissiles' && mCfg.nuclearWelfarePenalty > 0) {
        target.stats.welfare = clampStatValue(
          target.stats.welfare - mCfg.nuclearWelfarePenalty,
          devCfg.maxWelfare,
        );
      } else if (missileKey !== 'nuclearMissiles' && devCfg.welfarePenaltyOnAttack > 0) {
        target.stats.welfare = clampStatValue(
          target.stats.welfare - devCfg.welfarePenaltyOnAttack,
          devCfg.maxWelfare,
        );
      }
    } else if (devCfg.welfarePenaltyOnAttack > 0) {
      target.stats.welfare = clampStatValue(
        target.stats.welfare - devCfg.welfarePenaltyOnAttack,
        devCfg.maxWelfare,
      );
    }
  }

  const cityDestroyedNow = isCityDestroyed(city);
  const atkId = `msl_${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  if (!Array.isArray(db.missileAttackRecords)) db.missileAttackRecords = [];
  db.missileAttackRecords.unshift({
    id: atkId,
    idempotencyKey: idempotencyKey ?? null,
    attackerCountryId: attacker.id,
    attackerCountryName: attacker.name,
    targetCountryId: target.id,
    targetCountryName: target.name,
    targetCityId: city.id,
    targetCityName: city.name,
    missileKey,
    launchCount: count,
    baseInterceptionProbability: engagement.breakdown.baseInterceptionProbability,
    interceptionProbabilityUsed: engagement.breakdown.finalInterceptionProbability,
    defenseStrengthUsed: engagement.breakdown.defenseStrength,
    interceptedCount: totalIntercepted,
    penetratedCount: totalPenetrated,
    popLossPercentUsed: popLossPctUsed,
    treasuryLossPercentUsed: trsLossPctUsed,
    popKilled,
    treasuryLost,
    cityDestroyed: cityDestroyedNow,
    createdAt: new Date().toISOString(),
  });
  if (db.missileAttackRecords.length > 300) {
    db.missileAttackRecords = db.missileAttackRecords.slice(0, 300);
  }
  if (idempotencyKey) {
    if (!db.processedMissileCallbacks) db.processedMissileCallbacks = {};
    db.processedMissileCallbacks[idempotencyKey] = atkId;
    const keys = Object.keys(db.processedMissileCallbacks);
    if (keys.length > 400) {
      for (const oldKey of keys.slice(0, keys.length - 400)) {
        delete db.processedMissileCallbacks[oldKey];
      }
    }
  }

  saveDatabase(db);

  const lossParts: string[] = [];
  if (engagement.defenseLosses.aster > 0) {
    lossParts.push(`🔰 آستر: -${formatNumber(engagement.defenseLosses.aster)}`);
  }
  if (engagement.defenseLosses.empDefense > 0) {
    lossParts.push(`⚡ الکترومغناطیسی: -${formatNumber(engagement.defenseLosses.empDefense)}`);
  }
  if (engagement.defenseLosses.ironDome > 0) {
    lossParts.push(`🛡 گنبد آهنین: -${formatNumber(engagement.defenseLosses.ironDome)}`);
  }
  if (engagement.defenseLosses.antiAir > 0) {
    lossParts.push(`🎯 ضدهوایی: -${formatNumber(engagement.defenseLosses.antiAir)}`);
  }
  const defenseLossLine =
    lossParts.length > 0
      ? `🛡 <b>خسارت پدافند مدافع:</b> ${lossParts.join('  |  ')}`
      : '🛡 <b>خسارت پدافند مدافع:</b> <b>۰ (پدافندها سالم ماندند)</b>';

  const perSys = engagement.perSystem;
  const attackerLink = formatClickableUser(senderId, senderName, attacker.flag);
  const targetFlagName = escapeHtml(formatCountryDisplayName(target));
  const attackerFlagName = escapeHtml(formatCountryDisplayName(attacker));

  const impactBlock =
    totalPenetrated > 0
      ? [
          ...(cityDestroyedByNuke
            ? [
                `☢️💥 <b>تخریب کامل شهر:</b> شهر <b>${escapeHtml(city.name)}</b> به‌طور کامل و دائمی نابود شد${destroyedForeignBaseCount > 0 ? ` (${formatNumber(destroyedForeignBaseCount)} پایگاه خارجی نیز منهدم گردید)` : ''}.`,
              ]
            : cityDestroyedNow
              ? [
                  `💀💥 <b>تخریب کامل شهر:</b> جمعیت شهر <b>${escapeHtml(city.name)}</b> به صفر رسید و به‌طور دائمی نابود شد${destroyedForeignBaseCount > 0 ? ` (${formatNumber(destroyedForeignBaseCount)} پایگاه خارجی نیز منهدم گردید)` : ''}.`,
                ]
              : []),
          `💀 <b>تلفات انسانی:</b> ${formatNumber(popKilled)} (${popLossPctUsed}% جمعیت شهر)`,
          '',
          `💰 <b>خسارت خزانه:</b> ${formatNumber(treasuryLost)} (${trsLossPctUsed}% خزانه)`,
        ]
      : [
          `🛡 <b>تمام ${formatNumber(count)} موشک در آسمان رهگیری شدند و آسیبی وارد نشد.</b>`,
        ];

  const defenseDetailBlock = [
    `🛡 <b>پدافند هوایی:</b>\n   شلیک: <b>${formatNumber(perSys.antiAir.fired)}</b> | رهگیری موفق: <b>${formatNumber(perSys.antiAir.intercepted)}</b>`,
    '',
    `🔰 <b>گنبد آهنین:</b>\n   شلیک: <b>${formatNumber(perSys.ironDome.fired)}</b> | رهگیری موفق: <b>${formatNumber(perSys.ironDome.intercepted)}</b>`,
    '',
    `🛰 <b>سامانه آستر:</b>\n   شلیک: <b>${formatNumber(perSys.aster.fired)}</b> | رهگیری موفق: <b>${formatNumber(perSys.aster.intercepted)}</b>`,
    '',
    `⚡ <b>پدافند ضد EMP:</b>\n   شلیک: <b>${formatNumber(perSys.empDefense.fired)}</b> | رهگیری موفق: <b>${formatNumber(perSys.empDefense.intercepted)}</b>`,
  ];

  const reportHtml = [
    '🚀 <b>گزارش حمله موشکی</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🏴 <b>کشور مهاجم:</b> ${attackerFlagName}  |  ⚔️ <b>فرمانده:</b> ${attackerLink}`,
    `🎯 <b>هدف:</b> ${targetFlagName} — شهر <b>${escapeHtml(city.name)}</b>`,
    `💣 <b>موشک:</b> ${escapeHtml(power.label)} (${formatNumber(count)} فروند)`,
    '━━━━━━━━━━━━━━━━━━━━',
    '🛡 <b>جزئیات پدافند کشور هدف:</b>',
    ...defenseDetailBlock,
    '━━━━━━━━━━━━━━━━━━━━',
    '📊 <b>نتیجه نهایی حمله:</b>',
    `✅ <b>تعداد اصابت:</b> <b>${formatNumber(totalPenetrated)}</b>  |  🛡 <b>رهگیری:</b> <b>${formatNumber(totalIntercepted)}</b>`,
    `💀 <b>تلفات انسانی:</b> <b>${formatNumber(popKilled)}</b>`,
    `💰 <b>خسارت خزانه:</b> <b>${formatNumber(treasuryLost)}</b>`,
    ...(cityDestroyedByNuke
      ? [`☢️ <b>تخریب دائمی شهر:</b> شهر <b>${escapeHtml(city.name)}</b> به‌طور دائمی نابود شد${destroyedForeignBaseCount > 0 ? ` (${formatNumber(destroyedForeignBaseCount)} پایگاه خارجی نیز نابود شد)` : ''}.`]
      : cityDestroyedNow
        ? [`💀 <b>تخریب دائمی شهر:</b> جمعیت شهر <b>${escapeHtml(city.name)}</b> به صفر رسید و شهر به‌طور دائمی نابود شد${destroyedForeignBaseCount > 0 ? ` (${formatNumber(destroyedForeignBaseCount)} پایگاه خارجی نیز نابود شد)` : ''}.`]
        : []),
    '━━━━━━━━━━━━━━━━━━━━',
    `📦 <b>موجودی باقی‌مانده:</b> <b>${formatNumber(attacker.military[missileKey])}</b> فروند`,
  ].join('\n');

  const targetAlertHtml = [
    `🚨 <b>گزارش حمله موشکی دریافتی — شهر ${escapeHtml(city.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🏴 <b>کشور مهاجم:</b> ${attackerFlagName}  |  ⚔️ <b>فرمانده:</b> ${attackerLink}`,
    `💣 <b>نوع و تعداد:</b> ${escapeHtml(power.label)} (${formatNumber(count)} فروند)`,
    '━━━━━━━━━━━━━━━━━━━━',
    '🛡 <b>جزئیات پدافند:</b>',
    ...defenseDetailBlock,
    '━━━━━━━━━━━━━━━━━━━━',
    `✅ <b>اصابت:</b> <b>${formatNumber(totalPenetrated)}</b>  |  🛡 <b>رهگیری:</b> <b>${formatNumber(totalIntercepted)}</b>`,
    '',
    ...impactBlock,
  ].join('\n');

  const eventsChannelHtml = [
    '📡 <b>گزارش حمله موشکی</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🎯 <b>کشور هدف:</b> ${targetFlagName} — شهر <b>${escapeHtml(city.name)}</b>`,
    `🏴 <b>کشور مهاجم:</b> ${attackerFlagName}  |  ⚔️ <b>فرمانده:</b> ${attackerLink}`,
    `💣 <b>نوع و تعداد:</b> ${escapeHtml(power.label)} (${formatNumber(count)} فروند)`,
    '━━━━━━━━━━━━━━━━━━━━',
    `✅ <b>تعداد اصابت:</b> <b>${formatNumber(totalPenetrated)}</b>  |  🛡 <b>تعداد رهگیری:</b> <b>${formatNumber(totalIntercepted)}</b>`,
    '',
    ...impactBlock,
  ].join('\n');

  const summaryText =
    totalPenetrated > 0
      ? cityDestroyedByNuke
        ? `☢️💥 شهر ${city.name} در حمله هسته‌ای تخریب شد! تلفات: ${popLossPctUsed}% (-${formatNumber(popKilled)}) | خسارت خزانه: ${trsLossPctUsed}% (-${formatNumber(treasuryLost)})`
        : `💥 ${totalPenetrated} از ${count} موشک اصابت کرد! تلفات شهر ${city.name}: ${popLossPctUsed}% (-${formatNumber(popKilled)}) | خسارت خزانه: ${trsLossPctUsed}% (-${formatNumber(treasuryLost)})`
      : `🛡 هر ${count} موشک در آسمان رهگیری شد و هیچ آسیبی وارد نشد!`;

  return { reportHtml, targetAlertHtml, eventsChannelHtml, summaryText, extraActions };
}

function formatNumber(n: number | undefined | null): string {
  const num = Number(n ?? 0);
  return (Number.isFinite(num) ? num : 0).toLocaleString('en-US');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getFullName(user?: IncomingTelegramUser): string {
  if (!user) return 'کاربر ناشناس';
  return [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || user.username || String(user.id);
}

export function isOwner(userId: number): boolean {
  return getOwnerIds().includes(userId);
}

export function isAdmin(db: WopDatabase, userId: number): boolean {
  return db.admins.some((a) => a.userId === userId);
}

export function isBanned(db: WopDatabase, userId: number): boolean {
  if (isOwner(userId)) return false;
  return Boolean(db.bannedUsers[String(userId)]);
}

export function getGlobalRole(db: WopDatabase, userId: number): UserRole {
  if (isOwner(userId)) return 'owner';
  if (isAdmin(db, userId)) return 'admin';
  const leadsCountry = db.countries.some((c) => c.leaderId === userId);
  if (leadsCountry) return 'leader';
  return 'normaluser';
}

export function getGroupRankLabel(db: WopDatabase, country: Country, userId: number): 'leader' | 'admin' | 'normaluser' {
  if (isOwner(userId) || isAdmin(db, userId)) return 'admin';
  if (country.leaderId === userId) return 'leader';
  return 'normaluser';
}

function trackUser(db: WopDatabase, user?: IncomingTelegramUser, isPrivateChat = false): boolean {
  if (!user || user.is_bot) return false;
  const key = String(user.id);
  const now = new Date().toISOString();
  const existing = db.users[key];
  const fullName = getFullName(user);
  if (existing) {
    const profileChanged =
      existing.fullName !== fullName ||
      Boolean(user.username && existing.username !== user.username) ||
      (isPrivateChat && !existing.hasPrivateChat);
    existing.fullName = fullName;
    if (user.username) existing.username = user.username;
    for (const c of db.countries) {
      if (c.leaderId === user.id) {
        if (fullName && c.leaderName !== fullName) c.leaderName = fullName;
        if (user.username && c.leaderUsername !== user.username) c.leaderUsername = user.username;
      }
    }
    if (isPrivateChat) existing.hasPrivateChat = true;
    existing.lastSeenAt = now;
    existing.messageCount += 1;
    return profileChanged;
  }
  db.users[key] = {
    userId: user.id,
    username: user.username,
    fullName,
    firstSeenAt: now,
    lastSeenAt: now,
    messageCount: 1,
    hasPrivateChat: isPrivateChat,
  };
  return true;
}

function buildOwnerMilitaryPowerListText(db: WopDatabase): string {
  const mults = getMilitaryPowerMultipliers(db.settings.militaryUnitPowerMultipliers);
  const groups: Array<{ title: string; cat: 'air' | 'ground' | 'defense' | 'naval' }> = [
    { title: '✈️ یگان‌های هوایی و پرنده‌ها', cat: 'air' },
    { title: '🪖 نیروهای زمینی و زرهی', cat: 'ground' },
    { title: '🛡 سامانه‌های پدافند هوایی', cat: 'defense' },
    { title: '🚢 ناوگان دریایی', cat: 'naval' },
  ];

  const blocks = groups.map((g) => {
    const lines = CONVENTIONAL_MILITARY_UNITS.filter((u) => u.category === g.cat).map(
      (u) => `• ${u.emoji} ${escapeHtml(u.label)}: <b>${mults[u.key]}%</b>`,
    );
    return `<blockquote><b>${g.title}</b>\n\n${lines.join('\n')}</blockquote>`;
  });

  return [
    '⚔️ <b>تنظیم قدرت نظامی یگان‌های متعارف (لشکرکشی خودکار)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    blocks.join('\n\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    '<i>۱۰۰٪ = قدرت پیش‌فرض | بازه مجاز: ۰٪ تا ۲۰۰٪ (بدون احتساب موشک‌ها)</i>\n<b>یگان مورد نظر را برای ویرایش انتخاب کنید:</b>',
  ].join('\n');
}

function buildOwnerMilitaryPowerListKeyboard(db: WopDatabase): InlineKeyboard {
  const mults = getMilitaryPowerMultipliers(db.settings.militaryUnitPowerMultipliers);
  const rows: InlineKeyboard = [];
  for (let i = 0; i < CONVENTIONAL_MILITARY_UNITS.length; i += 2) {
    const pair = [CONVENTIONAL_MILITARY_UNITS[i], CONVENTIONAL_MILITARY_UNITS[i + 1]].filter(Boolean);
    rows.push(
      pair.map((u) => ({
        text: `${u.emoji} ${u.label} (${mults[u.key]}%)`,
        callback_data: `own:mil_pwr_unit:${u.key}`,
      })),
    );
  }
  rows.push([{ text: '🔄 بازنشانی همه به ۱۰۰٪', callback_data: 'own:mil_pwr_reset_all' }]);
  rows.push([{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }]);
  return rows;
}

function buildOwnerMilitaryPowerUnitText(db: WopDatabase, unitKey: ConventionalMilitaryUnitKey): string {
  const spec = CONVENTIONAL_MILITARY_UNITS.find((u) => u.key === unitKey)!;
  const mults = getMilitaryPowerMultipliers(db.settings.militaryUnitPowerMultipliers);
  const cur = mults[unitKey];
  const baseScore =
    spec.airSupWeight + spec.offAirWeight + spec.groundWeight + spec.defWeight + spec.navalWeight;
  return [
    `⚔️ <b>تنظیم قدرت یگان: ${spec.emoji} ${escapeHtml(spec.label)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `📊 <b>درصد قدرت فعلی:</b> <b>${cur}%</b>`,
    `⚖️ <b>شاخص قدرت پایه واحد:</b> <b>${formatNumber(baseScore)}</b>`,
    `🧮 <b>قدرت موثر فعلی هر ۱ واحد:</b> <b>${Math.round((baseScore * cur) / 100)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<i>این درصد بر لشکرکشی‌های جدید اعمال می‌شود و نبردهای در حال اجرا بر اساس اسنپ‌شات اولیه ادامه می‌یابند.</i>',
  ].join('\n');
}

function buildOwnerMilitaryPowerUnitKeyboard(unitKey: ConventionalMilitaryUnitKey): InlineKeyboard {
  return [
    [{ text: '✏️ تغییر درصد قدرت (۰ تا ۲۰۰)', callback_data: `own:mil_pwr_edit:${unitKey}` }],
    [{ text: '🔄 بازگشت به ۱۰۰٪ (پیش‌فرض)', callback_data: `own:mil_pwr_reset:${unitKey}` }],
    [{ text: '🔙 بازگشت به لیست یگان‌ها', callback_data: 'own:mil_power' }],
  ];
}

function encodeEmojiHex(emoji: string): string {
  return Buffer.from(emoji, 'utf8').toString('hex');
}

function decodeEmojiHex(hex: string): string | null {
  if (!/^[0-9a-fA-F]{2,48}$/.test(hex) || hex.length % 2 !== 0) return null;
  try {
    const str = Buffer.from(hex, 'hex').toString('utf8').trim();
    return str.length > 0 ? str : null;
  } catch {
    return null;
  }
}

type EmojiPanelTab = 'u' | 'f' | 'c';

function normalizeEmojiTab(raw?: string): EmojiPanelTab {
  if (raw === 'f' || raw === 'flags') return 'f';
  if (raw === 'c' || raw === 'custom') return 'c';
  return 'u';
}

function getManagedEmojiEntries(
  db: WopDatabase,
  tab?: EmojiPanelTab,
): Array<{ emoji: string; label: string; customId: string | null; category: EmojiPanelTab }> {
  const configuredMap = {
    ...getConfiguredCustomEmojiMap(),
    ...(db.settings.customEmojiMap ?? {}),
  };
  const seenUi = new Set<string>();
  const uiList: Array<{ emoji: string; label: string; customId: string | null; category: EmojiPanelTab }> = [];
  for (const item of UI_EMOJI_CATALOG) {
    const canonical = item.emoji.replace(/\uFE0F/g, '');
    if (seenUi.has(canonical)) continue;
    seenUi.add(canonical);
    const id = configuredMap[item.emoji] ?? configuredMap[canonical] ?? null;
    uiList.push({
      emoji: item.emoji,
      label: item.label,
      customId: id,
      category: 'u',
    });
  }

  const seenFlags = new Set<string>();
  const flagList: Array<{ emoji: string; label: string; customId: string | null; category: EmojiPanelTab }> = [];
  for (const c of db.countries) {
    const flag = (c.flag ?? '').trim();
    const canonicalFlag = flag.replace(/\uFE0F/g, '');
    if (!flag || seenUi.has(canonicalFlag) || seenFlags.has(canonicalFlag)) continue;
    seenFlags.add(canonicalFlag);
    flagList.push({
      emoji: flag,
      label: c.name,
      customId: configuredMap[flag] ?? configuredMap[canonicalFlag] ?? null,
      category: 'f',
    });
  }

  const customList: Array<{ emoji: string; label: string; customId: string | null; category: EmojiPanelTab }> = [];
  const seenCustom = new Set<string>();
  for (const [emojiKey, idVal] of Object.entries(db.settings.customEmojiMap ?? {})) {
    const canonical = emojiKey.replace(/\uFE0F/g, '');
    if (seenUi.has(canonical) || seenFlags.has(canonical) || seenCustom.has(canonical)) continue;
    seenCustom.add(canonical);
    customList.push({
      emoji: emojiKey,
      label: 'سفارشی',
      customId: idVal,
      category: 'c',
    });
  }

  if (tab === 'u') return uiList;
  if (tab === 'f') return flagList;
  if (tab === 'c') return customList;
  return [...uiList, ...flagList, ...customList];
}

function canAccessCustomEmojiMenu(
  db: WopDatabase,
  userId: number,
): { allowed: boolean; isOwnerActor: boolean; reason?: string } {
  if (isOwner(userId)) {
    return { allowed: true, isOwnerActor: true };
  }
  if (!isAdmin(db, userId)) {
    return { allowed: false, isOwnerActor: false, reason: '⛔ دسترسی غیرمجاز' };
  }
  if (db.settings.customEmojiMenuLocked) {
    return {
      allowed: false,
      isOwnerActor: false,
      reason: '🔒 منوی تنظیم ایموجی‌های پرمیوم توسط مالک ربات قفل شده است و ادمین امکان تغییر آن را ندارد.',
    };
  }
  return { allowed: true, isOwnerActor: false };
}

function buildCustomEmojiPanelText(
  db: WopDatabase,
  _mode: 'own' | 'adm',
  page: number,
  tab: EmojiPanelTab = 'u',
): string {
  const uiEntries = getManagedEmojiEntries(db, 'u');
  const flagEntries = getManagedEmojiEntries(db, 'f');
  const customEntries = getManagedEmojiEntries(db, 'c');

  const activeUi = uiEntries.filter((e) => Boolean(e.customId)).length;
  const activeFlags = flagEntries.filter((e) => Boolean(e.customId)).length;
  const activeCustom = customEntries.filter((e) => Boolean(e.customId)).length;

  const entries = tab === 'f' ? flagEntries : tab === 'c' ? customEntries : uiEntries;
  const perPage = 25;
  const totalPages = Math.max(1, Math.ceil(entries.length / perPage));
  const safePage = Math.max(0, Math.min(totalPages - 1, page));

  const tabTitle =
    tab === 'f'
      ? '🏳️ پرچم کشورها'
      : tab === 'c'
        ? '🎨 ایموجی‌های سفارشی'
        : '🎛 همه ایموجی‌های ربات';
  const masterStatus = db.settings.customEmojisEnabled
    ? '🟢 <b>فعال</b> (ایموجی‌های ✅ در پیام‌ها نمایش داده می‌شوند)'
    : '⏸ <b>غیرفعال / حالت دیفالت</b> (تنظیمات ✅ محفوظ می‌مانند تا مالک تایید کند)';
  const lockStatus = db.settings.customEmojiMenuLocked
    ? '🔒 <b>قفل برای ادمین‌ها</b> (فقط مالک)'
    : '🔓 <b>باز برای مالک و ادمین‌ها</b>';
  const btnStatus = db.settings.customEmojiButtonsEnabled !== false ? '✅ روشن' : '⏸ خاموش';

  return [
    '✨ <b>تنظیم ایموجی‌های پرمیوم ربات</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `<blockquote>📊 <b>وضعیت ایموجی‌های ثبت‌شده:</b>\n• 🎛 ایموجی‌های ربات: <b>${formatNumber(activeUi)}</b> از <b>${formatNumber(uiEntries.length)}</b>\n• 🏳️ پرچم کشورها: <b>${formatNumber(activeFlags)}</b> از <b>${formatNumber(flagEntries.length)}</b>\n• 🎨 سفارشی‌ها: <b>${formatNumber(activeCustom)}</b> مورد\n\n✨ <b>وضعیت نمایش پرمیوم:</b> ${masterStatus}\n🔐 <b>دسترسی ادمین:</b> ${lockStatus}\n🔘 <b>آیکون روی دکمه‌ها:</b> <b>${btnStatus}</b></blockquote>`,
    '',
    `📂 <b>دسته فعلی: ${tabTitle}</b> — صفحه <b>${safePage + 1}</b> از <b>${totalPages}</b>`,
    entries.length === 0
      ? '<i>در این دسته هنوز ایموجی سفارشی ثبت نشده است. از دکمه «➕ افزودن دلخواه» استفاده کنید.</i>'
      : '👇 <b>روی هر ایموجی بزنید</b> تا ربات از شما ایموجی پرمیوم آن را بپرسد (ایموجی‌های تنظیم‌شده با ✅ مشخص شده‌اند):',
  ].join('\n');
}

function buildCustomEmojiPanelKeyboard(
  db: WopDatabase,
  mode: 'own' | 'adm',
  page: number,
  tab: EmojiPanelTab = 'u',
): InlineKeyboard {
  const entries = getManagedEmojiEntries(db, tab);
  const perPage = 25;
  const totalPages = Math.max(1, Math.ceil(entries.length / perPage));
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  const slice = entries.slice(safePage * perPage, (safePage + 1) * perPage);

  const kb: InlineKeyboard = [
    [
      { text: `${tab === 'u' ? '● ' : ''}🎛 ربات`, callback_data: `${mode}:emoji:u:0` },
      { text: `${tab === 'f' ? '● ' : ''}🏳️ پرچم‌ها`, callback_data: `${mode}:emoji:f:0` },
      { text: `${tab === 'c' ? '● ' : ''}🎨 سفارشی`, callback_data: `${mode}:emoji:c:0` },
    ],
  ];

  if (mode === 'own') {
    kb.push([
      {
        text: db.settings.customEmojisEnabled
          ? '✨ نمایش پرمیوم: روشن 🟢 (تغییر به دیفالت)'
          : '✨ نمایش پرمیوم: خاموش ⏸ (حالت دیفالت)',
        callback_data: `own:emoji_master:${tab}:${safePage}`,
      },
    ]);
    kb.push([
      {
        text: db.settings.customEmojiMenuLocked
          ? '🔓 باز کردن قفل منو (اجازه به ادمین)'
          : '🔒 قفل کردن منو برای ادمین',
        callback_data: `own:emoji_lock:${tab}:${safePage}`,
      },
    ]);
  }
  kb.push([
    { text: '➕ افزودن دلخواه', callback_data: `${mode}:emoji_add:${tab}:${safePage}` },
    {
      text: db.settings.customEmojiButtonsEnabled !== false
        ? '🔘 آیکون دکمه: روشن'
        : '⚪ آیکون دکمه: خاموش',
      callback_data: `${mode}:emoji_btn_toggle:${tab}:${safePage}`,
    },
  ]);

  for (let i = 0; i < slice.length; i += 5) {
    const row = slice.slice(i, i + 5);
    kb.push(
      row.map((item) => ({
        text: item.customId ? `${item.emoji}✅` : item.emoji,
        callback_data: `${mode}:emj_s:${encodeEmojiHex(item.emoji)}:${tab}:${safePage}`,
      })),
    );
  }

  if (totalPages > 1) {
    const nav: InlineButton[] = [];
    if (safePage > 0) {
      nav.push({ text: '⬅️ قبلی', callback_data: `${mode}:emoji:${tab}:${safePage - 1}` });
    }
    if (safePage < totalPages - 1) {
      nav.push({ text: 'بعدی ➡️', callback_data: `${mode}:emoji:${tab}:${safePage + 1}` });
    }
    if (nav.length > 0) kb.push(nav);
  }

  kb.push([{ text: '🧹 بازنشانی همه ایموجی‌ها به دیفالت', callback_data: `${mode}:emoji_reset_all:${tab}:${safePage}` }]);
  kb.push([
    {
      text: mode === 'own' ? '🔙 بازگشت به پنل مالک' : '🔙 بازگشت به پنل ادمین',
      callback_data: `${mode}:home`,
    },
  ]);
  return kb;
}

function buildCustomEmojiItemText(db: WopDatabase, emoji: string): string {
  const entry = getManagedEmojiEntries(db).find(
    (e) => e.emoji === emoji || e.emoji.replace(/\uFE0F/g, '') === emoji.replace(/\uFE0F/g, ''),
  );
  const currentId = entry?.customId ?? db.settings.customEmojiMap?.[emoji] ?? null;
  const preview = currentId && db.settings.customEmojisEnabled
    ? renderUiEmoji(emoji, { [emoji]: currentId })
    : emoji;
  return [
    `✨ <b>ایموجی انتخاب‌شده: ${emoji} (${escapeHtml(entry?.label ?? 'سفارشی')})</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `<blockquote>📌 <b>وضعیت ثبت:</b> ${currentId ? '✅ تنظیم‌شده' : '⚪ تنظیم‌نشده (دیفالت)'}\n👁 <b>پیش‌نمایش:</b> ${preview}\n🆔 <b>آیدی ثبت‌شده:</b> ${currentId ? `<code>${escapeHtml(currentId)}</code>` : '<i>ندارد</i>'}</blockquote>`,
    '',
    '<b>ایموجی پرمیوم خود را ارسال کنید:</b>',
    '<i>(می‌توانید مستقیماً خود ایموجی پرمیوم را از کیبورد تلگرام بفرستید یا آیدی عددی آن را ارسال کنید.)</i>',
  ].join('\n');
}

function buildCustomEmojiItemKeyboard(
  db: WopDatabase,
  emoji: string,
  mode: 'own' | 'adm',
  page: number,
  tab: EmojiPanelTab = 'u',
): InlineKeyboard {
  const hex = encodeEmojiHex(emoji);
  const hasCustom = Boolean(db.settings.customEmojiMap?.[emoji]);
  const kb: InlineKeyboard = [];
  if (hasCustom) {
    kb.push([{ text: '🗑 حذف پرمیوم و بازگشت به حالت عادی', callback_data: `${mode}:emj_d:${hex}:${tab}:${page}` }]);
  }
  kb.push([{ text: '🔙 بازگشت به لیست ایموجی‌ها', callback_data: `${mode}:emoji:${tab}:${page}` }]);
  return kb;
}

function getPopulationBoostConfig(db: WopDatabase): PopulationBoostConfig {
  const def = createDefaultPopulationBoostConfig();
  const raw = db.settings.populationBoostConfig;
  if (!raw) return def;
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
    populationStep:
      typeof raw.populationStep === 'number' && Number.isFinite(raw.populationStep) && raw.populationStep >= 1000
        ? Math.round(raw.populationStep)
        : def.populationStep,
    baseFoodCost:
      typeof raw.baseFoodCost === 'number' && Number.isFinite(raw.baseFoodCost) && raw.baseFoodCost >= 0
        ? Math.round(raw.baseFoodCost)
        : def.baseFoodCost,
    foodCostIncrement:
      typeof raw.foodCostIncrement === 'number' && Number.isFinite(raw.foodCostIncrement) && raw.foodCostIncrement >= 0
        ? Math.round(raw.foodCostIncrement)
        : def.foodCostIncrement,
  };
}

function getCityPopulationBoostSpec(
  db: WopDatabase,
  country: Country,
  cityIndex: number,
): {
  city: CityInfo;
  cfg: PopulationBoostConfig;
  boostCount: number;
  requiredFood: number;
  nextRequiredFood: number;
  foodAvailable: number;
  hasEnoughFood: boolean;
  destroyed: boolean;
} | null {
  const city = country.cities[cityIndex];
  if (!city) return null;
  const cfg = getPopulationBoostConfig(db);
  const boostCount = Math.max(0, Math.floor(city.populationBoostCount ?? 0));
  const requiredFood = Math.max(0, Math.round(cfg.baseFoodCost + boostCount * cfg.foodCostIncrement));
  const nextRequiredFood = Math.max(0, Math.round(cfg.baseFoodCost + (boostCount + 1) * cfg.foodCostIncrement));
  const foodAvailable = Math.max(0, Math.floor(country.resources?.food ?? 0));
  const destroyed = isCityDestroyed(city);
  return {
    city,
    cfg,
    boostCount,
    requiredFood,
    nextRequiredFood,
    foodAvailable,
    hasEnoughFood: foodAvailable >= requiredFood,
    destroyed,
  };
}

function executeCityPopulationBoostAtomic(
  db: WopDatabase,
  country: Country,
  cityIndex: number,
  expectedBoostCount?: number,
):
  | {
      ok: true;
      cityName: string;
      oldPopulation: number;
      newPopulation: number;
      addedPopulation: number;
      foodSpent: number;
      newFoodBalance: number;
      nextBoostCount: number;
      nextRequiredFood: number;
    }
  | { ok: false; error: string } {
  const spec = getCityPopulationBoostSpec(db, country, cityIndex);
  if (!spec) {
    return { ok: false, error: '⛔ شهر انتخاب‌شده یافت نشد.' };
  }
  if (spec.destroyed || spec.city.population <= 0) {
    return {
      ok: false,
      error: `⛔ شهر ${spec.city.name} به‌طور کامل نابود شده (جمعیت ۰) و امکان افزایش جمعیت ندارد.`,
    };
  }
  if (
    expectedBoostCount !== undefined &&
    Number.isFinite(expectedBoostCount) &&
    spec.boostCount !== expectedBoostCount
  ) {
    return {
      ok: false,
      error: '⚠️ اطلاعات این مرحله به‌روزرسانی شده است؛ لطفاً هزینه جدید را بررسی و دوباره تایید کنید.',
    };
  }
  if (!spec.hasEnoughFood) {
    const shortage = spec.requiredFood - spec.foodAvailable;
    return {
      ok: false,
      error: `🌾 موجودی مواد غذایی (محصول) کافی نیست!\nنیاز این مرحله: ${formatNumber(spec.requiredFood)} 🌾\nموجودی فعلی: ${formatNumber(spec.foodAvailable)} 🌾\nکمبود: ${formatNumber(shortage)} 🌾`,
    };
  }

  const oldPopulation = Math.max(0, Math.floor(spec.city.population));
  const addedPopulation = spec.cfg.populationStep;
  country.resources.food = Math.max(0, spec.foodAvailable - spec.requiredFood);
  spec.city.population = oldPopulation + addedPopulation;
  spec.city.populationBoostCount = spec.boostCount + 1;

  return {
    ok: true,
    cityName: spec.city.name,
    oldPopulation,
    newPopulation: spec.city.population,
    addedPopulation,
    foodSpent: spec.requiredFood,
    newFoodBalance: country.resources.food,
    nextBoostCount: spec.city.populationBoostCount,
    nextRequiredFood: Math.max(
      0,
      Math.round(spec.cfg.baseFoodCost + spec.city.populationBoostCount * spec.cfg.foodCostIncrement),
    ),
  };
}

function buildOwnerPopBoostDashboardText(db: WopDatabase, page: number): string {
  const cfg = getPopulationBoostConfig(db);
  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(db.countries.length / perPage));
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  return [
    '👥 <b>بالا بردن جمعیت شهرها و تنظیم هزینه غذا</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `<blockquote>⚙️ <b>تنظیمات فعلی سیستم افزایش جمعیت:</b>\n• ➕ افزایش در هر بار کلیک: <b>+${formatNumber(cfg.populationStep)}</b> نفر\n• 🌾 هزینه پایه غذا (بار اول): <b>${formatNumber(cfg.baseFoodCost)}</b> محصول\n• 📈 افزایش هزینه غذا در هر مرحله بعدی: <b>+${formatNumber(cfg.foodCostIncrement)}</b> غذا\n• 👑 دسترسی رهبران از منوی ارتقا گروه: <b>${cfg.enabled ? 'فعال ✅' : 'غیرفعال ⏸'}</b></blockquote>`,
    '',
    `<i>صفحه ${safePage + 1} از ${totalPages} — برای افزایش جمعیت یک شهر، کشور مورد نظر را انتخاب کنید (یا تنظیمات را تغییر دهید):</i>`,
  ].join('\n');
}

function buildOwnerPopBoostDashboardKeyboard(db: WopDatabase, page: number): InlineKeyboard {
  const cfg = getPopulationBoostConfig(db);
  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(db.countries.length / perPage));
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  const slice = db.countries.slice(safePage * perPage, (safePage + 1) * perPage);

  const kb: InlineKeyboard = [
    [
      { text: '➕ تنظیم مقدار جمعیت', callback_data: `own:pop_cfg:step:${safePage}` },
      { text: '🌾 هزینه پایه غذا', callback_data: `own:pop_cfg:base:${safePage}` },
    ],
    [
      { text: '📈 افزایش غذا هر مرحله', callback_data: `own:pop_cfg:inc:${safePage}` },
      {
        text: cfg.enabled ? '🔄 گروه رهبران: فعال ✅' : '🔄 گروه رهبران: خاموش ⏸',
        callback_data: `own:pop_cfg_toggle:${safePage}`,
      },
    ],
  ];

  for (let i = 0; i < slice.length; i += 2) {
    const pair = [slice[i], slice[i + 1]].filter((c): c is Country => Boolean(c));
    kb.push(
      pair.map((c) => ({
        text: `${c.flag} ${c.name}`,
        callback_data: `own:pop_c:${c.id}:${safePage}`,
      })),
    );
  }

  if (totalPages > 1) {
    const nav: InlineButton[] = [];
    if (safePage > 0) nav.push({ text: '⬅️ قبلی', callback_data: `own:pop_boost:${safePage - 1}` });
    if (safePage < totalPages - 1) nav.push({ text: 'بعدی ➡️', callback_data: `own:pop_boost:${safePage + 1}` });
    if (nav.length > 0) kb.push(nav);
  }
  kb.push([{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }]);
  return kb;
}

function buildPopBoostCityListText(db: WopDatabase, country: Country): string {
  const cfg = getPopulationBoostConfig(db);
  const foodBal = Math.max(0, Math.floor(country.resources?.food ?? 0));
  const cityLines = country.cities.map((c, idx) => {
    const spec = getCityPopulationBoostSpec(db, country, idx)!;
    if (spec.destroyed) {
      return `• 💀 <b>${escapeHtml(c.name)}</b> — نابودشده (جمعیت ۰ | غیرقابل افزایش)`;
    }
    return `• 🏙 <b>${escapeHtml(c.name)}</b> — جمعیت: <b>${formatNumber(c.population)}</b> | هزینه مرحله بعد: <b>${formatNumber(spec.requiredFood)}</b> 🌾`;
  });

  return [
    `👥 <b>بالا بردن جمعیت شهرهای ${country.flag} ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🌾 <b>موجودی غذای (محصول) فعلی:</b> <b>${formatNumber(foodBal)}</b>`,
    `➕ <b>مقدار افزایش هر مرحله:</b> <b>+${formatNumber(cfg.populationStep)}</b> نفر`,
    '',
    `<blockquote>❓ <b>کدام شهر را می‌خواهید جمعیتش را بالا ببرید؟</b>\n\n${cityLines.join('\n')}</blockquote>`,
    '<i>💡 هر بار که جمعیت شهری را بالا می‌برید، غذای مورد نیاز مرحله بعدی افزایش می‌یابد تا بالانس بازی حفظ شود.</i>',
  ].join('\n');
}

function buildPopBoostCityListKeyboard(
  country: Country,
  mode: 'own' | 'grp',
  actorId: number,
  ownBackPage = 0,
): InlineKeyboard {
  const kb: InlineKeyboard = [];
  for (let idx = 0; idx < country.cities.length; idx += 1) {
    const city = country.cities[idx]!;
    const dead = isCityDestroyed(city);
    kb.push([
      {
        text: dead
          ? `💀 ${city.name} (نابودشده)`
          : `🏙 ${city.name} (جمعیت: ${formatNumber(city.population)})`,
        callback_data:
          mode === 'own'
            ? `own:pop_city:${country.id}:${idx}:${ownBackPage}`
            : `grp:${actorId}:pop_city:${idx}`,
      },
    ]);
  }
  kb.push([
    {
      text: mode === 'own' ? '🔙 بازگشت به لیست کشورها' : '🔙 بازگشت به منوی ارتقا',
      callback_data: mode === 'own' ? `own:pop_boost:${ownBackPage}` : `grp:${actorId}:upgrade`,
    },
  ]);
  return kb;
}

function buildPopBoostCityConfirmText(
  db: WopDatabase,
  country: Country,
  cityIndex: number,
  justApplied?: { addedPopulation: number; foodSpent: number },
): string {
  const spec = getCityPopulationBoostSpec(db, country, cityIndex);
  if (!spec) return '⛔ شهر یافت نشد.';
  const statusLine = spec.hasEnoughFood
    ? `✅ موجودی غذا کافی است (باقی‌مانده پس از ارتقا: <b>${formatNumber(spec.foodAvailable - spec.requiredFood)}</b> 🌾)`
    : `❌ کمبود غذا: <b>${formatNumber(spec.requiredFood - spec.foodAvailable)}</b> 🌾`;

  return [
    `👥 <b>افزایش جمعیت شهر ${escapeHtml(spec.city.name)} — ${country.flag} ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    ...(justApplied
      ? [
          `🎉 <b>+${formatNumber(justApplied.addedPopulation)} نفر با موفقیت به جمعیت اضافه شد!</b> (🌾 <b>${formatNumber(justApplied.foodSpent)}</b> غذا مصرف شد)`,
          '',
        ]
      : []),
    `<blockquote>🏙 <b>شهر انتخابی:</b> <b>${escapeHtml(spec.city.name)}</b>\n👥 <b>جمعیت فعلی شهر:</b> <b>${formatNumber(spec.city.population)}</b> نفر\n➕ <b>افزایش با زدن دکمه:</b> <b>+${formatNumber(spec.cfg.populationStep)}</b> نفر\n📊 <b>جمعیت پس از افزایش:</b> <b>${formatNumber(spec.city.population + spec.cfg.populationStep)}</b> نفر</blockquote>`,
    '',
    `<blockquote>🌾 <b>محصول (غذای) مورد نیاز این مرحله (#${spec.boostCount + 1}):</b> <b>${formatNumber(spec.requiredFood)}</b> 🌾\n🏦 <b>موجودی فعلی غذای کشور:</b> <b>${formatNumber(spec.foodAvailable)}</b> 🌾\n📈 <b>هزینه مرحله بعدی پس از این افزایش:</b> <b>${formatNumber(spec.nextRequiredFood)}</b> 🌾\n\n${statusLine}</blockquote>`,
  ].join('\n');
}

function buildPopBoostCityConfirmKeyboard(
  db: WopDatabase,
  country: Country,
  cityIndex: number,
  mode: 'own' | 'grp',
  actorId: number,
  ownBackPage = 0,
): InlineKeyboard {
  const spec = getCityPopulationBoostSpec(db, country, cityIndex);
  if (!spec) return [];
  const kb: InlineKeyboard = [
    [
      {
        text: `✅ افزایش +${formatNumber(spec.cfg.populationStep)} جمعیت (-${formatNumber(spec.requiredFood)} غذا)`,
        callback_data:
          mode === 'own'
            ? `own:pop_go:${country.id}:${cityIndex}:${spec.boostCount}:${ownBackPage}`
            : `grp:${actorId}:pop_go:${cityIndex}:${spec.boostCount}`,
      },
    ],
    [
      {
        text: '🔙 انتخاب شهر دیگر',
        callback_data:
          mode === 'own'
            ? `own:pop_c:${country.id}:${ownBackPage}`
            : `grp:${actorId}:pop_boost`,
      },
    ],
  ];
  return kb;
}

function isGroundCampaignEnabled(db: WopDatabase): boolean {
  return db.settings.groundCampaignsEnabled !== false;
}

function isMissileAttackEnabled(db: WopDatabase): boolean {
  return db.settings.missileAttacksEnabled !== false;
}

function buildAttackControlText(db: WopDatabase): string {
  const groundOn = isGroundCampaignEnabled(db);
  const missileOn = isMissileAttackEnabled(db);
  return [
    '⚔️🚀 <b>مدیریت وضعیت لشکرکشی و حمله موشکی</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `<blockquote>⚔️ <b>لشکرکشی و جنگ زمینی:</b> ${groundOn ? '🟢 <b>باز (فعال)</b>' : '🔒 <b>بسته (متوقف)</b>'}\n🚀 <b>حمله موشکی و کاروان تجاری:</b> ${missileOn ? '🟢 <b>باز (فعال)</b>' : '🔒 <b>بسته (متوقف)</b>'}</blockquote>`,
    '',
    '<i>هر بخش بسته باشد، هیچ کشوری امکان حمله در آن بخش را نخواهد داشت.</i>',
  ].join('\n');
}

function buildAttackControlKeyboard(db: WopDatabase, mode: 'own' | 'adm'): InlineKeyboard {
  const groundOn = isGroundCampaignEnabled(db);
  const missileOn = isMissileAttackEnabled(db);
  const bothOn = groundOn && missileOn;
  return [
    [
      {
        text: groundOn ? '⚔️ لشکرکشی: باز 🟢 (برای بستن بزنید)' : '⚔️ لشکرکشی: بسته 🔒 (برای باز کردن بزنید)',
        callback_data: `${mode}:toggle_ground`,
      },
    ],
    [
      {
        text: missileOn ? '🚀 حمله موشکی: باز 🟢 (برای بستن بزنید)' : '🚀 حمله موشکی: بسته 🔒 (برای باز کردن بزنید)',
        callback_data: `${mode}:toggle_missile`,
      },
    ],
    [
      {
        text: bothOn ? '🔒 بستن همزمان هر دو حمله' : '🟢 باز کردن همزمان هر دو حمله',
        callback_data: `${mode}:war_all_toggle`,
      },
    ],
    [{ text: mode === 'own' ? '🔙 بازگشت به پنل مالک' : '🔙 بازگشت به پنل ادمین', callback_data: `${mode}:home` }],
  ];
}

function buildOwnerMainKeyboard(db: WopDatabase): InlineKeyboard {
  const powerLabel = db.settings.botEnabled ? '🔌 خاموش کردن ربات' : '🟢 روشن کردن ربات';
  return [
    [
      { text: '🌍 لیست کشورها', callback_data: 'own:countries:0' },
      { text: '➕ افزودن کشور', callback_data: 'own:country_add' },
    ],
    [
      { text: '👑 لیست لیدرها', callback_data: 'own:leaders_report' },
      { text: '⚔️ تنظیم قدرت نظامی', callback_data: 'own:mil_power' },
    ],
    [
      { text: '🛡 ادمین‌ها', callback_data: 'own:admins' },
      { text: '📊 آمار ربات', callback_data: 'own:stats' },
    ],
    [
      { text: '📣 پیام همگانی', callback_data: 'own:broadcast' },
      { text: '🎁 پاداش همگانی', callback_data: 'own:rewards' },
    ],
    [
      { text: '💾 بک‌آپ دیتابیس', callback_data: 'own:backup' },
      { text: '📥 وارد کردن دیتابیس', callback_data: 'own:import' },
    ],
    [
      { text: '🏗 ظرفیت پایگاه', callback_data: 'own:fbase_cfg' },
      { text: '♻️ ریست اطلاعات', callback_data: 'own:reset_confirm' },
    ],
    [
      { text: '💎 خریدهای شاپ', callback_data: 'own:shop_logs' },
      { text: '🚫 بن کردن کاربر', callback_data: 'own:bans' },
    ],
    [
      { text: '📢 کانال اصلی', callback_data: 'own:main_channel' },
      { text: '📡 چنل نیوز', callback_data: 'own:events_cfg' },
    ],
    [
      { text: '⚙️ هزینه ارتقاها', callback_data: 'own:upg_cfg' },
      { text: '🎯 قدرت موشک‌ها', callback_data: 'own:msl_powers' },
    ],
    [
      { text: '🛒 تنظیمات شاپ', callback_data: 'own:shop_cfg' },
      { text: '📈 بازار آزاد', callback_data: 'own:mkt_cfg' },
    ],
    [
      { text: '🤝 تنظیمات تجارت', callback_data: 'own:trade_cfg' },
      { text: '🆕 چنل آپدیت‌ها', callback_data: 'own:updates_cfg' },
    ],
    [
      { text: '📊 تنظیمات رول', callback_data: 'own:dev_cfg' },
      { text: '⚖️ تنظیم گروه شکایت', callback_data: 'own:complaint_group' },
    ],
    [
      { text: '🖥 مهندسی سایبری', callback_data: 'own:cyber_cfg' },
      { text: '🖼 تصویر لشکرکشی', callback_data: 'own:land_exp_img' },
    ],
    [
      { text: '🏛 گروه اصلی و گزارش', callback_data: 'own:main_group' },
      { text: '🔄 ریست تایمر آپ هفتگی', callback_data: 'own:weekly_timer' },
    ],
    [
      {
        text: db.settings.customEmojiMenuLocked
          ? '✨ ایموجی‌های پرمیوم (🔒 قفل برای ادمین)'
          : '✨ ایموجی‌های پرمیوم',
        callback_data: 'own:emoji:u:0',
      },
      {
        text: '👥 بالا بردن جمعیت',
        callback_data: 'own:pop_boost:0',
      },
    ],
    [
      {
        text:
          isGroundCampaignEnabled(db) && isMissileAttackEnabled(db)
            ? '⚔️🚀 وضعیت جنگ و موشک (باز 🟢)'
            : '⚔️🚀 وضعیت جنگ و موشک (محدود 🔒)',
        callback_data: 'own:war_ctrl',
      },
      { text: '🏆 گزارش برترین‌ها (تاپ‌ها)', callback_data: 'own:top_cfg' },
    ],
    [{ text: powerLabel, callback_data: 'own:toggle_bot' }],
  ];
}

function buildOwnerPanelText(db: WopDatabase): string {
  const statusText = db.settings.botEnabled ? '🟢 <b>روشن (فعال)</b>' : '🔴 <b>خاموش (توقف موقت)</b>';
  const mainChannelDisplay = formatReadableChannelLink(getMandatoryChannelId(db));
  const newsRaw = db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim() || null;
  const newsChannel = newsRaw ? formatReadableChannelLink(newsRaw) : '<b>تنظیم نشده</b>';
  const payDbgChannel = db.settings.paymentDebugChannelId
    ? formatReadableChannelLink(db.settings.paymentDebugChannelId)
    : '<b>تنظیم نشده</b>';
  const tradeCh = resolveTradeChannelTarget(db);
  const tradeChannelDisplay = db.settings.tradeChannelId
    ? formatReadableChannelLink(db.settings.tradeChannelId)
    : tradeCh
      ? `${formatReadableChannelLink(tradeCh)} <i>(پیش‌فرض)</i>`
      : '<b>تنظیم نشده</b>';
  const hasMainGroup =
    db.settings.mainGroupId !== null &&
    db.settings.mainGroupId !== undefined &&
    String(db.settings.mainGroupId).trim() !== '';
  const mainGroupDisplay = hasMainGroup
    ? `${formatMainGroupDisplayHtml(db)} (${db.settings.mainGroupReportEnabled !== false ? `گزارش روزانه ${escapeHtml(db.settings.mainGroupReportTime || '00:00')} ✅` : 'گزارش خاموش ⏸'})`
    : '<b>تنظیم نشده</b>';
  const complaintGroupDisplay = formatComplaintGroupDisplayHtml(db);

  return [
    '👑 <b>پنل مدیریت مالک ربات (WOP Bot)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🤖 <b>وضعیت ربات:</b> ${statusText}`,
    `🌍 <b>تعداد کشورها:</b> <b>${formatNumber(db.countries.length)}</b>  |  👥 <b>کاربران:</b> <b>${formatNumber(Object.keys(db.users).length)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '📡 <b>کانال‌ها و گروه‌های متصل:</b>',
    `📢 <b>کانال اصلی:</b> ${mainChannelDisplay}`,
    `🏛 <b>گروه اصلی:</b> ${mainGroupDisplay}`,
    `⚖️ <b>گروه شکایات:</b> ${complaintGroupDisplay}`,
    `📡 <b>چنل نیوز:</b> ${newsChannel}`,
    `🆕 <b>چنل آپدیت‌ها:</b> ${db.settings.updatesChannelId ? formatReadableChannelLink(db.settings.updatesChannelId) : '<b>تنظیم نشده</b>'}`,
    `🚢 <b>چنل تجارت:</b> ${tradeChannelDisplay}`,
    `🧾 <b>چنل Payment Debug:</b> ${payDbgChannel}`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>گزینه مورد نظر را انتخاب کنید:</b>',
  ].join('\n');
}

function buildAdminPanelKeyboard(adminUserId: number, db?: WopDatabase): InlineKeyboard {
  const curDb = db ?? loadDatabase();
  const locked = Boolean(curDb.settings.customEmojiMenuLocked);
  const warBadge =
    isGroundCampaignEnabled(curDb) && isMissileAttackEnabled(curDb) ? 'باز 🟢' : 'محدود 🔒';
  return [
    [{ text: '🚫 بن / آنبن کاربر', callback_data: 'adm:bans' }],
    [{ text: `⚔️🚀 وضعیت جنگ و موشک (${warBadge})`, callback_data: 'adm:war_ctrl' }],
    [
      {
        text: locked ? '✨ ایموجی‌های پرمیوم (🔒 قفل‌شده)' : '✨ ایموجی‌های پرمیوم',
        callback_data: 'adm:emoji:u:0',
      },
    ],
    [{ text: '✖️ بستن پنل', callback_data: `adm:close:${adminUserId}` }],
  ];
}

function buildWopGroupPanelKeyboard(
  country: Country,
  rank: 'leader' | 'admin' | 'normaluser',
  panelOwnerId: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const rows: InlineKeyboard = [];

  // ارتقا | توسعه, درخواست‌ها, بازسازی شهر ONLY for leader
  if (rank === 'leader') {
    const db = loadDatabase();
    const pendingReqCount = getCountryPendingRequestsCount(db, country.id);
    rows.push([
      { text: '📈 ارتقا | توسعه', callback_data: `${p}:upgrade` },
      { text: '💰 دارایی', callback_data: `${p}:assets` },
    ]);
      rows.push([
        {
          text: pendingReqCount > 0 ? `📨 درخواست‌ها (${pendingReqCount})` : '📨 درخواست‌ها',
          callback_data: `${p}:requests`,
        },
      ]);
  } else {
    rows.push([{ text: '💰 دارایی', callback_data: `${p}:assets` }]);
  }

  rows.push([
    { text: '🏛 بازار آزاد', callback_data: `${p}:market` },
    { text: '📰 بیانیه', callback_data: `${p}:statement` },
  ]);
  rows.push([
    { text: '🛡 تنظیم پایگاه', callback_data: `${p}:base` },
    { text: '📊 نرخ منابع', callback_data: `${p}:rates` },
  ]);
  rows.push([
    { text: '🚀 حمله موشکی', callback_data: `${p}:missile` },
    { text: '⚔️ لشکرکشی', callback_data: `${p}:march` },
  ]);
  rows.push([
    { text: '🎭 رول', callback_data: `${p}:role` },
    { text: '🤝 تجارت', callback_data: `${p}:trade` },
  ]);
  if (rank === 'leader') {
    rows.push([
      { text: '💎 شاپ', callback_data: `${p}:shop` },
      { text: '⚖️ ثبت شکایت', callback_data: `${p}:complaint` },
    ]);
  } else {
    rows.push([{ text: '💎 شاپ', callback_data: `${p}:shop` }]);
  }

  // استعمار ONLY if country is superpower; colonized countries get read-only view option
  if (country.isSuperpower) {
    rows.push([{ text: '🌍 استعمار', callback_data: `${p}:colony` }]);
  } else {
    const db = loadDatabase();
    if ((db.colonizations ?? []).some((ag) => ag.targetCountryId === country.id)) {
      rows.push([{ text: '🌍 وضعیت استعمارهای کشور', callback_data: `${p}:col_view` }]);
    }
  }

  // آپ هفتگی & تنظیم دارایی & تنظیم هزینه ارتقا و بازار ONLY for admin (includes owner in group)
  if (rank === 'admin') {
    rows.push([
      { text: '📅 آپ هفتگی', callback_data: `${p}:weekly` },
      { text: '⚙️ تنظیم دارایی', callback_data: `${p}:adjust` },
    ]);
    rows.push([
      { text: '⚙️ تنظیم هزینه‌های ارتقا', callback_data: `upgedit:list:${panelOwnerId}:grp` },
      { text: '📈 تنظیم بازار و نرخ‌ها', callback_data: `mktedit:list:${panelOwnerId}:grp` },
    ]);
    rows.push([{ text: '🤝 تنظیمات تجارت و کاروان‌ها', callback_data: `trdcfg:open:${panelOwnerId}:grp` }]);
    rows.push([{ text: '📊 تنظیمات رول و تکنولوژی', callback_data: `devcfg:open:${panelOwnerId}:grp` }]);
  }

  rows.push([{ text: '✖️ بستن پنل', callback_data: `${p}:close` }]);
  return rows;
}

function buildWopGroupPanelText(
  country: Country,
  user: IncomingTelegramUser,
  rank: 'leader' | 'admin' | 'normaluser',
): string {
  const rankBadge = rank === 'leader' ? '👑 رهبر' : rank === 'admin' ? '🛡 ادمین' : '👤 عضو';
  return [
    '<b>خوش آمدید قربان 👑</b>',
    '',
    `🏛 <b>کشور:</b> ${escapeHtml(country.flag)} <b>${escapeHtml(country.name)}</b>`,
    `${rankBadge} · ${escapeHtml(getFullName(user))}`,
  ].join('\n');
}

function buildCountryAssetsText(country: Country, db?: WopDatabase): string {
  const m = country.military;
  const r = country.resources;
  const b = country.buildings;
  const classification = getCountryPowerClassification(country);
  const ownedForeignBases = db
    ? getCountryOwnedForeignBases(db, country.id)
    : [];
  const lockedRewards = db
    ? (db.lockedTreasuryRewards ?? []).filter((rew) => rew.attackerCountryId === country.id && rew.status === 'locked')
    : [];
  const basesList =
    ownedForeignBases.length > 0
      ? ownedForeignBases
          .map((base, idx) => {
            const inConflict = db ? areCountriesInActiveConflict(db, country.id, base.hostCountryId) : false;
            const statusText =
              base.status !== 'active'
                ? 'غیرفعال'
                : inConflict
                  ? 'فعال (مسدود به‌دلیل درگیری با میزبان ⚠️)'
                  : 'فعال ✅';
            const invEntries = ALL_PERMITTED_BASE_TRANSFER_KEYS
              .map((k) => ({ label: PERMITTED_BASE_TRANSFER_META[k].label, qty: Math.max(0, Math.floor(base.inventory?.[k] ?? 0)) }))
              .filter((e) => e.qty > 0);
            const invLine =
              invEntries.length > 0
                ? `\n   موجودی مستقر: ${invEntries.map((e) => `${e.label} (${formatNumber(e.qty)})`).join('، ')}`
                : '\n   موجودی مستقر: خالی (۰)';
            return (
              `${idx + 1}. <b>${escapeHtml(base.baseName)}</b>\n` +
              `   کشور میزبان: <b>${escapeHtml(base.hostCountryName)}</b>\n` +
              `   شهر: <b>${escapeHtml(base.hostCityName)}</b>\n` +
              `   وضعیت: <b>${statusText}</b>` +
              invLine
            );
          })
          .join('\n\n')
      : country.bases.length > 0
        ? country.bases
            .map((base) => `• <b>${escapeHtml(base.targetCountryName)}:</b> <code>${formatNumber(base.count)}</code>`)
            .join('\n')
        : '• <i>بدون پایگاه نظامی خارجی ثبت‌شده</i>';

  const citiesBlock =
    country.cities.length > 0
      ? country.cities
          .map((c, idx) => {
            const prefix = idx === 0 ? '👑 پایتخت' : c.capturedFromCountryId ? '🏴 شهر فتح‌شده' : `🏙 شهر ${idx + 1}`;
            return `${prefix} (<b>${escapeHtml(c.name)}</b>): <code>${formatNumber(c.population)}</code> [${getCityStatusBadge(c)}]`;
          })
          .join('\n\n')
      : '<i>هیچ شهر فعالی در کنترل این کشور نیست</i>';

  const powerStatusLine = country.isSuperpower
    ? `⭐ <b>ابرقدرت هستید</b> (سقف اعزام پایگاه: <code>${formatNumber(classification.maxBaseDeployTroops)}</code>)`
    : `🛡 <b>جایگاه:</b> <b>${escapeHtml(classification.label)}</b> (سقف اعزام پایگاه: <code>${formatNumber(classification.maxBaseDeployTroops)}</code>)`;

  return [
    `📄 <b>دارایی و وضعیت کشور ${escapeHtml(formatCountryDisplayName(country))}</b>`,
    '',
    '<blockquote>' +
      `${powerStatusLine}\n` +
      `💠 <b>وضعیت کشور:</b> ${escapeHtml(country.status)}` +
      '</blockquote>',
    '',
    `<b>🏙 شهرها (${formatNumber(country.cities.length)}):</b>`,
    `<blockquote>${citiesBlock}</blockquote>`,
    '',
    '<b>📊 شاخص‌های کلان کشور:</b>',
    '<blockquote>' +
      `🔬 <b>تکنولوژی:</b> <code>${formatNumber(clampStatValue(country.stats.technology))} / 100</code>\n` +
      `❤️ <b>رفاه و رضایت مردم:</b> <code>${formatNumber(clampStatValue(country.stats.welfare))} / 100</code>\n` +
      `📉 <b>نرخ بیکاری:</b> <code>${formatNumber(clampStatValue(country.stats.unemployment))}%</code>\n` +
      `🏥 <b>بهداشت:</b> <code>${formatNumber(clampStatValue(country.stats.health))}%</code>\n` +
      `🛡 <b>امنیت:</b> <code>${formatNumber(clampStatValue(country.stats.security))} / 100</code>` +
      '</blockquote>',
    '',
    '<b>💰 اقتصاد و منابع:</b>',
    '<blockquote>' +
      `💎 <b>الماس:</b> <code>${formatNumber(country.economy.diamonds)}</code>\n` +
      `💰 <b>خزانه ملی:</b> <code>${formatNumber(country.economy.treasury)}</code>\n` +
      `✈️ <b>سود گردشگری:</b> <code>${formatNumber(country.economy.tourismProfit)}</code>\n` +
      `👷 <b>نیروی کار:</b> <code>${formatNumber(country.economy.workforce)}</code>` +
      '</blockquote>',
    ...(lockedRewards.length > 0
      ? [
          '',
          '<b>🔒 پاداش قفل‌شده تصاحب شهر:</b>',
          '<blockquote>' +
            lockedRewards
              .map((rew) => {
                const needSec = Math.max(0, rew.baselineSecurity + rew.requiredSecurityGain - country.stats.security);
                const needWel = Math.max(0, rew.baselineWelfare + rew.requiredWelfareGain - country.stats.welfare);
                return (
                  `🏙 <b>${escapeHtml(rew.cityName)}</b>: <code>${formatNumber(rew.amount)}</code> 💰\n` +
                  `   نیاز تا آزادسازی: 🛡 امنیت <b>+${needSec}</b> | ❤️ رفاه <b>+${needWel}</b>`
                );
              })
              .join('\n') +
            '</blockquote>',
        ]
      : []),
    '',
    '<b>⛽ منابع استراتژیک:</b>',
    '<blockquote>' +
      `🚗 <b>بنزین:</b> <code>${formatNumber(r.gasoline)}</code>\n` +
      `⛽ <b>گازوییل:</b> <code>${formatNumber(r.diesel)}</code>\n` +
      `🏗️ <b>فولاد:</b> <code>${formatNumber(r.steel)}</code>\n` +
      `⛓️ <b>آهن:</b> <code>${formatNumber(r.iron)}</code>\n` +
      `☢️ <b>اورانیوم:</b> <code>${formatNumber(r.uranium)}</code>\n` +
      `🌾 <b>مواد غذایی:</b> <code>${formatNumber(r.food)}</code>` +
      '</blockquote>',
    '',
    '<b>🏗️ ساختمان‌ها و زیرساخت‌ها:</b>',
    '<blockquote>' +
      `⛽ <b>پالایشگاه گازوییل:</b> <code>${b.dieselRefinery.level}</code>  [${formatNumber(b.dieselRefinery.upgradeCost)}]\n` +
      `🏗️ <b>کارخانه فولاد:</b> <code>${b.steelFactory.level}</code>  [${formatNumber(b.steelFactory.upgradeCost)}]\n` +
      `⛓️ <b>کارخانه آهن:</b> <code>${b.ironFactory.level}</code>  [${formatNumber(b.ironFactory.upgradeCost)}]\n` +
      `☢️ <b>معدن اورانیوم:</b> <code>${b.uraniumMine.level}</code>  [${formatNumber(b.uraniumMine.upgradeCost)}]\n` +
      `🌾 <b>کارخانه مواد غذایی:</b> <code>${b.foodFactory.level}</code>  [${formatNumber(b.foodFactory.upgradeCost)}]\n` +
      `👷 <b>استخدام نیروی کار:</b> <code>${b.workerRecruitment.level}</code>  [${formatNumber(b.workerRecruitment.upgradeCost)}]\n` +
      `🚗 <b>کارخانه بنزین:</b> <code>${b.gasolineFactory.level}</code>  [${formatNumber(b.gasolineFactory.upgradeCost)}]\n` +
      `🏦 <b>بانک:</b> <code>${b.bank.level}</code>  [${formatNumber(b.bank.upgradeCost)}]` +
      '</blockquote>',
    '',
    '<b>🪖 نیروی انسانی و هوایی:</b>',
    '<blockquote>' +
      `🪖 <b>پیاده نظام:</b> <code>${formatNumber(m.infantry)}</code>\n` +
      `💻 <b>مهندس سایبری:</b> <code>${formatNumber(m.cyberEngineers)}</code>\n` +
      `✈️ <b>جنگنده:</b> <code>${formatNumber(m.fighters)}</code>\n` +
      `💣 <b>بمب‌افکن:</b> <code>${formatNumber(m.bombers)}</code>\n` +
      `🛸 <b>بمب‌افکن B-2:</b> <code>${formatNumber(m.b2Bombers)}</code>\n` +
      `🚁 <b>بالگرد تهاجمی:</b> <code>${formatNumber(m.attackHelis)}</code>\n` +
      `🐝 <b>پهپاد انتحاری:</b> <code>${formatNumber(m.suicideDrones)}</code>` +
      '</blockquote>',
    '',
    '<b>🛡 پدافند، زرهی و دریایی:</b>',
    '<blockquote>' +
      `🛡 <b>پدافند گنبد آهنین:</b> <code>${formatNumber(m.ironDome)}</code>\n` +
      `🔰 <b>پدافند آستر:</b> <code>${formatNumber(m.aster)}</code>\n` +
      `⚡ <b>پدافند الکترومغناطیسی:</b> <code>${formatNumber(m.empDefense)}</code>\n` +
      `🚜 <b>تانک:</b> <code>${formatNumber(m.tanks)}</code>\n` +
      `💥 <b>توپخانه:</b> <code>${formatNumber(m.artillery)}</code>\n` +
      `🎯 <b>ضدهوایی:</b> <code>${formatNumber(m.antiAir)}</code>\n` +
      `⚓️ <b>ناو جنگی:</b> <code>${formatNumber(m.warships)}</code>\n` +
      `🛳 <b>ناو هواپیمابر:</b> <code>${formatNumber(m.aircraftCarriers)}</code>\n` +
      `🚤 <b>قایق نظامی:</b> <code>${formatNumber(m.patrolBoats)}</code>` +
      '</blockquote>',
    '',
    '<b>🚀 قدرت موشکی:</b>',
    '<blockquote>' +
      `🚀 <b>موشک کروز:</b> <code>${formatNumber(m.cruiseMissiles)}</code>\n` +
      `🧨 <b>راکت:</b> <code>${formatNumber(m.rockets)}</code>\n` +
      `☣️ <b>موشک شیمیایی:</b> <code>${formatNumber(m.chemicalMissiles)}</code>\n` +
      `💣 <b>موشک خوشه‌ای:</b> <code>${formatNumber(m.clusterMissiles)}</code>\n` +
      `🚀 <b>موشک بالستیک:</b> <code>${formatNumber(m.ballisticMissiles)}</code>\n` +
      `🛰 <b>موشک قاره‌پیما:</b> <code>${formatNumber(m.icbmMissiles)}</code>\n` +
      `☢️ <b>موشک هسته‌ای:</b> <code>${formatNumber(m.nuclearMissiles)}</code>\n` +
      `⚡ <b>موشک الکترومغناطیسی:</b> <code>${formatNumber(m.empMissiles)}</code>\n` +
      `🔥 <b>موشک هایپرسونیک:</b> <code>${formatNumber(m.hypersonicMissiles)}</code>` +
      '</blockquote>',
    '',
    '<b>🏗 پایگاه‌های نظامی خارجی:</b>',
    `<blockquote>${basesList}</blockquote>`,
    ...(getSeaRadioactiveRemainingMs(country) > 0
      ? [
          '',
          `☢️ <b>هشدار آب‌های دریایی:</b> آب‌های دریای شما تا <b>${formatRemainingDuration(getSeaRadioactiveRemainingMs(country))}</b> رادیواکتیوی است (تجارت دریایی مسدود و خطر حمله دریایی بالاست).`,
        ]
      : []),
  ].join('\n');
}

function buildCountryManageText(country: Country): string {
  const totalPop = country.cities.reduce((sum, city) => sum + city.population, 0);
  const classification = getCountryPowerClassification(country);
  const cityLines =
    country.cities.length > 0
      ? country.cities.map(
          (c, idx) =>
            `${idx + 1}. <b>${escapeHtml(c.name)}${idx === 0 ? ' (پایتخت)' : ''}:</b> <b>${formatNumber(c.population)}</b> [${getCityStatusBadge(c)}]`,
        )
      : ['• <i>هیچ شهری باقی نمانده است</i>'];
  return [
    `🌍 <b>مدیریت کشور: ${escapeHtml(formatCountryDisplayName(country))}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🆔 <b>آیدی گروه:</b> <b>${country.groupId !== null ? `<code>${country.groupId}</code>` : 'تنظیم نشده'}</b>`,
    `👑 <b>رهبر:</b> <b>${country.leaderId ? `${escapeHtml(country.leaderName || 'تنظیم‌شده')} (<code>${country.leaderId}</code>)` : 'بدون رهبر'}</b>`,
    `⭐ <b>جایگاه قدرت:</b> <b>${escapeHtml(classification.label)}</b> (سقف پایگاه: <code>${formatNumber(classification.maxBaseDeployTroops)}</code> | استعمار: ${country.isSuperpower ? 'فعال ✅' : 'غیرفعال ❌'})`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🏙 <b>شهرها (${formatNumber(country.cities.length)} | جمعیت کل: ${formatNumber(totalPop)}):</b>`,
    ...cityLines,
    '━━━━━━━━━━━━━━━━━━━━',
    `💰 <b>خزانه:</b> <code>${formatNumber(country.economy.treasury)}</code>  |  💎 <b>الماس:</b> <code>${formatNumber(country.economy.diamonds)}</code>`,
    `🚀 <b>کروز:</b> <b>${formatNumber(country.military.cruiseMissiles)}</b>  |  <b>بالستیک:</b> <b>${formatNumber(country.military.ballisticMissiles)}</b>  |  🛰 <b>قاره‌پیما:</b> <b>${formatNumber(country.military.icbmMissiles)}</b>  |  ☢️ <b>هسته‌ای:</b> <b>${formatNumber(country.military.nuclearMissiles)}</b>`,
    `📊 <b>شاخص‌ها (تک / رفاه / بیکاری / بهداشت / امنیت):</b> <code>${country.stats.technology} / ${country.stats.welfare} / ${country.stats.unemployment}% / ${country.stats.health}% / ${country.stats.security}</code>`,
  ].join('\n');
}

function buildCountryManageKeyboard(country: Country): InlineKeyboard {
  const id = country.id;
  return [
    [
      { text: '🆔 آیدی گروه', callback_data: `own:cedit:${id}:groupId` },
      { text: '👑 آیدی رهبر', callback_data: `own:cedit:${id}:leaderId` },
    ],
    [
      {
        text: country.isSuperpower ? '🌟 لغو ابرقدرت' : '⭐ ابرقدرت شود',
        callback_data: `own:ctoggle_super:${id}`,
      },
      {
        text: (() => {
          const tier = getCountryPowerClassification(country).tier;
          if (tier === 'level1') return '🥇 سطح ۱ (تغییر به سطح ۳)';
          if (tier === 'level2') return '🥈 سطح ۲ (تغییر به سطح ۱)';
          return '🥉 سطح ۳ (تغییر به سطح ۲)';
        })(),
        callback_data: `own:ctoggle_lvl2:${id}`,
      },
    ],
    [
      { text: '🏙 شهرها و جمعیت', callback_data: `own:ccities:${id}` },
      { text: '💰 بودجه و اقتصاد', callback_data: `own:cecon:${id}` },
    ],
    [
      { text: '🚀 موشک و ارتش', callback_data: `own:cmil:${id}` },
      { text: '⛽️ منابع', callback_data: `own:cres:${id}` },
    ],
    [
      { text: '📊 شاخص‌های رول (۰ تا ۱۰۰)', callback_data: `own:cstats:${id}` },
      { text: '🔄 ریست این کشور', callback_data: `own:country_reset_ask:${id}:0` },
    ],
    [
      { text: '🚫 دیموت لیدر', callback_data: `own:cunlock_leader:${id}` },
      { text: '🔙 لیست کشورها', callback_data: 'own:countries:0' },
    ],
  ];
}

function buildStatsText(db: WopDatabase): string {
  const totalUsers = Object.keys(db.users).length;
  const connectedGroups = db.countries.filter((c) => c.groupId !== null).length;
  const assignedLeaders = db.countries.filter((c) => c.leaderId !== null).length;
  const superpowers = db.countries.filter((c) => c.isSuperpower).length;
  const totalPop = db.countries.reduce(
    (sum, c) => sum + c.cities.reduce((cSum, city) => cSum + city.population, 0),
    0,
  );
  const bannedCount = Object.keys(db.bannedUsers).length;
  const orderIds = new Set(db.shopOrders.map((o) => o.id));
  const legacyCount = db.shopPurchases.filter((p) => !orderIds.has(p.id)).length;
  const totalShopCount = db.shopOrders.length + legacyCount;
  const approvedShopCount =
    db.shopOrders.filter((o) => o.status === 'approved').length + legacyCount;
  const pendingShopCount = db.shopOrders.filter(
    (o) => o.status === 'pending_review' || o.status === 'awaiting_receipt' || o.status === 'awaiting_confirm',
  ).length;

  return [
    '📊 <b>آمار کلی ربات WOP</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `👥 <b>تعداد کل کاربران:</b> <b>${formatNumber(totalUsers)}</b>`,
    `🌍 <b>کشورها:</b> <b>${formatNumber(db.countries.length)}</b> (ابرقدرت: <b>${superpowers}</b>)`,
    `💬 <b>گروه‌های متصل:</b> <b>${formatNumber(connectedGroups)}</b>`,
    `👑 <b>رهبران ثبت‌شده:</b> <b>${formatNumber(assignedLeaders)}</b>`,
    `🛡 <b>ادمین‌ها:</b> <b>${formatNumber(db.admins.length)}</b>  |  🚫 <b>بن‌شده:</b> <b>${formatNumber(bannedCount)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `💎 <b>سفارش‌های شاپ:</b> <b>${formatNumber(totalShopCount)}</b> (تایید: ${formatNumber(approvedShopCount)} | انتظار: ${formatNumber(pendingShopCount)})`,
    `📰 <b>بیانیه‌های منتشرشده:</b> <b>${formatNumber(db.statements.length)}</b>`,
    `📣 <b>پیام‌های همگانی:</b> <b>${formatNumber(db.broadcasts.length)}</b>`,
    `🌐 <b>جمعیت کل جهان:</b> <b>${formatNumber(totalPop)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🤖 <b>وضعیت ربات:</b> <b>${db.settings.botEnabled ? '🟢 روشن' : '🔴 خاموش'}</b>  |  💾 <b>بک‌آپ شبانه:</b> <b>${db.settings.lastAutoBackupAt ? 'انجام‌شده ✅' : 'فعال'}</b>`,
  ].join('\n');
}

export function renderUserMessageEntitiesToHtml(
  rawText: string,
  entities?: TelegramMessageEntity[],
): string {
  if (!rawText) return '';
  if (!entities || entities.length === 0) {
    return escapeHtml(rawText);
  }

  interface TagSpec {
    start: number;
    end: number;
    openTag: string;
    closeTag: string;
    order: number;
  }

  const tags: TagSpec[] = [];
  for (let idx = 0; idx < entities.length; idx++) {
    const e = entities[idx];
    if (!e || typeof e.offset !== 'number' || typeof e.length !== 'number') continue;
    const start = Math.max(0, Math.trunc(e.offset));
    const end = Math.min(rawText.length, start + Math.max(0, Math.trunc(e.length)));
    if (end <= start) continue;

    let openTag = '';
    let closeTag = '';
    switch (e.type) {
      case 'custom_emoji':
        if (e.custom_emoji_id && /^\d{10,24}$/.test(e.custom_emoji_id)) {
          openTag = `<tg-emoji emoji-id="${escapeHtml(e.custom_emoji_id)}">`;
          closeTag = '</tg-emoji>';
        }
        break;
      case 'bold':
        openTag = '<b>';
        closeTag = '</b>';
        break;
      case 'italic':
        openTag = '<i>';
        closeTag = '</i>';
        break;
      case 'underline':
        openTag = '<u>';
        closeTag = '</u>';
        break;
      case 'strikethrough':
        openTag = '<s>';
        closeTag = '</s>';
        break;
      case 'spoiler':
        openTag = '<tg-spoiler>';
        closeTag = '</tg-spoiler>';
        break;
      case 'code':
        openTag = '<code>';
        closeTag = '</code>';
        break;
      case 'pre':
        openTag = '<pre>';
        closeTag = '</pre>';
        break;
      case 'blockquote':
        openTag = '<blockquote>';
        closeTag = '</blockquote>';
        break;
      case 'expandable_blockquote':
        openTag = '<blockquote expandable>';
        closeTag = '</blockquote>';
        break;
      case 'text_link':
        if (e.url && /^(?:https?:\/\/|tg:\/\/)/i.test(e.url.trim())) {
          openTag = `<a href="${escapeHtml(e.url.trim())}">`;
          closeTag = '</a>';
        }
        break;
      default:
        break;
    }
    if (openTag && closeTag) {
      tags.push({ start, end, openTag, closeTag, order: idx });
    }
  }

  if (tags.length === 0) {
    return escapeHtml(rawText);
  }

  const boundarySet = new Set<number>([0, rawText.length]);
  for (const t of tags) {
    boundarySet.add(t.start);
    boundarySet.add(t.end);
  }
  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  const stack: TagSpec[] = [];
  let out = '';

  for (let i = 0; i < boundaries.length; i++) {
    const pos = boundaries[i];

    // Close any open tags whose end <= pos (preserving proper nesting)
    let earliestIdx = -1;
    for (let s = 0; s < stack.length; s++) {
      if (stack[s].end <= pos) {
        earliestIdx = s;
        break;
      }
    }
    if (earliestIdx >= 0) {
      const toReopen: TagSpec[] = [];
      for (let s = stack.length - 1; s >= earliestIdx; s--) {
        const popped = stack.pop()!;
        out += popped.closeTag;
        if (popped.end > pos) {
          toReopen.push(popped);
        }
      }
      for (let r = toReopen.length - 1; r >= 0; r--) {
        const item = toReopen[r];
        out += item.openTag;
        stack.push(item);
      }
    }

    // Open tags starting at pos (longer ranges first so inner tags nest inside outer tags)
    const starting = tags
      .filter((t) => t.start === pos)
      .sort((a, b) => b.end - a.end || a.order - b.order);
    for (const t of starting) {
      out += t.openTag;
      stack.push(t);
    }

    const nextPos = boundaries[i + 1];
    if (nextPos !== undefined && nextPos > pos) {
      out += escapeHtml(rawText.slice(pos, nextPos));
    }
  }

  while (stack.length > 0) {
    out += stack.pop()!.closeTag;
  }

  return out;
}

function splitTextWithEntities(
  rawText: string,
  entities: TelegramMessageEntity[] | undefined,
  maxChunkLen: number,
): Array<{ text: string; entities: TelegramMessageEntity[] }> {
  const ents = entities ?? [];
  if (rawText.length <= maxChunkLen) {
    return [{ text: rawText, entities: ents }];
  }

  const chunks: Array<{ text: string; entities: TelegramMessageEntity[] }> = [];
  let start = 0;

  while (start < rawText.length) {
    let end = Math.min(rawText.length, start + maxChunkLen);
    if (end < rawText.length) {
      const minLineBreak = start + Math.floor(maxChunkLen * 0.45);
      const nlPos = rawText.lastIndexOf('\n', end);
      if (nlPos > minLineBreak) {
        end = nlPos + 1;
      } else {
        const minSpaceBreak = start + Math.floor(maxChunkLen * 0.6);
        const spPos = rawText.lastIndexOf(' ', end);
        if (spPos > minSpaceBreak) {
          end = spPos + 1;
        }
      }

      // Avoid breaking inside surrogate pairs
      const prevCode = rawText.charCodeAt(end - 1);
      if (prevCode >= 0xd800 && prevCode <= 0xdbff && end > start + 1) {
        end -= 1;
      }

      // Avoid splitting atomic entities (custom_emoji, code, text_link) across chunk boundary
      for (const e of ents) {
        if (e.type !== 'custom_emoji' && e.type !== 'code' && e.type !== 'text_link') continue;
        const eStart = e.offset;
        const eEnd = e.offset + e.length;
        if (eStart < end && eEnd > end) {
          if (eStart > start + Math.floor(maxChunkLen * 0.3)) {
            end = eStart;
          } else if (eEnd - start <= maxChunkLen + 64) {
            end = eEnd;
          }
        }
      }
    }

    const sliceText = rawText.slice(start, end);
    const sliceEntities: TelegramMessageEntity[] = [];
    for (const e of ents) {
      const eStart = e.offset;
      const eEnd = e.offset + e.length;
      const overlapStart = Math.max(start, eStart);
      const overlapEnd = Math.min(end, eEnd);
      if (overlapEnd > overlapStart) {
        sliceEntities.push({
          ...e,
          offset: overlapStart - start,
          length: overlapEnd - overlapStart,
        });
      }
    }

    chunks.push({ text: sliceText, entities: sliceEntities });
    start = end;
  }

  return chunks;
}

function buildOfficialStatementFooterHtml(country: Country, db?: WopDatabase): string | null {
  if (country.leaderId === null || country.leaderId === undefined) {
    return null;
  }
  const liveUser = db?.users?.[String(country.leaderId)];
  const rawUsername = (country.leaderUsername?.trim() || liveUser?.username?.trim() || '').replace(/^@+/, '');
  const leaderHref = rawUsername
    ? `https://t.me/${encodeURIComponent(rawUsername)}`
    : `tg://user?id=${country.leaderId}`;
  return `<b>👤 رهبر کشور <a href="${escapeHtml(leaderHref)}">${escapeHtml(country.name)}</a></b>`;
}

function buildOfficialStatementHtml(
  country: Country,
  _authorName: string,
  _authorRank: string,
  bodyText: string,
  _publishedAtIso?: string,
  _authorId?: number,
  db?: WopDatabase,
  entities?: TelegramMessageEntity[],
): string {
  const safeBody = renderUserMessageEntitiesToHtml(bodyText, entities);
  const footer = buildOfficialStatementFooterHtml(country, db);
  if (!footer) {
    return safeBody;
  }
  return [safeBody, '', footer].join('\n');
}

export const MANDATORY_CHANNEL_ID = DEFAULT_MAIN_CHANNEL_ID;
export const CHANNEL_VERIFY_TTL_MS = 30 * 60 * 1000;

export function parseComplaintGroupInput(rawText: string): {
  chatId: string | number;
  topicId: number | null;
} | null {
  const clean = normalizeDigits(rawText).trim();
  if (!clean) return null;

  const extractThreadQuery = (urlStr: string): number | null => {
    const qm = /[?&]thread=(\d+)\b/i.exec(urlStr);
    if (!qm) return null;
    const tid = Number(qm[1]);
    return Number.isInteger(tid) && tid > 0 ? tid : null;
  };
  const queryThreadId = extractThreadQuery(clean);

  // 1. Private supergroup link: https://t.me/c/2145678901/42 or /42/999 (topicId = 42)
  const privMatch = clean.match(
    /^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/c\/(\d+)(?:\/(\d+)(?:\/(\d+))?)?(?:\?.*)?$/i,
  );
  if (privMatch) {
    const internalId = privMatch[1];
    // If ?thread=X is present, it takes precedence; otherwise /c/<id>/<topic> or /c/<id>/<topic>/<msg> gives privMatch[2] when <topic> is present
    const pathTopicId =
      privMatch[3] || (privMatch[2] && !queryThreadId) ? Number(privMatch[2]) : null;
    const topicId = queryThreadId ?? pathTopicId;
    if (!internalId) return null;
    return {
      chatId: Number(`-100${internalId}`),
      topicId: topicId && Number.isInteger(topicId) && topicId > 0 ? topicId : null,
    };
  }

  // 2. Public group/topic link: https://t.me/groupname/42 or /42/999
  const pubMatch = clean.match(
    /^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{3,64})(?:\/(\d+)(?:\/(\d+))?)?(?:\?.*)?$/i,
  );
  if (pubMatch) {
    const uname = pubMatch[1];
    const pathTopicId =
      pubMatch[3] || (pubMatch[2] && !queryThreadId) ? Number(pubMatch[2]) : null;
    const topicId = queryThreadId ?? pathTopicId;
    if (!uname || uname.toLowerCase() === 'c') return null;
    return {
      chatId: `@${uname}`,
      topicId: topicId && Number.isInteger(topicId) && topicId > 0 ? topicId : null,
    };
  }

  // 3. Direct chatId/topicId or chatId:topicId or @username/topicId
  const pairMatch = clean.match(/^(-100\d+|-\d+|@[A-Za-z0-9_]{3,64})(?:[/:|\s]+(\d+))?$/);
  if (pairMatch) {
    const rawChat = pairMatch[1];
    const topicId = pairMatch[2] ? Number(pairMatch[2]) : null;
    return {
      chatId: /^-?\d+$/.test(rawChat) ? Number(rawChat) : rawChat,
      topicId: topicId && Number.isInteger(topicId) && topicId > 0 ? topicId : null,
    };
  }

  return null;
}

export const parseGroupAndTopicInput = parseComplaintGroupInput;

function formatGroupWithTopicHtml(
  gid: string | number | null | undefined,
  tid: number | null | undefined,
): string {
  if (gid === null || gid === undefined || String(gid).trim() === '') {
    return '<b>تنظیم نشده</b>';
  }
  const strGid = String(gid).trim();
  const topicSuffix = tid && tid > 0 ? ` (تاپیک #${tid})` : '';
  if (strGid.startsWith('@')) {
    const uname = strGid.slice(1);
    const url = tid && tid > 0 ? `https://t.me/${uname}/${tid}` : `https://t.me/${uname}`;
    return `<a href="${url}">${escapeHtml(strGid)}${escapeHtml(topicSuffix)}</a>`;
  }
  const priv = strGid.match(/^-100(\d+)$/);
  if (priv) {
    const url = tid && tid > 0 ? `https://t.me/c/${priv[1]}/${tid}` : `https://t.me/c/${priv[1]}/1`;
    return `<a href="${url}">${escapeHtml(strGid)}${escapeHtml(topicSuffix)}</a>`;
  }
  return `${escapeHtml(strGid)}${escapeHtml(topicSuffix)}`;
}

function formatMainGroupDisplayHtml(db: WopDatabase): string {
  return formatGroupWithTopicHtml(db.settings.mainGroupId, db.settings.mainGroupTopicId);
}

function formatComplaintGroupDisplayHtml(db: WopDatabase): string {
  return formatGroupWithTopicHtml(db.settings.complaintGroupId, db.settings.complaintTopicId);
}

function doesChatSettingMatch(
  settingGroupId: string | number | null | undefined,
  chat: IncomingTelegramChat,
): boolean {
  if (settingGroupId === null || settingGroupId === undefined) return false;
  const raw = String(settingGroupId).trim();
  if (!raw) return false;
  if (/^-?\d+$/.test(raw)) {
    return Number(raw) === chat.id;
  }
  if (raw.startsWith('@') && chat.username) {
    return raw.slice(1).toLowerCase() === chat.username.toLowerCase();
  }
  return false;
}

function buildOwnerComplaintGroupConfigText(db: WopDatabase): string {
  const display = formatComplaintGroupDisplayHtml(db);
  const tid = db.settings.complaintTopicId;
  const pendingCount = (db.complaints ?? []).filter((c) => c.status === 'pending').length;
  return [
    '⚖️ <b>تنظیم گروه و تاپیک شکایات</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🏛 <b>مقصد فعلی:</b> ${display}`,
    `🧵 <b>آیدی تاپیک (Topic ID):</b> <b>${tid && tid > 0 ? tid : 'عمومی / بدون تاپیک'}</b>`,
    `⏳ <b>شکایت‌های در انتظار بررسی:</b> <b>${formatNumber(pendingCount)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '📌 <i>راهنمای سریع اتصال تاپیک:</i>',
    '۱️⃣ وارد گروه شوید و تاپیک <b>شکایات</b> را باز کنید.',
    '۲️⃣ روی نام تاپیک یا یک پیام داخل همان تاپیک <b>Copy Link</b> بزنید (لینک شبیه <code>https://t.me/c/.../...</code> است).',
    '۳️⃣ لینک را ارسال کنید تا ربات فقط در همان تاپیک پیام بفرستد.',
  ].join('\n');
}

function buildOwnerComplaintGroupConfigKeyboard(db: WopDatabase): InlineKeyboard {
  const hasGroup = Boolean(db.settings.complaintGroupId);
  return [
    [{ text: '🔗 تنظیم / تغییر لینک گروه و تاپیک شکایت', callback_data: 'own:set_complaint_grp' }],
    ...(hasGroup
      ? [[
          { text: '🧪 تست ارسال به تاپیک', callback_data: 'own:test_complaint_grp' },
          { text: '🗑 حذف گروه شکایت', callback_data: 'own:clear_complaint_grp' },
        ]]
      : []),
    [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
  ];
}

function buildComplaintTargetPickerKeyboard(
  db: WopDatabase,
  country: Country,
  panelOwnerId: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const others = db.countries.filter((c) => c.id !== country.id);
  const rows: InlineKeyboard = [
    [{ text: '📝 شکایت عمومی / تخلف متفرقه', callback_data: `${p}:cmp_target:general` }],
  ];
  for (let i = 0; i < others.length; i += 2) {
    rows.push(
      others.slice(i, i + 2).map((c) => ({
        text: `${c.flag ? `${c.flag} ` : ''}${c.name}`,
        callback_data: `${p}:cmp_target:${c.id}`,
      })),
    );
  }
  rows.push([{ text: '🔙 بازگشت به پنل کشور', callback_data: `${p}:home` }]);
  return rows;
}

export function getMandatoryChannelId(db: WopDatabase): string {
  const normalized = normalizeChannelIdentifier(db.settings.mainChannelId);
  if (!normalized || normalized === '@WOP_Official') {
    return getMainChannelIdFromEnv();
  }
  return normalized;
}

function getMandatoryChannelUrl(channelId: string): string {
  const normalized = normalizeChannelIdentifier(channelId);
  if (normalized.startsWith('@')) return `https://t.me/${normalized.slice(1)}`;
  const tmeMatch = normalized.match(/^(?:https?:\/\/)?t\.me\/([A-Za-z0-9_+/=-]+)$/i);
  if (tmeMatch) return `https://t.me/${tmeMatch[1]}`;
  const privMatch = normalized.match(/^-100(\d+)$/);
  if (privMatch) return `https://t.me/c/${privMatch[1]}/1`;
  const envDefault = normalizeChannelIdentifier(getMainChannelIdFromEnv());
  return envDefault.startsWith('@')
    ? `https://t.me/${envDefault.slice(1)}`
    : 'https://t.me/your_main_channel';
}

export function buildMandatoryJoinKeyboard(channelId: string): InlineKeyboard {
  const displayCh = normalizeChannelIdentifier(channelId) || channelId;
  return [
    [{ text: `📢 عضویت در ${displayCh}`, url: getMandatoryChannelUrl(displayCh) }],
    [{ text: '✅ احراز هویت', callback_data: 'auth:verify' }],
  ];
}

export function buildMandatoryJoinText(channelId: string): string {
  return [
    '📢 <b>عضویت اجباری در کانال اصلی ربات</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `برای استفاده از امکانات ربات، ابتدا باید در کانال رسمی ${formatReadableChannelLink(channelId)} عضو شوید.`,
    '',
    'پس از عضویت در کانال، روی دکمه <b>«احراز هویت»</b> کلیک کنید:',
  ].join('\n');
}

function ensureMandatoryChannelMembership(
  db: WopDatabase,
  user: IncomingTelegramUser,
  isChannelMemberFromTelegram?: boolean,
): boolean {
  const key = String(user.id);
  const existing = db.users[key];
  if (isChannelMemberFromTelegram === true) {
    if (existing) {
      existing.channelVerified = true;
      existing.channelVerifiedAt = new Date().toISOString();
      scheduleDatabaseFlush(db, 2000);
    }
    return true;
  }
  if (isChannelMemberFromTelegram === false) {
    if (existing) {
      existing.channelVerified = false;
      existing.channelVerifiedAt = null;
      scheduleDatabaseFlush(db, 2000);
    }
    return false;
  }
  if (!existing?.channelVerified || !existing.channelVerifiedAt) {
    return false;
  }
  const verifiedTs = Date.parse(existing.channelVerifiedAt);
  return Number.isFinite(verifiedTs) && Date.now() - verifiedTs < CHANNEL_VERIFY_TTL_MS;
}

interface BuildingProductionSpec {
  buildingKey: keyof CountryBuildings;
  buildingLabel: string;
  resourceKey: UpgradeResourceKey;
  resourceEmoji: string;
  resourceLabel: string;
  ratePerLevel: number;
}

const BUILDING_PRODUCTION_TABLE: BuildingProductionSpec[] = [
  { buildingKey: 'dieselRefinery', buildingLabel: 'پالایشگاه گازوئیل', resourceKey: 'diesel', resourceEmoji: '🛢', resourceLabel: 'گازوئیل', ratePerLevel: 8_000 },
  { buildingKey: 'uraniumMine', buildingLabel: 'معدن اورانیوم', resourceKey: 'uranium', resourceEmoji: '☢️', resourceLabel: 'اورانیوم', ratePerLevel: 1_500 },
  { buildingKey: 'steelFactory', buildingLabel: 'کارخانه فولاد', resourceKey: 'steel', resourceEmoji: '⚙️', resourceLabel: 'فولاد', ratePerLevel: 5_000 },
  { buildingKey: 'ironFactory', buildingLabel: 'کارخانه آهن', resourceKey: 'iron', resourceEmoji: '⛓', resourceLabel: 'آهن', ratePerLevel: 5_000 },
  { buildingKey: 'foodFactory', buildingLabel: 'کارخانه مواد غذایی', resourceKey: 'food', resourceEmoji: '🌾', resourceLabel: 'مواد غذایی', ratePerLevel: 80_000 },
  { buildingKey: 'gasolineFactory', buildingLabel: 'کارخانه بنزین', resourceKey: 'gasoline', resourceEmoji: '⛽️', resourceLabel: 'بنزین', ratePerLevel: 8_000 },
  { buildingKey: 'workerRecruitment', buildingLabel: 'استخدام نیروی کار', resourceKey: 'workforce', resourceEmoji: '👷', resourceLabel: 'نیروی کار', ratePerLevel: 10_000 },
  { buildingKey: 'bank', buildingLabel: 'بانک ملی', resourceKey: 'treasury', resourceEmoji: '💰', resourceLabel: 'پول (خزانه)', ratePerLevel: 500_000 },
];

export function getWeeklyCycleKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export interface CountryWeeklyProductionEntry {
  country: Country;
  gains: Partial<Record<UpgradeResourceKey, number>>;
  upgradesApplied: number;
  levelsProcessed: number;
  totalUnitsProduced: number;
}

export function isCountryEligibleForWeeklyUpgrade(
  country: Country,
): { ok: true } | { ok: false; reason: string } {
  if (typeof country.groupId !== 'number' || !Number.isFinite(country.groupId) || country.groupId === 0) {
    return { ok: false, reason: 'بدون گروه متصل' };
  }
  if (isCountryDestroyed(country)) {
    return { ok: false, reason: 'کشور نابودشده یا غیرفعال' };
  }
  return { ok: true };
}

export function calculateGroupWeeklyProduction(countries: Country[]): {
  totals: Partial<Record<UpgradeResourceKey, number>>;
  perCountry: CountryWeeklyProductionEntry[];
} {
  const totals: Partial<Record<UpgradeResourceKey, number>> = {};
  const perCountry: CountryWeeklyProductionEntry[] = [];

  for (const country of countries) {
    const gains: Partial<Record<UpgradeResourceKey, number>> = {};
    let upgradesApplied = 0;
    let levelsProcessed = 0;
    let totalUnitsProduced = 0;
    for (const spec of BUILDING_PRODUCTION_TABLE) {
      const entry = country.buildings?.[spec.buildingKey];
      if (!entry) continue;
      const level = Math.max(0, Math.floor(entry.level ?? 0));
      const qty = entry.count !== undefined ? Math.max(0, Math.floor(entry.count)) : 1;
      if (level <= 0 || qty <= 0) continue;
      const amount = qty * level * spec.ratePerLevel;
      if (amount > 0) {
        gains[spec.resourceKey] = (gains[spec.resourceKey] ?? 0) + amount;
        totals[spec.resourceKey] = (totals[spec.resourceKey] ?? 0) + amount;
        upgradesApplied += 1;
        levelsProcessed += qty * level;
        totalUnitsProduced += amount;
      }
    }
    perCountry.push({
      country,
      gains,
      upgradesApplied,
      levelsProcessed,
      totalUnitsProduced,
    });
  }

  return { totals, perCountry };
}

const COLONIZATION_CATEGORIES: Array<{
  key: ColonizationCategoryKey;
  label: string;
  resourceKey: UpgradeResourceKey;
  emoji: string;
}> = [
  { key: 'diesel', label: 'گازوییل', resourceKey: 'diesel', emoji: '🛢' },
  { key: 'steel', label: 'فولاد', resourceKey: 'steel', emoji: '⚙️' },
  { key: 'iron', label: 'آهن', resourceKey: 'iron', emoji: '⛓' },
  { key: 'uranium', label: 'اورانیوم', resourceKey: 'uranium', emoji: '☢️' },
  { key: 'food', label: 'مواد غذایی', resourceKey: 'food', emoji: '🌾' },
  { key: 'workforce', label: 'نیروی کار', resourceKey: 'workforce', emoji: '👷' },
  { key: 'gasoline', label: 'بنزین', resourceKey: 'gasoline', emoji: '⛽️' },
  { key: 'bank', label: 'بانک', resourceKey: 'treasury', emoji: '💰' },
];

function getColonizationCategoryMeta(catKey: string) {
  return COLONIZATION_CATEGORIES.find((c) => c.key === catKey) ?? null;
}

function expireStaleColonizationRequests(db: WopDatabase, nowMs = Date.now()): boolean {
  let changed = false;
  for (const ag of db.colonizations ?? []) {
    if (ag.status === 'pending' && ag.expiresAt && Number.isFinite(Date.parse(ag.expiresAt)) && nowMs >= Date.parse(ag.expiresAt)) {
      ag.status = 'expired';
      changed = true;
    }
  }
  return changed;
}

function getColonizationStatusLabel(status: ColonizationAgreement['status']): string {
  switch (status) {
    case 'pending':
      return '⏳ در انتظار تایید';
    case 'active':
      return '🟢 فعال (۴۰٪ / ۶۰٪)';
    case 'rejected':
      return '❌ رد شده';
    case 'cancelled':
      return '🚫 لغو شده';
    case 'expired':
      return '⌛️ منقضی شده';
  }
}

function buildColonizationTargetListKeyboard(db: WopDatabase, spCountry: Country, panelOwnerId: number): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const eligible = db.countries.filter(
    (c) => c.id !== spCountry.id && c.groupId !== null && !isCountryDestroyed(c),
  );
  const rows: InlineKeyboard = [];
  for (let i = 0; i < eligible.length; i += 2) {
    const pair = [eligible[i], eligible[i + 1]].filter(Boolean);
    rows.push(
      pair.map((t) => ({
        text: `${t.flag} ${t.name}`,
        callback_data: `${p}:col_tgt:${t.id}`,
      })),
    );
  }
  rows.push([{ text: '🔙 بازگشت به پنل استعمار', callback_data: `${p}:colony` }]);
  return rows;
}

function buildColonizationCategoryKeyboard(
  db: WopDatabase,
  target: Country,
  panelOwnerId: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const rows: InlineKeyboard = [];
  for (let i = 0; i < COLONIZATION_CATEGORIES.length; i += 2) {
    const pair = [COLONIZATION_CATEGORIES[i], COLONIZATION_CATEGORIES[i + 1]].filter(Boolean);
    rows.push(
      pair.map((cat) => {
        const busy = (db.colonizations ?? []).some(
          (ag) =>
            ag.targetCountryId === target.id &&
            ag.categoryKey === cat.key &&
            (ag.status === 'active' || ag.status === 'pending'),
        );
        return {
          text: `${cat.emoji} ${cat.label}${busy ? ' 🔒' : ''}`,
          callback_data: `${p}:col_res:${target.id}:${cat.key}`,
        };
      }),
    );
  }
  rows.push([{ text: '🔙 تغییر کشور هدف', callback_data: `${p}:col_new` }]);
  return rows;
}

function buildColonizationHubText(db: WopDatabase, country: Country): string {
  expireStaleColonizationRequests(db);
  const outgoing = (db.colonizations ?? []).filter((ag) => ag.superpowerCountryId === country.id);
  const incoming = (db.colonizations ?? []).filter((ag) => ag.targetCountryId === country.id);
  const activeOut = outgoing.filter((ag) => ag.status === 'active');
  const pendingOut = outgoing.filter((ag) => ag.status === 'pending');
  const activeIn = incoming.filter((ag) => ag.status === 'active');

  const lines: string[] = [
    `🌍 <b>سامانه استعمار بین‌المللی — ${escapeHtml(country.flag)} ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
  ];

  if (country.isSuperpower) {
    lines.push(
      `🏴 <b>توافق‌نامه‌های استعماری فعال شما:</b> <b>${activeOut.length}</b>`,
      `⏳ <b>درخواست‌های در انتظار پاسخ:</b> <b>${pendingOut.length}</b>`,
      `📊 <b>تقسیم تولید هفتگی:</b> <b>۴۰٪ ابرقدرت</b> | <b>۶۰٪ کشور مستعمره</b>`,
    );
  }

  if (activeIn.length > 0) {
    lines.push('━━━━━━━━━━━━━━━━━━━━', '⚠️ <b>منابع تحت استعمار کشور شما (سهم ۶۰٪ برای شما):</b>');
    for (const ag of activeIn) {
      const cat = getColonizationCategoryMeta(ag.categoryKey);
      lines.push(
        `• ${cat?.emoji ?? '📦'} <b>${escapeHtml(cat?.label ?? ag.categoryKey)}</b> ⬅️ ابرقدرت <b>${escapeHtml(ag.superpowerCountryName)}</b> (${ag.targetSharePercent}% سهم شما)`,
      );
    }
  } else if (!country.isSuperpower) {
    lines.push('<i>هیچ توافق‌نامه استعماری فعالی روی این کشور وجود ندارد.</i>');
  }

  return lines.join('\n');
}

function buildColonizationHubKeyboard(country: Country, panelOwnerId: number): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  if (!country.isSuperpower) {
    return [[{ text: '🔙 بازگشت به پنل کشور', callback_data: `${p}:home` }]];
  }
  return [
    [{ text: '➕ درخواست استعمار جدید', callback_data: `${p}:col_new` }],
    [{ text: '📋 مدیریت استعمارها و درخواست‌ها', callback_data: `${p}:col_mgr` }],
    [{ text: '🔙 بازگشت به پنل کشور', callback_data: `${p}:home` }],
  ];
}

function buildColonizationManagerText(db: WopDatabase, spCountry: Country): string {
  expireStaleColonizationRequests(db);
  const all = (db.colonizations ?? []).filter((ag) => ag.superpowerCountryId === spCountry.id);
  const active = all.filter((ag) => ag.status === 'active');
  const pending = all.filter((ag) => ag.status === 'pending');
  const others = all.filter((ag) => ag.status !== 'active' && ag.status !== 'pending').slice(0, 10);

  const fmt = (ag: ColonizationAgreement, idx: number): string => {
    const cat = getColonizationCategoryMeta(ag.categoryKey);
    const yieldLine =
      ag.lastSuperpowerAmount !== undefined
        ? `\n   📦 آخرین تولید هفتگی — سهم شما (${ag.superpowerSharePercent}%): <code>+${formatNumber(ag.lastSuperpowerAmount)}</code> | سهم هدف (${ag.targetSharePercent}%): <code>+${formatNumber(ag.lastTargetAmount ?? 0)}</code>`
        : `\n   📊 تقسیم: <b>${ag.superpowerSharePercent}%</b> ابرقدرت / <b>${ag.targetSharePercent}%</b> کشور هدف`;
    return `${idx + 1}. ${cat?.emoji ?? '📦'} <b>${escapeHtml(cat?.label ?? ag.categoryKey)}</b> — کشور <b>${escapeHtml(ag.targetCountryName)}</b>\n   📌 وضعیت: <b>${getColonizationStatusLabel(ag.status)}</b>${yieldLine}`;
  };

  return [
    `📋 <b>مدیریت استعمارها — ${escapeHtml(spCountry.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🟢 <b>توافق‌نامه‌های فعال (${active.length}):</b>`,
    ...(active.length > 0 ? active.map(fmt) : ['<i>توافق فعالی وجود ندارد.</i>']),
    '━━━━━━━━━━━━━━━━━━━━',
    `⏳ <b>درخواست‌های در انتظار (${pending.length}):</b>`,
    ...(pending.length > 0 ? pending.map(fmt) : ['<i>درخواست معلقی وجود ندارد.</i>']),
    ...(others.length > 0 ? ['━━━━━━━━━━━━━━━━━━━━', '📜 <b>سوابق تاییدشده/ردشده/لغوشده:</b>', ...others.map(fmt)] : []),
  ].join('\n');
}

function buildColonizationManagerKeyboard(db: WopDatabase, spCountry: Country, panelOwnerId: number): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const active = (db.colonizations ?? []).filter((ag) => ag.superpowerCountryId === spCountry.id && ag.status === 'active');
  const rows: InlineKeyboard = active.map((ag) => {
    const cat = getColonizationCategoryMeta(ag.categoryKey);
    return [
      {
        text: `🚫 لغو استعمار ${cat?.label ?? ag.categoryKey} (${ag.targetCountryName})`,
        callback_data: `${p}:col_cancel:${ag.id}`,
      },
    ];
  });
  rows.push([{ text: '🔙 بازگشت به پنل استعمار', callback_data: `${p}:colony` }]);
  return rows;
}

export function formatWeeklyProductionReportMessages(
  totals: Partial<Record<UpgradeResourceKey, number>>,
  perCountry?: CountryWeeklyProductionEntry[],
  weekLabel?: string,
  colonizationNotes?: string[],
  summaryStats?: {
    upgradedCountriesCount: number;
    totalUpgradesApplied: number;
    totalLevelsProcessed: number;
    totalUnitsProduced: number;
    skippedCount?: number;
    failedCount?: number;
  },
): string[] {
  const header = `📅 <b>گزارش آپ هفتگی سراسری</b>${weekLabel ? ` (<code>${escapeHtml(weekLabel)}</code>)` : ''}`;
  const countryBlocks: string[] = [];
  let computedUpgradedCountries = 0;
  let computedUpgradesApplied = 0;
  let computedLevelsProcessed = 0;
  let computedTotalUnits = 0;

  if (perCountry && perCountry.length > 0) {
    for (const item of perCountry) {
      const lines: string[] = [];
      for (const spec of BUILDING_PRODUCTION_TABLE) {
        const g = Math.floor(item.gains[spec.resourceKey] ?? 0);
        if (g > 0) {
          lines.push(`${spec.resourceEmoji} ${escapeHtml(spec.resourceLabel)}: <code>+${formatNumber(g)}</code>`);
        }
      }
      if (lines.length === 0) continue;
      computedUpgradedCountries += 1;
      computedUpgradesApplied += item.upgradesApplied;
      computedLevelsProcessed += item.levelsProcessed;
      computedTotalUnits += item.totalUnitsProduced;
      countryBlocks.push(
        `<b>🏛 ${escapeHtml(formatCountryDisplayName(item.country))}</b> (🔧 ${formatNumber(item.upgradesApplied)} بخش | ⬆️ ${formatNumber(item.levelsProcessed)} سطح فعال)\n<blockquote>${lines.join('\n')}</blockquote>`,
      );
    }
  }

  const resourceLines: string[] = [];
  for (const spec of BUILDING_PRODUCTION_TABLE) {
    const amt = Math.floor(totals[spec.resourceKey] ?? 0);
    if (amt > 0) {
      resourceLines.push(`• ${spec.resourceEmoji} <b>${escapeHtml(spec.resourceLabel)}:</b> <code>+${formatNumber(amt)}</code>`);
    }
  }

  const upgradedCountriesCount = summaryStats?.upgradedCountriesCount ?? computedUpgradedCountries;
  const totalUpgradesApplied = summaryStats?.totalUpgradesApplied ?? computedUpgradesApplied;
  const totalLevelsProcessed = summaryStats?.totalLevelsProcessed ?? computedLevelsProcessed;
  const totalUnitsProduced = summaryStats?.totalUnitsProduced ?? computedTotalUnits;
  const skippedCount = summaryStats?.skippedCount ?? 0;
  const failedCount = summaryStats?.failedCount ?? 0;

  const tailSections: string[] = [];
  if (colonizationNotes && colonizationNotes.length > 0) {
    tailSections.push(
      ['🏴 <b>توزیع درآمد استعمار (۴۰٪ ابرقدرت / ۶۰٪ کشور مستعمره):</b>', ...colonizationNotes].join('\n'),
    );
  }
  tailSections.push(
    [
      '📦 <b>مجموع منابع تولیدشده سراسری:</b>',
      ...(resourceLines.length > 0 ? resourceLines : ['<i>هیچ منبعی تولید نشد.</i>']),
    ].join('\n'),
  );
  tailSections.push(
    [
      '📊 <b>جمع‌بندی نهایی آپ هفتگی:</b>',
      `✅ <b>تعداد کل کشورهای ارتقایافته:</b> <b>${formatNumber(upgradedCountriesCount)}</b> کشور`,
      `🔧 <b>تعداد کل ارتقاهای اعمال‌شده:</b> <b>${formatNumber(totalUpgradesApplied)}</b> مورد`,
      `⬆️ <b>مجموع کل سطوح پردازش‌شده:</b> <b>${formatNumber(totalLevelsProcessed)}</b> سطح`,
      `💎 <b>مجموع کل واحدهای تولیدشده:</b> <code>+${formatNumber(totalUnitsProduced)}</code>`,
      ...(skippedCount > 0 ? [`⏭ <b>کشورهای مستثنی (غیرفعال/بدون گروه/بدون سطح):</b> <b>${formatNumber(skippedCount)}</b> کشور`] : []),
      ...(failedCount > 0 ? [`⚠️ <b>خطاهای ثبت‌شده:</b> <b>${formatNumber(failedCount)}</b> مورد`] : []),
    ].join('\n'),
  );

  const messages: string[] = [];
  let current = `${header}\n━━━━━━━━━━━━━━\n🌍 <b>نتایج آپ هفتگی به تفکیک کشورها:</b>`;
  if (countryBlocks.length === 0) {
    current += '\n<i>هیچ کشور واجد شرایطی ارتقا دریافت نکرد.</i>';
  } else {
    for (const block of countryBlocks) {
      const candidate = `${current}\n\n${block}`;
      if (candidate.length > 3600) {
        messages.push(current);
        current = `${header}\n━━━━━━━━━━━━━━\n${block}`;
      } else {
        current = candidate;
      }
    }
  }

  for (const sec of tailSections) {
    const candidate = `${current}\n━━━━━━━━━━━━━━\n${sec}`;
    if (candidate.length > 3800) {
      messages.push(current);
      current = `${header}\n━━━━━━━━━━━━━━\n${sec}`;
    } else {
      current = candidate;
    }
  }

  if (current) {
    messages.push(current);
  }
  return messages;
}

export function formatWeeklyProductionReportHtml(
  totals: Partial<Record<UpgradeResourceKey, number>>,
  perCountry?: CountryWeeklyProductionEntry[],
  weekLabel?: string,
  colonizationNotes?: string[],
  summaryStats?: {
    upgradedCountriesCount: number;
    totalUpgradesApplied: number;
    totalLevelsProcessed: number;
    totalUnitsProduced: number;
    skippedCount?: number;
    failedCount?: number;
  },
): string {
  return formatWeeklyProductionReportMessages(
    totals,
    perCountry,
    weekLabel,
    colonizationNotes,
    summaryStats,
  ).join('\n\n');
}

export const GLOBAL_UPGRADE_COOLDOWN_MS = 72 * 60 * 60 * 1000;
let globalUpgradeExecutionInFlight = false;

export function getGlobalUpgradeCooldownRemainingMs(
  db: WopDatabase,
  nowMs = Date.now(),
): number {
  const untilIso = db.settings.globalUpgradeCooldownUntil;
  if (!untilIso) return 0;
  const untilMs = Date.parse(untilIso);
  if (!Number.isFinite(untilMs) || untilMs <= nowMs) return 0;
  return untilMs - nowMs;
}

export function formatGlobalCooldownDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '۰ دقیقه';
  const totalMinutes = Math.max(1, Math.ceil(ms / 60_000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${formatNumber(days)} روز`);
  if (hours > 0) parts.push(`${formatNumber(hours)} ساعت`);
  if (minutes > 0 || parts.length === 0) parts.push(`${formatNumber(minutes)} دقیقه`);
  return parts.join(' و ');
}

export function resetGlobalUpgradeTimerAtomic(db: WopDatabase): void {
  db.settings.globalUpgradeCooldownUntil = null;
  saveDatabase(db);
}

function buildOwnerWeeklyTimerText(db: WopDatabase, nowMs = Date.now()): string {
  const remMs = getGlobalUpgradeCooldownRemainingMs(db, nowMs);
  const lastAt = db.settings.lastGlobalUpgradeAt;
  const lastElapsedStr = (() => {
    if (!lastAt) return 'هنوز اجرا نشده است';
    const ms = Date.parse(lastAt);
    if (!Number.isFinite(ms)) return 'نامشخص';
    const diff = Math.max(0, nowMs - ms);
    return `${formatGlobalCooldownDuration(diff)} پیش`;
  })();
  return [
    '🔄 <b>مدیریت تایمر و کول‌داون آپ هفتگی سراسری (۷۲ ساعته)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `📌 <b>وضعیت فعلی:</b> ${remMs > 0 ? '⏳ <b>در حال کول‌داون ۷۲ ساعته</b>' : '🟢 <b>آزاد و آماده اجرا توسط ادمین‌ها</b>'}`,
    `⏱ <b>زمان باقی‌مانده کول‌داون:</b> <b>${remMs > 0 ? escapeHtml(formatGlobalCooldownDuration(remMs)) : '۰ (آزاد)'}</b>`,
    `🕒 <b>آخرین اجرای موفق:</b> <b>${escapeHtml(lastElapsedStr)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    'با زدن دکمه «🔄 ریست تایمر آپ هفتگی»، کول‌داون ۷۲ ساعته فوراً در تمام گروه‌های متصل صفر می‌شود (بدون اینکه آپ خودکار اجرا شود).',
  ].join('\n');
}

function buildOwnerWeeklyTimerKeyboard(): InlineKeyboard {
  return [
    [{ text: '🔄 ریست تایمر آپ هفتگی (Reset Global Upgrade Timer)', callback_data: 'own:reset_weekly_timer' }],
    [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
  ];
}

export function formatCountryWeeklyUpgradeReportHtml(
  entry: CountryWeeklyProductionEntry,
  weekLabel: string,
  countryColonizationNotes?: string[],
): string {
  const c = entry.country;
  const resourceLines: string[] = [];
  for (const spec of BUILDING_PRODUCTION_TABLE) {
    const g = Math.floor(entry.gains[spec.resourceKey] ?? 0);
    if (g > 0) {
      resourceLines.push(
        `• ${spec.resourceEmoji} <b>${escapeHtml(spec.resourceLabel)}:</b> <code>+${formatNumber(g)}</code>`,
      );
    }
  }

  const activeCities = c.cities.filter((city) => !isCityDestroyed(city));
  const totalPop = activeCities.reduce((sum, city) => sum + Math.max(0, Math.floor(city.population ?? 0)), 0);

  const sections: string[] = [
    [
      '📅 <b>گزارش آپ هفتگی کشور</b>',
      `🏛 <b>کشور:</b> <b>${escapeHtml(formatCountryDisplayName(c))}</b>`,
      `🗓 <b>چرخه هفته:</b> <code>${escapeHtml(weekLabel)}</code>`,
    ].join('\n'),
    [
      '📦 <b>نتایج آپدیت و تولید هفتگی این کشور:</b>',
      ...(resourceLines.length > 0 ? resourceLines : ['<i>تولید ساختمانی در این دوره صفر بوده است.</i>']),
    ].join('\n'),
  ];

  if (countryColonizationNotes && countryColonizationNotes.length > 0) {
    sections.push(
      ['🏴 <b>توزیع درآمد استعمار این کشور:</b>', ...countryColonizationNotes].join('\n'),
    );
  }

  sections.push(
    [
      '💰 <b>خزانه و دارایی‌های به‌روزشده:</b>',
      `💰 خزانه ملی: <code>${formatNumber(c.economy.treasury)}</code>  |  💎 الماس: <code>${formatNumber(c.economy.diamonds)}</code>`,
      `👷 نیروی کار: <code>${formatNumber(c.economy.workforce)}</code>  |  🌾 غذا: <code>${formatNumber(c.resources.food)}</code>`,
      `⛽️ بنزین: <code>${formatNumber(c.resources.gasoline)}</code>  |  🛢 گازوئیل: <code>${formatNumber(c.resources.diesel)}</code>`,
      `⚙️ فولاد: <code>${formatNumber(c.resources.steel)}</code>  |  ⛓ آهن: <code>${formatNumber(c.resources.iron)}</code>  |  ☢️ اورانیوم: <code>${formatNumber(c.resources.uranium)}</code>`,
    ].join('\n'),
    [
      '📊 <b>آمار و شاخص‌های به‌روزشده کشور:</b>',
      `🔬 تکنولوژی: <b>${formatNumber(c.stats.technology)}/100</b>  |  🛡 امنیت: <b>${formatNumber(c.stats.security)}/100</b>`,
      `🏥 بهداشت: <b>${formatNumber(c.stats.health)}%</b>  |  📉 بیکاری: <b>${formatNumber(c.stats.unemployment)}%</b>  |  ❤️ رفاه: <b>${formatNumber(c.stats.welfare)}/100</b>`,
      `🏙 شهرهای فعال: <b>${formatNumber(activeCities.length)}</b> از <b>${formatNumber(c.cities.length)}</b>  |  👥 جمعیت کل: <code>${formatNumber(totalPop)}</code>`,
    ].join('\n'),
    [
      '📈 <b>خلاصه ارتقای این دوره:</b>',
      `🔧 بخش‌های ارتقایافته: <b>${formatNumber(entry.upgradesApplied)}</b> مورد  |  ⬆️ سطوح فعال: <b>${formatNumber(entry.levelsProcessed)}</b> سطح`,
      `💎 مجموع واحدهای تولیدشده: <code>+${formatNumber(entry.totalUnitsProduced)}</code>`,
    ].join('\n'),
  );

  return sections.join('\n━━━━━━━━━━━━━━\n');
}

export function buildWeeklyNotificationDeliveryActions(
  record: WeeklyProductionRecord,
  triggerChatId: number | string,
  actorUserId: number,
): BotAction[] {
  const pendingOrFailed = (record.notificationDeliveries ?? []).filter(
    (d) => d.status !== 'sent' && Number.isSafeInteger(d.groupId) && d.groupId < 0,
  );
  if (pendingOrFailed.length === 0) return [];

  const deliveryActions: BotAction[] = pendingOrFailed.map((d, idx) => ({
    type: 'sendMessage',
    chatId: d.groupId,
    parseMode: 'HTML',
    text: d.reportHtml,
    weeklyUpgradeDelivery: {
      recordId: record.id,
      countryId: d.countryId,
      countryName: d.countryName,
      groupId: d.groupId,
    },
    ...(idx === 0
      ? {
          weeklyUpgradeSummaryTarget: {
            recordId: record.id,
            triggerChatId,
            actorUserId,
          },
        }
      : {}),
  }));
  return deliveryActions;
}

export function executeWeeklyProductionAtomic(
  db: WopDatabase,
  params: {
    chatId: number;
    actorUserId: number;
    weekKey?: string;
    nowMs?: number;
  },
):
  | {
      ok: true;
      record: WeeklyProductionRecord;
      reportHtml: string;
      reportMessages: string[];
      notificationDeliveries: WeeklyUpgradeNotificationDelivery[];
    }
  | { ok: false; error: string } {
  const { chatId, actorUserId } = params;
  const nowMs = params.nowMs ?? Date.now();
  if (!isOwner(actorUserId) && !isAdmin(db, actorUserId)) {
    return { ok: false, error: '⛔ فقط ادمین‌های مجاز و مالک ربات می‌توانند آپ هفتگی را اجرا کنند!' };
  }

  if (globalUpgradeExecutionInFlight) {
    return { ok: false, error: '⏳ عملیات آپ هفتگی سراسری هم‌اکنون در حال اجرا است. لطفاً کمی صبر کنید.' };
  }

  const remainingCooldownMs = getGlobalUpgradeCooldownRemainingMs(db, nowMs);
  if (remainingCooldownMs > 0) {
    return {
      ok: false,
      error: `⏳ کول‌داون ۷۲ ساعته آپ هفتگی سراسری فعال است! زمان باقی‌مانده تا اجرای بعدی: ${formatGlobalCooldownDuration(remainingCooldownMs)}`,
    };
  }

  globalUpgradeExecutionInFlight = true;
  try {
    const weekLabel = params.weekKey?.trim() || getWeeklyCycleKey(nowMs);
    const cycleKey = `global:${weekLabel}:${nowMs.toString(36)}`;

    const eligibleCountries: Country[] = [];
    const skippedCountries: Array<{ countryId: string; countryName: string; reason: string }> = [];
    for (const c of db.countries) {
      const check = isCountryEligibleForWeeklyUpgrade(c);
      if (check.ok) {
        eligibleCountries.push(c);
      } else {
        skippedCountries.push({ countryId: c.id, countryName: c.name, reason: check.reason });
      }
    }

    if (eligibleCountries.length === 0) {
      return { ok: false, error: '⛔ هیچ کشور فعال و دارای گروه متصل در سیستم وجود ندارد.' };
    }

    const { perCountry } = calculateGroupWeeklyProduction(eligibleCountries);
    const actionableCountries = perCountry.filter((entry) => {
      if (entry.upgradesApplied <= 0 || entry.totalUnitsProduced <= 0) {
        skippedCountries.push({
          countryId: entry.country.id,
          countryName: entry.country.name,
          reason: 'سطح تمام ساختمان‌ها صفر است',
        });
        return false;
      }
      return true;
    });

    if (actionableCountries.length === 0) {
      return {
        ok: false,
        error: '⚠️ هیچ ساختمانی با سطح فعال در کشورهای واجد شرایط برای تولید هفتگی وجود ندارد.',
      };
    }

    const colonizationNotes: string[] = [];
    const countryPrivateColonizationNotesMap = new Map<string, string[]>();
    const actualTotals: Partial<Record<UpgradeResourceKey, number>> = {};
    const succeededEntries: CountryWeeklyProductionEntry[] = [];
    const failedCountries: Array<{ countryId: string; countryName: string; error: string }> = [];

    // Apply globally to every eligible country independently using its own DB records
    for (const item of actionableCountries) {
      try {
        for (const [resKey, amt] of Object.entries(item.gains) as Array<[UpgradeResourceKey, number]>) {
          if (amt <= 0) continue;
          const ag = (db.colonizations ?? []).find((a) => {
            if (a.status !== 'active' || a.targetCountryId !== item.country.id) return false;
            if (a.lastProcessedCycleKey === cycleKey) return false;
            const meta = getColonizationCategoryMeta(a.categoryKey);
            return meta?.resourceKey === resKey;
          });
          if (ag) {
            const spCountry = db.countries.find(
              (c) =>
                c.id === ag.superpowerCountryId &&
                isCountryEligibleForWeeklyUpgrade(c).ok &&
                c.isSuperpower,
            );
            if (spCountry) {
              const totalInt = Math.floor(amt);
              const rawSpShare = Math.round((totalInt * ag.superpowerSharePercent) / 100);
              const spShare = Math.max(0, Math.min(totalInt, rawSpShare));
              const tgtShare = totalInt - spShare;
              if (spShare > 0) addCountryResourceAmount(spCountry, resKey, spShare);
              if (tgtShare > 0) addCountryResourceAmount(item.country, resKey, tgtShare);
              ag.lastProcessedCycleKey = cycleKey;
              ag.lastSuperpowerAmount = spShare;
              ag.lastTargetAmount = tgtShare;
              actualTotals[resKey] = (actualTotals[resKey] ?? 0) + totalInt;
              const catMeta = getColonizationCategoryMeta(ag.categoryKey);
              const noteLine = `• ${catMeta?.emoji ?? '📦'} <b>${escapeHtml(catMeta?.label ?? ag.categoryKey)}</b> (${escapeHtml(item.country.name)} ⬅️ ${escapeHtml(spCountry.name)}): <b>+${formatNumber(spShare)}</b> (${ag.superpowerSharePercent}%) | ${escapeHtml(item.country.name)}: <b>+${formatNumber(tgtShare)}</b> (${ag.targetSharePercent}%)`;
              colonizationNotes.push(noteLine);
              // Private per-country note (never displays another country's details in this country's group)
              const targetNote = `• ${catMeta?.emoji ?? '📦'} <b>${escapeHtml(catMeta?.label ?? ag.categoryKey)}</b>: سهم خالص شما (<b>${ag.targetSharePercent}%</b>): <code>+${formatNumber(tgtShare)}</code>`;
              const existingTgtNotes = countryPrivateColonizationNotesMap.get(item.country.id) ?? [];
              existingTgtNotes.push(targetNote);
              countryPrivateColonizationNotesMap.set(item.country.id, existingTgtNotes);
              const spNote = `• ${catMeta?.emoji ?? '📦'} <b>${escapeHtml(catMeta?.label ?? ag.categoryKey)}</b>: سهم درآمد استعماری (<b>${ag.superpowerSharePercent}%</b>): <code>+${formatNumber(spShare)}</code>`;
              const existingSpNotes = countryPrivateColonizationNotesMap.get(spCountry.id) ?? [];
              existingSpNotes.push(spNote);
              countryPrivateColonizationNotesMap.set(spCountry.id, existingSpNotes);
              continue;
            }
          }
          addCountryResourceAmount(item.country, resKey, amt);
          actualTotals[resKey] = (actualTotals[resKey] ?? 0) + amt;
        }
        succeededEntries.push(item);
      } catch (err) {
        failedCountries.push({
          countryId: item.country.id,
          countryName: item.country.name,
          error: err instanceof Error ? err.message : 'خطای نامشخص',
        });
      }
    }

    if (succeededEntries.length === 0) {
      return { ok: false, error: '⛔ اجرای آپ هفتگی برای هیچ کشوری تکمیل نشد و کول‌داون فعال نگردید.' };
    }

    const upgradedCountriesCount = succeededEntries.length;
    const totalUpgradesApplied = succeededEntries.reduce((sum, e) => sum + e.upgradesApplied, 0);
    const totalLevelsProcessed = succeededEntries.reduce((sum, e) => sum + e.levelsProcessed, 0);
    const totalUnitsProduced = succeededEntries.reduce((sum, e) => sum + e.totalUnitsProduced, 0);
    const nowIso = new Date(nowMs).toISOString();

    // Prepare independent per-country Telegram notification deliveries for ALL active connected countries
    const succeededById = new Map(succeededEntries.map((e) => [e.country.id, e]));
    const failedCountryIds = new Set(failedCountries.map((f) => f.countryId));
    const notificationDeliveries: WeeklyUpgradeNotificationDelivery[] = [];
    for (const perEntry of perCountry) {
      if (failedCountryIds.has(perEntry.country.id)) continue;
      const entry = succeededById.get(perEntry.country.id) ?? perEntry;
      const targetGroupId = entry.country.groupId;
      if (typeof targetGroupId === 'number' && Number.isSafeInteger(targetGroupId) && targetGroupId < 0) {
        notificationDeliveries.push({
          countryId: entry.country.id,
          countryName: entry.country.name,
          groupId: targetGroupId,
          reportHtml: formatCountryWeeklyUpgradeReportHtml(
            entry,
            weekLabel,
            countryPrivateColonizationNotesMap.get(entry.country.id),
          ),
          status: 'pending',
          attempts: 0,
        });
      }
    }

    const record: WeeklyProductionRecord = {
      id: `wk_${nowMs.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
      cycleKey,
      weekLabel,
      chatId,
      countryIds: succeededEntries.map((e) => e.country.id),
      countryNames: succeededEntries.map((e) => e.country.name),
      totals: actualTotals,
      upgradedCountriesCount,
      totalUpgradesApplied,
      totalLevelsProcessed,
      totalUnitsProduced,
      skippedCountries,
      failedCountries,
      notificationDeliveries,
      executedBy: actorUserId,
      executedAt: nowIso,
    };

    if (!Array.isArray(db.weeklyProductionLogs)) db.weeklyProductionLogs = [];
    db.weeklyProductionLogs.unshift(record);
    if (db.weeklyProductionLogs.length > 200) {
      db.weeklyProductionLogs = db.weeklyProductionLogs.slice(0, 200);
    }
    if (!db.processedWeeklyCycles) db.processedWeeklyCycles = {};
    db.processedWeeklyCycles[cycleKey] = record.id;

    // Activate global 72-hour cooldown ONLY after successful execution
    db.settings.lastGlobalUpgradeAt = nowIso;
    db.settings.globalUpgradeCooldownUntil = new Date(nowMs + GLOBAL_UPGRADE_COOLDOWN_MS).toISOString();

    saveDatabase(db);
    const reportMessages = formatWeeklyProductionReportMessages(
      actualTotals,
      succeededEntries,
      weekLabel,
      colonizationNotes,
      {
        upgradedCountriesCount,
        totalUpgradesApplied,
        totalLevelsProcessed,
        totalUnitsProduced,
        skippedCount: skippedCountries.length,
        failedCount: failedCountries.length,
      },
    );
    return {
      ok: true,
      record,
      reportHtml: reportMessages.join('\n\n'),
      reportMessages,
      notificationDeliveries,
    };
  } finally {
    globalUpgradeExecutionInFlight = false;
  }
}

function buildGroupAdjustHomeKeyboard(panelOwnerId: number): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  return [
    [
      { text: '💰 بودجه و اقتصاد', callback_data: `${p}:adj_sub:econ` },
      { text: '⛽️ منابع استراتژیک', callback_data: `${p}:adj_sub:res` },
    ],
    [
      { text: '🚀 موشک‌ها و ارتش', callback_data: `${p}:adj_sub:mil` },
      { text: '📊 شاخص‌های رول (۰ تا ۱۰۰)', callback_data: `${p}:adj_sub:stats` },
    ],
    [
      { text: '🏙 ویرایش ۳ شهر و جمعیت', callback_data: `${p}:adj_sub:cities` },
      { text: '🏗 ویرایش لول ساختمان‌ها', callback_data: `${p}:adj_sub:bldg` },
    ],
    [{ text: '🔙 بازگشت به پنل گروه', callback_data: `${p}:home` }],
  ];
}

function buildGroupAdjustSubKeyboard(
  country: Country,
  panelOwnerId: number,
  sub: string,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  if (sub === 'econ') {
    return [
      [
        { text: `💰 خزانه (${formatNumber(country.economy.treasury)})`, callback_data: `${p}:adj_cedit:treasury` },
        { text: `💎 الماس (${formatNumber(country.economy.diamonds)})`, callback_data: `${p}:adj_cedit:diamonds` },
      ],
      [
        { text: `📈 سود اقتصادی (${formatNumber(country.economy.economicProfit)})`, callback_data: `${p}:adj_cedit:economicProfit` },
        { text: `✈️ سود گردشگری (${formatNumber(country.economy.tourismProfit)})`, callback_data: `${p}:adj_cedit:tourismProfit` },
      ],
      [{ text: `👷 نیروی کار (${formatNumber(country.economy.workforce)})`, callback_data: `${p}:adj_cedit:workforce` }],
      [{ text: '🔙 بازگشت به تنظیم دارایی', callback_data: `${p}:adjust` }],
    ];
  }
  if (sub === 'res') {
    return [
      [
        { text: `⛽️ بنزین (${formatNumber(country.resources.gasoline)})`, callback_data: `${p}:adj_cedit:gasoline` },
        { text: `🛢 گازوئیل (${formatNumber(country.resources.diesel)})`, callback_data: `${p}:adj_cedit:diesel` },
      ],
      [
        { text: `⚙️ فولاد (${formatNumber(country.resources.steel)})`, callback_data: `${p}:adj_cedit:steel` },
        { text: `⛓ آهن (${formatNumber(country.resources.iron)})`, callback_data: `${p}:adj_cedit:iron` },
      ],
      [
        { text: `☢️ اورانیوم (${formatNumber(country.resources.uranium)})`, callback_data: `${p}:adj_cedit:uranium` },
        { text: `🌾 غذا (${formatNumber(country.resources.food)})`, callback_data: `${p}:adj_cedit:food` },
      ],
      [{ text: '🔙 بازگشت به تنظیم دارایی', callback_data: `${p}:adjust` }],
    ];
  }
  if (sub === 'stats') {
    return [
      [
        { text: `🔬 تکنولوژی (${country.stats.technology}/100)`, callback_data: `${p}:adj_cedit:technology` },
        { text: `🛡 امنیت (${country.stats.security}/100)`, callback_data: `${p}:adj_cedit:security` },
      ],
      [
        { text: `🏥 بهداشت (${country.stats.health}%)`, callback_data: `${p}:adj_cedit:health` },
        { text: `📉 بیکاری (${country.stats.unemployment}%)`, callback_data: `${p}:adj_cedit:unemployment` },
      ],
      [{ text: `❤️ رفاه عمومی (${country.stats.welfare}/100)`, callback_data: `${p}:adj_cedit:welfare` }],
      [{ text: '🔙 بازگشت به تنظیم دارایی', callback_data: `${p}:adjust` }],
    ];
  }
  if (sub === 'cities') {
    return [
      ...country.cities.map((city, idx) => [
        { text: `✏️ نام ${city.name}`, callback_data: `${p}:adj_city:${idx}:name` },
        { text: `👥 جمعیت (${formatNumber(city.population)})`, callback_data: `${p}:adj_city:${idx}:pop` },
      ]),
      [{ text: '🔙 بازگشت به تنظیم دارایی', callback_data: `${p}:adjust` }],
    ];
  }
  if (sub === 'bldg') {
    const rows: InlineKeyboard = [];
    for (let i = 0; i < BUILDING_PRODUCTION_TABLE.length; i += 2) {
      const pair = [BUILDING_PRODUCTION_TABLE[i], BUILDING_PRODUCTION_TABLE[i + 1]]
        .filter(Boolean)
        .map((spec) => ({
          text: `${spec.resourceEmoji} ${spec.buildingLabel} (L${country.buildings[spec.buildingKey].level})`,
          callback_data: `${p}:adj_cedit:bld_${spec.buildingKey}`,
        }));
      rows.push(pair);
    }
    rows.push([{ text: '🔙 بازگشت به تنظیم دارایی', callback_data: `${p}:adjust` }]);
    return rows;
  }
  return [
    [
      { text: `🪖 پیاده نظام (${formatNumber(country.military.infantry)})`, callback_data: `${p}:adj_cedit:infantry` },
      { text: `💻 مهندس سایبری (${formatNumber(country.military.cyberEngineers)})`, callback_data: `${p}:adj_cedit:cyberEngineers` },
    ],
    [
      { text: `✈️ جنگنده (${formatNumber(country.military.fighters)})`, callback_data: `${p}:adj_cedit:fighters` },
      { text: `💣 بمب‌افکن (${formatNumber(country.military.bombers)})`, callback_data: `${p}:adj_cedit:bombers` },
    ],
    [
      { text: `🛸 B-2 (${formatNumber(country.military.b2Bombers)})`, callback_data: `${p}:adj_cedit:b2Bombers` },
      { text: `🚁 بالگرد (${formatNumber(country.military.attackHelis)})`, callback_data: `${p}:adj_cedit:attackHelis` },
    ],
    [
      { text: `🐝 پهپاد (${formatNumber(country.military.suicideDrones)})`, callback_data: `${p}:adj_cedit:suicideDrones` },
      { text: `🖥 سایبری (${formatNumber(getCyberEspionageUses(country))})`, callback_data: `${p}:adj_cedit:cyberEspionageUses` },
    ],
    [
      { text: `🧨 راکت (${formatNumber(country.military.rockets)})`, callback_data: `${p}:adj_cedit:rockets` },
      { text: `🚀 کروز (${formatNumber(country.military.cruiseMissiles)})`, callback_data: `${p}:adj_cedit:cruiseMissiles` },
    ],
    [
      { text: `☣️ شیمیایی (${formatNumber(country.military.chemicalMissiles)})`, callback_data: `${p}:adj_cedit:chemicalMissiles` },
      { text: `💣 خوشه‌ای (${formatNumber(country.military.clusterMissiles)})`, callback_data: `${p}:adj_cedit:clusterMissiles` },
    ],
    [
      { text: `🚀 بالستیک (${formatNumber(country.military.ballisticMissiles)})`, callback_data: `${p}:adj_cedit:ballisticMissiles` },
      { text: `🛰 قاره‌پیما (${formatNumber(country.military.icbmMissiles)})`, callback_data: `${p}:adj_cedit:icbmMissiles` },
    ],
    [
      { text: `☢️ هسته‌ای (${formatNumber(country.military.nuclearMissiles)})`, callback_data: `${p}:adj_cedit:nuclearMissiles` },
      { text: `⚡ موشک EMP (${formatNumber(country.military.empMissiles)})`, callback_data: `${p}:adj_cedit:empMissiles` },
    ],
    [
      { text: `🔥 هایپرسونیک (${formatNumber(country.military.hypersonicMissiles)})`, callback_data: `${p}:adj_cedit:hypersonicMissiles` },
      { text: `🛡 گنبد آهنین (${formatNumber(country.military.ironDome)})`, callback_data: `${p}:adj_cedit:ironDome` },
    ],
    [
      { text: `🔰 آستر (${country.military.aster})`, callback_data: `${p}:adj_cedit:aster` },
      { text: `⚡ پدافند EMP (${country.military.empDefense})`, callback_data: `${p}:adj_cedit:empDefense` },
    ],
    [
      { text: `🎯 ضدهوایی (${country.military.antiAir})`, callback_data: `${p}:adj_cedit:antiAir` },
      { text: `🚜 تانک (${country.military.tanks})`, callback_data: `${p}:adj_cedit:tanks` },
    ],
    [
      { text: `💣 توپخانه (${formatNumber(country.military.artillery)})`, callback_data: `${p}:adj_cedit:artillery` },
      { text: `🛻 وانت تویوتا (${formatNumber(country.military.toyotaTrucks)})`, callback_data: `${p}:adj_cedit:toyotaTrucks` },
    ],
    [
      { text: `🚢 ناو جنگی (${formatNumber(country.military.warships)})`, callback_data: `${p}:adj_cedit:warships` },
      { text: `🛫 ناو هواپیمابر (${formatNumber(country.military.aircraftCarriers)})`, callback_data: `${p}:adj_cedit:aircraftCarriers` },
    ],
    [
      { text: `🚤 قایق نظامی (${formatNumber(country.military.patrolBoats)})`, callback_data: `${p}:adj_cedit:patrolBoats` },
      { text: `🛳 کشتی باربری (${formatNumber(country.military.cargoShips)})`, callback_data: `${p}:adj_cedit:cargoShips` },
    ],
    [{ text: '🔙 بازگشت به تنظیم دارایی', callback_data: `${p}:adjust` }],
  ];
}

export function buildStatementChannelKeyboard(statementId: string): InlineKeyboard {
  return [
    [
      { text: '🗑 حذف پست', callback_data: `stmt:del:${statementId}` },
    ],
  ];
}

export function registerChannelAnnouncement(
  db: WopDatabase,
  params: {
    channelId: string;
    renderedHtml: string;
    plainText: string;
    authorId: number;
    authorName: string;
    countryId?: string;
    countryName?: string;
    photoFileId?: string | null;
  },
): { id: string; replyMarkup: InlineKeyboard } {
  const id = `st_${Date.now().toString(36)}${Math.floor(Math.random() * 100)}`;
  db.statements.unshift({
    id,
    countryId: params.countryId ?? 'system',
    countryName: params.countryName ?? 'WOP Bot',
    authorId: params.authorId,
    authorName: params.authorName,
    authorRank: params.countryId ? 'leader' : 'owner',
    text: params.plainText,
    renderedHtml: params.renderedHtml,
    photoFileId: params.photoFileId ?? null,
    likes: [],
    channelId: params.channelId,
    publishedAt: new Date().toISOString(),
  });
  return { id, replyMarkup: buildStatementChannelKeyboard(id) };
}

function sanitizeTelegramSupportUrl(supportId: string | null | undefined): string | null {
  if (!supportId) return null;
  const trimmed = supportId.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('@')) {
    const uname = trimmed.slice(1).trim();
    if (/^[A-Za-z0-9_]{3,64}$/.test(uname)) {
      return `https://t.me/${uname}`;
    }
    return null;
  }
  if (/^[A-Za-z0-9_]{3,64}$/.test(trimmed) && !/^\d+$/.test(trimmed)) {
    return `https://t.me/${trimmed}`;
  }
  if (/^\d{5,20}$/.test(trimmed)) {
    return `tg://user?id=${trimmed}`;
  }
  return null;
}

function buildSupportInlineButton(supportId: string | null | undefined): InlineButton {
  const url = sanitizeTelegramSupportUrl(supportId);
  if (url) {
    return { text: '📞 ارتباط با پشتیبانی', url };
  }
  return { text: '📞 ارتباط با پشتیبانی', callback_data: 'shop:support_info' };
}

function buildPaymentDebugNoticeAction(db: WopDatabase, text: string): BotAction[] {
  if (!db.settings.paymentDebugChannelId) return [];
  return [{
    type: 'sendMessage',
    chatId: db.settings.paymentDebugChannelId,
    parseMode: 'HTML',
    text,
  }];
}

function createShopOrderRecord(
  db: WopDatabase,
  country: Country,
  buyer: IncomingTelegramUser,
  pkg: ShopPackage,
): ShopOrder {
  const order: ShopOrder = {
    id: `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    countryId: country.id,
    countryName: country.name,
    buyerId: buyer.id,
    buyerName: getFullName(buyer),
    packageId: pkg.id,
    diamonds: pkg.diamonds,
    priceToman: pkg.priceToman,
    status: 'awaiting_confirm',
    createdAt: new Date().toISOString(),
  };
  db.shopOrders.unshift(order);
  if (db.shopOrders.length > 200) {
    db.shopOrders = db.shopOrders.slice(0, 200);
  }
  return order;
}

function buildGroupShopText(country: Country): string {
  return [
    `💎 <b>فروشگاه الماس کشور ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `💰 <b>موجودی الماس فعلی:</b> <code>${formatNumber(country.economy.diamonds)}</code> 💎`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>برای خرید، بسته مورد نظر خود را انتخاب کنید تا وارد پی‌وی ربات شوید:</b>',
  ].join('\n');
}

function buildGroupShopKeyboard(
  db: WopDatabase,
  country: Country,
  panelOwnerId: number,
): InlineKeyboard {
  const botUsername = getLiveBotUsername();
  const rows: InlineKeyboard = db.shopPackages.map((pkg) => {
    const label = `💎 ${formatNumber(pkg.diamonds)} الماس  —  ${formatNumber(pkg.priceToman)} تومان`;
    if (botUsername) {
      return [{
        text: label,
        url: `https://t.me/${botUsername}?start=shop_${country.id}_${pkg.id}`,
      }];
    }
    return [{
      text: label,
      callback_data: `grp:${panelOwnerId}:shop_buy:${pkg.id}`,
    }];
  });
  rows.push([{ text: '🔙 بازگشت به پنل کشور', callback_data: `grp:${panelOwnerId}:home` }]);
  return rows;
}

function buildPvShopConfirmText(order: ShopOrder): string {
  return [
    '💎 <b>تایید خرید از فروشگاه WOP</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `👑 <b>لیدر ${escapeHtml(order.buyerName)}</b> آیا از خرید <b>💎 ${formatNumber(order.diamonds)} الماس</b> اطمینان دارید؟`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🌍 <b>کشور مقصد:</b> <b>${escapeHtml(order.countryName)}</b>`,
    `💳 <b>مبلغ قابل پرداخت:</b> <b>${formatNumber(order.priceToman)} تومان</b>`,
  ].join('\n');
}

function buildPvShopConfirmKeyboard(orderId: string): InlineKeyboard {
  return [
    [
      { text: '✅ تایید خرید', callback_data: `shop:confirm:${orderId}` },
      { text: '❌ لغو', callback_data: `shop:cancel:${orderId}` },
    ],
  ];
}

function buildPvCardText(db: WopDatabase, order: ShopOrder): string {
  return [
    '💳 <b>اطلاعات واریز کارت‌به‌کارت</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `💎 <b>بسته انتخابی:</b> <b>${formatNumber(order.diamonds)} الماس</b> (کشور ${escapeHtml(order.countryName)})`,
    `💰 <b>مبلغ دقیق واریز:</b> <b>${formatNumber(order.priceToman)} تومان</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `💳 <b>شماره کارت:</b> <code>${escapeHtml(db.settings.paymentCardNumber)}</code>`,
    `👤 <b>به نام:</b> <b>${escapeHtml(db.settings.paymentCardHolder)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>پس از انتقال وجه، دکمه «✅ واریز کردم» را بزنید و رسید پرداخت را ارسال کنید:</b>',
  ].join('\n');
}

function buildPvCardKeyboard(orderId: string): InlineKeyboard {
  return [
    [{ text: '✅ واریز کردم', callback_data: `shop:paid:${orderId}` }],
    [{ text: '❌ لغو', callback_data: `shop:cancel:${orderId}` }],
  ];
}

function buildPaymentDebugOrderText(order: ShopOrder, statusBadge: string): string {
  const lines = [
    '🧾 <b>گزارش پرداخت فروشگاه (Payment Debug)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🔖 <b>کد سفارش:</b> <code>${escapeHtml(order.id)}</code>`,
    `🌍 <b>کشور:</b> <b>${escapeHtml(order.countryName)}</b>`,
    `👑 <b>لیدر خریدار:</b> <b>${escapeHtml(order.buyerName)}</b> (<code>${order.buyerId}</code>)`,
    `💎 <b>مقدار الماس:</b> <b>${formatNumber(order.diamonds)} الماس</b>`,
    `💳 <b>مبلغ پرداختی:</b> <b>${formatNumber(order.priceToman)} تومان</b>`,
  ];
  if (order.receiptText) {
    lines.push(`📝 <b>متن / کد پیگیری رسید:</b> <code>${escapeHtml(order.receiptText)}</code>`);
  }
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  lines.push(`📌 <b>وضعیت:</b> <b>${escapeHtml(statusBadge)}</b>`);
  return lines.join('\n');
}

function buildPaymentDebugOrderKeyboard(orderId: string): InlineKeyboard {
  return [
    [
      { text: '✅ تایید', callback_data: `paydbg:approve:${orderId}` },
      { text: '❌ رد', callback_data: `paydbg:reject:${orderId}` },
    ],
  ];
}

function buildOwnerShopConfigText(db: WopDatabase): string {
  const dbgCh = db.settings.paymentDebugChannelId
    ? formatReadableChannelLink(db.settings.paymentDebugChannelId)
    : '<b>تنظیم نشده</b>';
  const supId = db.settings.supportId
    ? formatReadableChannelLink(db.settings.supportId)
    : '<b>تنظیم نشده</b>';

  return [
    '🛒 <b>تنظیمات شاپ الماس و Payment Debugs</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🧾 <b>چنل Payment Debugs:</b> ${dbgCh}`,
    `📞 <b>آیدی پشتیبانی:</b> ${supId}`,
    `💳 <b>شماره کارت:</b> <code>${escapeHtml(db.settings.paymentCardNumber)}</code>`,
    `👤 <b>صاحب کارت:</b> <b>${escapeHtml(db.settings.paymentCardHolder)}</b>`,
    `💎 <b>تعداد پکیج‌های فعال:</b> <b>${formatNumber(db.shopPackages.length)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>گزینه مورد نظر را انتخاب کنید:</b>',
  ].join('\n');
}

function buildOwnerShopConfigKeyboard(): InlineKeyboard {
  return [
    [{ text: '🧾 تنظیم چنل Payment Debugs', callback_data: 'own:set_paydbg_ch' }],
    [
      { text: '📞 تنظیم آیدی پشتیبانی', callback_data: 'own:set_support_id' },
      { text: '💳 تنظیم کارت بانکی', callback_data: 'own:set_card' },
    ],
    [{ text: '💎 مدیریت پکیج‌ها و قیمت الماس', callback_data: 'own:shop_pkgs' }],
    [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
  ];
}

function buildOwnerShopPackagesText(db: WopDatabase): string {
  const lines = db.shopPackages.map(
    (pkg, i) => `${i + 1}. 💎 <b>${formatNumber(pkg.diamonds)} الماس</b> — <b>${formatNumber(pkg.priceToman)} تومان</b>`,
  );
  return [
    '💎 <b>مدیریت پکیج‌ها و قیمت‌های فروشگاه</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    lines.length > 0 ? lines.join('\n') : 'پکیجی ثبت نشده است.',
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>برای تغییر قیمت روی پکیج کلیک کنید یا پکیج جدید اضافه کنید:</b>',
  ].join('\n');
}

function buildOwnerShopPackagesKeyboard(db: WopDatabase): InlineKeyboard {
  const rows: InlineKeyboard = db.shopPackages.map((pkg) => [
    {
      text: `✏️ 💎 ${formatNumber(pkg.diamonds)} (${formatNumber(pkg.priceToman)} ت)`,
      callback_data: `own:shop_pkg_edit:${pkg.id}`,
    },
    {
      text: '🗑 حذف',
      callback_data: `own:shop_pkg_del:${pkg.id}`,
    },
  ]);
  rows.push([{ text: '➕ افزودن پکیج الماس جدید', callback_data: 'own:shop_pkg_add' }]);
  rows.push([{ text: '🔙 بازگشت به تنظیمات شاپ', callback_data: 'own:shop_cfg' }]);
  return rows;
}

function buildShopCancelGroupActions(
  db: WopDatabase,
  country: Country | undefined,
  from: IncomingTelegramUser,
): BotAction[] {
  const actions: BotAction[] = [];
  if (country && country.groupId !== null) {
    const rank = getGroupRankLabel(db, country, from.id);
    actions.push({
      type: 'sendMessage',
      chatId: country.groupId,
      parseMode: 'HTML',
      text: `❌ <b>پرداخت لغو شد.</b>\n━━━━━━━━━━━━━━━━━━━━\n${buildWopGroupPanelText(country, from, rank)}`,
      replyMarkup: buildWopGroupPanelKeyboard(country, rank, from.id),
      trackPanel: { ownerUserId: from.id },
    });
  }
  return actions;
}

export const PANEL_IDLE_TIMEOUT_MS = 120_000;

export const DEFAULT_LATEST_UPDATE_SUMMARY = [
  '• بسته شدن خودکار تمامی پنل‌های باز پس از ۱۲۰ ثانیه بدون فعالیت با پیام «پنل بسته شد»',
  '• افزوده شدن دکمه شیشه‌ای «❌ انصراف» در تمامی مراحل چندمرحله‌ای ربات به جای ارسال متنی',
  '• محدود شدن صدور بیانیه رسمی (📰 بیانیه) فقط به رهبر رسمی همان کشور',
  '• پشتیبانی دستور setleader هم با ریپلای روی پیام کاربر و هم با نوشتن آیدی عددی یا یوزرنیم جلوی دستور',
  '• راه‌اندازی «چنل آپدیت‌ها» با درج خودکار آیدی چنل در انتهای اطلاعیه و «چنل نیوز» برای گزارش زنده موشک‌ها، تجارت‌ها و بیانیه‌ها',
  '• رفع کامل نمایش لیست سفارش‌ها و خریدهای فروشگاه در پنل مالک',
].join('\n');

export function buildUpdateAnnouncementHtml(updatesChannelId: string, bodyText: string): string {
  const timeStr = new Date().toLocaleString('fa-IR', { timeZone: 'Asia/Tehran' });
  const chTrimmed = updatesChannelId.trim();
  return [
    '🆕 <b>اطلاعیه آپدیت جدید ربات WOP</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `<b>${escapeHtml(bodyText.trim())}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🕒 <b>تاریخ انتشار:</b> <b>${escapeHtml(timeStr)}</b>`,
    `📢 <b>چنل آپدیت‌ها:</b> ${formatReadableChannelLink(chTrimmed)}`,
  ].join('\n');
}

function buildEventsChannelAction(
  db: WopDatabase,
  text: string,
  skipIfSameAs?: string | number | null,
  extra?: { replyMarkup?: InlineKeyboard; photoFileId?: string | null; photoAssetPath?: string | null },
): BotAction[] {
  const evCh = db.settings.eventsChannelId?.trim();
  if (!evCh) return [];
  if (skipIfSameAs !== undefined && skipIfSameAs !== null && String(skipIfSameAs).trim() === evCh) {
    return [];
  }
  if (extra?.photoFileId || extra?.photoAssetPath) {
    return [{
      type: 'sendPhoto',
      chatId: evCh,
      ...(extra.photoFileId ? { photoFileId: extra.photoFileId } : {}),
      ...(extra.photoAssetPath ? { photoAssetPath: extra.photoAssetPath } : {}),
      parseMode: 'HTML',
      text,
      replyMarkup: extra.replyMarkup,
    }];
  }
  return [{
    type: 'sendMessage',
    chatId: evCh,
    parseMode: 'HTML',
    text,
    replyMarkup: extra?.replyMarkup,
  }];
}

const CLOSED_PANEL_DELETE_DELAY_MS = 30_000;

function scheduleClosedPanelDeletion(
  db: WopDatabase,
  chatId: number | string,
  messageId: number | undefined,
  delayMs = CLOSED_PANEL_DELETE_DELAY_MS,
): void {
  if (!messageId || !Number.isFinite(messageId) || messageId <= 0) return;
  if (!Array.isArray(db.scheduledPanelDeletions)) db.scheduledPanelDeletions = [];
  const exists = db.scheduledPanelDeletions.some(
    (d) => String(d.chatId) === String(chatId) && d.messageId === messageId,
  );
  if (exists) return;
  db.scheduledPanelDeletions.push({
    chatId,
    messageId,
    deleteAt: Date.now() + Math.max(1000, delayMs),
  });
}

function buildPanelClosedText(manual = false): string {
  return manual
    ? '🔒 <b>پنل بسته شد.</b>'
    : '🔒 <b>پنل بسته شد.</b>\n<i>به دلیل ۱۲۰ ثانیه بدون فعالیت، این پنل به‌طور خودکار بسته شد.</i>';
}

function isInteractivePanelCallback(data: string): boolean {
  if (data === 'common:close' || data === 'shop:support_info') return false;
  return (
    data.startsWith('grp:') ||
    data.startsWith('own:') ||
    data.startsWith('adm:') ||
    data.startsWith('upgedit:') ||
    data.startsWith('mktedit:') ||
    data.startsWith('mslpwr:') ||
    data.startsWith('fbasecfg:') ||
    data.startsWith('trdcfg:') ||
    data.startsWith('devcfg:') ||
    data.startsWith('maingrp:') ||
    data.startsWith('ta:') ||
    data.startsWith('shop:')
  );
}

export function registerActivePanel(
  chatId: number | string,
  messageId: number,
  ownerUserId: number,
  clear = false,
  isPhoto = false,
): void {
  if (!Number.isFinite(messageId) || messageId <= 0) return;
  const db = loadDatabase();
  if (!db.activePanels) db.activePanels = {};
  const key = `${chatId}:${messageId}`;
  if (clear) {
    if (db.activePanels[key]) {
      delete db.activePanels[key];
      scheduleDatabaseFlush(db, 1000);
    }
    return;
  }
  db.activePanels[key] = {
    chatId,
    messageId,
    ownerUserId,
    isPhoto: isPhoto || Boolean(db.activePanels[key]?.isPhoto),
    expiresAt: Date.now() + PANEL_IDLE_TIMEOUT_MS,
  };
  scheduleDatabaseFlush(db, 1000);
}

export function runExpiredPanelSweep(nowMs = Date.now()): BotAction[] {
  const db = loadDatabase();
  const panels = db.activePanels;
  if (!panels) return [];

  const expiredKeys = Object.keys(panels).filter((k) => {
    const rec = panels[k];
    return rec && Number.isFinite(rec.expiresAt) && nowMs >= rec.expiresAt;
  });
  if (expiredKeys.length === 0) return [];

  const actions: BotAction[] = [];
  for (const key of expiredKeys) {
    const rec = panels[key];
    delete panels[key];
    scheduleClosedPanelDeletion(db, rec.chatId, rec.messageId);
    // Preserve active multi-step conversation sessions (awaiting_*) until explicitly completed or canceled
    actions.push({
      type: rec.isPhoto ? 'editMessageCaption' : 'editMessageText',
      chatId: rec.chatId,
      messageId: rec.messageId,
      parseMode: 'HTML',
      text: buildPanelClosedText(false),
      replyMarkup: [],
      trackPanel: { ownerUserId: rec.ownerUserId, clear: true },
    });
  }
  scheduleDatabaseFlush(db, 1000);
  return actions;
}

export function runScheduledPanelDeletionSweep(nowMs = Date.now()): BotAction[] {
  const db = loadDatabase();
  const queue = db.scheduledPanelDeletions;
  if (!Array.isArray(queue) || queue.length === 0) return [];

  const due = queue.filter((item) => item && Number.isFinite(item.deleteAt) && nowMs >= item.deleteAt);
  if (due.length === 0) return [];

  db.scheduledPanelDeletions = queue.filter(
    (item) => !(item && Number.isFinite(item.deleteAt) && nowMs >= item.deleteAt),
  );
  scheduleDatabaseFlush(db, 1000);

  return due.map((item) => ({
    type: 'deleteMessage',
    chatId: item.chatId,
    messageId: item.messageId,
  }));
}

function formatChangelogItemsBody(entry: ChangelogRecord): string {
  const header = `📌 ${entry.title}${entry.version ? ` (${entry.version})` : ''}`;
  const bullets = entry.changes.map((item) => `• ${item}`).join('\n');
  return [header, bullets].filter(Boolean).join('\n');
}

export function collectPendingOwnerChangelogActions(): BotAction[] {
  const db = loadDatabase();
  const list = Array.isArray(db.changelogs) ? db.changelogs : [];
  const owners = getOwnerIds();
  if (list.length === 0 || owners.length === 0) return [];

  const actions: BotAction[] = [];
  let updated = false;

  for (const entry of list) {
    if (!entry) continue;
    const notified = Array.isArray(entry.notifiedOwnerIds) ? entry.notifiedOwnerIds : [];
    const pendingOwners = owners.filter((oid) => !notified.includes(oid));
    if (pendingOwners.length === 0) continue;

    entry.notifiedOwnerIds = Array.from(new Set([...notified, ...pendingOwners]));
    updated = true;
    const bodyHtml = [
      `🆕 <b>گزارش تغییرات جدید ربات آماده انتشار است:</b>`,
      '━━━━━━━━━━━━━━━━━━━━',
      `<b>${escapeHtml(entry.title)}</b>${entry.version ? ` (<code>${escapeHtml(entry.version)}</code>)` : ''}`,
      ...entry.changes.map((it) => `• ${escapeHtml(it)}`),
      '━━━━━━━━━━━━━━━━━━━━',
      'از منوی «🆕 چنل آپدیت‌ها ⬅️ 🚀 انتشار گزارش آخرین آپدیت‌ها» در پنل مالک می‌توانید آن را منتشر کنید.',
    ].join('\n');
    for (const ownerId of pendingOwners) {
      actions.push({
        type: 'sendMessage',
        chatId: ownerId,
        parseMode: 'HTML',
        text: bodyHtml,
      });
    }
  }

  if (updated) {
    saveDatabase(db);
  }
  return actions;
}

function buildOwnerUpdatesConfigText(db: WopDatabase): string {
  const ch = db.settings.updatesChannelId
    ? formatReadableChannelLink(db.settings.updatesChannelId)
    : '<b>تنظیم نشده</b>';
  const logs = Array.isArray(db.changelogs) ? db.changelogs : [];
  const latest = logs[0];
  const latestLines: string[] = [];
  if (latest) {
    latestLines.push(
      `📌 <b>آخرین تغییرات:</b> <b>${escapeHtml(latest.title)}</b>${latest.version ? ` (<code>${escapeHtml(latest.version)}</code>)` : ''}`,
      `📤 <b>وضعیت انتشار:</b> ${latest.publishedAt ? '✅ منتشر شده' : '⏳ آماده انتشار در چنل'}`,
      ...latest.changes.map((it) => `• ${escapeHtml(it)}`),
    );
  } else {
    latestLines.push('<i>هیچ لیست تغییراتی ثبت نشده است.</i>');
  }
  const previousLines = logs
    .slice(1, 4)
    .map((p) => `▫️ ${escapeHtml(p.title)}`);

  return [
    '🆕 <b>مدیریت چنل آپدیت‌ها و تاریخچه تغییرات (Updates)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `📢 <b>چنل متصل‌شده فعلی:</b> ${ch}`,
    '━━━━━━━━━━━━━━━━━━━━',
    ...latestLines,
    ...(previousLines.length > 0 ? ['━━━━━━━━━━━━━━━━━━━━', '📜 <b>نسخه‌های قبلی:</b>', ...previousLines] : []),
  ].join('\n');
}

function buildOwnerUpdatesConfigKeyboard(): InlineKeyboard {
  return [
    [{ text: '🔗 تنظیم / تغییر چنل آپدیت‌ها', callback_data: 'own:set_updates_ch' }],
    [{ text: '📝 نوشتن و ارسال آپدیت جدید', callback_data: 'own:post_update' }],
    [{ text: '🚀 انتشار گزارش آخرین آپدیت‌ها', callback_data: 'own:post_latest_update' }],
    [{ text: '📜 تاریخچه تغییرات سیستم', callback_data: 'own:chg_history' }],
    [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
  ];
}

function buildOwnerEventsConfigText(db: WopDatabase): string {
  const newsRaw = db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim() || null;
  const ch = newsRaw ? formatReadableChannelLink(newsRaw) : '<b>تنظیم نشده</b>';
  return [
    '📡 <b>مدیریت چنل نیوز (بیانیه و رویدادها)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `📢 <b>چنل متصل فعلی:</b> ${ch}`,
    '',
    'بیانیه‌های رسمی، شلیک موشک‌ها، تجارت‌ها و لشکرکشی‌ها به‌صورت خودکار در این چنل منتشر می‌شوند.',
  ].join('\n');
}

function buildOwnerEventsConfigKeyboard(): InlineKeyboard {
  return [
    [{ text: '🔗 تنظیم / تغییر چنل نیوز', callback_data: 'own:set_events_ch' }],
    [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
  ];
}

function formatShopOrderStatusBadge(status: ShopOrder['status']): string {
  switch (status) {
    case 'approved':
      return '✅ تاییدشده';
    case 'pending_review':
      return '⏳ در انتظار تایید';
    case 'awaiting_receipt':
      return '🧾 در انتظار رسید';
    case 'awaiting_confirm':
      return '🕒 در انتظار تایید خرید';
    case 'rejected':
      return '❌ ردشده';
    case 'cancelled':
      return '🚫 لغوشده';
  }
}

function buildOwnerShopLogsText(db: WopDatabase): string {
  const orderIds = new Set(db.shopOrders.map((o) => o.id));
  const legacyOnly = db.shopPurchases.filter((p) => !orderIds.has(p.id));

  const combinedRows: Array<{
    sortTime: number;
    line: string;
    bucket: 'approved' | 'pending' | 'closed';
  }> = [];

  for (const o of db.shopOrders) {
    const bucket =
      o.status === 'approved'
        ? 'approved'
        : o.status === 'rejected' || o.status === 'cancelled'
          ? 'closed'
          : 'pending';
    combinedRows.push({
      sortTime: Date.parse(o.createdAt) || 0,
      bucket,
      line: `• [<code>${escapeHtml(o.id)}</code>] <b>${escapeHtml(o.countryName || 'نامشخص')}</b> | 💎 <b>${formatNumber(Number(o.diamonds) || 0)} الماس</b> | <code>${formatNumber(Number(o.priceToman) || 0)}</code> ت | ${formatShopOrderStatusBadge(o.status)} | 👤 ${escapeHtml(o.buyerName || 'کاربر')} (<code>${o.buyerId}</code>)`,
    });
  }

  for (const p of legacyOnly) {
    const legacyTitle = p.itemName || 'خرید فروشگاه';
    const legacyCost = Number(p.cost) || 0;
    combinedRows.push({
      sortTime: Date.parse(p.purchasedAt) || 0,
      bucket: 'approved',
      line: `• [<code>${escapeHtml(p.id)}</code>] <b>${escapeHtml(p.countryName || 'نامشخص')}</b> | 💎 ${escapeHtml(legacyTitle)} | <code>${formatNumber(legacyCost)}</code> ${p.currency === 'diamonds' ? 'الماس' : 'تومان'} | ✅ تاییدشده | 👤 ${escapeHtml(p.buyerName || 'کاربر')}`,
    });
  }

  combinedRows.sort((a, b) => b.sortTime - a.sortTime);

  const approvedCount = combinedRows.filter((r) => r.bucket === 'approved').length;
  const pendingCount = combinedRows.filter((r) => r.bucket === 'pending').length;
  const closedCount = combinedRows.filter((r) => r.bucket === 'closed').length;

  let body = '';
  if (combinedRows.length === 0) {
    body = '💎 هنوز هیچ سفارش یا خریدی در فروشگاه ثبت نشده است.';
  } else {
    const lines: string[] = [];
    for (let i = 0; i < Math.min(combinedRows.length, 15); i++) {
      const nextLine = `${i + 1}. ${combinedRows[i].line.slice(2)}`;
      if (lines.join('\n').length + nextLine.length > 3200) break;
      lines.push(nextLine);
    }
    body = lines.join('\n');
  }

  return [
    '💎 <b>لیست خریدها و سفارش‌های فروشگاه</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `📊 کل: <b>${formatNumber(combinedRows.length)}</b> | ✅ تاییدشده: <b>${formatNumber(approvedCount)}</b> | ⏳ در انتظار: <b>${formatNumber(pendingCount)}</b> | ❌ رد/لغو: <b>${formatNumber(closedCount)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    body,
  ].join('\n');
}

function formatMarketCostList(
  costs: Array<{ resource: UpgradeResourceKey; amount: number }>,
): string {
  if (costs.length === 0) return '<i>بدون هزینه فعال</i>';
  return costs.map((c) => `${RESOURCE_LABELS[c.resource]}: <b>${formatNumber(c.amount)}</b>`).join('  +  ');
}

function formatMarketRateNumber(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (Math.abs(n - Math.round(n)) < 0.005) {
    return formatNumber(Math.round(n));
  }
  return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function buildRatesText(db: WopDatabase, country: Country): string {
  const blocks = db.marketItems.map((item) => {
    const unitBuyRates = getMarketUnitBuyRates(item);
    const unitSell = getMarketUnitSellRate(item);
    const sellRes = item.sellResource ?? 'treasury';
    const buyStr =
      unitBuyRates.length > 0
        ? unitBuyRates
            .map((r) => `${RESOURCE_LABELS[r.resource]}: <b>${formatMarketRateNumber(r.unitRate)}</b>`)
            .join('  +  ')
        : '<i>بدون هزینه فعال</i>';
    const noteLine = item.lastSuggestionNote
      ? `\n📝 <i>${escapeHtml(item.lastSuggestionNote)}</i>`
      : '';
    return [
      '<blockquote>',
      `<b>${escapeHtml(item.label)}</b>  |  <b>${formatTrendBadge(item.trendPercent)}</b>`,
      '',
      `🛒 خرید (۱ واحد): ${buyStr}`,
      `💰 فروش (۱ واحد): <b>+${formatMarketRateNumber(unitSell.unitRate)}</b> ${RESOURCE_LABELS[sellRes]}`,
      ...(noteLine ? [noteLine.trimStart()] : []),
      '</blockquote>',
    ]
      .join('\n')
      .replace('<blockquote>\n', '<blockquote>')
      .replace('\n</blockquote>', '</blockquote>');
  });

  return [
    `📊 <b>نرخ لحظه‌ای منابع و نوسان بازار — ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    blocks.join('\n\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    '📈 <i>نوسان صعودی قیمت‌ها را افزایش و 📉 نوسان نزولی قیمت‌ها را کاهش می‌دهد.</i>',
  ].join('\n');
}

function buildRatesKeyboard(
  panelOwnerId: number,
  rank: 'leader' | 'admin' | 'normaluser',
): InlineKeyboard {
  const rows: InlineKeyboard = [];
  if (rank === 'leader') {
    rows.push([{ text: '🏛 رفتن به بازار آزاد (خرید و فروش)', callback_data: `grp:${panelOwnerId}:market` }]);
  } else if (isOwner(panelOwnerId)) {
    rows.push([{ text: '📈 تنظیم بازار و موجودی', callback_data: `mktedit:list:${panelOwnerId}:grp` }]);
  }
  rows.push([{ text: '🔙 بازگشت به پنل کشور', callback_data: `grp:${panelOwnerId}:home` }]);
  return rows;
}

function buildFreeMarketHubText(db: WopDatabase, country: Country): string {
  if (runMarketDailyResetForDb(db)) {
    saveDatabase(db);
  }
  const blocks = db.marketItems.map((item) => {
    const targetRes = getMarketItemTargetResource(item);
    const owned = getCountryResourceAmount(country, targetRes);
    const unitBuyRates = getMarketUnitBuyRates(item);
    const unitSell = getMarketUnitSellRate(item);
    const sellRes = item.sellResource ?? 'treasury';
    const rem = getMarketItemDailyRemaining(item);
    const limit = getMarketItemDailyLimit(item);
    const enabled = isMarketItemEnabled(item);
    const statusBadge = !enabled
      ? '⛔ غیرفعال'
      : rem <= 0
        ? '🔴 اتمام موجودی (SOLD OUT)'
        : `📦 موجودی بازار: <b>${formatNumber(rem)}</b> / ${formatNumber(limit)}`;
    const buyStr =
      unitBuyRates.length > 0
        ? unitBuyRates
            .map((r) => `${RESOURCE_LABELS[r.resource]}: <b>${formatMarketRateNumber(r.unitRate)}</b>`)
            .join(' + ')
        : '<i>ناموجود</i>';
    return [
      '<blockquote>',
      `<b>${escapeHtml(item.label)}</b>  |  <b>${formatTrendBadge(item.trendPercent)}</b>`,
      `🏦 دارایی شما: <b>${formatNumber(owned)}</b>  |  ${statusBadge}`,
      '',
      `🛒 خرید هر ۱ واحد: ${buyStr}`,
      `💰 فروش هر ۱ واحد: <b>+${formatMarketRateNumber(unitSell.unitRate)}</b> ${RESOURCE_LABELS[sellRes]}`,
      '</blockquote>',
    ]
      .join('\n')
      .replace('<blockquote>\n', '<blockquote>')
      .replace('\n</blockquote>', '</blockquote>');
  });

  return [
    `🏛 <b>بازار آزاد کشور ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `💰 <b>خزانه فعلی:</b> <code>${formatNumber(country.economy.treasury)}</code>`,
    '━━━━━━━━━━━━━━━━━━━━',
    blocks.join('\n\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>کالای مورد نظر را برای خرید یا فروش با تعداد دلخواه انتخاب کنید:</b>',
  ].join('\n');
}

function buildFreeMarketHubKeyboard(
  db: WopDatabase,
  panelOwnerId: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const rows: InlineKeyboard = [];
  for (let i = 0; i < db.marketItems.length; i += 2) {
    const pair = [db.marketItems[i], db.marketItems[i + 1]].filter(Boolean);
    rows.push(
      pair.map((item) => {
        const badge = !isMarketItemEnabled(item)
          ? '⛔ غیرفعال'
          : isMarketItemSoldOut(item)
            ? '🔴 اتمام موجودی'
            : item.trendPercent > 0
              ? `+${item.trendPercent}%`
              : item.trendPercent < 0
                ? `${item.trendPercent}%`
                : '۰٪';
        return {
          text: `${item.label} (${badge})`,
          callback_data: `${p}:mkt_item:${item.id}`,
        };
      }),
    );
  }
  rows.push([{ text: '📊 مشاهده جدول نرخ منابع', callback_data: `${p}:rates` }]);
  rows.push([{ text: '🔙 بازگشت به پنل کشور', callback_data: `${p}:home` }]);
  return rows;
}

function buildFreeMarketItemText(country: Country, item: MarketItemConfig): string {
  const targetRes = getMarketItemTargetResource(item);
  const owned = getCountryResourceAmount(country, targetRes);
  const unitBuyRates = getMarketUnitBuyRates(item);
  const unitSell = getMarketUnitSellRate(item);
  const sellRes = item.sellResource ?? 'treasury';
  const rem = getMarketItemDailyRemaining(item);
  const limit = getMarketItemDailyLimit(item);
  const sold = getMarketItemDailySold(item);
  const enabled = isMarketItemEnabled(item);

  const buyLines =
    unitBuyRates.length > 0
      ? unitBuyRates.map((c) => {
          const cur = getCountryResourceAmount(country, c.resource);
          const oneUnitCost = c.unitRate > 0 ? Math.max(1, Math.round(c.unitRate)) : 0;
          const ok = cur >= oneUnitCost;
          return `• ${RESOURCE_LABELS[c.resource]}: <b>${formatMarketRateNumber(c.unitRate)}</b> در هر واحد\n  موجودی شما: <b>${formatNumber(cur)}</b> ${ok ? '✅' : '⚠️ کمبود'}`;
        })
      : ['• <i>هیچ شرط خرید فعالی ثبت نشده است</i>'];

  const stockStatusLine = !enabled
    ? '⛔ وضعیت کالا: <b>غیرفعال (توقف موقت فروش)</b>'
    : rem <= 0
      ? `🔴 موجودی روزانه: <b>اتمام موجودی (SOLD OUT)</b> (۰ از ${formatNumber(limit)})`
      : `📦 موجودی باقی‌مانده بازار: <b>${formatNumber(rem)}</b> واحد (از ${formatNumber(limit)} | فروش امروز: ${formatNumber(sold)})`;

  const buyBlock = [
    '<blockquote>',
    '🛒 <b>بخش خرید از بازار</b>',
    '',
    ...buyLines,
    '</blockquote>',
  ]
    .join('\n')
    .replace('<blockquote>\n', '<blockquote>')
    .replace('\n</blockquote>', '</blockquote>');

  const sellBlock = [
    '<blockquote>',
    '💰 <b>بخش فروش به بازار</b>',
    '',
    `💵 قیمت فروش هر ۱ واحد: <b>+${formatMarketRateNumber(unitSell.unitRate)}</b> ${RESOURCE_LABELS[sellRes]}`,
    `📦 حداکثر قابل فروش از دارایی شما: <b>${formatNumber(owned)}</b> واحد`,
    '</blockquote>',
  ]
    .join('\n')
    .replace('<blockquote>\n', '<blockquote>')
    .replace('\n</blockquote>', '</blockquote>');

  return [
    `🏛 <b>معامله ${escapeHtml(item.label)} — ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    stockStatusLine,
    `📊 وضعیت نرخ بازار: <b>${formatTrendBadge(item.trendPercent)}</b>`,
    `🏦 دارایی فعلی شما: <b>${formatNumber(owned)}</b> واحد`,
    '━━━━━━━━━━━━━━━━━━━━',
    buyBlock,
    '',
    sellBlock,
    '━━━━━━━━━━━━━━━━━━━━',
    !enabled
      ? '<b>این کالا موقتاً توسط مالک غیرفعال شده است.</b>'
      : rem <= 0
        ? '<b>🔴 اتمام موجودی! تا زمان شارژ مجدد یا ریست روزانه امکان خرید وجود ندارد.</b>'
        : '<b>نوع معامله (🛒 خرید یا 💰 فروش) را انتخاب و سپس تعداد دلخواه را وارد کنید:</b>',
  ].join('\n');
}

function buildFreeMarketItemKeyboard(
  panelOwnerId: number,
  item: MarketItemConfig,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const enabled = isMarketItemEnabled(item);
  const soldOut = isMarketItemSoldOut(item);
  const actionRow: InlineButton[] = !enabled
    ? [{ text: '⛔ کالا غیرفعال است', callback_data: `${p}:mkt_soldout:${item.id}` }]
    : soldOut
      ? [
          { text: '🔴 اتمام موجودی (SOLD OUT)', callback_data: `${p}:mkt_soldout:${item.id}` },
          { text: '💰 فروش', callback_data: `${p}:mkt_custom:${item.id}:sell` },
        ]
      : [
          { text: '🛒 خرید', callback_data: `${p}:mkt_custom:${item.id}:buy` },
          { text: '💰 فروش', callback_data: `${p}:mkt_custom:${item.id}:sell` },
        ];
  return [
    actionRow,
    [
      { text: '📊 نرخ منابع', callback_data: `${p}:rates` },
      { text: '🔙 بازگشت به بازار', callback_data: `${p}:market` },
    ],
  ];
}

function executeMarketTrade(params: {
  db: WopDatabase;
  country: Country;
  item: MarketItemConfig;
  mode: 'buy' | 'sell';
  unitsQty: number;
  userId?: number;
}): string {
  const { db, country, item, mode, unitsQty, userId } = params;
  runMarketDailyResetForDb(db);

  if (!Number.isFinite(unitsQty) || !Number.isInteger(unitsQty) || unitsQty <= 0) {
    throw new Error('تعداد واردشده باید یک عدد صحیح بزرگتر از صفر باشد.');
  }
  if (unitsQty > 10_000_000) {
    throw new Error('حداکثر تعداد مجاز در هر معامله ۱۰,۰۰۰,۰۰۰ واحد است.');
  }
  if (!isMarketItemEnabled(item)) {
    throw new Error('⛔ این کالا در حال حاضر توسط مالک غیرفعال شده است.');
  }

  const targetRes = getMarketItemTargetResource(item);

  if (mode === 'buy') {
    const remainingBefore = getMarketItemDailyRemaining(item);
    if (remainingBefore <= 0) {
      throw new Error('🔴 اتمام موجودی! موجودی روزانه این کالا به پایان رسیده است (SOLD OUT).');
    }
    if (unitsQty > remainingBefore) {
      throw new Error(
        `⛔ تعداد درخواستی (${formatNumber(unitsQty)}) از موجودی باقی‌مانده بازار (${formatNumber(remainingBefore)} واحد) بیشتر است!`,
      );
    }

    const totalCosts = getMarketTotalBuyCosts(item, unitsQty);
    if (totalCosts.length === 0) {
      throw new Error('هیچ شرط فعالی برای خرید این کالا تعریف نشده است.');
    }
    const missing: string[] = [];
    for (const c of totalCosts) {
      const owned = getCountryResourceAmount(country, c.resource);
      if (owned < c.amount) {
        missing.push(`${RESOURCE_LABELS[c.resource]} (نیاز: ${formatNumber(c.amount)} | کمبود ${formatNumber(c.amount - owned)})`);
      }
    }
    if (missing.length > 0) {
      throw new Error(`موجودی کافی برای خرید ${formatNumber(unitsQty)} واحد نیست! ${missing.join(' | ')}`);
    }

    // Atomic deduction of country balance + daily inventory + credit item
    for (const c of totalCosts) {
      if (c.amount > 0) {
        addCountryResourceAmount(country, c.resource, -c.amount);
      }
    }
    addCountryResourceAmount(country, targetRes, unitsQty);
    const remainingAfter = Math.max(0, remainingBefore - unitsQty);
    item.dailyRemaining = remainingAfter;
    item.dailySold = getMarketItemDailySold(item) + unitsQty;
    item.totalSold = (item.totalSold ?? 0) + unitsQty;

    const unitBuyRates = getMarketUnitBuyRates(item);
    const primaryUnit = unitBuyRates[0]?.unitRate ?? 0;
    const primaryTotal = totalCosts[0]?.amount ?? 0;
    recordMarketTransaction(db, {
      itemId: item.id,
      itemLabel: item.label,
      type: 'buy',
      countryId: country.id,
      countryName: country.name,
      userId: userId ?? null,
      quantity: unitsQty,
      unitPrice: Math.round(primaryUnit * 100) / 100,
      totalAmount: primaryTotal,
      remainingBefore,
      remainingAfter,
    });
    saveDatabase(db);

    const paidStr = totalCosts
      .filter((c) => c.amount > 0)
      .map((c) => `${RESOURCE_LABELS[c.resource]} (-${formatNumber(c.amount)})`)
      .join(' و ');
    const remNotice =
      remainingAfter === 0
        ? '🔴 اتمام موجودی (۰ واحد باقی‌مانده)'
        : `${formatNumber(remainingAfter)} واحد`;
    return `✅ خرید ${formatNumber(unitsQty)} واحد ${item.label} انجام شد!\nپرداختی: ${paidStr || 'رایگان'}\n📦 موجودی باقی‌مانده بازار: ${remNotice}`;
  }

  const ownedUnits = getCountryResourceAmount(country, targetRes);
  if (ownedUnits < unitsQty) {
    throw new Error(
      `موجودی ${item.label} برای فروش ${formatNumber(unitsQty)} واحد کافی نیست! موجودی فعلی: ${formatNumber(ownedUnits)}`,
    );
  }
  const unitSell = getMarketUnitSellRate(item);
  const totalPayout = getMarketTotalSellPayout(item, unitsQty);
  const sellRes = item.sellResource ?? 'treasury';
  const currentMarketRem = getMarketItemDailyRemaining(item);

  addCountryResourceAmount(country, targetRes, -unitsQty);
  addCountryResourceAmount(country, sellRes, totalPayout);
  recordMarketTransaction(db, {
    itemId: item.id,
    itemLabel: item.label,
    type: 'sell',
    countryId: country.id,
    countryName: country.name,
    userId: userId ?? null,
    quantity: unitsQty,
    unitPrice: Math.round(unitSell.unitRate * 100) / 100,
    totalAmount: totalPayout,
    remainingBefore: currentMarketRem,
    remainingAfter: currentMarketRem,
  });
  saveDatabase(db);

  return `✅ فروش ${formatNumber(unitsQty)} واحد ${item.label} انجام شد!\nدریافتی: +${formatNumber(totalPayout)} ${RESOURCE_LABELS[sellRes]}`;
}

function buildMarketConfigListText(db: WopDatabase): string {
  if (runMarketDailyResetForDb(db)) {
    saveDatabase(db);
  }
  const resetTime = db.settings.marketResetTime || '00:00';
  const lines = db.marketItems.map((item) => {
    const unitBuyRates = getMarketUnitBuyRates(item);
    const unitSell = getMarketUnitSellRate(item);
    const buyStr =
      unitBuyRates.length > 0
        ? unitBuyRates
            .map((c) => `${RESOURCE_LABELS[c.resource]} (${formatMarketRateNumber(c.unitRate)})`)
            .join(' + ')
        : 'ناموجود';
    const rem = getMarketItemDailyRemaining(item);
    const limit = getMarketItemDailyLimit(item);
    const sold = getMarketItemDailySold(item);
    const enBadge = !isMarketItemEnabled(item) ? '⛔ غیرفعال' : rem <= 0 ? '🔴 اتمام موجودی' : '🟢 فعال';
    return [
      `▫️ <b>${escapeHtml(item.label)}</b> [${enBadge}] — <b>${formatTrendBadge(item.trendPercent)}</b>`,
      `   📦 موجودی امروز: <b>${formatNumber(rem)}</b> / ${formatNumber(limit)} | فروش امروز: <b>${formatNumber(sold)}</b> (کل: ${formatNumber(item.totalSold ?? 0)})`,
      `   🛒 خرید ۱ واحد: ${buyStr} | 💰 فروش ۱ واحد: <b>${formatMarketRateNumber(unitSell.unitRate)}</b> ${RESOURCE_LABELS[item.sellResource ?? 'treasury']}`,
    ].join('\n');
  });

  return [
    '📈 <b>مدیریت بازار آزاد، نرخ واحد و موجودی روزانه (مخصوص مالک)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `⏰ <b>ساعت ریست روزانه موجودی:</b> <b>${escapeHtml(resetTime)}</b> (تهران)`,
    '━━━━━━━━━━━━━━━━━━━━',
    lines.join('\n\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>می‌توانید کالا اضافه/ویرایش کنید، قیمت واحد و موجودی روزانه را تنظیم کنید یا کل موجودی‌ها را ریست نمایید:</b>',
  ].join('\n');
}

function buildMarketConfigListKeyboard(
  db: WopDatabase,
  ownerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  const rows: InlineKeyboard = [
    [{ text: '🤖 پیشنهاد بات (نوسان صعودی / نزولی امروز)', callback_data: `mktedit:bot_suggest:${ownerId}:${backMode}` }],
    [
      { text: '➕ افزودن کالا', callback_data: `mktedit:add_item:${ownerId}:${backMode}` },
      { text: `⏰ ساعت ریست (${db.settings.marketResetTime || '00:00'})`, callback_data: `mktedit:set_reset_time:${ownerId}:${backMode}` },
    ],
    [
      { text: '🔄 ریست کل موجودی‌ها', callback_data: `mktedit:reset_all_inv:${ownerId}:${backMode}` },
      { text: '📜 تاریخچه تراکنش‌ها', callback_data: `mktedit:history:${ownerId}:${backMode}` },
    ],
  ];
  for (let i = 0; i < db.marketItems.length; i += 2) {
    const pair = [db.marketItems[i], db.marketItems[i + 1]].filter(Boolean);
    rows.push(
      pair.map((item) => {
        const badge = !isMarketItemEnabled(item)
          ? '⛔'
          : isMarketItemSoldOut(item)
            ? '🔴۰'
            : `${formatNumber(getMarketItemDailyRemaining(item))}`;
        return {
          text: `${item.label} (${badge})`,
          callback_data: `mktedit:item:${ownerId}:${item.id}:${backMode}`,
        };
      }),
    );
  }
  rows.push([{ text: '⚙️ رفتن به فهرست ویرایش ارتقاها', callback_data: `upgedit:list:${ownerId}:${backMode}` }]);
  rows.push([{ text: '🔙 بازگشت', callback_data: backMode === 'grp' ? `grp:${ownerId}:home` : 'own:home' }]);
  return rows;
}

function buildBotMarketSuggestionText(suggestion: PendingMarketSuggestion): string {
  const lines = suggestion.items.map(
    (it) => `▫️ <b>${escapeHtml(it.label)}:</b> <b>${escapeHtml(it.sampleSummary)}</b>`,
  );
  return [
    '🤖 <b>پیشنهاد بازار و نرخ منابع توسط بات</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🔥 <b>${escapeHtml(suggestion.headline)}</b>`,
    '',
    lines.join('\n'),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>اگر این تحلیل بازار مورد تایید است، دکمه «✅ اعمال پیشنهاد بات» را بزنید تا فوراً روی قیمت‌ها اعمال شود:</b>',
  ].join('\n');
}

function buildBotMarketSuggestionKeyboard(
  ownerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  return [
    [{ text: '✅ اعمال پیشنهاد بات به بازار', callback_data: `mktedit:bot_apply:${ownerId}:${backMode}` }],
    [{ text: '🎲 دریافت پیشنهاد جدید دیگر', callback_data: `mktedit:bot_suggest:${ownerId}:${backMode}` }],
    [{ text: '🔙 بازگشت به تنظیمات بازار', callback_data: `mktedit:list:${ownerId}:${backMode}` }],
  ];
}

function buildMarketItemEditText(item: MarketItemConfig): string {
  const mult = (getEffectiveSellPrice(item) / Math.max(1, item.sellPrice)).toFixed(2);
  const unitBuy = getMarketUnitBuyRates(item);
  const unitSell = getMarketUnitSellRate(item);
  const rem = getMarketItemDailyRemaining(item);
  const limit = getMarketItemDailyLimit(item);
  const sold = getMarketItemDailySold(item);
  const enabled = isMarketItemEnabled(item);
  const targetRes = getMarketItemTargetResource(item);
  const condLines = item.buyCosts.map((c, idx) => {
    const status = c.enabled === false ? '⛔ غیرفعال' : '🟢 فعال';
    const uMatch = unitBuy.find((u) => u.resource === c.resource);
    const effStr = c.enabled === false ? 'محاسبه نمی‌شود' : `قیمت هر ۱ واحد: <b>${formatMarketRateNumber(uMatch?.unitRate ?? 0)}</b>`;
    return `🔹 <b>شرط خرید ${idx + 1} (${status}):</b> ${RESOURCE_LABELS[c.resource]} — پایه: <b>${formatNumber(c.amount)}</b> (${effStr})`;
  });

  return [
    `🛠 <b>مدیریت کالای بازار آزاد: ${escapeHtml(item.label)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🔘 <b>وضعیت کالا:</b> <b>${enabled ? '🟢 فعال' : '⛔ غیرفعال'}</b>  |  🎯 <b>منبع هدف:</b> <b>${RESOURCE_LABELS[targetRes]}</b>`,
    `📦 <b>موجودی روزانه باقی‌مانده:</b> <b>${formatNumber(rem)}</b> / ${formatNumber(limit)}${rem <= 0 ? ' (🔴 اتمام موجودی)' : ''}`,
    `📈 <b>فروش امروز:</b> <b>${formatNumber(sold)}</b> واحد | <b>فروش کل:</b> <b>${formatNumber(item.totalSold ?? 0)}</b> واحد`,
    `📊 <b>نرخ نوسان فعلی:</b> <b>${formatTrendBadge(item.trendPercent)}</b> (ضریب: <code>x${mult}</code>)`,
    `💰 <b>قیمت واحد فروش:</b> <b>${formatMarketRateNumber(unitSell.unitRate)}</b> ${RESOURCE_LABELS[item.sellResource ?? 'treasury']}`,
    '━━━━━━━━━━━━━━━━━━━━',
    ...condLines,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>قیمت واحد، وضعیت فعال/غیرفعال، سقف روزانه و موجودی فعلی را مدیریت کنید:</b>',
  ].join('\n');
}

function buildMarketItemEditKeyboard(
  item: MarketItemConfig,
  ownerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  const enabled = isMarketItemEnabled(item);
  const rem = getMarketItemDailyRemaining(item);
  const limit = getMarketItemDailyLimit(item);
  const rows: InlineKeyboard = [
    [
      {
        text: enabled ? '⛔ غیرفعال کردن کالا' : '🟢 فعال کردن کالا',
        callback_data: `mktedit:toggle_enabled:${ownerId}:${item.id}:${backMode}`,
      },
      {
        text: '🔄 ریست موجودی کالا',
        callback_data: `mktedit:reset_item_inv:${ownerId}:${item.id}:${backMode}`,
      },
    ],
    [
      { text: `📦 سقف روزانه (${formatNumber(limit)})`, callback_data: `mktedit:daily_limit:${ownerId}:${item.id}:${backMode}` },
      { text: `🔧 تغییر موجودی (${formatNumber(rem)})`, callback_data: `mktedit:adj_stock:${ownerId}:${item.id}:${backMode}` },
    ],
    [
      { text: '🏷 قیمت واحد خرید', callback_data: `mktedit:edit_unit_buy:${ownerId}:${item.id}:${backMode}` },
      { text: '💰 قیمت واحد فروش', callback_data: `mktedit:edit_unit_sell:${ownerId}:${item.id}:${backMode}` },
    ],
    [
      { text: '📉 -20%', callback_data: `mktedit:set_trend:${ownerId}:${item.id}:-20:${backMode}` },
      { text: '📉 -10%', callback_data: `mktedit:set_trend:${ownerId}:${item.id}:-10:${backMode}` },
      { text: '➖ 0%', callback_data: `mktedit:set_trend:${ownerId}:${item.id}:0:${backMode}` },
      { text: '📈 +15%', callback_data: `mktedit:set_trend:${ownerId}:${item.id}:15:${backMode}` },
      { text: '📈 +30%', callback_data: `mktedit:set_trend:${ownerId}:${item.id}:30:${backMode}` },
    ],
    [
      { text: '📊 درصد صعود/نزول دلخواه', callback_data: `mktedit:trend_prompt:${ownerId}:${item.id}:${backMode}` },
      { text: '🔄 محصول دریافتی فروش', callback_data: `mktedit:pick_sell_res:${ownerId}:${item.id}:${backMode}` },
    ],
  ];

  item.buyCosts.forEach((cost, idx) => {
    const active = cost.enabled !== false;
    rows.push([
      {
        text: active ? `🟢 شرط ${idx + 1}: فعال` : `⛔ شرط ${idx + 1}: غیرفعال`,
        callback_data: `mktedit:toggle_cost:${ownerId}:${item.id}:${idx}:${backMode}`,
      },
      {
        text: `✏️ مقدار (${formatNumber(cost.amount)})`,
        callback_data: `mktedit:edit_amt:${ownerId}:${item.id}:${idx}:${backMode}`,
      },
      {
        text: '🔄 محصول',
        callback_data: `mktedit:pick_buy_res:${ownerId}:${item.id}:${idx}:${backMode}`,
      },
    ]);
  });

  const manageRow: InlineButton[] = [];
  if (item.buyCosts.length < 4) {
    manageRow.push({
      text: '➕ افزودن شرط خرید',
      callback_data: `mktedit:add_cost:${ownerId}:${item.id}:${backMode}`,
    });
  }
  if (item.buyCosts.length > 1) {
    manageRow.push({
      text: '🗑 حذف آخرین شرط',
      callback_data: `mktedit:del_cost:${ownerId}:${item.id}:${backMode}`,
    });
  }
  if (manageRow.length > 0) rows.push(manageRow);

  rows.push([{ text: '🔙 بازگشت به لیست بازار', callback_data: `mktedit:list:${ownerId}:${backMode}` }]);
  return rows;
}

function buildMarketResourcePickerKeyboard(params: {
  ownerId: number;
  itemId: string;
  kind: 'buy' | 'sell';
  costIdx: number;
  backMode: 'own' | 'grp';
}): InlineKeyboard {
  const { ownerId, itemId, kind, costIdx, backMode } = params;
  const rows: InlineKeyboard = [];
  for (let i = 0; i < ALL_RESOURCE_KEYS.length; i += 3) {
    rows.push(
      ALL_RESOURCE_KEYS.slice(i, i + 3).map((resKey) => ({
        text: RESOURCE_LABELS[resKey],
        callback_data:
          kind === 'buy'
            ? `mktedit:set_buy_res:${ownerId}:${itemId}:${costIdx}:${resKey}:${backMode}`
            : `mktedit:set_sell_res:${ownerId}:${itemId}:${resKey}:${backMode}`,
      })),
    );
  }
  rows.push([{ text: '🔙 بازگشت', callback_data: `mktedit:item:${ownerId}:${itemId}:${backMode}` }]);
  return rows;
}

// ==========================================
// TRADE SYSTEM & TRADE ADMIN CONFIG HELPERS
// ==========================================

export function runTradeArrivalSweep(): BotAction[] {
  const db = loadDatabase();
  const nowMs = Date.now();
  const dueTrades = db.trades.filter(
    (t) => t.status === 'in_transit' && t.arrivesAt && nowMs >= Date.parse(t.arrivesAt),
  );
  if (dueTrades.length === 0) return [];

  const allActions: BotAction[] = [];
  for (const trade of dueTrades) {
    allActions.push(...completeTradeDelivery(db, trade, nowMs));
  }
  saveDatabase(db);
  return allActions;
}

export function buildConnectedChannelLinksHtml(db: WopDatabase): string | null {
  // Strictly exclude paymentDebugChannelId and any payment config details
  const candidates: Array<{ label: string; raw: string | null | undefined }> = [
    { label: '📢 چنل اصلی', raw: db.settings.mainChannelId },
    { label: '📡 چنل نیوز', raw: db.settings.eventsChannelId },
  ];

  const uniqueMap = new Map<string, { labels: string[]; raw: string }>();
  for (const c of candidates) {
    const raw = c.raw?.trim();
    if (!raw) continue;
    const key = raw.toLowerCase();
    const existing = uniqueMap.get(key);
    if (existing) {
      existing.labels.push(c.label);
    } else {
      uniqueMap.set(key, { labels: [c.label], raw });
    }
  }

  if (uniqueMap.size === 0) return null;

  const lines = Array.from(uniqueMap.values()).map(
    (entry) => `${entry.labels.join(' / ')}: ${formatReadableChannelLink(entry.raw)}`,
  );

  return [
    '🌐 <b>چنل‌های رسمی متصل WOP:</b>',
    '',
    ...lines,
  ].join('\n');
}

export function runScheduledChannelLinksSweep(nowMs = Date.now()): BotAction[] {
  const db = loadDatabase();
  const intervalSec = Math.max(60, Math.round(db.settings.channelLinksBroadcastIntervalSeconds || 43200));
  const intervalMs = intervalSec * 1000;

  if (db.lastChannelLinksBroadcastAt) {
    const lastMs = Date.parse(db.lastChannelLinksBroadcastAt);
    if (Number.isFinite(lastMs) && nowMs - lastMs < intervalMs) {
      return [];
    }
  }

  const cycleKey = String(Math.floor(nowMs / intervalMs));
  if (db.processedChannelBroadcastCycles?.[cycleKey]) {
    return [];
  }

  const html = buildConnectedChannelLinksHtml(db);
  if (!html) return [];

  const targetGroupIds = Array.from(
    new Set(
      db.countries
        .map((c) => c.groupId)
        .filter((gid): gid is number => gid !== null && Number.isFinite(gid)),
    ),
  );
  if (targetGroupIds.length === 0) return [];

  const nowIso = new Date(nowMs).toISOString();
  db.lastChannelLinksBroadcastAt = nowIso;
  if (!db.processedChannelBroadcastCycles) db.processedChannelBroadcastCycles = {};
  db.processedChannelBroadcastCycles[cycleKey] = nowIso;
  const cycleKeys = Object.keys(db.processedChannelBroadcastCycles);
  if (cycleKeys.length > 50) {
    for (const oldKey of cycleKeys.slice(0, cycleKeys.length - 50)) {
      delete db.processedChannelBroadcastCycles[oldKey];
    }
  }
  saveDatabase(db);

  return targetGroupIds.map((groupId) => ({
    type: 'sendMessage' as const,
    chatId: groupId,
    parseMode: 'HTML' as const,
    text: html,
  }));
}

export function buildMainGroupCountryStatusReportMessages(db: WopDatabase): string[] {
  const header = '🌍 <b>گزارش وضعیت کشورها و شهرها</b>';
  const blocks: string[] = [];

  for (const country of db.countries) {
    const cityLines: string[] = [];
    const ownCityIds = new Set(country.cities.map((c) => c.id));
    const ownCityNames = new Set(country.cities.map((c) => c.name));

    for (const city of country.cities) {
      if (isCityDestroyed(city)) {
        cityLines.push(`${escapeHtml(city.name)} ❌ Destroyed`);
      } else {
        cityLines.push(`${escapeHtml(city.name)} ✅`);
      }
    }

    const conqueredSeen = new Set<string>();
    for (const other of db.countries) {
      if (other.id === country.id) continue;
      for (const oc of other.cities) {
        if (oc.originalCountryId !== country.id && oc.capturedFromCountryId !== country.id) {
          continue;
        }
        if (ownCityIds.has(oc.id) || ownCityNames.has(oc.name)) continue;
        const dedupKey = oc.id || oc.name;
        if (conqueredSeen.has(dedupKey)) continue;
        conqueredSeen.add(dedupKey);
        cityLines.push(`${escapeHtml(oc.name)} ❌ Conquered`);
      }
    }

    const countryDefaultCityNames = new Set(
      (db.countryDefaults?.[country.id]?.normal?.cities ?? []).map((c) => c.name.trim()),
    );
    for (const hist of db.cityOwnershipHistory ?? []) {
      if (hist.fromCountryId !== country.id) continue;
      if (ownCityIds.has(hist.cityId) || ownCityNames.has(hist.cityName)) continue;
      if (countryDefaultCityNames.size > 0 && !countryDefaultCityNames.has(hist.cityName.trim())) {
        continue;
      }
      const dedupKey = hist.cityId || hist.cityName;
      if (conqueredSeen.has(dedupKey)) continue;
      conqueredSeen.add(dedupKey);
      cityLines.push(`${escapeHtml(hist.cityName)} ❌ Conquered`);
    }

    const inner = cityLines.length > 0 ? cityLines.join('\n') : 'بدون شهر فعال ❌';
    blocks.push(`<b>🏛 ${escapeHtml(country.name)}</b>\n<blockquote>${inner}</blockquote>`);
  }

  if (blocks.length === 0) {
    return [`${header}\n\n<i>هیچ کشوری در سیستم ثبت نشده است.</i>`];
  }

  const messages: string[] = [];
  let current = `${header}\n`;
  for (const block of blocks) {
    const candidate = current === `${header}\n` ? `${current}\n${block}` : `${current}\n\n${block}`;
    if (candidate.length > 3800 && current !== `${header}\n`) {
      messages.push(current);
      current = `${header}\n\n${block}`;
    } else {
      current = candidate;
    }
  }
  if (current) {
    messages.push(current);
  }
  return messages;
}

export function buildMainGroupCountryStatusReportHtml(db: WopDatabase): string {
  return buildMainGroupCountryStatusReportMessages(db).join('\n\n');
}

function getMainGroupScheduleDateAndTime(
  nowMs: number,
  timezone = 'Asia/Tehran',
): { dateKey: string; hour: number; minute: number } {
  const tz = timezone.trim() || 'Asia/Tehran';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(nowMs));
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return {
    dateKey: `${map.year}-${map.month}-${map.day}`,
    hour: Number(map.hour ?? 0) % 24,
    minute: Number(map.minute ?? 0) % 60,
  };
}

export function runMainGroupReportSweep(nowMs = Date.now()): BotAction[] {
  const db = loadDatabase();
  const mainGroupId = db.settings.mainGroupId;
  const hasValidMainGroup =
    (typeof mainGroupId === 'number' && Number.isFinite(mainGroupId)) ||
    (typeof mainGroupId === 'string' && mainGroupId.trim().length > 0);
  if (!hasValidMainGroup) {
    return [];
  }
  if (db.settings.mainGroupReportEnabled === false) {
    return [];
  }

  const timeRaw = (db.settings.mainGroupReportTime || '00:00').trim();
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeRaw);
  const targetHour = timeMatch ? Number(timeMatch[1]) : 0;
  const targetMinute = timeMatch ? Number(timeMatch[2]) : 0;

  const { dateKey, hour, minute } = getMainGroupScheduleDateAndTime(
    nowMs,
    db.settings.mainGroupReportTimezone || 'Asia/Tehran',
  );
  if (hour * 60 + minute < targetHour * 60 + targetMinute) {
    return [];
  }
  if (
    db.settings.lastMainGroupReportDate === dateKey ||
    db.processedMainGroupReportDates?.[dateKey]
  ) {
    return [];
  }

  const nowIso = new Date(nowMs).toISOString();
  db.settings.lastMainGroupReportDate = dateKey;
  if (!db.processedMainGroupReportDates) db.processedMainGroupReportDates = {};
  db.processedMainGroupReportDates[dateKey] = nowIso;
  const dateKeys = Object.keys(db.processedMainGroupReportDates);
  if (dateKeys.length > 35) {
    for (const oldKey of dateKeys.slice(0, dateKeys.length - 35)) {
      delete db.processedMainGroupReportDates[oldKey];
    }
  }
  saveDatabase(db);

  const mainTopicId =
    typeof db.settings.mainGroupTopicId === 'number' && db.settings.mainGroupTopicId > 0
      ? db.settings.mainGroupTopicId
      : undefined;
  const chunks = buildMainGroupCountryStatusReportMessages(db);
  return chunks.map((text) => ({
    type: 'sendMessage' as const,
    chatId: mainGroupId,
    ...(mainTopicId ? { messageThreadId: mainTopicId } : {}),
    parseMode: 'HTML' as const,
    text,
  }));
}

export function runMarketDailyResetSweep(nowMs = Date.now()): boolean {
  const db = loadDatabase();
  const didReset = runMarketDailyResetForDb(db, nowMs);
  if (didReset) {
    saveDatabase(db);
  }
  return didReset;
}

const TOP_RANKING_CATEGORY_META: Record<
  TopRankingCategoryKey,
  { emoji: string; label: string; title: string; unitLabel: string }
> = {
  treasury: { emoji: '💰', label: 'خزانه', title: 'برترین‌های خزانه', unitLabel: '' },
  missiles: { emoji: '🚀', label: 'موشک', title: 'برترین‌های قدرت موشکی', unitLabel: 'موشک' },
  military: { emoji: '⚔️', label: 'نیروی نظامی', title: 'برترین‌های نیروی نظامی', unitLabel: 'قدرت' },
  population: { emoji: '👥', label: 'جمعیت', title: 'برترین‌های جمعیت', unitLabel: 'نفر' },
  technology: { emoji: '🧠', label: 'تکنولوژی', title: 'برترین‌های تکنولوژی', unitLabel: 'سطح' },
  buildings: { emoji: '🏗', label: 'ساختمان‌ها', title: 'برترین‌های زیرساخت', unitLabel: 'سطح' },
  diamonds: { emoji: '💎', label: 'الماس', title: 'برترین‌های الماس', unitLabel: 'الماس' },
  resources: { emoji: '📦', label: 'منابع کل', title: 'برترین‌های ذخایر منابع', unitLabel: 'واحد' },
};

const RANKING_MEDALS = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
const TOP_RANKING_VALUE_CATEGORIES = new Set<TopRankingCategoryKey>(['treasury', 'population']);

export function getTopRankingsConfig(db: WopDatabase): TopRankingsConfig {
  const def = createDefaultTopRankingsConfig();
  const raw = db.settings.topRankingsConfig;
  if (!raw) return def;
  const validSet = new Set<string>(ALL_TOP_RANKING_CATEGORIES);
  const cats = Array.isArray(raw.categories)
    ? Array.from(new Set(raw.categories.filter((c): c is TopRankingCategoryKey => validSet.has(c))))
    : [...def.categories];
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
    sendTime:
      typeof raw.sendTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.sendTime.trim())
        ? raw.sendTime.trim()
        : def.sendTime,
    timezone: typeof raw.timezone === 'string' && raw.timezone.trim() ? raw.timezone.trim() : def.timezone,
    topCount:
      typeof raw.topCount === 'number' && Number.isFinite(raw.topCount)
        ? Math.max(1, Math.min(10, Math.round(raw.topCount)))
        : def.topCount,
    showValues: typeof raw.showValues === 'boolean' ? raw.showValues : def.showValues,
    categories: cats.length > 0 ? cats : [...def.categories],
    lastSentDate: raw.lastSentDate ?? null,
  };
}

function isCountryActiveForRanking(country: Country): boolean {
  if (country.status === 'destroyed') return false;
  if (/نابود|تخریب\s*کامل|destroyed|inactive|غیرفعال/i.test(country.status || '')) return false;
  return country.cities.some((c) => c.status !== 'destroyed' && Math.max(0, Math.floor(c.population ?? 0)) > 0);
}

function computeCountryRankingScore(
  db: WopDatabase,
  country: Country,
  category: TopRankingCategoryKey,
  multipliers: Record<ConventionalMilitaryUnitKey, number>,
): number {
  switch (category) {
    case 'treasury':
      return Math.max(0, Math.round(country.economy.treasury ?? 0));
    case 'missiles': {
      const m = country.military;
      return Math.max(
        0,
        Math.round(
          (m.rockets ?? 0) +
            (m.cruiseMissiles ?? 0) +
            (m.chemicalMissiles ?? 0) +
            (m.clusterMissiles ?? 0) +
            (m.ballisticMissiles ?? 0) +
            (m.icbmMissiles ?? 0) +
            (m.nuclearMissiles ?? 0) +
            (m.empMissiles ?? 0) +
            (m.hypersonicMissiles ?? 0),
        ),
      );
    }
    case 'military': {
      const units = snapshotCountryConventionalUnits(country);
      const breakdown = calculateSideCombatBreakdown(units, multipliers, country, true);
      return Math.max(0, Math.round(breakdown.totalPower ?? 0));
    }
    case 'population':
      return country.cities.reduce(
        (sum, city) =>
          city.status !== 'destroyed' && city.population > 0 ? sum + Math.floor(city.population) : sum,
        0,
      );
    case 'technology':
      return Math.max(0, Math.round(country.stats.technology ?? 0));
    case 'buildings': {
      const b = country.buildings;
      return Math.max(
        0,
        (b.bank?.level ?? 0) +
          (b.dieselRefinery?.level ?? 0) +
          (b.gasolineFactory?.level ?? 0) +
          (b.steelFactory?.level ?? 0) +
          (b.ironFactory?.level ?? 0) +
          (b.uraniumMine?.level ?? 0) +
          (b.foodFactory?.level ?? 0) +
          (b.workerRecruitment?.level ?? 0),
      );
    }
    case 'diamonds':
      return Math.max(0, Math.round(country.economy.diamonds ?? 0));
    case 'resources': {
      const r = country.resources;
      return Math.max(
        0,
        Math.round(
          (r.gasoline ?? 0) +
            (r.diesel ?? 0) +
            (r.steel ?? 0) +
            (r.iron ?? 0) +
            (r.uranium ?? 0) +
            (r.food ?? 0),
        ),
      );
    }
  }
}

export function buildTopRankingsReportMessages(db: WopDatabase): string[] {
  const cfg = getTopRankingsConfig(db);
  const activeCountries = db.countries.filter(isCountryActiveForRanking);
  const multipliers = getMilitaryPowerMultipliers(db.settings.militaryUnitPowerMultipliers);
  const orderedCategories = ALL_TOP_RANKING_CATEGORIES.filter((cat) => cfg.categories.includes(cat));
  const topN = Math.max(1, Math.min(10, cfg.topCount));

  const header = [
    `🏆 <b>رده‌بندی برترین کشورهای جهان (تاپ ${formatNumber(topN)})</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
  ].join('\n');

  if (activeCountries.length === 0 || orderedCategories.length === 0) {
    return [`${header}\n\n<i>کشور فعالی برای رتبه‌بندی یافت نشد.</i>`];
  }

  const sections: string[] = [];
  for (const cat of orderedCategories) {
    const meta = TOP_RANKING_CATEGORY_META[cat];
    const ranked = activeCountries
      .map((country) => ({
        country,
        score: computeCountryRankingScore(db, country, cat, multipliers),
        tieTreasury: Math.max(0, Math.round(country.economy.treasury ?? 0)),
      }))
      .sort((a, b) => b.score - a.score || b.tieTreasury - a.tieTreasury || a.country.name.localeCompare(b.country.name))
      .slice(0, topN);

    const showCategoryValue = cfg.showValues && TOP_RANKING_VALUE_CATEGORIES.has(cat);
    const quoteLines = ranked.map((entry, idx) => {
      const medal = RANKING_MEDALS[idx] ?? `${idx + 1}.`;
      const nameHtml = `<b>${escapeHtml(formatCountryDisplayName(entry.country))}</b>`;
      if (!showCategoryValue) {
        return `${medal} ${nameHtml}`;
      }
      const valStr = `<code>${formatNumber(entry.score)}</code>`;
      const unitStr = meta.unitLabel ? ` ${meta.unitLabel}` : '';
      return `${medal} ${nameHtml}  —  ${valStr}${unitStr}`;
    });

    sections.push(`${meta.emoji} <b>${meta.title}</b>\n<blockquote>${quoteLines.join('\n')}</blockquote>`);
  }

  const messages: string[] = [];
  let current = header;
  for (const sec of sections) {
    const candidate = `${current}\n\n${sec}`;
    if (getTelegramHtmlVisibleLength(candidate) > 3700 && current !== header) {
      messages.push(current);
      current = `${header}\n\n${sec}`;
    } else {
      current = candidate;
    }
  }
  if (current) {
    messages.push(current);
  }
  return messages;
}

export function runTopRankingsReportSweep(nowMs = Date.now()): BotAction[] {
  const db = loadDatabase();
  const cfg = getTopRankingsConfig(db);
  if (!cfg.enabled || cfg.categories.length === 0) {
    return [];
  }
  const newsTargetCh = db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim() || null;
  if (!newsTargetCh) {
    return [];
  }

  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(cfg.sendTime.trim());
  const targetHour = timeMatch ? Number(timeMatch[1]) : 23;
  const targetMinute = timeMatch ? Number(timeMatch[2]) : 30;

  const { dateKey, hour, minute } = getMainGroupScheduleDateAndTime(
    nowMs,
    cfg.timezone || 'Asia/Tehran',
  );
  if (hour * 60 + minute < targetHour * 60 + targetMinute) {
    return [];
  }
  if (cfg.lastSentDate === dateKey || db.processedTopRankingsDates?.[dateKey]) {
    return [];
  }

  const nowIso = new Date(nowMs).toISOString();
  db.settings.topRankingsConfig = {
    ...cfg,
    lastSentDate: dateKey,
  };
  if (!db.processedTopRankingsDates) db.processedTopRankingsDates = {};
  db.processedTopRankingsDates[dateKey] = nowIso;
  const dateKeys = Object.keys(db.processedTopRankingsDates);
  if (dateKeys.length > 35) {
    for (const oldKey of dateKeys.slice(0, dateKeys.length - 35)) {
      delete db.processedTopRankingsDates[oldKey];
    }
  }
  saveDatabase(db);

  const chunks = buildTopRankingsReportMessages(db);
  return chunks.map((text) => ({
    type: 'sendMessage' as const,
    chatId: newsTargetCh,
    parseMode: 'HTML' as const,
    text,
  }));
}

function buildOwnerTopRankingsText(db: WopDatabase): string {
  const cfg = getTopRankingsConfig(db);
  const newsRaw = db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim() || null;
  const newsDisplay = newsRaw ? formatReadableChannelLink(newsRaw) : '<b>تنظیم نشده ⚠️</b>';
  const activeCatLabels = ALL_TOP_RANKING_CATEGORIES
    .filter((cat) => cfg.categories.includes(cat))
    .map((cat) => `${TOP_RANKING_CATEGORY_META[cat].emoji} ${TOP_RANKING_CATEGORY_META[cat].label}`)
    .join('  |  ');

  return [
    '🏆 <b>تنظیمات گزارش برترین‌های روزانه (تاپ‌ها)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `📡 <b>چنل مقصد (چنل نیوز):</b> ${newsDisplay}`,
    `🔔 <b>وضعیت ارسال خودکار:</b> <b>${cfg.enabled ? '🟢 فعال' : '🔴 غیرفعال'}</b>`,
    `⏰ <b>ساعت ارسال روزانه:</b> <b>${escapeHtml(cfg.sendTime)}</b> (تهران)`,
    `🔢 <b>تعداد نفرات برتر:</b> <b>${formatNumber(cfg.topCount)} نفر اول</b>`,
    `👁 <b>نمایش مقادیر خزانه و جمعیت:</b> <b>${cfg.showValues ? '✅ بله (سایر بخش‌ها فقط رتبه‌بندی)' : '❌ خیر (همه فقط رتبه‌بندی)'}</b>`,
    `📋 <b>بخش‌های فعال:</b> ${activeCatLabels || '<i>هیچ موردی انتخاب نشده</i>'}`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<i>روی هر بخش کلیک کنید تا در گزارش روزانه چنل نیوز فعال ✅ یا غیرفعال ❌ شود:</i>',
  ].join('\n');
}

function buildOwnerTopRankingsKeyboard(db: WopDatabase): InlineKeyboard {
  const cfg = getTopRankingsConfig(db);
  const enabledSet = new Set(cfg.categories);
  const rows: InlineKeyboard = [
    [
      {
        text: cfg.enabled ? '⏸ غیرفعال‌سازی ارسال خودکار' : '▶️ فعال‌سازی ارسال خودکار',
        callback_data: 'own:top_toggle',
      },
      {
        text: '⏰ تغییر ساعت ارسال',
        callback_data: 'own:top_set_time',
      },
    ],
    [
      {
        text: `🔢 نفرات برتر: ${cfg.topCount} نفر`,
        callback_data: 'own:top_set_count',
      },
      {
        text: cfg.showValues ? '👁 عدد خزانه/جمعیت: ✅' : '👁 عدد خزانه/جمعیت: ❌',
        callback_data: 'own:top_toggle_vals',
      },
    ],
  ];

  for (let i = 0; i < ALL_TOP_RANKING_CATEGORIES.length; i += 2) {
    const pair = ALL_TOP_RANKING_CATEGORIES.slice(i, i + 2);
    rows.push(
      pair.map((cat) => {
        const meta = TOP_RANKING_CATEGORY_META[cat];
        const on = enabledSet.has(cat);
        return {
          text: `${meta.emoji} ${meta.label} ${on ? '✅' : '❌'}`,
          callback_data: `own:top_cat:${cat}`,
        };
      }),
    );
  }

  rows.push([
    { text: '👁 پیش‌نمایش در پیوی', callback_data: 'own:top_preview' },
    { text: '📢 ارسال در چنل نیوز', callback_data: 'own:top_send_now' },
  ]);
  rows.push([{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }]);
  return rows;
}

function buildMainGroupOwnerConfigText(db: WopDatabase): string {
  const display = formatMainGroupDisplayHtml(db);
  const tid = db.settings.mainGroupTopicId;
  const enabled = db.settings.mainGroupReportEnabled !== false;
  const timeStr = db.settings.mainGroupReportTime || '00:00';
  return [
    '🏛 <b>تنظیمات گروه اصلی و گزارش خودکار وضعیت کشورها</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🏛 <b>مقصد فعلی:</b> ${display}`,
    `🧵 <b>آیدی تاپیک (Topic ID):</b> <b>${tid && tid > 0 ? tid : 'عمومی / بدون تاپیک'}</b>`,
    `🔔 <b>وضعیت گزارش خودکار:</b> <b>${enabled ? '🟢 فعال' : '🔴 غیرفعال'}</b>`,
    `⏰ <b>ساعت ارسال روزانه:</b> <b>${escapeHtml(timeStr)}</b> (تهران)`,
    '━━━━━━━━━━━━━━━━━━━━',
    '📌 <i>راهنمای سریع اتصال تاپیک:</i>',
    '۱️⃣ وارد گروه اصلی شوید و تاپیک مورد نظر را باز کنید.',
    '۲️⃣ روی نام تاپیک یا یک پیام داخل همان تاپیک <b>Copy Link</b> بزنید (لینک شبیه <code>https://t.me/c/.../...</code> است) یا آیدی عددی گروه را ارسال کنید.',
    '۳️⃣ گزارش روزانه و منوی مالک فقط در همین تاپیک فعال می‌شوند و ربات در سایر تاپیک‌های گروه مزاحم گفتگوها نمی‌شود.',
    'در داخل تاپیک متصل نیز مالک با ارسال «<code>منو</code>» یا «<code>/maingroup</code>» به پنل تنظیمات گزارش دسترسی دارد.',
  ].join('\n');
}

function buildMainGroupOwnerConfigKeyboard(db: WopDatabase): InlineKeyboard {
  const hasGroup =
    db.settings.mainGroupId !== null &&
    db.settings.mainGroupId !== undefined &&
    String(db.settings.mainGroupId).trim() !== '';
  const enabled = db.settings.mainGroupReportEnabled !== false;
  return [
    [{ text: hasGroup ? '🔗 تغییر لینک / آیدی گروه و تاپیک اصلی' : '🔗 تنظیم لینک / آیدی گروه و تاپیک اصلی', callback_data: 'own:set_main_group' }],
    [{ text: '⏰ تنظیم ساعت گزارش روزانه', callback_data: 'own:set_main_group_time' }],
    [{ text: enabled ? '⏸ غیرفعال‌سازی گزارش خودکار' : '▶️ فعال‌سازی گزارش خودکار', callback_data: 'own:toggle_main_group_report' }],
    ...(hasGroup
      ? [
          [{ text: '📤 ارسال گزارش همین الان در گروه اصلی', callback_data: 'own:send_main_group_report' }],
          [{ text: '🗑 حذف اتصال گروه اصلی', callback_data: 'own:clear_main_group' }],
        ]
      : []),
    [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
  ];
}

function buildMainGroupInChatConfigText(db: WopDatabase): string {
  const enabled = db.settings.mainGroupReportEnabled !== false;
  const timeStr = db.settings.mainGroupReportTime || '00:00';
  const tid = db.settings.mainGroupTopicId;
  return [
    '🏛 <b>پنل تنظیمات گروه اصلی WOP (مخصوص مالک)</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🧵 <b>تاپیک متصل:</b> <b>${tid && tid > 0 ? `#${tid}` : 'عمومی / بدون تاپیک'}</b>`,
    `🔔 <b>وضعیت گزارش خودکار:</b> <b>${enabled ? '🟢 فعال' : '🔴 غیرفعال'}</b>`,
    `⏰ <b>ساعت گزارش روزانه:</b> <b>${escapeHtml(timeStr)}</b> (تهران)`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>گزینه مورد نظر را انتخاب کنید:</b>',
  ].join('\n');
}

function buildMainGroupInChatConfigKeyboard(ownerUserId: number, db: WopDatabase): InlineKeyboard {
  const p = `maingrp:${ownerUserId}`;
  const enabled = db.settings.mainGroupReportEnabled !== false;
  return [
    [{ text: '⏰ تغییر ساعت گزارش خودکار', callback_data: `${p}:set_time` }],
    [{ text: enabled ? '⏸ غیرفعال‌سازی گزارش خودکار' : '▶️ فعال‌سازی گزارش خودکار', callback_data: `${p}:toggle` }],
    [{ text: '📤 ارسال گزارش وضعیت همین الان', callback_data: `${p}:send_now` }],
    [{ text: '✖️ بستن پنل', callback_data: `${p}:close` }],
  ];
}

function buildTradeConfigText(db: WopDatabase): string {
  const effectiveCh = resolveTradeChannelTarget(db);
  const chDisplay = db.settings.tradeChannelId
    ? `<b>${escapeHtml(db.settings.tradeChannelId)}</b>`
    : effectiveCh
      ? `<b>${escapeHtml(String(effectiveCh))}</b> <i>(از چنل عمومی/بیانیه)</i>`
      : '<b>تنظیم نشده</b>';
  const seaPhotoStatus = db.settings.tradeSeaPhoto
    ? `✅ تنظیم‌شده (<code>${escapeHtml(db.settings.tradeSeaPhoto.slice(0, 32))}</code>)`
    : '🖼 تصویر پیش‌فرض ناوگان دریایی';
  const airPhotoStatus = db.settings.tradeAirPhoto
    ? `✅ تنظیم‌شده (<code>${escapeHtml(db.settings.tradeAirPhoto.slice(0, 32))}</code>)`
    : '🖼 تصویر پیش‌فرض ناوگان هوایی';
  const durationLabel = formatTradeDurationLabel(db.settings.tradeTransitSeconds || 240);
  const limits = getTradeLimitsConfig(db);

  return [
    '🤝 <b>تنظیمات بخش تجارت، تصاویر و متن حرکت کاروان</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `📢 <b>چنل انتشار تجارت‌ها:</b> ${chDisplay}`,
    `⏱ <b>مدت زمان رسیدن کاروان:</b> <b>${escapeHtml(durationLabel)}</b> (<code>${formatNumber(db.settings.tradeTransitSeconds || 240)}</code> ثانیه)`,
    `🚢 <b>عکس تجارت دریایی:</b> ${seaPhotoStatus}`,
    `✈️ <b>عکس تجارت هوایی:</b> ${airPhotoStatus}`,
    '━━━━━━━━━━━━━━━━━━━━',
    `✈️ <b>محدودیت تجارت هوایی:</b> سقف محموله <b>${limits.air.maxPerShipment > 0 ? formatNumber(limits.air.maxPerShipment) : 'نامحدود'}</b> | سقف چرخه <b>${limits.air.maxPerCycle > 0 ? formatNumber(limits.air.maxPerCycle) : 'نامحدود'}</b>`,
    `🚢 <b>محدودیت تجارت دریایی:</b> سقف محموله <b>${limits.sea.maxPerShipment > 0 ? formatNumber(limits.sea.maxPerShipment) : 'نامحدود'}</b> | سقف چرخه <b>${limits.sea.maxPerCycle > 0 ? formatNumber(limits.sea.maxPerCycle) : 'نامحدود'}</b>`,
    '☢️ <i>سلاح‌های هسته‌ای در هر دو مسیر به صورت دائمی مسدود هستند.</i>',
    '━━━━━━━━━━━━━━━━━━━━',
    `📝 <b>متن شروع دریایی:</b>\n<code>${escapeHtml(db.settings.tradeSeaLaunchText)}</code>`,
    '',
    `📝 <b>متن شروع هوایی:</b>\n<code>${escapeHtml(db.settings.tradeAirLaunchText)}</code>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<i>متغیرهای قابل استفاده در متن: {fromCountry} {toCountry} {fromCity} {toCity} {offer} {want} {seconds} {duration}</i>',
  ].join('\n');
}

function buildTradeConfigKeyboard(panelOwnerId: number, backMode: 'own' | 'grp'): InlineKeyboard {
  return [
    [{ text: '📢 تنظیم چنل تجارت', callback_data: `trdcfg:channel:${panelOwnerId}:${backMode}` }],
    [
      { text: '✈️ محدودیت تجارت هوایی', callback_data: `trdcfg:lim:air:${panelOwnerId}:${backMode}` },
      { text: '🚢 محدودیت تجارت دریایی', callback_data: `trdcfg:lim:sea:${panelOwnerId}:${backMode}` },
    ],
    [
      { text: '🖼 عکس تجارت دریایی', callback_data: `trdcfg:sea_photo:${panelOwnerId}:${backMode}` },
      { text: '🖼 عکس تجارت هوایی', callback_data: `trdcfg:air_photo:${panelOwnerId}:${backMode}` },
    ],
    [
      { text: '✏️ متن محموله دریایی', callback_data: `trdcfg:sea_text:${panelOwnerId}:${backMode}` },
      { text: '✏️ متن محموله هوایی', callback_data: `trdcfg:air_text:${panelOwnerId}:${backMode}` },
    ],
    [
      { text: '⏱ ۱ دقیقه (۶۰ث)', callback_data: `trdcfg:time:${panelOwnerId}:60:${backMode}` },
      { text: '⏱ ۲ دقیقه (۱۲۰ث)', callback_data: `trdcfg:time:${panelOwnerId}:120:${backMode}` },
      { text: '⏱ ۴ دقیقه (پیش‌فرض)', callback_data: `trdcfg:time:${panelOwnerId}:240:${backMode}` },
      { text: '⏱ ۶ دقیقه (۳۶۰ث)', callback_data: `trdcfg:time:${panelOwnerId}:360:${backMode}` },
    ],
    [
      backMode === 'grp'
        ? { text: '🔙 بازگشت به پنل کشور', callback_data: `grp:${panelOwnerId}:home` }
        : { text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' },
    ],
  ];
}

function buildTradeRouteLimitsText(db: WopDatabase, route: TradeRouteType): string {
  const cfg = getTradeRouteLimitConfig(db, route);
  const routeTitle = route === 'air' ? '✈️ تجارت هوایی' : '🚢 تجارت دریایی';
  const cycleHours = Math.max(1, Math.round((cfg.cycleWindowSeconds || 21600) / 3600));
  const itemOverrides = Object.entries(cfg.perItemMaxShipment ?? {}).filter(
    ([, val]) => typeof val === 'number' && Number.isFinite(val) && val > 0,
  );
  return [
    `⚙️ <b>تنظیمات محدودیت ${routeTitle}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `📦 <b>سقف هر محموله (کلی):</b> <b>${cfg.maxPerShipment > 0 ? formatNumber(cfg.maxPerShipment) : 'نامحدود (۰)'}</b>`,
    `🔄 <b>سقف حجم در چرخه کشور:</b> <b>${cfg.maxPerCycle > 0 ? formatNumber(cfg.maxPerCycle) : 'نامحدود (۰)'}</b>`,
    `⏳ <b>طول هر چرخه:</b> <b>${formatNumber(cycleHours)} ساعت</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '📂 <b>دسته‌های مجاز در این مسیر:</b>',
    `• ⛽️ منابع و اقتصاد: <b>${cfg.enabledCategories.resources ? '✅ فعال' : '❌ غیرفعال'}</b>`,
    `• 🚀 موشک‌های متعارف: <b>${cfg.enabledCategories.missiles ? '✅ فعال' : '❌ غیرفعال'}</b>`,
    `• 🪖 تجهیزات نظامی غیرهسته‌ای: <b>${cfg.enabledCategories.military ? '✅ فعال' : '❌ غیرفعال'}</b>`,
    '• ☢️ سلاح‌ها و موشک‌های هسته‌ای: <b>🚫 مسدود دائمی</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🎯 <b>سقف اختصاصی اقلام تنظیم‌شده:</b> <b>${formatNumber(itemOverrides.length)} مورد</b>`,
    ...(itemOverrides.slice(0, 6).map(([k, v]) => `  ▫️ ${escapeHtml(getTradeableItemLabel(k as TradeableItemKey))}: <b>${formatNumber(Number(v))}</b>`)),
  ].join('\n');
}

function buildTradeRouteLimitsKeyboard(
  db: WopDatabase,
  route: TradeRouteType,
  panelOwnerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  const cfg = getTradeRouteLimitConfig(db, route);
  return [
    [
      { text: '📦 تغییر سقف هر محموله', callback_data: `trdcfg:lim_edit:${route}:maxPerShipment:${panelOwnerId}:${backMode}` },
      { text: '🔄 تغییر سقف هر چرخه', callback_data: `trdcfg:lim_edit:${route}:maxPerCycle:${panelOwnerId}:${backMode}` },
    ],
    [
      { text: '⏳ تغییر مدت چرخه (ساعت)', callback_data: `trdcfg:lim_edit:${route}:cycleHours:${panelOwnerId}:${backMode}` },
      { text: '🎯 سقف اختصاصی اقلام', callback_data: `trdcfg:lim_items:${route}:${panelOwnerId}:${backMode}` },
    ],
    [
      {
        text: `${cfg.enabledCategories.resources ? '✅' : '❌'} منابع`,
        callback_data: `trdcfg:lim_cat:${route}:resources:${panelOwnerId}:${backMode}`,
      },
      {
        text: `${cfg.enabledCategories.missiles ? '✅' : '❌'} موشک متعارف`,
        callback_data: `trdcfg:lim_cat:${route}:missiles:${panelOwnerId}:${backMode}`,
      },
      {
        text: `${cfg.enabledCategories.military ? '✅' : '❌'} نظامی`,
        callback_data: `trdcfg:lim_cat:${route}:military:${panelOwnerId}:${backMode}`,
      },
    ],
    [{ text: '🔄 بازگردانی پیش‌فرض مسیر', callback_data: `trdcfg:lim_reset:${route}:${panelOwnerId}:${backMode}` }],
    [{ text: '🔙 بازگشت به تنظیمات تجارت', callback_data: `trdcfg:open:${panelOwnerId}:${backMode}` }],
  ];
}

function buildTradeItemLimitsText(db: WopDatabase, route: TradeRouteType): string {
  const routeTitle = route === 'air' ? '✈️ تجارت هوایی' : '🚢 تجارت دریایی';
  return [
    `🎯 <b>سقف اختصاصی هر کالا در ${routeTitle}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    'کالای مورد نظر را انتخاب کنید تا سقف حداکثر ارسال در هر محموله برای آن تعیین شود (ارسال <code>0</code> برای حذف سقف اختصاصی):',
    '<i>موشک‌های هسته‌ای به دلیل قانون ثابت سیستم قابل فعال‌سازی نیستند.</i>',
  ].join('\n');
}

function buildTradeItemLimitsKeyboard(
  db: WopDatabase,
  route: TradeRouteType,
  panelOwnerId: number,
  backMode: 'own' | 'grp',
): InlineKeyboard {
  const cfg = getTradeRouteLimitConfig(db, route);
  const rows: InlineKeyboard = [];
  for (let i = 0; i < TRADEABLE_ITEMS.length; i += 2) {
    const pair = [TRADEABLE_ITEMS[i], TRADEABLE_ITEMS[i + 1]].filter(Boolean);
    rows.push(
      pair.map((item) => {
        const cap = cfg.perItemMaxShipment?.[item.key];
        const tag = typeof cap === 'number' && cap > 0 ? ` (${formatNumber(cap)})` : '';
        return {
          text: `${item.shortLabel}${tag}`,
          callback_data: `trdcfg:lim_item:${route}:${item.key}:${panelOwnerId}:${backMode}`,
        };
      }),
    );
  }
  rows.push([{ text: `🔙 بازگشت به محدودیت ${route === 'air' ? 'هوایی' : 'دریایی'}`, callback_data: `trdcfg:lim:${route}:${panelOwnerId}:${backMode}` }]);
  return rows;
}

function buildTradeCountryListText(country: Country): string {
  const radMs = getSeaRadioactiveRemainingMs(country);
  const radLine =
    radMs > 0
      ? `\n☢️ <b>هشدار رادیواکتیوی:</b> آب‌های دریایی شما تا <b>${formatRemainingDuration(radMs)}</b> آلوده است (فقط تجارت هوایی مجاز است و خطر حمله دریایی بالاست).`
      : '';
  return [
    `🤝 <b>تجارت بین‌المللی — کشور ${escapeHtml(country.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>برای کدام کشور درخواست تجارت می‌خواهید بفرستید؟</b>',
    radLine,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildTradeCountryListKeyboard(
  db: WopDatabase,
  fromCountry: Country,
  panelOwnerId: number,
): InlineKeyboard {
  const targets = db.countries.filter((c) => c.id !== fromCountry.id);
  const rows: InlineKeyboard = [];
  for (let i = 0; i < targets.length; i += 2) {
    const pair = [targets[i], targets[i + 1]].filter(Boolean);
    rows.push(
      pair.map((t) => ({
        text: `${t.name}${t.groupId !== null ? '' : ' ⚠️'}`,
        callback_data: `grp:${panelOwnerId}:trd_to:${t.id}`,
      })),
    );
  }
  rows.push([{ text: '🖥 مهندسی سایبری', callback_data: `grp:${panelOwnerId}:cyber_esp` }]);
  rows.push([{ text: '🔙 بازگشت به پنل کشور', callback_data: `grp:${panelOwnerId}:home` }]);
  return rows;
}

function buildTradeRouteCitiesText(
  db: WopDatabase,
  fromCountry: Country,
  target: Country,
  session: UserSession,
): string {
  const route = session.tradeRoute ?? 'sea';
  const fromCity = fromCountry.cities[session.tradeFromCityIdx ?? 0] ?? fromCountry.cities[0];
  const toCity = target.cities[session.tradeToCityIdx ?? 0] ?? target.cities[0];
  const radMs = getSeaRadioactiveRemainingMs(fromCountry);
  const chTarget = resolveTradeChannelTarget(db);

  return [
    `🤝 <b>تنظیم مسیر تجارت: ${escapeHtml(fromCountry.name)} ⬅️ ${escapeHtml(target.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🛤 <b>مسیر انتخابی:</b> <b>${route === 'sea' ? '🚢 تجارت دریایی' : '✈️ تجارت هوایی'}</b>`,
    `🏙 <b>شهر مبدا:</b> <b>${escapeHtml(fromCity.name)}</b>`,
    `🏁 <b>شهر مقصد:</b> <b>${escapeHtml(toCity.name)}</b>`,
    ...(radMs > 0
      ? [
          `☢️ <b>وضعیت دریا:</b> آب‌های شما تا <b>${formatRemainingDuration(radMs)}</b> رادیواکتیوی است (مسیر دریایی قفل).`,
        ]
      : []),
    ...(chTarget
      ? [`📢 <b>چنل انتشار کاروان:</b> ${formatReadableChannelLink(chTarget)}`]
      : ['⚠️ <b>هشدار:</b> چنل تجارت هنوز توسط مالک/ادمین تنظیم نشده است.']),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>نوع مسیر و شهرهای مبدا/مقصد را انتخاب و سپس به مرحله انتخاب محموله بروید:</b>',
  ].join('\n');
}

function buildTradeRouteCitiesKeyboard(
  fromCountry: Country,
  target: Country,
  session: UserSession,
  panelOwnerId: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const route = session.tradeRoute ?? 'sea';
  const fIdx = session.tradeFromCityIdx ?? 0;
  const tIdx = session.tradeToCityIdx ?? 0;
  const radMs = getSeaRadioactiveRemainingMs(fromCountry);

  return [
    [
      {
        text: `${route === 'sea' ? '✅ ' : ''}${radMs > 0 ? '☢️ ' : ''}🚢 تجارت دریایی`,
        callback_data: `${p}:trd_route:sea`,
      },
      {
        text: `${route === 'air' ? '✅ ' : ''}✈️ تجارت هوایی`,
        callback_data: `${p}:trd_route:air`,
      },
    ],
    fromCountry.cities
      .map<InlineButton | null>((c, idx) =>
        isCityDestroyed(c)
          ? null
          : {
              text: `${fIdx === idx ? '📍' : ''}${c.name}`,
              callback_data: `${p}:trd_fcity:${idx}`,
            },
      )
      .filter((b): b is InlineButton => b !== null),
    target.cities
      .map<InlineButton | null>((c, idx) =>
        isCityDestroyed(c)
          ? null
          : {
              text: `${tIdx === idx ? '🏁' : ''}${c.name}`,
              callback_data: `${p}:trd_tcity:${idx}`,
            },
      )
      .filter((b): b is InlineButton => b !== null),
    [{ text: '➡️ مرحله بعد: چه چیزی می‌فرستید؟', callback_data: `${p}:trd_offer_menu` }],
    [{ text: '🔙 تغییر کشور مقصد', callback_data: `${p}:trade` }],
  ];
}

function buildTradeOfferItemText(
  db: WopDatabase,
  fromCountry: Country,
  target: Country,
  session: UserSession,
): string {
  const fromCity = fromCountry.cities[session.tradeFromCityIdx ?? 0] ?? fromCountry.cities[0];
  const toCity = target.cities[session.tradeToCityIdx ?? 0] ?? target.cities[0];
  const route: TradeRouteType = session.tradeRoute === 'air' ? 'air' : 'sea';
  const routeLabel = route === 'air' ? '✈️ هوایی' : '🚢 دریایی';
  const routeCfg = getTradeRouteLimitConfig(db, route);
  const cycle = getTradeCycleUsage(db, fromCountry.id, route);

  return [
    `📤 <b>انتخاب آیتم ارسالی به ${escapeHtml(target.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🛤 <b>مسیر:</b> <b>${routeLabel}</b> (${escapeHtml(fromCity?.name ?? '—')} ⬅️ ${escapeHtml(toCity?.name ?? '—')})`,
    `📦 <b>سقف هر محموله:</b> <b>${routeCfg.maxPerShipment > 0 ? formatNumber(routeCfg.maxPerShipment) : 'نامحدود'}</b>`,
    ...(cycle.maxPerCycle > 0
      ? [`🔄 <b>سهمیه باقی‌مانده چرخه:</b> <b>${formatNumber(cycle.remaining)}</b> از <b>${formatNumber(cycle.maxPerCycle)}</b>`]
      : []),
    '<b>چه چیزی می‌خواهید برای این کشور بفرستید؟</b>',
    '<i>(موشک‌های هسته‌ای و پدافندها قابل تجارت نیستند)</i>',
  ].join('\n');
}

function buildTradeItemPickerKeyboard(
  db: WopDatabase,
  fromCountry: Country,
  panelOwnerId: number,
  mode: 'offer' | 'want',
  route: TradeRouteType = 'sea',
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  const prefix = mode === 'offer' ? 'trd_offer' : 'trd_want';
  const routeCfg = getTradeRouteLimitConfig(db, route);
  const allowedItems = TRADEABLE_ITEMS.filter(
    (item) =>
      isTradeableItemKey(item.key) &&
      !PROHIBITED_NUCLEAR_TRADE_ITEMS.has(item.key) &&
      routeCfg.enabledCategories[item.category],
  );
  const rows: InlineKeyboard = [];
  for (let i = 0; i < allowedItems.length; i += 2) {
    const pair = [allowedItems[i], allowedItems[i + 1]].filter(Boolean);
    rows.push(
      pair.map((item) => {
        const stock = mode === 'offer' ? getCountryTradeItemStock(fromCountry, item.key) : null;
        const label =
          stock !== null ? `${item.shortLabel} (${formatNumber(stock)})` : item.label;
        return {
          text: label,
          callback_data: `${p}:${prefix}:${item.key}`,
        };
      }),
    );
  }
  rows.push([
    {
      text: mode === 'offer' ? '🔙 تغییر مسیر و شهرها' : '🔙 تغییر آیتم ارسالی',
      callback_data: mode === 'offer' ? `${p}:trd_to:${fromCountry.id}` : `${p}:trd_offer_menu`,
    },
  ]);
  return rows;
}

function buildTradeWantItemText(
  db: WopDatabase,
  fromCountry: Country,
  target: Country,
  session: UserSession,
): string {
  const offerItem = session.tradeOfferItem!;
  const offerAmount = session.tradeOfferAmount ?? 0;
  const route: TradeRouteType = session.tradeRoute === 'air' ? 'air' : 'sea';
  const routeCfg = getTradeRouteLimitConfig(db, route);
  return [
    `📥 <b>انتخاب آیتم درخواستی از ${escapeHtml(target.name)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🎁 <b>ارسالی شما:</b> <b>${formatNumber(offerAmount)}</b> ${escapeHtml(getTradeableItemLabel(offerItem))}`,
    `📦 <b>سقف محموله مسیر:</b> <b>${routeCfg.maxPerShipment > 0 ? formatNumber(routeCfg.maxPerShipment) : 'نامحدود'}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `<b>در مقابل، چه آیتمی از کشور ${escapeHtml(target.name)} می‌خواهید؟</b>`,
    '<i>(موشک‌های هسته‌ای و پدافندها مجاز نیستند)</i>',
  ].join('\n');
}

function buildTradeQtyPromptKeyboard(
  panelOwnerId: number,
  mode: 'offer' | 'want',
  _itemKey?: TradeableItemKey,
  _maxStock?: number,
): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  return [
    [
      { text: '🔙 بازگشت', callback_data: mode === 'offer' ? `${p}:trd_offer_menu` : `${p}:trd_want_menu` },
      { text: '❌ انصراف', callback_data: `${p}:cancel_step` },
    ],
  ];
}

function buildTradeConfirmText(
  fromCountry: Country,
  target: Country,
  session: UserSession,
): string {
  const fromCity = fromCountry.cities[session.tradeFromCityIdx ?? 0] ?? fromCountry.cities[0];
  const toCity = target.cities[session.tradeToCityIdx ?? 0] ?? target.cities[0];
  const route = session.tradeRoute === 'air' ? '✈️ هوایی' : '🚢 دریایی';
  const offerLbl = getTradeableItemLabel(session.tradeOfferItem!);
  const wantLbl = getTradeableItemLabel(session.tradeWantItem!);

  return [
    '📜 <b>پیش‌نمایش نهایی درخواست تجارت</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🌍 <b>از کشور:</b> <b>${escapeHtml(fromCountry.name)}</b> (شهر <b>${escapeHtml(fromCity.name)}</b>)`,
    `🏁 <b>به کشور:</b> <b>${escapeHtml(target.name)}</b> (شهر <b>${escapeHtml(toCity.name)}</b>)`,
    `🛤 <b>مسیر حرکت:</b> <b>${route}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🎁 <b>محموله ارسالی شما:</b> <b>${formatNumber(session.tradeOfferAmount ?? 0)}</b> ${escapeHtml(offerLbl)}`,
    `📥 <b>درخواست در مقابل:</b> <b>${formatNumber(session.tradeWantAmount ?? 0)}</b> ${escapeHtml(wantLbl)}`,
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>آیا این پیشنهاد به گروه کشور مقابل ارسال شود؟</b>',
  ].join('\n');
}

function buildTradeConfirmKeyboard(panelOwnerId: number, targetId: string): InlineKeyboard {
  const p = `grp:${panelOwnerId}`;
  return [
    [{ text: '📨 تایید و ارسال درخواست تجارت', callback_data: `${p}:trd_send` }],
    [
      { text: '🔄 ویرایش از ابتدا', callback_data: `${p}:trd_to:${targetId}` },
      { text: '❌ انصراف', callback_data: `${p}:home` },
    ],
  ];
}

function buildChannelLaunchKeyboard(tradeId: string): InlineKeyboard {
  const botUsername = getLiveBotUsername();
  const row1 = botUsername
    ? [{ text: '🚀 حمله موشکی', url: `https://t.me/${botUsername}?start=trdatk_${tradeId}` }]
    : [{ text: '🚀 حمله موشکی', callback_data: `trd_atk:start:${tradeId}` }];
  const row2 = [{ text: '🖥 مهندسی سایبری', callback_data: `trd_spy:scan:${tradeId}` }];
  return [row1, row2];
}

function buildPvTradeAttackConfirmText(
  trade: TradeOfferRecord,
  attacker: Country,
  missileKey: TradeAttackMissileKey,
): string {
  const routeEmoji = trade.route === 'sea' ? '🚢 دریایی' : '✈️ هوایی';
  const missileLabel = getTradeAttackMissileLabel(missileKey);
  const stock = attacker.military[missileKey];
  return [
    '🚀 <b>تایید حمله موشکی به محموله تجاری</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `⚔️ <b>کشور مهاجم:</b> <b>${escapeHtml(attacker.name)}</b>`,
    `💣 <b>موشک انتخابی:</b> <b>${escapeHtml(missileLabel)}</b> (موجودی: <b>${formatNumber(stock)}</b>)`,
    `🛤 <b>هدف:</b> محموله <b>${routeEmoji}</b> از <b>${escapeHtml(trade.fromCountryName)}</b> به <b>${escapeHtml(trade.toCountryName)}</b>`,
    ...(trade.route === 'sea' && missileKey === 'chemicalMissiles'
      ? ['☢️ <i>با شلیک موشک شیمیایی به محموله دریایی، آب دریای کشور مبدا تا ۲۰ دقیقه رادیواکتیوی می‌شود.</i>']
      : []),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>آیا از انجام این حمله موشکی مطمئن هستید؟</b>',
  ].join('\n');
}

function buildPvTradeAttackConfirmKeyboard(
  tradeId: string,
  missileKey: TradeAttackMissileKey,
): InlineKeyboard {
  return [
    [
      { text: '✅ تایید و شلیک', callback_data: `ta:c:${tradeId}:${missileKey}` },
      { text: '❌ انصراف', callback_data: `ta:x:${tradeId}` },
    ],
  ];
}

function buildPvTradeAttackPickerKeyboard(
  trade: TradeOfferRecord,
  attacker: Country,
): InlineKeyboard {
  const ownedMissiles = TRADE_ATTACK_MISSILES.filter((m) => attacker.military[m.key] > 0);
  const rows: InlineKeyboard = [];
  for (let i = 0; i < ownedMissiles.length; i += 2) {
    const pair = [ownedMissiles[i], ownedMissiles[i + 1]].filter(Boolean);
    rows.push(
      pair.map((m) => ({
        text: `${m.label} (${formatNumber(attacker.military[m.key])})`,
        callback_data: `ta:p:${trade.id}:${m.key}`,
      })),
    );
  }
  rows.push([{ text: '❌ انصراف', callback_data: `ta:x:${trade.id}` }]);
  return rows;
}

function executeTradeMissileStrikeAtomic(
  db: WopDatabase,
  trade: TradeOfferRecord,
  attacker: Country,
  missileKey: TradeAttackMissileKey,
  idempotencyKey?: string,
): { publicReport: string; alertText: string; actions: BotAction[] } {
  const fromCountry = db.countries.find((c) => c.id === trade.fromCountryId);
  const toCountry = db.countries.find((c) => c.id === trade.toCountryId);
  const mCfg = getMissileConfig(db);
  const power = getMissilePower(db, missileKey);
  const missileLabel = getTradeAttackMissileLabel(missileKey);
  const routeEmoji = trade.route === 'sea' ? '🚢 دریایی' : '✈️ هوایی';

  if (idempotencyKey && db.processedMissileCallbacks?.[idempotencyKey]) {
    return {
      publicReport: escapeHtml(trade.fromCountryName),
      alertText: '⚠️ این حمله قبلاً پردازش شده است.',
      actions: [],
    };
  }

  // Deduct 1 launched missile from attacker immediately
  attacker.military[missileKey] = Math.max(0, attacker.military[missileKey] - 1);

  // Unified air defense calculation against the convoy owner's operational air defenses
  const engagement = resolveMissileAttackEngagement({
    threat: missileKey,
    incomingCount: 1,
    baseInterceptionProbability: power.interceptionProbability,
    defenderCounts: {
      ironDome: fromCountry?.military.ironDome ?? 0,
      aster: fromCountry?.military.aster ?? 0,
      empDefense: fromCountry?.military.empDefense ?? 0,
      antiAir: fromCountry?.military.antiAir ?? 0,
    },
    defenderTechnology: fromCountry?.stats.technology ?? 0,
    defenderSecurity: fromCountry?.stats.security ?? 0,
    maxInterceptionCap: mCfg.maxInterceptionCap,
    defenseStrengthWeight: mCfg.defenseStrengthWeight,
  });

  const intercepted = engagement.intercepted > 0;

  if (!Array.isArray(db.missileAttackRecords)) db.missileAttackRecords = [];
  const atkId = `msl_${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  if (idempotencyKey) {
    if (!db.processedMissileCallbacks) db.processedMissileCallbacks = {};
    db.processedMissileCallbacks[idempotencyKey] = atkId;
  }

  if (intercepted) {
    db.missileAttackRecords.unshift({
      id: atkId,
      idempotencyKey: idempotencyKey ?? null,
      attackerCountryId: attacker.id,
      attackerCountryName: attacker.name,
      targetCountryId: fromCountry?.id ?? trade.fromCountryId,
      targetCountryName: fromCountry?.name ?? trade.fromCountryName,
      tradeId: trade.id,
      missileKey,
      launchCount: 1,
      baseInterceptionProbability: engagement.breakdown.baseInterceptionProbability,
      interceptionProbabilityUsed: engagement.breakdown.finalInterceptionProbability,
      defenseStrengthUsed: engagement.breakdown.defenseStrength,
      interceptedCount: 1,
      penetratedCount: 0,
      popLossPercentUsed: 0,
      treasuryLossPercentUsed: 0,
      popKilled: 0,
      treasuryLost: 0,
      cityDestroyed: false,
      createdAt: new Date().toISOString(),
    });
    saveDatabase(db);

    const interceptReport = [
      `🛡 <b>موشک شلیک‌شده به سمت کاروان تجاری رهگیری و خنثی شد!</b>`,
      '━━━━━━━━━━━━━━━━━━━━',
      `⚔️ <b>کشور مهاجم:</b> <b>${escapeHtml(attacker.name)}</b>`,
      `🚀 <b>موشک رهگیری‌شده:</b> <b>${escapeHtml(missileLabel)}</b>`,
      `🛤 <b>کاروان سالم ماند:</b> <b>${routeEmoji}</b> (${escapeHtml(trade.fromCountryName)} ⬅️ ${escapeHtml(trade.toCountryName)})`,
    ].join('\n');

    const notifyActions: BotAction[] = [];
    const chTarget = trade.channelChatId ?? resolveTradeChannelTarget(db);
    if (chTarget) {
      notifyActions.push({
        type: 'sendMessage',
        chatId: chTarget,
        replyToMessageId: trade.channelMessageId ?? undefined,
        parseMode: 'HTML',
        text: interceptReport,
      });
    }
    if (fromCountry?.groupId !== null && fromCountry?.groupId !== undefined) {
      notifyActions.push({ type: 'sendMessage', chatId: fromCountry.groupId, parseMode: 'HTML', text: interceptReport });
    }
    if (toCountry?.groupId !== null && toCountry?.groupId !== undefined && toCountry.groupId !== fromCountry?.groupId) {
      notifyActions.push({ type: 'sendMessage', chatId: toCountry.groupId, parseMode: 'HTML', text: interceptReport });
    }
    return {
      publicReport: interceptReport,
      alertText: `🛡 موشک ${missileLabel} شما پیش از اصابت به کاروان تجاری رهگیری شد و کاروان سالم ماند!`,
      actions: notifyActions,
    };
  }

  // Transactional mutation before building actions (prevents duplicate attacks)
  const nowMs = Date.now();
  trade.status = 'destroyed';
  trade.destroyedByCountryId = attacker.id;
  trade.destroyedByCountryName = attacker.name;
  trade.destroyedByMissileKey = missileKey;
  trade.destroyedAt = new Date(nowMs).toISOString();

  let radioactiveTriggered = false;
  if (missileKey === 'chemicalMissiles' && trade.route === 'sea' && fromCountry) {
    fromCountry.seaRadioactiveUntil = new Date(nowMs + SEA_RADIOACTIVE_DURATION_MS).toISOString();
    trade.radioactiveSeaTriggered = true;
    radioactiveTriggered = true;
  }

  const devCfg = getDevConfig(db);
  if (fromCountry && devCfg.welfarePenaltyOnAttack > 0) {
    fromCountry.stats.welfare = clampStatValue(
      fromCountry.stats.welfare - devCfg.welfarePenaltyOnAttack,
      devCfg.maxWelfare,
    );
  }

  db.missileAttackRecords.unshift({
    id: atkId,
    idempotencyKey: idempotencyKey ?? null,
    attackerCountryId: attacker.id,
    attackerCountryName: attacker.name,
    targetCountryId: fromCountry?.id ?? trade.fromCountryId,
    targetCountryName: fromCountry?.name ?? trade.fromCountryName,
    tradeId: trade.id,
    missileKey,
    launchCount: 1,
    baseInterceptionProbability: engagement.breakdown.baseInterceptionProbability,
    interceptionProbabilityUsed: engagement.breakdown.finalInterceptionProbability,
    defenseStrengthUsed: engagement.breakdown.defenseStrength,
    interceptedCount: 0,
    penetratedCount: 1,
    popLossPercentUsed: 0,
    treasuryLossPercentUsed: 0,
    popKilled: 0,
    treasuryLost: 0,
    cityDestroyed: false,
    createdAt: new Date(nowMs).toISOString(),
  });

  saveDatabase(db);

  // Public & channel notification: NEVER reveal cargo contents/amounts
  const publicLines = [
    `💥 <b>کاروان تجاری هدف حمله موشکی قرار گرفت و نابود شد!</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `⚔️ <b>کشور مهاجم:</b> <b>${escapeHtml(attacker.name)}</b>`,
    `🚀 <b>موشک استفاده‌شده:</b> <b>${escapeHtml(missileLabel)}</b>`,
    `🛤 <b>مسیر کاروان نابودشده:</b> <b>${routeEmoji}</b> (${escapeHtml(trade.fromCountryName)} ⬅️ ${escapeHtml(trade.toCountryName)})`,
  ];

  if (radioactiveTriggered && fromCountry) {
    publicLines.push(
      '━━━━━━━━━━━━━━━━━━━━',
      `☢️ <b>آلودگی شیمیایی و رادیواکتیوی آب‌های دریایی ${escapeHtml(fromCountry.name)}!</b>`,
      `⛔ تا <b>۲۰ دقیقه</b> امکان ارسال تجارت دریایی برای این کشور مسدود شد و خطر حمله در منطقه دریایی بالاست!`,
    );
  }

  const publicReport = publicLines.join('\n');
  const notifyActions: BotAction[] = [];

  const chTarget = trade.channelChatId ?? resolveTradeChannelTarget(db);
  if (chTarget) {
    notifyActions.push({
      type: 'sendMessage',
      chatId: chTarget,
      replyToMessageId: trade.channelMessageId ?? undefined,
      parseMode: 'HTML',
      text: publicReport,
    });
  }

  if (fromCountry?.groupId !== null && fromCountry?.groupId !== undefined) {
    notifyActions.push({
      type: 'sendMessage',
      chatId: fromCountry.groupId,
      parseMode: 'HTML',
      text: publicReport,
    });
  }
  if (
    toCountry?.groupId !== null &&
    toCountry?.groupId !== undefined &&
    toCountry.groupId !== fromCountry?.groupId
  ) {
    notifyActions.push({
      type: 'sendMessage',
      chatId: toCountry.groupId,
      parseMode: 'HTML',
      text: publicReport,
    });
  }
  if (
    attacker.groupId !== null &&
    attacker.groupId !== undefined &&
    attacker.groupId !== fromCountry?.groupId &&
    attacker.groupId !== toCountry?.groupId
  ) {
    notifyActions.push({
      type: 'sendMessage',
      chatId: attacker.groupId,
      parseMode: 'HTML',
      text: [
        `🎯 <b>حمله موشکی شما به محموله تجاری با موفقیت انجام شد!</b>`,
        '━━━━━━━━━━━━━━━━━━━━',
        `🚀 <b>موشک استفاده‌شده:</b> <b>${escapeHtml(missileLabel)}</b> (موجودی باقی‌مانده: <b>${formatNumber(attacker.military[missileKey])}</b>)`,
        `💥 <b>کاروان منهدم‌شده:</b> <b>${escapeHtml(trade.fromCountryName)}</b> ⬅️ <b>${escapeHtml(trade.toCountryName)}</b> (${routeEmoji})`,
      ].join('\n'),
    });
  }

  notifyActions.push(...buildEventsChannelAction(db, publicReport, chTarget));

  return {
    publicReport,
    alertText: `💥 کاروان تجاری با ${missileLabel} نابود شد!`,
    actions: notifyActions,
  };
}

function buildChannelMissilePickerKeyboard(
  trade: TradeOfferRecord,
  attacker: Country,
): InlineKeyboard {
  const ownedMissiles = TRADE_ATTACK_MISSILES.filter((m) => attacker.military[m.key] > 0);
  const rows: InlineKeyboard = [];
  for (let i = 0; i < ownedMissiles.length; i += 2) {
    const pair = [ownedMissiles[i], ownedMissiles[i + 1]].filter(Boolean);
    rows.push(
      pair.map((m) => ({
        text: `${m.label} (${formatNumber(attacker.military[m.key])})`,
        callback_data: `trd_atk:fire:${trade.id}:${attacker.id}:${m.key}`,
      })),
    );
  }
  rows.push([{ text: '🔙 بازگشت', callback_data: `trd_atk:back:${trade.id}` }]);
  return rows;
}

function setCountryFieldByKey(
  db: WopDatabase,
  country: Country,
  key: string,
  rawValue: string,
  actorUserId?: number,
): string {
  const actorId = actorUserId ?? getOwnerIds()[0] ?? 100000001;
  const trimmed = rawValue.trim();
  if (key === 'groupId') {
    if (trimmed === 'null' || trimmed === '0' || trimmed === 'حذف') {
      country.groupId = null;
      country.groupTitle = null;
      country.groupInitialized = false;
      return 'آیدی گروه کشور پاک شد.';
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) throw new Error('آیدی عددی گروه باید یک عدد معتبر باشد (مثال: -1001234567890).');
    country.groupId = num;
    country.groupTitle = null;
    country.groupInitialized = false;
    return `آیدی گروه به ${num} تغییر یافت.`;
  }

  if (key === 'status') {
    if (!trimmed) throw new Error('وضعیت کشور نمی‌تواند خالی باشد.');
    country.status = trimmed;
    if (/ابرقدرت|superpower/i.test(trimmed)) {
      country.isSuperpower = true;
    } else if (/نابود|destroyed|inactive|غیرفعال|عادی|ساده/i.test(trimmed)) {
      country.isSuperpower = false;
    }
    return `وضعیت کشور به «${trimmed}» تغییر یافت.`;
  }

  if (key === 'leaderId') {
    if (trimmed === 'null' || trimmed === '0' || trimmed === 'حذف') {
      recordLeaderDemoted(db, country, {
        demotedBy: actorId,
        reason: 'حذف و دیموت رهبر از پنل مالک',
      });
      return 'رهبر کشور دیموت و حذف شد (تاریخ دیموت در سوابق ثبت گردید).';
    }
    const parts = trimmed.split(/\s+/);
    const num = Number(parts[0]);
    if (!Number.isFinite(num) || num <= 0) throw new Error('آیدی عددی رهبر نامعتبر است.');
    const knownUser = db.users[String(num)];
    const leaderName = parts.slice(1).join(' ') || knownUser?.fullName || `رهبر (${num})`;
    recordLeaderAssigned(db, country, {
      leaderId: num,
      leaderName,
      leaderUsername: knownUser?.username || null,
      assignedBy: actorId,
      method: 'owner_panel',
    });
    return `رهبر کشور به ${leaderName} (${num}) تغییر یافت و با تاریخ لیدر شدن ثبت گردید.`;
  }

  const num = Number(normalizeDigits(trimmed).replace(/,/g, ''));
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('لطفاً یک عدد صحیح و غیرمنفی وارد کنید.');
  }

  const statMaxMap: Record<string, number> = {
    technology: clampStatValue(getDevConfig(db).maxTechnology, 100),
    welfare: clampStatValue(getDevConfig(db).maxWelfare, 100),
    unemployment: clampStatValue(getDevConfig(db).maxUnemployment, 100),
    health: clampStatValue(getDevConfig(db).maxHealth, 100),
    security: clampStatValue(getDevConfig(db).maxSecurity, 100),
  };
  if (key in statMaxMap) {
    const cap = statMaxMap[key];
    if (num > cap) {
      throw new Error(`حداکثر مقدار مجاز برای این شاخص ${cap} (سقف ۱۰۰) است.`);
    }
  }

  const map: Record<string, () => void> = {
    technology: () => { country.stats.technology = clampStatValue(num, statMaxMap.technology); },
    welfare: () => { country.stats.welfare = clampStatValue(num, statMaxMap.welfare); },
    unemployment: () => { country.stats.unemployment = clampStatValue(num, statMaxMap.unemployment); },
    health: () => { country.stats.health = clampStatValue(num, statMaxMap.health); },
    security: () => { country.stats.security = clampStatValue(num, statMaxMap.security); },
    treasury: () => { country.economy.treasury = num; },
    diamonds: () => { country.economy.diamonds = num; },
    economicProfit: () => { country.economy.economicProfit = num; },
    tourismProfit: () => { country.economy.tourismProfit = num; },
    workforce: () => { country.economy.workforce = num; },
    gasoline: () => { country.resources.gasoline = num; },
    diesel: () => { country.resources.diesel = num; },
    steel: () => { country.resources.steel = num; },
    iron: () => { country.resources.iron = num; },
    uranium: () => { country.resources.uranium = num; },
    food: () => { country.resources.food = num; },
    cruiseMissiles: () => { country.military.cruiseMissiles = num; },
    rockets: () => { country.military.rockets = num; },
    chemicalMissiles: () => { country.military.chemicalMissiles = num; },
    clusterMissiles: () => { country.military.clusterMissiles = num; },
    ballisticMissiles: () => { country.military.ballisticMissiles = num; },
    icbmMissiles: () => { country.military.icbmMissiles = num; },
    nuclearMissiles: () => { country.military.nuclearMissiles = num; },
    empMissiles: () => { country.military.empMissiles = num; },
    hypersonicMissiles: () => { country.military.hypersonicMissiles = num; },
    ironDome: () => { country.military.ironDome = num; },
    aster: () => { country.military.aster = num; },
    empDefense: () => { country.military.empDefense = num; },
    antiAir: () => { country.military.antiAir = num; },
    tanks: () => { country.military.tanks = num; },
    artillery: () => { country.military.artillery = num; },
    toyotaTrucks: () => { country.military.toyotaTrucks = num; },
    fighters: () => { country.military.fighters = num; },
    bombers: () => { country.military.bombers = num; },
    b2Bombers: () => { country.military.b2Bombers = num; },
    attackHelis: () => { country.military.attackHelis = num; },
    suicideDrones: () => { country.military.suicideDrones = num; },
    cyberEngineers: () => { country.military.cyberEngineers = num; },
    cyberEspionageUses: () => { country.cyberEspionageUses = Math.max(0, Math.floor(num)); },
    warships: () => { country.military.warships = num; },
    aircraftCarriers: () => { country.military.aircraftCarriers = num; },
    patrolBoats: () => { country.military.patrolBoats = num; },
    cargoShips: () => { country.military.cargoShips = num; },
    infantry: () => { country.military.infantry = num; },
  };

  if (key.startsWith('bld_')) {
    const bKey = key.slice(4) as keyof CountryBuildings;
    const spec = BUILDING_PRODUCTION_TABLE.find((s) => s.buildingKey === bKey);
    if (!spec || !country.buildings[bKey]) {
      throw new Error('ساختمان مورد نظر یافت نشد.');
    }
    const maxLvl = getDevConfig(db).buildingMaxLevel;
    const lvl = Math.floor(num);
    if (lvl > maxLvl) {
      throw new Error(`حداکثر سطح مجاز ساختمان ${maxLvl} است.`);
    }
    country.buildings[bKey].level = lvl;
    country.buildings[bKey].upgradeCost = lvl * spec.ratePerLevel;
    return `سطح ${spec.buildingLabel} به لول ${lvl} تغییر یافت.`;
  }

  if (!map[key]) {
    throw new Error('فیلد انتخاب‌شده یافت نشد.');
  }
  map[key]();
  return `مقدار جدید (${formatNumber(num)}) ذخیره شد.`;
}

function parseTradeNumericPositiveInt(rawText: string): { isNumeric: boolean; value: number | null } {
  const withoutBidi = rawText.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '');
  const normalized = normalizeDigits(withoutBidi)
    .replace(/[\uFF10-\uFF19]/g, (ch) => String(ch.charCodeAt(0) - 0xff10))
    .trim();
  if (!normalized) {
    return { isNumeric: false, value: null };
  }
  const compact = normalized.replace(/[,،٬\s\u00A0\u2009_]+/g, '');
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(compact)) {
    return { isNumeric: false, value: null };
  }
  const num = Number(compact);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num <= 0) {
    return { isNumeric: true, value: null };
  }
  return { isNumeric: true, value: num };
}

function handleSessionInput(db: WopDatabase, msg: IncomingTelegramMessage): BotAction[] | null {
  if (!msg.from) return null;
  const sessionKey = `${msg.chat.id}:${msg.from.id}`;
  const session = db.sessions[sessionKey];
  if (!session) return null;

  const text = (msg.text || '').trim();
  const isGroup = msg.chat.type === 'group' || msg.chat.type === 'supergroup';

  if (text === '/cancel' || text === 'انصراف' || text === 'لغو') {
    if (session.action === 'awaiting_payment_receipt' && session.orderId) {
      const order = db.shopOrders.find((o) => o.id === session.orderId);
      const country = order ? db.countries.find((c) => c.id === order.countryId) : undefined;
      if (order && (order.status === 'awaiting_receipt' || order.status === 'awaiting_confirm')) {
        order.status = 'cancelled';
      }
      delete db.sessions[sessionKey];
      saveDatabase(db);
      const cancelOut: BotAction[] = [
        {
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: '❌ <b>پرداخت لغو شد.</b>',
        },
        ...buildShopCancelGroupActions(db, country, msg.from),
      ];
      if (order) {
        cancelOut.push(
          ...buildPaymentDebugNoticeAction(
            db,
            `❌ <b>[Shop Debug]</b> سفارش <code>${escapeHtml(order.id)}</code> (💎 ${formatNumber(order.diamonds)} الماس — ${escapeHtml(order.countryName)}) توسط <b>${escapeHtml(order.buyerName)}</b> لغو شد.`,
          ),
        );
      }
      return cancelOut;
    }

    delete db.sessions[sessionKey];
    saveDatabase(db);
    return [{
      type: 'sendMessage',
      chatId: msg.chat.id,
      replyToMessageId: isGroup ? msg.message_id : undefined,
      text: '❌ عملیات لغو شد.',
      replyMarkup: isGroup
        ? undefined
        : isOwner(msg.from.id)
          ? buildOwnerMainKeyboard(db)
          : buildAdminPanelKeyboard(msg.from.id),
    }];
  }

  try {
    if (session.action === 'awaiting_upgrade_cost_amount' && session.upgradeId && session.costIndex !== undefined) {
      const recipe = db.upgradeRecipes.find((r) => r.id === session.upgradeId);
      if (!recipe || !recipe.costs[session.costIndex]) throw new Error('آیتم ارتقا یافت نشد.');
      const num = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(num) || num < 0) {
        throw new Error('لطفاً یک عدد صحیح و غیرمنفی وارد کنید (مثال: 200).');
      }
      recipe.costs[session.costIndex].amount = num;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ <b>مقدار شرط ${session.costIndex + 1} برای ${escapeHtml(recipe.label)} به ${formatNumber(num)} تغییر یافت.</b>\n\n${buildUpgradeRecipeEditText(recipe)}`,
        replyMarkup: buildUpgradeRecipeEditKeyboard(recipe, msg.from.id),
      }];
    }

    if (session.action === 'awaiting_upgrade_gain_amount' && session.upgradeId) {
      const recipe = db.upgradeRecipes.find((r) => r.id === session.upgradeId);
      if (!recipe) throw new Error('آیتم ارتقا یافت نشد.');
      const num = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(num) || num <= 0) {
        throw new Error('لطفاً یک عدد مثبت معتبر وارد کنید.');
      }
      recipe.gainAmount = num;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ <b>مقدار افزایش برای ${escapeHtml(recipe.label)} به +${formatNumber(num)} تغییر یافت.</b>\n\n${buildUpgradeRecipeEditText(recipe)}`,
        replyMarkup: buildUpgradeRecipeEditKeyboard(recipe, msg.from.id),
      }];
    }

    if (
      (session.action === 'awaiting_missile_power_pop' ||
        session.action === 'awaiting_missile_power_treasury' ||
        session.action === 'awaiting_missile_power_interception' ||
        session.action === 'awaiting_missile_power_pop_pct' ||
        session.action === 'awaiting_missile_power_trs_pct') &&
      session.missileKey
    ) {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ ویرایش تنظیمات جهانی موشک‌ها فقط مخصوص مالک ربات است.');
      }
      const power = db.missilePowers.find((m) => m.id === session.missileKey);
      if (!power) throw new Error('موشک یافت نشد.');
      const num = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(num) || num < 0) {
        throw new Error('لطفاً یک عدد معتبر و غیرمنفی وارد کنید.');
      }
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      if (session.action === 'awaiting_missile_power_interception') {
        const rounded = Math.round(num);
        if (rounded < 0 || rounded > 100) {
          throw new Error('احتمال رهگیری موشک باید عددی بین ۰ تا ۱۰۰ درصد باشد.');
        }
        power.interceptionProbability = rounded;
      } else if (session.action === 'awaiting_missile_power_pop_pct') {
        if (num < 0 || num > 100) {
          throw new Error('درصد تلفات جمعیت شهر باید بین ۰ تا ۱۰۰ درصد باشد.');
        }
        power.populationLossPercent = Math.round(num * 100) / 100;
        if (power.id === 'nuclearMissiles' && db.settings.missileConfig) {
          db.settings.missileConfig.nuclearPopulationLossPercent = Math.round(power.populationLossPercent);
        }
      } else if (session.action === 'awaiting_missile_power_trs_pct') {
        if (num < 0 || num > 100) {
          throw new Error('درصد خسارت خزانه باید بین ۰ تا ۱۰۰ درصد باشد.');
        }
        power.treasuryLossPercent = Math.round(num * 100) / 100;
        if (power.id === 'nuclearMissiles' && db.settings.missileConfig) {
          db.settings.missileConfig.nuclearTreasuryLossPercent = Math.round(power.treasuryLossPercent);
        }
      } else if (session.action === 'awaiting_missile_power_pop') {
        power.populationLossPercent = Math.max(0, Math.min(100, Math.round(num * 100) / 100));
        power.populationDamage = Math.round(num);
      } else {
        power.treasuryLossPercent = Math.max(0, Math.min(100, Math.round(num * 100) / 100));
        power.treasuryDamage = Math.round(num);
      }
      delete db.sessions[sessionKey];
      saveDatabase(db);
      const refreshed = getMissilePower(db, power.id);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ <b>تنظیمات موشک ${escapeHtml(refreshed.label)} با موفقیت ذخیره شد!</b>\n\n${buildMissilePowerDetailText(refreshed)}`,
        replyMarkup: buildMissilePowerDetailKeyboard(refreshed, msg.from.id, backMode),
      }];
    }

    if (
      session.action === 'awaiting_missile_launch_count' &&
      session.countryId &&
      session.targetCountryId &&
      session.cityIndex !== undefined &&
      session.missileKey
    ) {
      if (!isMissileAttackEnabled(db)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ امکان حمله موشکی هم‌اکنون توسط مدیریت (مالک/ادمین) بسته شده است.');
      }
      const attacker = db.countries.find((c) => c.id === session.countryId);
      const target = db.countries.find((c) => c.id === session.targetCountryId);
      if (!attacker || !target) throw new Error('کشور مهاجم یا هدف یافت نشد.');
      if (attacker.leaderId !== msg.from.id) {
        throw new Error('فقط رهبر کشور مجاز به شلیک موشک است.');
      }
      const count = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(count) || count <= 0 || !Number.isInteger(count)) {
        throw new Error('تعداد موشک باید یک عدد صحیح و بزرگتر از صفر باشد (مثال: 5).');
      }

      const result = executeMissileLaunch({
        db,
        attacker,
        target,
        cityIdx: session.cityIndex,
        missileKey: session.missileKey,
        launchCount: count,
        senderName: getFullName(msg.from),
        senderId: msg.from.id,
        idempotencyKey: `${msg.chat.id}:${msg.message_id}:msl_session`,
      });
      delete db.sessions[sessionKey];
      saveDatabase(db);

      const out: BotAction[] = [
        {
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: isGroup ? msg.message_id : undefined,
          parseMode: 'HTML',
          text: result.reportHtml,
          replyMarkup: [[{ text: '🔙 بازگشت به پنل کشور', callback_data: `grp:${msg.from.id}:home` }]],
        },
        ...buildEventsChannelAction(db, result.eventsChannelHtml),
        ...(result.extraActions ?? []),
      ];
      if (target.groupId !== null && target.groupId !== msg.chat.id) {
        out.push({
          type: 'sendMessage',
          chatId: target.groupId,
          parseMode: 'HTML',
          text: result.targetAlertHtml,
        });
      }
      return out;
    }

    if (session.action === 'awaiting_statement_text' && session.countryId) {
      const country = db.countries.find((c) => c.id === session.countryId);
      if (!country) throw new Error('کشور یافت نشد.');
      if (country.leaderId !== msg.from.id) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ صدور بیانیه رسمی فقط مخصوص رهبر رسمی همان کشور است!');
      }
      const photoId = msg.photoFileId || null;
      const rawSource = photoId
        ? (msg.caption ?? text ?? '')
        : (msg.text ?? msg.caption ?? '');
      const rawEntities = photoId
        ? (msg.caption ? msg.caption_entities : msg.entities)
        : (msg.text ? msg.entities : msg.caption_entities);

      const trimmedStart = rawSource.trimStart();
      const leadingTrim = rawSource.length - trimmedStart.length;
      const bodyText = trimmedStart.trimEnd();
      if (!photoId && !bodyText) {
        throw new Error('لطفاً یک عکس به همراه کپشن (یا متن بیانیه) ارسال کنید.');
      }

      const rank = 'leader';
      const authorName = getFullName(msg.from);
      const rawBody = bodyText || 'بیانیه تصویری رسمی';
      const adjustedEntities: TelegramMessageEntity[] | undefined =
        bodyText && Array.isArray(rawEntities) && rawEntities.length > 0
          ? rawEntities
              .map((e) => ({
                ...e,
                offset: e.offset - leadingTrim,
              }))
              .filter((e) => e.offset >= 0 && e.length > 0 && e.offset + e.length <= rawBody.length)
          : undefined;

      const formattedHtml = buildOfficialStatementHtml(
        country,
        authorName,
        rank,
        rawBody,
        undefined,
        msg.from.id,
        db,
        adjustedEntities,
      );
      const footerHtml = buildOfficialStatementFooterHtml(country, db);
      const stmtId = `st_${Date.now().toString(36)}${Math.floor(Math.random() * 100)}`;

      const newsTargetCh = db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim() || null;
      db.statements.unshift({
        id: stmtId,
        countryId: country.id,
        countryName: country.name,
        authorId: msg.from.id,
        authorName,
        authorRank: rank,
        text: rawBody,
        renderedHtml: formattedHtml,
        photoFileId: photoId,
        likes: [],
        channelId: newsTargetCh,
        publishedAt: new Date().toISOString(),
      });
      delete db.sessions[sessionKey];
      saveDatabase(db);

      const stmtKeyboard = buildStatementChannelKeyboard(stmtId);
      const fullVisibleLen = getTelegramHtmlVisibleLength(formattedHtml);

      const buildChannelStatementActions = (targetCh: string): BotAction[] => {
        if (photoId && fullVisibleLen <= 980) {
          return [{
            type: 'sendPhoto',
            chatId: targetCh,
            photoFileId: photoId,
            parseMode: 'HTML',
            text: formattedHtml,
            replyMarkup: stmtKeyboard,
          }];
        }

        const list: BotAction[] = [];
        if (photoId) {
          const photoHeader = footerHtml
            ? `📰 <b>بیانیه رسمی کشور ${escapeHtml(country.name)}</b>\n${footerHtml}`
            : `📰 <b>بیانیه رسمی کشور ${escapeHtml(country.name)}</b>`;
          list.push({
            type: 'sendPhoto',
            chatId: targetCh,
            photoFileId: photoId,
            parseMode: 'HTML',
            text: photoHeader,
          });
        }

        if (fullVisibleLen <= 3950) {
          list.push({
            type: 'sendMessage',
            chatId: targetCh,
            parseMode: 'HTML',
            text: formattedHtml,
            replyMarkup: stmtKeyboard,
          });
          return list;
        }

        const chunks = splitTextWithEntities(rawBody, adjustedEntities, 3600);
        chunks.forEach((chunk, idx) => {
          const isLast = idx === chunks.length - 1;
          const chunkBodyHtml = renderUserMessageEntitiesToHtml(chunk.text, chunk.entities);
          const chunkText = isLast && footerHtml ? `${chunkBodyHtml}\n\n${footerHtml}` : chunkBodyHtml;
          list.push({
            type: 'sendMessage',
            chatId: targetCh,
            parseMode: 'HTML',
            text: chunkText,
            ...(isLast ? { replyMarkup: stmtKeyboard } : {}),
          });
        });
        return list;
      };

      const outActions: BotAction[] = [];
      if (newsTargetCh) {
        outActions.push(...buildChannelStatementActions(newsTargetCh));
        const confirmText =
          fullVisibleLen <= 3500
            ? `✅ <b>بیانیه رسمی کشور ${escapeHtml(country.name)} با موفقیت در چنل نیوز (${formatReadableChannelLink(newsTargetCh)}) منتشر شد!</b>\n\n${formattedHtml}`
            : `✅ <b>بیانیه رسمی کشور ${escapeHtml(country.name)} با موفقیت به صورت کامل در چنل نیوز (${formatReadableChannelLink(newsTargetCh)}) منتشر شد!</b>`;
        outActions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: confirmText,
        });
      } else {
        const fallbackText =
          fullVisibleLen <= 3500
            ? `⚠️ <b>چنل نیوز هنوز از پنل مالک تنظیم نشده است!</b>\nبیانیه شما در گروه ثبت شد:\n\n${formattedHtml}`
            : `⚠️ <b>چنل نیوز هنوز از پنل مالک تنظیم نشده است!</b>\nبیانیه شما با موفقیت ثبت شد.`;
        outActions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: fallbackText,
        });
      }
      const evCh = db.settings.eventsChannelId?.trim();
      if (evCh && evCh !== newsTargetCh) {
        outActions.push(...buildChannelStatementActions(evCh));
      }
      return outActions;
    }

    if (session.action === 'awaiting_channel_id') {
      const normalized = normalizeChannelIdentifier(text);
      if (!normalized || (!normalized.startsWith('@') && !/^-\d+$/.test(normalized))) {
        throw new Error('آیدی کانال اصلی باید با @ شروع شود (مثال: @YourChannel)، لینک t.me/... یا آیدی عددی -100... باشد.');
      }
      db.settings.mainChannelId = normalized;
      for (const u of Object.values(db.users)) {
        u.channelVerified = false;
        u.channelVerifiedAt = null;
      }
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ کانال اصلی ربات به ${formatReadableChannelLink(normalized)} تغییر یافت! (اطمینان حاصل کنید ربات در این کانال ادمین است تا عضویت اجباری بررسی شود).\n\n${buildOwnerPanelText(db)}`,
        replyMarkup: buildOwnerMainKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_statement_channel') {
      if (text === 'حذف' || text === 'null') {
        db.settings.statementChannelId = null;
        db.settings.eventsChannelId = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: `🗑 اتصال چنل نیوز حذف شد.\n\n${buildOwnerPanelText(db)}`,
          replyMarkup: buildOwnerMainKeyboard(db),
        }];
      }
      const normalized = normalizeChannelIdentifier(text);
      if (!normalized.startsWith('@') && !/^-\d+$/.test(normalized)) {
        throw new Error('آیدی چنل باید با @ شروع شود (مثال: @WOP_News) یا آیدی عددی چنل باشد (مثال: -1001234567890).');
      }
      db.settings.statementChannelId = normalized;
      db.settings.eventsChannelId = normalized;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ چنل نیوز به ${formatReadableChannelLink(normalized)} متصل شد! (اطمینان حاصل کنید ربات در آن چنل ادمین باشد).\n\n${buildOwnerPanelText(db)}`,
        replyMarkup: buildOwnerMainKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_updates_channel') {
      if (text === 'حذف' || text === 'null') {
        db.settings.updatesChannelId = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: `🗑 اتصال چنل آپدیت‌ها حذف شد.\n\n${buildOwnerUpdatesConfigText(db)}`,
          replyMarkup: buildOwnerUpdatesConfigKeyboard(),
        }];
      }
      const normalized = normalizeChannelIdentifier(text);
      if (!normalized.startsWith('@') && !/^-\d+$/.test(normalized)) {
        throw new Error('آیدی چنل باید با @ شروع شود (مثال: @WOP_Updates) یا آیدی عددی چنل باشد (مثال: -1001234567890).');
      }
      db.settings.updatesChannelId = normalized;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ چنل آپدیت‌ها به ${formatReadableChannelLink(normalized)} متصل شد!\n\n${buildOwnerUpdatesConfigText(db)}`,
        replyMarkup: buildOwnerUpdatesConfigKeyboard(),
      }];
    }

    if (session.action === 'awaiting_updates_post') {
      if (!text) throw new Error('متن آپدیت نمی‌تواند خالی باشد.');
      const targetUpdatesCh = db.settings.updatesChannelId?.trim();
      if (!targetUpdatesCh) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('ابتدا باید آیدی چنل آپدیت‌ها را تنظیم کنید.');
      }
      const postHtml = buildUpdateAnnouncementHtml(targetUpdatesCh, text);
      const ann = registerChannelAnnouncement(db, {
        channelId: targetUpdatesCh,
        renderedHtml: postHtml,
        plainText: text,
        authorId: msg.from.id,
        authorName: getFullName(msg.from),
      });
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [
        {
          type: 'sendMessage',
          chatId: targetUpdatesCh,
          parseMode: 'HTML',
          text: postHtml,
          replyMarkup: ann.replyMarkup,
        },
        {
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: `✅ <b>اطلاعیه آپدیت با موفقیت در چنل (${formatReadableChannelLink(targetUpdatesCh)}) منتشر شد!</b>\n\n${buildOwnerUpdatesConfigText(db)}`,
          replyMarkup: buildOwnerUpdatesConfigKeyboard(),
        },
      ];
    }

    if (session.action === 'awaiting_events_channel') {
      if (text === 'حذف' || text === 'null') {
        db.settings.eventsChannelId = null;
        db.settings.statementChannelId = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: `🗑 اتصال چنل نیوز حذف شد.\n\n${buildOwnerEventsConfigText(db)}`,
          replyMarkup: buildOwnerEventsConfigKeyboard(),
        }];
      }
      const normalized = normalizeChannelIdentifier(text);
      if (!normalized.startsWith('@') && !/^-\d+$/.test(normalized)) {
        throw new Error('آیدی چنل باید با @ شروع شود (مثال: @WOP_News) یا آیدی عددی چنل باشد (مثال: -1001234567890).');
      }
      db.settings.eventsChannelId = normalized;
      db.settings.statementChannelId = normalized;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ چنل نیوز به ${formatReadableChannelLink(normalized)} متصل شد!\n\n${buildOwnerEventsConfigText(db)}`,
        replyMarkup: buildOwnerEventsConfigKeyboard(),
      }];
    }

    if (session.action === 'awaiting_main_group_id') {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط مالک ربات مجاز به تنظیم گروه اصلی است.');
      }
      if (text === 'حذف' || text === 'null') {
        db.settings.mainGroupId = null;
        db.settings.mainGroupTopicId = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: `🗑 اتصال گروه اصلی حذف شد.\n\n${buildMainGroupOwnerConfigText(db)}`,
          replyMarkup: buildMainGroupOwnerConfigKeyboard(db),
        }];
      }
      const parsed = parseGroupAndTopicInput(text);
      if (!parsed) {
        throw new Error(
          'لینک یا آیدی نامعتبر است! لینک تاپیک گروه اصلی (مثال: https://t.me/c/1234567890/42 یا https://t.me/group/42) یا آیدی عددی گروه/تاپیک (-1001234567890 یا -1001234567890/42) را بفرستید.',
        );
      }
      if (
        msg.verifiedMainGroupCheck &&
        String(msg.verifiedMainGroupCheck.groupId) === String(parsed.chatId) &&
        !msg.verifiedMainGroupCheck.ok
      ) {
        throw new Error(msg.verifiedMainGroupCheck.error || 'ربات دسترسی ارسال پیام در این گروه را ندارد.');
      }
      const effectiveGroupId =
        msg.verifiedMainGroupCheck?.ok && typeof msg.verifiedMainGroupCheck.resolvedGroupId === 'number'
          ? msg.verifiedMainGroupCheck.resolvedGroupId
          : parsed.chatId;
      const conflictCountry = db.countries.find(
        (c) => c.groupId !== null && String(c.groupId) === String(effectiveGroupId),
      );
      if (conflictCountry) {
        throw new Error(`این گروه هم‌اکنون به کشور ${conflictCountry.name} متصل است. لطفاً یک گروه مجزا برای گروه اصلی تنظیم کنید.`);
      }
      db.settings.mainGroupId = effectiveGroupId;
      db.settings.mainGroupTopicId = parsed.topicId;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ <b>گروه و تاپیک اصلی متصل شد!</b>\n<i>حتماً مطمئن شوید ربات عضو گروه است و دسترسی ارسال پیام در این تاپیک را دارد.</i>\n\n${buildMainGroupOwnerConfigText(db)}`,
        replyMarkup: buildMainGroupOwnerConfigKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_main_group_report_time') {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط مالک ربات مجاز به تغییر ساعت گزارش گروه اصلی است.');
      }
      const normalizedTime = normalizeDigits(text).trim().replace(/[.\s]/g, ':');
      const m = /^(\d{1,2}):(\d{1,2})$/.exec(normalizedTime);
      if (!m) {
        throw new Error('فرمت ساعت نامعتبر است! لطفاً به صورت 24 ساعته وارد کنید (مثال: 00:00 یا 14:30).');
      }
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
        throw new Error('ساعت باید بین 00:00 تا 23:59 باشد.');
      }
      const formattedTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      const fromMainGroup = session.returnContext === 'grp_adj';
      db.settings.mainGroupReportTime = formattedTime;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        ...(isGroup && typeof msg.message_thread_id === 'number' && msg.message_thread_id > 0
          ? { messageThreadId: msg.message_thread_id }
          : {}),
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: fromMainGroup
          ? `✅ ساعت ارسال گزارش خودکار به <b>${formattedTime}</b> تغییر یافت!\n\n${buildMainGroupInChatConfigText(db)}`
          : `✅ ساعت ارسال گزارش خودکار گروه اصلی به <b>${formattedTime}</b> تغییر یافت!\n\n${buildMainGroupOwnerConfigText(db)}`,
        replyMarkup: fromMainGroup
          ? buildMainGroupInChatConfigKeyboard(msg.from.id, db)
          : buildMainGroupOwnerConfigKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_country_field' && session.countryId && session.fieldPath) {
      const isGrpAdj = session.returnContext === 'grp_adj';
      if (isGrpAdj) {
        if (!isOwner(msg.from.id) && !isAdmin(db, msg.from.id)) {
          delete db.sessions[sessionKey];
          saveDatabase(db);
          throw new Error('⛔ فقط ادمین‌های مجاز و مالک ربات دسترسی ویرایش دارایی گروه را دارند.');
        }
        if ((session.fieldPath === 'groupId' || session.fieldPath === 'leaderId') && !isOwner(msg.from.id)) {
          delete db.sessions[sessionKey];
          saveDatabase(db);
          throw new Error('⛔ تنظیمات مالکیتی (لیدر/گروه) در پنل ادمین گروه مجاز نیست.');
        }
      } else if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ ویرایش کشور از پنل مالک فقط مخصوص مالک ربات است.');
      }
      const country = db.countries.find((c) => c.id === session.countryId);
      if (!country) throw new Error('کشور یافت نشد.');
      if (isGrpAdj && country.groupId !== msg.chat.id) {
        throw new Error('⛔ تغییرات پنل گروه فقط روی کشور همین گروه مجاز است.');
      }
      const resultMsg = setCountryFieldByKey(db, country, session.fieldPath, text, msg.from.id);
      const titleSyncAct =
        session.fieldPath === 'groupId' || session.fieldPath === 'status'
          ? syncCountryGroupTitleAction(country)
          : null;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [
        {
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: isGroup ? msg.message_id : undefined,
          parseMode: 'HTML',
          text: isGrpAdj
            ? `✅ <b>${escapeHtml(resultMsg)}</b>\n\n${buildCountryManageText(country)}`
            : `✅ ${escapeHtml(resultMsg)}\n\n${buildCountryManageText(country)}`,
          replyMarkup: isGrpAdj ? buildGroupAdjustHomeKeyboard(msg.from.id) : buildCountryManageKeyboard(country),
        },
        ...(titleSyncAct ? [titleSyncAct] : []),
      ];
    }

    if (session.action === 'awaiting_city_field' && session.countryId && session.cityIndex !== undefined) {
      const isGrpAdj = session.returnContext === 'grp_adj';
      if (isGrpAdj && !isOwner(msg.from.id) && !isAdmin(db, msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط ادمین‌های مجاز و مالک ربات دسترسی ویرایش شهرهای گروه را دارند.');
      }
      if (!isGrpAdj && !isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ ویرایش شهر از پنل مالک فقط مخصوص مالک ربات است.');
      }
      const country = db.countries.find((c) => c.id === session.countryId);
      if (!country || !country.cities[session.cityIndex]) throw new Error('شهر یافت نشد.');
      if (isGrpAdj && country.groupId !== msg.chat.id) {
        throw new Error('⛔ تغییرات پنل گروه فقط روی کشور همین گروه مجاز است.');
      }
      const city = country.cities[session.cityIndex];
      if (isCityDestroyed(city)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ این شهر به‌طور دائمی نابود شده است. برای بازیابی آن فقط از گزینه «🔄 ریست کشور» در پنل مالک استفاده کنید.');
      }
      if (session.fieldPath === 'name') {
        if (!text) throw new Error('نام شهر نمی‌تواند خالی باشد.');
        city.name = text;
      } else {
        const pop = Number(normalizeDigits(text).replace(/,/g, ''));
        if (!Number.isFinite(pop) || pop < 0) throw new Error('جمعیت باید یک عدد معتبر و غیرمنفی باشد.');
        city.population = Math.floor(pop);
        if (city.population <= 0) {
          city.population = 0;
          city.status = 'destroyed';
          city.destroyedAt = new Date().toISOString();
          city.reconstructionStartedAt = null;
          city.reconstructionEndsAt = null;
          destroyInstallationsInCityAtomic(db, country, city.id);
          if (isCountryDestroyed(country)) {
            country.status = 'نابودشده';
          }
        }
      }
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ اطلاعات شهر «<b>${escapeHtml(city.name)}</b>» با جمعیت <code>${formatNumber(city.population)}</code> به‌روزرسانی شد.`,
        replyMarkup: isGrpAdj ? buildGroupAdjustHomeKeyboard(msg.from.id) : buildCountryManageKeyboard(country),
      }];
    }

    if (session.action === 'awaiting_add_admin') {
      const parts = text.split(/\s+/);
      const targetId = Number(parts[0]);
      if (!Number.isFinite(targetId) || targetId <= 0) {
        throw new Error('آیدی عددی ادمین باید یک عدد مثبت معتبر باشد (مثال: 200000002 علی).');
      }
      if (isOwner(targetId)) {
        throw new Error('این کاربر هم‌اکنون مالک ربات است.');
      }
      if (db.admins.some((a) => a.userId === targetId)) {
        throw new Error('این کاربر قبلاً در لیست ادمین‌ها ثبت شده است.');
      }
      const name = parts.slice(1).join(' ') || db.users[String(targetId)]?.fullName || `ادمین (${targetId})`;
      db.admins.push({
        userId: targetId,
        fullName: name,
        username: db.users[String(targetId)]?.username,
        addedBy: msg.from.id,
        addedAt: new Date().toISOString(),
      });
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ <b>ادمین جدید اضافه شد:</b>\n\n👤 نام: ${escapeHtml(name)}\n🆔 آیدی: <code>${targetId}</code>`,
        replyMarkup: buildOwnerMainKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_add_country') {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ افزودن کشور جدید فقط مخصوص مالک ربات است.');
      }
      const segments = text.split('|').map((s) => s.trim());
      if (segments.length < 2 || !segments[0] || !segments[1]) {
        throw new Error(
          'فرمت صحیح نیست. مثال:\nایران نو | 🏳️ | تهران جدید | شهر دوم | شهر سوم | 25000000',
        );
      }
      const countryName = segments[0];
      const countryFlag = segments[1];
      const city1 = segments[2] || `${countryName} مرکزی`;
      const city2 = segments[3] || 'شهر دوم';
      const city3 = segments[4] || 'شهر سوم';
      const treasuryRaw = segments[5] ? Number(normalizeDigits(segments[5]).replace(/,/g, '')) : 20_000_000;
      const groupRaw = segments[6] ? Number(normalizeDigits(segments[6]).replace(/,/g, '')) : null;
      if (segments[5] && (!Number.isFinite(treasuryRaw) || treasuryRaw < 0)) {
        throw new Error('مقدار خزانه باید یک عدد صحیح غیرمنفی باشد.');
      }
      if (segments[6] && (groupRaw === null || !Number.isFinite(groupRaw))) {
        throw new Error('آیدی گروه تلگرام باید عددی معتبر باشد (مثال: -1001234567890).');
      }
      const created = createNewCountryAtomic(db, {
        name: countryName,
        flag: countryFlag,
        cities: [
          { name: city1, population: 5_000_000 },
          { name: city2, population: 2_500_000 },
          { name: city3, population: 1_500_000 },
        ],
        treasury: treasuryRaw,
        groupId: groupRaw,
      });
      if (!created.ok) {
        throw new Error(created.error);
      }
      const titleSync = syncCountryGroupTitleAction(created.country);
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [
        {
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: `✅ <b>کشور جدید با موفقیت ایجاد و فعال شد!</b>\n\n${buildCountryManageText(created.country)}`,
          replyMarkup: buildCountryManageKeyboard(created.country),
        },
        ...(titleSync ? [titleSync] : []),
      ];
    }

    if (session.action === 'awaiting_broadcast') {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ ارسال پیام همگانی فقط مخصوص مالک ربات است.');
      }
      const rawContent = (msg.caption || text || '').trim();
      const photoId = msg.photoFileId || null;
      if (!rawContent && !photoId) {
        throw new Error('متن یا تصویر پیام همگانی نمی‌تواند خالی باشد.');
      }

      const parsed = parseBroadcastInput(rawContent);
      const renderedHtml = parsed.bodyText
        ? `📣 <b>اطلاعیه سراسری سازمان ملل (WOP):</b>\n━━━━━━━━━━━━━━━━━━━━\n<b>${escapeHtml(parsed.bodyText)}</b>`
        : '📣 <b>اطلاعیه سراسری سازمان ملل (WOP)</b>';

      // Deliver strictly to unique registered country groups (NEVER private user/leader chats)
      const seenGroupIds = new Set<number>();
      const groupTargets: Array<{ countryId: string; countryName: string; chatId: number }> = [];
      for (const country of db.countries) {
        if (country.groupId === null || !Number.isFinite(country.groupId)) continue;
        if (seenGroupIds.has(country.groupId)) continue;
        seenGroupIds.add(country.groupId);
        groupTargets.push({
          countryId: country.id,
          countryName: country.name,
          chatId: country.groupId,
        });
      }

      if (groupTargets.length === 0) {
        throw new Error('⚠️ هیچ گروه کشور ثبت‌شده‌ای برای ارسال پیام همگانی یافت نشد.');
      }

      const broadcastId = `bc-${Date.now()}`;
      const deliveredNames = groupTargets.map((g) => g.countryName);
      const actions: BotAction[] = [];

      for (const target of groupTargets) {
        if (photoId) {
          actions.push({
            type: 'sendPhoto',
            chatId: target.chatId,
            photoFileId: photoId,
            parseMode: 'HTML',
            text: renderedHtml,
            replyMarkup: parsed.replyMarkup,
            broadcastDelivery: {
              broadcastId,
              countryId: target.countryId,
              countryName: target.countryName,
            },
          });
        } else {
          actions.push({
            type: 'sendMessage',
            chatId: target.chatId,
            parseMode: 'HTML',
            text: renderedHtml,
            replyMarkup: parsed.replyMarkup,
            broadcastDelivery: {
              broadcastId,
              countryId: target.countryId,
              countryName: target.countryName,
            },
          });
        }
      }

      db.broadcasts.unshift({
        id: broadcastId,
        senderId: msg.from.id,
        message: parsed.bodyText || '[تصویر پیام همگانی]',
        photoFileId: photoId,
        buttonText: parsed.buttonText,
        buttonUrl: parsed.buttonUrl,
        sentToUsers: 0,
        sentToGroups: groupTargets.length,
        failedCount: 0,
        deliveredGroupNames: deliveredNames,
        failedGroups: [],
        sentAt: new Date().toISOString(),
      });
      delete db.sessions[sessionKey];
      saveDatabase(db);

      actions.unshift({
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: [
          '📣 <b>پیام همگانی برای گروه‌های کشورهای ثبت‌شده در صف ارسال قرار گرفت!</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `💬 <b>گروه‌های هدف (بدون تکرار):</b> <code>${formatNumber(groupTargets.length)}</code> گروه کشور`,
          `🔒 <b>ارسال به پی‌وی کاربران/لیدرها:</b> <code>۰</code> <i>(ممنوع و غیرفعال)</i>`,
          `🖼 <b>رسانه:</b> ${photoId ? 'تصویر ضمیمه‌شده ✅' : 'متن'}  |  🔘 <b>دکمه شیشه‌ای:</b> ${parsed.replyMarkup ? escapeHtml(parsed.buttonText || '') : 'ندارد'}`,
          `🌍 <b>مقصدها:</b> ${deliveredNames.map((n) => escapeHtml(n)).join('، ')}`,
        ].join('\n'),
        replyMarkup: buildOwnerMainKeyboard(db),
        broadcastSummaryTarget: {
          broadcastId,
          ownerChatId: msg.chat.id,
          totalTargets: groupTargets.length,
        },
      });
      return actions;
    }

    if (session.action === 'awaiting_ban_user') {
      const parts = text.split(/\s+/);
      const targetId = Number(parts[0]);
      if (!Number.isFinite(targetId) || targetId <= 0) {
        throw new Error('آیدی عددی کاربر نامعتبر است.');
      }
      if (isOwner(targetId)) {
        throw new Error('امکان بن کردن مالک ربات وجود ندارد!');
      }
      if (isAdmin(db, targetId) && !isOwner(msg.from.id)) {
        throw new Error('ادمین نمی‌تواند ادمین دیگری را بن کند.');
      }
      const reason = parts.slice(1).join(' ') || 'تخلف از قوانین ربات';
      db.bannedUsers[String(targetId)] = {
        userId: targetId,
        username: db.users[String(targetId)]?.username,
        fullName: db.users[String(targetId)]?.fullName,
        reason,
        bannedBy: msg.from.id,
        bannedAt: new Date().toISOString(),
      };
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `🚫 کاربر <code>${targetId}</code> با موفقیت بن شد.\n📝 دلیل: ${escapeHtml(reason)}`,
        replyMarkup: isOwner(msg.from.id) ? buildOwnerMainKeyboard(db) : buildAdminPanelKeyboard(msg.from.id),
      }];
    }

    if (session.action === 'awaiting_unban_user') {
      const targetId = Number(text.trim());
      if (!Number.isFinite(targetId) || !db.bannedUsers[String(targetId)]) {
        throw new Error('این آیدی در لیست کاربران بن‌شده یافت نشد.');
      }
      delete db.bannedUsers[String(targetId)];
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ کاربر <code>${targetId}</code> از لیست بن خارج (آنبن) شد.`,
        replyMarkup: isOwner(msg.from.id) ? buildOwnerMainKeyboard(db) : buildAdminPanelKeyboard(msg.from.id),
      }];
    }

    if (session.action === 'awaiting_import_db') {
      const jsonSource = msg.documentContent || text;
      if (!jsonSource) {
        throw new Error('لطفاً فایل JSON بک‌آپ را ارسال کنید یا متن JSON را جایگذاری نمایید.');
      }
      const imported = importDatabaseJson(jsonSource);
      delete imported.sessions[sessionKey];
      saveDatabase(imported);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ <b>دیتابیس با موفقیت وارد و بازیابی شد!</b>\n🌍 کشورها: <code>${formatNumber(imported.countries.length)}</code>\n👥 کاربران: <code>${formatNumber(Object.keys(imported.users).length)}</code>\n🛡 ادمین‌ها: <code>${formatNumber(imported.admins.length)}</code>`,
        replyMarkup: buildOwnerMainKeyboard(imported),
      }];
    }

    if (session.action === 'awaiting_payment_receipt' && session.orderId) {
      const order = db.shopOrders.find((o) => o.id === session.orderId);
      if (!order) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('سفارش مورد نظر یافت نشد.');
      }
      if (order.buyerId !== msg.from.id) {
        throw new Error('فقط خریدار اصلی سفارش مجاز به ارسال رسید است.');
      }
      if (order.status !== 'awaiting_receipt') {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('این سفارش دیگر در انتظار ارسال رسید نیست.');
      }

      const receiptNote = (msg.caption || text || '').trim();
      const photoId = msg.photoFileId;
      if (!photoId && !receiptNote) {
        throw new Error('لطفاً تصویر رسید واریز یا شماره پیگیری تراکنش را ارسال کنید.');
      }

      order.status = 'pending_review';
      order.receiptPhotoFileId = photoId;
      order.receiptText = receiptNote || undefined;
      order.debugIsPhoto = Boolean(photoId);
      delete db.sessions[sessionKey];
      saveDatabase(db);

      const out: BotAction[] = [
        {
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: [
            '⏳ <b>رسید پرداخت شما دریافت شد!</b>',
            '━━━━━━━━━━━━━━━━━━━━',
            '<b>منتظر تایید ادمین باشید.</b> پس از بررسی، نتیجه در همین پی‌وی و گروه کشورتان اطلاع‌رسانی خواهد شد.',
          ].join('\n'),
        },
      ];

      const debugCaption = buildPaymentDebugOrderText(order, '⏳ در انتظار تایید ادمین');
      const debugKeyboard = buildPaymentDebugOrderKeyboard(order.id);
      const targetDebugChannel = db.settings.paymentDebugChannelId;

      if (targetDebugChannel) {
        if (photoId) {
          out.push({
            type: 'sendPhoto',
            chatId: targetDebugChannel,
            photoFileId: photoId,
            parseMode: 'HTML',
            text: debugCaption,
            replyMarkup: debugKeyboard,
          });
        } else {
          out.push({
            type: 'sendMessage',
            chatId: targetDebugChannel,
            parseMode: 'HTML',
            text: debugCaption,
            replyMarkup: debugKeyboard,
          });
        }
      } else {
        for (const ownerId of getOwnerIds()) {
          if (photoId) {
            out.push({
              type: 'sendPhoto',
              chatId: ownerId,
              photoFileId: photoId,
              parseMode: 'HTML',
              text: `⚠️ <i>چنل Payment Debugs هنوز تنظیم نشده است (ارسال به مالک):</i>\n\n${debugCaption}`,
              replyMarkup: debugKeyboard,
            });
          } else {
            out.push({
              type: 'sendMessage',
              chatId: ownerId,
              parseMode: 'HTML',
              text: `⚠️ <i>چنل Payment Debugs هنوز تنظیم نشده است (ارسال به مالک):</i>\n\n${debugCaption}`,
              replyMarkup: debugKeyboard,
            });
          }
        }
      }

      return out;
    }

    if (session.action === 'awaiting_payment_debug_channel') {
      if (text === 'حذف' || text === 'null') {
        db.settings.paymentDebugChannelId = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: `🗑 اتصال چنل Payment Debugs حذف شد.\n\n${buildOwnerShopConfigText(db)}`,
          replyMarkup: buildOwnerShopConfigKeyboard(),
        }];
      }
      const normalized = normalizeChannelIdentifier(text);
      if (!normalized.startsWith('@') && !/^-\d+$/.test(normalized)) {
        throw new Error('آیدی چنل باید با @ شروع شود (مثال: @WOP_PayDebug) یا آیدی عددی چنل باشد (مثال: -1001234567890).');
      }
      db.settings.paymentDebugChannelId = normalized;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ چنل <b>Payment debugs</b> به ${formatReadableChannelLink(normalized)} متصل شد!\n\n${buildOwnerShopConfigText(db)}`,
        replyMarkup: buildOwnerShopConfigKeyboard(),
      }];
    }

    if (session.action === 'awaiting_support_id') {
      if (text === 'حذف' || text === 'null') {
        db.settings.supportId = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: `🗑 آیدی پشتیبانی حذف شد.\n\n${buildOwnerShopConfigText(db)}`,
          replyMarkup: buildOwnerShopConfigKeyboard(),
        }];
      }
      if (!sanitizeTelegramSupportUrl(text)) {
        throw new Error('آیدی پشتیبانی باید یوزرنیم تلگرام معتبر با @ (مثال: @WOP_Support) یا آیدی عددی تلگرام باشد.');
      }
      db.settings.supportId = normalizeChannelIdentifier(text) || text.trim();
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ آیدی پشتیبانی به ${formatReadableChannelLink(db.settings.supportId)} تنظیم شد!\n\n${buildOwnerShopConfigText(db)}`,
        replyMarkup: buildOwnerShopConfigKeyboard(),
      }];
    }

    if (session.action === 'awaiting_payment_card') {
      const normalized = text.replace(/\n+/g, '|');
      const [rawCard, ...holderParts] = normalized.split('|');
      const digitsOnly = (rawCard || '').replace(/[\s-]+/g, '');
      if (!/^\d{12,20}$/.test(digitsOnly)) {
        throw new Error('فرمت کارت نامعتبر است! شماره کارت ۱۶ رقمی و در صورت نیاز با | نام صاحب حساب را بفرستید (مثال: 0000-0000-0000-1234 | علی رضایی).');
      }
      db.settings.paymentCardNumber = rawCard.trim();
      const holder = holderParts.join(' ').trim();
      if (holder) {
        db.settings.paymentCardHolder = holder;
      }
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ مشخصات کارت بانکی با موفقیت به‌روزرسانی شد!\n\n${buildOwnerShopConfigText(db)}`,
        replyMarkup: buildOwnerShopConfigKeyboard(),
      }];
    }

    if (session.action === 'awaiting_shop_pkg_price' && session.packageId) {
      const pkg = db.shopPackages.find((p) => p.id === session.packageId);
      if (!pkg) throw new Error('پکیج الماس یافت نشد.');
      const price = Number(text.replace(/,/g, ''));
      if (!Number.isFinite(price) || price <= 0) {
        throw new Error('لطفاً قیمت معتبر به تومان وارد کنید (مثال: 250000).');
      }
      pkg.priceToman = Math.round(price);
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ قیمت بسته 💎 <b>${formatNumber(pkg.diamonds)} الماس</b> به <b>${formatNumber(pkg.priceToman)} تومان</b> تغییر یافت.\n\n${buildOwnerShopPackagesText(db)}`,
        replyMarkup: buildOwnerShopPackagesKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_shop_pkg_add') {
      const parts = text.replace(/,/g, '').split(/\s+/);
      const diamonds = Number(parts[0]);
      const priceToman = Number(parts[1]);
      if (!Number.isFinite(diamonds) || !Number.isInteger(diamonds) || diamonds <= 0 || !Number.isFinite(priceToman) || priceToman <= 0) {
        throw new Error('فرمت صحیح: «تعداد_الماس فاصله قیمت_تومان» (مثال: 150 650000)');
      }
      db.shopPackages.push({
        id: `d${diamonds}_${Date.now().toString(36)}`,
        diamonds: Math.round(diamonds),
        priceToman: Math.round(priceToman),
      });
      db.shopPackages.sort((a, b) => a.diamonds - b.diamonds);
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ پکیج 💎 <b>${formatNumber(Math.round(diamonds))} الماس</b> با قیمت <b>${formatNumber(Math.round(priceToman))} تومان</b> اضافه شد!\n\n${buildOwnerShopPackagesText(db)}`,
        replyMarkup: buildOwnerShopPackagesKeyboard(db),
      }];
    }

    if (
      session.action === 'awaiting_market_trade_qty' &&
      session.countryId &&
      session.marketItemId &&
      session.tradeMode
    ) {
      if (runMarketDailyResetForDb(db)) {
        saveDatabase(db);
      }
      const country = db.countries.find((c) => c.id === session.countryId);
      const item = db.marketItems.find((m) => m.id === session.marketItemId);
      if (!country || !item) throw new Error('کشور یا کالای بازار یافت نشد.');
      if (country.leaderId !== msg.from.id) {
        throw new Error('فقط رهبر کشور مجاز به خرید و فروش در بازار آزاد است.');
      }
      if (!isMarketItemEnabled(item)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ این کالا توسط مالک غیرفعال شده است.');
      }
      const parsedQty = parseTradeNumericPositiveInt(text);
      if (isGroup && !parsedQty.isNumeric) {
        return null;
      }
      const qty = parsedQty.value;
      if (qty === null) {
        throw new Error('تعداد واردشده باید یک عدد صحیح بزرگتر از صفر باشد.');
      }
      if (qty > 10_000_000) {
        throw new Error('حداکثر تعداد مجاز در هر معامله ۱۰,۰۰۰,۰۰۰ واحد است.');
      }

      const mode = session.tradeMode;
      const sellRes = item.sellResource ?? 'treasury';
      const remaining = getMarketItemDailyRemaining(item);
      let previewLines: string[] = [];

      if (mode === 'buy') {
        if (remaining <= 0) {
          delete db.sessions[sessionKey];
          saveDatabase(db);
          throw new Error('🔴 اتمام موجودی! موجودی روزانه این کالا به پایان رسیده است (SOLD OUT).');
        }
        if (qty > remaining) {
          throw new Error(
            `⛔ مقدار درخواستی (${formatNumber(qty)}) بیشتر از موجودی باقی‌مانده بازار (${formatNumber(remaining)} واحد) است!`,
          );
        }
        const unitBuyRates = getMarketUnitBuyRates(item);
        const totalCosts = getMarketTotalBuyCosts(item, qty);
        if (totalCosts.length === 0) {
          throw new Error('هیچ شرط فعالی برای خرید این کالا تعریف نشده است.');
        }
        const missing: string[] = [];
        for (const c of totalCosts) {
          const owned = getCountryResourceAmount(country, c.resource);
          if (owned < c.amount) {
            missing.push(`${RESOURCE_LABELS[c.resource]} (نیاز: ${formatNumber(c.amount)} | کمبود ${formatNumber(c.amount - owned)})`);
          }
        }
        if (missing.length > 0) {
          throw new Error(`موجودی کافی برای خرید ${formatNumber(qty)} واحد نیست! ${missing.join(' | ')}`);
        }
        const unitSummary = unitBuyRates
          .map((u) => `${RESOURCE_LABELS[u.resource]}: <b>${formatMarketRateNumber(u.unitRate)}</b>`)
          .join(' + ');
        const totalSummary = totalCosts
          .map((c) => `${RESOURCE_LABELS[c.resource]}: <b>${formatNumber(c.amount)}</b>`)
          .join(' + ');
        previewLines = [
          `🛒 <b>پیش‌فاکتور خرید از بازار آزاد</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          [
            '<blockquote>',
            `📦 نام کالا: <b>${escapeHtml(item.label)}</b>`,
            `🔢 تعداد درخواستی: <b>${formatNumber(qty)}</b> واحد`,
            `🏷 قیمت هر ۱ واحد: ${unitSummary}`,
            `💳 قیمت کل قابل پرداخت: ${totalSummary}`,
            '',
            `📊 موجودی باقی‌مانده بازار: <b>${formatNumber(remaining)}</b> ⬅️ پس از خرید: <b>${formatNumber(remaining - qty)}</b>`,
            '</blockquote>',
          ]
            .join('\n')
            .replace('<blockquote>\n', '<blockquote>')
            .replace('\n</blockquote>', '</blockquote>'),
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>برای نهایی‌سازی خرید، دکمه تایید زیر را بزنید:</b>',
        ];
      } else {
        const targetRes = getMarketItemTargetResource(item);
        const ownedUnits = getCountryResourceAmount(country, targetRes);
        if (ownedUnits < qty) {
          throw new Error(
            `موجودی ${item.label} برای فروش ${formatNumber(qty)} واحد کافی نیست! موجودی فعلی: ${formatNumber(ownedUnits)}`,
          );
        }
        const unitSell = getMarketUnitSellRate(item);
        const totalPayout = getMarketTotalSellPayout(item, qty);
        previewLines = [
          `💰 <b>پیش‌فاکتور فروش در بازار آزاد</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          [
            '<blockquote>',
            `📦 نام کالا: <b>${escapeHtml(item.label)}</b>`,
            `🔢 تعداد درخواستی: <b>${formatNumber(qty)}</b> واحد`,
            `🏷 قیمت فروش هر ۱ واحد: <b>+${formatMarketRateNumber(unitSell.unitRate)}</b> ${RESOURCE_LABELS[sellRes]}`,
            `💵 قیمت کل دریافتی: <b>+${formatNumber(totalPayout)}</b> ${RESOURCE_LABELS[sellRes]}`,
            '',
            `🏦 دارایی شما پس از فروش: <b>${formatNumber(ownedUnits - qty)}</b> واحد`,
            '</blockquote>',
          ]
            .join('\n')
            .replace('<blockquote>\n', '<blockquote>')
            .replace('\n</blockquote>', '</blockquote>'),
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>برای نهایی‌سازی فروش، دکمه تایید زیر را بزنید:</b>',
        ];
      }

      const token = Math.random().toString(36).slice(2, 8);
      session.marketCustomQty = qty;
      session.confirmToken = token;
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: previewLines.join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید و انجام معامله', callback_data: `grp:${msg.from.id}:mkt_confirm:${item.id}:${mode}:${qty}:${token}` }],
          [{ text: '❌ انصراف', callback_data: `grp:${msg.from.id}:cancel_step` }],
        ],
      }];
    }

    if (session.action === 'awaiting_market_pack_size' && session.marketItemId) {
      const item = db.marketItems.find((m) => m.id === session.marketItemId);
      if (!item) throw new Error('کالای بازار یافت نشد.');
      const num = Number(text.replace(/,/g, ''));
      if (!Number.isFinite(num) || num <= 0 || !Number.isInteger(num)) {
        throw new Error('تعداد واحد در هر بسته باید عدد صحیح مثبت باشد (مثال: 200).');
      }
      item.packSize = num;
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ تعداد واحد هر بسته برای <b>${escapeHtml(item.label)}</b> به <b>${formatNumber(num)}</b> تغییر یافت.\n\n${buildMarketItemEditText(item)}`,
        replyMarkup: buildMarketItemEditKeyboard(item, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_market_sell_price' && session.marketItemId) {
      const item = db.marketItems.find((m) => m.id === session.marketItemId);
      if (!item) throw new Error('کالای بازار یافت نشد.');
      const num = Number(text.replace(/,/g, ''));
      if (!Number.isFinite(num) || num <= 0) {
        throw new Error('قیمت پایه فروش باید عددی مثبت باشد (مثال: 160000).');
      }
      item.sellPrice = Math.round(num);
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ قیمت پایه فروش <b>${escapeHtml(item.label)}</b> به <b>${formatNumber(item.sellPrice)}</b> تغییر یافت.\n\n${buildMarketItemEditText(item)}`,
        replyMarkup: buildMarketItemEditKeyboard(item, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_market_trend_percent' && session.marketItemId) {
      const item = db.marketItems.find((m) => m.id === session.marketItemId);
      if (!item) throw new Error('کالای بازار یافت نشد.');
      const num = Number(text.replace(/[%+,]/g, ''));
      if (!Number.isFinite(num)) {
        throw new Error('لطفاً درصد عددی معتبر وارد کنید (مثال: 25 برای صعودی یا -20 برای نزولی).');
      }
      item.trendPercent = clampTrendPercent(num);
      item.lastSuggestionNote = undefined;
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ وضعیت بازار <b>${escapeHtml(item.label)}</b> روی <b>${formatTrendBadge(item.trendPercent)}</b> تنظیم شد!\n\n${buildMarketItemEditText(item)}`,
        replyMarkup: buildMarketItemEditKeyboard(item, msg.from.id, backMode),
      }];
    }

    if (
      session.action === 'awaiting_market_buy_amount' &&
      session.marketItemId &&
      session.costIndex !== undefined
    ) {
      const item = db.marketItems.find((m) => m.id === session.marketItemId);
      if (!item || !item.buyCosts[session.costIndex]) throw new Error('شرط خرید یافت نشد.');
      const num = Number(text.replace(/,/g, ''));
      if (!Number.isFinite(num) || num < 0) {
        throw new Error('مقدار شرط خرید باید عدد صحیح و غیرمنفی باشد.');
      }
      item.buyCosts[session.costIndex].amount = Math.round(num);
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ مقدار شرط خرید ${session.costIndex + 1} برای <b>${escapeHtml(item.label)}</b> به <b>${formatNumber(Math.round(num))}</b> تغییر یافت.\n\n${buildMarketItemEditText(item)}`,
        replyMarkup: buildMarketItemEditKeyboard(item, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_market_unit_buy_price' && session.marketItemId) {
      if (!isOwner(msg.from.id)) throw new Error('⛔ فقط مالک ربات مجاز است.');
      const item = db.marketItems.find((m) => m.id === session.marketItemId);
      if (!item) throw new Error('کالای بازار یافت نشد.');
      const num = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(num) || num <= 0) {
        throw new Error('قیمت واحد خرید باید عددی مثبت باشد (مثال: 2500).');
      }
      normalizeItemToDirectUnitPricing(item);
      const firstActive = item.buyCosts.find((c) => c.enabled !== false) ?? item.buyCosts[0];
      if (!firstActive) {
        item.buyCosts.push({ resource: 'treasury', amount: Math.round(num), enabled: true });
      } else {
        firstActive.amount = Math.round(num);
      }
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ قیمت واحد خرید <b>${escapeHtml(item.label)}</b> به <b>${formatNumber(Math.round(num))}</b> تنظیم شد!\n\n${buildMarketItemEditText(item)}`,
        replyMarkup: buildMarketItemEditKeyboard(item, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_market_unit_sell_price' && session.marketItemId) {
      if (!isOwner(msg.from.id)) throw new Error('⛔ فقط مالک ربات مجاز است.');
      const item = db.marketItems.find((m) => m.id === session.marketItemId);
      if (!item) throw new Error('کالای بازار یافت نشد.');
      const num = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(num) || num <= 0) {
        throw new Error('قیمت واحد فروش باید عددی مثبت باشد (مثال: 2000).');
      }
      normalizeItemToDirectUnitPricing(item);
      item.sellPrice = Math.round(num);
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ قیمت واحد فروش <b>${escapeHtml(item.label)}</b> به <b>${formatNumber(Math.round(num))}</b> تنظیم شد!\n\n${buildMarketItemEditText(item)}`,
        replyMarkup: buildMarketItemEditKeyboard(item, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_market_daily_limit' && session.marketItemId) {
      if (!isOwner(msg.from.id)) throw new Error('⛔ فقط مالک ربات مجاز است.');
      const item = db.marketItems.find((m) => m.id === session.marketItemId);
      if (!item) throw new Error('کالای بازار یافت نشد.');
      const num = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
        throw new Error('سقف موجودی روزانه باید عدد صحیح غیرمنفی باشد (مثال: 100000).');
      }
      const before = getMarketItemDailyRemaining(item);
      item.dailyLimit = Math.round(num);
      if (item.dailyRemaining === undefined) {
        item.dailyRemaining = item.dailyLimit;
      } else {
        item.dailyRemaining = Math.min(item.dailyRemaining, item.dailyLimit);
      }
      recordMarketTransaction(db, {
        itemId: item.id,
        itemLabel: item.label,
        type: 'owner_adjust',
        userId: msg.from.id,
        quantity: item.dailyLimit,
        remainingBefore: before,
        remainingAfter: item.dailyRemaining,
        note: `تغییر سقف روزانه به ${item.dailyLimit}`,
      });
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ سقف موجودی روزانه <b>${escapeHtml(item.label)}</b> به <b>${formatNumber(item.dailyLimit)}</b> واحد تغییر یافت.\n\n${buildMarketItemEditText(item)}`,
        replyMarkup: buildMarketItemEditKeyboard(item, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_market_adjust_inventory' && session.marketItemId) {
      if (!isOwner(msg.from.id)) throw new Error('⛔ فقط مالک ربات مجاز است.');
      const item = db.marketItems.find((m) => m.id === session.marketItemId);
      if (!item) throw new Error('کالای بازار یافت نشد.');
      const raw = normalizeDigits(text).trim().replace(/,/g, '');
      const before = getMarketItemDailyRemaining(item);
      let nextVal: number;
      if (/^[+-]\d+$/.test(raw)) {
        nextVal = Math.max(0, before + Number(raw));
      } else if (/^\d+$/.test(raw)) {
        nextVal = Math.max(0, Number(raw));
      } else {
        throw new Error('لطفاً عدد دقیق (مثلاً 50000) یا افزایش/کاهش با علامت (+5000 یا -2000) وارد کنید.');
      }
      item.dailyRemaining = Math.round(nextVal);
      recordMarketTransaction(db, {
        itemId: item.id,
        itemLabel: item.label,
        type: 'owner_adjust',
        userId: msg.from.id,
        quantity: item.dailyRemaining - before,
        remainingBefore: before,
        remainingAfter: item.dailyRemaining,
        note: 'تغییر دستی موجودی توسط مالک',
      });
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ موجودی باقی‌مانده <b>${escapeHtml(item.label)}</b> از <b>${formatNumber(before)}</b> به <b>${formatNumber(item.dailyRemaining)}</b> تغییر یافت.\n\n${buildMarketItemEditText(item)}`,
        replyMarkup: buildMarketItemEditKeyboard(item, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_market_reset_time') {
      if (!isOwner(msg.from.id)) throw new Error('⛔ فقط مالک ربات مجاز است.');
      const normalizedTime = normalizeDigits(text).trim().replace(/[.\s]/g, ':');
      const m = /^(\d{1,2}):(\d{1,2})$/.exec(normalizedTime);
      if (!m) throw new Error('فرمت ساعت نامعتبر است! (مثال: 00:00 یا 04:30)');
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
        throw new Error('ساعت باید بین 00:00 تا 23:59 باشد.');
      }
      const formatted = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      db.settings.marketResetTime = formatted;
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ ساعت ریست روزانه بازار آزاد روی <b>${formatted}</b> تنظیم شد.\n\n${buildMarketConfigListText(db)}`,
        replyMarkup: buildMarketConfigListKeyboard(db, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_market_add_item') {
      if (!isOwner(msg.from.id)) throw new Error('⛔ فقط مالک ربات مجاز است.');
      const segs = text.split('|').map((s) => s.trim());
      if (segs.length < 4) {
        throw new Error('فرمت صحیح: «نام کالا | منبع_هدف | قیمت_واحد_خرید | قیمت_واحد_فروش | موجودی_روزانه» (مثال: ⛽️ بنزین ویژه | gasoline | 3000 | 2400 | 50000)');
      }
      const label = segs[0];
      const targetRes = segs[1] as UpgradeResourceKey;
      const buyPrice = Number(normalizeDigits(segs[2]).replace(/,/g, ''));
      const sellPrice = Number(normalizeDigits(segs[3]).replace(/,/g, ''));
      const dailyLimit = segs[4] ? Number(normalizeDigits(segs[4]).replace(/,/g, '')) : 100000;
      if (!label || !RESOURCE_LABELS[targetRes]) {
        throw new Error('نام کالا یا منبع هدف نامعتبر است! منابع مجاز: food, treasury, workforce, iron, steel, gasoline, diesel, uranium, diamonds');
      }
      if (!Number.isFinite(buyPrice) || buyPrice <= 0 || !Number.isFinite(sellPrice) || sellPrice <= 0) {
        throw new Error('قیمت خرید و فروش باید اعداد مثبت باشند.');
      }
      if (!Number.isFinite(dailyLimit) || dailyLimit < 0) {
        throw new Error('موجودی روزانه باید عدد غیرمنفی باشد.');
      }
      const newItem: MarketItemConfig = {
        id: `mkt_${Date.now().toString(36)}`,
        label,
        targetResource: targetRes,
        enabled: true,
        packSize: 1,
        buyCosts: [{ resource: 'treasury', amount: Math.round(buyPrice), enabled: true }],
        sellPrice: Math.round(sellPrice),
        sellResource: 'treasury',
        trendPercent: 0,
        dailyLimit: Math.round(dailyLimit),
        dailyRemaining: Math.round(dailyLimit),
        dailySold: 0,
        totalSold: 0,
        lastResetDate: null,
      };
      db.marketItems.push(newItem);
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ کالای جدید <b>${escapeHtml(newItem.label)}</b> با قیمت واحد <b>${formatNumber(Math.round(buyPrice))}</b> و موجودی روزانه <b>${formatNumber(Math.round(dailyLimit))}</b> اضافه شد!\n\n${buildMarketItemEditText(newItem)}`,
        replyMarkup: buildMarketItemEditKeyboard(newItem, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_trade_channel') {
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      if (text === 'حذف' || text === 'null') {
        db.settings.tradeChannelId = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: isGroup ? msg.message_id : undefined,
          parseMode: 'HTML',
          text: `🗑 اتصال چنل اختصاصی تجارت حذف شد (در صورت نیاز از چنل پیش‌فرض استفاده می‌شود).\n\n${buildTradeConfigText(db)}`,
          replyMarkup: buildTradeConfigKeyboard(msg.from.id, backMode),
        }];
      }
      const normalized = normalizeChannelIdentifier(text);
      if (!normalized || (!normalized.startsWith('@') && !Number.isFinite(Number(normalized)))) {
        throw new Error('آیدی چنل باید با @ شروع شود (مثال: @WOP_Trades) یا آیدی عددی -100... باشد.');
      }
      db.settings.tradeChannelId = normalized;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ چنل تجارت روی ${formatReadableChannelLink(normalized)} تنظیم شد!\n\n${buildTradeConfigText(db)}`,
        replyMarkup: buildTradeConfigKeyboard(msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_trade_sea_photo' || session.action === 'awaiting_trade_air_photo') {
      const isSea = session.action === 'awaiting_trade_sea_photo';
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      if (text === 'حذف' || text === 'پیشفرض' || text === 'پیش‌فرض') {
        if (isSea) db.settings.tradeSeaPhoto = null;
        else db.settings.tradeAirPhoto = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: isGroup ? msg.message_id : undefined,
          parseMode: 'HTML',
          text: `♻️ تصویر ${isSea ? 'تجارت دریایی' : 'تجارت هوایی'} به تصویر پیش‌فرض بازگشت.\n\n${buildTradeConfigText(db)}`,
          replyMarkup: buildTradeConfigKeyboard(msg.from.id, backMode),
        }];
      }
      const value = msg.photoFileId || text;
      if (!value) {
        throw new Error('لطفاً یک عکس ارسال کنید یا لینک/شناسه عکس بفرستید (یا عبارت «پیش‌فرض» را بنویسید).');
      }
      if (isSea) db.settings.tradeSeaPhoto = value;
      else db.settings.tradeAirPhoto = value;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ عکس جدید برای <b>${isSea ? 'تجارت دریایی' : 'تجارت هوایی'}</b> ثبت شد!\n\n${buildTradeConfigText(db)}`,
        replyMarkup: buildTradeConfigKeyboard(msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_trade_sea_text' || session.action === 'awaiting_trade_air_text') {
      const isSea = session.action === 'awaiting_trade_sea_text';
      const backMode: 'own' | 'grp' = session.fieldPath === 'grp' ? 'grp' : 'own';
      if (!text) throw new Error('متن نمی‌تواند خالی باشد.');
      if (text === 'پیشفرض' || text === 'پیش‌فرض') {
        const defSea =
          '🚢 یک محموله دریایی از کشور {fromCountry} به سمت کشور {toCountry} ارسال شد!';
        const defAir =
          '✈️ یک محموله هوایی از کشور {fromCountry} به سمت کشور {toCountry} ارسال شد!';
        if (isSea) db.settings.tradeSeaLaunchText = defSea;
        else db.settings.tradeAirLaunchText = defAir;
      } else {
        if (isSea) db.settings.tradeSeaLaunchText = text;
        else db.settings.tradeAirLaunchText = text;
      }
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ متن شروع <b>${isSea ? 'تجارت دریایی' : 'تجارت هوایی'}</b> ذخیره شد!\n\n${buildTradeConfigText(db)}`,
        replyMarkup: buildTradeConfigKeyboard(msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_trade_offer_qty') {
      if (!session.countryId || !session.targetCountryId || !session.tradeOfferItem) {
        return null;
      }
      const parsedQty = parseTradeNumericPositiveInt(text);
      if (!parsedQty.isNumeric) {
        return null;
      }
      const num = parsedQty.value;
      if (num === null) {
        throw new Error('مقدار ارسالی باید عدد صحیح و بزرگتر از صفر باشد.');
      }
      const fromCountry = db.countries.find((c) => c.id === session.countryId);
      const target = db.countries.find((c) => c.id === session.targetCountryId);
      if (!fromCountry || !target) throw new Error('اطلاعات کشور مبدا یا مقصد یافت نشد.');
      if (fromCountry.leaderId !== msg.from.id) {
        throw new Error('فقط رهبر کشور مجاز به ثبت مقدار تجارت است.');
      }
      const route: TradeRouteType = session.tradeRoute === 'air' ? 'air' : 'sea';
      const limitCheck = validateTradeItemAgainstLimits(db, {
        countryId: fromCountry.id,
        route,
        itemKey: session.tradeOfferItem,
        amount: num,
      });
      if (!limitCheck.ok) {
        throw new Error(limitCheck.reason.replace(/<[^>]+>/g, ''));
      }
      const stock = getCountryTradeItemStock(fromCountry, session.tradeOfferItem);
      if (num > stock) {
        throw new Error(`موجودی شما کافی نیست! موجودی فعلی: ${formatNumber(stock)}`);
      }
      if (isGroup) {
        lastGroupMessageIds.set(`${msg.chat.id}:${msg.from.id}`, msg.message_id);
        session.originMessageId = msg.message_id;
      }
      session.tradeOfferAmount = num;
      session.action = 'awaiting_trade_want_qty';
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: buildTradeWantItemText(db, fromCountry, target, session),
        replyMarkup: buildTradeItemPickerKeyboard(db, fromCountry, msg.from.id, 'want', route),
      }];
    }

    if (session.action === 'awaiting_trade_want_qty') {
      if (
        !session.countryId ||
        !session.targetCountryId ||
        !session.tradeOfferItem ||
        !session.tradeOfferAmount ||
        !session.tradeWantItem
      ) {
        return null;
      }
      const parsedQty = parseTradeNumericPositiveInt(text);
      if (!parsedQty.isNumeric) {
        return null;
      }
      const num = parsedQty.value;
      if (num === null) {
        throw new Error('مقدار درخواستی باید عدد صحیح و بزرگتر از صفر باشد.');
      }
      const fromCountry = db.countries.find((c) => c.id === session.countryId);
      const target = db.countries.find((c) => c.id === session.targetCountryId);
      if (!fromCountry || !target) throw new Error('اطلاعات کشور مبدا یا مقصد یافت نشد.');
      if (fromCountry.leaderId !== msg.from.id) {
        throw new Error('فقط رهبر کشور مجاز به ثبت مقدار تجارت است.');
      }
      const route: TradeRouteType = session.tradeRoute === 'air' ? 'air' : 'sea';
      const limitCheck = validateTradeItemAgainstLimits(db, {
        countryId: target.id,
        route,
        itemKey: session.tradeWantItem,
        amount: num,
      });
      if (!limitCheck.ok) {
        throw new Error(limitCheck.reason.replace(/<[^>]+>/g, ''));
      }
      session.tradeWantAmount = num;
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: buildTradeConfirmText(fromCountry, target, session),
        replyMarkup: buildTradeConfirmKeyboard(msg.from.id, target.id),
      }];
    }

    if (session.action === 'awaiting_dev_cfg_value' && session.fieldPath) {
      if (!isOwner(msg.from.id) && !isAdmin(db, msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ دسترسی ویرایش تنظیمات توسعه فقط مخصوص مالک و ادمین است.');
      }
      const cfg = getDevConfig(db);
      const colonIdx = session.fieldPath.indexOf(':');
      const backMode: 'own' | 'grp' =
        colonIdx > 0 && session.fieldPath.slice(0, colonIdx) === 'grp'
          ? 'grp'
          : isGroup
            ? 'grp'
            : 'own';
      const fieldKey = colonIdx > 0 ? session.fieldPath.slice(colonIdx + 1) : session.fieldPath;

      if (fieldKey === 'techCostTable') {
        const nums = text
          .split(/[,،\s]+/)
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isFinite(n) && n >= 0)
          .map((n) => Math.round(n));
        if (nums.length === 0) {
          throw new Error('لطفاً حداقل یک عدد معتبر با کاما جدا شده وارد کنید (مثال: 300000,600000,1000000,1500000,2000000).');
        }
        cfg.techCostTable = nums;
      } else if (fieldKey === 'weights') {
        const parts = text
          .split(/[\s,،]+/)
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isFinite(n) && n >= 0);
        if (parts.length < 3) {
          throw new Error('لطفاً ۳ عدد با فاصله وارد کنید: «پاداش_بهداشت پاداش_امنیت جریمه_بیکاری» (مثال: 2 2 2).');
        }
        cfg.welfareHighHealthBonus = Math.round(parts[0]);
        cfg.welfareHighSecurityBonus = Math.round(parts[1]);
        cfg.welfareHighUnemploymentPenalty = Math.round(parts[2]);
      } else if (fieldKey.startsWith('req_')) {
        const lvlStr = fieldKey.slice(4);
        const val = Number(text.replace(/,/g, ''));
        if (!Number.isFinite(val) || val < 0 || val > 100) {
          throw new Error('سطح تکنولوژی مورد نیاز باید عددی بین ۰ تا ۱۰۰ باشد.');
        }
        cfg.buildingTechRequirements[lvlStr] = clampStatValue(val, 100);
      } else {
        const val = Number(text.replace(/,/g, ''));
        if (!Number.isFinite(val) || val < 0) {
          throw new Error('لطفاً یک عدد صحیح و غیرمنفی وارد کنید.');
        }
        const rounded = Math.round(val);
        switch (fieldKey) {
          case 'techExtraStepCost':
            cfg.techExtraStepCost = rounded;
            break;
          case 'techGainPerUpgrade':
            if (rounded <= 0 || rounded > 100) throw new Error('مقدار افزایش تکنولوژی باید بین ۱ تا ۱۰۰ باشد.');
            cfg.techGainPerUpgrade = rounded;
            break;
          case 'buildingMaxLevel':
            if (rounded < 2 || rounded > 30) throw new Error('سقف لول ساختمان باید بین ۲ تا ۳۰ باشد.');
            cfg.buildingMaxLevel = rounded;
            break;
          case 'securityWorkforceCost':
            cfg.securityWorkforceCost = rounded;
            break;
          case 'securityGain':
            if (rounded <= 0 || rounded > 100) throw new Error('مقدار افزایش امنیت باید بین ۱ تا ۱۰۰ باشد.');
            cfg.securityGain = rounded;
            break;
          case 'healthMoneyCost':
            cfg.healthMoneyCost = rounded;
            break;
          case 'healthGain':
            if (rounded <= 0 || rounded > 100) throw new Error('مقدار افزایش بهداشت باید بین ۱ تا ۱۰۰ باشد.');
            cfg.healthGain = rounded;
            break;
          case 'unemploymentMoneyCost':
            cfg.unemploymentMoneyCost = rounded;
            break;
          case 'unemploymentWorkforceCost':
            cfg.unemploymentWorkforceCost = rounded;
            break;
          case 'unemploymentReduction':
            if (rounded <= 0 || rounded > 100) throw new Error('کاهش بیکاری باید بین ۱ تا ۱۰۰ باشد.');
            cfg.unemploymentReduction = rounded;
            break;
          case 'welfareMoneyCost':
            cfg.welfareMoneyCost = rounded;
            break;
          case 'welfareBaseGain':
            if (rounded < 1 || rounded > 100) throw new Error('سود پایه رفاه باید بین ۱ تا ۱۰۰ باشد.');
            cfg.welfareBaseGain = rounded;
            break;
          case 'welfarePenaltyOnAttack':
            if (rounded < 0 || rounded > 50) throw new Error('افت رفاه در حمله باید بین ۰ تا ۵۰ باشد.');
            cfg.welfarePenaltyOnAttack = rounded;
            break;
          default:
            throw new Error('فیلد تنظیمات یافت نشد.');
        }
      }

      db.settings.developmentConfig = cfg;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      const isReqEdit = fieldKey.startsWith('req_');
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ تنظیمات با موفقیت ذخیره شد!\n\n${isReqEdit ? buildBuildingTechReqsText(db) : buildDevConfigText(db)}`,
        replyMarkup: isReqEdit
          ? buildBuildingTechReqsKeyboard(db, msg.from.id, backMode)
          : buildDevConfigKeyboard(msg.from.id, backMode),
      }];
    }

    if (
      session.action === 'awaiting_foreign_base_name' &&
      session.countryId &&
      session.targetCountryId &&
      session.cityIndex !== undefined
    ) {
      const reqCountry = db.countries.find((c) => c.id === session.countryId);
      const hostCountry = db.countries.find((c) => c.id === session.targetCountryId);
      const city = hostCountry?.cities[session.cityIndex];
      if (!reqCountry || !hostCountry || !city) throw new Error('اطلاعات کشور یا شهر مقصد یافت نشد.');
      if (reqCountry.leaderId !== msg.from.id) {
        throw new Error('⛔ فقط رهبر رسمی کشور مجاز به ثبت نام پایگاه است.');
      }
      if (!text || text.length < 2 || text.length > 60) {
        throw new Error('نام پایگاه باید بین ۲ تا ۶۰ کاراکتر باشد.');
      }
      session.proposedName = text;
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: [
          '🏗 <b>تایید نهایی ارسال درخواست پایگاه خارجی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `🏳️ <b>کشور متقاضی:</b> <b>${escapeHtml(reqCountry.name)}</b>`,
          `🌍 <b>کشور میزبان:</b> <b>${escapeHtml(hostCountry.name)}</b>`,
          `🏙 <b>شهر انتخابی:</b> <b>${escapeHtml(city.name)}</b>`,
          `🏷 <b>نام پیشنهادی پایگاه:</b> <b>${escapeHtml(text)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<i>پس از تایید، درخواست خصوصی به گروه کشور میزبان ارسال خواهد شد.</i>',
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید و ارسال درخواست', callback_data: `grp:${msg.from.id}:base_send` }],
          [{ text: '❌ انصراف', callback_data: `grp:${msg.from.id}:cancel_step` }],
        ],
      }];
    }

    if (session.action === 'awaiting_foreign_base_rename' && session.countryId && session.baseId) {
      const country = db.countries.find((c) => c.id === session.countryId);
      const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === session.baseId);
      if (!country || !base || base.ownerCountryId !== country.id) {
        throw new Error('پایگاه مورد نظر یافت نشد یا متعلق به کشور شما نیست.');
      }
      if (country.leaderId !== msg.from.id) {
        throw new Error('⛔ فقط رهبر کشور مجاز به تغییر نام پایگاه است.');
      }
      if (!text || text.length < 2 || text.length > 60) {
        throw new Error('نام جدید پایگاه باید بین ۲ تا ۶۰ کاراکتر باشد.');
      }
      base.baseName = text;
      base.updatedAt = new Date().toISOString();
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ نام پایگاه نظامی خارجی در شهر <b>${escapeHtml(base.hostCityName)} (${escapeHtml(base.hostCountryName)})</b> به «<b>${escapeHtml(base.baseName)}</b>» تغییر یافت.`,
        replyMarkup: [[{ text: '📋 بازگشت به لیست پایگاه‌ها', callback_data: `grp:${msg.from.id}:base_list` }]],
      }];
    }

    if (
      session.action === 'awaiting_expedition_declaration' &&
      session.countryId &&
      session.targetCountryId &&
      session.cityIndex !== undefined
    ) {
      if (!isGroundCampaignEnabled(db)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ امکان لشکرکشی زمینی هم‌اکنون توسط مدیریت (مالک/ادمین) بسته شده است.');
      }
      const attacker = db.countries.find((c) => c.id === session.countryId);
      const target = db.countries.find((c) => c.id === session.targetCountryId);
      const city = target?.cities[session.cityIndex];
      if (!attacker || !target || !city) throw new Error('اطلاعات کشور یا شهر هدف یافت نشد.');
      if (attacker.leaderId !== msg.from.id) {
        throw new Error('⛔ فقط رهبر کشور مجاز به ثبت و انتشار بیانیه لشکرکشی است.');
      }
      const borderCheck = evaluateExpeditionAccess(db, attacker.id, target.id);
      if (borderCheck.mode !== 'direct_border' && borderCheck.mode !== 'approved_transit') {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error(
          borderCheck.mode === 'no_land_route'
            ? `⛔ ${borderCheck.reason}`
            : '⛔ مجوز پایگاه نظامی در کشورهای سر راه هنوز تکمیل نشده است.',
        );
      }
      const validKeySet = new Set<ConventionalMilitaryUnitKey>(CONVENTIONAL_MILITARY_UNITS.map((s) => s.key));
      const snapUnits = snapshotCountryConventionalUnits(attacker);
      const selectedUnits = Array.from(new Set(session.selectedCampaignUnits ?? [])).filter(
        (k) => validKeySet.has(k) && snapUnits[k] > 0,
      );
      if (selectedUnits.length === 0) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ هیچ یگان نظامی دارای موجودی برای این لشکرکشی انتخاب نشده است. لطفاً دوباره لشکرکشی را آغاز کنید.');
      }
      const decl = text.trim();
      if (!decl) {
        throw new Error('متن بیانیه لشکرکشی نمی‌تواند خالی باشد.');
      }
      const token = `exp_${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
      session.selectedCampaignUnits = selectedUnits;
      session.expeditionDeclaration = decl;
      session.confirmToken = token;
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);
      const selectedLines = selectedUnits.map((key) => {
        const spec = CONVENTIONAL_MILITARY_UNITS.find((s) => s.key === key)!;
        return `• ${spec.emoji} ${spec.label}: <b>${formatNumber(snapUnits[key])}</b>`;
      });
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: [
          '⚔️ <b>تایید نهایی لشکرکشی زمینی و انتشار بیانیه</b>',
          '',
          `🏳️ <b>کشور مهاجم:</b> <b>${escapeHtml(formatCountryDisplayName(attacker))}</b>`,
          '',
          `🎯 <b>کشور هدف:</b> <b>${escapeHtml(formatCountryDisplayName(target))}</b>`,
          '',
          `🏙 <b>شهر هدف:</b> <b>${escapeHtml(city.name)}</b>`,
          '',
          `🛡 <b>یگان‌های انتخاب‌شده برای عملیات (${selectedUnits.length} دسته):</b>`,
          `<blockquote>${selectedLines.join('\n')}</blockquote>`,
          '',
          '📜 <b>متن بیانیه لشکرکشی زمینی:</b>',
          `<blockquote>${escapeHtml(decl)}</blockquote>`,
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید و انتشار لشکرکشی', callback_data: `grp:${msg.from.id}:war_go:${token}` }],
          [{ text: '❌ انصراف', callback_data: `grp:${msg.from.id}:cancel_step` }],
        ],
      }];
    }

    if (
      session.action === 'awaiting_ground_war_troops' &&
      session.countryId &&
      session.targetCountryId &&
      session.cityIndex !== undefined
    ) {
      if (!isGroundCampaignEnabled(db)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ امکان لشکرکشی و جنگ زمینی هم‌اکنون توسط مدیریت (مالک/ادمین) بسته شده است.');
      }
      const attacker = db.countries.find((c) => c.id === session.countryId);
      const target = db.countries.find((c) => c.id === session.targetCountryId);
      const city = target?.cities[session.cityIndex];
      if (!attacker || !target || !city) throw new Error('اطلاعات کشور یا شهر هدف یافت نشد.');
      if (attacker.leaderId !== msg.from.id) {
        throw new Error('⛔ فقط رهبر کشور مجاز به اعزام لشکرکشی است.');
      }
      const count = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(count) || !Number.isInteger(count) || count <= 0) {
        throw new Error('تعداد نیروهای اعزامی باید عدد صحیح و بزرگتر از صفر باشد.');
      }
      if (count > attacker.military.infantry) {
        throw new Error(`موجودی پیاده‌نظام شما کافی نیست! موجودی فعلی: ${formatNumber(attacker.military.infantry)}`);
      }
      session.troopAmount = count;
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: [
          '⚔️ <b>تایید آغاز لشکرکشی زمینی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `🏳️ <b>مهاجم:</b> <b>${escapeHtml(attacker.name)}</b>`,
          `🎯 <b>هدف:</b> <b>${escapeHtml(target.name)}</b> — شهر <b>${escapeHtml(city.name)}</b>`,
          `🪖 <b>تعداد نیروی اعزامی:</b> <b>${formatNumber(count)}</b> نفر`,
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید و شروع لشکرکشی', callback_data: `grp:${msg.from.id}:war_go` }],
          [{ text: '❌ انصراف', callback_data: `grp:${msg.from.id}:cancel_step` }],
        ],
      }];
    }

    if (
      session.action === 'awaiting_base_deploy_troops' &&
      session.countryId &&
      session.baseId &&
      session.warId
    ) {
      const sender = db.countries.find((c) => c.id === session.countryId);
      const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === session.baseId);
      const war = (db.groundWars ?? []).find((w) => w.id === session.warId && w.status === 'active');
      if (!sender || !base || !war) throw new Error('اطلاعات پایگاه یا جنگ فعال یافت نشد.');
      if (sender.leaderId !== msg.from.id) throw new Error('⛔ فقط رهبر کشور مجاز به اعزام نیرو است.');
      const cls = getCountryPowerClassification(sender);
      const count = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(count) || !Number.isInteger(count) || count <= 0) {
        throw new Error('تعداد نیروهای اعزامی باید عدد صحیح و بزرگتر از صفر باشد.');
      }
      if (count > cls.maxBaseDeployTroops) {
        throw new Error(
          `تعداد واردشده (${formatNumber(count)}) از سقف مجاز ${cls.label} (${formatNumber(cls.maxBaseDeployTroops)} نیرو) بیشتر است!`,
        );
      }
      const stationedInf = Math.max(0, Math.floor(base.inventory?.infantry ?? 0));
      const useBaseStock = session.fieldPath === 'base';
      const availablePool = useBaseStock ? stationedInf : sender.military.infantry;
      if (count > availablePool) {
        throw new Error(
          useBaseStock
            ? `موجودی پیاده‌نظام مستقر در پایگاه «${base.baseName}» کافی نیست! موجودی پایگاه: ${formatNumber(stationedInf)}`
            : `موجودی پیاده‌نظام کافی نیست! موجودی فعلی: ${formatNumber(sender.military.infantry)}`,
        );
      }
      session.troopAmount = count;
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: [
          '🏗 <b>تایید اعزام نیرو از طریق پایگاه خارجی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `🏰 <b>پایگاه:</b> <b>${escapeHtml(base.baseName)}</b> (${escapeHtml(base.hostCountryName)} — ${escapeHtml(base.hostCityName)})`,
          `⚔️ <b>جنگ مرتبط:</b> ${escapeHtml(war.attackerCountryName)} ⚔️ ${escapeHtml(war.defenderCountryName)} (شهر ${escapeHtml(war.targetCityName)})`,
          `📦 <b>منبع نیرو:</b> ${useBaseStock ? 'موجودی مستقر در پایگاه' : 'ذخیره پیاده‌نظام کشور'}`,
          `🪖 <b>نیروی اعزامی:</b> <b>${formatNumber(count)}</b> نفر (سقف مجاز ${escapeHtml(cls.label)}: ${formatNumber(cls.maxBaseDeployTroops)})`,
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید و اعزام نیرو', callback_data: `grp:${msg.from.id}:bd_exec` }],
          [{ text: '❌ انصراف', callback_data: `grp:${msg.from.id}:cancel_step` }],
        ],
      }];
    }

    if (
      session.action === 'awaiting_base_assist_troops' &&
      session.countryId &&
      session.baseId &&
      session.warId
    ) {
      const hostCountry = db.countries.find((c) => c.id === session.countryId);
      const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === session.baseId);
      const ownerCountry = base ? db.countries.find((c) => c.id === base.ownerCountryId) : undefined;
      const war = (db.groundWars ?? []).find((w) => w.id === session.warId && w.status === 'active');
      if (!hostCountry || !base || !ownerCountry || !war) {
        throw new Error('اطلاعات پایگاه، کشور مالک یا جنگ فعال یافت نشد.');
      }
      if (hostCountry.leaderId !== msg.from.id) {
        throw new Error('⛔ فقط رهبر کشور میزبان مجاز به درخواست کمک نظامی است.');
      }
      const ownerCap = getCountryPowerClassification(ownerCountry);
      const count = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(count) || !Number.isInteger(count) || count <= 0) {
        throw new Error('تعداد نیروی درخواستی باید عدد صحیح و بزرگتر از صفر باشد.');
      }
      if (count > ownerCap.maxBaseDeployTroops) {
        throw new Error(
          `سقف مجاز اعزام از سوی ${ownerCountry.name} (${ownerCap.label}) برابر ${formatNumber(ownerCap.maxBaseDeployTroops)} نیرو است!`,
        );
      }
      session.troopAmount = count;
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: [
          '🆘 <b>تایید ارسال درخواست کمک نظامی از پایگاه خارجی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `🏰 <b>پایگاه:</b> <b>${escapeHtml(base.baseName)}</b> (شهر ${escapeHtml(base.hostCityName)})`,
          `🤝 <b>کشور مالک پایگاه:</b> <b>${escapeHtml(ownerCountry.name)}</b>`,
          `⚔️ <b>جنگ مرتبط:</b> ${escapeHtml(war.attackerCountryName)} ⚔️ ${escapeHtml(war.defenderCountryName)}`,
          `🪖 <b>نیروی درخواستی:</b> <b>${formatNumber(count)}</b> نفر`,
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ ارسال درخواست کمک', callback_data: `grp:${msg.from.id}:ba_send` }],
          [{ text: '❌ انصراف', callback_data: `grp:${msg.from.id}:cancel_step` }],
        ],
      }];
    }

    if (session.action === 'awaiting_missile_cfg_value' && session.fieldPath) {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ دسترسی ویرایش تنظیمات جهانی موشکی، پدافند و بازسازی فقط مخصوص مالک ربات است.');
      }
      const mCfg = getMissileConfig(db);
      const colonIdx = session.fieldPath.indexOf(':');
      const backMode: 'own' | 'grp' =
        colonIdx > 0 && session.fieldPath.slice(0, colonIdx) === 'grp'
          ? 'grp'
          : isGroup
            ? 'grp'
            : 'own';
      const fieldKey = colonIdx > 0 ? session.fieldPath.slice(colonIdx + 1) : session.fieldPath;
      const val = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(val) || val < 0) {
        throw new Error('لطفاً یک عدد صحیح و غیرمنفی وارد کنید.');
      }
      const rounded = Math.round(val);
      switch (fieldKey) {
        case 'maxInterceptionCap':
          if (rounded < 10 || rounded > 99) throw new Error('سقف حداکثر احتمال رهگیری پدافند باید بین ۱۰ تا ۹۹ درصد باشد.');
          mCfg.maxInterceptionCap = rounded;
          break;
        case 'defenseStrengthWeight':
          if (rounded < 0 || rounded > 200) throw new Error('ضریب قدرت پدافند باید بین ۰ تا ۲۰۰ درصد باشد.');
          mCfg.defenseStrengthWeight = rounded;
          break;
        case 'nuclearPopulationLossPercent':
          if (rounded < 0 || rounded > 100) throw new Error('درصد تلفات جمعیت باید بین ۰ تا ۱۰۰ باشد.');
          mCfg.nuclearPopulationLossPercent = rounded;
          {
            const nuke = db.missilePowers.find((m) => m.id === 'nuclearMissiles');
            if (nuke) nuke.populationLossPercent = rounded;
          }
          break;
        case 'nuclearTreasuryLossPercent':
          if (rounded < 0 || rounded > 100) throw new Error('درصد خسارت خزانه باید بین ۰ تا ۱۰۰ باشد.');
          mCfg.nuclearTreasuryLossPercent = rounded;
          {
            const nuke = db.missilePowers.find((m) => m.id === 'nuclearMissiles');
            if (nuke) nuke.treasuryLossPercent = rounded;
          }
          break;
        case 'nuclearWelfarePenalty':
          if (rounded < 0 || rounded > 100) throw new Error('افت رفاه باید بین ۰ تا ۱۰۰ باشد.');
          mCfg.nuclearWelfarePenalty = rounded;
          break;
        case 'reconstructionMoneyCost':
          mCfg.reconstructionMoneyCost = rounded;
          break;
        case 'reconstructionWorkforceCost':
          mCfg.reconstructionWorkforceCost = rounded;
          break;
        case 'reconstructionDurationSeconds':
          if (rounded < 5 || rounded > 604_800) throw new Error('مدت بازسازی باید بین ۵ تا ۶۰۴۸۰۰ ثانیه باشد.');
          mCfg.reconstructionDurationSeconds = rounded;
          break;
        default:
          throw new Error('فیلد تنظیمات موشکی یافت نشد.');
      }
      db.settings.missileConfig = mCfg;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: `✅ تنظیمات با موفقیت ذخیره شد!\n\n${buildMissileNuclearConfigText(db)}`,
        replyMarkup: buildMissileNuclearConfigKeyboard(msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_global_reward_treasury' || session.action === 'awaiting_global_reward_diamonds') {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط مالک ربات مجاز به توزیع پاداش همگانی است.');
      }
      const num = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(num) || !Number.isInteger(num) || num <= 0) {
        throw new Error('مقدار پاداش باید یک عدد صحیح و بزرگتر از صفر باشد (مقادیر منفی یا صفر مجاز نیست).');
      }
      const mode = session.rewardMode ?? 'treasury';
      if (session.action === 'awaiting_global_reward_treasury') {
        session.rewardTreasuryAmount = num;
        if (mode === 'both') {
          session.action = 'awaiting_global_reward_diamonds';
          session.updatedAt = new Date().toISOString();
          saveDatabase(db);
          return [{
            type: 'sendMessage',
            chatId: msg.chat.id,
            parseMode: 'HTML',
            text: `💰 پول خزانه: <b>+${formatNumber(num)}</b> ثبت شد.\n💎 اکنون <b>تعداد الماس</b> پاداش برای هر کشور فعال را وارد کنید:`,
            replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
          }];
        }
      } else {
        session.rewardDiamondAmount = num;
      }

      const active = getEligibleActiveCountries(db);
      if (active.length === 0) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⚠️ هیچ کشور فعال و ثبت‌شده‌ای برای دریافت پاداش یافت نشد.');
      }
      const confirmToken = `rw_${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
      session.confirmToken = confirmToken;
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);

      const trsAmt = session.rewardTreasuryAmount ?? 0;
      const diaAmt = session.rewardDiamondAmount ?? 0;
      const amtLines: string[] = [];
      if (trsAmt > 0) amtLines.push(`💰 <b>پول خزانه برای هر کشور:</b> <b>+${formatNumber(trsAmt)}</b>`);
      if (diaAmt > 0) amtLines.push(`💎 <b>الماس برای هر کشور:</b> <b>+${formatNumber(diaAmt)}</b>`);

      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: [
          '🎁 <b>پیش‌نمایش و تایید نهایی پاداش همگانی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          ...amtLines,
          `🟢 <b>کشورهای فعال دریافت‌کننده (${active.length} کشور):</b> ${active.map((c) => escapeHtml(c.name)).join('، ')}`,
          `⏭ <b>کشورهای غیرفعال/ثبت‌نشده (نادیده گرفته‌شده):</b> <b>${db.countries.length - active.length}</b> کشور`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>آیا توزیع پاداش را تایید می‌کنید؟</b>',
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید و توزیع پاداش همگانی', callback_data: `own:rwd_exec:${confirmToken}` }],
          [{ text: '❌ انصراف', callback_data: 'own:cancel_step' }],
        ],
      }];
    }

    if (
      session.action === 'awaiting_base_transfer_qty' &&
      session.countryId &&
      session.baseId &&
      session.baseTransferItem
    ) {
      const country = db.countries.find((c) => c.id === session.countryId);
      const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === session.baseId);
      if (!country || !base || base.ownerCountryId !== country.id) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ پایگاه نظامی خارجی یا کشور مالک یافت نشد.');
      }
      if (country.leaderId !== msg.from.id) {
        throw new Error('⛔ فقط رهبر رسمی کشور مالک مجاز به انتقال نیرو به این پایگاه است.');
      }
      const itemKey = session.baseTransferItem;
      if (PROHIBITED_BASE_TRANSFER_KEYS.has(itemKey) || !isPermittedBaseTransferKey(itemKey)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('☢️⛔ انتقال سلاح‌های هسته‌ای، شیمیایی و الکترومغناطیسی مجاز نیست!');
      }
      const parsedQty = parseTradeNumericPositiveInt(text);
      if (isGroup && !parsedQty.isNumeric) {
        return null;
      }
      const qty = parsedQty.value;
      if (qty === null) {
        throw new Error('تعداد انتقال باید عدد صحیح و بزرگتر از صفر باشد.');
      }
      const countryStock = Math.max(0, Math.floor(country.military[itemKey] ?? 0));
      if (qty > countryStock) {
        throw new Error(`⛔ موجودی ${PERMITTED_BASE_TRANSFER_META[itemKey].label} کافی نیست! موجودی فعلی: ${formatNumber(countryStock)}`);
      }
      const capInfo = getBaseTransferRemainingCapacity(db, base, itemKey);
      if (qty > capInfo.remaining) {
        throw new Error(`⛔ ظرفیت باقی‌مانده پایگاه کافی نیست! ظرفیت باقی‌مانده: ${formatNumber(capInfo.remaining)}`);
      }

      const xferToken = `bx_${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
      session.baseTransferQty = qty;
      session.confirmToken = xferToken;
      session.updatedAt = new Date().toISOString();
      saveDatabase(db);

      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: [
          '🚚 <b>پیش‌نمایش و تایید انتقال به پایگاه خارجی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `🏰 <b>پایگاه مقصد:</b> <b>${escapeHtml(base.baseName)}</b> (${escapeHtml(base.hostCountryName)} — ${escapeHtml(base.hostCityName)})`,
          `📦 <b>آیتم انتخاب‌شده:</b> <b>${escapeHtml(PERMITTED_BASE_TRANSFER_META[itemKey].label)}</b>`,
          `🏦 <b>موجودی فعلی کشور:</b> <b>${formatNumber(countryStock)}</b>`,
          `📤 <b>مقدار انتقال:</b> <b>${formatNumber(qty)}</b>`,
          `📉 <b>موجودی باقی‌مانده کشور پس از انتقال:</b> <b>${formatNumber(countryStock - qty)}</b>`,
          `🏗 <b>ظرفیت باقی‌مانده پایگاه پس از انتقال:</b> <b>${formatNumber(capInfo.remaining - qty)}</b>`,
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید و اجرای انتقال', callback_data: `grp:${msg.from.id}:base_xexec:${xferToken}` }],
          [{ text: '❌ انصراف', callback_data: `grp:${msg.from.id}:cancel_step` }],
        ],
      }];
    }

    if (session.action === 'awaiting_land_expedition_image') {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ تنظیم تصویر بیانیه لشکرکشی فقط مخصوص مالک ربات است.');
      }
      if (text === 'حذف' || text === 'null') {
        db.settings.landExpeditionImageFileId = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: '🗑 <b>تصویر بیانیه لشکرکشی زمینی حذف شد.</b>',
          replyMarkup: buildOwnerMainKeyboard(db),
        }];
      }
      const value = msg.photoFileId || text.trim();
      if (!value) {
        throw new Error('لطفاً یک عکس ارسال کنید یا file_id معتبر تصویر را وارد کنید.');
      }
      db.settings.landExpeditionImageFileId = value;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: '✅ <b>تصویر اختصاصی «بیانیه لشکرکشی زمینی» با موفقیت ذخیره شد!</b>',
        replyMarkup: buildOwnerMainKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_top_rankings_time') {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط مالک ربات مجاز به تغییر ساعت گزارش برترین‌ها است.');
      }
      const normalizedTime = normalizeDigits(text).trim().replace(/[.\s]/g, ':');
      const m = /^(\d{1,2}):(\d{1,2})$/.exec(normalizedTime);
      if (!m) {
        throw new Error('فرمت ساعت نامعتبر است! لطفاً به صورت 24 ساعته وارد کنید (مثال: 23:30 یا 00:00).');
      }
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
        throw new Error('ساعت باید بین 00:00 تا 23:59 باشد.');
      }
      const formattedTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      const curCfg = getTopRankingsConfig(db);
      db.settings.topRankingsConfig = {
        ...curCfg,
        sendTime: formattedTime,
      };
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ ساعت ارسال گزارش برترین‌ها به <b>${formattedTime}</b> (تهران) تنظیم شد!\n\n${buildOwnerTopRankingsText(db)}`,
        replyMarkup: buildOwnerTopRankingsKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_top_rankings_count') {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط مالک ربات مجاز به تغییر تنظیمات گزارش برترین‌ها است.');
      }
      const cleanNum = normalizeDigits(text).trim();
      const count = Number(cleanNum);
      if (!Number.isInteger(count) || count < 1 || count > 10) {
        throw new Error('لطفاً یک عدد صحیح بین 1 تا 10 وارد کنید (مثال: 3).');
      }
      const curCfg = getTopRankingsConfig(db);
      db.settings.topRankingsConfig = {
        ...curCfg,
        topCount: count,
      };
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ تعداد نفرات برتر هر بخش روی <b>${formatNumber(count)} کشور اول</b> تنظیم شد!\n\n${buildOwnerTopRankingsText(db)}`,
        replyMarkup: buildOwnerTopRankingsKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_custom_emoji_value' && session.customEmojiTarget) {
      const access = canAccessCustomEmojiMenu(db, msg.from.id);
      if (!access.allowed) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error(access.reason || '⛔ دسترسی غیرمجاز');
      }
      const fieldParts = (session.fieldPath ?? '').split(':');
      const mode: 'own' | 'adm' = fieldParts[0] === 'adm' ? 'adm' : 'own';
      const hasTab = fieldParts.length >= 3;
      const tab: EmojiPanelTab = hasTab ? normalizeEmojiTab(fieldParts[1]) : 'u';
      const pageNum = Math.max(0, Number((hasTab ? fieldParts[2] : fieldParts[1]) ?? 0) || 0);
      const targetEmoji = session.customEmojiTarget;
      const entities = [...(msg.entities ?? []), ...(msg.caption_entities ?? [])];
      const customEnt = entities.find(
        (e) => e.type === 'custom_emoji' && e.custom_emoji_id && /^\d{10,24}$/.test(e.custom_emoji_id),
      );
      let customId = customEnt?.custom_emoji_id?.trim() ?? '';
      if (!customId) {
        const cleanDigits = normalizeDigits(text).replace(/\s+/g, '');
        if (/^\d{10,24}$/.test(cleanDigits)) {
          customId = cleanDigits;
        }
      }
      if (!customId) {
        throw new Error(
          '⚠️ لطفاً یک ایموجی پرمیوم واقعی از تلگرام ارسال کنید یا آیدی عددی ۱۰ تا ۲۴ رقمی ایموجی را بفرستید.',
        );
      }
      if (!db.settings.customEmojiMap) {
        db.settings.customEmojiMap = {};
      }
      db.settings.customEmojiMap[targetEmoji] = customId;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      const preview = db.settings.customEmojisEnabled
        ? renderUiEmoji(targetEmoji, db.settings.customEmojiMap)
        : targetEmoji;
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: [
          `✅ <b>ایموجی پرمیوم برای ${targetEmoji} با موفقیت ثبت شد!</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `👁 <b>پیش‌نمایش:</b> ${preview}`,
          `🆔 <b>آیدی ثبت‌شده:</b> <code>${escapeHtml(customId)}</code>`,
          db.settings.customEmojisEnabled
            ? ''
            : '<i>ℹ️ ایموجی ذخیره شد و تیک ✅ خورد (حالت نمایش فعلاً دیفالت است تا مالک فعال کند).</i>',
          '',
          buildCustomEmojiPanelText(db, mode, pageNum, tab),
        ].filter((line, i, arr) => !(line === '' && arr[i - 1] === '')).join('\n'),
        replyMarkup: buildCustomEmojiPanelKeyboard(db, mode, pageNum, tab),
      }];
    }

    if (session.action === 'awaiting_custom_emoji_pair') {
      const access = canAccessCustomEmojiMenu(db, msg.from.id);
      if (!access.allowed) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error(access.reason || '⛔ دسترسی غیرمجاز');
      }
      const fieldParts = (session.fieldPath ?? '').split(':');
      const mode: 'own' | 'adm' = fieldParts[0] === 'adm' ? 'adm' : 'own';
      const hasTab = fieldParts.length >= 3;
      const tab: EmojiPanelTab = hasTab ? normalizeEmojiTab(fieldParts[1]) : 'c';
      const pageNum = Math.max(0, Number((hasTab ? fieldParts[2] : fieldParts[1]) ?? 0) || 0);
      const rawBody = msg.text ?? msg.caption ?? '';
      const entities = [...(msg.entities ?? []), ...(msg.caption_entities ?? [])];
      const customEnt = entities.find(
        (e) => e.type === 'custom_emoji' && e.custom_emoji_id && /^\d{10,24}$/.test(e.custom_emoji_id),
      );
      let targetEmoji = '';
      let customId = '';

      if (customEnt?.custom_emoji_id) {
        customId = customEnt.custom_emoji_id.trim();
        const beforeText = rawBody.slice(0, customEnt.offset).trim();
        if (beforeText.length > 0) {
          targetEmoji = beforeText.split(/\s+/)[0] ?? '';
        } else {
          targetEmoji = rawBody.slice(customEnt.offset, customEnt.offset + customEnt.length).trim();
        }
      } else {
        const tokens = rawBody.trim().split(/\s+/).filter(Boolean);
        if (tokens.length >= 2) {
          const maybeId = normalizeDigits(tokens[tokens.length - 1] ?? '');
          if (/^\d{10,24}$/.test(maybeId)) {
            targetEmoji = tokens[0] ?? '';
            customId = maybeId;
          }
        }
      }

      if (!targetEmoji || !customId) {
        throw new Error(
          '⚠️ لطفاً خود ایموجی پرمیوم را ارسال کنید (مثال: فقط همان ایموجی پرمیوم یا «🔥 ایموجی_پرمیوم» یا «🔥 5368324170671202286»).',
        );
      }
      if (!db.settings.customEmojiMap) {
        db.settings.customEmojiMap = {};
      }
      db.settings.customEmojiMap[targetEmoji] = customId;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      const preview = db.settings.customEmojisEnabled
        ? renderUiEmoji(targetEmoji, db.settings.customEmojiMap)
        : targetEmoji;
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: [
          `✅ <b>ایموجی پرمیوم سفارشی ${targetEmoji} با موفقیت ثبت شد!</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `👁 <b>پیش‌نمایش:</b> ${preview}`,
          `🆔 <b>آیدی ثبت‌شده:</b> <code>${escapeHtml(customId)}</code>`,
          db.settings.customEmojisEnabled
            ? ''
            : '<i>ℹ️ ایموجی ذخیره شد و تیک ✅ خورد (حالت نمایش فعلاً دیفالت است تا مالک فعال کند).</i>',
          '',
          buildCustomEmojiPanelText(db, mode, pageNum, tab),
        ].filter((line, i, arr) => !(line === '' && arr[i - 1] === '')).join('\n'),
        replyMarkup: buildCustomEmojiPanelKeyboard(db, mode, pageNum, tab),
      }];
    }

    if (session.action === 'awaiting_mil_power_percent' && session.milUnitKey) {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ تنظیم قدرت نظامی فقط مخصوص مالک ربات است.');
      }
      const unitSpec = CONVENTIONAL_MILITARY_UNITS.find((u) => u.key === session.milUnitKey);
      if (!unitSpec) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('یگان نظامی یافت نشد.');
      }
      const cleanNum = normalizeDigits(text).replace(/[%\s,]/g, '');
      const val = Number(cleanNum);
      if (!Number.isFinite(val) || !Number.isInteger(val) || val < 0 || val > 200) {
        throw new Error('درصد قدرت باید یک عدد صحیح بین ۰ تا ۲۰۰ باشد.');
      }
      if (!db.settings.militaryUnitPowerMultipliers) {
        db.settings.militaryUnitPowerMultipliers = {};
      }
      db.settings.militaryUnitPowerMultipliers[unitSpec.key] = clampMilitaryMultiplier(val);
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ <b>درصد قدرت «${unitSpec.emoji} ${escapeHtml(unitSpec.label)}» روی ${val}% ذخیره شد!</b>\n\n${buildOwnerMilitaryPowerUnitText(db, unitSpec.key)}`,
        replyMarkup: buildOwnerMilitaryPowerUnitKeyboard(unitSpec.key),
      }];
    }

    if (session.action === 'awaiting_pop_boost_cfg' && session.fieldPath) {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ تنظیمات افزایش جمعیت فقط مخصوص مالک ربات است.');
      }
      const fieldParts = session.fieldPath.split(':');
      const targetField = fieldParts[0];
      const backPage = Math.max(0, Number(fieldParts[1] ?? 0) || 0);
      const val = Number(normalizeDigits(text).replace(/[,\s]/g, ''));
      const minAllowed = targetField === 'step' ? 1000 : 0;
      if (!Number.isFinite(val) || !Number.isInteger(val) || val < minAllowed) {
        throw new Error(
          targetField === 'step'
            ? 'مقدار افزایش جمعیت باید عدد صحیح و حداقل ۱,۰۰۰ نفر باشد.'
            : 'مقدار غذا باید عدد صحیح و غیرمنفی باشد.',
        );
      }
      const cfg = getPopulationBoostConfig(db);
      if (targetField === 'step') cfg.populationStep = val;
      else if (targetField === 'base') cfg.baseFoodCost = val;
      else if (targetField === 'inc') cfg.foodCostIncrement = val;
      db.settings.populationBoostConfig = cfg;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ <b>تنظیم جدید ذخیره شد!</b>\n\n${buildOwnerPopBoostDashboardText(db, backPage)}`,
        replyMarkup: buildOwnerPopBoostDashboardKeyboard(db, backPage),
      }];
    }

    if (session.action === 'awaiting_cyber_cost_amt' && session.fieldPath !== undefined) {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط مالک ربات مجاز به تغییر هزینه مهندسی سایبری است.');
      }
      const idx = Number(session.fieldPath);
      const val = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(val) || !Number.isInteger(val) || val < 0) {
        throw new Error('مقدار منبع باید عدد صحیح و غیرمنفی باشد.');
      }
      const cfg = getCyberEspionageConfig(db);
      if (!Number.isInteger(idx) || idx < 0 || idx >= cfg.costs.length) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('آیتم مورد نظر یافت نشد.');
      }
      cfg.costs[idx].amount = val;
      cfg.costs[idx].enabled = val > 0;
      db.settings.cyberEspionageConfig = normalizeCyberEspionageConfig(cfg);
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ <b>مقدار هزینه مهندسی سایبری بروزرسانی شد!</b>\n\n${buildOwnerCyberConfigText(db)}`,
        replyMarkup: buildOwnerCyberConfigKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_base_limit_value' && session.fieldPath) {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط مالک ربات مجاز به تغییر ظرفیت پایگاه‌های خارجی است.');
      }
      const val = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(val) || !Number.isInteger(val) || val < 0) {
        throw new Error('مقدار ظرفیت باید عدد صحیح و غیرمنفی باشد.');
      }
      const lim = getForeignBaseLimits(db);
      const fk = session.fieldPath;
      if (fk === 'maxInfantry') lim.maxInfantry = val;
      else if (fk === 'maxMissiles') lim.maxMissiles = val;
      else if (fk === 'maxArmorAndVehicles') lim.maxArmorAndVehicles = val;
      else if (fk === 'maxAirUnits') lim.maxAirUnits = val;
      else throw new Error('فیلد ظرفیت نامعتبر است.');

      db.settings.foreignBaseLimits = normalizeForeignBaseLimits(lim);
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ <b>ظرفیت پایگاه خارجی با موفقیت ذخیره شد!</b>\n\n${buildForeignBaseLimitsText(db)}`,
        replyMarkup: buildForeignBaseLimitsKeyboard(),
      }];
    }

    if (session.action === 'awaiting_trade_limit_value' && session.fieldPath) {
      if (!isOwner(msg.from.id) && !isAdmin(db, msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط مالک و ادمین مجاز به تنظیم محدودیت‌های تجارت هستند.');
      }
      const val = Number(normalizeDigits(text).replace(/,/g, ''));
      if (!Number.isFinite(val) || !Number.isInteger(val) || val < 0) {
        throw new Error('مقدار محدودیت باید عدد صحیح و غیرمنفی (۰ برای نامحدود) باشد.');
      }
      // fieldPath format: <route>:<fieldOrItem>:<backMode> e.g. air:maxPerShipment:own or sea:item:iron:own
      const fpParts = session.fieldPath.split(':');
      const route: TradeRouteType = fpParts[0] === 'air' ? 'air' : 'sea';
      const kind = fpParts[1];
      const backMode: 'own' | 'grp' = fpParts[fpParts.length - 1] === 'grp' ? 'grp' : 'own';
      const cfg = getTradeLimitsConfig(db);
      const routeCfg = route === 'air' ? cfg.air : cfg.sea;
      let backToItems = false;

      if (kind === 'maxPerShipment') {
        routeCfg.maxPerShipment = val;
      } else if (kind === 'maxPerCycle') {
        routeCfg.maxPerCycle = val;
      } else if (kind === 'cycleHours') {
        if (val < 1 || val > 720) {
          throw new Error('طول چرخه باید بین ۱ تا ۷۲۰ ساعت باشد.');
        }
        routeCfg.cycleWindowSeconds = val * 3600;
      } else if (kind === 'item') {
        const itemKey = fpParts[2];
        if (!itemKey || PROHIBITED_NUCLEAR_TRADE_ITEMS.has(itemKey) || !isTradeableItemKey(itemKey)) {
          throw new Error('این کالا قابل تنظیم در محدودیت تجارت نیست.');
        }
        if (!routeCfg.perItemMaxShipment) routeCfg.perItemMaxShipment = {};
        if (val <= 0) {
          delete routeCfg.perItemMaxShipment[itemKey];
        } else {
          routeCfg.perItemMaxShipment[itemKey] = val;
        }
        backToItems = true;
      } else {
        throw new Error('فیلد محدودیت تجارت نامعتبر است.');
      }

      db.settings.tradeLimitsConfig = normalizeTradeLimitsConfig(cfg);
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: backToItems
          ? `✅ <b>سقف اختصاصی کالا بروزرسانی شد!</b>\n\n${buildTradeItemLimitsText(db, route)}`
          : `✅ <b>محدودیت تجارت بروزرسانی شد!</b>\n\n${buildTradeRouteLimitsText(db, route)}`,
        replyMarkup: backToItems
          ? buildTradeItemLimitsKeyboard(db, route, msg.from.id, backMode)
          : buildTradeRouteLimitsKeyboard(db, route, msg.from.id, backMode),
      }];
    }

    if (session.action === 'awaiting_complaint_group') {
      if (!isOwner(msg.from.id)) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⛔ فقط مالک ربات مجاز به تنظیم گروه شکایات است.');
      }
      if (text === 'حذف' || text === 'null') {
        db.settings.complaintGroupId = null;
        db.settings.complaintTopicId = null;
        delete db.sessions[sessionKey];
        saveDatabase(db);
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: `🗑 اتصال گروه شکایات حذف شد.\n\n${buildOwnerComplaintGroupConfigText(db)}`,
          replyMarkup: buildOwnerComplaintGroupConfigKeyboard(db),
        }];
      }
      const parsed = parseComplaintGroupInput(text);
      if (!parsed) {
        throw new Error(
          'لینک یا آیدی نامعتبر است! لینک تاپیک شکایات (مثال: https://t.me/c/1234567890/42 یا https://t.me/group/42) یا آیدی عددی گروه/تاپیک (-1001234567890/42) را بفرستید.',
        );
      }
      db.settings.complaintGroupId = parsed.chatId;
      db.settings.complaintTopicId = parsed.topicId;
      delete db.sessions[sessionKey];
      saveDatabase(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `✅ <b>گروه و تاپیک شکایات تنظیم شد!</b>\n<i>حتماً مطمئن شوید ربات عضو گروه است و دسترسی ارسال پیام در تاپیک شکایات را دارد.</i>\n\n${buildOwnerComplaintGroupConfigText(db)}`,
        replyMarkup: buildOwnerComplaintGroupConfigKeyboard(db),
      }];
    }

    if (session.action === 'awaiting_complaint_text' && session.countryId) {
      const country = db.countries.find((c) => c.id === session.countryId);
      if (!country) throw new Error('کشور مورد نظر یافت نشد.');
      if (country.leaderId !== msg.from.id) {
        throw new Error('⛔ فقط رهبر رسمی کشور مجاز به ثبت شکایت است.');
      }
      if (!db.settings.complaintGroupId) {
        delete db.sessions[sessionKey];
        saveDatabase(db);
        throw new Error('⚠️ گروه شکایات هنوز توسط مالک تنظیم نشده است.');
      }
      const reason = text.trim();
      if (reason.length < 3) {
        throw new Error('متن شکایت خیلی کوتاه است؛ لطفاً موضوع شکایت را واضح بنویسید (حداقل ۳ کاراکتر).');
      }
      if (reason.length > 1500) {
        throw new Error('متن شکایت نمی‌تواند بیشتر از ۱۵۰۰ کاراکتر باشد.');
      }
      const targetLabel = session.complaintTargetLabel?.trim() || 'موضوع عمومی';
      const cmpId = `cmp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const record: ComplaintRecord = {
        id: cmpId,
        countryId: country.id,
        countryName: country.name,
        countryFlag: country.flag,
        leaderId: msg.from.id,
        leaderName: getFullName(msg.from),
        leaderUsername: msg.from.username ?? null,
        targetLabel,
        reason,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      if (!Array.isArray(db.complaints)) db.complaints = [];
      db.complaints.unshift(record);
      delete db.sessions[sessionKey];
      saveDatabase(db);

      const leaderDisplay = msg.from.username
        ? `@${escapeHtml(msg.from.username)}`
        : formatClickableUser(msg.from.id, record.leaderName);
      const reviewText = [
        '⚖️ <b>درخواست ثبت شکایت جدید (نیازمند بررسی)</b>',
        '━━━━━━━━━━━━━━━━━━━━',
        `🏛 <b>شکایت رهبر کشور ${country.flag ? `${escapeHtml(country.flag)} ` : ''}${escapeHtml(country.name)} از ${escapeHtml(targetLabel)}</b>`,
        `👤 <b>شاکی:</b> ${leaderDisplay}`,
        '',
        `<blockquote>${escapeHtml(reason)}</blockquote>`,
        '━━━━━━━━━━━━━━━━━━━━',
        '<b>در صورت تایید، این شکایت در تاپیک شکایات منتشر می‌شود:</b>',
      ].join('\n');
      const reviewMarkup: InlineKeyboard = [[
        { text: '✅ تایید شکایت', callback_data: `cmp_rev:approve:${cmpId}` },
        { text: '❌ رد شکایت', callback_data: `cmp_rev:reject:${cmpId}` },
      ]];

      const reviewerIds = Array.from(
        new Set([
          ...getOwnerIds(),
          ...db.admins.map((a) => a.userId),
        ]),
      ).filter((id) => Number.isFinite(id) && id > 0);

      const out: BotAction[] = [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: isGroup ? msg.message_id : undefined,
        parseMode: 'HTML',
        text: [
          '✅ <b>شکایت شما ثبت شد!</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `📌 <b>موضوع:</b> شکایت از <b>${escapeHtml(targetLabel)}</b>`,
          '⏳ <i>شکایت برای بررسی و تایید به پی‌وی ادمین‌ها و مالک ارسال گردید و پس از تایید در گروه شکایات منتشر می‌شود.</i>',
        ].join('\n'),
      }];

      for (const revId of reviewerIds) {
        out.push({
          type: 'sendMessage',
          chatId: revId,
          parseMode: 'HTML',
          text: reviewText,
          replyMarkup: reviewMarkup,
        });
      }
      return out;
    }

    // Explicit guard: NEVER return null when a conversation session is active!
    throw new Error('ورودی با مرحله فعلی همخوانی نداشت یا اطلاعات مرحله ناقص است.');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطا در پردازش ورودی';
    const cancelCallback =
      session.action === 'awaiting_payment_receipt' && session.orderId
        ? `shop:cancel:${session.orderId}`
        : isGroup
          ? `grp:${msg.from.id}:cancel_step`
          : isOwner(msg.from.id)
            ? 'own:cancel_step'
            : 'adm:cancel_step';
    return [{
      type: 'sendMessage',
      chatId: msg.chat.id,
      replyToMessageId: isGroup ? msg.message_id : undefined,
      parseMode: 'HTML',
      text: `⚠️ ${escapeHtml(message)}\n\nلطفاً دوباره ارسال کنید یا دکمه «❌ انصراف» را بزنید:`,
      replyMarkup: [[{ text: '❌ انصراف', callback_data: cancelCallback }]],
    }];
  }

  return null;
}

function tagInteractivePanels(
  actions: BotAction[],
  chatId: number | string,
  ownerUserId: number,
): BotAction[] {
  return actions.map((act) => {
    if (
      act.chatId === chatId &&
      Array.isArray(act.replyMarkup) &&
      act.replyMarkup.length > 0 &&
      (act.type === 'sendMessage' || act.type === 'sendPhoto' || act.type === 'editMessageText' || act.type === 'editMessageCaption')
    ) {
      return { ...act, trackPanel: { ownerUserId } };
    }
    return act;
  });
}

export function processIncomingMessage(msg: IncomingTelegramMessage): BotAction[] {
  return formatBotActionsVisuals(processIncomingMessageCore(msg));
}

function processIncomingMessageCore(msg: IncomingTelegramMessage): BotAction[] {
  const db = loadDatabase();
  const from = msg.from;

  if (from && !from.is_bot) {
    const profileChanged = trackUser(db, from, msg.chat.type === 'private');
    if (profileChanged) {
      saveDatabase(db);
    } else {
      scheduleDatabaseFlush(db);
    }
  }

  // Banned user check
  if (from && isBanned(db, from.id)) {
    if (msg.chat.type === 'private') {
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `⛔ شما از ربات مسدود شده‌اید.\n📢 کانال اصلی: ${formatReadableChannelLink(getMandatoryChannelId(db))}`,
      }];
    }
    return [];
  }

  // Handle Private Chat (PV)
  if (msg.chat.type === 'private') {
    if (!from) return [];

    // Mandatory channel subscription enforced for EVERYONE (users, admins, owners)
    if (!ensureMandatoryChannelMembership(db, from, msg.isChannelMember)) {
      const chId = getMandatoryChannelId(db);
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: buildMandatoryJoinText(chId),
        replyMarkup: buildMandatoryJoinKeyboard(chId),
      }];
    }

    const trimmedPvText = (msg.text || '').trim();
    const shopStartMatch = /^\/start\s+shop_(.+)$/i.exec(trimmedPvText);
    if (shopStartMatch) {
      const rest = shopStartMatch[1].trim();
      const matchedCountry = db.countries.find((c) => rest.startsWith(`${c.id}_`));
      const pkgId = matchedCountry ? rest.slice(matchedCountry.id.length + 1) : '';
      const matchedPkg = matchedCountry ? db.shopPackages.find((p) => p.id === pkgId) : undefined;

      if (matchedCountry && matchedPkg && matchedCountry.leaderId === from.id) {
        if (!db.settings.botEnabled && !isOwner(from.id)) {
          return [{
            type: 'sendMessage',
            chatId: msg.chat.id,
            parseMode: 'HTML',
            text: '🔌 ربات در حال حاضر توسط مالک خاموش است.',
          }];
        }
        const sessionKey = `${msg.chat.id}:${from.id}`;
        if (db.sessions[sessionKey]?.action === 'awaiting_payment_receipt') {
          delete db.sessions[sessionKey];
        }
        const order = createShopOrderRecord(db, matchedCountry, from, matchedPkg);
        saveDatabase(db);
        return [
          {
            type: 'sendMessage',
            chatId: msg.chat.id,
            parseMode: 'HTML',
            text: buildPvShopConfirmText(order),
            replyMarkup: buildPvShopConfirmKeyboard(order.id),
            trackPanel: { ownerUserId: from.id },
          },
          ...buildPaymentDebugNoticeAction(
            db,
            `🛒 <b>[Shop Debug]</b> لیدر <b>${escapeHtml(order.buyerName)}</b> (<code>${order.buyerId}</code>) سفارش <code>${escapeHtml(order.id)}</code> برای 💎 <b>${formatNumber(order.diamonds)} الماس</b> (${escapeHtml(order.countryName)}) را در پی‌وی باز کرد.`,
          ),
        ];
      }

      if (isOwner(from.id) || isAdmin(db, from.id)) {
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: '⛔ فقط رهبر رسمی همان کشور مجاز به خرید الماس از لینک فروشگاه آن کشور است.',
        }];
      }
      // Normal users forging shop deep links fall straight through to Join Us Now!
    }

    // Trade Missile Attack Deep Link in PV: /start trdatk_<tradeId>
    const tradeAtkStartMatch = /^\/start\s+trdatk_([A-Za-z0-9_-]+)$/i.exec(trimmedPvText);
    if (tradeAtkStartMatch) {
      if (!db.settings.botEnabled && !isOwner(from.id)) {
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: '🔌 ربات در حال حاضر توسط مالک خاموش شده است.',
        }];
      }
      if (!isMissileAttackEnabled(db)) {
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: '⛔ امکان حمله موشکی هم‌اکنون توسط مدیریت (مالک/ادمین) بسته شده است.',
        }];
      }

      const tradeId = tradeAtkStartMatch[1].trim();
      const trade = db.trades.find((t) => t.id === tradeId);
      if (!trade) {
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: '⛔ کاروان تجاری مورد نظر یافت نشد.',
        }];
      }

      // Check if cargo already arrived
      if (trade.status === 'in_transit' && trade.arrivesAt && Date.now() >= Date.parse(trade.arrivesAt)) {
        const dueActions = completeTradeDelivery(db, trade);
        saveDatabase(db);
        return [
          {
            type: 'sendMessage',
            chatId: msg.chat.id,
            parseMode: 'HTML',
            text: '🏁 این محموله تجاری هم‌اکنون به مقصد رسیده و دیگر قابل حمله نیست.',
          },
          ...dueActions,
        ];
      }

      if (trade.status !== 'in_transit') {
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text:
            trade.status === 'completed'
              ? '🏁 این محموله تجاری به مقصد رسیده و دیگر قابل حمله نیست.'
              : '💥 این محموله تجاری قبلاً نابود شده است.',
        }];
      }

      const ledCountries = db.countries.filter((c) => c.leaderId === from.id);
      if (ledCountries.length === 0) {
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: '⛔ فقط رهبر رسمی یک کشور مجاز به انجام حمله موشکی به محموله‌های تجاری است.',
        }];
      }

      // Self-attack prevention: a country cannot attack its own outgoing or incoming shipment
      if (ledCountries.some((c) => c.id === trade.fromCountryId || c.id === trade.toCountryId)) {
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: '⛔ یک کشور نمی‌تواند به محموله تجاری ارسالی یا دریافتی خودش حمله موشکی کند!',
        }];
      }

      const attacker =
        ledCountries.find((c) => TRADE_ATTACK_MISSILES.some((m) => c.military[m.key] > 0)) ??
        ledCountries[0];
      const ownedMissiles = TRADE_ATTACK_MISSILES.filter((m) => attacker.military[m.key] > 0);
      if (ownedMissiles.length === 0) {
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: '⛔ شما هیچ‌کدام از موشک‌های مجاز حمله به تجارت (راکت، کروز، بالستیک، قاره‌پیما، خوشه‌ای، شیمیایی) را در انبار ندارید.',
        }];
      }

      if (ownedMissiles.length === 1) {
        const onlyMissile = ownedMissiles[0].key;
        return [{
          type: 'sendMessage',
          chatId: msg.chat.id,
          parseMode: 'HTML',
          text: buildPvTradeAttackConfirmText(trade, attacker, onlyMissile),
          replyMarkup: buildPvTradeAttackConfirmKeyboard(trade.id, onlyMissile),
          trackPanel: { ownerUserId: from.id },
        }];
      }

      const routeEmoji = trade.route === 'sea' ? '🚢 دریایی' : '✈️ هوایی';
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: [
          `🎯 <b>انتخاب موشک برای حمله به محموله تجاری</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `⚔️ <b>کشور مهاجم:</b> <b>${escapeHtml(attacker.name)}</b>`,
          `🛤 <b>هدف:</b> محموله <b>${routeEmoji}</b> از <b>${escapeHtml(trade.fromCountryName)}</b> به <b>${escapeHtml(trade.toCountryName)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>با کدام موشک می‌خواهید حمله کنید؟</b> (در مرحله بعد تایید نهایی گرفته می‌شود)',
        ].join('\n'),
        replyMarkup: buildPvTradeAttackPickerKeyboard(trade, attacker),
        trackPanel: { ownerUserId: from.id },
      }];
    }

    const pvSessionKey = `${msg.chat.id}:${from.id}`;
    const pvSession = db.sessions[pvSessionKey];

    // Normal users ALWAYS get main channel ID + Join Us Now!
    // Country leaders ONLY get PV access for their Shop deep links or active receipt submission.
    if (!isOwner(from.id) && !isAdmin(db, from.id)) {
      const leadsAnyCountry = db.countries.some((c) => c.leaderId === from.id);
      if (leadsAnyCountry && pvSession?.action === 'awaiting_payment_receipt') {
        const leaderSessionResult = handleSessionInput(db, msg);
        if (leaderSessionResult) return tagInteractivePanels(leaderSessionResult, msg.chat.id, from.id);
      }
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `📢 <b>کانال اصلی ما:</b>\n${formatReadableChannelLink(getMandatoryChannelId(db))}\n\n<b>Join Us Now!</b>`,
      }];
    }

    // Check active multi-step session BEFORE any menu fallthrough
    const sessionResult = handleSessionInput(db, msg);
    if (sessionResult) return tagInteractivePanels(sessionResult, msg.chat.id, from.id);

    // Prevent bare numeric messages from unexpectedly opening Owner/Admin main menu when no session is active
    const isExplicitMenuOrStart =
      trimmedPvText === '' ||
      /^[\\/]?(?:start|menu|panel)(?:@[a-z0-9_]+)?$/i.test(trimmedPvText) ||
      trimmedPvText === 'منو' ||
      trimmedPvText === 'پنل';

    if (!isExplicitMenuOrStart && isPureNumericInput(trimmedPvText)) {
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: 'ℹ️ <b>در حال حاضر هیچ عملیات عددی فعالی برای شما باز نیست</b> (عملیات قبلی تکمیل یا لغو شده است).\nبرای باز کردن منوی اصلی از دکمه زیر یا دستور <code>/menu</code> استفاده کنید:',
        replyMarkup: [[{
          text: '🏠 باز کردن منوی اصلی',
          callback_data: isOwner(from.id) ? 'own:home' : 'adm:bans',
        }]],
      }];
    }

    // Owner PV /ping command (fallback / Web Simulator)
    if (
      isOwner(from.id) &&
      (/^[\\/]?ping(?:@[a-z0-9_]+)?$/i.test(trimmedPvText) || trimmedPvText === 'پینگ')
    ) {
      const tStart = performance.now();
      const totalCountries = db.countries.length;
      const procMs = Math.max(0.1, +(performance.now() - tStart).toFixed(2));
      const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
      const upSec = Math.floor(process.uptime());
      const h = Math.floor(upSec / 3600);
      const m = Math.floor((upSec % 3600) / 60);
      const s = upSec % 60;
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: [
          '🏓 <b>تست پینگ و سلامت ربات (Pong!)</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `⚙️ <b>پردازش موتور ربات:</b> <code>${procMs} ms</code>`,
          `🌍 <b>کشورهای بارگذاری‌شده:</b> <code>${formatNumber(totalCountries)}</code>`,
          `⏱ <b>مدت روشن‌بودن سرور (Uptime):</b> <code>${h}h ${m}m ${s}s</code>`,
          `💾 <b>مصرف حافظه (RAM):</b> <code>${formatNumber(rssMb)} MB</code>`,
        ].join('\n'),
      }];
    }

    // Owner PV Panel
    if (isOwner(from.id)) {
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: buildOwnerPanelText(db),
        replyMarkup: buildOwnerMainKeyboard(db),
        trackPanel: { ownerUserId: from.id },
      }];
    }

    // Admin PV Panel (Only Option 9: Ban user)
    if (!db.settings.botEnabled) {
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: '🔌 ربات در حال حاضر توسط مالک خاموش شده است.',
      }];
    }

    return [{
      type: 'sendMessage',
      chatId: msg.chat.id,
      parseMode: 'HTML',
      text: [
        '🛡 <b>پنل مدیریت ادمین</b>',
        '━━━━━━━━━━━━━━━━━━━━',
        `👤 <b>ادمین:</b> <b>${escapeHtml(getFullName(from))}</b>`,
      ].join('\n'),
      replyMarkup: buildAdminPanelKeyboard(from.id),
      trackPanel: { ownerUserId: from.id },
    }];
  }

  // Handle Group / Supergroup Chat
  if (msg.chat.type === 'group' || msg.chat.type === 'supergroup') {
    const country = db.countries.find((c) => c.groupId === msg.chat.id);

    // Configured Main Group / Complaint Group (non-country supergroups/topics)
    if (!country) {
      const isMainGroup = doesChatSettingMatch(db.settings.mainGroupId, msg.chat);
      const isComplaintGroup = doesChatSettingMatch(db.settings.complaintGroupId, msg.chat);

      if (isMainGroup) {
        if (!from) return [];
        const configuredMainTopicId =
          typeof db.settings.mainGroupTopicId === 'number' && db.settings.mainGroupTopicId > 0
            ? db.settings.mainGroupTopicId
            : null;
        const incomingTopicId =
          typeof msg.message_thread_id === 'number' && msg.message_thread_id > 0
            ? msg.message_thread_id
            : null;
        const isMatchingMainTopic =
          configuredMainTopicId === null ||
          incomingTopicId === configuredMainTopicId ||
          (configuredMainTopicId === 1 && incomingTopicId === null);

        // Stay completely silent in all other topics of this supergroup
        if (!isMatchingMainTopic) {
          return [];
        }

        const rawText = (msg.text || '').trim();
        const lowerText = rawText.toLowerCase();
        const sessKey = `${msg.chat.id}:${from.id}`;
        const activeSession = db.sessions[sessKey];

        if (activeSession && isOwner(from.id)) {
          const res = handleSessionInput(db, msg);
          if (res) return tagInteractivePanels(res, msg.chat.id, from.id);
        }

        const isMainGroupPanelCmd =
          lowerText === 'منو' ||
          lowerText === 'پنل' ||
          lowerText === 'تنظیمات گزارش' ||
          lowerText === 'گزارش وضعیت' ||
          /^[\\/]?(?:menu|panel|maingroup)(?:@[a-z0-9_]+)?$/i.test(rawText);
        if (isMainGroupPanelCmd && isOwner(from.id)) {
          return [{
            type: 'sendMessage',
            chatId: msg.chat.id,
            ...(configuredMainTopicId ? { messageThreadId: configuredMainTopicId } : {}),
            replyToMessageId: msg.message_id,
            parseMode: 'HTML',
            text: buildMainGroupInChatConfigText(db),
            replyMarkup: buildMainGroupInChatConfigKeyboard(from.id, db),
            trackPanel: { ownerUserId: from.id },
          }];
        }

        // Stay silent on non-command messages or non-owner messages inside the Main Group
        return [];
      }

      // Configured Complaint Group (stay silent across ALL topics of that supergroup)
      if (isComplaintGroup) {
        return [];
      }

      // Random / Unauthorized Group -> ONLY reply with main channel ID on every message/event
      return [{
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: msg.message_id,
        parseMode: 'HTML',
        text: `📢 این گروه در سیستم ثبت نشده است.\nکانال اصلی ما: ${formatReadableChannelLink(getMandatoryChannelId(db))}\n\n<b>Join Us Now!</b>`,
      }];
    }

    const actions: BotAction[] = [];

    // Detect bot added to group OR first message in a newly bound group
    const botJoined =
      Boolean(msg.new_chat_members && msg.new_chat_members.some((m) => m.is_bot)) ||
      (msg.text || '').trim() === '/bot_added';

    if (botJoined || !country.groupInitialized) {
      country.groupInitialized = true;
      const syncAct = syncCountryGroupTitleAction(country, msg.chat.title);
      if (syncAct) actions.push(syncAct);
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId: msg.chat.id,
        parseMode: 'HTML',
        text: `<b>BOT ON</b>\n━━━━━━━━━━━━━━━━━━━━\n✅ <b>ربات بازی جنگی با موفقیت در گروه کشور ${escapeHtml(country.name)} فعال شد!</b>\nبرای باز کردن پنل دستور «<code>منو</code>» یا «<code>menu</code>» را ارسال کنید.`,
      });
      if (botJoined) {
        return actions;
      }
    } else if (msg.chat.title?.trim()) {
      const syncAct = syncCountryGroupTitleAction(country, msg.chat.title);
      if (syncAct) {
        actions.push(syncAct);
        saveDatabase(db);
      } else if (country.groupTitle !== msg.chat.title.trim()) {
        country.groupTitle = msg.chat.title.trim();
        scheduleDatabaseFlush(db);
      }
    }

    if (!from) return actions;

    // Remember the latest message_id sent by each user in this country's group so multi-step prompts can reply directly to the leader
    lastGroupMessageIds.set(`${msg.chat.id}:${from.id}`, msg.message_id);

    const rawText = (msg.text || '').trim();
    const lowerText = rawText.toLowerCase();
    const hasActiveSession = Boolean(db.sessions[`${msg.chat.id}:${from.id}`]);
    const isSetLeaderCmd = /^[\\/]?setleader(?:@[a-z0-9_]+)?(?:\s+(.+))?$/i.test(rawText);
    const isMenuCmdPre =
      lowerText === 'منو' ||
      lowerText === 'پنل' ||
      /^[\\/]?(?:menu|panel)(?:@[a-z0-9_]+)?$/i.test(rawText);

    // Mandatory channel subscription enforced on protected group bot features for EVERYONE
    if (msg.isChannelMember !== undefined) {
      ensureMandatoryChannelMembership(db, from, msg.isChannelMember);
    }
    if (hasActiveSession || isSetLeaderCmd || isMenuCmdPre) {
      if (!ensureMandatoryChannelMembership(db, from, msg.isChannelMember)) {
        const chId = getMandatoryChannelId(db);
        return [
          ...actions,
          {
            type: 'sendMessage',
            chatId: msg.chat.id,
            replyToMessageId: msg.message_id,
            parseMode: 'HTML',
            text: buildMandatoryJoinText(chId),
            replyMarkup: buildMandatoryJoinKeyboard(chId),
          },
        ];
      }
    }

    // Check active group session for THIS specific user (e.g. awaiting_statement_text)
    const groupSessionResult = handleSessionInput(db, msg);
    if (groupSessionResult) return [...actions, ...tagInteractivePanels(groupSessionResult, msg.chat.id, from.id)];

    // Command: setleader / /setleader / \setleader [reply OR userId / @username]
    const setLeaderMatch = /^[\\/]?setleader(?:@[a-z0-9_]+)?(?:\s+(.+))?$/i.exec(rawText);
    if (setLeaderMatch) {
      if (!isOwner(from.id) && !isAdmin(db, from.id)) {
        actions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: '⛔ فقط مالک یا ادمین ربات مجاز به استفاده از دستور <code>setleader</code> هستند.',
        });
        return actions;
      }

      if (db.settings.setLeaderScope === 'global' && db.settings.globalLeaderSetUsed) {
        actions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: '⛔ دستور <code>setleader</code> در این دیتابیس قبلاً یکبار استفاده شده است و امکان استفاده مجدد وجود ندارد.',
        });
        return actions;
      }

      if (country.leaderSetByCommand || country.leaderId !== null) {
        actions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: `⛔ رهبر کشور <b>${escapeHtml(country.name)}</b> قبلاً ثبت شده و تا زمانی که توسط <b>مالک</b> دیموت/حذف نشود، ماندگار است.`,
        });
        return actions;
      }

      let target: IncomingTelegramUser | undefined = msg.reply_to_message?.from;
      let resolvedViaLookup = false;
      const argToken = setLeaderMatch[1]?.trim().split(/\s+/)[0];

      if (!target && argToken) {
        if (/^\d{4,20}$/.test(argToken)) {
          const targetId = Number(argToken);
          const known = db.users[String(targetId)];
          target = {
            id: targetId,
            is_bot: false,
            first_name: known?.fullName || `رهبر (${targetId})`,
            username: known?.username,
          };
          resolvedViaLookup = true;
        } else if (argToken.startsWith('@') && argToken.length > 2) {
          const unameLower = argToken.slice(1).toLowerCase();
          const matchedUser = Object.values(db.users).find(
            (u) => u.username && u.username.toLowerCase() === unameLower,
          );
          if (!matchedUser) {
            actions.push({
              type: 'sendMessage',
              chatId: msg.chat.id,
              replyToMessageId: msg.message_id,
              parseMode: 'HTML',
              text: `⚠️ کاربری با یوزرنیم <code>${escapeHtml(argToken)}</code> هنوز در ربات ثبت نشده است.\nروی پیام این کاربر ریپلای کنید یا آیدی عددی او را جلوی دستور بنویسید (مثال: <code>setleader 300000011</code>).`,
            });
            return actions;
          }
          target = {
            id: matchedUser.userId,
            is_bot: false,
            first_name: matchedUser.fullName,
            username: matchedUser.username,
          };
          resolvedViaLookup = true;
        }
      }

      if (!target) {
        actions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: [
            '⚠️ برای ثبت رهبر کشور، یکی از دو روش زیر را انجام دهید:',
            '1️⃣ روی پیام کاربر مورد نظر <b>ریپلای</b> کرده و دستور <code>setleader</code> یا <code>/setleader</code> را ارسال کنید.',
            '2️⃣ یا آیدی عددی / یوزرنیم او را جلوی دستور بنویسید (مثال: <code>setleader 123456789</code> یا <code>setleader @username</code>).',
          ].join('\n'),
        });
        return actions;
      }

      if (target.is_bot) {
        actions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: '⛔ ربات را نمی‌توان به عنوان رهبر کشور ثبت کرد.',
        });
        return actions;
      }

      const targetRole = getGlobalRole(db, target.id);
      if (targetRole !== 'normaluser' || isBanned(db, target.id)) {
        actions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: `⛔ کاربر مورد نظر حتماً باید کاربر عادی (<code>normaluser</code>) باشد! (مقام فعلی: <code>${targetRole}</code>)`,
        });
        return actions;
      }

      const assignedName = getFullName(target);
      if (!resolvedViaLookup || db.users[String(target.id)]) {
        trackUser(db, target);
      } else {
        const nowIso = new Date().toISOString();
        db.users[String(target.id)] = {
          userId: target.id,
          username: target.username,
          fullName: assignedName,
          firstSeenAt: nowIso,
          lastSeenAt: nowIso,
          messageCount: 0,
        };
      }

      recordLeaderAssigned(db, country, {
        leaderId: target.id,
        leaderName: assignedName,
        leaderUsername: target.username || null,
        assignedBy: from.id,
        method: 'setleader',
      });
      db.settings.globalLeaderSetUsed = true;
      saveDatabase(db);

      actions.push({
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: msg.message_id,
        parseMode: 'HTML',
        text: [
          '👑 <b>رهبر کشور با موفقیت ثبت شد!</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `🌍 <b>کشور:</b> <b>${escapeHtml(country.name)}</b>`,
          `👤 <b>کاربر:</b> <b>${escapeHtml(country.leaderName || assignedName)}</b> (<code>${target.id}</code>)`,
          '🎖 <b>مقام جدید:</b> <b>leader</b>',
        ].join('\n'),
      });
      return actions;
    }

    // Command: منو / menu / /menu / پنل / panel / /panel (with optional @botusername)
    const isMenuCmd =
      lowerText === 'منو' ||
      lowerText === 'پنل' ||
      /^[\\/]?(?:menu|panel)(?:@[a-z0-9_]+)?$/i.test(rawText);
    if (isMenuCmd) {
      if (!db.settings.botEnabled && !isOwner(from.id)) {
        actions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: '🔌 ربات در حال حاضر توسط مالک خاموش است.',
        });
        return actions;
      }

      const rank = getGroupRankLabel(db, country, from.id);
      actions.push({
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: msg.message_id,
        parseMode: 'HTML',
        text: buildWopGroupPanelText(country, from, rank),
        replyMarkup: buildWopGroupPanelKeyboard(country, rank, from.id),
        trackPanel: { ownerUserId: from.id },
      });
      return actions;
    }

    // Command: آپ هفتگی / /weekly / /weekly_upgrade (Global Weekly Upgrade — Admin & Owner ONLY)
    const isWeeklyCmd =
      lowerText === 'آپ هفتگی' ||
      /^[\\/]?(?:weekly|weekly_upgrade)(?:@[a-z0-9_]+)?$/i.test(rawText);
    if (isWeeklyCmd) {
      if (!isOwner(from.id) && !isAdmin(db, from.id)) {
        actions.push({
          type: 'sendMessage',
          chatId: msg.chat.id,
          replyToMessageId: msg.message_id,
          parseMode: 'HTML',
          text: '⛔ اجرای آپ هفتگی سراسری فقط مخصوص ادمین‌های مجاز و مالک ربات است!',
        });
        return actions;
      }
      const weekLabel = getWeeklyCycleKey();
      const remCooldownMs = getGlobalUpgradeCooldownRemainingMs(db);
      const onCooldown = remCooldownMs > 0;
      const eligibleCountries = db.countries.filter((c) => isCountryEligibleForWeeklyUpgrade(c).ok);
      const { totals } = calculateGroupWeeklyProduction(eligibleCountries);
      const totalCount = Object.values(totals).reduce((acc, v) => acc + (v ?? 0), 0);
      actions.push({
        type: 'sendMessage',
        chatId: msg.chat.id,
        replyToMessageId: msg.message_id,
        parseMode: 'HTML',
        text: [
          `📅 <b>آپ هفتگی سراسری (کول‌داون ۷۲ ساعته)</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🌍 <b>کشورهای واجد شرایط (فعال با گروه متصل):</b> <b>${formatNumber(eligibleCountries.length)}</b> کشور`,
          `📌 <b>وضعیت کول‌داون:</b> ${onCooldown ? `⏳ <b>فعال — زمان باقی‌مانده: ${escapeHtml(formatGlobalCooldownDuration(remCooldownMs))}</b>` : '🟢 <b>آزاد و آماده اجرا برای تمام کشورها</b>'}`,
        ].join('\n'),
        replyMarkup: [
          ...(!onCooldown && totalCount > 0
            ? [[{ text: '✅ اجرای آپ هفتگی سراسری برای تمام کشورها', callback_data: `grp:${from.id}:weekly_exec:${weekLabel}` }]]
            : []),
          [{ text: '✖️ بستن پنل', callback_data: `grp:${from.id}:close` }],
        ],
        trackPanel: { ownerUserId: from.id },
      });
      return actions;
    }

    return actions;
  }

  return [];
}

export function processCallbackQuery(query: IncomingCallbackQuery): BotAction[] {
  return formatBotActionsVisuals(processCallbackQueryCore(query));
}

function processCallbackQueryCore(query: IncomingCallbackQuery): BotAction[] {
  const db = loadDatabase();
  const from = query.from;
  const data = query.data || '';
  const chatId = query.message?.chat.id ?? from.id;
  const messageId = query.message?.message_id;

  trackUser(db, from, query.message?.chat.type === 'private');

  if (isBanned(db, from.id)) {
    saveDatabase(db);
    return [{
      type: 'answerCallbackQuery',
      callbackQueryId: query.id,
      text: '⛔ شما از استفاده از ربات مسدود شده‌اید.',
      showAlert: true,
    }];
  }

  // Real Telegram membership verification button ("احراز هویت")
  if (data === 'auth:verify') {
    const chId = getMandatoryChannelId(db);
    if (query.isChannelMember === true) {
      ensureMandatoryChannelMembership(db, from, true);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: 'عضویت شما تایید شد ✅',
          showAlert: true,
        },
        ...(messageId
          ? [
              {
                type: 'editMessageText' as const,
                chatId,
                messageId,
                parseMode: 'HTML' as const,
                text: `<b>عضویت شما تایید شد ✅</b>\n\nاکنون می‌توانید از تمامی بخش‌های مجاز ربات استفاده کنید.`,
                replyMarkup: [],
              },
            ]
          : []),
      ];
    }
    ensureMandatoryChannelMembership(db, from, false);
    return [
      {
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⛔ شما هنوز در کانال ${chId} عضو نشده‌اید! لطفاً ابتدا عضو شوید و سپس دکمه «احراز هویت» را بزنید.`,
        showAlert: true,
      },
      ...(messageId
        ? [
            {
              type: 'editMessageText' as const,
              chatId,
              messageId,
              parseMode: 'HTML' as const,
              text: `${buildMandatoryJoinText(chId)}\n\n⚠️ <i>عضویت شما هنوز تایید نشد. لطفاً ابتدا در کانال عضو شوید.</i>`,
              replyMarkup: buildMandatoryJoinKeyboard(chId),
            },
          ]
        : []),
    ];
  }

  // Admin-only post delete ignore guard (normal members clicking Delete or removed Like must be ignored completely)
  if (data.startsWith('stmt:like:')) {
    saveDatabase(db);
    return [];
  }
  if (data.startsWith('stmt:del:')) {
    const canDeletePre =
      query.fromIsChannelAdmin === true ||
      isOwner(from.id) ||
      isAdmin(db, from.id);
    if (!canDeletePre) {
      saveDatabase(db);
      return [];
    }
  }

  // Mandatory channel subscription enforced on all callbacks for EVERYONE (users, admins, owners)
  const isAnonChannelActor =
    data.startsWith('stmt:del:') &&
    (from.id === chatId || from.id === 1087968824 || from.username === 'Channel_Bot');
  if (!isAnonChannelActor && !ensureMandatoryChannelMembership(db, from, query.isChannelMember)) {
    const chId = getMandatoryChannelId(db);
    return [
      {
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `📢 برای استفاده از ربات ابتدا باید در کانال ${chId} عضو شوید!`,
        showAlert: true,
      },
      {
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: buildMandatoryJoinText(chId),
        replyMarkup: buildMandatoryJoinKeyboard(chId),
      },
    ];
  }

  if (messageId && isInteractivePanelCallback(data)) {
    const panelKey = `${chatId}:${messageId}`;
    const tracked = db.activePanels?.[panelKey];
    if (tracked && Date.now() >= tracked.expiresAt) {
      delete db.activePanels![panelKey];
      scheduleClosedPanelDeletion(db, chatId, messageId);
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '🔒 پنل بسته شد! (۱۲۰ ثانیه بدون فعالیت)',
          showAlert: true,
        },
        {
          type: query.message?.hasPhoto ? 'editMessageCaption' : 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildPanelClosedText(),
          replyMarkup: [],
          trackPanel: { ownerUserId: tracked.ownerUserId, clear: true },
        },
      ];
    }
  }
  const userChanged = trackUser(db, from);

  const actions = processCallbackQueryInner(db, query);
  const stateDb = data.startsWith('own:reset_do:') ? loadDatabase() : db;

  if (isInteractivePanelCallback(data)) {
    const isClosing =
      data === 'common:close' ||
      /^grp:\d+:close$/.test(data) ||
      /^adm:close:\d+$/.test(data) ||
      data.startsWith('shop:cancel:');

    let didClearDbPanel = false;
    let didRefreshDbPanel = false;

    const annotated = actions.map((act) => {
      if (act.trackPanel) return act;
      if (act.chatId !== chatId && act.chatId !== from.id) return act;

      if (act.type === 'deleteMessage' && act.messageId) {
        if (stateDb.activePanels?.[`${act.chatId}:${act.messageId}`]) {
          delete stateDb.activePanels[`${act.chatId}:${act.messageId}`];
          didClearDbPanel = true;
        }
        return act;
      }

      if (
        (act.type === 'editMessageText' || act.type === 'editMessageCaption') &&
        act.messageId
      ) {
        const hasButtons = Array.isArray(act.replyMarkup) && act.replyMarkup.length > 0;
        if (isClosing || !hasButtons) {
          if (stateDb.activePanels?.[`${act.chatId}:${act.messageId}`]) {
            delete stateDb.activePanels[`${act.chatId}:${act.messageId}`];
            didClearDbPanel = true;
          }
          if (
            typeof act.text === 'string' &&
            (act.text.includes('پنل بسته شد') || /panel\s*closed/i.test(act.text))
          ) {
            scheduleClosedPanelDeletion(stateDb, act.chatId, act.messageId);
            didClearDbPanel = true;
          }
          return { ...act, trackPanel: { ownerUserId: from.id, clear: true } };
        }
        if (!stateDb.activePanels) stateDb.activePanels = {};
        stateDb.activePanels[`${act.chatId}:${act.messageId}`] = {
          chatId: act.chatId,
          messageId: act.messageId,
          ownerUserId: from.id,
          expiresAt: Date.now() + PANEL_IDLE_TIMEOUT_MS,
          isPhoto: act.type === 'editMessageCaption',
        };
        didRefreshDbPanel = true;
        return { ...act, trackPanel: { ownerUserId: from.id } };
      }

      if (
        (act.type === 'sendMessage' || act.type === 'sendPhoto') &&
        Array.isArray(act.replyMarkup) &&
        act.replyMarkup.length > 0
      ) {
        return { ...act, trackPanel: { ownerUserId: from.id } };
      }

      return act;
    });

    if (
      messageId &&
      !isClosing &&
      !didClearDbPanel &&
      !didRefreshDbPanel &&
      stateDb.activePanels?.[`${chatId}:${messageId}`]
    ) {
      stateDb.activePanels[`${chatId}:${messageId}`].expiresAt = Date.now() + PANEL_IDLE_TIMEOUT_MS;
      didRefreshDbPanel = true;
    }
    if (didClearDbPanel || didRefreshDbPanel) {
      if (!data.startsWith('own:reset_do:')) {
        scheduleDatabaseFlush(stateDb, didClearDbPanel ? 500 : 1500);
      }
    } else if (userChanged && !data.startsWith('own:reset_do:')) {
      scheduleDatabaseFlush(stateDb);
    }
    return annotated;
  }

  if (userChanged && !data.startsWith('own:reset_do:')) {
    scheduleDatabaseFlush(stateDb);
  }
  return actions;
}

function processCallbackQueryInner(db: WopDatabase, query: IncomingCallbackQuery): BotAction[] {
  const from = query.from;
  const data = query.data || '';
  const chatId = query.message?.chat.id ?? from.id;
  const messageId = query.message?.message_id;

  const actions: BotAction[] = [];

  if (data === 'common:close') {
    delete db.sessions[`${chatId}:${from.id}`];
    scheduleClosedPanelDeletion(db, chatId, messageId);
    saveDatabase(db);
    actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '🔒 پنل بسته شد.' });
    if (messageId) {
      actions.push({
        type: query.message?.hasPhoto ? 'editMessageCaption' : 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildPanelClosedText(true),
        replyMarkup: [],
        trackPanel: { ownerUserId: from.id, clear: true },
      });
    }
    return actions;
  }

  // Statement Channel Callbacks: Admin-only Delete Post (Like removed)
  if (data.startsWith('stmt:')) {
    const parts = data.split(':');
    const cmd = parts[1];
    const stmtId = parts[2];
    const stmt = db.statements.find((s) => s.id === stmtId);

    if (cmd === 'del') {
      const canDelete =
        query.fromIsChannelAdmin === true ||
        isOwner(from.id) ||
        isAdmin(db, from.id);
      if (!canDelete) {
        return [];
      }

      if (stmt) {
        stmt.deletedAt = new Date().toISOString();
        stmt.deletedBy = from.id;
        saveDatabase(db);
      }

      const out: BotAction[] = [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '🗑 پست بیانیه با موفقیت حذف شد.',
          showAlert: false,
        },
      ];
      if (messageId) {
        out.push({
          type: 'deleteMessage',
          chatId,
          messageId,
        });
      }
      return out;
    }
    return [];
  }

  // Main Group in-chat Owner Settings Callbacks: maingrp:<ownerId>:<action>
  if (data.startsWith('maingrp:')) {
    if (!isOwner(from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ تنظیمات گروه اصلی فقط برای مالک ربات مجاز است.',
        showAlert: true,
      }];
    }
    const parts = data.split(':');
    const panelOwnerId = Number(parts[1]);
    const cmd = parts[2];
    if (Number.isFinite(panelOwnerId) && from.id !== panelOwnerId) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این پنل متعلق به شما نیست.',
        showAlert: true,
      }];
    }
    if (cmd === 'close') {
      delete db.sessions[`${chatId}:${from.id}`];
      scheduleClosedPanelDeletion(db, chatId, messageId);
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '🔒 پنل بسته شد.' },
        ...(messageId
          ? [{
              type: 'editMessageText' as const,
              chatId,
              messageId,
              parseMode: 'HTML' as const,
              text: buildPanelClosedText(true),
              replyMarkup: [],
              trackPanel: { ownerUserId: from.id, clear: true },
            }]
          : []),
      ];
    }
    if (cmd === 'toggle') {
      db.settings.mainGroupReportEnabled = !(db.settings.mainGroupReportEnabled !== false);
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: db.settings.mainGroupReportEnabled ? '🟢 گزارش خودکار فعال شد.' : '🔴 گزارش خودکار غیرفعال شد.',
        },
        ...(messageId
          ? [{
              type: 'editMessageText' as const,
              chatId,
              messageId,
              parseMode: 'HTML' as const,
              text: buildMainGroupInChatConfigText(db),
              replyMarkup: buildMainGroupInChatConfigKeyboard(from.id, db),
            }]
          : []),
      ];
    }
    if (cmd === 'set_time') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_main_group_report_time',
        returnContext: 'grp_adj',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const threadId = query.message?.message_thread_id;
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'sendMessage',
          chatId,
          ...(typeof threadId === 'number' && threadId > 0 ? { messageThreadId: threadId } : {}),
          replyToMessageId: messageId,
          parseMode: 'HTML',
          text: `⏰ <b>تنظیم ساعت ارسال گزارش خودکار روزانه</b>\nساعت فعلی: <b>${escapeHtml(db.settings.mainGroupReportTime || '00:00')}</b> (تهران)\n\nلطفاً ساعت جدید را به فرمت 24 ساعته وارد کنید (مثال: <code>00:00</code> یا <code>18:30</code>):`,
        },
      ];
    }
    if (cmd === 'send_now') {
      const targetChatId = db.settings.mainGroupId ?? chatId;
      const targetThreadId =
        typeof db.settings.mainGroupTopicId === 'number' && db.settings.mainGroupTopicId > 0
          ? db.settings.mainGroupTopicId
          : query.message?.message_thread_id;
      const chunks = buildMainGroupCountryStatusReportMessages(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '📤 گزارش وضعیت کشورها ارسال شد.' },
        ...chunks.map((text) => ({
          type: 'sendMessage' as const,
          chatId: targetChatId,
          ...(typeof targetThreadId === 'number' && targetThreadId > 0
            ? { messageThreadId: targetThreadId }
            : {}),
          parseMode: 'HTML' as const,
          text,
        })),
      ];
    }
    return [{ type: 'answerCallbackQuery', callbackQueryId: query.id }];
  }

  // Group WOP Panel callbacks — STRICT per-user isolation: grp:<panelOwnerId>:<section>
  if (data.startsWith('grp:')) {
    const parts = data.split(':');
    const panelOwnerId = Number(parts[1]);
    const section = parts[2];

    if (Number.isFinite(panelOwnerId) && from.id !== panelOwnerId) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این پنل متعلق به شما نیست! برای باز کردن پنل اختصاصی خود، دستور «منو» یا «menu» را ارسال کنید.',
        showAlert: true,
      }];
    }

    if (section === 'close') {
      delete db.sessions[`${chatId}:${from.id}`];
      scheduleClosedPanelDeletion(db, chatId, messageId);
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '🔒 پنل بسته شد.' });
      if (messageId) {
        actions.push({
          type: query.message?.hasPhoto ? 'editMessageCaption' : 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildPanelClosedText(true),
          replyMarkup: [],
          trackPanel: { ownerUserId: from.id, clear: true },
        });
      }
      return actions;
    }

    const country = db.countries.find((c) => c.groupId === chatId);
    if (!country) {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: `📢 کانال اصلی ما: ${formatReadableChannelLink(getMandatoryChannelId(db))}\n\n<b>Join Us Now!</b>`,
      });
      return actions;
    }

    const rank = getGroupRankLabel(db, country, from.id);

    if (section === 'cancel_step') {
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '❌ عملیات لغو شد.',
        showAlert: false,
      });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `❌ <b>عملیات لغو شد.</b>\n━━━━━━━━━━━━━━━━━━━━\n${buildWopGroupPanelText(country, from, rank)}`,
        replyMarkup: buildWopGroupPanelKeyboard(country, rank, from.id),
      });
      return actions;
    }

    // Role & Superpower Permission Enforcement
    if (
      (section === 'upgrade' ||
        section === 'upg_cat' ||
        section === 'upg_view' ||
        section === 'upg_exec' ||
        section === 'pop_boost' ||
        section === 'pop_city' ||
        section === 'pop_go' ||
        section === 'dev_v' ||
        section === 'dev_x' ||
        section === 'cyber_buy' ||
        section === 'cyber_buy_exec') &&
      rank !== 'leader'
    ) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ بخش «ارتقا | توسعه» فقط مخصوص رهبر کشور (leader) است!',
        showAlert: true,
      }];
    }

    if (
      (section === 'missile' ||
        section === 'msl_target' ||
        section === 'msl_city' ||
        section === 'msl_type' ||
        section === 'msl_fire' ||
        section === 'msl_custom') &&
      rank !== 'leader'
    ) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ حمله موشکی فقط مخصوص رهبر کشور (leader) است!',
        showAlert: true,
      }];
    }

    if (
      (section === 'missile' ||
        section === 'msl_target' ||
        section === 'msl_city' ||
        section === 'msl_type' ||
        section === 'msl_fire' ||
        section === 'msl_custom') &&
      !isMissileAttackEnabled(db)
    ) {
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ امکان حمله موشکی هم‌اکنون توسط مدیریت (مالک/ادمین) بسته شده است.',
        showAlert: true,
      }];
    }

    if (
      (section === 'march' ||
        section === 'war_new' ||
        section === 'war_tgt' ||
        section === 'war_city' ||
        section === 'war_unit' ||
        section === 'war_unit_all' ||
        section === 'war_unit_none' ||
        section === 'war_units_next' ||
        section === 'war_go' ||
        section === 'bd_base' ||
        section === 'bd_war' ||
        section === 'bd_exec') &&
      !isGroundCampaignEnabled(db)
    ) {
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ امکان لشکرکشی و جنگ زمینی هم‌اکنون توسط مدیریت (مالک/ادمین) بسته شده است.',
        showAlert: true,
      }];
    }

    if (
      (section === 'weekly' ||
        section === 'weekly_exec' ||
        section === 'weekly_retry' ||
        section === 'adjust' ||
        section === 'adj_sub' ||
        section === 'adj_cedit' ||
        section === 'adj_city') &&
      rank !== 'admin'
    ) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این بخش فقط در دسترس ادمین‌ها و مالکان ربات است!',
        showAlert: true,
      }];
    }

      if ((section === 'colony' || section.startsWith('col_')) && !country.isSuperpower) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ گزینه استعمار فقط برای کشورهای ابرقدرت فعال است!',
          showAlert: true,
        }];
      }

      if (
        (section === 'base' ||
          section === 'base_req' ||
          section === 'base_host' ||
          section === 'base_city' ||
          section === 'base_send' ||
          section === 'base_list' ||
          section === 'base_ren' ||
          section === 'base_mgr' ||
          section === 'base_xfer' ||
          section === 'base_xcat' ||
          section === 'base_xexec' ||
          section === 'colony' ||
          section.startsWith('col_') ||
          section === 'march' ||
          section === 'war_new' ||
          section === 'war_tgt' ||
          section === 'war_city' ||
          section === 'war_unit' ||
          section === 'war_unit_all' ||
          section === 'war_unit_none' ||
          section === 'war_units_next' ||
          section === 'war_go' ||
          section === 'war_list' ||
          section === 'war_res' ||
          section === 'base_deploy' ||
          section === 'bd_base' ||
          section === 'bd_war' ||
          section === 'bd_exec' ||
          section === 'base_assist' ||
          section === 'ba_base' ||
          section === 'ba_war' ||
          section === 'ba_send' ||
          section === 'requests' ||
          section === 'req_v' ||
          section === 'req_act') &&
        (rank !== 'leader' || country.leaderId !== from.id)
      ) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ تصمیمات کشور، مدیریت درخواست‌ها و عملیات نظامی فقط مخصوص رهبر رسمی همین کشور است!',
          showAlert: true,
        }];
      }

    if ((section === 'shop' || section === 'shop_buy') && rank !== 'leader') {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ بخش «💎 شاپ» فقط مخصوص رهبر کشور (leader) است!',
        showAlert: true,
      }];
    }

    if (
      (section === 'market' ||
        section === 'mkt_item' ||
        section === 'mkt_buy' ||
        section === 'mkt_sell' ||
        section === 'mkt_custom') &&
      rank !== 'leader'
    ) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ خرید و فروش در بازار آزاد فقط مخصوص رهبر کشور (leader) است! برای دیدن قیمت‌ها از «📊 نرخ منابع» استفاده کنید.',
        showAlert: true,
      }];
    }

    if (
      (section === 'trade' ||
        section === 'trd_to' ||
        section === 'trd_route' ||
        section === 'trd_fcity' ||
        section === 'trd_tcity' ||
        section === 'trd_offer_menu' ||
        section === 'trd_offer' ||
        section === 'trd_oqty' ||
        section === 'trd_want_menu' ||
        section === 'trd_want' ||
        section === 'trd_wqty' ||
        section === 'trd_send') &&
      rank !== 'leader'
    ) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ بخش «🤝 تجارت» و ارسال پیشنهاد تجاری فقط مخصوص رهبر کشور (leader) است!',
        showAlert: true,
      }];
    }

    if (section === 'rates') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildRatesText(db, country),
        replyMarkup: buildRatesKeyboard(from.id, rank),
      });
      return actions;
    }

    if (section === 'market') {
      if (runMarketDailyResetForDb(db)) saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildFreeMarketHubText(db, country),
        replyMarkup: buildFreeMarketHubKeyboard(db, from.id),
      });
      return actions;
    }

    if (section === 'mkt_item') {
      if (runMarketDailyResetForDb(db)) saveDatabase(db);
      const mId = parts[3];
      const item = db.marketItems.find((m) => m.id === mId);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      if (!item) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildFreeMarketItemText(country, item),
        replyMarkup: buildFreeMarketItemKeyboard(from.id, item),
      });
      return actions;
    }

    if (section === 'mkt_soldout') {
      const mId = parts[3];
      const item = db.marketItems.find((m) => m.id === mId);
      const msgText =
        item && !isMarketItemEnabled(item)
          ? `⛔ کالای ${item.label} در حال حاضر غیرفعال است.`
          : '🔴 اتمام موجودی (SOLD OUT)! موجودی روزانه این کالا به پایان رسیده و خرید تا زمان ریست یا شارژ مجدد متوقف است.';
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: msgText,
        showAlert: true,
      }];
    }

    if (section === 'mkt_buy' || section === 'mkt_sell') {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: 'ℹ️ لطفاً از دکمه‌های «🛒 خرید» یا «💰 فروش» تعداد دلخواه خود را وارد کنید.',
        showAlert: true,
      }];
    }

    if (section === 'mkt_custom') {
      if (runMarketDailyResetForDb(db)) saveDatabase(db);
      const mId = parts[3];
      const mode = parts[4] === 'sell' ? 'sell' : 'buy';
      const item = db.marketItems.find((m) => m.id === mId);
      if (!item) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کالا یافت نشد.', showAlert: true }];
      }
      if (!isMarketItemEnabled(item)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ این کالا موقتاً توسط مالک غیرفعال شده است.', showAlert: true }];
      }
      if (mode === 'buy' && isMarketItemSoldOut(item)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '🔴 اتمام موجودی (SOLD OUT)! موجودی روزانه این کالا به پایان رسیده است.', showAlert: true }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_market_trade_qty',
        countryId: country.id,
        marketItemId: item.id,
        tradeMode: mode,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text:
          mode === 'buy'
            ? `🔢 <b>تعداد مورد نظر برای خرید ${escapeHtml(item.label)}</b> را به عدد وارد کنید (موجودی روزانه باقی‌مانده: <b>${formatNumber(getMarketItemDailyRemaining(item))}</b> واحد):`
            : `🔢 <b>تعداد مورد نظر برای فروش ${escapeHtml(item.label)}</b> را به عدد وارد کنید (دارایی شما: <b>${formatNumber(getCountryResourceAmount(country, getMarketItemTargetResource(item)))}</b> واحد):`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    if (section === 'mkt_confirm') {
      const mId = parts[3];
      const mode = parts[4] === 'sell' ? 'sell' : 'buy';
      const unitsQty = Number(parts[5]);
      const token = parts[6];
      const item = db.marketItems.find((m) => m.id === mId);
      if (!item) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کالا یافت نشد.', showAlert: true }];
      }
      const sessKey = `${chatId}:${from.id}`;
      const activeSess = db.sessions[sessKey];
      if (
        !activeSess ||
        activeSess.action !== 'awaiting_market_trade_qty' ||
        activeSess.marketItemId !== item.id ||
        activeSess.tradeMode !== mode ||
        activeSess.marketCustomQty !== unitsQty ||
        activeSess.confirmToken !== token
      ) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ این پیش‌فاکتور منقضی یا قبلاً انجام شده است. لطفاً دوباره تعداد را وارد کنید.',
          showAlert: true,
        }];
      }
      try {
        const summary = executeMarketTrade({ db, country, item, mode, unitsQty, userId: from.id });
        delete db.sessions[sessKey];
        saveDatabase(db);
        return [
          {
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: summary.replace(/\n/g, ' '),
            showAlert: true,
          },
          {
            type: 'editMessageText',
            chatId,
            messageId,
            parseMode: 'HTML',
            text: `<blockquote><b>${escapeHtml(summary)}</b></blockquote>\n\n${buildFreeMarketItemText(country, item)}`,
            replyMarkup: buildFreeMarketItemKeyboard(from.id, item),
          },
        ];
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'خطا در معامله';
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `${errMsg}`,
          showAlert: true,
        }];
      }
    }

    if (section === 'shop') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildGroupShopText(country),
        replyMarkup: buildGroupShopKeyboard(db, country, from.id),
      });
      return actions;
    }

    if (section === 'shop_buy') {
      const pkgId = parts[3];
      const pkg = db.shopPackages.find((p) => p.id === pkgId);
      if (!pkg) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ این بسته الماس در حال حاضر یافت نشد.',
          showAlert: true,
        }];
      }
      const order = createShopOrderRecord(db, country, from, pkg);
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ درخواست خرید 💎 ${formatNumber(pkg.diamonds)} الماس به پی‌وی ربات ارسال شد! لطفاً وارد چت خصوصی ربات شوید.`,
          showAlert: true,
        },
        {
          type: 'sendMessage',
          chatId: from.id,
          parseMode: 'HTML',
          text: buildPvShopConfirmText(order),
          replyMarkup: buildPvShopConfirmKeyboard(order.id),
        },
        ...buildPaymentDebugNoticeAction(
          db,
          `🛒 <b>[Shop Debug]</b> لیدر <b>${escapeHtml(order.buyerName)}</b> (<code>${order.buyerId}</code>) بسته 💎 <b>${formatNumber(order.diamonds)} الماس</b> (${escapeHtml(order.countryName)}) را انتخاب کرد (کد: <code>${escapeHtml(order.id)}</code>).`,
        ),
      ];
    }

    if (section === 'statement') {
      if (rank !== 'leader' || country.leaderId !== from.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ صدور بیانیه رسمی فقط مخصوص رهبر رسمی کشور (leader) است!',
          showAlert: true,
        }];
      }

      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_statement_text',
        countryId: country.id,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);

      const newsDest = db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim() || null;
      const channelNotice = newsDest
        ? `چنل مقصد: ${formatReadableChannelLink(newsDest)}`
        : 'توجه: چنل نیوز هنوز از پنل مالک متصل نشده است.';

      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text: [
          `📰 <b>صدور بیانیه رسمی کشور ${escapeHtml(country.name)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>لطفاً یک عکس به همراه کپشن بیانیه رسمی خود ارسال کنید تا با دکمه حذف پست (مخصوص ادمین‌ها) در چنل نیوز منتشر شود.</b>',
          '<i>(در صورت تمایل می‌توانید متن بیانیه را بدون عکس نیز ارسال نمایید.)</i>',
          channelNotice,
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    if (section === 'home') {
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildWopGroupPanelText(country, from, rank),
        replyMarkup: buildWopGroupPanelKeyboard(country, rank, from.id),
      });
      return actions;
    }

    if (section === 'assets') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildCountryAssetsText(country, db),
        replyMarkup: [[{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:home` }]],
      });
      return actions;
    }

    if (section === 'upgrade') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeCategoryHubText(db, country),
        replyMarkup: buildUpgradeCategoryHubKeyboard(from.id),
      });
      return actions;
    }

    if (section === 'pop_boost') {
      if (country.leaderId !== from.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ افزایش جمعیت شهرها فقط توسط رهبر رسمی همین کشور مجاز است.',
          showAlert: true,
        }];
      }
      const cfg = getPopulationBoostConfig(db);
      if (!cfg.enabled) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⏸ قابلیت بالا بردن جمعیت هم‌اکنون توسط مالک غیرفعال شده است.',
          showAlert: true,
        }];
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildPopBoostCityListText(db, country),
        replyMarkup: buildPopBoostCityListKeyboard(country, 'grp', from.id),
      });
      return actions;
    }

    if (section === 'pop_city') {
      if (country.leaderId !== from.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ این عملیات فقط مخصوص رهبر رسمی همین کشور است.',
          showAlert: true,
        }];
      }
      const cfg = getPopulationBoostConfig(db);
      if (!cfg.enabled) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⏸ قابلیت بالا بردن جمعیت هم‌اکنون توسط مالک غیرفعال شده است.',
          showAlert: true,
        }];
      }
      const cityIdx = Number(parts[3]);
      const spec = getCityPopulationBoostSpec(db, country, cityIdx);
      if (!spec) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ شهر مورد نظر یافت نشد.', showAlert: true }];
      }
      if (spec.destroyed || spec.city.population <= 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ شهر ${spec.city.name} به دلیل صفر شدن جمعیت به‌طور دائمی نابود شده و امکان افزایش جمعیت ندارد.`,
          showAlert: true,
        }];
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildPopBoostCityConfirmText(db, country, cityIdx),
        replyMarkup: buildPopBoostCityConfirmKeyboard(db, country, cityIdx, 'grp', from.id),
      });
      return actions;
    }

    if (section === 'pop_go') {
      if (country.leaderId !== from.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ این عملیات فقط مخصوص رهبر رسمی همین کشور است.',
          showAlert: true,
        }];
      }
      const cfg = getPopulationBoostConfig(db);
      if (!cfg.enabled) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⏸ قابلیت بالا بردن جمعیت هم‌اکنون توسط مالک غیرفعال شده است.',
          showAlert: true,
        }];
      }
      const cityIdx = Number(parts[3]);
      const expectedCountRaw = parts[4];
      const expectedCount = expectedCountRaw !== undefined ? Number(expectedCountRaw) : undefined;
      const result = executeCityPopulationBoostAtomic(db, country, cityIdx, expectedCount);
      if (!result.ok) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: result.error,
          showAlert: true,
        }];
      }
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ +${formatNumber(result.addedPopulation)} نفر به ${result.cityName} اضافه شد! (${formatNumber(result.foodSpent)} غذا مصرف شد)`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildPopBoostCityConfirmText(db, country, cityIdx, {
            addedPopulation: result.addedPopulation,
            foodSpent: result.foodSpent,
          }),
          replyMarkup: buildPopBoostCityConfirmKeyboard(db, country, cityIdx, 'grp', from.id),
        },
      ];
    }

    if (section === 'upg_cat') {
      const rawCat = parts[3];
      const category: UpgradeCategory =
        rawCat === 'military'
          ? 'military'
          : rawCat === 'defense'
            ? 'defense'
            : rawCat === 'missiles'
              ? 'missiles'
              : 'resources';
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeMenuText(db, country, category),
        replyMarkup: buildUpgradeMenuKeyboard(db, from.id, category),
      });
      return actions;
    }

    if (section === 'defense_rates') {
      if (!isOwner(from.id)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ مشاهده درصدهای رهگیری فقط برای مالک ربات مجاز است.',
          showAlert: true,
        }];
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildDefenseInterceptionMatrixText(country),
        replyMarkup: [[{ text: '🔙 بازگشت به پنل', callback_data: `grp:${from.id}:home` }]],
      });
      return actions;
    }

    if (section === 'upg_view') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      if (!recipe) return actions;
      const category = getRecipeCategory(recipe);
      const bInfo = getBuildingForUpgradeTarget(country, recipe.id);
      const levelToken = bInfo ? `:${bInfo.entry.level}` : '';
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeDetailText(db, country, recipe),
        replyMarkup: [
          [{ text: `✅ تایید و ارتقا ${recipe.label}`, callback_data: `grp:${from.id}:upg_exec:${recipe.id}${levelToken}` }],
          [{ text: '🔙 بازگشت به لیست ارتقا', callback_data: `grp:${from.id}:upg_cat:${category}` }],
        ],
      });
      return actions;
    }

    if (section === 'upg_exec') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const expectedLevelRaw = parts[4];
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      if (!recipe) {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
        return actions;
      }

      if (countryUpgradeLocks.has(country.id)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⏳ یک عملیات ارتقا برای این کشور هم‌اکنون در حال پردازش است. لطفاً لحظه‌ای صبر کنید.',
          showAlert: true,
        }];
      }

      countryUpgradeLocks.add(country.id);
      try {
        const devCfg = getDevConfig(db);
        const bInfo = getBuildingForUpgradeTarget(country, recipe.id);
        if (bInfo) {
          if (isCountryDestroyed(country)) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: '☢️ تمامی شهرهای کشور نابود شده‌اند و امکان ارتقا وجود ندارد.',
              showAlert: true,
            }];
          }
          if (expectedLevelRaw !== undefined && /^\d+$/.test(expectedLevelRaw)) {
            const expectedLevel = Number(expectedLevelRaw);
            if (bInfo.entry.level !== expectedLevel) {
              return [{
                type: 'answerCallbackQuery',
                callbackQueryId: query.id,
                text: `⚠️ سطح ${bInfo.name} قبلاً تغییر کرده است (سطح فعلی: ${bInfo.entry.level}). لطفاً صفحه ارتقا را بازنگری کنید.`,
                showAlert: true,
              }];
            }
          }
        }

        const spec = computeUpgradeSpecForCountry(country, recipe, devCfg);
        if (spec.isBuilding) {
          if (spec.isMaxLevel) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⛔ این ساختمان به حداکثر لول مجاز (${spec.maxLevel}) رسیده است!`,
              showAlert: true,
            }];
          }
          if (!spec.techOk) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⛔ سطح تکنولوژی شما برای ارتقای این ساختمان به لول ${spec.nextLevel} کافی نیست! (تکنولوژی مورد نیاز: ${spec.requiredTech} | فعلی: ${country.stats.technology})`,
              showAlert: true,
            }];
          }
        }

        const missing: string[] = [];
        for (const cost of spec.costs) {
          const owned = getCountryResourceAmount(country, cost.resource);
          if (owned < cost.amount) {
            missing.push(`${RESOURCE_LABELS[cost.resource]} (نیاز: ${formatNumber(cost.amount)} | کمبود: ${formatNumber(cost.amount - owned)})`);
          }
        }

        if (missing.length > 0) {
          return [{
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: `⛔ موجودی کافی نیست!\n${missing.join(' | ')}`,
            showAlert: true,
          }];
        }

        // All validations succeeded: deduct resources, apply level & scaled gain atomically
        for (const cost of spec.costs) {
          if (cost.amount > 0) {
            addCountryResourceAmount(country, cost.resource, -cost.amount);
          }
        }
        addCountryTargetStock(country, recipe.id, spec.immediateGain);
        if (bInfo) {
          bInfo.entry.level += 1;
          const prodSpec = BUILDING_PRODUCTION_TABLE.find((s) => s.resourceKey === recipe.id);
          if (prodSpec) {
            bInfo.entry.upgradeCost = bInfo.entry.level * prodSpec.ratePerLevel;
          }
        }
        saveDatabase(db);

        const newStock = getCountryTargetStock(country, recipe.id);
        const category = getRecipeCategory(recipe);
        const resultLine = bInfo
          ? `📦 <b>موجودی جدید:</b> <b>${formatNumber(newStock)}</b>  |  🏗 <b>لول جدید ${escapeHtml(bInfo.name)}:</b> <b>${bInfo.entry.level}</b>`
          : `🪖 <b>تعداد جدید ${escapeHtml(recipe.label)}:</b> <b>${formatNumber(newStock)}</b>`;
        const nextLevelToken = bInfo ? `:${bInfo.entry.level}` : '';

        return [
          {
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: `✅ ارتقا ${recipe.label} با موفقیت انجام شد! (+${formatNumber(spec.immediateGain)})`,
            showAlert: true,
          },
          {
            type: 'editMessageText',
            chatId,
            messageId,
            parseMode: 'HTML',
            text:
              `✅ <b>ارتقا ${escapeHtml(recipe.label)} با موفقیت انجام شد!</b>\n` +
              `${resultLine}\n\n` +
              buildUpgradeDetailText(db, country, recipe),
            replyMarkup: [
              [{ text: `✅ ارتقا مجدد ${recipe.label}`, callback_data: `grp:${from.id}:upg_exec:${recipe.id}${nextLevelToken}` }],
              [{ text: '🔙 بازگشت به لیست ارتقا', callback_data: `grp:${from.id}:upg_cat:${category}` }],
            ],
          },
        ];
      } finally {
        countryUpgradeLocks.delete(country.id);
      }
    }

    // Missile Strike Flow (Step 1..4)
    if (section === 'missile') {
      const targets = db.countries.filter((c) => c.id !== country.id);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMissileTargetListText(country, targets),
        replyMarkup: buildMissileTargetListKeyboard(from.id, targets),
      });
      return actions;
    }

    if (section === 'msl_target') {
      const targetId = parts[3];
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      if (!target) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMissileCityListText(country, target),
        replyMarkup: buildMissileCityListKeyboard(from.id, target),
      });
      return actions;
    }

    if (section === 'msl_city') {
      const targetId = parts[3];
      const cityIdx = Number(parts[4]);
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      if (!target || !target.cities[cityIdx]) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ شهر هدف نامعتبر است.', showAlert: true }];
      }
      if (isCityDestroyed(target.cities[cityIdx])) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ شهر ${target.cities[cityIdx].name} قبلاً نابود شده و غیرقابل انتخاب است!`,
          showAlert: true,
        }];
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMissileTypeListText(db, country, target, cityIdx),
        replyMarkup: buildMissileTypeListKeyboard(db, from.id, country, target.id, cityIdx),
      });
      return actions;
    }

    if (section === 'msl_type') {
      const targetId = parts[3];
      const cityIdx = Number(parts[4]);
      const mKey = parts[5];
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      if (!target || !target.cities[cityIdx] || !isMissilePowerKey(mKey)) {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
        return actions;
      }
      if (isCityDestroyed(target.cities[cityIdx])) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ شهر ${target.cities[cityIdx].name} قبلاً نابود شده و غیرقابل هدف‌گیری است!`,
          showAlert: true,
        }];
      }
      const stock = country.military[mKey];
      if (stock <= 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ موجودی ${getMissilePower(db, mKey).label} شما صفر است! ابتدا از بخش «ارتقا | توسعه» تولید کنید.`,
          showAlert: true,
        }];
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMissileCountPromptText(db, country, target, cityIdx, mKey),
        replyMarkup: buildMissileCountPromptKeyboard(from.id, target.id, cityIdx, mKey, stock),
      });
      return actions;
    }

    if (section === 'msl_custom') {
      const targetId = parts[3];
      const cityIdx = Number(parts[4]);
      const mKey = parts[5];
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      if (!target || !target.cities[cityIdx] || !isMissilePowerKey(mKey)) {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
        return actions;
      }
      const stock = country.military[mKey];
      if (stock <= 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ موجودی این موشک صفر است!',
          showAlert: true,
        }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_missile_launch_count',
        countryId: country.id,
        targetCountryId: target.id,
        cityIndex: cityIdx,
        missileKey: mKey,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text: `🚀 <b>تعداد موشک ${escapeHtml(getMissilePower(db, mKey).label)} برای شلیک به شهر ${escapeHtml(target.cities[cityIdx].name)} را وارد کنید</b> (حداکثر موجودی: <b>${formatNumber(stock)}</b>):`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    if (section === 'msl_fire') {
      const targetId = parts[3];
      const cityIdx = Number(parts[4]);
      const mKey = parts[5];
      const count = Number(parts[6]);
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      if (!target || !target.cities[cityIdx] || !isMissilePowerKey(mKey) || !Number.isFinite(count) || !Number.isInteger(count) || count <= 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ اطلاعات حمله نامعتبر است.',
          showAlert: true,
        }];
      }
      if (target.cities[cityIdx].status === 'destroyed') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ شهر ${target.cities[cityIdx].name} قبلاً به‌طور دائمی نابود شده و قابل حمله نیست!`,
          showAlert: true,
        }];
      }

      if (country.military[mKey] < count) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ موجودی موشک کافی نیست! موجودی فعلی: ${formatNumber(country.military[mKey])}`,
          showAlert: true,
        }];
      }

      const result = executeMissileLaunch({
        db,
        attacker: country,
        target,
        cityIdx,
        missileKey: mKey,
        launchCount: count,
        senderName: getFullName(from),
        senderId: from.id,
        idempotencyKey: `${chatId}:${messageId ?? 0}:${data}`,
      });

      if (!result.targetAlertHtml && !result.eventsChannelHtml) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: result.summaryText,
          showAlert: true,
        }];
      }

      const out: BotAction[] = [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: result.summaryText,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: result.reportHtml,
          replyMarkup: [
            [{ text: '🚀 حمله موشکی مجدد', callback_data: `grp:${from.id}:missile` }],
            [{ text: '🔙 بازگشت به پنل کشور', callback_data: `grp:${from.id}:home` }],
          ],
        },
        ...buildEventsChannelAction(db, result.eventsChannelHtml),
        ...(result.extraActions ?? []),
      ];

      if (target.groupId !== null && target.groupId !== chatId && result.targetAlertHtml) {
        out.push({
          type: 'sendMessage',
          chatId: target.groupId,
          parseMode: 'HTML',
          text: result.targetAlertHtml,
        });
      }
      return out;
    }

    // Trade Wizard inside Country Group (Leader only)
    if (section === 'trade') {
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeCountryListText(country),
        replyMarkup: buildTradeCountryListKeyboard(db, country, from.id),
      });
      return actions;
    }

    if (section === 'trd_to') {
      const targetId = parts[3];
      const existingSess = db.sessions[`${chatId}:${from.id}`];
      const effectiveTargetId =
        targetId === country.id && existingSess?.targetCountryId ? existingSess.targetCountryId : targetId;
      const target = db.countries.find((c) => c.id === effectiveTargetId && c.id !== country.id);
      if (!target) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور مقصد یافت نشد.', showAlert: true }];
      }
      const radMs = getSeaRadioactiveRemainingMs(country);
      const keepExisting = existingSess?.targetCountryId === target.id;
      const defaultFromIdx = Math.max(0, country.cities.findIndex((c) => !isCityDestroyed(c)));
      const defaultToIdx = Math.max(0, target.cities.findIndex((c) => !isCityDestroyed(c)));
      const existingFromOk =
        keepExisting && existingSess?.tradeFromCityIdx !== undefined && !isCityDestroyed(country.cities[existingSess.tradeFromCityIdx]);
      const existingToOk =
        keepExisting && existingSess?.tradeToCityIdx !== undefined && !isCityDestroyed(target.cities[existingSess.tradeToCityIdx]);
      const defaultRoute: TradeRouteType =
        keepExisting && existingSess?.tradeRoute && !(existingSess.tradeRoute === 'sea' && radMs > 0)
          ? existingSess.tradeRoute
          : radMs > 0
            ? 'air'
            : 'sea';
      const sess: UserSession = {
        action: 'awaiting_trade_offer_qty',
        countryId: country.id,
        targetCountryId: target.id,
        tradeRoute: defaultRoute,
        tradeFromCityIdx: existingFromOk ? existingSess!.tradeFromCityIdx! : defaultFromIdx,
        tradeToCityIdx: existingToOk ? existingSess!.tradeToCityIdx! : defaultToIdx,
        updatedAt: new Date().toISOString(),
      };
      db.sessions[`${chatId}:${from.id}`] = sess;
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeRouteCitiesText(db, country, target, sess),
        replyMarkup: buildTradeRouteCitiesKeyboard(country, target, sess, from.id),
      });
      return actions;
    }

    if (section === 'trd_route' || section === 'trd_fcity' || section === 'trd_tcity') {
      const sess = db.sessions[`${chatId}:${from.id}`];
      const target = sess?.targetCountryId ? db.countries.find((c) => c.id === sess.targetCountryId) : undefined;
      if (!sess || !target) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ لطفاً ابتدا کشور مقصد را انتخاب کنید.', showAlert: true }];
      }
      if (section === 'trd_route') {
        const nextRoute: TradeRouteType = parts[3] === 'air' ? 'air' : 'sea';
        if (nextRoute === 'sea') {
          const radMs = getSeaRadioactiveRemainingMs(country);
          if (radMs > 0) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `☢️ آب‌های دریایی کشور شما تا ${formatRemainingDuration(radMs)} رادیواکتیوی است! امکان ارسال تجارت دریایی ندارید (از مسیر هوایی استفاده کنید).`,
              showAlert: true,
            }];
          }
        }
        sess.tradeRoute = nextRoute;
      } else if (section === 'trd_fcity') {
        const idx = Number(parts[3]);
        if (idx >= 0 && idx < country.cities.length) {
          if (isCityDestroyed(country.cities[idx])) {
            return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ شهر نابودشده قابل انتخاب نیست!', showAlert: true }];
          }
          sess.tradeFromCityIdx = idx;
        }
      } else if (section === 'trd_tcity') {
        const idx = Number(parts[3]);
        if (idx >= 0 && idx < target.cities.length) {
          if (isCityDestroyed(target.cities[idx])) {
            return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ شهر نابودشده قابل انتخاب نیست!', showAlert: true }];
          }
          sess.tradeToCityIdx = idx;
        }
      }
      sess.updatedAt = new Date().toISOString();
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeRouteCitiesText(db, country, target, sess),
        replyMarkup: buildTradeRouteCitiesKeyboard(country, target, sess, from.id),
      });
      return actions;
    }

    if (section === 'trd_offer_menu') {
      const sess = db.sessions[`${chatId}:${from.id}`];
      const target = sess?.targetCountryId ? db.countries.find((c) => c.id === sess.targetCountryId) : undefined;
      if (!sess || !target) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ نشست تجارت منقضی شده، دوباره وارد شوید.', showAlert: true }];
      }
      const route: TradeRouteType = sess.tradeRoute === 'air' ? 'air' : 'sea';
      sess.action = 'awaiting_trade_offer_qty';
      delete sess.tradeOfferItem;
      delete sess.tradeOfferAmount;
      delete sess.tradeWantItem;
      delete sess.tradeWantAmount;
      sess.updatedAt = new Date().toISOString();
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeOfferItemText(db, country, target, sess),
        replyMarkup: buildTradeItemPickerKeyboard(db, country, from.id, 'offer', route),
      });
      return actions;
    }

    if (section === 'trd_offer') {
      const itemKey = parts[3];
      const sess = db.sessions[`${chatId}:${from.id}`];
      const target = sess?.targetCountryId ? db.countries.find((c) => c.id === sess.targetCountryId) : undefined;
      if (!sess || !target) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ نشست منقضی شده است.', showAlert: true }];
      }
      if (!isTradeableItemKey(itemKey) || PROHIBITED_NUCLEAR_TRADE_ITEMS.has(itemKey)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '☢️ سلاح هسته‌ای یا آیتم نامعتبر قابل تجارت نیست.', showAlert: true }];
      }
      const route: TradeRouteType = sess.tradeRoute === 'air' ? 'air' : 'sea';
      const limitCheck = validateTradeItemAgainstLimits(db, {
        countryId: country.id,
        route,
        itemKey,
        amount: 1,
      });
      if (!limitCheck.ok) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: limitCheck.reason.replace(/<[^>]+>/g, ''), showAlert: true }];
      }
      const stock = getCountryTradeItemStock(country, itemKey);
      if (stock <= 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ موجودی ${getTradeableItemLabel(itemKey)} شما صفر است و نمی‌توانید آن را ارسال کنید!`,
          showAlert: true,
        }];
      }
      const maxShip = getEffectiveTradeMaxPerShipment(db, route, itemKey);
      const cycle = getTradeCycleUsage(db, country.id, route);
      const itemLabel = getTradeableItemLabel(itemKey);
      const replyTargetId = lastGroupMessageIds.get(`${chatId}:${from.id}`) ?? sess.originMessageId ?? messageId;
      sess.action = 'awaiting_trade_offer_qty';
      sess.tradeOfferItem = itemKey;
      delete sess.tradeOfferAmount;
      delete sess.tradeWantItem;
      delete sess.tradeWantAmount;
      sess.originMessageId = replyTargetId;
      sess.updatedAt = new Date().toISOString();
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      if (messageId) {
        actions.push({
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `📤 <b>آیتم ارسالی انتخاب‌شده:</b> <b>${escapeHtml(itemLabel)}</b>\n⏳ <i>در پاسخ به پیام ربات، مقدار و تعداد را بنویسید...</i>`,
          replyMarkup: [],
          trackPanel: { ownerUserId: from.id, clear: true },
        });
      }
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: replyTargetId,
        parseMode: 'HTML',
        text: [
          `✍️ <b>مقدار و تعداد ${escapeHtml(itemLabel)} را بنویسید</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🏦 <b>موجودی فعلی شما:</b> <b>${formatNumber(stock)}</b>`,
          ...(maxShip > 0 ? [`📦 <b>سقف مجاز هر محموله:</b> <b>${formatNumber(maxShip)}</b>`] : []),
          ...(cycle.maxPerCycle > 0 ? [`🔄 <b>سهمیه باقی‌مانده چرخه:</b> <b>${formatNumber(cycle.remaining)}</b>`] : []),
          '<i>عدد دقیق مورد نظر را همینجا تایپ و ارسال کنید:</i>',
        ].join('\n'),
        replyMarkup: buildTradeQtyPromptKeyboard(from.id, 'offer', itemKey, stock),
        trackPanel: { ownerUserId: from.id },
      });
      return actions;
    }

    if (section === 'trd_oqty') {
      const qty = Number(parts[3]);
      const sess = db.sessions[`${chatId}:${from.id}`];
      const target = sess?.targetCountryId ? db.countries.find((c) => c.id === sess.targetCountryId) : undefined;
      if (!sess || !target || !sess.tradeOfferItem) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ نشست منقضی شده است.', showAlert: true }];
      }
      if (!Number.isFinite(qty) || qty <= 0 || !Number.isInteger(qty)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ عدد نامعتبر است.', showAlert: true }];
      }
      const route: TradeRouteType = sess.tradeRoute === 'air' ? 'air' : 'sea';
      const limitCheck = validateTradeItemAgainstLimits(db, {
        countryId: country.id,
        route,
        itemKey: sess.tradeOfferItem,
        amount: qty,
      });
      if (!limitCheck.ok) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: limitCheck.reason.replace(/<[^>]+>/g, ''), showAlert: true }];
      }
      const stock = getCountryTradeItemStock(country, sess.tradeOfferItem);
      if (qty > stock) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: `⛔ موجودی کافی نیست (موجودی: ${formatNumber(stock)})`, showAlert: true }];
      }
      sess.tradeOfferAmount = qty;
      sess.action = 'awaiting_trade_want_qty';
      sess.updatedAt = new Date().toISOString();
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeWantItemText(db, country, target, sess),
        replyMarkup: buildTradeItemPickerKeyboard(db, country, from.id, 'want', route),
      });
      return actions;
    }

    if (section === 'trd_want_menu') {
      const sess = db.sessions[`${chatId}:${from.id}`];
      const target = sess?.targetCountryId ? db.countries.find((c) => c.id === sess.targetCountryId) : undefined;
      if (!sess || !target || !sess.tradeOfferItem || !sess.tradeOfferAmount) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ لطفاً ابتدا آیتم ارسالی را تکمیل کنید.', showAlert: true }];
      }
      const route: TradeRouteType = sess.tradeRoute === 'air' ? 'air' : 'sea';
      sess.action = 'awaiting_trade_want_qty';
      delete sess.tradeWantItem;
      delete sess.tradeWantAmount;
      sess.updatedAt = new Date().toISOString();
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeWantItemText(db, country, target, sess),
        replyMarkup: buildTradeItemPickerKeyboard(db, country, from.id, 'want', route),
      });
      return actions;
    }

    if (section === 'trd_want') {
      const itemKey = parts[3];
      const sess = db.sessions[`${chatId}:${from.id}`];
      const target = sess?.targetCountryId ? db.countries.find((c) => c.id === sess.targetCountryId) : undefined;
      if (!sess || !target || !sess.tradeOfferItem || !sess.tradeOfferAmount) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ نشست نامعتبر است.', showAlert: true }];
      }
      if (!isTradeableItemKey(itemKey) || PROHIBITED_NUCLEAR_TRADE_ITEMS.has(itemKey)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '☢️ سلاح هسته‌ای یا آیتم نامعتبر قابل تجارت نیست.', showAlert: true }];
      }
      const route: TradeRouteType = sess.tradeRoute === 'air' ? 'air' : 'sea';
      const limitCheck = validateTradeItemAgainstLimits(db, {
        countryId: target.id,
        route,
        itemKey,
        amount: 1,
      });
      if (!limitCheck.ok) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: limitCheck.reason.replace(/<[^>]+>/g, ''), showAlert: true }];
      }
      const maxShip = getEffectiveTradeMaxPerShipment(db, route, itemKey);
      const itemLabel = getTradeableItemLabel(itemKey);
      const replyTargetId = lastGroupMessageIds.get(`${chatId}:${from.id}`) ?? sess.originMessageId ?? messageId;
      sess.action = 'awaiting_trade_want_qty';
      sess.tradeWantItem = itemKey;
      delete sess.tradeWantAmount;
      sess.originMessageId = replyTargetId;
      sess.updatedAt = new Date().toISOString();
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      if (messageId) {
        actions.push({
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `📥 <b>آیتم درخواستی انتخاب‌شده:</b> <b>${escapeHtml(itemLabel)}</b>\n⏳ <i>در پاسخ به پیام ربات، مقدار و تعداد را بنویسید...</i>`,
          replyMarkup: [],
          trackPanel: { ownerUserId: from.id, clear: true },
        });
      }
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: replyTargetId,
        parseMode: 'HTML',
        text: [
          `✍️ <b>مقدار و تعداد ${escapeHtml(itemLabel)} را بنویسید</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🌍 <b>درخواستی از کشور:</b> <b>${escapeHtml(target.name)}</b>`,
          ...(maxShip > 0 ? [`📦 <b>سقف مجاز هر محموله:</b> <b>${formatNumber(maxShip)}</b>`] : []),
          '<i>عدد دقیق مورد نظر را همینجا تایپ و ارسال کنید:</i>',
        ].join('\n'),
        replyMarkup: buildTradeQtyPromptKeyboard(from.id, 'want', itemKey),
        trackPanel: { ownerUserId: from.id },
      });
      return actions;
    }

    if (section === 'trd_wqty') {
      const qty = Number(parts[3]);
      const sess = db.sessions[`${chatId}:${from.id}`];
      const target = sess?.targetCountryId ? db.countries.find((c) => c.id === sess.targetCountryId) : undefined;
      if (!sess || !target || !sess.tradeOfferItem || !sess.tradeOfferAmount || !sess.tradeWantItem) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ نشست تجارت کامل نیست.', showAlert: true }];
      }
      if (!Number.isFinite(qty) || qty <= 0 || !Number.isInteger(qty)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ عدد نامعتبر است.', showAlert: true }];
      }
      const route: TradeRouteType = sess.tradeRoute === 'air' ? 'air' : 'sea';
      const limitCheck = validateTradeItemAgainstLimits(db, {
        countryId: target.id,
        route,
        itemKey: sess.tradeWantItem,
        amount: qty,
      });
      if (!limitCheck.ok) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: limitCheck.reason.replace(/<[^>]+>/g, ''), showAlert: true }];
      }
      sess.tradeWantAmount = qty;
      sess.updatedAt = new Date().toISOString();
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeConfirmText(country, target, sess),
        replyMarkup: buildTradeConfirmKeyboard(from.id, target.id),
      });
      return actions;
    }

    if (section === 'trd_send') {
      const sess = db.sessions[`${chatId}:${from.id}`];
      const target = sess?.targetCountryId ? db.countries.find((c) => c.id === sess.targetCountryId) : undefined;
      if (
        !sess ||
        !target ||
        !sess.tradeOfferItem ||
        !sess.tradeOfferAmount ||
        !sess.tradeWantItem ||
        !sess.tradeWantAmount
      ) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ اطلاعات تجارت ناقص است.', showAlert: true }];
      }
      if (target.groupId === null) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ گروه کشور ${target.name} هنوز توسط مالک به ربات متصل نشده است و امکان ارسال درخواست نیست.`,
          showAlert: true,
        }];
      }
      const route: TradeRouteType = sess.tradeRoute === 'air' ? 'air' : 'sea';
      const offerLimitCheck = validateTradeItemAgainstLimits(db, {
        countryId: country.id,
        route,
        itemKey: sess.tradeOfferItem,
        amount: sess.tradeOfferAmount,
      });
      if (!offerLimitCheck.ok) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: offerLimitCheck.reason.replace(/<[^>]+>/g, ''),
          showAlert: true,
        }];
      }
      const wantLimitCheck = validateTradeItemAgainstLimits(db, {
        countryId: target.id,
        route,
        itemKey: sess.tradeWantItem,
        amount: sess.tradeWantAmount,
      });
      if (!wantLimitCheck.ok) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: wantLimitCheck.reason.replace(/<[^>]+>/g, ''),
          showAlert: true,
        }];
      }
      if (route === 'sea') {
        const radMs = getSeaRadioactiveRemainingMs(country);
        if (radMs > 0) {
          return [{
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: `☢️ آب‌های دریایی شما تا ${formatRemainingDuration(radMs)} رادیواکتیوی است! امکان ارسال تجارت دریایی وجود ندارد.`,
            showAlert: true,
          }];
        }
      }
      const currentOfferStock = getCountryTradeItemStock(country, sess.tradeOfferItem);
      if (currentOfferStock < sess.tradeOfferAmount) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ موجودی شما از ${getTradeableItemLabel(sess.tradeOfferItem)} کافی نیست!`,
          showAlert: true,
        }];
      }

      const fromCity = country.cities[sess.tradeFromCityIdx ?? 0] ?? country.cities[0];
      const toCity = target.cities[sess.tradeToCityIdx ?? 0] ?? target.cities[0];
      if (isCityDestroyed(fromCity) || isCityDestroyed(toCity)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ شهر مبدا یا مقصد انتخاب‌شده به‌طور دائمی نابود شده و غیرقابل استفاده است!',
          showAlert: true,
        }];
      }

      const trade: TradeOfferRecord = {
        id: `t${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`,
        fromCountryId: country.id,
        fromCountryName: country.name,
        fromCityName: fromCity.name,
        toCountryId: target.id,
        toCountryName: target.name,
        toCityName: toCity.name,
        route,
        offerItem: sess.tradeOfferItem,
        offerAmount: sess.tradeOfferAmount,
        wantItem: sess.tradeWantItem,
        wantAmount: sess.tradeWantAmount,
        createdByLeaderId: from.id,
        createdByLeaderName: getFullName(from),
        status: 'pending_approval',
        createdAt: new Date().toISOString(),
      };

      db.trades.unshift(trade);
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);

      const offerLabel = getTradeableItemLabel(trade.offerItem);
      const wantLabel = getTradeableItemLabel(trade.wantItem);
      const routeEmoji = trade.route === 'sea' ? '🚢 دریایی' : '✈️ هوایی';

      const targetRequestText = [
        `🤝 <b>پیشنهاد رسمی تجارت به کشور ${escapeHtml(target.name)}!</b>`,
        '━━━━━━━━━━━━━━━━━━━━',
        `🌍 <b>کشور فرستنده:</b> <b>${escapeHtml(country.name)}</b> (شهر <b>${escapeHtml(fromCity.name)}</b>)`,
        `🏁 <b>شهر مقصد شما:</b> <b>${escapeHtml(toCity.name)}</b>`,
        `🛤 <b>مسیر کاروان:</b> <b>${routeEmoji}</b>`,
        '━━━━━━━━━━━━━━━━━━━━',
        '📜 <b>محتوای قرارداد تجاری:</b>',
        `🎁 <b>آنچه دریافت می‌کنید (آوردۀ طرف مقابل):</b> <b>+${formatNumber(trade.offerAmount)}</b> ${escapeHtml(offerLabel)}`,
        `📤 <b>آنچه در مقابل تحویل می‌دهید:</b> <b>${formatNumber(trade.wantAmount)}</b> ${escapeHtml(wantLabel)}`,
        '━━━━━━━━━━━━━━━━━━━━',
        '👑 <b>آیا رهبر کشور با این تجارت موافقت می‌کند؟</b>',
      ].join('\n');

      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ پیشنهاد تجارت به گروه کشور ${target.name} ارسال شد!`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `📨 <b>درخواست تجارت به کشور ${escapeHtml(target.name)} ارسال شد!</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `🛤 <b>مسیر:</b> ${routeEmoji} (${escapeHtml(fromCity.name)} ⬅️ ${escapeHtml(toCity.name)})`,
            `📤 <b>ارسالی شما:</b> <b>${formatNumber(trade.offerAmount)}</b> ${escapeHtml(offerLabel)}`,
            `📥 <b>درخواستی:</b> <b>${formatNumber(trade.wantAmount)}</b> ${escapeHtml(wantLabel)}`,
            '⏳ <b>در انتظار پاسخ (آره / نه) از سوی رهبر کشور مقابل...</b>',
          ].join('\n'),
          replyMarkup: [[{ text: '🔙 بازگشت به پنل کشور', callback_data: `grp:${from.id}:home` }]],
        },
        {
          type: 'sendMessage',
          chatId: target.groupId,
          parseMode: 'HTML',
          text: targetRequestText,
          replyMarkup: [
            [
              { text: '✅ قبول تجارت', callback_data: `trd_resp:yes:${trade.id}` },
              { text: '❌ رد تجارت', callback_data: `trd_resp:no:${trade.id}` },
            ],
          ],
        },
      ];
    }

    if (section === 'complaint') {
      if (rank !== 'leader' || country.leaderId !== from.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ ثبت شکایت فقط مخصوص رهبر رسمی کشور است!',
          showAlert: true,
        }];
      }
      if (!db.settings.complaintGroupId) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ گروه شکایات هنوز توسط مالک تنظیم نشده است.',
          showAlert: true,
        }];
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `⚖️ <b>ثبت شکایت رسمی — ${escapeHtml(country.name)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>قصد شکایت از کدام کشور یا موضوعی را دارید؟</b>',
          '<i>ابتدا طرف شکایت را انتخاب کنید تا متن شکایت خود را بنویسید (پس از تایید ادمین/مالک در تاپیک شکایات منتشر می‌شود):</i>',
        ].join('\n'),
        replyMarkup: buildComplaintTargetPickerKeyboard(db, country, from.id),
      });
      return actions;
    }

    if (section === 'cmp_target') {
      if (rank !== 'leader' || country.leaderId !== from.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ ثبت شکایت فقط مخصوص رهبر رسمی کشور است!',
          showAlert: true,
        }];
      }
      if (!db.settings.complaintGroupId) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ گروه شکایات هنوز توسط مالک تنظیم نشده است.',
          showAlert: true,
        }];
      }
      const targetKey = parts[3];
      let targetLabel = 'موضوع عمومی و متفرقه';
      if (targetKey && targetKey !== 'general') {
        const targetCountry = db.countries.find((c) => c.id === targetKey && c.id !== country.id);
        if (!targetCountry) {
          return [{
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: '⛔ کشور انتخاب‌شده یافت نشد.',
            showAlert: true,
          }];
        }
        targetLabel = `${targetCountry.flag ? `${targetCountry.flag} ` : ''}${targetCountry.name}`;
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_complaint_text',
        countryId: country.id,
        complaintTargetLabel: targetLabel,
        originMessageId: messageId,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      if (messageId) {
        actions.push({
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `⚖️ <b>ثبت شکایت از:</b> <b>${escapeHtml(targetLabel)}</b>\n⏳ <i>متن شکایت خود را در گروه تایپ و ارسال کنید...</i>`,
          replyMarkup: [],
          trackPanel: { ownerUserId: from.id, clear: true },
        });
      }
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: lastGroupMessageIds.get(`${chatId}:${from.id}`) ?? messageId,
        parseMode: 'HTML',
        text: [
          `⚖️ <b>متن شکایت از «${escapeHtml(targetLabel)}» را بنویسید:</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<i>شکایت شما ابتدا جهت تایید به پی‌وی مالک و ادمین‌ها ارسال و پس از تایید در تاپیک شکایات منتشر می‌شود.</i>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
        trackPanel: { ownerUserId: from.id },
      });
      return actions;
    }

    if (section === 'role') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildRoleDashboardText(db, country, rank),
        replyMarkup: buildRoleDashboardKeyboard(country, rank, from.id),
      });
      return actions;
    }

    if (section === 'cyber_buy') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildCyberEspionageBuyText(db, country),
        replyMarkup: buildCyberEspionageBuyKeyboard(db, country, from.id),
      });
      return actions;
    }

    if (section === 'cyber_buy_exec') {
      if (country.leaderId !== from.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ فقط رهبر رسمی همین کشور مجاز به خرید مهندسی سایبری است!',
          showAlert: true,
        }];
      }
      const cfg = getCyberEspionageConfig(db);
      if (!cfg.enabled) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ سیستم مهندسی سایبری در حال حاضر توسط مالک ربات غیرفعال است.',
          showAlert: true,
        }];
      }
      const activeCosts = cfg.costs.filter((c) => c.enabled !== false && c.amount > 0);
      const missing: string[] = [];
      for (const c of activeCosts) {
        const owned = getCountryResourceAmount(country, c.resource);
        if (owned < c.amount) {
          missing.push(`${formatResourceNameAmountEmoji(c.resource, c.amount - owned)} کمبود`);
        }
      }
      if (missing.length > 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ منابع کافی برای خرید مهندسی سایبری ندارید:\n${missing.join(' | ')}`,
          showAlert: true,
        }];
      }
      for (const c of activeCosts) {
        addCountryResourceAmount(country, c.resource, -c.amount);
      }
      country.cyberEspionageUses = getCyberEspionageUses(country) + 1;
      country.cyberEspionageUnlocked = false;
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ ۱ عدد مهندسی سایبری خریداری شد! (موجودی فعلی: ${formatNumber(country.cyberEspionageUses)} عدد)`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCyberEspionageBuyText(db, country),
          replyMarkup: buildCyberEspionageBuyKeyboard(db, country, from.id),
        },
      ];
    }

    if (section === 'cyber_esp') {
      if (rank !== 'leader' || country.leaderId !== from.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ فقط رهبر رسمی همین کشور مجاز به استفاده از مهندسی سایبری است!',
          showAlert: true,
        }];
      }
      const scan = executeCyberEspionageScanAtomic(db, country, query.id);
      if (!scan.ok) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: scan.error,
          showAlert: true,
        }];
      }
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: scan.alertSummary.slice(0, 195),
          showAlert: scan.activeCount === 0,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: scan.reportHtml,
          replyMarkup: [[{ text: '🔙 بازگشت به تجارت', callback_data: `grp:${from.id}:trade` }]],
        },
        ...scan.groupNotifications,
      ];
    }

    if (section === 'dev_v') {
      const stat = parts[3] as DevStatKey;
      if (!['technology', 'security', 'health', 'unemployment', 'welfare'].includes(stat)) {
        return actions;
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildDevConfirmText(db, country, stat),
        replyMarkup: buildDevConfirmKeyboard(from.id, stat),
      });
      return actions;
    }

    if (section === 'dev_x') {
      if (isCountryDestroyed(country)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '☢️ تمامی شهرهای کشور نابود شده‌اند و امکان توسعه وجود ندارد.',
          showAlert: true,
        }];
      }
      const stat = parts[3] as DevStatKey;
      const cfg = getDevConfig(db);
      let successMsg = '';

      if (countryUpgradeLocks.has(country.id)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⏳ یک عملیات ارتقا برای این کشور در حال اجراست. لطفاً کمی صبر کنید.',
          showAlert: true,
        }];
      }
      countryUpgradeLocks.add(country.id);
      try {
        if (stat === 'technology') {
          if (country.stats.technology >= cfg.maxTechnology) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⚠️ تکنولوژی کشور به حداکثر سطح (${cfg.maxTechnology}) رسیده است!`,
              showAlert: true,
            }];
          }
          const cost = getNextTechUpgradeCost(country, cfg);
          if (country.economy.treasury < cost) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⛔ بودجه کافی نیست! نیاز: ${formatNumber(cost)} پول (کمبود: ${formatNumber(cost - country.economy.treasury)})`,
              showAlert: true,
            }];
          }
          country.economy.treasury -= cost;
          country.stats.technology = clampStatValue(country.stats.technology + cfg.techGainPerUpgrade, cfg.maxTechnology);
          successMsg = `✅ تکنولوژی کشور به ${country.stats.technology}/${cfg.maxTechnology} ارتقا یافت!`;
        } else if (stat === 'security') {
          if (country.stats.security >= cfg.maxSecurity) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⚠️ امنیت کشور به حداکثر سطح (${cfg.maxSecurity}) رسیده است!`,
              showAlert: true,
            }];
          }
          const reqCost = getNextSecurityUpgradeCost(country, cfg);
          if (country.economy.workforce < reqCost) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⛔ نیروی کار کافی نیست! نیاز: ${formatNumber(reqCost)} (کمبود: ${formatNumber(reqCost - country.economy.workforce)})`,
              showAlert: true,
            }];
          }
          country.economy.workforce -= reqCost;
          country.stats.security = clampStatValue(country.stats.security + cfg.securityGain, cfg.maxSecurity);
          if (cfg.welfareOnSecurityUpgrade > 0) {
            country.stats.welfare = clampStatValue(country.stats.welfare + cfg.welfareOnSecurityUpgrade, cfg.maxWelfare);
          }
          successMsg = `✅ امنیت کشور به ${country.stats.security}/${cfg.maxSecurity} رسید! (+${cfg.welfareOnSecurityUpgrade} رفاه)`;
        } else if (stat === 'health') {
          if (country.stats.health >= cfg.maxHealth) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⚠️ بهداشت کشور به حداکثر سطح (${cfg.maxHealth}%) رسیده است!`,
              showAlert: true,
            }];
          }
          const reqCost = getNextHealthUpgradeCost(country, cfg);
          if (country.economy.treasury < reqCost) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⛔ بودجه کافی نیست! نیاز: ${formatNumber(reqCost)} پول (کمبود: ${formatNumber(reqCost - country.economy.treasury)})`,
              showAlert: true,
            }];
          }
          country.economy.treasury -= reqCost;
          country.stats.health = clampStatValue(country.stats.health + cfg.healthGain, cfg.maxHealth);
          if (cfg.welfareOnHealthUpgrade > 0) {
            country.stats.welfare = clampStatValue(country.stats.welfare + cfg.welfareOnHealthUpgrade, cfg.maxWelfare);
          }
          successMsg = `✅ بهداشت کشور به ${country.stats.health}% رسید! (+${cfg.welfareOnHealthUpgrade} رفاه)`;
        } else if (stat === 'unemployment') {
          if (country.stats.unemployment <= 0) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: '⚠️ نرخ بیکاری کشور به ۰٪ رسیده است و امکان کاهش بیشتر نیست!',
              showAlert: true,
            }];
          }
          const reqCosts = getNextUnemploymentUpgradeCosts(country, cfg);
          const missParts: string[] = [];
          if (country.economy.treasury < reqCosts.moneyCost) {
            missParts.push(`پول (کمبود ${formatNumber(reqCosts.moneyCost - country.economy.treasury)})`);
          }
          if (country.economy.workforce < reqCosts.workforceCost) {
            missParts.push(`نیروی کار (کمبود ${formatNumber(reqCosts.workforceCost - country.economy.workforce)})`);
          }
          if (missParts.length > 0) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⛔ منابع کافی برای اشتغال‌زایی نیست!\n${missParts.join(' | ')}`,
              showAlert: true,
            }];
          }
          country.economy.treasury -= reqCosts.moneyCost;
          country.economy.workforce -= reqCosts.workforceCost;
          country.stats.unemployment = clampStatValue(
            country.stats.unemployment - cfg.unemploymentReduction,
            cfg.maxUnemployment,
          );
          if (cfg.welfareOnUnemploymentFix > 0) {
            country.stats.welfare = clampStatValue(country.stats.welfare + cfg.welfareOnUnemploymentFix, cfg.maxWelfare);
          }
          successMsg = `✅ بیکاری کشور به ${country.stats.unemployment}% کاهش یافت! (+${cfg.welfareOnUnemploymentFix} رفاه)`;
        } else if (stat === 'welfare') {
          if (country.stats.welfare >= cfg.maxWelfare) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⚠️ رفاه عمومی کشور به حداکثر (${cfg.maxWelfare}) رسیده است!`,
              showAlert: true,
            }];
          }
          const reqCost = getNextWelfareUpgradeCost(country, cfg);
          if (country.economy.treasury < reqCost) {
            return [{
              type: 'answerCallbackQuery',
              callbackQueryId: query.id,
              text: `⛔ بودجه کافی نیست! نیاز: ${formatNumber(reqCost)} پول (کمبود: ${formatNumber(reqCost - country.economy.treasury)})`,
              showAlert: true,
            }];
          }
          const breakdown = computeWelfareGainBreakdown(country, cfg);
          country.economy.treasury -= reqCost;
          country.stats.welfare = clampStatValue(country.stats.welfare + breakdown.totalGain, cfg.maxWelfare);
          successMsg = `✅ رفاه و رضایت مردم به ${country.stats.welfare}/${cfg.maxWelfare} افزایش یافت! (+${breakdown.totalGain})`;
        } else {
          return actions;
        }
      } finally {
        countryUpgradeLocks.delete(country.id);
      }

      const unlockedRewards = checkAndUnlockExpeditionRewards(db, country);
      if (unlockedRewards.length > 0) {
        const unlockedTotal = unlockedRewards.reduce((s, r) => s + r.amount, 0);
        const cityList = unlockedRewards.map((r) => r.cityName).join('، ');
        successMsg += `\n🔓 پاداش قفل‌شده تصاحب شهر (${cityList}) به مبلغ ${formatNumber(unlockedTotal)} 💰 آزاد و به خزانه واریز شد!`;
      }

      saveDatabase(db);
      const outActions: BotAction[] = [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: successMsg,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `${escapeHtml(successMsg)}\n\n${buildRoleDashboardText(db, country, rank)}`,
          replyMarkup: buildRoleDashboardKeyboard(country, rank, from.id),
        },
      ];
      if (unlockedRewards.length > 0 && country.groupId !== null) {
        const unlockedTotal = unlockedRewards.reduce((s, r) => s + r.amount, 0);
        outActions.push({
          type: 'sendMessage',
          chatId: country.groupId,
          parseMode: 'HTML',
          text:
            `🔓 <b>آزادسازی پاداش تصاحب شهر!</b>\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `🏙 <b>شهر(های) تصاحب‌شده:</b> <b>${escapeHtml(unlockedRewards.map((r) => r.cityName).join('، '))}</b>\n` +
            `💰 <b>مبلغ آزادشده (۱۰٪ خزانه هدف):</b> <b>+${formatNumber(unlockedTotal)}</b>\n` +
            `✅ هر دو شاخص امنیت و رفاه کشور حداقل +۳ واحد پس از تصاحب افزایش یافتند و پاداش به خزانه اضافه شد!`,
        });
      }
      return outActions;
    }

    // =========================================================================
    // Foreign Military Base Hub & Lifecycle (base, base_req, base_host, base_city, base_send, base_list, base_ren)
    // =========================================================================
    if (section === 'base') {
      const owned = getCountryOwnedForeignBases(db, country.id);
      const hosted = getForeignBasesHostedInCountry(db, country.id);
      const cls = getCountryPowerClassification(country);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `🛡 <b>مدیریت پایگاه‌های نظامی خارجی — ${escapeHtml(country.name)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `⭐ <b>جایگاه شما:</b> <b>${escapeHtml(cls.label)}</b> (سقف اعزام نیرو از هر پایگاه: <b>${formatNumber(cls.maxBaseDeployTroops)}</b>)`,
          `🏰 <b>پایگاه‌های شما در سایر کشورها:</b> <b>${owned.length}</b> پایگاه`,
          `🌍 <b>پایگاه‌های خارجی مستقر در خاک شما:</b> <b>${hosted.length}</b> پایگاه`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>گزینه مورد نظر را انتخاب کنید:</b>',
        ].join('\n'),
        replyMarkup: [
          [{ text: '🏗 احداث پایگاه خارجی', callback_data: `grp:${from.id}:base_req` }],
          [{ text: '📋 مدیریت پایگاه‌های خارجی من', callback_data: `grp:${from.id}:base_list` }],
          [{ text: '🆘 درخواست کمک نظامی از پایگاه خارجی', callback_data: `grp:${from.id}:base_assist` }],
          [{ text: '🔙 بازگشت به پنل', callback_data: `grp:${from.id}:home` }],
        ],
      });
      return actions;
    }

    if (section === 'base_req') {
      const candidates = db.countries.filter((c) => c.id !== country.id);
      const rows: InlineKeyboard = [];
      for (let i = 0; i < candidates.length; i += 2) {
        rows.push(
          [candidates[i], candidates[i + 1]]
            .filter(Boolean)
            .map((c) => ({
              text: `${c.flag} ${c.name}${c.groupId === null ? ' (بدون گروه)' : ''}`,
              callback_data: `grp:${from.id}:base_host:${c.id}`,
            })),
        );
      }
      rows.push([{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:base` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `🏗 <b>احداث پایگاه نظامی خارجی — ${escapeHtml(country.name)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>کشور میزبان مورد نظر را برای استقرار پایگاه انتخاب کنید:</b>',
        ].join('\n'),
        replyMarkup: rows,
      });
      return actions;
    }

    if (section === 'base_host') {
      const hostId = parts[3];
      const host = db.countries.find((c) => c.id === hostId);
      if (!host || host.id === country.id) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور میزبان نامعتبر است.', showAlert: true }];
      }
      if (host.groupId === null) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ گروه کشور ${host.name} هنوز به ربات متصل نیست و نمی‌توان درخواست فرستاد.`,
          showAlert: true,
        }];
      }
      const cityRows: InlineKeyboard = host.cities
        .map<InlineButton[] | null>((city, idx) => {
          if (isCityDestroyed(city)) return null;
          const occ = getActiveForeignBaseInCity(db, city.id);
          const pend = hasPendingBaseRequestForCity(db, country.id, city.id);
          const label = occ
            ? `🔒 ${city.name} (اشغال‌شده: ${occ.baseName})`
            : pend
              ? `⏳ ${city.name} (درخواست در حال بررسی)`
              : `🏙 ${city.name} (آزاد)`;
          return [{ text: label, callback_data: `grp:${from.id}:base_city:${host.id}:${idx}` }];
        })
        .filter((r): r is InlineButton[] => r !== null);
      cityRows.push([{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:base_req` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `🏗 <b>انتخاب شهر میزبان در ${escapeHtml(host.name)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '📌 <i>هر شهر فقط ظرفیت ۱ پایگاه نظامی خارجی دارد.</i>',
          '<b>شهر مورد نظر را انتخاب کنید:</b>',
        ].join('\n'),
        replyMarkup: cityRows,
      });
      return actions;
    }

    if (section === 'base_city') {
      const hostId = parts[3];
      const cityIdx = Number(parts[4]);
      const host = db.countries.find((c) => c.id === hostId);
      const city = host?.cities[cityIdx];
      if (!host || !city || host.id === country.id) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ شهر یا کشور میزبان نامعتبر است.', showAlert: true }];
      }
      if (isCityDestroyed(city)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: `⛔ شهر ${city.name} به‌طور دائمی نابود شده و امکان احداث پایگاه ندارد!`, showAlert: true }];
      }
      const occupied = getActiveForeignBaseInCity(db, city.id);
      if (occupied) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ شهر ${city.name} هم‌اکنون دارای پایگاه «${occupied.baseName}» است و امکان احداث پایگاه دوم وجود ندارد!`,
          showAlert: true,
        }];
      }
      if (hasPendingBaseRequestForCity(db, country.id, city.id)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⚠️ شما هم‌اکنون یک درخواست فعال برای شهر ${city.name} دارید.`,
          showAlert: true,
        }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_foreign_base_name',
        countryId: country.id,
        targetCountryId: host.id,
        cityIndex: cityIdx,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text: [
          `🏷 <b>نام دلخواه پایگاه نظامی خارجی را وارد کنید:</b>`,
          `🌍 <b>میزبان:</b> <b>${escapeHtml(host.name)}</b> — شهر <b>${escapeHtml(city.name)}</b>`,
          '<i>مثال: پایگاه نظامی بین‌المللی / ستاد دفاعی غرب / پایگاه راهبردی آلفا</i>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    if (section === 'base_send') {
      const sessKey = `${chatId}:${from.id}`;
      const sess = db.sessions[sessKey];
      if (
        !sess ||
        sess.action !== 'awaiting_foreign_base_name' ||
        !sess.targetCountryId ||
        sess.cityIndex === undefined ||
        !sess.proposedName
      ) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ اطلاعات درخواست منقضی یا ناقص است.', showAlert: true }];
      }
      const host = db.countries.find((c) => c.id === sess.targetCountryId);
      if (!host) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور میزبان یافت نشد.', showAlert: true }];
      }
      delete db.sessions[sessKey];
      const created = createForeignBaseRequestAtomic(db, {
        requestingCountry: country,
        hostCountry: host,
        hostCityIndex: sess.cityIndex,
        proposedBaseName: sess.proposedName,
        requestedByUserId: from.id,
      });
      saveDatabase(db);
      if (!created.ok) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: created.error, showAlert: true }];
      }
      const req = created.request;
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '✅ درخواست خصوصی به گروه کشور میزبان ارسال شد!', showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `✅ <b>درخواست احداث پایگاه خارجی ارسال شد!</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `🌍 <b>کشور میزبان:</b> <b>${escapeHtml(req.hostCountryName)}</b>`,
            `🏙 <b>شهر:</b> <b>${escapeHtml(req.hostCityName)}</b>`,
            `🏷 <b>نام پیشنهادی:</b> <b>${escapeHtml(req.proposedBaseName)}</b>`,
            '⏳ <i>در انتظار پاسخ رهبر یا ادمین کشور میزبان...</i>',
          ].join('\n'),
          replyMarkup: [[{ text: '🔙 بازگشت به تنظیم پایگاه', callback_data: `grp:${from.id}:base` }]],
        },
        ...(host.groupId !== null
          ? [{
              type: 'sendMessage' as const,
              chatId: host.groupId,
              parseMode: 'HTML' as const,
              text: [
                '🏗 <b>درخواست احداث پایگاه نظامی خارجی</b>',
                '━━━━━━━━━━━━━━━━━━━━',
                `🏳️ <b>کشور متقاضی:</b> <b>${escapeHtml(req.requestingCountryName)}</b>`,
                `📍 <b>موقعیت درخواستی:</b> شهر <b>${escapeHtml(req.hostCityName)}</b>`,
                `🏷 <b>نام پیشنهادی پایگاه:</b> <b>${escapeHtml(req.proposedBaseName)}</b>`,
                '━━━━━━━━━━━━━━━━━━━━',
                `کشور <b>${escapeHtml(req.requestingCountryName)}</b> درخواست مجوز احداث پایگاه نظامی در خاک شما را دارد. آیا موافقت می‌کنید؟`,
              ].join('\n'),
              replyMarkup: [
                [
                  { text: '✅ تایید', callback_data: `fbase_resp:yes:${req.id}` },
                  { text: '❌ رد', callback_data: `fbase_resp:no:${req.id}` },
                ],
              ],
            }]
          : []),
      ];
    }

    if (section === 'base_list') {
      const owned = getCountryOwnedForeignBases(db, country.id);
      const lines =
        owned.length > 0
          ? owned.map((b, i) => {
              const conflict = areCountriesInActiveConflict(db, country.id, b.hostCountryId);
              const totalStationed = ALL_PERMITTED_BASE_TRANSFER_KEYS.reduce(
                (acc, k) => acc + Math.max(0, Math.floor(b.inventory?.[k] ?? 0)),
                0,
              );
              return `${i + 1}. <b>${escapeHtml(b.baseName)}</b> — ${escapeHtml(b.hostCountryName)} (${escapeHtml(b.hostCityName)}) [${b.status !== 'active' ? 'غیرفعال' : conflict ? 'درگیری فعال ⚠️' : 'فعال ✅'}] | موجودی کل پایگاه: <b>${formatNumber(totalStationed)}</b>`;
            })
          : ['<i>کشور شما هنوز هیچ پایگاه نظامی خارجی فعالی ندارد.</i>'];
      const kb: InlineKeyboard = [];
      for (const b of owned) {
        kb.push([
          { text: `🏗 مدیریت پایگاه: ${b.baseName}`, callback_data: `grp:${from.id}:base_mgr:${b.id}` },
          { text: `✏️ تغییر نام`, callback_data: `grp:${from.id}:base_ren:${b.id}` },
        ]);
      }
      kb.push([{ text: '🔙 بازگشت به تنظیم پایگاه', callback_data: `grp:${from.id}:base` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [`📋 <b>پایگاه‌های نظامی خارجی ${escapeHtml(country.name)}</b>`, '━━━━━━━━━━━━━━━━━━━━', ...lines].join('\n'),
        replyMarkup: kb,
      });
      return actions;
    }

    if (section === 'base_mgr') {
      const baseId = parts[3];
      const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === baseId);
      if (!base || base.ownerCountryId !== country.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ دسترسی مسدود: فقط کشور مالک پایگاه مجاز به مدیریت و مشاهده موجودی این پایگاه است!',
          showAlert: true,
        }];
      }
      const lim = getForeignBaseLimits(db);
      const infUsed = getBaseInventoryGroupUsage(base, 'infantry');
      const mslUsed = getBaseInventoryGroupUsage(base, 'missiles');
      const armUsed = getBaseInventoryGroupUsage(base, 'armor');
      const airUsed = getBaseInventoryGroupUsage(base, 'air');
      const invLines = ALL_PERMITTED_BASE_TRANSFER_KEYS
        .map((k) => ({ key: k, qty: Math.max(0, Math.floor(base.inventory?.[k] ?? 0)) }))
        .filter((x) => x.qty > 0)
        .map((x) => `• ${PERMITTED_BASE_TRANSFER_META[x.key].label}: <b>${formatNumber(x.qty)}</b>`);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `🏗 <b>مدیریت پایگاه خارجی: ${escapeHtml(base.baseName)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🌍 <b>کشور میزبان:</b> <b>${escapeHtml(base.hostCountryName)}</b> — شهر <b>${escapeHtml(base.hostCityName)}</b>`,
          `📊 <b>وضعیت:</b> <b>${base.status === 'active' ? 'فعال ✅' : 'غیرفعال ❌'}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🪖 <b>ظرفیت پیاده‌نظام:</b> <code>${formatNumber(infUsed)} / ${formatNumber(lim.maxInfantry)}</code>`,
          `🚀 <b>ظرفیت موشک‌ها:</b> <code>${formatNumber(mslUsed)} / ${formatNumber(lim.maxMissiles)}</code>`,
          `🚜 <b>ظرفیت زرهی و زمینی:</b> <code>${formatNumber(armUsed)} / ${formatNumber(lim.maxArmorAndVehicles)}</code>`,
          `✈️ <b>ظرفیت واحدهای هوایی:</b> <code>${formatNumber(airUsed)} / ${formatNumber(lim.maxAirUnits)}</code>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>📦 موجودی مستقر در پایگاه:</b>',
          ...(invLines.length > 0 ? invLines : ['<i>هیچ نیرو یا تجهیزاتی هنوز به این پایگاه منتقل نشده است.</i>']),
        ].join('\n'),
        replyMarkup: [
          [{ text: '🚚 انتقال نیرو / تجهیزات به پایگاه', callback_data: `grp:${from.id}:base_xfer:${base.id}` }],
          [{ text: '⚔️ اعزام نیروی پایگاه به جنگ', callback_data: `grp:${from.id}:bd_base:${base.id}` }],
          [{ text: '✏️ تغییر نام پایگاه', callback_data: `grp:${from.id}:base_ren:${base.id}` }],
          [{ text: '🔙 بازگشت به لیست پایگاه‌ها', callback_data: `grp:${from.id}:base_list` }],
        ],
      });
      return actions;
    }

    if (section === 'base_xfer') {
      const baseId = parts[3];
      const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === baseId);
      if (!base || base.ownerCountryId !== country.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ فقط کشور مالک مجاز به انتقال نیرو به این پایگاه است!',
          showAlert: true,
        }];
      }
      if (base.status !== 'active') {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ این پایگاه فعال نیست.', showAlert: true }];
      }
      const rows: InlineKeyboard = [];
      for (let i = 0; i < ALL_PERMITTED_BASE_TRANSFER_KEYS.length; i += 2) {
        const pair = [ALL_PERMITTED_BASE_TRANSFER_KEYS[i], ALL_PERMITTED_BASE_TRANSFER_KEYS[i + 1]]
          .filter(Boolean)
          .map((k) => ({
            text: `${PERMITTED_BASE_TRANSFER_META[k].label} (${formatNumber(country.military[k] ?? 0)})`,
            callback_data: `grp:${from.id}:base_xcat:${base.id}:${k}`,
          }));
        rows.push(pair);
      }
      rows.push([{ text: '🔙 بازگشت به مدیریت پایگاه', callback_data: `grp:${from.id}:base_mgr:${base.id}` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `🚚 <b>انتقال نیرو و تجهیزات به «${escapeHtml(base.baseName)}»</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '⛔ <i>سلاح‌های هسته‌ای، شیمیایی و الکترومغناطیسی قابل انتقال به پایگاه خارجی نیستند.</i>',
          '<b>دسته‌بندی مورد نظر را انتخاب کنید:</b>',
        ].join('\n'),
        replyMarkup: rows,
      });
      return actions;
    }

    if (section === 'base_xcat') {
      const baseId = parts[3];
      const itemKey = parts[4];
      const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === baseId);
      if (!base || base.ownerCountryId !== country.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ فقط کشور مالک پایگاه مجاز به انتقال نیرو و تجهیزات است!',
          showAlert: true,
        }];
      }
      if (PROHIBITED_BASE_TRANSFER_KEYS.has(itemKey) || !isPermittedBaseTransferKey(itemKey)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '☢️⛔ انتقال سلاح‌های هسته‌ای، شیمیایی و الکترومغناطیسی (مغناطیسی) به پایگاه خارجی مطلقاً ممنوع است!',
          showAlert: true,
        }];
      }
      const countryStock = Math.max(0, Math.floor(country.military[itemKey] ?? 0));
      if (countryStock <= 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ موجودی ${PERMITTED_BASE_TRANSFER_META[itemKey].label} در کشور شما صفر است!`,
          showAlert: true,
        }];
      }
      const capInfo = getBaseTransferRemainingCapacity(db, base, itemKey);
      if (capInfo.remaining <= 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ ظرفیت پایگاه برای ${PERMITTED_BASE_TRANSFER_META[itemKey].label} تکمیل شده است!`,
          showAlert: true,
        }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_base_transfer_qty',
        countryId: country.id,
        baseId: base.id,
        baseTransferItem: itemKey,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text: [
          `✍️ <b>تعداد انتقال ${escapeHtml(PERMITTED_BASE_TRANSFER_META[itemKey].label)} به «${escapeHtml(base.baseName)}» را وارد کنید:</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🏦 <b>موجودی کشور:</b> <b>${formatNumber(countryStock)}</b>`,
          `🏗 <b>ظرفیت باقی‌مانده پایگاه:</b> <b>${formatNumber(capInfo.remaining)}</b>`,
          `✅ <b>حداکثر قابل انتقال فعلی:</b> <b>${formatNumber(Math.min(countryStock, capInfo.remaining))}</b>`,
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    if (section === 'base_xexec') {
      const tokenArg = parts[3];
      const sessKey = `${chatId}:${from.id}`;
      const sess = db.sessions[sessKey];
      if (
        !sess ||
        sess.action !== 'awaiting_base_transfer_qty' ||
        !sess.baseId ||
        !sess.baseTransferItem ||
        !sess.baseTransferQty ||
        (tokenArg && sess.confirmToken && sess.confirmToken !== tokenArg)
      ) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ این انتقال قبلاً اجرا شده یا منقضی است.',
          showAlert: true,
        }];
      }
      const xferIdempotency = `bx:${sess.confirmToken ?? query.id}`;
      delete db.sessions[sessKey];
      const res = transferToForeignBaseAtomic(db, {
        baseId: sess.baseId,
        sendingCountry: country,
        itemKey: sess.baseTransferItem,
        quantity: sess.baseTransferQty,
        actorUserId: from.id,
        idempotencyKey: xferIdempotency,
      });
      saveDatabase(db);
      if (!res.ok) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: res.error,
          showAlert: true,
        }];
      }
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ ${formatNumber(res.transferred)} ${PERMITTED_BASE_TRANSFER_META[res.itemKey].label} به پایگاه منتقل شد!`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `✅ <b>انتقال به پایگاه خارجی با موفقیت انجام شد!</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `🏰 <b>پایگاه:</b> <b>${escapeHtml(res.base.baseName)}</b> (${escapeHtml(res.base.hostCountryName)})`,
            `📦 <b>آیتم:</b> <b>${escapeHtml(PERMITTED_BASE_TRANSFER_META[res.itemKey].label)}</b> (+<b>${formatNumber(res.transferred)}</b>)`,
            `🏗 <b>موجودی جدید در پایگاه:</b> <b>${formatNumber(res.baseStockAfter)}</b>`,
            `🏦 <b>موجودی باقی‌مانده کشور:</b> <b>${formatNumber(res.countryStockAfter)}</b>`,
          ].join('\n'),
          replyMarkup: [[{ text: '🏗 مشاهده مدیریت پایگاه', callback_data: `grp:${from.id}:base_mgr:${res.base.id}` }]],
        },
      ];
    }

    if (section === 'base_ren') {
      const baseId = parts[3];
      const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === baseId && b.ownerCountryId === country.id);
      if (!base) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ پایگاه یافت نشد.', showAlert: true }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_foreign_base_rename',
        countryId: country.id,
        baseId: base.id,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text: `✏️ نام جدید برای پایگاه «<b>${escapeHtml(base.baseName)}</b>» در ${escapeHtml(base.hostCountryName)} را ارسال کنید:`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    // =========================================================================
    // Ground Warfare / Expedition & Foreign Base Deployment (march, war_*, base_deploy, bd_*, base_assist, ba_*)
    // =========================================================================
    if (section === 'march') {
      const activeWars = getRelevantActiveGroundWarsForCountry(db, country.id);
      const cls = getCountryPowerClassification(country);
      const ownedBases = getCountryOwnedForeignBases(db, country.id);
      const pendingBaseRequests = (db.foreignBaseRequests ?? []).filter(
        (r) =>
          r.status === 'pending' &&
          (r.requestingCountryId === country.id || r.hostCountryId === country.id),
      ).length;
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `⚔️ <b>ستاد لشکرکشی و جنگ زمینی — ${escapeHtml(country.name)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🪖 <b>پیاده‌نظام آماده:</b> <b>${formatNumber(country.military.infantry)}</b> نفر`,
          `⭐ <b>سطح کشور:</b> <b>${escapeHtml(cls.label)}</b> (سقف اعزام پایگاه خارجی: <b>${formatNumber(cls.maxBaseDeployTroops)}</b>)`,
          `🏗 <b>پایگاه‌های نظامی فعال در خارج:</b> <b>${formatNumber(ownedBases.length)}</b> پایگاه (درخواست در انتظار: <b>${formatNumber(pendingBaseRequests)}</b>)`,
          `🔥 <b>جنگ‌های زمینی فعال:</b> <b>${activeWars.length}</b> نبرد`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<i>لشکرکشی مستقیم فقط به همسایگان مرزی زمینی امکان‌پذیر است؛ برای عبور از خاک سایر کشورها باید در همه کشورهای سر راه پایگاه نظامی تاییدشده داشته باشید.</i>',
        ].join('\n'),
        replyMarkup: [
          [{ text: '⚔️ شروع لشکرکشی زمینی جدید', callback_data: `grp:${from.id}:war_new` }],
          [{ text: '🏗 درخواست پایگاه نظامی (عبور از کشورها)', callback_data: `grp:${from.id}:base_req` }],
          [{ text: '🗺 مدیریت پایگاه‌های نظامی خارجی', callback_data: `grp:${from.id}:base_list` }],
          [{ text: '📜 جنگ‌های زمینی فعال کشور', callback_data: `grp:${from.id}:war_list` }],
          [{ text: '🪖 اعزام نیرو از طریق پایگاه خارجی', callback_data: `grp:${from.id}:base_deploy` }],
          [{ text: '🆘 درخواست کمک نظامی از پایگاه خارجی', callback_data: `grp:${from.id}:base_assist` }],
          [{ text: '🔙 بازگشت به پنل', callback_data: `grp:${from.id}:home` }],
        ],
      });
      return actions;
    }

    if (section === 'war_new') {
      const targets = db.countries.filter((c) => c.id !== country.id);
      const rows: InlineKeyboard = [];
      for (let i = 0; i < targets.length; i += 2) {
        rows.push(
          [targets[i], targets[i + 1]]
            .filter(Boolean)
            .map((t) => {
              const evalRes = evaluateExpeditionAccess(db, country.id, t.id);
              const badge =
                evalRes.mode === 'direct_border' || evalRes.mode === 'approved_transit'
                  ? '🟢'
                  : evalRes.mode === 'needs_transit'
                    ? '🏗'
                    : '🌊';
              return {
                text: `${badge} ${t.name}`,
                callback_data: `grp:${from.id}:war_tgt:${t.id}`,
              };
            }),
        );
      }
      rows.push([{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:march` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          '⚔️ <b>انتخاب کشور هدف برای لشکرکشی زمینی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          '🟢 هم‌مرز یا دارای پایگاه مسیر کامل  |  🏗 نیازمند تایید پایگاه در مسیر  |  🌊 بدون مسیر زمینی',
        ].join('\n'),
        replyMarkup: rows,
      });
      return actions;
    }

    if (section === 'war_tgt') {
      const targetId = parts[3];
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      if (!target) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور هدف نامعتبر است.', showAlert: true }];
      }

      const borderEval = evaluateExpeditionAccess(db, country.id, target.id);
      if (borderEval.mode === 'no_land_route') {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
        actions.push({
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `⛔ <b>امکان لشکرکشی زمینی مستقیم به ${escapeHtml(target.name)} وجود ندارد</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `<blockquote>${escapeHtml(borderEval.reason)}</blockquote>`,
          ].join('\n'),
          replyMarkup: [
            [{ text: '🏗 درخواست پایگاه نظامی خارجی', callback_data: `grp:${from.id}:base_req` }],
            [{ text: '🔙 انتخاب کشور دیگر', callback_data: `grp:${from.id}:war_new` }],
          ],
        });
        return actions;
      }

      if (borderEval.mode === 'needs_transit') {
        const routeNames = borderEval.pathCountryIds
          .map((cid) => db.countries.find((c) => c.id === cid)?.name ?? cid)
          .join(' ⬅️ ');
        const kb: InlineKeyboard = [];
        const hopLines = borderEval.transitCountryIds.map((tid) => {
          const tc = db.countries.find((c) => c.id === tid);
          const baseSt = getTransitCountryBaseState(db, country.id, tid);
          if (baseSt.status === 'approved') {
            return `• <b>${escapeHtml(tc?.name ?? tid)}</b>: ✅ پایگاه فعال «<b>${escapeHtml(baseSt.ref.baseName)}</b>» در شهر <b>${escapeHtml(baseSt.ref.hostCityName)}</b>`;
          }
          if (baseSt.status === 'pending') {
            return `• <b>${escapeHtml(tc?.name ?? tid)}</b>: ⏳ درخواست پایگاه در انتظار تایید رهبر میزبان (${escapeHtml(baseSt.request.hostCityName)})`;
          }
          if (tc && tc.groupId !== null) {
            kb.push([{
              text: baseSt.status === 'rejected'
                ? `🔄 ارسال مجدد درخواست پایگاه در ${tc.name}`
                : `🏗 درخواست پایگاه نظامی در ${tc.name}`,
              callback_data: `grp:${from.id}:base_host:${tid}`,
            }]);
          }
          return baseSt.status === 'rejected'
            ? `• <b>${escapeHtml(tc?.name ?? tid)}</b>: ❌ درخواست پایگاه قبلی رد شد (نیازمند درخواست و تایید جدید)`
            : tc?.groupId === null
              ? `• <b>${escapeHtml(tc?.name ?? tid)}</b>: ⚠️ گروه تلگرام متصل نیست`
              : `• <b>${escapeHtml(tc?.name ?? tid)}</b>: 📩 نیازمند ارسال و تایید درخواست پایگاه نظامی`;
        });

        kb.push([{ text: '🔄 بررسی مجدد وضعیت پایگاه‌های مسیر', callback_data: `grp:${from.id}:war_tgt:${target.id}` }]);
        kb.push([{ text: '🔙 انتخاب کشور دیگر', callback_data: `grp:${from.id}:war_new` }]);

        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
        actions.push({
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `🏗 <b>نیازمند پایگاه نظامی تاییدشده در کشورهای سر راه</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `🏳️ <b>مبدا:</b> <b>${escapeHtml(country.name)}</b>`,
            `🎯 <b>مقصد:</b> <b>${escapeHtml(target.name)}</b>`,
            `🛣 <b>مسیر زمینی:</b> ${escapeHtml(routeNames)}`,
            '',
            '<b>وضعیت پایگاه نظامی شما در کشورهای مسیر:</b>',
            ...hopLines,
            '',
            '<blockquote>برای عبور از خاک هر کشور غیرهم‌مرز، باید از طریق سیستم «درخواست پایگاه نظامی» برای احداث پایگاه در آن کشور درخواست بدهید و تایید رهبر آن کشور را دریافت کنید.</blockquote>',
          ].join('\n'),
          replyMarkup: kb,
        });
        return actions;
      }

      const routeNotice =
        borderEval.mode === 'approved_transit'
          ? `\n🛣 <b>مسیر تاییدشده:</b> ${escapeHtml(borderEval.pathCountryIds.map((cid) => db.countries.find((c) => c.id === cid)?.name ?? cid).join(' ⬅️ '))}\n🏗 <b>پایگاه‌های مسیر:</b> ${borderEval.transitBaseRefs.map((b) => `${escapeHtml(b.baseName)} (${escapeHtml(b.hostCountryName)} / ${escapeHtml(b.hostCityName)})`).join('، ')}`
          : borderEval.stagingBaseRef
            ? `\n🏗 <b>پایگاه عملیاتی در مقصد:</b> ${escapeHtml(borderEval.stagingBaseRef.baseName)} (${escapeHtml(borderEval.stagingBaseRef.hostCityName)})`
            : '';

      const rows: InlineKeyboard = target.cities
        .map<InlineButton[] | null>((c, idx) =>
          isCityDestroyed(c)
            ? null
            : [{ text: `🏙 ${c.name} (جمعیت: ${formatNumber(c.population)})`, callback_data: `grp:${from.id}:war_city:${target.id}:${idx}` }],
        )
        .filter((r): r is InlineButton[] => r !== null);
      rows.push([{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:war_new` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🎯 <b>شهر هدف در کشور ${escapeHtml(target.name)} را انتخاب کنید:</b>${routeNotice}`,
        replyMarkup: rows,
      });
      return actions;
    }

    const buildUnitSelectionUi = (
      attackerCountry: Country,
      targetCountry: Country,
      cityIdx: number,
      selectedKeys: ConventionalMilitaryUnitKey[],
    ) => {
      const snap = snapshotCountryConventionalUnits(attackerCountry);
      const selectedSet = new Set<ConventionalMilitaryUnitKey>(selectedKeys);
      const availableSpecs = CONVENTIONAL_MILITARY_UNITS.filter((s) => snap[s.key] > 0);
      const validSelected = availableSpecs.filter((s) => selectedSet.has(s.key));
      const targetCity = targetCountry.cities[cityIdx]!;

      const listLines = availableSpecs.map((s) => {
        const mark = selectedSet.has(s.key) ? '✅' : '⬜';
        return `${mark} ${s.emoji} <b>${escapeHtml(s.label)}</b> — موجودی: <b>${formatNumber(snap[s.key])}</b>`;
      });

      const kb: InlineKeyboard = [];
      for (let i = 0; i < availableSpecs.length; i += 2) {
        const pair = [availableSpecs[i], availableSpecs[i + 1]].filter((x): x is (typeof availableSpecs)[number] => Boolean(x));
        kb.push(
          pair.map((s) => ({
            text: `${selectedSet.has(s.key) ? '✅' : '⬜'} ${s.emoji} ${s.label} (${formatNumber(snap[s.key])})`,
            callback_data: `grp:${from.id}:war_unit:${s.key}`,
          })),
        );
      }
      kb.push([
        { text: '☑️ انتخاب همه', callback_data: `grp:${from.id}:war_unit_all` },
        { text: '🧹 پاک کردن انتخاب', callback_data: `grp:${from.id}:war_unit_none` },
      ]);
      kb.push([
        {
          text:
            validSelected.length > 0
              ? `✅ تایید یگان‌ها (${validSelected.length} مورد) و ادامه ➡️`
              : '⚠️ ابتدا حداقل یک یگان انتخاب کنید',
          callback_data: `grp:${from.id}:war_units_next`,
        },
      ]);
      kb.push([{ text: '🔙 انتخاب شهر دیگر', callback_data: `grp:${from.id}:war_tgt:${targetCountry.id}` }]);

      const text = [
        `🛡 <b>انتخاب نیروهای نظامی اعزامی — ${escapeHtml(attackerCountry.name)}</b>`,
        '━━━━━━━━━━━━━━━━━━━━',
        `🎯 <b>هدف:</b> <b>${escapeHtml(formatCountryDisplayName(targetCountry))}</b> — شهر <b>${escapeHtml(targetCity.name)}</b>`,
        `📦 <b>تعداد دسته‌های انتخاب‌شده:</b> <b>${validSelected.length}</b> از <b>${availableSpecs.length}</b>`,
        '',
        '<i>لطفاً نیروها و تجهیزات متعارف شرکت‌کننده در عملیات را تیک بزنید (انواع موشک‌ها در نبرد زمینی شرکت ندارند):</i>',
        '',
        `<blockquote>${listLines.join('\n')}</blockquote>`,
      ].join('\n');

      return { text, kb, availableSpecs, validSelected, snap };
    };

    if (section === 'war_city') {
      const targetId = parts[3];
      const cityIdx = Number(parts[4]);
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      if (!target || !target.cities[cityIdx]) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ شهر هدف نامعتبر است.', showAlert: true }];
      }
      if (isCityDestroyed(target.cities[cityIdx])) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: `⛔ شهر ${target.cities[cityIdx].name} قبلاً نابود شده و غیرقابل لشکرکشی است!`, showAlert: true }];
      }
      const borderEval = evaluateExpeditionAccess(db, country.id, target.id);
      if (borderEval.mode !== 'direct_border' && borderEval.mode !== 'approved_transit') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text:
            borderEval.mode === 'no_land_route'
              ? `⛔ ${borderEval.reason}`
              : '🏗 مرز زمینی مستقیم ندارید! ابتدا باید در تمام کشورهای سر راه پایگاه نظامی تاییدشده داشته باشید.',
          showAlert: true,
        }];
      }
      const snap = snapshotCountryConventionalUnits(country);
      const hasAnyConventionalUnit = CONVENTIONAL_MILITARY_UNITS.some((s) => snap[s.key] > 0);
      if (!hasAnyConventionalUnit) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ کشور شما هیچ نیروی متعارف یا تجهیز نظامی فعالی (به جز موشک‌ها) برای لشکرکشی زمینی در اختیار ندارد!',
          showAlert: true,
        }];
      }

      db.sessions[`${chatId}:${from.id}`] = {
        action: 'selecting_expedition_units',
        countryId: country.id,
        targetCountryId: target.id,
        cityIndex: cityIdx,
        selectedCampaignUnits: [],
        expeditionDeclaration: undefined,
        confirmToken: undefined,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);

      const view = buildUnitSelectionUi(country, target, cityIdx, []);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: view.text,
        replyMarkup: view.kb,
      });
      return actions;
    }

    if (section === 'war_unit' || section === 'war_unit_all' || section === 'war_unit_none') {
      const sessKey = `${chatId}:${from.id}`;
      const sess = db.sessions[sessKey];
      if (
        !sess ||
        sess.action !== 'selecting_expedition_units' ||
        sess.countryId !== country.id ||
        !sess.targetCountryId ||
        sess.cityIndex === undefined
      ) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ نشست انتخاب نیرو منقضی شده است؛ لطفاً دوباره شهر هدف را انتخاب کنید.', showAlert: true }];
      }
      const target = db.countries.find((c) => c.id === sess.targetCountryId && c.id !== country.id);
      const targetCity = target?.cities[sess.cityIndex];
      if (!target || !targetCity || isCityDestroyed(targetCity)) {
        delete db.sessions[sessKey];
        saveDatabase(db);
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور یا شهر هدف دیگر در دسترس نیست.', showAlert: true }];
      }
      const borderEval = evaluateExpeditionAccess(db, country.id, target.id);
      if (borderEval.mode !== 'direct_border' && borderEval.mode !== 'approved_transit') {
        delete db.sessions[sessKey];
        saveDatabase(db);
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ مجوز پایگاه نظامی در مسیر عبور معتبر نیست یا لغو شده است.',
          showAlert: true,
        }];
      }

      const snap = snapshotCountryConventionalUnits(country);
      const eligibleKeySet = new Set<ConventionalMilitaryUnitKey>(
        CONVENTIONAL_MILITARY_UNITS.filter((s) => snap[s.key] > 0).map((s) => s.key),
      );
      let nextSelected = (sess.selectedCampaignUnits ?? []).filter((k) => eligibleKeySet.has(k));

      if (section === 'war_unit_all') {
        nextSelected = Array.from(eligibleKeySet);
      } else if (section === 'war_unit_none') {
        nextSelected = [];
      } else {
        const unitKey = (parts[3] ?? '') as ConventionalMilitaryUnitKey;
        if (!eligibleKeySet.has(unitKey)) {
          return [{
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: '⛔ این یگان واجد شرایط لشکرکشی نیست یا موجودی آن صفر است.',
            showAlert: true,
          }];
        }
        if (nextSelected.includes(unitKey)) {
          nextSelected = nextSelected.filter((k) => k !== unitKey);
        } else {
          nextSelected = [...nextSelected, unitKey];
        }
      }

      sess.selectedCampaignUnits = nextSelected;
      sess.updatedAt = new Date().toISOString();
      saveDatabase(db);

      const view = buildUnitSelectionUi(country, target, sess.cityIndex, nextSelected);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: view.text,
        replyMarkup: view.kb,
      });
      return actions;
    }

    if (section === 'war_units_next') {
      const sessKey = `${chatId}:${from.id}`;
      const sess = db.sessions[sessKey];
      if (
        !sess ||
        sess.action !== 'selecting_expedition_units' ||
        sess.countryId !== country.id ||
        !sess.targetCountryId ||
        sess.cityIndex === undefined
      ) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ نشست انتخاب نیرو منقضی شده است؛ لطفاً دوباره شهر هدف را انتخاب کنید.', showAlert: true }];
      }
      const target = db.countries.find((c) => c.id === sess.targetCountryId && c.id !== country.id);
      const targetCity = target?.cities[sess.cityIndex];
      if (!target || !targetCity || isCityDestroyed(targetCity)) {
        delete db.sessions[sessKey];
        saveDatabase(db);
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ شهر هدف نامعتبر یا نابود شده است.', showAlert: true }];
      }
      const borderEval = evaluateExpeditionAccess(db, country.id, target.id);
      if (borderEval.mode !== 'direct_border' && borderEval.mode !== 'approved_transit') {
        delete db.sessions[sessKey];
        saveDatabase(db);
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text:
            borderEval.mode === 'no_land_route'
              ? `⛔ ${borderEval.reason}`
              : '🏗 پایگاه‌های مسیر هنوز تکمیل نشده‌اند یا لغو شده‌اند.',
          showAlert: true,
        }];
      }

      const snap = snapshotCountryConventionalUnits(country);
      const validKeySet = new Set<ConventionalMilitaryUnitKey>(CONVENTIONAL_MILITARY_UNITS.map((s) => s.key));
      const validSelected = Array.from(new Set(sess.selectedCampaignUnits ?? [])).filter(
        (k) => validKeySet.has(k) && snap[k] > 0,
      );
      if (validSelected.length === 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ لطفاً حداقل یک یگان یا تجهیز نظامی دارای موجودی را تیک بزنید! بدون انتخاب نیرو امکان شروع لشکرکشی نیست.',
          showAlert: true,
        }];
      }

      sess.action = 'awaiting_expedition_declaration';
      sess.selectedCampaignUnits = validSelected;
      sess.expeditionDeclaration = undefined;
      sess.confirmToken = undefined;
      sess.updatedAt = new Date().toISOString();
      saveDatabase(db);

      const chosenLines = validSelected.map((key) => {
        const spec = CONVENTIONAL_MILITARY_UNITS.find((s) => s.key === key)!;
        return `• ${spec.emoji} ${spec.label}: <b>${formatNumber(snap[key])}</b>`;
      });

      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text: [
          `📜 <b>ارسال بیانیه لشکرکشی زمینی</b>`,
          '',
          `🎯 <b>هدف:</b> <b>${escapeHtml(formatCountryDisplayName(target))}</b> — شهر <b>${escapeHtml(targetCity.name)}</b>`,
          '',
          `🛡 <b>نیروهای انتخاب‌شده (${validSelected.length} دسته):</b>`,
          `<blockquote>${chosenLines.join('\n')}</blockquote>`,
          '',
          'لطفاً متن دقیق <b>بیانیه لشکرکشی زمینی</b> خود را در پاسخ همین پیام ارسال کنید:',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    if (section === 'war_go') {
      const sessKey = `${chatId}:${from.id}`;
      const sess = db.sessions[sessKey];
      if (sess?.action === 'awaiting_expedition_declaration') {
        const tokenPart = parts[3];
        if (
          !sess.targetCountryId ||
          sess.cityIndex === undefined ||
          !sess.expeditionDeclaration?.trim()
        ) {
          return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ اطلاعات لشکرکشی ناقص یا منقضی شده است.', showAlert: true }];
        }
        if (tokenPart && sess.confirmToken && tokenPart !== sess.confirmToken) {
          return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ این تاییدیه منقضی شده یا نامعتبر است.', showAlert: true }];
        }
        const target = db.countries.find((c) => c.id === sess.targetCountryId);
        const targetCity = target?.cities[sess.cityIndex];
        if (!target || !targetCity) {
          return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور یا شهر هدف یافت نشد.', showAlert: true }];
        }
        if (isCityDestroyed(targetCity)) {
          delete db.sessions[sessKey];
          saveDatabase(db);
          return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: `⛔ شهر ${targetCity.name} نابود شده است و لشکرکشی به آن ممکن نیست!`, showAlert: true }];
        }
        const finalBorderCheck = evaluateExpeditionAccess(db, country.id, target.id);
        if (finalBorderCheck.mode !== 'direct_border' && finalBorderCheck.mode !== 'approved_transit') {
          delete db.sessions[sessKey];
          saveDatabase(db);
          return [{
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text:
              finalBorderCheck.mode === 'no_land_route'
                ? `⛔ ${finalBorderCheck.reason}`
                : '🏗 پایگاه نظامی در کشورهای سر راه کامل نیست یا تخریب/لغو شده است.',
            showAlert: true,
          }];
        }
        const validKeySet = new Set<ConventionalMilitaryUnitKey>(CONVENTIONAL_MILITARY_UNITS.map((s) => s.key));
        const liveSnap = snapshotCountryConventionalUnits(country);
        const selectedAttackerUnits = Array.from(new Set(sess.selectedCampaignUnits ?? [])).filter(
          (k) => validKeySet.has(k) && liveSnap[k] > 0,
        );
        if (selectedAttackerUnits.length === 0) {
          delete db.sessions[sessKey];
          saveDatabase(db);
          return [{
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: '⛔ هیچ یگان نظامی معتبر و دارای موجودی برای شروع لشکرکشی انتخاب نشده است!',
            showAlert: true,
          }];
        }
        const expKey = sess.confirmToken || `exp:${chatId}:${from.id}:${target.id}:${sess.cityIndex}`;
        if (!db.processedExpeditions) db.processedExpeditions = {};
        if (db.processedExpeditions[expKey]) {
          delete db.sessions[sessKey];
          saveDatabase(db);
          return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ این لشکرکشی قبلاً ثبت و منتشر شده است.', showAlert: true }];
        }
        const channelId =
          db.settings.eventsChannelId?.trim() ||
          db.settings.statementChannelId?.trim() ||
          null;
        if (!channelId) {
          return [{
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: '⚠️ چنل نیوز هنوز متصل نشده است! ابتدا از پنل مالک چنل نیوز را متصل کنید.',
            showAlert: true,
          }];
        }

        const decl = sess.expeditionDeclaration.trim();
        // Dedicated Owner Panel Land Expedition image setting (never falls back to ordinary user statement images)
        const expPhotoId = db.settings.landExpeditionImageFileId?.trim() || null;
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();

        // Prevent duplicate simultaneous campaign targeting the same country/city by the same attacker
        const duplicateSim = (db.landExpeditions ?? []).find(
          (e) =>
            e.attackerCountryId === country.id &&
            e.targetCityId === targetCity.id &&
            e.status === 'simulating' &&
            !e.simulation?.finalizedAt,
        );
        if (duplicateSim) {
          delete db.sessions[sessKey];
          saveDatabase(db);
          return [{
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: `⚠️ یک لشکرکشی فعال به شهر ${targetCity.name} هم‌اکنون در حال شبیه‌سازی است! لطفاً تا پایان ۱۲۰ ثانیه صبر کنید.`,
            showAlert: true,
          }];
        }

        const transitCountryIds =
          finalBorderCheck.mode === 'approved_transit' ? finalBorderCheck.transitCountryIds : [];
        const transitRouteNames =
          finalBorderCheck.mode === 'approved_transit'
            ? finalBorderCheck.pathCountryIds.map((cid) => db.countries.find((c) => c.id === cid)?.name ?? cid)
            : [];
        const transitBaseRefs: CampaignTransitBaseRef[] =
          finalBorderCheck.mode === 'approved_transit'
            ? finalBorderCheck.transitBaseRefs
            : finalBorderCheck.mode === 'direct_border' && finalBorderCheck.stagingBaseRef
              ? [finalBorderCheck.stagingBaseRef]
              : [];

        db.processedExpeditions[expKey] = nowIso;
        delete db.sessions[sessKey];

        const expId = `lexp_${nowMs.toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;
        if (!Array.isArray(db.landExpeditions)) db.landExpeditions = [];
        const simulation = initializeCampaignSimulation({
          db,
          attacker: country,
          defender: target,
          selectedAttackerUnits,
          transitCount: transitCountryIds.length,
          nowMs,
        });
        const expRec: LandExpeditionRecord = {
          id: expId,
          attackerCountryId: country.id,
          attackerCountryName: country.name,
          targetCountryId: target.id,
          targetCountryName: target.name,
          targetCityId: targetCity.id,
          targetCityName: targetCity.name,
          transitCountryIds,
          transitRouteNames,
          transitBaseRefs,
          selectedAttackerUnits,
          declaration: decl,
          channelId,
          status: 'simulating',
          startedByUserId: from.id,
          decidedByUserId: null,
          decidedAt: null,
          createdAt: nowIso,
          expiresAt: new Date(nowMs + 7 * 24 * 60 * 60 * 1000).toISOString(),
          simulation,
        };
        db.landExpeditions.unshift(expRec);

        const leaderDisplayName = country.leaderName?.trim() || getFullName(from);
        const leaderIdForLink = country.leaderId ?? from.id;
        const clickableLeader = formatClickableUser(leaderIdForLink, leaderDisplayName, country.flag);
        const attackerDisplay = formatCountryDisplayName(country);
        const targetDisplay = formatCountryDisplayName(target);
        const routeAnnLine =
          transitRouteNames.length > 2
            ? `🛣 <b>مسیر عبور با پایگاه تاییدشده:</b> ${escapeHtml(transitRouteNames.join(' ⬅️ '))}\n`
            : '';
        const basesAnnLine =
          transitBaseRefs.length > 0
            ? `🏗 <b>پایگاه‌های عبوری:</b> ${transitBaseRefs.map((b) => `${escapeHtml(b.baseName)} (${escapeHtml(b.hostCountryName)} / ${escapeHtml(b.hostCityName)})`).join('، ')}\n`
            : '';
        const selectedAnnLine = `🛡 <b>یگان‌های اعزامی:</b> <b>${selectedAttackerUnits.length}</b> دسته نیروی انتخاب‌شده\n`;
        const announcementHtml = [
          `⚔️ <b>اعلان لشکرکشی زمینی به شهر ${escapeHtml(targetCity.name)} (${escapeHtml(targetDisplay)})</b>`,
          '',
          `👑 <b>رهبر کشور ${escapeHtml(country.name)}:</b> ${clickableLeader}`,
          ...(routeAnnLine ? [routeAnnLine.trim()] : []),
          ...(basesAnnLine ? [basesAnnLine.trim()] : []),
          selectedAnnLine.trim(),
          '',
          `<blockquote>${escapeHtml(decl)}</blockquote>`,
        ].join('\n');

        const liveTrackerHtml = buildCampaignInitialTrackerText(expRec, country, target, nowMs);

        const ann = registerChannelAnnouncement(db, {
          channelId,
          renderedHtml: announcementHtml,
          plainText: decl,
          photoFileId: expPhotoId,
          authorId: from.id,
          authorName: getFullName(from),
        });
        saveDatabase(db);

        return [
          { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚔️ لشکرکشی تایید و شبیه‌ساز نبرد ۱۲۰ ثانیه‌ای آغاز شد!', showAlert: true },
          expPhotoId
            ? {
                type: 'sendPhoto',
                chatId: channelId,
                photoFileId: expPhotoId,
                parseMode: 'HTML',
                text: announcementHtml,
                replyMarkup: ann.replyMarkup,
              }
            : {
                type: 'sendMessage',
                chatId: channelId,
                parseMode: 'HTML',
                text: announcementHtml,
                replyMarkup: ann.replyMarkup,
              },
          {
            type: 'sendMessage',
            chatId: channelId,
            parseMode: 'HTML',
            text: liveTrackerHtml,
            campaignTrackTarget: { expeditionId: expId, role: 'channel' },
          },
          {
            type: 'editMessageText',
            chatId,
            messageId,
            parseMode: 'HTML',
            text: [
              '✅ <b>بیانیه لشکرکشی منتشر شد و شبیه‌ساز نبرد خودکار (۱۲۰ ثانیه) آغاز گردید!</b>',
              '',
              `🏳️ <b>مهاجم:</b> <b>${escapeHtml(attackerDisplay)}</b>`,
              '',
              `🎯 <b>هدف:</b> <b>${escapeHtml(targetDisplay)}</b> — شهر <b>${escapeHtml(targetCity.name)}</b>`,
              '',
              `📢 <b>چنل انتشار:</b> ${formatReadableChannelLink(channelId)}`,
            ].join('\n'),
            replyMarkup: [[{ text: '🔙 بازگشت به ستاد لشکرکشی', callback_data: `grp:${from.id}:march` }]],
          },
          {
            type: 'sendMessage',
            chatId,
            parseMode: 'HTML',
            text: liveTrackerHtml,
            campaignTrackTarget: { expeditionId: expId, role: 'attacker' },
          },
          ...(target.groupId !== null && target.groupId !== chatId
            ? [
                {
                  type: 'sendMessage' as const,
                  chatId: target.groupId,
                  parseMode: 'HTML' as const,
                  text: announcementHtml,
                },
                {
                  type: 'sendMessage' as const,
                  chatId: target.groupId,
                  parseMode: 'HTML' as const,
                  text: liveTrackerHtml,
                  campaignTrackTarget: { expeditionId: expId, role: 'defender' as const },
                },
              ]
            : []),
        ];
      }

      if (
        !sess ||
        sess.action !== 'awaiting_ground_war_troops' ||
        !sess.targetCountryId ||
        sess.cityIndex === undefined ||
        !sess.troopAmount
      ) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ اطلاعات لشکرکشی ناقص یا منقضی شده است.', showAlert: true }];
      }
      const target = db.countries.find((c) => c.id === sess.targetCountryId);
      if (!target) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور هدف یافت نشد.', showAlert: true }];
      }
      delete db.sessions[sessKey];
      const started = startGroundWarAtomic(db, {
        attacker: country,
        defender: target,
        targetCityIndex: sess.cityIndex,
        troopCount: sess.troopAmount,
        startedByUserId: from.id,
      });
      saveDatabase(db);
      if (!started.ok) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: started.error, showAlert: true }];
      }
      const war = started.war;
      const attackerLeaderLink = formatClickableUser(
        country.leaderId ?? from.id,
        country.leaderName?.trim() || getFullName(from),
        country.flag,
      );
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚔️ لشکرکشی زمینی آغاز شد!', showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `⚔️ <b>جبهه جنگ زمینی فعال شد!</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `🏳️ <b>مهاجم:</b> <b>${escapeHtml(war.attackerCountryName)}</b> (نیروی خط مقدم: <b>${formatNumber(war.attackerTroopsRemaining)}</b>)`,
            `👑 <b>رهبر کشور ${escapeHtml(country.name)}:</b> ${attackerLeaderLink}`,
            `🛡 <b>مدافع:</b> <b>${escapeHtml(war.defenderCountryName)}</b> — شهر <b>${escapeHtml(war.targetCityName)}</b>`,
            `🆔 <b>کد جنگ:</b> <code>${escapeHtml(war.id)}</code>`,
          ].join('\n'),
          replyMarkup: [[{ text: '📜 مشاهده جنگ‌های فعال', callback_data: `grp:${from.id}:war_list` }]],
        },
        ...(target.groupId !== null && target.groupId !== chatId
          ? [{
              type: 'sendMessage' as const,
              chatId: target.groupId,
              parseMode: 'HTML' as const,
              text: [
                `🚨 <b>اعلان لشکرکشی زمینی!</b>`,
                `👑 <b>رهبر کشور ${escapeHtml(country.name)}:</b> ${attackerLeaderLink}`,
                `کشور <b>${escapeHtml(war.attackerCountryName)}</b> با <b>${formatNumber(war.attackerTroopsRemaining)}</b> نیرو به شهر <b>${escapeHtml(war.targetCityName)}</b> شما لشکرکشی کرده است!`,
                'می‌توانید از بخش «⚔️ لشکرکشی» از متحدان خود (از طریق پایگاه‌های خارجی مستقر در کشورتان) درخواست کمک کنید.',
              ].join('\n'),
            }]
          : []),
      ];
    }

    if (section === 'war_list') {
      const wars = getRelevantActiveGroundWarsForCountry(db, country.id);
      const lines =
        wars.length > 0
          ? wars.map(
              (w, idx) =>
                `${idx + 1}. <b>${escapeHtml(w.attackerCountryName)}</b> ⚔️ <b>${escapeHtml(w.defenderCountryName)}</b> (شهر ${escapeHtml(w.targetCityName)})\n   نیروی مهاجم: <b>${formatNumber(w.attackerTroopsRemaining)}</b> | نیروی کمکی/دفاعی ثبت‌شده: <b>${formatNumber(w.defenderTroopsCommitted)}</b>`,
            )
          : ['<i>هیچ جنگ زمینی فعالی برای کشور شما در جریان نیست.</i>'];
      const kb: InlineKeyboard = wars.map((w) => [
        { text: `🏁 پایان و تعیین تکلیف نبرد (${w.targetCityName})`, callback_data: `grp:${from.id}:war_res:${w.id}` },
      ]);
      kb.push([{ text: '🔙 بازگشت به لشکرکشی', callback_data: `grp:${from.id}:march` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [`📜 <b>جنگ‌های زمینی فعال ${escapeHtml(country.name)}</b>`, '━━━━━━━━━━━━━━━━━━━━', ...lines].join('\n\n'),
        replyMarkup: kb,
      });
      return actions;
    }

    if (section === 'war_res') {
      const warId = parts[3];
      const war = (db.groundWars ?? []).find((w) => w.id === warId);
      if (!war || (war.attackerCountryId !== country.id && war.defenderCountryId !== country.id)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ جنگ معتبر یافت نشد.', showAlert: true }];
      }
      const res = resolveGroundWarBattleAtomic(db, warId);
      if (!res.ok) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: res.error, showAlert: true }];
      }
      saveDatabase(db);
      const otherCountryId =
        res.war.attackerCountryId === country.id ? res.war.defenderCountryId : res.war.attackerCountryId;
      const otherCountry = db.countries.find((c) => c.id === otherCountryId);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: res.outcomeText, showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `🏁 <b>نتیجه نبرد زمینی:</b>\n\n${escapeHtml(res.outcomeText)}`,
          replyMarkup: [[{ text: '🔙 بازگشت به لشکرکشی', callback_data: `grp:${from.id}:march` }]],
        },
        ...(otherCountry && otherCountry.groupId !== null && otherCountry.groupId !== chatId
          ? [{
              type: 'sendMessage' as const,
              chatId: otherCountry.groupId,
              parseMode: 'HTML' as const,
              text: `🏁 <b>نتیجه نبرد زمینی:</b>\n${escapeHtml(res.outcomeText)}`,
            }]
          : []),
      ];
    }

    if (section === 'base_deploy') {
      const owned = getCountryOwnedForeignBases(db, country.id).filter((b) => b.status === 'active');
      if (owned.length === 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ شما هیچ پایگاه نظامی خارجی فعالی ندارید!',
          showAlert: true,
        }];
      }
      const kb: InlineKeyboard = owned.map((b) => [
        { text: `🏰 ${b.baseName} (${b.hostCountryName} - ${b.hostCityName})`, callback_data: `grp:${from.id}:bd_base:${b.id}` },
      ]);
      kb.push([{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:march` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🏗 <b>اعزام نیرو از طریق پایگاه خارجی</b>\n━━━━━━━━━━━━━━━━━━━━\n<b>ابتدا پایگاه نظامی خارجی مورد نظر را انتخاب کنید:</b>`,
        replyMarkup: kb,
      });
      return actions;
    }

    if (section === 'bd_base') {
      const baseId = parts[3];
      const base = (db.foreignMilitaryBases ?? []).find(
        (b) => b.id === baseId && b.ownerCountryId === country.id && b.status === 'active',
      );
      if (!base) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ پایگاه فعال یافت نشد.', showAlert: true }];
      }
      if (areCountriesInActiveConflict(db, country.id, base.hostCountryId)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ به دلیل درگیری نظامی فعال با ${base.hostCountryName}، اعزام نیرو از این پایگاه مسدود است!`,
          showAlert: true,
        }];
      }
      const hostWars = getRelevantActiveGroundWarsForCountry(db, base.hostCountryId);
      if (hostWars.length === 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `ℹ️ کشور میزبان (${base.hostCountryName}) در حال حاضر درگیر هیچ جنگ زمینی فعالی نیست.`,
          showAlert: true,
        }];
      }
      const kb: InlineKeyboard = hostWars.map((w) => [
        { text: `⚔️ ${w.attackerCountryName} ⚔️ ${w.defenderCountryName} (${w.targetCityName})`, callback_data: `grp:${from.id}:bd_war:${base.id}:${w.id}` },
      ]);
      kb.push([{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:base_deploy` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `🏗 <b>انتخاب جنگ زمینی درگیر کشور میزبان (${escapeHtml(base.hostCountryName)})</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🏰 <b>پایگاه:</b> <b>${escapeHtml(base.baseName)}</b> (${escapeHtml(base.hostCityName)})`,
          '<b>جنگ زمینی مرتبط را انتخاب کنید:</b>',
        ].join('\n'),
        replyMarkup: kb,
      });
      return actions;
    }

    if (section === 'bd_war') {
      const baseId = parts[3];
      const warId = parts[4];
      const requestedSource = parts[5] === 'base' ? 'base' : 'country';
      const base = (db.foreignMilitaryBases ?? []).find(
        (b) => b.id === baseId && b.ownerCountryId === country.id && b.status === 'active',
      );
      const war = (db.groundWars ?? []).find((w) => w.id === warId && w.status === 'active');
      if (!base || !war || (war.attackerCountryId !== base.hostCountryId && war.defenderCountryId !== base.hostCountryId)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ این جنگ به کشور میزبان پایگاه مرتبط نیست!', showAlert: true }];
      }
      if (areCountriesInActiveConflict(db, country.id, base.hostCountryId)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ به دلیل درگیری نظامی فعال با ${base.hostCountryName}، امکان اعزام نیرو وجود ندارد!`,
          showAlert: true,
        }];
      }
      const cls = getCountryPowerClassification(country);
      const stationedInfantry = Math.max(0, Math.floor(base.inventory?.infantry ?? 0));
      const poolStock = requestedSource === 'base' ? stationedInfantry : country.military.infantry;
      const maxAllowable = Math.min(cls.maxBaseDeployTroops, poolStock);
      if (maxAllowable <= 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: requestedSource === 'base' ? '⛔ موجودی پیاده‌نظام مستقر در این پایگاه صفر است!' : '⛔ موجودی پیاده‌نظام شما صفر است!',
          showAlert: true,
        }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_base_deploy_troops',
        countryId: country.id,
        baseId: base.id,
        warId: war.id,
        fieldPath: requestedSource,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text: [
          `🪖 <b>تعداد نیروی اعزامی از طریق پایگاه «${escapeHtml(base.baseName)}» را وارد کنید:</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `⚔️ <b>جنگ:</b> ${escapeHtml(war.attackerCountryName)} ⚔️ ${escapeHtml(war.defenderCountryName)} (شهر ${escapeHtml(war.targetCityName)})`,
          `⭐ <b>سقف مجاز طبقه‌بندی (${escapeHtml(cls.label)}):</b> <b>${formatNumber(cls.maxBaseDeployTroops)}</b> نیرو`,
          `📦 <b>موجودی پیاده‌نظام کشور:</b> <b>${formatNumber(country.military.infantry)}</b>  |  🏰 <b>موجودی پایگاه:</b> <b>${formatNumber(stationedInfantry)}</b>`,
          `✅ <b>منبع انتخابی:</b> ${requestedSource === 'base' ? 'موجودی پایگاه' : 'ذخیره کشور'} (حداکثر: <b>${formatNumber(maxAllowable)}</b> نیرو)`,
        ].join('\n'),
        replyMarkup: [
          ...(requestedSource === 'country' && stationedInfantry > 0
            ? [[{ text: `🏰 استفاده از موجودی پایگاه (${formatNumber(stationedInfantry)})`, callback_data: `grp:${from.id}:bd_war:${base.id}:${war.id}:base` }]]
            : []),
          [{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }],
        ],
      });
      return actions;
    }

    if (section === 'bd_exec') {
      const sessKey = `${chatId}:${from.id}`;
      const sess = db.sessions[sessKey];
      if (!sess || sess.action !== 'awaiting_base_deploy_troops' || !sess.baseId || !sess.warId || !sess.troopAmount) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ این درخواست قبلاً اجرا شده یا منقضی است.', showAlert: true }];
      }
      const deploySource = sess.fieldPath === 'base' ? 'base' : 'country';
      const deployIdempotency = `${query.id}:bd:${sess.baseId}:${sess.warId}`;
      // Consume session first to prevent double troop deduction
      delete db.sessions[sessKey];
      const deployed = deployTroopsThroughForeignBaseAtomic(db, {
        baseId: sess.baseId,
        warId: sess.warId,
        sendingCountry: country,
        troopCount: sess.troopAmount,
        deployedByUserId: from.id,
        deploymentType: 'reinforcement',
        deploymentSource: deploySource,
        idempotencyKey: deployIdempotency,
      });
      saveDatabase(db);
      if (!deployed.ok) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: deployed.error, showAlert: true }];
      }
      const { hostCountry, deployment, base } = deployed;
      const baseInfRemaining = Math.max(0, Math.floor(base.inventory?.infantry ?? 0));
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ تعداد ${formatNumber(deployment.troopCount)} نیرو با موفقیت از پایگاه ${base.baseName} اعزام شد!`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `✅ <b>اعزام نیرو از پایگاه خارجی انجام شد!</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `🏰 <b>پایگاه:</b> <b>${escapeHtml(base.baseName)}</b> (${escapeHtml(hostCountry.name)} - ${escapeHtml(base.hostCityName)})`,
            `🪖 <b>تعداد اعزامی:</b> <b>${formatNumber(deployment.troopCount)}</b> نفر (${deploySource === 'base' ? 'کسر از موجودی پایگاه' : 'کسر از ذخیره کشور'})`,
            `📦 <b>موجودی پایگاه باقی‌مانده:</b> <b>${formatNumber(baseInfRemaining)}</b>  |  <b>ذخیره کشور:</b> <b>${formatNumber(country.military.infantry)}</b>`,
          ].join('\n'),
          replyMarkup: [[{ text: '🔙 بازگشت به لشکرکشی', callback_data: `grp:${from.id}:march` }]],
        },
        ...(hostCountry.groupId !== null && hostCountry.groupId !== chatId
          ? [{
              type: 'sendMessage' as const,
              chatId: hostCountry.groupId,
              parseMode: 'HTML' as const,
              text: [
                '⚔️ <b>تقویت نظامی از پایگاه خارجی</b>',
                '━━━━━━━━━━━━━━━━━━━━',
                `کشور <b>${escapeHtml(country.name)}</b> تعداد <b>${formatNumber(deployment.troopCount)}</b> نیرو از طریق پایگاه نظامی خارجی خود (<b>${escapeHtml(base.baseName)}</b> در شهر <b>${escapeHtml(base.hostCityName)}</b>) به خاک شما اعزام کرد.`,
              ].join('\n'),
            }]
          : []),
      ];
    }

    if (section === 'base_assist') {
      const hostedBases = getForeignBasesHostedInCountry(db, country.id);
      if (hostedBases.length === 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: 'ℹ️ هیچ پایگاه نظامی خارجی فعالی در خاک کشور شما وجود ندارد.',
          showAlert: true,
        }];
      }
      const myWars = getRelevantActiveGroundWarsForCountry(db, country.id);
      if (myWars.length === 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: 'ℹ️ کشور شما در حال حاضر درگیر هیچ جنگ زمینی فعالی نیست.',
          showAlert: true,
        }];
      }
      const kb: InlineKeyboard = hostedBases.map((b) => [
        { text: `🏰 ${b.baseName} (مالک: ${b.ownerCountryName} - ${b.hostCityName})`, callback_data: `grp:${from.id}:ba_base:${b.id}` },
      ]);
      kb.push([{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:march` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🆘 <b>درخواست کمک نظامی از پایگاه خارجی</b>\n━━━━━━━━━━━━━━━━━━━━\n<b>پایگاه خارجی مستقر در خاک کشور خود را انتخاب کنید:</b>`,
        replyMarkup: kb,
      });
      return actions;
    }

    if (section === 'ba_base') {
      const baseId = parts[3];
      const base = (db.foreignMilitaryBases ?? []).find(
        (b) => b.id === baseId && b.hostCountryId === country.id && b.status === 'active',
      );
      if (!base) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ پایگاه خارجی یافت نشد.', showAlert: true }];
      }
      if (areCountriesInActiveConflict(db, country.id, base.ownerCountryId)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ به دلیل درگیری فعال با ${base.ownerCountryName} امکان درخواست کمک از این پایگاه وجود ندارد.`,
          showAlert: true,
        }];
      }
      const myWars = getRelevantActiveGroundWarsForCountry(db, country.id).filter(
        (w) => w.attackerCountryId !== base.ownerCountryId && w.defenderCountryId !== base.ownerCountryId,
      );
      if (myWars.length === 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ جنگ زمینی فعالی که کشور مالک پایگاه بتواند به آن کمک کند یافت نشد.',
          showAlert: true,
        }];
      }
      const kb: InlineKeyboard = myWars.map((w) => [
        { text: `⚔️ ${w.attackerCountryName} ⚔️ ${w.defenderCountryName} (${w.targetCityName})`, callback_data: `grp:${from.id}:ba_war:${base.id}:${w.id}` },
      ]);
      kb.push([{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:base_assist` }]);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🆘 <b>انتخاب جنگ زمینی برای دریافت کمک از ${escapeHtml(base.ownerCountryName)}</b>\n🏰 پایگاه: <b>${escapeHtml(base.baseName)}</b> (${escapeHtml(base.hostCityName)})`,
        replyMarkup: kb,
      });
      return actions;
    }

    if (section === 'ba_war') {
      const baseId = parts[3];
      const warId = parts[4];
      const base = (db.foreignMilitaryBases ?? []).find(
        (b) => b.id === baseId && b.hostCountryId === country.id && b.status === 'active',
      );
      const ownerCountry = base ? db.countries.find((c) => c.id === base.ownerCountryId) : undefined;
      const war = (db.groundWars ?? []).find((w) => w.id === warId && w.status === 'active');
      if (!base || !ownerCountry || !war) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ پایگاه یا جنگ معتبر یافت نشد.', showAlert: true }];
      }
      if (ownerCountry.groupId === null) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: `⛔ گروه کشور ${ownerCountry.name} به ربات متصل نیست.`, showAlert: true }];
      }
      const ownerCap = getCountryPowerClassification(ownerCountry);
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_base_assist_troops',
        countryId: country.id,
        baseId: base.id,
        warId: war.id,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text: [
          `🆘 <b>تعداد نیروی درخواستی از ${escapeHtml(ownerCountry.name)} را وارد کنید:</b>`,
          `🏰 پایگاه: <b>${escapeHtml(base.baseName)}</b> (شهر ${escapeHtml(base.hostCityName)})`,
          `⭐ حداکثر ظرفیت اعزام ${escapeHtml(ownerCap.label)}: <b>${formatNumber(ownerCap.maxBaseDeployTroops)}</b> نیرو`,
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    if (section === 'ba_send') {
      const sessKey = `${chatId}:${from.id}`;
      const sess = db.sessions[sessKey];
      if (!sess || sess.action !== 'awaiting_base_assist_troops' || !sess.baseId || !sess.warId || !sess.troopAmount) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ درخواست منقضی یا ناقص است.', showAlert: true }];
      }
      delete db.sessions[sessKey];
      const created = createBaseAssistanceRequestAtomic(db, {
        baseId: sess.baseId,
        warId: sess.warId,
        hostCountry: country,
        requestedTroops: sess.troopAmount,
        requestedByUserId: from.id,
      });
      saveDatabase(db);
      if (!created.ok) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: created.error, showAlert: true }];
      }
      const { request: req, ownerCountry, war } = created;
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '✅ درخواست کمک نظامی خصوصی ارسال شد!', showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `✅ <b>درخواست کمک نظامی به ${escapeHtml(ownerCountry.name)} ارسال شد!</b>`,
            `🏰 پایگاه: <b>${escapeHtml(req.baseName)}</b> (${escapeHtml(req.hostCityName)})`,
            `🪖 نیروی درخواستی: <b>${formatNumber(req.requestedTroops)}</b> نفر`,
            '⏳ <i>در انتظار تایید رهبر کشور مالک پایگاه...</i>',
          ].join('\n'),
          replyMarkup: [[{ text: '🔙 بازگشت به لشکرکشی', callback_data: `grp:${from.id}:march` }]],
        },
        ...(ownerCountry.groupId !== null
          ? [{
              type: 'sendMessage' as const,
              chatId: ownerCountry.groupId,
              parseMode: 'HTML' as const,
              text: [
                '🆘 <b>درخواست کمک نظامی از طریق پایگاه خارجی</b>',
                '━━━━━━━━━━━━━━━━━━━━',
                `🏳️ <b>کشور متقاضی (میزبان):</b> <b>${escapeHtml(req.requestingHostCountryName)}</b>`,
                `🏙 <b>شهر میزبان:</b> <b>${escapeHtml(req.hostCityName)}</b>`,
                `🏰 <b>نام پایگاه:</b> <b>${escapeHtml(req.baseName)}</b>`,
                `⚔️ <b>جنگ زمینی مرتبط:</b> ${escapeHtml(war.attackerCountryName)} ⚔️ ${escapeHtml(war.defenderCountryName)}`,
                `🪖 <b>نیروی درخواستی:</b> <b>${formatNumber(req.requestedTroops)}</b> نفر`,
              ].join('\n'),
              replyMarkup: [
                [
                  { text: '✅ تایید و اعزام کمک', callback_data: `fbassist:yes:${req.id}` },
                  { text: '❌ رد درخواست', callback_data: `fbassist:no:${req.id}` },
                ],
              ],
            }]
          : []),
      ];
    }

    // =========================================================================
    // Leader Requests Management (📨 درخواست‌ها): requests, req_v, req_act
    // =========================================================================
    if (section === 'requests') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildLeaderRequestsText(db, country),
        replyMarkup: buildLeaderRequestsKeyboard(db, country, from.id),
      });
      return actions;
    }

    if (section === 'req_v') {
      const kind = parts[3] as 'fbase' | 'fbassist' | 'trade' | 'colony';
      const reqId = parts[4];
      const item = getPendingRequestsForCountry(db, country.id).find(
        (x) => x.kind === kind && x.id === reqId,
      );
      if (!item) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ این درخواست دیگر در لیست انتظار نیست (قبلاً پاسخ داده شده یا منقضی شده است).',
          showAlert: true,
        }];
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildLeaderRequestDetailText(item, country),
        replyMarkup: buildLeaderRequestDetailKeyboard(item, from.id),
      });
      return actions;
    }

    if (section === 'req_act') {
      const kind = parts[3] as 'fbase' | 'fbassist' | 'trade' | 'colony';
      const decision = parts[4] === 'yes' ? 'yes' : 'no';
      const reqId = parts[5];
      const delegateData =
        kind === 'fbase'
          ? `fbase_resp:${decision}:${reqId}`
          : kind === 'fbassist'
            ? `fbassist:${decision}:${reqId}`
            : kind === 'colony'
              ? `col_resp:${decision}:${reqId}`
              : `trd_resp:${decision}:${reqId}`;
      const subActions = processCallbackQueryInner(db, {
        ...query,
        data: delegateData,
      });
      // Replace edited message content cleanly with updated pending requests list while forwarding answerCallbackQuery & partner notifications
      const remapped = subActions.map((act) => {
        if (act.type === 'editMessageText' && act.chatId === chatId && act.messageId === messageId) {
          return {
            ...act,
            text: buildLeaderRequestsText(db, country),
            replyMarkup: buildLeaderRequestsKeyboard(db, country, from.id),
          };
        }
        return act;
      });
      return remapped;
    }

    // City reconstruction permanently removed in Update 8
    if (section === 'rebuild' || section === 'rb_city' || section === 'rb_exec') {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ سیستم بازسازی شهر حذف شده است؛ شهرهای نابودشده دائماً غیرفعال می‌مانند.',
        showAlert: true,
      }];
    }

    // =========================================================================
    // Group Asset Settings Panel (⚙️ تنظیم دارایی) — Admin & Owner scoped to this group
    // =========================================================================
    if (section === 'adjust') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `⚙️ <b>تنظیم دارایی کشور در گروه — ${escapeHtml(country.name)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `💰 <b>خزانه:</b> <code>${formatNumber(country.economy.treasury)}</code>  |  💎 <b>الماس:</b> <code>${formatNumber(country.economy.diamonds)}</code>`,
          `👷 <b>نیروی کار:</b> <code>${formatNumber(country.economy.workforce)}</code>  |  📊 <b>تکنولوژی:</b> <code>${country.stats.technology}/100</code>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<i>بخش مورد نظر را برای ویرایش دارایی‌های همین کشور انتخاب کنید:</i>',
        ].join('\n'),
        replyMarkup: buildGroupAdjustHomeKeyboard(from.id),
      });
      return actions;
    }

    if (section === 'adj_sub') {
      const sub = parts[3] || 'econ';
      const titleMap: Record<string, string> = {
        econ: `💰 <b>ویرایش بودجه و اقتصاد — ${escapeHtml(country.name)}</b>`,
        res: `⛽️ <b>ویرایش منابع استراتژیک — ${escapeHtml(country.name)}</b>`,
        mil: `🚀 <b>ویرایش موشک‌ها و ارتش — ${escapeHtml(country.name)}</b>`,
        stats: `📊 <b>ویرایش شاخص‌های رول — ${escapeHtml(country.name)} (۰ تا ۱۰۰)</b>`,
        cities: `🏙 <b>ویرایش ۳ شهر و جمعیت — ${escapeHtml(country.name)}</b>`,
        bldg: `🏗 <b>ویرایش سطح ساختمان‌ها — ${escapeHtml(country.name)}</b>`,
      };
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: titleMap[sub] || `⚙️ <b>تنظیم دارایی — ${escapeHtml(country.name)}</b>`,
        replyMarkup: buildGroupAdjustSubKeyboard(country, from.id, sub),
      });
      return actions;
    }

    if (section === 'adj_cedit') {
      const fieldPath = parts[3];
      if (!fieldPath || ((fieldPath === 'groupId' || fieldPath === 'leaderId') && !isOwner(from.id))) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ تغییر این فیلد در پنل گروه مجاز نیست.',
          showAlert: true,
        }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_country_field',
        countryId: country.id,
        fieldPath,
        returnContext: 'grp_adj',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text: `✏️ مقدار عددی جدید برای «<code>${escapeHtml(fieldPath)}</code>» در کشور <b>${escapeHtml(country.name)}</b> را ارسال کنید:`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    if (section === 'adj_city') {
      const idx = Number(parts[3]);
      const field = parts[4] === 'name' ? 'name' : 'pop';
      const city = country.cities[idx];
      if (!city) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ شهر یافت نشد.', showAlert: true }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_city_field',
        countryId: country.id,
        cityIndex: idx,
        fieldPath: field,
        returnContext: 'grp_adj',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: messageId,
        parseMode: 'HTML',
        text:
          field === 'name'
            ? `✏️ نام جدید برای شهر «<b>${escapeHtml(city.name)}</b>» را ارسال کنید:`
            : `👥 جمعیت جدید شهر «<b>${escapeHtml(city.name)}</b>» را به صورت عدد وارد کنید (فعلی: <code>${formatNumber(city.population)}</code>):`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: `grp:${from.id}:cancel_step` }]],
      });
      return actions;
    }

    // =========================================================================
    // Weekly Upgrade – Building Production System (📅 آپ هفتگی: weekly, weekly_exec)
    // =========================================================================
    if (section === 'weekly') {
      const weekLabel = getWeeklyCycleKey();
      const remCooldownMs = getGlobalUpgradeCooldownRemainingMs(db);
      const onCooldown = remCooldownMs > 0;
      const registeredCountries = db.countries.filter((c) => isCountryEligibleForWeeklyUpgrade(c).ok);
      const { totals } = calculateGroupWeeklyProduction(registeredCountries);

      const previewLines: string[] = [];
      for (const spec of BUILDING_PRODUCTION_TABLE) {
        const entry = country.buildings[spec.buildingKey];
        const lvl = Math.max(0, Math.floor(entry?.level ?? 0));
        const qty = entry?.count !== undefined ? Math.max(0, Math.floor(entry.count)) : 1;
        const amt = lvl > 0 && qty > 0 ? qty * lvl * spec.ratePerLevel : 0;
        if (amt > 0) {
          previewLines.push(
            `${spec.resourceEmoji} <b>${escapeHtml(spec.buildingLabel)}</b> (تعداد: <b>${qty}</b> | لول: <b>${lvl}</b>) ⬅️ <code>+${formatNumber(amt)}</code> ${escapeHtml(spec.resourceLabel)}`,
          );
        }
      }

      const globalPreviewLines: string[] = [];
      for (const spec of BUILDING_PRODUCTION_TABLE) {
        const globalAmt = Math.floor(totals[spec.resourceKey] ?? 0);
        if (globalAmt > 0) {
          globalPreviewLines.push(
            `${spec.resourceEmoji} <b>مجموع سراسری ${escapeHtml(spec.resourceLabel)}:</b> <code>+${formatNumber(globalAmt)}</code>`,
          );
        }
      }

      const totalCount = Object.values(totals).reduce((acc, v) => acc + (v ?? 0), 0);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `📅 <b>آپ هفتگی سراسری (تمامی کشورها) — پنل ${escapeHtml(country.name)}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🌍 <b>کشورهای ثبت‌شده مشمول:</b> <b>${registeredCountries.length}</b> کشور`,
          `📌 <b>وضعیت کول‌داون ۷۲ ساعته:</b> ${onCooldown ? `⏳ <b>فعال (باقی‌مانده: ${escapeHtml(formatGlobalCooldownDuration(remCooldownMs))})</b>` : '🟢 <b>آزاد و آماده اجرا برای تمام کشورها</b>'}`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🏭 <b>تولید این کشور (${escapeHtml(country.name)}):</b>`,
          ...(previewLines.length > 0 ? previewLines : ['<i>هیچ ساختمانی با سطح فعال وجود ندارد.</i>']),
          ...(globalPreviewLines.length > 0
            ? ['━━━━━━━━━━━━━━━━━━━━', '📦 <b>برآورد کل سراسری:</b>', ...globalPreviewLines]
            : []),
        ].join('\n'),
        replyMarkup: [
          ...(!onCooldown && totalCount > 0
            ? [[{ text: '✅ اجرای آپ هفتگی سراسری برای تمام کشورها', callback_data: `grp:${from.id}:weekly_exec:${weekLabel}` }]]
            : []),
          [{ text: '🔙 بازگشت به پنل گروه', callback_data: `grp:${from.id}:home` }],
        ],
      });
      return actions;
    }

    if (section === 'weekly_exec') {
      const requestedWeek = parts[3] || getWeeklyCycleKey();
      const result = executeWeeklyProductionAtomic(db, {
        chatId,
        actorUserId: from.id,
        weekKey: requestedWeek,
      });
      if (!result.ok) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: result.error,
          showAlert: true,
        }];
      }
      const perGroupDeliveryActions = buildWeeklyNotificationDeliveryActions(
        result.record,
        chatId,
        from.id,
      );
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '✅ آپ هفتگی سراسری در دیتابیس ثبت شد و ارسال گزارش به تمام گروه‌های متصل آغاز گردید!',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `✅ <b>آپ هفتگی سراسری با موفقیت در دیتابیس اعمال شد!</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `🗓 <b>چرخه هفته:</b> <code>${escapeHtml(result.record.weekLabel)}</code>`,
            `🌍 <b>تعداد کشورهای ارتقایافته:</b> <b>${formatNumber(result.record.upgradedCountriesCount ?? result.record.countryIds.length)}</b> کشور`,
            `🔧 <b>کل ارتقاهای اعمال‌شده:</b> <b>${formatNumber(result.record.totalUpgradesApplied ?? 0)}</b> مورد`,
            `⬆️ <b>مجموع سطوح پردازش‌شده:</b> <b>${formatNumber(result.record.totalLevelsProcessed ?? 0)}</b> سطح`,
            `📨 <b>ارسال اعلان اختصاصی به گروه‌های متصل:</b> <b>${formatNumber(result.notificationDeliveries.length)}</b> گروه در صف ارسال`,
          ].join('\n'),
          replyMarkup: [[{ text: '🔙 بازگشت به پنل گروه', callback_data: `grp:${from.id}:home` }]],
        },
        ...result.reportMessages.map((msgHtml) => ({
          type: 'sendMessage' as const,
          chatId,
          parseMode: 'HTML' as const,
          text: msgHtml,
        })),
        ...perGroupDeliveryActions,
      ];
    }

    if (section === 'weekly_retry') {
      const recordId = parts[3] || '';
      const record = (db.weeklyProductionLogs ?? []).find((r) => r.id === recordId);
      if (!record) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '❌ رکورد آپ هفتگی مورد نظر یافت نشد.',
          showAlert: true,
        }];
      }
      const retryActions = buildWeeklyNotificationDeliveryActions(record, chatId, from.id);
      if (retryActions.length === 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '✅ تمام اعلان‌های این چرخه قبلاً با موفقیت تحویل داده شده‌اند.',
          showAlert: true,
        }];
      }
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `🔄 تلاش مجدد برای ارسال ${retryActions.length} اعلان ناموفق (بدون تکرار آپدیت دیتابیس)...`,
          showAlert: false,
        },
        ...retryActions,
      ];
    }

    // =========================================================================
    // Superpower Colonization System (🌍 استعمار) & Colonized Country View
    // =========================================================================
    if (section === 'col_view') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildColonizationHubText(db, country),
        replyMarkup: [[{ text: '🔙 بازگشت به پنل کشور', callback_data: `grp:${from.id}:home` }]],
      });
      return actions;
    }

    if (section === 'colony') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildColonizationHubText(db, country),
        replyMarkup: buildColonizationHubKeyboard(country, from.id),
      });
      return actions;
    }

    if (section === 'col_new') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: '🌍 <b>درخواست استعمار جدید — گام ۱ از ۳</b>\n━━━━━━━━━━━━━━━━━━━━\nکشور هدف مورد نظر خود را انتخاب کنید:',
        replyMarkup: buildColonizationTargetListKeyboard(db, country, from.id),
      });
      return actions;
    }

    if (section === 'col_tgt') {
      const targetId = parts[3];
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      if (!target || target.groupId === null || isCountryDestroyed(target)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور هدف واجد شرایط نیست یا غیرفعال است.', showAlert: true }];
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🌍 <b>درخواست استعمار از ${escapeHtml(target.flag)} ${escapeHtml(target.name)} — گام ۲ از ۳</b>\n━━━━━━━━━━━━━━━━━━━━\nکدام بخش/منبع را می‌خواهید به استعمار بگیرید؟ (سهم ۴۰٪ ابرقدرت / ۶۰٪ کشور مستعمره)`,
        replyMarkup: buildColonizationCategoryKeyboard(db, target, from.id),
      });
      return actions;
    }

    if (section === 'col_res') {
      const targetId = parts[3];
      const catKey = parts[4];
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      const catMeta = getColonizationCategoryMeta(catKey);
      if (!target || target.groupId === null || isCountryDestroyed(target) || !catMeta) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ اطلاعات کشور یا دسته منبع نامعتبر است.', showAlert: true }];
      }
      expireStaleColonizationRequests(db);
      const existing = (db.colonizations ?? []).find(
        (ag) =>
          ag.targetCountryId === target.id &&
          ag.categoryKey === catMeta.key &&
          (ag.status === 'active' || ag.status === 'pending'),
      );
      if (existing) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text:
            existing.status === 'active'
              ? `⛔ ${catMeta.label} کشور ${target.name} هم‌اکنون تحت استعمار فعال قرار دارد!`
              : `⚠️ هم‌اکنون یک درخواست معلق استعمار برای ${catMeta.label} کشور ${target.name} وجود دارد!`,
          showAlert: true,
        }];
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          '🌍 <b>بازبینی و تایید ارسال درخواست استعمار — گام ۳ از ۳</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `🏴 <b>کشور ابرقدرت:</b> ${escapeHtml(country.flag)} <b>${escapeHtml(country.name)}</b>`,
          `🎯 <b>کشور هدف:</b> ${escapeHtml(target.flag)} <b>${escapeHtml(target.name)}</b>`,
          `📦 <b>دسته/منبع انتخابی:</b> ${catMeta.emoji} <b>${escapeHtml(catMeta.label)}</b>`,
          `📊 <b>تقسیم تولید هفتگی:</b> <b>۴۰٪ ابرقدرت</b> | <b>۶۰٪ کشور هدف</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          '<b>آیا ارسال این درخواست به گروه کشور هدف را تایید می‌کنید؟</b>',
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید و ارسال درخواست استعمار', callback_data: `grp:${from.id}:col_go:${target.id}:${catMeta.key}` }],
          [{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:col_tgt:${target.id}` }],
        ],
      });
      return actions;
    }

    if (section === 'col_go') {
      const targetId = parts[3];
      const catKey = parts[4];
      const target = db.countries.find((c) => c.id === targetId && c.id !== country.id);
      const catMeta = getColonizationCategoryMeta(catKey);
      if (!country.isSuperpower || isCountryDestroyed(country)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ فقط کشورهای ابرقدرت فعال مجاز به ثبت درخواست استعمار هستند.', showAlert: true }];
      }
      if (!target || target.groupId === null || isCountryDestroyed(target) || !catMeta) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور هدف نامعتبر یا غیرفعال است.', showAlert: true }];
      }
      expireStaleColonizationRequests(db);
      const dup = (db.colonizations ?? []).some(
        (ag) =>
          ag.targetCountryId === target.id &&
          ag.categoryKey === catMeta.key &&
          (ag.status === 'active' || ag.status === 'pending'),
      );
      if (dup) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ درخواست یا توافق فعال تکراری برای این کشور و منبع وجود دارد.', showAlert: true }];
      }

      const nowMs = Date.now();
      const expirySec = Math.max(60, db.settings.colonizationRequestExpirySeconds ?? 86400);
      const ag: ColonizationAgreement = {
        id: `col_${nowMs.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
        superpowerCountryId: country.id,
        superpowerCountryName: country.name,
        targetCountryId: target.id,
        targetCountryName: target.name,
        categoryKey: catMeta.key,
        superpowerSharePercent: 40,
        targetSharePercent: 60,
        status: 'pending',
        requestedByUserId: from.id,
        respondedByUserId: null,
        cancelledByUserId: null,
        createdAt: new Date(nowMs).toISOString(),
        expiresAt: new Date(nowMs + expirySec * 1000).toISOString(),
        acceptedAt: null,
        rejectedAt: null,
        cancelledAt: null,
        lastProcessedCycleKey: null,
      };
      if (!Array.isArray(db.colonizations)) db.colonizations = [];
      db.colonizations.unshift(ag);
      saveDatabase(db);

      const reqMsgHtml = [
        `🌍 <b>درخواست رسمی استعمار</b>`,
        '━━━━━━━━━━━━━━━━━━━━',
        `کشور ابرقدرت <b>${escapeHtml(country.name)}</b> درخواست استعمار <b>${catMeta.emoji} ${escapeHtml(catMeta.label)}</b> کشور <b>${escapeHtml(target.name)}</b> را دارد.`,
        '',
        `📊 <b>تقسیم تولید هفتگی در صورت موافقت:</b> <b>۴۰٪</b> ابرقدرت | <b>۶۰٪</b> ${escapeHtml(target.name)}`,
        '📌 <i>فقط نمایندگان مجاز کشور هدف می‌توانند این درخواست را تایید یا رد کنند.</i>',
      ].join('\n');

      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: `✅ درخواست استعمار به گروه ${target.name} ارسال شد!`, showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `✅ <b>درخواست استعمار ${catMeta.emoji} ${escapeHtml(catMeta.label)} به گروه کشور ${escapeHtml(target.name)} ارسال شد!</b>\n⏳ <i>در انتظار تایید یا رد از سوی کشور هدف...</i>`,
          replyMarkup: [[{ text: '🔙 بازگشت به پنل استعمار', callback_data: `grp:${from.id}:colony` }]],
        },
        {
          type: 'sendMessage',
          chatId: target.groupId,
          parseMode: 'HTML',
          text: reqMsgHtml,
          replyMarkup: [
            [
              { text: '✅ قبول درخواست استعمار', callback_data: `col_resp:yes:${ag.id}` },
              { text: '❌ رد درخواست استعمار', callback_data: `col_resp:no:${ag.id}` },
            ],
          ],
        },
      ];
    }

    if (section === 'col_mgr') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildColonizationManagerText(db, country),
        replyMarkup: buildColonizationManagerKeyboard(db, country, from.id),
      });
      return actions;
    }

    if (section === 'col_cancel') {
      const agId = parts[3];
      const ag = (db.colonizations ?? []).find((a) => a.id === agId && a.superpowerCountryId === country.id);
      if (!ag) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ توافق‌نامه استعمار یافت نشد.', showAlert: true }];
      }
      if (ag.status !== 'active') {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ این توافق‌نامه در حال حاضر فعال نیست.', showAlert: true }];
      }
      ag.status = 'cancelled';
      ag.cancelledAt = new Date().toISOString();
      ag.cancelledByUserId = from.id;
      saveDatabase(db);
      const target = db.countries.find((c) => c.id === ag.targetCountryId);
      const catMeta = getColonizationCategoryMeta(ag.categoryKey);
      const cancelMsg = `🚫 <b>لغو استعمار:</b> کشور ابرقدرت <b>${escapeHtml(country.name)}</b> توافق استعمار <b>${catMeta?.emoji ?? '📦'} ${escapeHtml(catMeta?.label ?? ag.categoryKey)}</b> کشور <b>${escapeHtml(ag.targetCountryName)}</b> را لغو کرد (توزیع‌های قبلی محفوظ می‌مانند و از این پس تقسیمی انجام نمی‌شود).`;
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '🚫 توافق استعمار لغو شد.', showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `${cancelMsg}\n\n${buildColonizationManagerText(db, country)}`,
          replyMarkup: buildColonizationManagerKeyboard(db, country, from.id),
        },
        ...(target && target.groupId !== null && target.groupId !== chatId
          ? [{
              type: 'sendMessage' as const,
              chatId: target.groupId,
              parseMode: 'HTML' as const,
              text: cancelMsg,
            }]
          : []),
      ];
    }

    if (section === 'invest') {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ بخش سرمایه‌گذاری موقتاً غیرفعال شده است.',
        showAlert: true,
      }];
    }

    actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });

    const sectionNames: Record<string, string> = {
      upgrade: '📈 ارتقا | توسعه',
    };

    const label = sectionNames[section] || section;
    actions.push({
      type: 'editMessageText',
      chatId,
      messageId,
      parseMode: 'HTML',
      text: [
        `<b>${label}</b>`,
        `🌍 <b>کشور:</b> <b>${escapeHtml(country.name)}</b>  |  🎖 <b>مقام:</b> <b>${rank}</b>`,
        '━━━━━━━━━━━━━━━━━━━━',
        '🚧 <b>این ماژول در مرحله بعدی توسعه فعال خواهد شد.</b>',
        'در حال حاضر بخش‌های «💰 دارایی»، «📈 ارتقا | توسعه»، «🏛 بازار آزاد»، «📊 نرخ منابع»، «������ تجارت»، «🚀 حمله موشکی»، «💎 شاپ»، «📰 بیانیه» و «⭐ ابرقدرت/استعمار» کامل و آماده هستند.',
      ].join('\n'),
      replyMarkup: [[{ text: '🔙 بازگشت', callback_data: `grp:${from.id}:home` }]],
    });
    return actions;
  }

  // Target Country Colonization Request Approval/Rejection: col_resp:<yes|no>:<agId>
  if (data.startsWith('col_resp:')) {
    const parts = data.split(':');
    const decision = parts[1] === 'yes' ? 'yes' : 'no';
    const agId = parts[2];
    expireStaleColonizationRequests(db);
    const ag = (db.colonizations ?? []).find((a) => a.id === agId);
    if (!ag) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ درخواست استعمار یافت نشد.', showAlert: true }];
    }
    const targetCountry = db.countries.find((c) => c.id === ag.targetCountryId);
    const spCountry = db.countries.find((c) => c.id === ag.superpowerCountryId);
    if (!targetCountry || !spCountry) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ اطلاعات کشورهای توافق یافت نشد.', showAlert: true }];
    }

    // Backend authorization: requesting country/user CANNOT self-approve; only authorized target country reps (leader/admin/owner)
    const isTargetRep =
      targetCountry.leaderId === from.id ||
      isAdmin(db, from.id) ||
      isOwner(from.id);
    const isSelfRequestingLeader =
      spCountry.leaderId === from.id && targetCountry.leaderId !== from.id;
    if (!isTargetRep || isSelfRequestingLeader) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⛔ فقط نمایندگان مجاز کشور ${targetCountry.name} مجاز به تایید یا رد این درخواست هستند!`,
        showAlert: true,
      }];
    }

    if (ag.status !== 'pending') {
      saveDatabase(db);
      const statusTxt =
        ag.status === 'expired'
          ? '⌛️ این درخواست استعمار منقضی شده و دیگر قابل تایید نیست.'
          : '⚠️ این درخواست قبلاً بررسی و تعیین تکلیف شده است.';
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: statusTxt, showAlert: true }];
    }

    const nowIso = new Date().toISOString();
    const catMeta = getColonizationCategoryMeta(ag.categoryKey);
    const catLabel = `${catMeta?.emoji ?? '📦'} ${catMeta?.label ?? ag.categoryKey}`;

    if (decision === 'no') {
      ag.status = 'rejected';
      ag.rejectedAt = nowIso;
      ag.respondedByUserId = from.id;
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '❌ درخواست استعمار رد شد.', showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `❌ <b>درخواست استعمار ${escapeHtml(catLabel)} از سوی ${escapeHtml(spCountry.name)} رد شد.</b>`,
        },
        ...(spCountry.groupId !== null && spCountry.groupId !== chatId
          ? [{
              type: 'sendMessage' as const,
              chatId: spCountry.groupId,
              parseMode: 'HTML' as const,
              text: `❌ کشور <b>${escapeHtml(targetCountry.name)}</b> درخواست استعمار <b>${escapeHtml(catLabel)}</b> شما را رد کرد.`,
            }]
          : []),
      ];
    }

    if (isCountryDestroyed(targetCountry) || !spCountry.isSuperpower || isCountryDestroyed(spCountry)) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ وضعیت فعلی یکی از کشورها اجازه فعال‌سازی استعمار را نمی‌دهد.', showAlert: true }];
    }

    const duplicateActive = (db.colonizations ?? []).some(
      (other) =>
        other.id !== ag.id &&
        other.status === 'active' &&
        other.targetCountryId === ag.targetCountryId &&
        other.categoryKey === ag.categoryKey,
    );
    if (duplicateActive) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ برای این کشور و منبع هم‌اکنون توافق استعمار فعال وجود دارد!', showAlert: true }];
    }

    ag.status = 'active';
    ag.acceptedAt = nowIso;
    ag.respondedByUserId = from.id;
    saveDatabase(db);

    const announceHtml = [
      `🌍 <b>توافق‌نامه استعمار فعال شد!</b>`,
      '━━━━━━━━━━━━━━━━━━━━',
      `کشور ابرقدرت <b>${escapeHtml(spCountry.name)}</b>، <b>${escapeHtml(catLabel)}</b> کشور <b>${escapeHtml(targetCountry.name)}</b> را به استعمار گرفت.`,
      '',
      `📊 <b>تقسیم تولید هفتگی:</b>`,
      `• <b>${ag.superpowerSharePercent}%</b> سهم ابرقدرت (${escapeHtml(spCountry.name)})`,
      `• <b>${ag.targetSharePercent}%</b> سهم کشور مستعمره (${escapeHtml(targetCountry.name)})`,
    ].join('\n');

    return [
      { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '✅ توافق استعمار تایید و فعال شد!', showAlert: true },
      {
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: announceHtml,
      },
      ...(spCountry.groupId !== null && spCountry.groupId !== chatId
        ? [{
            type: 'sendMessage' as const,
            chatId: spCountry.groupId,
            parseMode: 'HTML' as const,
            text: announceHtml,
          }]
        : []),
    ];
  }

  // Foreign Base Establishment Host Response: fbase_resp:<yes|no>:<reqId>
  if (data.startsWith('fbase_resp:')) {
    const parts = data.split(':');
    const decision = parts[1] === 'yes' ? 'yes' : 'no';
    const reqId = parts[2];
    const req = (db.foreignBaseRequests ?? []).find((r) => r.id === reqId);
    if (!req) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ درخواست احداث پایگاه یافت نشد.', showAlert: true }];
    }
    const hostCountry = db.countries.find((c) => c.id === req.hostCountryId);
    if (!hostCountry) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور میزبان یافت نشد.', showAlert: true }];
    }
    const isAuthorized = hostCountry.leaderId !== null && hostCountry.leaderId === from.id;
    if (!isAuthorized) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⛔ فقط رهبر رسمی کشور ${hostCountry.name} مجاز به تایید یا رد این درخواست است!`,
        showAlert: true,
      }];
    }
    const resolved = resolveForeignBaseRequestAtomic(db, {
      requestId: req.id,
      decision,
      actorUserId: from.id,
    });
    if (!resolved.ok) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: resolved.error, showAlert: true }];
    }
    saveDatabase(db);
    const reqCountry = db.countries.find((c) => c.id === req.requestingCountryId);

    if (resolved.status === 'rejected') {
      const out: BotAction[] = [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '❌ درخواست احداث پایگاه خارجی رد شد.',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `❌ <b>درخواست احداث پایگاه خارجی از ${escapeHtml(req.requestingCountryName)} رد شد.</b>`,
            `🏙 شهر: <b>${escapeHtml(req.hostCityName)}</b> | 🏷 نام: <b>${escapeHtml(req.proposedBaseName)}</b>`,
          ].join('\n'),
        },
      ];
      if (reqCountry && reqCountry.groupId !== null && reqCountry.groupId !== chatId) {
        out.push({
          type: 'sendMessage',
          chatId: reqCountry.groupId,
          parseMode: 'HTML',
          text: `❌ <b>کشور ${escapeHtml(hostCountry.name)} درخواست شما برای احداث پایگاه «${escapeHtml(req.proposedBaseName)}» در شهر ${escapeHtml(req.hostCityName)} را رد کرد.</b>`,
        });
      }
      return out;
    }

    const { base } = resolved;
    const out: BotAction[] = [
      {
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `✅ پایگاه نظامی خارجی «${base.baseName}» در شهر ${base.hostCityName} ثبت و فعال شد!`,
        showAlert: true,
      },
      {
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `✅ <b>درخواست احداث پایگاه خارجی پذیرفته شد!</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `🏳️ <b>کشور مالک:</b> <b>${escapeHtml(base.ownerCountryName)}</b>`,
          `🏙 <b>شهر میزبان:</b> <b>${escapeHtml(base.hostCityName)}</b>`,
          `🏰 <b>نام پایگاه:</b> <b>${escapeHtml(base.baseName)}</b> (فعال ✅)`,
        ].join('\n'),
      },
    ];
    if (reqCountry && reqCountry.groupId !== null && reqCountry.groupId !== chatId) {
      out.push({
        type: 'sendMessage',
        chatId: reqCountry.groupId,
        parseMode: 'HTML',
        text: [
          `✅ <b>کشور ${escapeHtml(hostCountry.name)} درخواست احداث پایگاه شما را پذیرفت!</b>`,
          `🏰 <b>پایگاه:</b> <b>${escapeHtml(base.baseName)}</b>`,
          `📍 <b>موقعیت:</b> شهر <b>${escapeHtml(base.hostCityName)}</b> (${escapeHtml(hostCountry.name)})`,
          '<i>این پایگاه به بخش «دارایی» کشور شما اضافه شد.</i>',
        ].join('\n'),
      });
    }
    return out;
  }

  // Foreign Base Military Assistance Response: fbassist:<yes|no>:<reqId>
  if (data.startsWith('fbassist:')) {
    const parts = data.split(':');
    const decision = parts[1] === 'yes' ? 'yes' : 'no';
    const reqId = parts[2];
    const req = (db.baseAssistanceRequests ?? []).find((r) => r.id === reqId);
    if (!req) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ درخواست کمک نظامی یافت نشد.', showAlert: true }];
    }
    const ownerCountry = db.countries.find((c) => c.id === req.ownerCountryId);
    const hostCountry = db.countries.find((c) => c.id === req.requestingHostCountryId);
    if (!ownerCountry || !hostCountry) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ اطلاعات کشور مبدا یا مقصد یافت نشد.', showAlert: true }];
    }
    if (ownerCountry.leaderId === null || ownerCountry.leaderId !== from.id) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⛔ فقط رهبر رسمی کشور ${ownerCountry.name} مجاز به تایید یا رد این درخواست کمک نظامی است!`,
        showAlert: true,
      }];
    }
    if (req.status !== 'pending') {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ این درخواست قبلاً پاسخ داده شده است.', showAlert: true }];
    }

    const nowIso = new Date().toISOString();
    if (decision === 'no') {
      req.status = 'rejected';
      req.respondedByUserId = from.id;
      req.respondedAt = nowIso;
      saveDatabase(db);
      const out: BotAction[] = [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '❌ درخواست کمک نظامی رد شد.', showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `❌ <b>درخواست کمک نظامی از ${escapeHtml(hostCountry.name)} (${escapeHtml(req.baseName)}) رد شد.</b>`,
        },
      ];
      if (hostCountry.groupId !== null && hostCountry.groupId !== chatId) {
        out.push({
          type: 'sendMessage',
          chatId: hostCountry.groupId,
          parseMode: 'HTML',
          text: `❌ <b>کشور ${escapeHtml(ownerCountry.name)} درخواست کمک نظامی شما از پایگاه «${escapeHtml(req.baseName)}» را رد کرد.</b>`,
        });
      }
      return out;
    }

    const deployed = deployTroopsThroughForeignBaseAtomic(db, {
      baseId: req.baseId,
      warId: req.warId,
      sendingCountry: ownerCountry,
      troopCount: req.requestedTroops,
      deployedByUserId: from.id,
      deploymentType: 'assistance',
      assistanceRequestId: req.id,
    });
    if (!deployed.ok) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: deployed.error, showAlert: true }];
    }

    req.status = 'accepted';
    req.respondedByUserId = from.id;
    req.respondedAt = nowIso;
    saveDatabase(db);

    const out: BotAction[] = [
      {
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `✅ تعداد ${formatNumber(req.requestedTroops)} نیرو به کمک ${hostCountry.name} اعزام شد!`,
        showAlert: true,
      },
      {
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `✅ <b>کمک نظامی تایید و اعزام شد!</b>`,
          `🏰 پایگاه: <b>${escapeHtml(req.baseName)}</b> (${escapeHtml(hostCountry.name)})`,
          `🪖 نیروی اعزامی: <b>${formatNumber(req.requestedTroops)}</b> نفر`,
        ].join('\n'),
      },
    ];
    if (hostCountry.groupId !== null && hostCountry.groupId !== chatId) {
      out.push({
        type: 'sendMessage',
        chatId: hostCountry.groupId,
        parseMode: 'HTML',
        text: [
          '🆘 <b>کمک نظامی از پایگاه خارجی رسید!</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `کشور <b>${escapeHtml(ownerCountry.name)}</b> درخواست کمک شما را پذیرفت و <b>${formatNumber(req.requestedTroops)}</b> نیرو از طریق پایگاه «<b>${escapeHtml(req.baseName)}</b>» به جبهه شما اعزام کرد.`,
        ].join('\n'),
      });
    }
    return out;
  }

  // Complaint Admin/Owner Review: cmp_rev:<approve|reject>:<complaintId>
  if (data.startsWith('cmp_rev:')) {
    if (!isOwner(from.id) && !isAdmin(db, from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ بررسی شکایات فقط مخصوص مالک و ادمین‌هاست!',
        showAlert: true,
      }];
    }
    const parts = data.split(':');
    const decision = parts[1];
    const cmpId = parts[2];
    const cmp = (db.complaints ?? []).find((c) => c.id === cmpId);
    if (!cmp) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ شکایت مورد نظر یافت نشد.',
        showAlert: true,
      }];
    }
    if (cmp.status !== 'pending') {
      const doneLabel = cmp.status === 'approved' ? 'تایید و منتشر ✅' : 'رد ❌';
      const byName = cmp.reviewedByName || 'مدیریت';
      const out: BotAction[] = [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⚠️ این شکایت قبلاً توسط ${byName} ${doneLabel} شده است.`,
        showAlert: true,
      }];
      if (messageId) {
        out.push({
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            cmp.status === 'approved'
              ? '✅ <b>این شکایت قبلاً تایید و منتشر شده است.</b>'
              : '❌ <b>این شکایت قبلاً رد شده است.</b>',
            `👮 <b>بررسی توسط:</b> <b>${escapeHtml(byName)}</b>`,
            `🏛 <b>موضوع:</b> شکایت رهبر کشور ${cmp.countryFlag ? `${escapeHtml(cmp.countryFlag)} ` : ''}${escapeHtml(cmp.countryName)} از ${escapeHtml(cmp.targetLabel)}`,
          ].join('\n'),
          replyMarkup: [],
        });
      }
      return out;
    }

    const reviewerName = getFullName(from);
    const srcCountry = db.countries.find((c) => c.id === cmp.countryId);

    if (decision === 'reject') {
      cmp.status = 'rejected';
      cmp.reviewedById = from.id;
      cmp.reviewedByName = reviewerName;
      cmp.reviewedAt = new Date().toISOString();
      saveDatabase(db);
      const out: BotAction[] = [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '❌ شکایت رد شد.',
        showAlert: false,
      }];
      if (messageId) {
        out.push({
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            '❌ <b>شکایت رد شد</b>',
            '━━━━━━━━━━━━━━━━━━━━',
            `🏛 <b>موضوع:</b> شکایت رهبر کشور ${cmp.countryFlag ? `${escapeHtml(cmp.countryFlag)} ` : ''}${escapeHtml(cmp.countryName)} از ${escapeHtml(cmp.targetLabel)}`,
            `👮 <b>توسط:</b> <b>${escapeHtml(reviewerName)}</b>`,
          ].join('\n'),
          replyMarkup: [],
        });
      }
      if (srcCountry?.groupId) {
        out.push({
          type: 'sendMessage',
          chatId: srcCountry.groupId,
          parseMode: 'HTML',
          text: `❌ <b>شکایت ثبت‌شده کشور ${escapeHtml(cmp.countryName)} (از ${escapeHtml(cmp.targetLabel)}) توسط مدیریت رد شد.</b>`,
        });
      }
      return out;
    }

    if (decision === 'approve') {
      const targetGroup = db.settings.complaintGroupId;
      if (!targetGroup) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ گروه شکایات هنوز توسط مالک تنظیم نشده است!',
          showAlert: true,
        }];
      }
      cmp.status = 'approved';
      cmp.reviewedById = from.id;
      cmp.reviewedByName = reviewerName;
      cmp.reviewedAt = new Date().toISOString();
      saveDatabase(db);

      const leaderDisplay = cmp.leaderUsername
        ? `@${escapeHtml(cmp.leaderUsername)}`
        : formatClickableUser(cmp.leaderId, cmp.leaderName);
      const flagPart = cmp.countryFlag ? `${escapeHtml(cmp.countryFlag)} ` : '';
      const publicComplaintHtml = [
        `⚖️ <b>شکایت رهبر کشور ${flagPart}${escapeHtml(cmp.countryName)} از ${escapeHtml(cmp.targetLabel)}</b>`,
        '',
        `<blockquote>📝 ${escapeHtml(cmp.reason)}</blockquote>`,
        '',
        `👤 <b>شاکی:</b> ${leaderDisplay}`,
      ].join('\n');

      const out: BotAction[] = [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '✅ شکایت تایید و در تاپیک شکایات منتشر شد!',
          showAlert: false,
        },
        {
          type: 'sendMessage',
          chatId: targetGroup,
          ...(typeof db.settings.complaintTopicId === 'number' && db.settings.complaintTopicId > 0
            ? { messageThreadId: db.settings.complaintTopicId }
            : {}),
          parseMode: 'HTML',
          text: publicComplaintHtml,
        },
      ];
      if (messageId) {
        out.push({
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            '✅ <b>شکایت تایید و در تاپیک شکایات منتشر شد!</b>',
            '━━━━━━━━━━━━━━━━━━━━',
            `🏛 <b>موضوع:</b> شکایت رهبر کشور ${flagPart}${escapeHtml(cmp.countryName)} از ${escapeHtml(cmp.targetLabel)}`,
            `👮 <b>تایید توسط:</b> <b>${escapeHtml(reviewerName)}</b>`,
          ].join('\n'),
          replyMarkup: [],
        });
      }
      if (srcCountry?.groupId) {
        out.push({
          type: 'sendMessage',
          chatId: srcCountry.groupId,
          parseMode: 'HTML',
          text: `✅ <b>شکایت کشور ${escapeHtml(cmp.countryName)} (از ${escapeHtml(cmp.targetLabel)}) تایید و در تاپیک شکایات منتشر شد.</b>`,
        });
      }
      return out;
    }

    return [{ type: 'answerCallbackQuery', callbackQueryId: query.id }];
  }

  // Target Country Accept / Reject Trade Proposal: trd_resp:<yes|no>:<tradeId>
  if (data.startsWith('trd_resp:')) {
    const parts = data.split(':');
    const decision = parts[1];
    const tradeId = parts[2];
    const trade = db.trades.find((t) => t.id === tradeId);
    if (!trade) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ درخواست تجارت یافت نشد.', showAlert: true }];
    }
    const toCountry = db.countries.find((c) => c.id === trade.toCountryId);
    const fromCountry = db.countries.find((c) => c.id === trade.fromCountryId);
    if (!toCountry || !fromCountry) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور مبدا یا مقصد یافت نشد.', showAlert: true }];
    }
    if (toCountry.leaderId === null || toCountry.leaderId !== from.id) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⛔ فقط رهبر رسمی کشور ${toCountry.name} مجاز به تایید یا رد این تجارت است!`,
        showAlert: true,
      }];
    }
    if (trade.status !== 'pending_approval') {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⚠️ این درخواست تجارت قبلاً تعیین تکلیف شده است.',
        showAlert: true,
      }];
    }

    const offerLabel = getTradeableItemLabel(trade.offerItem);
    const wantLabel = getTradeableItemLabel(trade.wantItem);

    if (decision === 'no') {
      trade.status = 'rejected';
      trade.acceptedByLeaderId = from.id;
      trade.acceptedByLeaderName = getFullName(from);
      saveDatabase(db);

      const out: BotAction[] = [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '❌ درخواست تجارت رد شد و به کشور مبدا اطلاع داده شد.',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            `❌ <b>درخواست تجارت از ${escapeHtml(fromCountry.name)} رد شد!</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `🎁 پیشنهاد آن‌ها: ${formatNumber(trade.offerAmount)} ${escapeHtml(offerLabel)}`,
            `📤 درخواست در مقابل: ${formatNumber(trade.wantAmount)} ${escapeHtml(wantLabel)}`,
            `👑 تصمیم رهبر ${escapeHtml(toCountry.name)}: <b>رد شد (نه)</b>`,
          ].join('\n'),
        },
      ];

      if (fromCountry.groupId !== null && fromCountry.groupId !== chatId) {
        out.push({
          type: 'sendMessage',
          chatId: fromCountry.groupId,
          parseMode: 'HTML',
          text: [
            `❌ <b>کشور ${escapeHtml(toCountry.name)} تجارت شما را رد کرد!</b>`,
            '━━━━━━━━━━━━━━━━━━━━',
            `📦 <b>محتوای پیشنهادی:</b> ${formatNumber(trade.offerAmount)} ${escapeHtml(offerLabel)} ⇄ ${formatNumber(trade.wantAmount)} ${escapeHtml(wantLabel)}`,
          ].join('\n'),
        });
      }
      return out;
    }

    // decision === 'yes'
    const offerLimitCheck = validateTradeItemAgainstLimits(db, {
      countryId: fromCountry.id,
      route: trade.route,
      itemKey: trade.offerItem,
      amount: trade.offerAmount,
      excludeTradeId: trade.id,
    });
    if (!offerLimitCheck.ok) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: offerLimitCheck.reason.replace(/<[^>]+>/g, ''),
        showAlert: true,
      }];
    }
    const wantLimitCheck = validateTradeItemAgainstLimits(db, {
      countryId: toCountry.id,
      route: trade.route,
      itemKey: trade.wantItem,
      amount: trade.wantAmount,
      excludeTradeId: trade.id,
    });
    if (!wantLimitCheck.ok) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: wantLimitCheck.reason.replace(/<[^>]+>/g, ''),
        showAlert: true,
      }];
    }

    if (trade.route === 'sea') {
      const radMs = getSeaRadioactiveRemainingMs(fromCountry);
      if (radMs > 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `☢️ آب‌های دریایی کشور ${fromCountry.name} به دلیل حمله شیمیایی تا ${formatRemainingDuration(radMs)} رادیواکتیوی است و این کاروان دریایی قابل اعزام نیست!`,
          showAlert: true,
        }];
      }
    }

    const offerStock = getCountryTradeItemStock(fromCountry, trade.offerItem);
    if (offerStock < trade.offerAmount) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⛔ کشور ${fromCountry.name} دیگر موجودی کافی از ${offerLabel} ندارد!`,
        showAlert: true,
      }];
    }

    const wantStock = getCountryTradeItemStock(toCountry, trade.wantItem);
    if (wantStock < trade.wantAmount) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⛔ موجودی شما از ${wantLabel} کافی نیست! (نیاز: ${formatNumber(trade.wantAmount)} / موجودی: ${formatNumber(wantStock)})`,
        showAlert: true,
      }];
    }

    // Escrow both sides safely
    addCountryTradeItemStock(fromCountry, trade.offerItem, -trade.offerAmount);
    addCountryTradeItemStock(toCountry, trade.wantItem, -trade.wantAmount);

    const transitSec = Math.max(15, db.settings.tradeTransitSeconds || 240);
    const durationLabel = formatTradeDurationLabel(transitSec);
    const nowMs = Date.now();
    const channelTarget = resolveTradeChannelTarget(db);

    trade.status = 'in_transit';
    trade.acceptedByLeaderId = from.id;
    trade.acceptedByLeaderName = getFullName(from);
    trade.startedAt = new Date(nowMs).toISOString();
    trade.arrivesAt = new Date(nowMs + transitSec * 1000).toISOString();
    trade.channelChatId = channelTarget;
    saveDatabase(db);

    const routeFullLabel = trade.route === 'sea' ? 'تجارت دریایی 🚢' : 'تجارت هوایی ✈️';
    const launchCaptionHtml = formatTradeLaunchCaption(db, trade, transitSec);

    const buildTwoSidedApprovedText = (giveAmt: number, giveLbl: string, takeAmt: number, takeLbl: string) =>
      [
        '✅ <b>تجارت تایید شد! (تایید دوطرفه)</b>',
        '━━━━━━━━━━━━━━━━━━━━',
        `🤝 <b>تجارت بین کشور ${escapeHtml(fromCountry.name)} با ${escapeHtml(toCountry.name)}</b>`,
        '',
        `📤 <b>محصولی که می‌دهیم (${escapeHtml(giveLbl)}):</b>`,
        `<b>${formatNumber(giveAmt)}</b>`,
        '',
        `📥 <b>محصولی که می‌گیریم (${escapeHtml(takeLbl)}):</b>`,
        `<b>${formatNumber(takeAmt)}</b>`,
        '',
        `🛤 <b>نوع تجارت:</b> <b>${routeFullLabel}</b>`,
        `⏳ <b>زمان رسیدن:</b> <b>تا ${escapeHtml(durationLabel)} دیگر به مقصد می‌رسد</b>`,
      ].join('\n');

    const out: BotAction[] = [
      {
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `✅ تجارت تایید شد! کاروان تا ${durationLabel} دیگر به مقصد می‌رسد.`,
        showAlert: true,
      },
      {
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTwoSidedApprovedText(trade.wantAmount, wantLabel, trade.offerAmount, offerLabel),
      },
    ];

    if (fromCountry.groupId !== null && fromCountry.groupId !== chatId) {
      out.push({
        type: 'sendMessage',
        chatId: fromCountry.groupId,
        parseMode: 'HTML',
        text: buildTwoSidedApprovedText(trade.offerAmount, offerLabel, trade.wantAmount, wantLabel),
      });
    }

    const media = resolveTradeMedia(db, trade.route);
    if (channelTarget) {
      out.push({
        type: 'sendPhoto',
        chatId: channelTarget,
        ...media,
        tradeChannelTrackId: trade.id,
        parseMode: 'HTML',
        text: launchCaptionHtml,
        replyMarkup: buildChannelLaunchKeyboard(trade.id),
      });
    }

    out.push(
      ...buildEventsChannelAction(
        db,
        `📡 <b>[چنل نیوز]</b>\n${launchCaptionHtml}`,
        channelTarget,
        {
          ...media,
          replyMarkup: buildChannelLaunchKeyboard(trade.id),
        },
      ),
    );

    return out;
  }

  // Channel Trade Missile Strike: trd_atk:<start|back|fire>:<tradeId>...
  if (data.startsWith('trd_atk:')) {
    const parts = data.split(':');
    const cmd = parts[1];
    const tradeId = parts[2];
    const trade = db.trades.find((t) => t.id === tradeId);
    if (!trade) {
      return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کاروان تجاری یافت نشد.', showAlert: true }];
    }

    const fromCountry = db.countries.find((c) => c.id === trade.fromCountryId);
    const toCountry = db.countries.find((c) => c.id === trade.toCountryId);
    const hasPhoto = Boolean(query.message?.hasPhoto);

    if (cmd === 'start') {
      if (!isMissileAttackEnabled(db)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ امکان حمله موشکی هم‌اکنون توسط مدیریت (مالک/ادمین) بسته شده است.',
          showAlert: true,
        }];
      }
      if (trade.status !== 'in_transit') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text:
            trade.status === 'completed'
              ? '🏁 این کاروان تجاری به مقصد رسیده و دیگر قابل حمله نیست.'
              : '💥 این کاروان قبلاً نابود شده است.',
          showAlert: true,
        }];
      }

      const attacker = db.countries.find((c) => c.leaderId === from.id);
      if (!attacker) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ فقط رهبر رسمی کشورها مجاز به حمله موشکی به کاروان‌های تجاری است!',
          showAlert: true,
        }];
      }
      if (attacker.id === trade.fromCountryId || attacker.id === trade.toCountryId) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ نمی‌توانید به کاروان تجاری کشور خودتان حمله کنید!',
          showAlert: true,
        }];
      }

      const ownedMissiles = TRADE_ATTACK_MISSILES.filter((m) => attacker.military[m.key] > 0);
      if (ownedMissiles.length === 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ شما هیچ‌کدام از موشک‌های مجاز حمله به تجارت (راکت، کروز، بالستیک، قاره‌پیما، خوشه‌ای، شیمیایی) را در انبار ندارید!',
          showAlert: true,
        }];
      }

      const transitSec = Math.max(15, db.settings.tradeTransitSeconds || 90);
      const baseCaption = formatTradeLaunchCaption(db, trade, transitSec);
      const pickerText = [
        baseCaption,
        '',
        `🎯 <b>${escapeHtml(attacker.name)}</b> با کدام موشک می‌خواهید به این کاروان حمله کنید؟`,
        ...(trade.route === 'sea'
          ? ['☣️ <i>نکته: حمله با موشک شیمیایی به تجارت دریایی، آب دریای کشور مبدا را تا ۲۰ دقیقه رادیواکتیوی می‌کند!</i>']
          : []),
      ].join('\n');

      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: hasPhoto ? 'editMessageCaption' : 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: pickerText,
          replyMarkup: buildChannelMissilePickerKeyboard(trade, attacker),
        },
      ];
    }

    if (cmd === 'back') {
      if (trade.status !== 'in_transit') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ این کاروان دیگر در مسیر نیست.',
          showAlert: true,
        }];
      }
      const transitSec = Math.max(15, db.settings.tradeTransitSeconds || 90);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: hasPhoto ? 'editMessageCaption' : 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: formatTradeLaunchCaption(db, trade, transitSec),
          replyMarkup: buildChannelLaunchKeyboard(trade.id),
        },
      ];
    }

    if (cmd === 'fire') {
      if (!isMissileAttackEnabled(db)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ امکان حمله موشکی هم‌اکنون توسط مدیریت (مالک/ادمین) بسته شده است.',
          showAlert: true,
        }];
      }
      const attackerId = parts[3];
      const missileKey = parts[4];
      const attacker = db.countries.find((c) => c.id === attackerId);
      if (!attacker || attacker.leaderId !== from.id) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ این دکمه فقط توسط رهبر کشور مهاجم قابل شلیک است!',
          showAlert: true,
        }];
      }
      if (attacker.id === trade.fromCountryId || attacker.id === trade.toCountryId) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ یک کشور نمی‌تواند به محموله تجاری ارسالی یا دریافتی خودش حمله موشکی کند!',
          showAlert: true,
        }];
      }
      if (trade.status === 'in_transit' && trade.arrivesAt && Date.now() >= Date.parse(trade.arrivesAt)) {
        const dueActions = completeTradeDelivery(db, trade);
        saveDatabase(db);
        return [
          {
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: '🏁 دیر شد! این محموله هم‌اکنون به مقصد رسید.',
            showAlert: true,
          },
          ...dueActions,
        ];
      }
      if (trade.status !== 'in_transit') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ دیر شد! این کاروان یا به مقصد رسیده یا قبلاً نابود شده است.',
          showAlert: true,
        }];
      }
      if (!isTradeAttackMissileKey(missileKey)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ این موشک مجاز به حمله به تجارت نیست.', showAlert: true }];
      }
      if (attacker.military[missileKey] <= 0) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ موجودی این موشک در انبار شما تمام شده است!', showAlert: true }];
      }

      if (messageId && !trade.channelMessageId) {
        trade.channelMessageId = messageId;
      }

      const result = executeTradeMissileStrikeAtomic(db, trade, attacker, missileKey, `${query.id}:trdmsl`);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: result.alertText,
          showAlert: true,
        },
        {
          type: hasPhoto ? 'editMessageCaption' : 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: result.publicReport,
          replyMarkup: [],
        },
        ...result.actions,
      ];
    }
  }

  // Channel Trade Cyber Espionage Scan: trd_spy:scan:<tradeId>
  if (data.startsWith('trd_spy:')) {
    const parts = data.split(':');
    const cmd = parts[1];
    if (cmd === 'scan') {
      const spyCountry = db.countries.find((c) => c.leaderId === from.id);
      if (!spyCountry) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ فقط رهبر رسمی کشورها مجاز به استفاده از مهندسی سایبری است!',
          showAlert: true,
        }];
      }
      const scan = executeCyberEspionageScanAtomic(db, spyCountry, query.id);
      if (!scan.ok) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: scan.error,
          showAlert: true,
        }];
      }
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: scan.alertSummary.slice(0, 195),
          showAlert: true,
        },
        ...(spyCountry.groupId !== null
          ? [
              {
                type: 'sendMessage' as const,
                chatId: spyCountry.groupId,
                parseMode: 'HTML' as const,
                text: scan.reportHtml,
              },
              ...scan.groupNotifications,
            ]
          : [
              {
                type: 'sendMessage' as const,
                chatId: from.id,
                parseMode: 'HTML' as const,
                text: scan.reportHtml,
              },
            ]),
      ];
    }
    return [];
  }

  // PV Deep-Link Trade Missile Attack Confirmation: ta:<p|c|x>:<tradeId>[:<missileKey>]
  if (data.startsWith('ta:')) {
    const parts = data.split(':');
    const cmd = parts[1];
    const tradeId = parts[2];

    if (cmd === 'x') {
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '❌ حمله موشکی لغو شد.',
          showAlert: false,
        },
        ...(messageId
          ? [
              {
                type: 'editMessageText' as const,
                chatId,
                messageId,
                parseMode: 'HTML' as const,
                text: '❌ <b>حمله موشکی به محموله تجاری لغو شد.</b>\nهیچ موشکی شلیک نشد.',
                replyMarkup: [],
                trackPanel: { ownerUserId: from.id, clear: true },
              },
            ]
          : []),
      ];
    }

    const trade = db.trades.find((t) => t.id === tradeId);
    if (!trade) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ کاروان تجاری مورد نظر یافت نشد.',
        showAlert: true,
      }];
    }

    if (trade.status === 'in_transit' && trade.arrivesAt && Date.now() >= Date.parse(trade.arrivesAt)) {
      const dueActions = completeTradeDelivery(db, trade);
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '🏁 این محموله هم‌اکنون به مقصد رسید و دیگر قابل حمله نیست.',
          showAlert: true,
        },
        ...(messageId
          ? [
              {
                type: 'editMessageText' as const,
                chatId,
                messageId,
                parseMode: 'HTML' as const,
                text: '🏁 <b>این محموله تجاری به مقصد رسید و دیگر قابل حمله نیست.</b>',
                replyMarkup: [],
                trackPanel: { ownerUserId: from.id, clear: true },
              },
            ]
          : []),
        ...dueActions,
      ];
    }

    if (trade.status !== 'in_transit') {
      const msgTxt =
        trade.status === 'completed'
          ? '🏁 این محموله به مقصد رسیده است.'
          : '💥 این محموله قبلاً نابود شده است.';
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: msgTxt,
          showAlert: true,
        },
        ...(messageId
          ? [
              {
                type: 'editMessageText' as const,
                chatId,
                messageId,
                parseMode: 'HTML' as const,
                text: `<b>${msgTxt}</b>`,
                replyMarkup: [],
                trackPanel: { ownerUserId: from.id, clear: true },
              },
            ]
          : []),
      ];
    }

    const missileKey = parts[3];
    if (!isTradeAttackMissileKey(missileKey)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ نوع موشک انتخابی برای حمله به تجارت مجاز نیست.',
        showAlert: true,
      }];
    }

    const ledCountries = db.countries.filter((c) => c.leaderId === from.id);
    if (ledCountries.length === 0) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ فقط رهبر رسمی یک کشور مجاز به تایید این حمله موشکی است!',
        showAlert: true,
      }];
    }

    if (ledCountries.some((c) => c.id === trade.fromCountryId || c.id === trade.toCountryId)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ یک کشور نمی‌تواند به محموله تجاری ارسالی یا دریافتی خودش حمله موشکی کند!',
        showAlert: true,
      }];
    }

    const attacker = ledCountries.find((c) => c.military[missileKey] > 0);
    if (!attacker) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ موجودی این موشک در انبار کشور شما کافی نیست!',
        showAlert: true,
      }];
    }

    if (cmd === 'p') {
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        ...(messageId
          ? [
              {
                type: 'editMessageText' as const,
                chatId,
                messageId,
                parseMode: 'HTML' as const,
                text: buildPvTradeAttackConfirmText(trade, attacker, missileKey),
                replyMarkup: buildPvTradeAttackConfirmKeyboard(trade.id, missileKey),
                trackPanel: { ownerUserId: from.id },
              },
            ]
          : []),
      ];
    }

    if (cmd === 'c') {
      const result = executeTradeMissileStrikeAtomic(db, trade, attacker, missileKey, `${query.id}:trdmsl`);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: result.alertText,
          showAlert: true,
        },
        ...(messageId
          ? [
              {
                type: 'editMessageText' as const,
                chatId,
                messageId,
                parseMode: 'HTML' as const,
                text: `✅ <b>حمله موشکی تایید و اجرا شد!</b>\n\n${result.publicReport}`,
                replyMarkup: [],
                trackPanel: { ownerUserId: from.id, clear: true },
              },
            ]
          : []),
        ...result.actions,
      ];
    }
  }

  // Admin / Owner Trade Config Panel: trdcfg:...
  if (data.startsWith('trdcfg:')) {
    if (!isOwner(from.id) && !isAdmin(db, from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ تنظیمات تجارت و تصاویر کاروان فقط در دسترس مالک و ادمین است.',
        showAlert: true,
      }];
    }
    const parts = data.split(':');
    const cmd = parts[1];
    const panelOwnerId = Number(parts[2]) || from.id;
    const isGroupChat = query.message?.chat.type === 'group' || query.message?.chat.type === 'supergroup';
    const backMode: 'own' | 'grp' =
      parts[parts.length - 1] === 'grp' || isGroupChat ? 'grp' : 'own';

    if (isGroupChat && from.id !== panelOwnerId) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این پنل متعلق به شما نیست!',
        showAlert: true,
      }];
    }

    if (cmd === 'open') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeConfigText(db),
        replyMarkup: buildTradeConfigKeyboard(from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'time') {
      const sec = Number(parts[3]);
      if (Number.isFinite(sec) && sec >= 15 && sec <= 3600) {
        db.settings.tradeTransitSeconds = Math.round(sec);
        saveDatabase(db);
      }
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⏱ زمان رسیدن کاروان روی ${db.settings.tradeTransitSeconds} ثانیه تنظیم شد.`,
      });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeConfigText(db),
        replyMarkup: buildTradeConfigKeyboard(from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'lim') {
      const route: TradeRouteType = parts[2] === 'air' ? 'air' : 'sea';
      const ownerForKb = Number(parts[3]) || from.id;
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeRouteLimitsText(db, route),
        replyMarkup: buildTradeRouteLimitsKeyboard(db, route, ownerForKb, backMode),
      });
      return actions;
    }

    if (cmd === 'lim_items') {
      const route: TradeRouteType = parts[2] === 'air' ? 'air' : 'sea';
      const ownerForKb = Number(parts[3]) || from.id;
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeItemLimitsText(db, route),
        replyMarkup: buildTradeItemLimitsKeyboard(db, route, ownerForKb, backMode),
      });
      return actions;
    }

    if (cmd === 'lim_cat') {
      const route: TradeRouteType = parts[2] === 'air' ? 'air' : 'sea';
      const cat = parts[3] as TradeItemCategory;
      const ownerForKb = Number(parts[4]) || from.id;
      const cfg = getTradeLimitsConfig(db);
      const routeCfg = route === 'air' ? cfg.air : cfg.sea;
      if (cat === 'resources' || cat === 'missiles' || cat === 'military') {
        routeCfg.enabledCategories[cat] = !routeCfg.enabledCategories[cat];
        db.settings.tradeLimitsConfig = normalizeTradeLimitsConfig(cfg);
        saveDatabase(db);
      }
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '✅ وضعیت دسته بروزرسانی شد.' });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeRouteLimitsText(db, route),
        replyMarkup: buildTradeRouteLimitsKeyboard(db, route, ownerForKb, backMode),
      });
      return actions;
    }

    if (cmd === 'lim_reset') {
      const route: TradeRouteType = parts[2] === 'air' ? 'air' : 'sea';
      const ownerForKb = Number(parts[3]) || from.id;
      const def = createDefaultTradeLimitsConfig();
      const cfg = getTradeLimitsConfig(db);
      if (route === 'air') cfg.air = def.air;
      else cfg.sea = def.sea;
      db.settings.tradeLimitsConfig = normalizeTradeLimitsConfig(cfg);
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '🔄 محدودیت مسیر به پیش‌فرض بازگشت.' });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeRouteLimitsText(db, route),
        replyMarkup: buildTradeRouteLimitsKeyboard(db, route, ownerForKb, backMode),
      });
      return actions;
    }

    if (cmd === 'lim_edit' || cmd === 'lim_item') {
      const route: TradeRouteType = parts[2] === 'air' ? 'air' : 'sea';
      const fieldOrItem = parts[3];
      if (cmd === 'lim_item' && (!fieldOrItem || PROHIBITED_NUCLEAR_TRADE_ITEMS.has(fieldOrItem) || !isTradeableItemKey(fieldOrItem))) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '☢️ سلاح‌های هسته‌ای دائماً مسدود هستند و قابل معامله نمی‌شوند.',
          showAlert: true,
        }];
      }
      const routeLabel = route === 'air' ? '✈️ تجارت هوایی' : '🚢 تجارت دریایی';
      const fieldPath = cmd === 'lim_item' ? `${route}:item:${fieldOrItem}:${backMode}` : `${route}:${fieldOrItem}:${backMode}`;
      const promptTitle =
        cmd === 'lim_item'
          ? `🎯 سقف هر محموله برای <b>${escapeHtml(getTradeableItemLabel(fieldOrItem as TradeableItemKey))}</b> در ${routeLabel} را بنویسید (<code>0</code> برای حذف سقف اختصاصی):`
          : fieldOrItem === 'maxPerShipment'
            ? `📦 <b>حداکثر مقدار مجاز در هر محموله</b> برای ${routeLabel} را به صورت عدد بفرستید (<code>0</code> = نامحدود):`
            : fieldOrItem === 'maxPerCycle'
              ? `🔄 <b>حداکثر حجم مجاز برای هر کشور در هر چرخه</b> برای ${routeLabel} را به صورت عدد بفرستید (<code>0</code> = نامحدود):`
              : `⏳ <b>طول هر چرخه محدودیت (به ساعت، بین ۱ تا ۷۲۰)</b> برای ${routeLabel} را بنویسید:`;

      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_trade_limit_value',
        fieldPath,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: promptTitle,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }

    const sessionActionMap: Record<string, UserSession['action']> = {
      channel: 'awaiting_trade_channel',
      sea_photo: 'awaiting_trade_sea_photo',
      air_photo: 'awaiting_trade_air_photo',
      sea_text: 'awaiting_trade_sea_text',
      air_text: 'awaiting_trade_air_text',
    };
    const nextAct = sessionActionMap[cmd];
    if (nextAct) {
      db.sessions[`${chatId}:${from.id}`] = {
        action: nextAct,
        fieldPath: backMode,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const promptMap: Record<string, string> = {
        channel:
          '📢 آیدی چنل تجارت را ارسال کنید (مثال: @WOP_Trades یا -100... — برای حذف «حذف» بنویسید):',
        sea_photo:
          '🖼 لطفاً <b>تصویر تجارت دریایی</b> را همینجا ارسال کنید (یا لینک/شناسه عکس بفرستید — برای بازگشت به تصویر پیش‌فرض «<code>پیش‌فرض</code>» بنویسید):',
        air_photo:
          '🖼 لطفاً <b>تصویر تجارت هوایی</b> را همینجا ارسال کنید (یا لینک/شناسه عکس بفرستید — برای بازگشت به تصویر پیش‌فرض «<code>پیش‌فرض</code>» بنویسید):',
        sea_text:
          '✏️ <b>متن جدید شروع محموله دریایی</b> را ارسال کنید (متغیرها: <code>{fromCountry} {toCountry} {fromCity} {toCity} {offer} {want} {seconds}</code> — برای بازگشت «<code>پیش‌فرض</code>»):',
        air_text:
          '✏️ <b>متن جدید شروع محموله هوایی</b> را ارسال کنید (متغیرها: <code>{fromCountry} {toCountry} {fromCity} {toCity} {offer} {want} {seconds}</code> — برای بازگشت «<code>پیش‌فرض</code>»):',
      };
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: promptMap[cmd],
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }
  }

  // PV Diamond Shop callbacks (Leader payment flow)
  if (data.startsWith('shop:')) {
    const parts = data.split(':');
    const cmd = parts[1];

    if (cmd === 'support_info') {
      const supText = db.settings.supportId
        ? `📞 آیدی پشتیبانی: ${db.settings.supportId}`
        : '📞 آیدی پشتیبانی هنوز توسط مالک تنظیم نشده است.';
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: supText,
        showAlert: true,
      }];
    }

    const orderId = parts[2];
    const order = db.shopOrders.find((o) => o.id === orderId);
    if (!order) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ سفارش مورد نظر یافت نشد یا منقضی شده است.',
        showAlert: true,
      }];
    }
    if (order.buyerId !== from.id) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این سفارش متعلق به شما نیست!',
        showAlert: true,
      }];
    }

    const country = db.countries.find((c) => c.id === order.countryId);

    if (cmd === 'confirm') {
      if (order.status !== 'awaiting_confirm') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ وضعیت این سفارش قبلاً تغییر کرده است.',
          showAlert: true,
        }];
      }
      order.status = 'awaiting_receipt';
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildPvCardText(db, order),
          replyMarkup: buildPvCardKeyboard(order.id),
        },
        ...buildPaymentDebugNoticeAction(
          db,
          `💳 <b>[Shop Debug]</b> لیدر <b>${escapeHtml(order.buyerName)}</b> سفارش <code>${escapeHtml(order.id)}</code> را تایید کرد و شماره کارت برای او نمایش داده شد.`,
        ),
      ];
    }

    if (cmd === 'paid') {
      if (order.status !== 'awaiting_receipt' && order.status !== 'awaiting_confirm') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ این سفارش در مرحله ارسال رسید قرار ندارد.',
          showAlert: true,
        }];
      }
      order.status = 'awaiting_receipt';
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_payment_receipt',
        orderId: order.id,
        countryId: order.countryId,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: [
            '📸 <b>ارسال رسید پرداخت</b>',
            '━━━━━━━━━━━━━━━━━━━━',
            `💎 <b>بسته:</b> <b>${formatNumber(order.diamonds)} الماس</b> — <b>${formatNumber(order.priceToman)} تومان</b>`,
            '<b>لطفاً تصویر (اسکرین‌شات) رسید واریز یا شماره پیگیری تراکنش را همین‌جا ارسال کنید:</b>',
          ].join('\n'),
          replyMarkup: [[{ text: '❌ لغو', callback_data: `shop:cancel:${order.id}` }]],
        },
      ];
    }

    if (cmd === 'cancel') {
      if (order.status === 'approved' || order.status === 'rejected') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ این سفارش قبلاً توسط ادمین بررسی نهایی شده است.',
          showAlert: true,
        }];
      }
      order.status = 'cancelled';
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);

      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '❌ پرداخت لغو شد.',
          showAlert: false,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: '❌ <b>پرداخت لغو شد.</b>\nبازگشت به پنل کشور در گروه انجام شد.',
          replyMarkup: [],
        },
        ...buildShopCancelGroupActions(db, country, from),
        ...buildPaymentDebugNoticeAction(
          db,
          `❌ <b>[Shop Debug]</b> سفارش <code>${escapeHtml(order.id)}</code> (💎 ${formatNumber(order.diamonds)} الماس — ${escapeHtml(order.countryName)}) توسط لیدر <b>${escapeHtml(order.buyerName)}</b> لغو شد.`,
        ),
      ];
    }
  }

  // Payment Debugs Channel Approve / Reject callbacks (Owner & Admin only)
  if (data.startsWith('paydbg:')) {
    if (!isOwner(from.id) && !isAdmin(db, from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ فقط مالک یا ادمین ربات مجاز به تایید/رد واریزی‌ها هستند!',
        showAlert: true,
      }];
    }

    const parts = data.split(':');
    const decision = parts[1];
    const orderId = parts[2];
    const order = db.shopOrders.find((o) => o.id === orderId);

    if (!order) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این سفارش در دیتابیس یافت نشد.',
        showAlert: true,
      }];
    }

    if (order.status !== 'pending_review') {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `⚠️ این سفارش قبلاً بررسی شده است (وضعیت: ${order.status}).`,
        showAlert: true,
      }];
    }

    const reviewerName = getFullName(from);
    const country = db.countries.find((c) => c.id === order.countryId);
    const isPhotoMsg = Boolean(order.debugIsPhoto || query.message?.hasPhoto);
    order.reviewedBy = from.id;
    order.reviewedByName = reviewerName;
    order.reviewedAt = new Date().toISOString();

    if (decision === 'approve') {
      if (!country) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ کشور مرتبط با این سفارش یافت نشد.',
          showAlert: true,
        }];
      }

      order.status = 'approved';
      country.economy.diamonds += order.diamonds;
      db.shopPurchases.unshift({
        id: order.id,
        countryId: country.id,
        countryName: country.name,
        itemName: `${formatNumber(order.diamonds)} الماس`,
        cost: order.priceToman,
        currency: 'diamonds',
        buyerId: order.buyerId,
        buyerName: order.buyerName,
        purchasedAt: order.reviewedAt,
      });
      saveDatabase(db);

      const editedText = buildPaymentDebugOrderText(
        order,
        `✅ تایید شد توسط ${reviewerName} (+${formatNumber(order.diamonds)} الماس اضافه شد)`,
      );

      const out: BotAction[] = [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ تایید شد! ${formatNumber(order.diamonds)} 💎 به ${country.name} اضافه شد.`,
          showAlert: true,
        },
        {
          type: isPhotoMsg ? 'editMessageCaption' : 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: editedText,
          replyMarkup: [],
        },
        {
          type: 'sendMessage',
          chatId: order.buyerId,
          parseMode: 'HTML',
          text: [
            '✅ <b>خرید شما تایید شد!</b>',
            '━━━━━━━━━━━━━━━━━━━━',
            `💎 مقدار <b>${formatNumber(order.diamonds)} الماس</b> با موفقیت به خزانه کشور <b>${escapeHtml(country.name)}</b> اضافه شد.`,
            `💰 <b>موجودی جدید الماس:</b> <code>${formatNumber(country.economy.diamonds)}</code>`,
          ].join('\n'),
        },
      ];

      if (country.groupId !== null) {
        out.push({
          type: 'sendMessage',
          chatId: country.groupId,
          parseMode: 'HTML',
          text: [
            '💎 <b>واریزی فروشگاه تایید شد!</b>',
            '━━━━━━━━━━━━━━━━━━━━',
            `👑 <b>لیدر:</b> <b>${escapeHtml(order.buyerName)}</b>`,
            `✅ مقدار <b>💎 ${formatNumber(order.diamonds)} الماس</b> به دارایی کشور <b>${escapeHtml(country.name)}</b> اضافه شد!`,
            `💰 <b>موجودی جدید الماس کشور:</b> <code>${formatNumber(country.economy.diamonds)}</code>`,
          ].join('\n'),
        });
      }

      return out;
    }

    if (decision === 'reject') {
      order.status = 'rejected';
      saveDatabase(db);

      const editedText = buildPaymentDebugOrderText(
        order,
        `❌ رد شد توسط ${reviewerName}`,
      );
      const supportMarkup: InlineKeyboard = [[buildSupportInlineButton(db.settings.supportId)]];

      const out: BotAction[] = [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '❌ درخواست خرید رد شد و به لیدر اطلاع‌رسانی گردید.',
          showAlert: true,
        },
        {
          type: isPhotoMsg ? 'editMessageCaption' : 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: editedText,
          replyMarkup: [],
        },
        {
          type: 'sendMessage',
          chatId: order.buyerId,
          parseMode: 'HTML',
          text: [
            '❌ <b>پرداخت شما رد شد!</b>',
            '━━━━━━━━━━━━━━━━━━━━',
            `💎 بسته: <b>${formatNumber(order.diamonds)} الماس</b> (${escapeHtml(order.countryName)})`,
            'برای بررسی و پیگیری با پشتیبانی ارتباط بگیرید:',
          ].join('\n'),
          replyMarkup: supportMarkup,
        },
      ];

      if (country && country.groupId !== null) {
        out.push({
          type: 'sendMessage',
          chatId: country.groupId,
          parseMode: 'HTML',
          text: [
            '❌ <b>درخواست خرید الماس رد شد!</b>',
            '━━━━━━━━━━━━━━━━━━━━',
            `👑 <b>لیدر:</b> <b>${escapeHtml(order.buyerName)}</b>`,
            `💎 <b>سفارش:</b> <b>${formatNumber(order.diamonds)} الماس</b>`,
            'این واریزی توسط ادمین تایید نشد. لطفاً با پشتیبانی ارتباط برقرار کنید:',
          ].join('\n'),
          replyMarkup: supportMarkup,
        });
      }

      return out;
    }
  }

  const handleCustomEmojiCallback = (
    mode: 'own' | 'adm',
    subParts: string[],
  ): BotAction[] => {
    const subCmd = subParts[0] ?? '';
    const access = canAccessCustomEmojiMenu(db, from.id);
    if (!access.allowed) {
      const sKey = `${chatId}:${from.id}`;
      const existingSess = db.sessions[sKey];
      if (
        existingSess?.action === 'awaiting_custom_emoji_value' ||
        existingSess?.action === 'awaiting_custom_emoji_pair'
      ) {
        delete db.sessions[sKey];
        saveDatabase(db);
      }
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: access.reason || '⛔ دسترسی غیرمجاز',
        showAlert: true,
      }];
    }

    const parseTabPage = (partsArr: string[], startIdx: number): { tab: EmojiPanelTab; page: number } => {
      const a = partsArr[startIdx];
      const b = partsArr[startIdx + 1];
      if (a === 'u' || a === 'f' || a === 'c' || a === 'ui' || a === 'flags' || a === 'custom') {
        return { tab: normalizeEmojiTab(a), page: Math.max(0, Number(b ?? 0) || 0) };
      }
      return { tab: 'u', page: Math.max(0, Number(a ?? 0) || 0) };
    };

    if (subCmd === 'emoji') {
      const { tab, page } = parseTabPage(subParts, 1);
      const sKey = `${chatId}:${from.id}`;
      const existingSess = db.sessions[sKey];
      if (
        existingSess?.action === 'awaiting_custom_emoji_value' ||
        existingSess?.action === 'awaiting_custom_emoji_pair'
      ) {
        delete db.sessions[sKey];
        saveDatabase(db);
      }
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCustomEmojiPanelText(db, mode, page, tab),
          replyMarkup: buildCustomEmojiPanelKeyboard(db, mode, page, tab),
        },
      ];
    }

    if (subCmd === 'emoji_master') {
      if (!isOwner(from.id) || mode !== 'own') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ فعال یا غیرفعال کردن نمایش کلی ایموجی‌های پرمیوم فقط مخصوص مالک است.',
          showAlert: true,
        }];
      }
      const { tab, page } = parseTabPage(subParts, 1);
      const nextEnabled = !Boolean(db.settings.customEmojisEnabled);
      db.settings.customEmojisEnabled = nextEnabled;
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: nextEnabled
            ? '🟢 نمایش ایموجی‌های پرمیوم در پیام‌ها و دکمه‌های ربات فعال شد!'
            : '⏸ نمایش پرمیوم موقتاً خاموش شد و به حالت دیفالت برگشت (آیدی‌های ثبت‌شده حفظ شدند).',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCustomEmojiPanelText(db, mode, page, tab),
          replyMarkup: buildCustomEmojiPanelKeyboard(db, mode, page, tab),
        },
      ];
    }

    if (subCmd === 'emoji_lock') {
      if (!isOwner(from.id) || mode !== 'own') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ قفل کردن یا باز کردن منوی ایموجی فقط مخصوص مالک ربات است.',
          showAlert: true,
        }];
      }
      const { tab, page } = parseTabPage(subParts, 1);
      const nextLocked = !db.settings.customEmojiMenuLocked;
      db.settings.customEmojiMenuLocked = nextLocked;
      if (nextLocked) {
        // Clear any open Admin custom-emoji input sessions immediately upon locking
        for (const [k, s] of Object.entries(db.sessions)) {
          if (
            s.action === 'awaiting_custom_emoji_value' ||
            s.action === 'awaiting_custom_emoji_pair'
          ) {
            const uidStr = k.split(':')[1];
            const uidNum = Number(uidStr);
            if (!isOwner(uidNum)) {
              delete db.sessions[k];
            }
          }
        }
      }
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: nextLocked
            ? '🔒 منوی ایموجی‌های پرمیوم برای ادمین‌ها قفل شد! فقط مالک می‌تواند تغییر دهد.'
            : '🔓 قفل منوی ایموجی برداشته شد! ادمین‌ها اکنون می‌توانند ایموجی‌ها را ویرایش کنند.',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCustomEmojiPanelText(db, mode, page, tab),
          replyMarkup: buildCustomEmojiPanelKeyboard(db, mode, page, tab),
        },
      ];
    }

    if (subCmd === 'emoji_btn_toggle') {
      const { tab, page } = parseTabPage(subParts, 1);
      const nextBtn = !(db.settings.customEmojiButtonsEnabled !== false);
      db.settings.customEmojiButtonsEnabled = nextBtn;
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: nextBtn
            ? '🔘 آیکون ایموجی پرمیوم روی دکمه‌ها فعال شد.'
            : '⚪ آیکون ایموجی پرمیوم روی دکمه‌ها غیرفعال شد (فقط متن پیام‌ها).',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCustomEmojiPanelText(db, mode, page, tab),
          replyMarkup: buildCustomEmojiPanelKeyboard(db, mode, page, tab),
        },
      ];
    }

    if (subCmd === 'emoji_add') {
      const { tab, page } = parseTabPage(subParts, 1);
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_custom_emoji_pair',
        fieldPath: `${mode}:${tab}:${page}`,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'sendMessage',
          chatId,
          parseMode: 'HTML',
          text: [
            '➕ <b>افزودن یا جایگزینی ایموجی پرمیوم دلخواه</b>',
            '━━━━━━━━━━━━━━━━━━━━',
            '• اگر می‌خواهید همان ایموجی با نسخه پرمیوم خودش جایگزین شود، کافیست <b>خود ایموجی پرمیوم</b> را مستقیماً بفرستید.',
            '• اگر می‌خواهید ایموجی متنی (یا پرچم) دیگری را به یک ایموجی پرمیوم وصل کنید، به این صورت بفرستید:\n<code>🔥</code> + فاصله + <b>ایموجی پرمیوم</b> (یا <code>🇮🇷 5368324170671202286</code>)',
          ].join('\n'),
          replyMarkup: [[{ text: '❌ انصراف', callback_data: `${mode}:emoji:${tab}:${page}` }]],
        },
      ];
    }

    if (subCmd === 'emj_s') {
      const emoji = decodeEmojiHex(subParts[1] ?? '');
      const { tab, page } = parseTabPage(subParts, 2);
      if (!emoji) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ ایموجی نامعتبر است.', showAlert: true }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_custom_emoji_value',
        customEmojiTarget: emoji,
        fieldPath: `${mode}:${tab}:${page}`,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCustomEmojiItemText(db, emoji),
          replyMarkup: buildCustomEmojiItemKeyboard(db, emoji, mode, page, tab),
        },
      ];
    }

    if (subCmd === 'emj_d') {
      const emoji = decodeEmojiHex(subParts[1] ?? '');
      const { tab, page } = parseTabPage(subParts, 2);
      if (!emoji) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ ایموجی نامعتبر است.', showAlert: true }];
      }
      if (db.settings.customEmojiMap) {
        delete db.settings.customEmojiMap[emoji];
      }
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `🗑 ایموجی ${emoji} به حالت عادی بازگردانده شد.`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCustomEmojiPanelText(db, mode, page, tab),
          replyMarkup: buildCustomEmojiPanelKeyboard(db, mode, page, tab),
        },
      ];
    }

    if (subCmd === 'emoji_reset_all') {
      const { tab, page } = parseTabPage(subParts, 1);
      db.settings.customEmojiMap = {};
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '🧹 تمام ایموجی‌های پرمیوم پاک و به حالت عادی بازگشتند.',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCustomEmojiPanelText(db, mode, page, tab),
          replyMarkup: buildCustomEmojiPanelKeyboard(db, mode, page, tab),
        },
      ];
    }

    return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ دستور نامعتبر است.', showAlert: true }];
  };

  const handleAttackControlCallback = (
    mode: 'own' | 'adm',
    subCmd: string,
  ): BotAction[] => {
    if (subCmd === 'war_ctrl') {
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildAttackControlText(db),
          replyMarkup: buildAttackControlKeyboard(db, mode),
        },
      ];
    }
    if (subCmd === 'toggle_ground') {
      const next = !isGroundCampaignEnabled(db);
      db.settings.groundCampaignsEnabled = next;
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: next
            ? '🟢 لشکرکشی و جنگ زمینی باز (فعال) شد!'
            : '🔒 لشکرکشی بسته شد! از این لحظه هیچ کشوری امکان لشکرکشی ندارد.',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildAttackControlText(db),
          replyMarkup: buildAttackControlKeyboard(db, mode),
        },
      ];
    }
    if (subCmd === 'toggle_missile') {
      const next = !isMissileAttackEnabled(db);
      db.settings.missileAttacksEnabled = next;
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: next
            ? '🟢 حمله موشکی باز (فعال) شد!'
            : '🔒 حمله موشکی بسته شد! از این لحظه هیچ کشوری امکان شلیک موشک ندارد.',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildAttackControlText(db),
          replyMarkup: buildAttackControlKeyboard(db, mode),
        },
      ];
    }
    if (subCmd === 'war_all_toggle') {
      const bothOn = isGroundCampaignEnabled(db) && isMissileAttackEnabled(db);
      const next = !bothOn;
      db.settings.groundCampaignsEnabled = next;
      db.settings.missileAttacksEnabled = next;
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: next
            ? '🟢 هر دو بخش لشکرکشی و حمله موشکی باز (فعال) شدند!'
            : '🔒 هر دو بخش لشکرکشی و حمله موشکی بسته شدند! هیچ کشوری نمی‌تواند حمله کند.',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildAttackControlText(db),
          replyMarkup: buildAttackControlKeyboard(db, mode),
        },
      ];
    }
    return [{ type: 'answerCallbackQuery', callbackQueryId: query.id }];
  };

  // Admin Option 9 callback
  if (data.startsWith('adm:')) {
    if (!isAdmin(db, from.id) && !isOwner(from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ دسترسی غیرمجاز',
        showAlert: true,
      }];
    }

    const admParts = data.split(':');
    const admCmd = admParts[1] ?? '';
    if (admCmd.startsWith('emoji') || admCmd.startsWith('emj_')) {
      return handleCustomEmojiCallback('adm', admParts.slice(1));
    }
    if (
      admCmd === 'war_ctrl' ||
      admCmd === 'toggle_ground' ||
      admCmd === 'toggle_missile' ||
      admCmd === 'war_all_toggle'
    ) {
      return handleAttackControlCallback('adm', admCmd);
    }

    if (data.startsWith('adm:close:')) {
      const ownerId = Number(data.split(':')[2]);
      if (Number.isFinite(ownerId) && from.id !== ownerId) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ این پنل متعلق به شما نیست!',
          showAlert: true,
        }];
      }
      delete db.sessions[`${chatId}:${from.id}`];
      scheduleClosedPanelDeletion(db, chatId, messageId);
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '🔒 پنل بسته شد.' });
      if (messageId) {
        actions.push({
          type: query.message?.hasPhoto ? 'editMessageCaption' : 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildPanelClosedText(true),
          replyMarkup: [],
          trackPanel: { ownerUserId: from.id, clear: true },
        });
      }
      return actions;
    }

    actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });

    if (data === 'adm:bans') {
      const bannedList = Object.values(db.bannedUsers);
      const listText =
        bannedList.length > 0
          ? bannedList
              .map((b) => `• ${escapeHtml(b.fullName || 'کاربر')} (<code>${b.userId}</code>) — ${escapeHtml(b.reason)}`)
              .join('\n')
          : 'هیچ کاربری در لیست بن نیست.';
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🚫 <b>مدیریت بن و آنبن کاربران</b>\n━━━━━━━━━━━━━━━━━━━━\n${listText}`,
        replyMarkup: [
          [
            { text: '➕ بن کردن کاربر', callback_data: 'adm:ban_prompt' },
            { text: '✅ آنبن کردن کاربر', callback_data: 'adm:unban_prompt' },
          ],
          [{ text: '🔙 بازگشت', callback_data: 'adm:home' }],
        ],
      });
      return actions;
    }
    if (data === 'adm:ban_prompt' || data === 'adm:unban_prompt') {
      const isBan = data === 'adm:ban_prompt';
      db.sessions[`${chatId}:${from.id}`] = {
        action: isBan ? 'awaiting_ban_user' : 'awaiting_unban_user',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: isBan
          ? '🚫 <b>بن کردن کاربر</b>\n━━━━━━━━━━━━━━━━━━━━\nآیدی عددی کاربر مورد نظر را ارسال کنید (اختیاری: آیدی + فاصله + دلیل):'
          : '✅ <b>خارج کردن کاربر از بن</b>\n━━━━━━━━━━━━━━━━━━━━\nآیدی عددی کاربر مورد نظر را ارسال کنید:',
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'adm:cancel_step' }]],
      });
      return actions;
    }
    if (data === 'adm:cancel_step') {
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `❌ <b>عملیات لغو شد.</b>\n━━━━━━━━━━━━━━━━━━━━\n🛡 <b>پنل مدیریت ادمین</b>\n👤 <b>ادمین:</b> <b>${escapeHtml(getFullName(from))}</b>`,
        replyMarkup: buildAdminPanelKeyboard(from.id, db),
      });
      return actions;
    }
    if (data === 'adm:home') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🛡 <b>پنل مدیریت ادمین</b>\n━━━━━━━━━━━━━━━━━━━━\n👤 <b>ادمین:</b> <b>${escapeHtml(getFullName(from))}</b>`,
        replyMarkup: buildAdminPanelKeyboard(from.id, db),
      });
      return actions;
    }
  }

  // Upgrade Cost & Product Configuration callbacks (Admin & Owner)
  if (data.startsWith('upgedit:')) {
    if (!isAdmin(db, from.id) && !isOwner(from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ فقط ادمین‌ها و مالکان ربات مجاز به تغییر هزینه‌های ارتقا هستند!',
        showAlert: true,
      }];
    }

    const parts = data.split(':');
    const cmd = parts[1];
    const ownerId = Number(parts[2]);

    if (Number.isFinite(ownerId) && from.id !== ownerId) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این پنل متعلق به شما نیست!',
        showAlert: true,
      }];
    }

    const isGroupChat = query.message?.chat.type === 'group' || query.message?.chat.type === 'supergroup';
    const backRoot = isGroupChat ? `grp:${from.id}:home` : 'own:home';

    actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });

    if (cmd === 'list') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeConfigHubText(db),
        replyMarkup: buildUpgradeConfigHubKeyboard(from.id, backRoot, isGroupChat ? 'grp' : 'own'),
      });
      return actions;
    }

    if (cmd === 'cat') {
      const rawCat = parts[3];
      const category: UpgradeCategory =
        rawCat === 'military'
          ? 'military'
          : rawCat === 'defense'
            ? 'defense'
            : rawCat === 'missiles'
              ? 'missiles'
              : 'resources';
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeConfigListText(db, category),
        replyMarkup: buildUpgradeConfigListKeyboard(db, from.id, category),
      });
      return actions;
    }

    if (cmd === 'item') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      if (!recipe) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeRecipeEditText(recipe),
        replyMarkup: buildUpgradeRecipeEditKeyboard(recipe, from.id),
      });
      return actions;
    }

    if (cmd === 'edit_gain') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      if (!recipe) return actions;
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_upgrade_gain_amount',
        upgradeId,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: `🎁 <b>مقدار جدید افزایش (پاداش) برای ${escapeHtml(recipe.label)} را وارد کنید (فعلی: ${formatNumber(recipe.gainAmount)}):</b>`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'edit_amt') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const costIdx = Number(parts[4]);
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      if (!recipe || !recipe.costs[costIdx]) return actions;
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_upgrade_cost_amount',
        upgradeId,
        costIndex: costIdx,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: `✏️ <b>مقدار عددی جدید برای شرط ${costIdx + 1} (${RESOURCE_LABELS[recipe.costs[costIdx].resource]}) در ارتقای ${escapeHtml(recipe.label)} را وارد کنید</b> (فعلی: <code>${formatNumber(recipe.costs[costIdx].amount)}</code>):`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'pick_res') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const costIdx = Number(parts[4]);
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      if (!recipe || !recipe.costs[costIdx]) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🔄 <b>انتخاب محصول جدید برای شرط ${costIdx + 1} در ارتقای ${escapeHtml(recipe.label)}</b>\nمحصول فعلی: <b>${RESOURCE_LABELS[recipe.costs[costIdx].resource]}</b>`,
        replyMarkup: buildResourcePickerKeyboard(from.id, upgradeId, costIdx),
      });
      return actions;
    }

    if (cmd === 'set_res') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const costIdx = Number(parts[4]);
      const resKey = parts[5] as UpgradeResourceKey;
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      if (!recipe || !recipe.costs[costIdx] || !RESOURCE_LABELS[resKey]) return actions;
      recipe.costs[costIdx].resource = resKey;
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `✅ <b>محصول شرط ${costIdx + 1} به ${RESOURCE_LABELS[resKey]} تغییر یافت!</b>\n\n${buildUpgradeRecipeEditText(recipe)}`,
        replyMarkup: buildUpgradeRecipeEditKeyboard(recipe, from.id),
      });
      return actions;
    }

    if (cmd === 'toggle_cost') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const costIdx = Number(parts[4]);
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      if (!recipe || !recipe.costs[costIdx]) return actions;
      const currentlyActive = recipe.costs[costIdx].enabled !== false;
      if (currentlyActive) {
        const activeCount = recipe.costs.filter((c) => c.enabled !== false).length;
        if (activeCount <= 1) {
          return [{
            type: 'answerCallbackQuery',
            callbackQueryId: query.id,
            text: '⛔ حداقل یک شرط باید فعال بماند!',
            showAlert: true,
          }];
        }
      }
      recipe.costs[costIdx].enabled = !currentlyActive;
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeRecipeEditText(recipe),
        replyMarkup: buildUpgradeRecipeEditKeyboard(recipe, from.id),
      });
      return actions;
    }

    if (cmd === 'add_cost') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      if (!recipe || recipe.costs.length >= 4) return actions;
      recipe.costs.push({ resource: 'treasury', amount: 10000, enabled: true });
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeRecipeEditText(recipe),
        replyMarkup: buildUpgradeRecipeEditKeyboard(recipe, from.id),
      });
      return actions;
    }

    if (cmd === 'del_cost') {
      const upgradeId = parts[3] as UpgradeTargetKey;
      const recipe = db.upgradeRecipes.find((r) => r.id === upgradeId);
      if (!recipe || recipe.costs.length <= 1) return actions;
      recipe.costs.pop();
      if (!recipe.costs.some((c) => c.enabled !== false)) {
        recipe.costs[0].enabled = true;
      }
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeRecipeEditText(recipe),
        replyMarkup: buildUpgradeRecipeEditKeyboard(recipe, from.id),
      });
      return actions;
    }
  }

  // Free Market & Resource Rates Configuration callbacks (Owner ONLY)
  if (data.startsWith('mktedit:')) {
    if (!isOwner(from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ تنظیم قیمت‌ها، موجودی و کالاهای بازار آزاد فقط مخصوص مالک ربات است!',
        showAlert: true,
      }];
    }

    const parts = data.split(':');
    const cmd = parts[1];
    const ownerId = Number(parts[2]);

    if (Number.isFinite(ownerId) && ownerId > 0 && from.id !== ownerId) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این پنل متعلق به شما نیست!',
        showAlert: true,
      }];
    }

    const isGroupChat = query.message?.chat.type === 'group' || query.message?.chat.type === 'supergroup';
    const lastPart = parts[parts.length - 1];
    const backMode: 'own' | 'grp' = lastPart === 'grp' || isGroupChat ? 'grp' : 'own';

    if (cmd === 'list') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMarketConfigListText(db),
        replyMarkup: buildMarketConfigListKeyboard(db, from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'bot_suggest') {
      const suggestion = generateBotMarketSuggestion(db);
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildBotMarketSuggestionText(suggestion),
        replyMarkup: buildBotMarketSuggestionKeyboard(from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'bot_apply') {
      const applied = applyBotMarketSuggestion(db);
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ ${applied.headline} با موفقیت در بازار آزاد و نرخ منابع اعمال شد!`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `✅ <b>پیشنهاد بات با موفقیت روی کل بازار اعمال شد!</b>\n\n${buildMarketConfigListText(db)}`,
          replyMarkup: buildMarketConfigListKeyboard(db, from.id, backMode),
        },
      ];
    }

    if (cmd === 'add_item') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_market_add_item',
        fieldPath: backMode,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: [
          '➕ <b>افزودن کالای جدید به بازار آزاد</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          'مشخصات کالا را با فرمت زیر ارسال کنید:',
          '<code>نام کالا | منبع_هدف | قیمت_واحد_خرید | قیمت_واحد_فروش | موجودی_روزانه</code>',
          '',
          'مثال: <code>⛽️ بنزین ویژه | gasoline | 3000 | 2400 | 50000</code>',
          'منابع مجاز: <code>food, treasury, workforce, iron, steel, gasoline, diesel, uranium, diamonds</code>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'set_reset_time') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_market_reset_time',
        fieldPath: backMode,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: `⏰ <b>تنظیم ساعت ریست روزانه موجودی بازار آزاد</b>\nساعت فعلی: <b>${escapeHtml(db.settings.marketResetTime || '00:00')}</b> (تهران)\n\nساعت جدید را به فرمت 24 ساعته وارد کنید (مثال: <code>00:00</code> یا <code>06:00</code>):`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'reset_all_inv') {
      for (const mItem of db.marketItems) {
        const before = getMarketItemDailyRemaining(mItem);
        const limit = getMarketItemDailyLimit(mItem);
        mItem.dailyRemaining = limit;
        mItem.dailySold = 0;
        recordMarketTransaction(db, {
          itemId: mItem.id,
          itemLabel: mItem.label,
          type: 'owner_reset',
          userId: from.id,
          quantity: limit,
          remainingBefore: before,
          remainingAfter: limit,
          note: 'ریست دستی کل بازار توسط مالک',
        });
      }
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '✅ موجودی روزانه تمام کالاهای بازار آزاد ریست شد!', showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `🔄 <b>موجودی روزانه کل بازار با موفقیت ریست شد.</b>\n\n${buildMarketConfigListText(db)}`,
          replyMarkup: buildMarketConfigListKeyboard(db, from.id, backMode),
        },
      ];
    }

    if (cmd === 'history') {
      const logs = (db.marketTransactions ?? []).slice(0, 15);
      const txLines =
        logs.length > 0
          ? logs.map((tx, idx) => {
              const typeBadge =
                tx.type === 'buy'
                  ? '🛒 خرید'
                  : tx.type === 'sell'
                    ? '💰 فروش'
                    : tx.type === 'daily_reset'
                      ? '🔄 ریست روزانه'
                      : tx.type === 'owner_reset'
                        ? '🔄 ریست مالک'
                        : '🔧 تعدیل مالک';
              const actor = tx.countryName ? ` | 🏳️ ${escapeHtml(tx.countryName)}` : '';
              const remStr =
                tx.remainingAfter !== undefined ? ` | باقی‌مانده: <code>${formatNumber(tx.remainingAfter)}</code>` : '';
              return `${idx + 1}. <b>${typeBadge}</b> — ${escapeHtml(tx.itemLabel)} (${formatNumber(tx.quantity)} واحد)${actor}${remStr}`;
            })
          : ['<i>هنوز هیچ تراکنشی در بازار آزاد ثبت نشده است.</i>'];
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: ['📜 <b>تاریخچه اخیر تراکنش‌ها و موجودی بازار آزاد</b>', '━━━━━━━━━━━━━━━━━━━━', ...txLines].join('\n'),
        replyMarkup: [[{ text: '🔙 بازگشت به مدیریت بازار', callback_data: `mktedit:list:${from.id}:${backMode}` }]],
      });
      return actions;
    }

    if (cmd === 'item') {
      const itemId = parts[3];
      const item = db.marketItems.find((m) => m.id === itemId);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      if (!item) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMarketItemEditText(item),
        replyMarkup: buildMarketItemEditKeyboard(item, from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'toggle_enabled') {
      const itemId = parts[3];
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item) return actions;
      item.enabled = !isMarketItemEnabled(item);
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: item.enabled ? '🟢 کالا فعال شد.' : '⛔ کالا غیرفعال شد.' },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildMarketItemEditText(item),
          replyMarkup: buildMarketItemEditKeyboard(item, from.id, backMode),
        },
      ];
    }

    if (cmd === 'reset_item_inv') {
      const itemId = parts[3];
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item) return actions;
      const before = getMarketItemDailyRemaining(item);
      const limit = getMarketItemDailyLimit(item);
      item.dailyRemaining = limit;
      item.dailySold = 0;
      recordMarketTransaction(db, {
        itemId: item.id,
        itemLabel: item.label,
        type: 'owner_reset',
        userId: from.id,
        quantity: limit,
        remainingBefore: before,
        remainingAfter: limit,
        note: 'ریست دستی کالا توسط مالک',
      });
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: `🔄 موجودی ${item.label} به ${formatNumber(limit)} واحد ریست شد!`, showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildMarketItemEditText(item),
          replyMarkup: buildMarketItemEditKeyboard(item, from.id, backMode),
        },
      ];
    }

    if (cmd === 'daily_limit' || cmd === 'adj_stock' || cmd === 'edit_unit_buy' || cmd === 'edit_unit_sell') {
      const itemId = parts[3];
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item) return actions;
      const actMap = {
        daily_limit: 'awaiting_market_daily_limit',
        adj_stock: 'awaiting_market_adjust_inventory',
        edit_unit_buy: 'awaiting_market_unit_buy_price',
        edit_unit_sell: 'awaiting_market_unit_sell_price',
      } as const;
      db.sessions[`${chatId}:${from.id}`] = {
        action: actMap[cmd],
        marketItemId: item.id,
        fieldPath: backMode,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const txtMap = {
        daily_limit: `📦 <b>سقف موجودی روزانه جدید برای ${escapeHtml(item.label)}</b> را وارد کنید (فعلی: <b>${formatNumber(getMarketItemDailyLimit(item))}</b>):`,
        adj_stock: `🔧 <b>تنظیم یا تعدیل موجودی باقی‌مانده ${escapeHtml(item.label)}</b>\nموجودی فعلی: <b>${formatNumber(getMarketItemDailyRemaining(item))}</b> واحد\n\nعدد دقیق (مثلاً <code>50000</code>) یا مقدار افزایش/کاهش (مثلاً <code>+10000</code> یا <code>-5000</code>) را ارسال کنید:`,
        edit_unit_buy: `🏷 <b>قیمت واحد خرید جدید برای ${escapeHtml(item.label)}</b> را وارد کنید (قیمت هر ۱ واحد فعلی: <b>${formatMarketRateNumber(getMarketUnitBuyRates(item)[0]?.unitRate ?? 0)}</b>):`,
        edit_unit_sell: `💰 <b>قیمت واحد فروش جدید برای ${escapeHtml(item.label)}</b> را وارد کنید (قیمت هر ۱ واحد فعلی: <b>${formatMarketRateNumber(getMarketUnitSellRate(item).unitRate)}</b>):`,
      } as const;
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: txtMap[cmd],
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'set_trend') {
      const itemId = parts[3];
      const pct = Number(parts[4]);
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item || !Number.isFinite(pct)) return actions;
      item.trendPercent = clampTrendPercent(pct);
      item.lastSuggestionNote = undefined;
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ نرخ ${item.label} روی ${formatTrendBadge(item.trendPercent)} تنظیم شد.`,
          showAlert: false,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildMarketItemEditText(item),
          replyMarkup: buildMarketItemEditKeyboard(item, from.id, backMode),
        },
      ];
    }

    if (cmd === 'trend_prompt' || cmd === 'edit_pack' || cmd === 'edit_sell') {
      const itemId = parts[3];
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item) return actions;
      const actionMap = {
        trend_prompt: 'awaiting_market_trend_percent',
        edit_pack: 'awaiting_market_pack_size',
        edit_sell: 'awaiting_market_sell_price',
      } as const;
      db.sessions[`${chatId}:${from.id}`] = {
        action: actionMap[cmd],
        marketItemId: item.id,
        fieldPath: backMode,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const promptText =
        cmd === 'trend_prompt'
          ? `📊 <b>درصد جدید صعود یا نزول برای ${escapeHtml(item.label)} را وارد کنید</b> (مثال: <code>25</code> برای +25% صعودی یا <code>-20</code> برای -20% نزولی):`
          : cmd === 'edit_pack'
            ? `📦 <b>تعداد واحد جدید در هر بسته برای ${escapeHtml(item.label)} را وارد کنید</b> (فعلی: <b>${formatNumber(item.packSize)}</b>):`
            : `💰 <b>قیمت پایه فروش جدید هر بسته ${escapeHtml(item.label)} را وارد کنید</b> (فعلی: <b>${formatNumber(item.sellPrice)}</b>):`;
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: promptText,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'pick_sell_res') {
      const itemId = parts[3];
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item) return actions;
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🔄 <b>انتخاب محصول/ارز دریافتی هنگام فروش ${escapeHtml(item.label)}</b>\nفعلی: <b>${RESOURCE_LABELS[item.sellResource ?? 'treasury']}</b>`,
        replyMarkup: buildMarketResourcePickerKeyboard({
          ownerId: from.id,
          itemId: item.id,
          kind: 'sell',
          costIdx: 0,
          backMode,
        }),
      });
      return actions;
    }

    if (cmd === 'set_sell_res') {
      const itemId = parts[3];
      const resKey = parts[4] as UpgradeResourceKey;
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item || !RESOURCE_LABELS[resKey]) return actions;
      item.sellResource = resKey;
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMarketItemEditText(item),
        replyMarkup: buildMarketItemEditKeyboard(item, from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'toggle_cost') {
      const itemId = parts[3];
      const costIdx = Number(parts[4]);
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item || !item.buyCosts[costIdx]) return actions;
      const curActive = item.buyCosts[costIdx].enabled !== false;
      if (curActive && item.buyCosts.filter((c) => c.enabled !== false).length <= 1) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ حداقل یک شرط خرید باید فعال بماند!',
          showAlert: true,
        }];
      }
      item.buyCosts[costIdx].enabled = !curActive;
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMarketItemEditText(item),
        replyMarkup: buildMarketItemEditKeyboard(item, from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'edit_amt') {
      const itemId = parts[3];
      const costIdx = Number(parts[4]);
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item || !item.buyCosts[costIdx]) return actions;
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_market_buy_amount',
        marketItemId: item.id,
        costIndex: costIdx,
        fieldPath: backMode,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: `✏️ <b>مقدار جدید شرط خرید ${costIdx + 1} (${RESOURCE_LABELS[item.buyCosts[costIdx].resource]}) برای بسته ${escapeHtml(item.label)} را وارد کنید</b> (فعلی: <b>${formatNumber(item.buyCosts[costIdx].amount)}</b>):`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'pick_buy_res') {
      const itemId = parts[3];
      const costIdx = Number(parts[4]);
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item || !item.buyCosts[costIdx]) return actions;
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🔄 <b>انتخاب محصول جدید برای شرط خرید ${costIdx + 1} در ${escapeHtml(item.label)}</b>\nمحصول فعلی: <b>${RESOURCE_LABELS[item.buyCosts[costIdx].resource]}</b>`,
        replyMarkup: buildMarketResourcePickerKeyboard({
          ownerId: from.id,
          itemId: item.id,
          kind: 'buy',
          costIdx,
          backMode,
        }),
      });
      return actions;
    }

    if (cmd === 'set_buy_res') {
      const itemId = parts[3];
      const costIdx = Number(parts[4]);
      const resKey = parts[5] as UpgradeResourceKey;
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item || !item.buyCosts[costIdx] || !RESOURCE_LABELS[resKey]) return actions;
      item.buyCosts[costIdx].resource = resKey;
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMarketItemEditText(item),
        replyMarkup: buildMarketItemEditKeyboard(item, from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'add_cost') {
      const itemId = parts[3];
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item || item.buyCosts.length >= 4) return actions;
      item.buyCosts.push({ resource: 'workforce', amount: 50, enabled: true });
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMarketItemEditText(item),
        replyMarkup: buildMarketItemEditKeyboard(item, from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'del_cost') {
      const itemId = parts[3];
      const item = db.marketItems.find((m) => m.id === itemId);
      if (!item || item.buyCosts.length <= 1) return actions;
      item.buyCosts.pop();
      if (!item.buyCosts.some((c) => c.enabled !== false)) {
        item.buyCosts[0].enabled = true;
      }
      saveDatabase(db);
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMarketItemEditText(item),
        replyMarkup: buildMarketItemEditKeyboard(item, from.id, backMode),
      });
      return actions;
    }
  }

  // Missile Power Configuration callbacks (Owner ONLY for global game settings)
  if (data.startsWith('mslpwr:')) {
    if (!isOwner(from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ تغییر تنظیمات جهانی موشک‌ها و پدافند فقط مخصوص مالک ربات است!',
        showAlert: true,
      }];
    }

    const parts = data.split(':');
    const cmd = parts[1];
    const ownerId = Number(parts[2]);

    if (Number.isFinite(ownerId) && ownerId > 0 && from.id !== ownerId) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این پنل متعلق به شما نیست!',
        showAlert: true,
      }];
    }

    const isGroupChat = query.message?.chat.type === 'group' || query.message?.chat.type === 'supergroup';
    actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });

    if (cmd === 'list') {
      const backMode: 'own' | 'grp' = parts[3] === 'grp' || isGroupChat ? 'grp' : 'own';
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMissilePowerListText(db),
        replyMarkup: buildMissilePowerListKeyboard(db, from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'item') {
      const mKey = parts[3];
      const backMode: 'own' | 'grp' = parts[4] === 'grp' || isGroupChat ? 'grp' : 'own';
      if (!isMissilePowerKey(mKey)) return actions;
      const power = getMissilePower(db, mKey);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMissilePowerDetailText(power),
        replyMarkup: buildMissilePowerDetailKeyboard(power, from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'edit_int' || cmd === 'edit_pop_pct' || cmd === 'edit_trs_pct' || cmd === 'edit_pop' || cmd === 'edit_trs') {
      const mKey = parts[3];
      const backMode: 'own' | 'grp' = parts[4] === 'grp' || isGroupChat ? 'grp' : 'own';
      if (!isMissilePowerKey(mKey)) return actions;
      const power = getMissilePower(db, mKey);
      const nextAct: UserSession['action'] =
        cmd === 'edit_int'
          ? 'awaiting_missile_power_interception'
          : cmd === 'edit_pop_pct' || cmd === 'edit_pop'
            ? 'awaiting_missile_power_pop_pct'
            : 'awaiting_missile_power_trs_pct';
      db.sessions[`${chatId}:${from.id}`] = {
        action: nextAct,
        missileKey: mKey,
        fieldPath: backMode,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const promptMsg =
        cmd === 'edit_int'
          ? `🎯 <b>درصد احتمال رهگیری اختصاصی برای ${escapeHtml(power.label)} (۰ تا ۱۰۰) را وارد کنید</b> (فعلی: <b>${power.interceptionProbability}%</b>):`
          : cmd === 'edit_pop_pct' || cmd === 'edit_pop'
            ? `👥 <b>درصد تلفات جمعیت شهر (۰ تا ۱۰۰٪) برای هر اصابت ${escapeHtml(power.label)} را وارد کنید</b> (فعلی: <b>${power.populationLossPercent}%</b>):`
            : `💰 <b>درصد خسارت خزانه کشور (۰ تا ۱۰۰٪) برای هر اصابت ${escapeHtml(power.label)} را وارد کنید</b> (فعلی: <b>${power.treasuryLossPercent}%</b>):`;
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: promptMsg,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'ncfg') {
      const backMode: 'own' | 'grp' = parts[3] === 'grp' || isGroupChat ? 'grp' : 'own';
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMissileNuclearConfigText(db),
        replyMarkup: buildMissileNuclearConfigKeyboard(from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'mcfg') {
      const fieldKey = parts[3];
      const backMode: 'own' | 'grp' = parts[4] === 'grp' || isGroupChat ? 'grp' : 'own';
      if (!fieldKey) return actions;
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_missile_cfg_value',
        fieldPath: `${backMode}:${fieldKey}`,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const hints: Record<string, string> = {
        maxInterceptionCap: '🛡 <b>سقف حداکثر احتمال رهگیری پدافند (۱۰ تا ۹۹٪) را وارد کنید:</b>',
        defenseStrengthWeight: '⚖️ <b>ضریب تاثیر قدرت پدافند هوایی (۰ تا ۲۰۰٪) را وارد کنید (پیش‌فرض ۱۰۰):</b>',
        nuclearPopulationLossPercent: '👥 <b>درصد تلفات جمعیت شهر در حمله هسته‌ای (۰ تا ۱۰۰) را وارد کنید:</b>',
        nuclearTreasuryLossPercent: '💰 <b>درصد خسارت خزانه در حمله هسته‌ای (۰ تا ۱۰۰) را وارد کنید:</b>',
        nuclearWelfarePenalty: '❤️ <b>میزان افت رفاه عمومی در حمله هسته‌ای (۰ تا ۱۰۰) را وارد کنید:</b>',
        reconstructionMoneyCost: '💵 <b>هزینه پول مورد نیاز برای بازسازی شهر تخریب‌شده را وارد کنید:</b>',
        reconstructionWorkforceCost: '👷 <b>نیروی کار مورد نیاز برای بازسازی شهر تخریب‌شده را وارد کنید:</b>',
        reconstructionDurationSeconds: '⏱ <b>مدت زمان بازسازی شهر (به ثانیه، حداقل ۵ ثانیه) را وارد کنید:</b>',
      };
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: hints[fieldKey] || `✏️ مقدار عددی جدید برای «<code>${escapeHtml(fieldKey)}</code>» را وارد کنید:`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }
  }

  // Foreign Base Capacity Settings callbacks (Owner ONLY)
  if (data.startsWith('fbasecfg:')) {
    if (!isOwner(from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ تغییر سقف ظرفیت پایگاه‌های خارجی فقط مخصوص مالک ربات است!',
        showAlert: true,
      }];
    }
    const parts = data.split(':');
    const cmd = parts[1];
    const fieldKey = parts[2];
    if (cmd === 'edit' && fieldKey) {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_base_limit_value',
        fieldPath: fieldKey,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const labelMap: Record<string, string> = {
        maxInfantry: '🪖 حداکثر ظرفیت پیاده‌نظام در هر پایگاه خارجی',
        maxMissiles: '🚀 حداکثر ظرفیت موشک مجاز در هر پایگاه خارجی',
        maxArmorAndVehicles: '🚜 حداکثر ظرفیت تجهیزات زرهی/زمینی/پدافند در هر پایگاه خارجی',
        maxAirUnits: '✈️ حداکثر ظرفیت واحدهای هوایی در هر پایگاه خارجی',
      };
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'sendMessage',
          chatId,
          parseMode: 'HTML',
          text: `✏️ مقدار جدید <b>${labelMap[fieldKey] ?? escapeHtml(fieldKey)}</b> را وارد کنید:`,
          replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
        },
      ];
    }
  }

  // Development & Role Admin Config Panel: devcfg:...
  if (data.startsWith('devcfg:')) {
    if (!isOwner(from.id) && !isAdmin(db, from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ تنظیمات توسعه و رول فقط در دسترس مالک و ادمین است.',
        showAlert: true,
      }];
    }
    const parts = data.split(':');
    const cmd = parts[1];
    const panelOwnerId = Number(parts[2]) || from.id;
    const isGroupChat = query.message?.chat.type === 'group' || query.message?.chat.type === 'supergroup';
    const backMode: 'own' | 'grp' =
      parts[parts.length - 1] === 'grp' || isGroupChat ? 'grp' : 'own';

    if (isGroupChat && from.id !== panelOwnerId) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این پنل متعلق به شما نیست!',
        showAlert: true,
      }];
    }

    if (cmd === 'open') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildDevConfigText(db),
        replyMarkup: buildDevConfigKeyboard(from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'breqs') {
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildBuildingTechReqsText(db),
        replyMarkup: buildBuildingTechReqsKeyboard(db, from.id, backMode),
      });
      return actions;
    }

    if (cmd === 'weights' || cmd === 'edit') {
      const fieldKey = cmd === 'weights' ? 'weights' : parts[3];
      if (!fieldKey) return actions;
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_dev_cfg_value',
        fieldPath: `${backMode}:${fieldKey}`,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const prompts: Record<string, string> = {
        techCostTable: '🔬 جدول هزینه پلکانی تکنولوژی را با کاما جدا شده ارسال کنید (مثال: <code>300000,600000,1000000,1500000,2000000</code>):',
        techExtraStepCost: '➕ هزینه افزایش هر پله بعد از پایان جدول تکنولوژی را وارد کنید:',
        buildingMaxLevel: '🔝 حداکثر لول مجاز ساختمان‌ها (۲ تا ۳۰) را وارد کنید:',
        securityWorkforceCost: '🛡 هزینه نیروی کار برای هر ارتقای امنیت را وارد کنید:',
        healthMoneyCost: '🏥 هزینه پول برای هر ارتقای بهداشت را وارد کنید:',
        unemploymentMoneyCost: '📉 هزینه پول برای کاهش بیکاری را وارد کنید:',
        unemploymentWorkforceCost: '👷 هزینه نیروی کار برای کاهش بیکاری را وارد کنید:',
        welfareMoneyCost: '❤️ هزینه پول برای اجرای طرح رفاه عمومی را وارد کنید:',
        welfareBaseGain: '🌟 سود پایه رفاه عمومی در هر سرمایه‌گذاری (۱ تا ۱۰۰) را وارد کنید:',
        welfarePenaltyOnAttack: '💥 میزان افت رفاه عمومی در زمان اصابت موشک یا نابودی تجارت (۰ تا ۵۰) را وارد کنید:',
        weights: '⚖️ ۳ عدد ضریب تاثیر «بهداشت امنیت بیکاری» بر رفاه را با فاصله وارد کنید (مثال: <code>1 1 1</code>):',
      };
      const promptText = fieldKey.startsWith('req_')
        ? `🏗 تکنولوژی مورد نیاز (۰ تا ۱۰۰) برای ارتقای ساختمان به <b>لول ${escapeHtml(fieldKey.slice(4))}</b> را وارد کنید:`
        : prompts[fieldKey] || `✏️ مقدار عددی جدید برای «<code>${escapeHtml(fieldKey)}</code>» را وارد کنید:`;
      actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });
      actions.push({
        type: 'sendMessage',
        chatId,
        replyToMessageId: isGroupChat ? messageId : undefined,
        parseMode: 'HTML',
        text: promptText,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: isGroupChat ? `grp:${from.id}:cancel_step` : 'own:cancel_step' }]],
      });
      return actions;
    }
  }

  // Owner Cyber Espionage Config Panel: cybercfg:...
  if (data.startsWith('cybercfg:')) {
    if (!isOwner(from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ تنظیمات مهندسی سایبری فقط مخصوص مالک ربات است.',
        showAlert: true,
      }];
    }
    const parts = data.split(':');
    const cmd = parts[1];
    const cfg = getCyberEspionageConfig(db);

    if (cmd === 'toggle_sys') {
      cfg.enabled = !cfg.enabled;
      db.settings.cyberEspionageConfig = normalizeCyberEspionageConfig(cfg);
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: cfg.enabled ? '🟢 سیستم مهندسی سایبری فعال شد.' : '🔴 سیستم مهندسی سایبری غیرفعال شد.',
          showAlert: false,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildOwnerCyberConfigText(db),
          replyMarkup: buildOwnerCyberConfigKeyboard(db),
        },
      ];
    }

    if (cmd === 'res') {
      const idx = Number(parts[2]);
      if (!Number.isInteger(idx) || !cfg.costs[idx]) return actions;
      const rows: InlineKeyboard = [];
      for (let i = 0; i < ALL_RESOURCE_KEYS.length; i += 2) {
        const pair = [ALL_RESOURCE_KEYS[i], ALL_RESOURCE_KEYS[i + 1]].filter(Boolean);
        rows.push(
          pair.map((rk) => ({
            text: RESOURCE_LABELS[rk],
            callback_data: `cybercfg:set_res:${idx}:${rk}`,
          })),
        );
      }
      rows.push([{ text: '🔙 بازگشت', callback_data: 'own:cyber_cfg' }]);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `🔄 <b>انتخاب منبع جدید برای شرط ${idx + 1} مهندسی سایبری:</b>`,
          replyMarkup: rows,
        },
      ];
    }

    if (cmd === 'set_res') {
      const idx = Number(parts[2]);
      const rk = parts[3] as UpgradeResourceKey;
      if (!Number.isInteger(idx) || !cfg.costs[idx] || !ALL_RESOURCE_KEYS.includes(rk)) return actions;
      cfg.costs[idx].resource = rk;
      db.settings.cyberEspionageConfig = normalizeCyberEspionageConfig(cfg);
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: `✅ منبع به ${RESOURCE_LABELS[rk]} تغییر یافت.` },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildOwnerCyberConfigText(db),
          replyMarkup: buildOwnerCyberConfigKeyboard(db),
        },
      ];
    }

    if (cmd === 'amt') {
      const idx = Number(parts[2]);
      if (!Number.isInteger(idx) || !cfg.costs[idx]) return actions;
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_cyber_cost_amt',
        fieldPath: String(idx),
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'sendMessage',
          chatId,
          parseMode: 'HTML',
          text: `✏️ <b>مقدار جدید برای ${escapeHtml(formatResourceNameAmountEmoji(cfg.costs[idx].resource, cfg.costs[idx].amount))} را ارسال کنید:</b>`,
          replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
        },
      ];
    }

    if (cmd === 'del') {
      const idx = Number(parts[2]);
      if (!Number.isInteger(idx) || !cfg.costs[idx]) return actions;
      cfg.costs.splice(idx, 1);
      db.settings.cyberEspionageConfig = normalizeCyberEspionageConfig(cfg);
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '🗑 شرط منبع حذف شد.' },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildOwnerCyberConfigText(db),
          replyMarkup: buildOwnerCyberConfigKeyboard(db),
        },
      ];
    }

    if (cmd === 'add') {
      const rows: InlineKeyboard = [];
      for (let i = 0; i < ALL_RESOURCE_KEYS.length; i += 2) {
        const pair = [ALL_RESOURCE_KEYS[i], ALL_RESOURCE_KEYS[i + 1]].filter(Boolean);
        rows.push(
          pair.map((rk) => ({
            text: `➕ ${RESOURCE_LABELS[rk]}`,
            callback_data: `cybercfg:add_pick:${rk}`,
          })),
        );
      }
      rows.push([{ text: '🔙 بازگشت', callback_data: 'own:cyber_cfg' }]);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: '➕ <b>منبع جدید مورد نیاز برای خرید مهندسی سایبری را انتخاب کنید:</b>',
          replyMarkup: rows,
        },
      ];
    }

    if (cmd === 'add_pick') {
      const rk = parts[2] as UpgradeResourceKey;
      if (!ALL_RESOURCE_KEYS.includes(rk)) return actions;
      cfg.costs.push({ resource: rk, amount: 100, enabled: true });
      db.settings.cyberEspionageConfig = normalizeCyberEspionageConfig(cfg);
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: `✅ ${RESOURCE_LABELS[rk]} با مقدار ۱۰۰ اضافه شد.` },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildOwnerCyberConfigText(db),
          replyMarkup: buildOwnerCyberConfigKeyboard(db),
        },
      ];
    }

    return actions;
  }

  // Owner Panel callbacks
  if (data.startsWith('own:')) {
    if (!isOwner(from.id)) {
      return [{
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '⛔ این بخش فقط مخصوص مالکان ربات است.',
        showAlert: true,
      }];
    }

    const parts = data.split(':');
    const cmd = parts[1];

    // Toggle Superpower with popup ALERT
    if (cmd === 'ctoggle_super') {
      const country = db.countries.find((c) => c.id === parts[2]);
      if (!country) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: 'کشور یافت نشد.', showAlert: true }];
      }
      const nextSuper = !country.isSuperpower;
      const spRes = setCountrySuperpowerAtomic(country, nextSuper);
      const titleSyncAct = syncCountryGroupTitleAction(country);
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: spRes.isSuperpower
            ? `⭐ کشور ${country.name} به عنوان ابرقدرت تنظیم شد! (سقف اعزام پایگاه: ۲۵۰,۰۰۰ نیرو و استعمار فعال${spRes.bonusAppliedNow ? ' | پاداش دارایی ابرقدرت اعمال شد' : ''})`
            : `❌ وضعیت ابرقدرت از کشور ${country.name} برداشته شد و گزینه استعمار غیرفعال گردید${spRes.bonusRemovedNow ? ' (پاداش ابرقدرت به حالت عادی بازگشت).' : '.'}`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCountryManageText(country),
          replyMarkup: buildCountryManageKeyboard(country),
        },
        ...(titleSyncAct ? [titleSyncAct] : []),
      ];
    }

    // Cycle country power classification: Level 3 (100K) -> Level 2 (150K) -> Level 1 (200K) -> Level 3 (100K)
    if (cmd === 'ctoggle_lvl2') {
      const country = db.countries.find((c) => c.id === parts[2]);
      if (!country) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: 'کشور یافت نشد.', showAlert: true }];
      }
      const currentTier = getCountryPowerClassification(country).tier;
      const nextStatus =
        currentTier === 'level3'
          ? 'کشور سطح ۲'
          : currentTier === 'level2'
            ? 'کشور سطح ۱'
            : 'کشور سطح ۳';
      setCountrySuperpowerAtomic(country, false, nextStatus);
      const titleSyncAct = syncCountryGroupTitleAction(country);
      saveDatabase(db);
      const nextCls = getCountryPowerClassification(country);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `🔄 جایگاه کشور ${country.name} به «${nextCls.label}» (سقف اعزام پایگاه: ${formatNumber(nextCls.maxBaseDeployTroops)}) تغییر یافت.`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildCountryManageText(country),
          replyMarkup: buildCountryManageKeyboard(country),
        },
        ...(titleSyncAct ? [titleSyncAct] : []),
      ];
    }

    if (cmd && (cmd.startsWith('emoji') || cmd.startsWith('emj_'))) {
      return handleCustomEmojiCallback('own', parts.slice(1));
    }

    if (
      cmd === 'war_ctrl' ||
      cmd === 'toggle_ground' ||
      cmd === 'toggle_missile' ||
      cmd === 'war_all_toggle'
    ) {
      return handleAttackControlCallback('own', cmd);
    }

    if (cmd === 'pop_boost') {
      const page = Math.max(0, Number(parts[2] ?? 0) || 0);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildOwnerPopBoostDashboardText(db, page),
          replyMarkup: buildOwnerPopBoostDashboardKeyboard(db, page),
        },
      ];
    }

    if (cmd === 'pop_cfg_toggle') {
      const page = Math.max(0, Number(parts[2] ?? 0) || 0);
      const cfg = getPopulationBoostConfig(db);
      cfg.enabled = !cfg.enabled;
      db.settings.populationBoostConfig = cfg;
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: cfg.enabled
            ? '✅ قابلیت بالا بردن جمعیت برای رهبران در گروه فعال شد.'
            : '⏸ قابلیت بالا بردن جمعیت برای رهبران در گروه غیرفعال شد.',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildOwnerPopBoostDashboardText(db, page),
          replyMarkup: buildOwnerPopBoostDashboardKeyboard(db, page),
        },
      ];
    }

    if (cmd === 'pop_cfg') {
      const field = parts[2] ?? 'base';
      const page = Math.max(0, Number(parts[3] ?? 0) || 0);
      const cfg = getPopulationBoostConfig(db);
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_pop_boost_cfg',
        fieldPath: `${field}:${page}`,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const promptText =
        field === 'step'
          ? `➕ <b>تنظیم مقدار افزایش جمعیت در هر مرحله</b>\nمقدار فعلی: <b>${formatNumber(cfg.populationStep)}</b> نفر\nعدد جدید (حداقل ۱,۰۰۰) را ارسال کنید:`
          : field === 'inc'
            ? `📈 <b>تنظیم افزایش هزینه غذا در هر مرحله بعدی</b>\nمقدار فعلی: <b>${formatNumber(cfg.foodCostIncrement)}</b> غذا\nمقدار جدید افزایش غذا به ازای هر بار بالا بردن جمعیت را ارسال کنید:`
            : `🌾 <b>تنظیم هزینه پایه غذا (مرحله اول)</b>\nمقدار فعلی: <b>${formatNumber(cfg.baseFoodCost)}</b> غذا\nمقدار جدید هزینه پایه غذا را ارسال کنید:`;
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'sendMessage',
          chatId,
          parseMode: 'HTML',
          text: promptText,
          replyMarkup: [[{ text: '❌ انصراف', callback_data: `own:pop_boost:${page}` }]],
        },
      ];
    }

    if (cmd === 'pop_c') {
      const targetCountry = db.countries.find((c) => c.id === parts[2]);
      const backPage = Math.max(0, Number(parts[3] ?? 0) || 0);
      if (!targetCountry) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور یافت نشد.', showAlert: true }];
      }
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildPopBoostCityListText(db, targetCountry),
          replyMarkup: buildPopBoostCityListKeyboard(targetCountry, 'own', from.id, backPage),
        },
      ];
    }

    if (cmd === 'pop_city') {
      const targetCountry = db.countries.find((c) => c.id === parts[2]);
      const cityIdx = Number(parts[3]);
      const backPage = Math.max(0, Number(parts[4] ?? 0) || 0);
      const spec = targetCountry ? getCityPopulationBoostSpec(db, targetCountry, cityIdx) : null;
      if (!targetCountry || !spec) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور یا شهر یافت نشد.', showAlert: true }];
      }
      if (spec.destroyed || spec.city.population <= 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ شهر ${spec.city.name} به‌طور کامل نابود شده (جمعیت ۰) و امکان افزایش جمعیت ندارد.`,
          showAlert: true,
        }];
      }
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildPopBoostCityConfirmText(db, targetCountry, cityIdx),
          replyMarkup: buildPopBoostCityConfirmKeyboard(db, targetCountry, cityIdx, 'own', from.id, backPage),
        },
      ];
    }

    if (cmd === 'pop_go') {
      const targetCountry = db.countries.find((c) => c.id === parts[2]);
      const cityIdx = Number(parts[3]);
      const expectedCount = parts[4] !== undefined ? Number(parts[4]) : undefined;
      const backPage = Math.max(0, Number(parts[5] ?? 0) || 0);
      if (!targetCountry) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور یافت نشد.', showAlert: true }];
      }
      const result = executeCityPopulationBoostAtomic(db, targetCountry, cityIdx, expectedCount);
      if (!result.ok) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: result.error,
          showAlert: true,
        }];
      }
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ +${formatNumber(result.addedPopulation)} نفر به ${result.cityName} (${targetCountry.name}) اضافه شد! (${formatNumber(result.foodSpent)} غذا مصرف شد)`,
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: buildPopBoostCityConfirmText(db, targetCountry, cityIdx, {
            addedPopulation: result.addedPopulation,
            foodSpent: result.foodSpent,
          }),
          replyMarkup: buildPopBoostCityConfirmKeyboard(db, targetCountry, cityIdx, 'own', from.id, backPage),
        },
      ];
    }

    actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id });

    if (cmd === 'home') {
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerPanelText(db),
        replyMarkup: buildOwnerMainKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'trade_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildTradeConfigText(db),
        replyMarkup: buildTradeConfigKeyboard(from.id, 'own'),
      });
      return actions;
    }

    if (cmd === 'dev_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildDevConfigText(db),
        replyMarkup: buildDevConfigKeyboard(from.id, 'own'),
      });
      return actions;
    }

    if (cmd === 'cyber_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerCyberConfigText(db),
        replyMarkup: buildOwnerCyberConfigKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'land_exp_img') {
      const currentImg = db.settings.landExpeditionImageFileId?.trim() || null;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          '🖼 <b>تنظیم تصویر بیانیه لشکرکشی زمینی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `📌 <b>وضعیت فعلی:</b> ${currentImg ? '✅ <b>تصویر تنظیم شده است</b>' : '⚠️ <b>تنظیم نشده (انتشار به‌صورت متنی)</b>'}`,
          '',
          '<i>این تصویر منحصراً برای انتشار بیانیه‌های لشکرکشی زمینی استفاده می‌شود و هیچ تداخلی با سیستم بیانیه عادی کاربران ندارد.</i>',
        ].join('\n'),
        replyMarkup: [
          [{ text: currentImg ? '🔄 جایگزینی تصویر فعلی' : '📤 آپلود / تنظیم تصویر', callback_data: 'own:land_exp_img_set' }],
          ...(currentImg
            ? [
                [{ text: '👁 پیش‌نمایش تصویر فعلی', callback_data: 'own:land_exp_img_preview' }],
                [{ text: '🗑 حذف تصویر', callback_data: 'own:land_exp_img_del' }],
              ]
            : []),
          [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
        ],
      });
      return actions;
    }

    if (cmd === 'land_exp_img_set') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_land_expedition_image',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: '🖼 <b>تصویر جدید بیانیه لشکرکشی زمینی را به عنوان عکس ارسال کنید</b> (یا <code>file_id</code> آن را بفرستید؛ برای حذف عبارت «<code>حذف</code>» را ارسال کنید):',
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'land_exp_img_preview') {
      const currentImg = db.settings.landExpeditionImageFileId?.trim();
      if (!currentImg) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ تصویری تنظیم نشده است.', showAlert: true }];
      }
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id },
        {
          type: 'sendPhoto',
          chatId,
          photoFileId: currentImg,
          parseMode: 'HTML',
          text: '👁 <b>پیش‌نمایش تصویر فعلی بیانیه لشکرکشی زمینی</b>',
        },
      ];
    }

    if (cmd === 'land_exp_img_del') {
      db.settings.landExpeditionImageFileId = null;
      saveDatabase(db);
      return [
        { type: 'answerCallbackQuery', callbackQueryId: query.id, text: '🗑 تصویر بیانیه لشکرکشی حذف شد.', showAlert: true },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: '🗑 <b>تصویر بیانیه لشکرکشی زمینی حذف شد (از این پس به‌صورت متنی ایمن منتشر می‌شود).</b>',
          replyMarkup: buildOwnerMainKeyboard(db),
        },
      ];
    }

    if (cmd === 'upg_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildUpgradeConfigHubText(db),
        replyMarkup: buildUpgradeConfigHubKeyboard(from.id, 'own:home', 'own'),
      });
      return actions;
    }

    if (cmd === 'msl_powers') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMissilePowerListText(db),
        replyMarkup: buildMissilePowerListKeyboard(db, from.id, 'own'),
      });
      return actions;
    }

    if (cmd === 'mkt_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMarketConfigListText(db),
        replyMarkup: buildMarketConfigListKeyboard(db, from.id, 'own'),
      });
      return actions;
    }

    if (cmd === 'shop_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerShopConfigText(db),
        replyMarkup: buildOwnerShopConfigKeyboard(),
      });
      return actions;
    }

    if (cmd === 'cancel_step') {
      delete db.sessions[`${chatId}:${from.id}`];
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `❌ <b>عملیات لغو شد.</b>\n\n${buildOwnerPanelText(db)}`,
        replyMarkup: buildOwnerMainKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'updates_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerUpdatesConfigText(db),
        replyMarkup: buildOwnerUpdatesConfigKeyboard(),
      });
      return actions;
    }

    if (cmd === 'set_updates_ch') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_updates_channel',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '🆕 <b>تنظیم چنل آپدیت‌ها (Updates Channel)</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `چنل فعلی: <b>${db.settings.updatesChannelId ? escapeHtml(db.settings.updatesChannelId) : 'تنظیم نشده'}</b>`,
          '<b>آیدی چنل آپدیت‌ها (مثال: @WOP_Updates یا آیدی عددی -100...) را ارسال کنید.</b>',
          'برای حذف اتصال عبارت «<code>حذف</code>» را بفرستید.',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'post_update') {
      if (!db.settings.updatesChannelId) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ ابتدا آیدی چنل آپدیت‌ها را تنظیم کنید!',
          showAlert: true,
        }];
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_updates_post',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '📝 <b>ارسال گزارش آپدیت جدید</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `چنل مقصد: ${formatReadableChannelLink(db.settings.updatesChannelId)}`,
          '<b>متن تغییرات و آپدیت‌های جدید را بنویسید و بفرستید تا همراه با آیدی چنل در پایین پیام منتشر شود:</b>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'chg_history') {
      const logs = Array.isArray(db.changelogs) ? db.changelogs : [];
      const text =
        logs.length > 0
          ? logs
              .slice(0, 10)
              .map(
                (entry, idx) =>
                  `${idx + 1}. <b>${escapeHtml(entry.title)}</b>${entry.version ? ` (<code>${escapeHtml(entry.version)}</code>)` : ''}\n${entry.publishedAt ? `✅ منتشر شده` : `⏳ در انتظار انتشار`}\n${entry.changes.map((it) => `   • ${escapeHtml(it)}`).join('\n')}`,
              )
              .join('\n\n')
          : '<i>تاریخچه تغییرات خالی است.</i>';
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `📜 <b>تاریخچه آپدیت‌ها و تغییرات سیستم</b>\n━━━━━━━━━━━━━━━━━━━━\n${text}`,
        replyMarkup: [[{ text: '🔙 بازگشت به مدیریت آپدیت‌ها', callback_data: 'own:updates_cfg' }]],
      });
      return actions;
    }

    if (cmd === 'post_latest_update') {
      const targetCh = db.settings.updatesChannelId?.trim();
      if (!targetCh) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ ابتدا از بخش تنظیمات، آیدی چنل آپدیت‌ها را متصل کنید!',
          showAlert: true,
        }];
      }
      const logs = Array.isArray(db.changelogs) ? db.changelogs : [];
      const latest = logs[0];
      if (!latest) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ هیچ لیست تغییرات ثبت‌شده‌ای وجود ندارد.',
          showAlert: true,
        }];
      }
      if (latest.publishedAt) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ آخرین آپدیت قبلاً در چنل منتشر شده است و امکان ارسال تکراری همین نسخه وجود ندارد!',
          showAlert: true,
        }];
      }
      const summaryBody = formatChangelogItemsBody(latest);
      const postHtml = buildUpdateAnnouncementHtml(targetCh, summaryBody);
      latest.publishedAt = new Date().toISOString();
      latest.publishedChannelId = targetCh;
      const ann = registerChannelAnnouncement(db, {
        channelId: targetCh,
        renderedHtml: postHtml,
        plainText: summaryBody,
        authorId: from.id,
        authorName: getFullName(from),
      });
      saveDatabase(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `✅ گزارش آخرین آپدیت‌ها در ${targetCh} منتشر شد!`,
          showAlert: true,
        },
        {
          type: 'sendMessage',
          chatId: targetCh,
          parseMode: 'HTML',
          text: postHtml,
          replyMarkup: ann.replyMarkup,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `✅ <b>گزارش آخرین آپدیت‌ها در چنل (${formatReadableChannelLink(targetCh)}) منتشر شد!</b>\n\n${buildOwnerUpdatesConfigText(db)}`,
          replyMarkup: buildOwnerUpdatesConfigKeyboard(),
        },
      ];
    }

    if (cmd === 'events_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerEventsConfigText(db),
        replyMarkup: buildOwnerEventsConfigKeyboard(),
      });
      return actions;
    }

    if (cmd === 'main_group') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMainGroupOwnerConfigText(db),
        replyMarkup: buildMainGroupOwnerConfigKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'weekly_timer') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerWeeklyTimerText(db),
        replyMarkup: buildOwnerWeeklyTimerKeyboard(),
      });
      return actions;
    }

    if (cmd === 'reset_weekly_timer') {
      resetGlobalUpgradeTimerAtomic(db);
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '✅ تایمر کول‌داون ۷۲ ساعته آپ هفتگی سراسری ریست شد! ادمین‌ها اکنون می‌توانند آپ را اجرا کنند.',
          showAlert: true,
        },
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `✅ <b>تایمر آپ هفتگی سراسری با موفقیت ریست شد (هیچ آپدیتی به‌صورت خودکار اجرا نشد).</b>\n\n${buildOwnerWeeklyTimerText(db)}`,
          replyMarkup: buildOwnerWeeklyTimerKeyboard(),
        },
      ];
    }

    if (cmd === 'weekly_retry') {
      const recordId = parts[2] || '';
      const record = (db.weeklyProductionLogs ?? []).find((r) => r.id === recordId);
      if (!record) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '❌ رکورد آپ هفتگی مورد نظر یافت نشد.',
          showAlert: true,
        }];
      }
      const retryActions = buildWeeklyNotificationDeliveryActions(record, chatId, from.id);
      if (retryActions.length === 0) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '✅ تمام اعلان‌های این چرخه قبلاً با موفقیت تحویل داده شده‌اند.',
          showAlert: true,
        }];
      }
      return [
        {
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `🔄 تلاش مجدد برای ارسال ${retryActions.length} اعلان ناموفق (بدون تکرار آپدیت دیتابیس)...`,
          showAlert: false,
        },
        ...retryActions,
      ];
    }

    if (cmd === 'set_main_group') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_main_group_id',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '🏛 <b>تنظیم گروه و تاپیک اصلی (Main Group)</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `مقصد فعلی: ${formatMainGroupDisplayHtml(db)}`,
          '',
          '📌 <b>چطور لینک تاپیک گروه اصلی را بفرستید؟</b>',
          '۱️⃣ وارد گروه خود شوید و تاپیک مورد نظر را باز کنید.',
          '۲️⃣ روی نام تاپیک بالا یا روی یکی از پیام‌های داخل همان تاپیک <b>Copy Link</b> بزنید.',
          '۳️⃣ لینک کپی‌شده (مثل <code>https://t.me/c/1234567890/42</code> یا <code>https://t.me/GroupName/42</code>) یا آیدی عددی گروه (<code>-1001234567890</code>) را همینجا ارسال کنید.',
          '',
          '<i>برای حذف اتصال، عبارت «<code>حذف</code>» را بفرستید.</i>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'clear_main_group') {
      db.settings.mainGroupId = null;
      db.settings.mainGroupTopicId = null;
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🗑 اتصال گروه اصلی حذف شد.\n\n${buildMainGroupOwnerConfigText(db)}`,
        replyMarkup: buildMainGroupOwnerConfigKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'set_main_group_time') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_main_group_report_time',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '⏰ <b>تنظیم ساعت گزارش خودکار گروه اصلی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `ساعت فعلی: <b>${escapeHtml(db.settings.mainGroupReportTime || '00:00')}</b> (تهران)`,
          'لطفاً ساعت جدید را به فرمت 24 ساعته ارسال کنید (مثال: <code>00:00</code> یا <code>20:30</code>):',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'toggle_main_group_report') {
      db.settings.mainGroupReportEnabled = !(db.settings.mainGroupReportEnabled !== false);
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildMainGroupOwnerConfigText(db),
        replyMarkup: buildMainGroupOwnerConfigKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'send_main_group_report') {
      const targetGroupId = db.settings.mainGroupId;
      if (targetGroupId === null || targetGroupId === undefined || String(targetGroupId).trim() === '') {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ ابتدا گروه و تاپیک اصلی را تنظیم کنید!',
          showAlert: true,
        }];
      }
      const targetTopicId =
        typeof db.settings.mainGroupTopicId === 'number' && db.settings.mainGroupTopicId > 0
          ? db.settings.mainGroupTopicId
          : undefined;
      const chunks = buildMainGroupCountryStatusReportMessages(db);
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `📤 گزارش وضعیت در گروه اصلی (${targetGroupId}${targetTopicId ? ` / تاپیک #${targetTopicId}` : ''}) ارسال شد.`,
        showAlert: true,
      });
      for (const chunk of chunks) {
        actions.push({
          type: 'sendMessage',
          chatId: targetGroupId,
          ...(targetTopicId ? { messageThreadId: targetTopicId } : {}),
          parseMode: 'HTML',
          text: chunk,
        });
      }
      return actions;
    }

    if (cmd === 'complaint_group') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerComplaintGroupConfigText(db),
        replyMarkup: buildOwnerComplaintGroupConfigKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'set_complaint_grp') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_complaint_group',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '⚖️ <b>تنظیم گروه و تاپیک شکایات</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `مقصد فعلی: ${formatComplaintGroupDisplayHtml(db)}`,
          '',
          '📌 <b>چطور لینک تاپیک شکایات را بفرستید؟</b>',
          '۱️⃣ وارد گروه خود شوید و تاپیک <b>شکایات</b> را باز کنید.',
          '۲️⃣ روی نام تاپیک بالا یا روی یکی از پیام‌های داخل همان تاپیک <b>Copy Link</b> بزنید.',
          '۳️⃣ لینک کپی‌شده (مثل <code>https://t.me/c/1234567890/42</code> یا <code>https://t.me/GroupName/42</code>) را همینجا ارسال کنید.',
          '',
          '<i>برای حذف گروه شکایت، عبارت «حذف» را بفرستید.</i>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'clear_complaint_grp') {
      db.settings.complaintGroupId = null;
      db.settings.complaintTopicId = null;
      saveDatabase(db);
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '🗑 گروه شکایت حذف شد.',
        showAlert: true,
      });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerComplaintGroupConfigText(db),
        replyMarkup: buildOwnerComplaintGroupConfigKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'test_complaint_grp') {
      if (!db.settings.complaintGroupId) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ ابتدا گروه و تاپیک شکایات را تنظیم کنید.',
          showAlert: true,
        }];
      }
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '🧪 پیام تست به تاپیک شکایات ارسال شد!',
        showAlert: true,
      });
      actions.push({
        type: 'sendMessage',
        chatId: db.settings.complaintGroupId,
        ...(typeof db.settings.complaintTopicId === 'number' && db.settings.complaintTopicId > 0
          ? { messageThreadId: db.settings.complaintTopicId }
          : {}),
        parseMode: 'HTML',
        text: '⚖️ <b>تست اتصال تاپیک شکایات</b>\n✅ ربات با موفقیت به این تاپیک متصل است و شکایت‌های تاییدشده اینجا منتشر می‌شوند.',
      });
      return actions;
    }

    if (cmd === 'top_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerTopRankingsText(db),
        replyMarkup: buildOwnerTopRankingsKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'top_toggle') {
      const cur = getTopRankingsConfig(db);
      db.settings.topRankingsConfig = { ...cur, enabled: !cur.enabled };
      saveDatabase(db);
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: db.settings.topRankingsConfig.enabled ? '🟢 گزارش روزانه برترین‌ها فعال شد.' : '🔴 گزارش روزانه برترین‌ها غیرفعال شد.',
      });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerTopRankingsText(db),
        replyMarkup: buildOwnerTopRankingsKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'top_toggle_vals') {
      const cur = getTopRankingsConfig(db);
      db.settings.topRankingsConfig = { ...cur, showValues: !cur.showValues };
      saveDatabase(db);
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: db.settings.topRankingsConfig.showValues ? '👁 نمایش مقادیر عددی فعال شد.' : '👁 مقادیر عددی مخفی شدند (فقط رتبه‌بندی).',
      });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerTopRankingsText(db),
        replyMarkup: buildOwnerTopRankingsKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'top_set_time') {
      const cur = getTopRankingsConfig(db);
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_top_rankings_time',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '⏰ <b>تنظیم ساعت ارسال گزارش برترین‌ها</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `ساعت فعلی: <b>${escapeHtml(cur.sendTime)}</b> (تهران)`,
          'لطفاً ساعت جدید را به فرمت 24 ساعته ارسال کنید (مثال: <code>23:30</code> یا <code>21:00</code>):',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'top_set_count') {
      const cur = getTopRankingsConfig(db);
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_top_rankings_count',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '🔢 <b>تنظیم تعداد نفرات برتر هر بخش</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `تعداد فعلی: <b>${formatNumber(cur.topCount)} نفر اول</b>`,
          'عدد جدید را بین <code>1</code> تا <code>10</code> ارسال کنید (مثال: <code>3</code>):',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'top_cat') {
      const catKey = parts[2] as TopRankingCategoryKey | undefined;
      if (!catKey || !ALL_TOP_RANKING_CATEGORIES.includes(catKey)) {
        return [{ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⚠️ بخش نامعتبر است.', showAlert: true }];
      }
      const cur = getTopRankingsConfig(db);
      const has = cur.categories.includes(catKey);
      if (has && cur.categories.length <= 1) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ حداقل یک بخش باید در گزارش برترین‌ها فعال باقی بماند!',
          showAlert: true,
        }];
      }
      const nextCats = has ? cur.categories.filter((c) => c !== catKey) : [...cur.categories, catKey];
      db.settings.topRankingsConfig = { ...cur, categories: nextCats };
      saveDatabase(db);
      const meta = TOP_RANKING_CATEGORY_META[catKey];
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `${meta.emoji} ${meta.label} ${has ? 'غیرفعال ❌' : 'فعال ✅'} شد.`,
      });
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerTopRankingsText(db),
        replyMarkup: buildOwnerTopRankingsKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'top_preview') {
      const chunks = buildTopRankingsReportMessages(db);
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: '👁 پیش‌نمایش گزارش ارسال شد.',
      });
      for (const chunk of chunks) {
        actions.push({
          type: 'sendMessage',
          chatId,
          parseMode: 'HTML',
          text: chunk,
        });
      }
      return actions;
    }

    if (cmd === 'top_send_now') {
      const newsTargetCh = db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim() || null;
      if (!newsTargetCh) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ ابتدا چنل نیوز را از پنل مالک تنظیم کنید!',
          showAlert: true,
        }];
      }
      const chunks = buildTopRankingsReportMessages(db);
      actions.push({
        type: 'answerCallbackQuery',
        callbackQueryId: query.id,
        text: `📢 گزارش برترین‌ها در چنل نیوز (${newsTargetCh}) منتشر شد!`,
        showAlert: true,
      });
      for (const chunk of chunks) {
        actions.push({
          type: 'sendMessage',
          chatId: newsTargetCh,
          parseMode: 'HTML',
          text: chunk,
        });
      }
      return actions;
    }

    if (cmd === 'set_events_ch') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_events_channel',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const curNewsCh = db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim() || null;
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '📡 <b>تنظیم چنل نیوز</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `چنل فعلی: ${curNewsCh ? formatReadableChannelLink(curNewsCh) : '<b>تنظیم نشده</b>'}`,
          '<b>آیدی چنل نیوز (مثال: @WOP_News یا آیدی عددی -100...) را ارسال کنید.</b>',
          'برای حذف اتصال عبارت «<code>حذف</code>» را بفرستید.',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'set_paydbg_ch') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_payment_debug_channel',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '🧾 <b>تنظیم چنل Payment Debugs</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `چنل فعلی: <b>${db.settings.paymentDebugChannelId ? escapeHtml(db.settings.paymentDebugChannelId) : 'تنظیم نشده'}</b>`,
          '<b>آیدی چنل دیباگ پرداخت (مثال: @WOP_PayDebug یا آیدی عددی -100...) را ارسال کنید.</b>',
          'برای حذف «<code>حذف</code>» بفرستید.',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'set_support_id') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_support_id',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '📞 <b>تنظیم آیدی پشتیبانی</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `آیدی فعلی: <b>${db.settings.supportId ? escapeHtml(db.settings.supportId) : 'تنظیم نشده'}</b>`,
          '<b>یوزرنیم تلگرام پشتیبانی با @ (مثال: @WOP_Support) یا آیدی عددی کاربر را ارسال کنید.</b>',
          'برای حذف «<code>حذف</code>» بفرستید.',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'set_card') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_payment_card',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '💳 <b>تنظیم شماره کارت و نام صاحب حساب</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `شماره کارت فعلی: <code>${escapeHtml(db.settings.paymentCardNumber)}</code>`,
          `صاحب کارت فعلی: <b>${escapeHtml(db.settings.paymentCardHolder)}</b>`,
          '<b>شماره کارت جدید و نام صاحب حساب را با | جدا کرده و ارسال کنید (مثال: <code>0000-0000-0000-1234 | علی رضایی</code>):</b>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'shop_pkgs') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerShopPackagesText(db),
        replyMarkup: buildOwnerShopPackagesKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'shop_pkg_add') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_shop_pkg_add',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: '➕ <b>تعداد الماس و قیمت به تومان را با یک فاصله ارسال کنید (مثال: <code>150 650000</code>):</b>',
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'shop_pkg_edit') {
      const pkgId = parts[2];
      const pkg = db.shopPackages.find((p) => p.id === pkgId);
      if (!pkg) return actions;
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_shop_pkg_price',
        packageId: pkg.id,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: `✏️ <b>قیمت جدید به تومان برای بسته 💎 ${formatNumber(pkg.diamonds)} الماس را وارد کنید</b> (فعلی: <code>${formatNumber(pkg.priceToman)}</code>):`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'shop_pkg_del') {
      if (db.shopPackages.length <= 1) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⛔ حداقل یک بسته الماس باید در فروشگاه باقی بماند.',
          showAlert: true,
        }];
      }
      const pkgId = parts[2];
      db.shopPackages = db.shopPackages.filter((p) => p.id !== pkgId);
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🗑 پکیج با موفقیت حذف شد.\n\n${buildOwnerShopPackagesText(db)}`,
        replyMarkup: buildOwnerShopPackagesKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'main_channel') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_channel_id',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const current = formatReadableChannelLink(getMandatoryChannelId(db));
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '📢 <b>تنظیم / تغییر کانال اصلی ربات</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `کانال فعلی: ${current}`,
          '<b>آیدی کانال جدید (مثال: @YourChannel یا لینک t.me/... یا آیدی عددی -100...) را ارسال کنید:</b>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'statement_channel') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_statement_channel',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const current =
        db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim()
          ? formatReadableChannelLink(
              db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim(),
            )
          : '<b>تنظیم نشده</b>';
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '📡 <b>تنظیم چنل نیوز</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `چنل فعلی: ${current}`,
          '<b>آیدی چنل نیوز (مثال: @WOP_News یا آیدی عددی -100...) را ارسال کنید تا بیانیه‌ها و اخبار در آن منتشر شوند.</b>',
          'برای حذف عبارت «<code>حذف</code>» بفرستید.',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'leaders_report') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerLeadersSummaryText(db),
        replyMarkup: [
          [
            { text: '🌐 خروجی HTML (طرح WOP)', callback_data: 'own:leaders_export:html' },
            { text: '📄 خروجی TXT (طرح WOP)', callback_data: 'own:leaders_export:txt' },
          ],
          [{ text: '🔄 بروزرسانی گزارش', callback_data: 'own:leaders_report' }],
          [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
        ],
      });
      return actions;
    }

    if (cmd === 'leaders_export') {
      const fmt = parts[2] === 'txt' ? 'txt' : 'html';
      const stamp = new Date().toISOString().slice(0, 10);
      const filename = `wop-leaders-report-${stamp}.${fmt}`;
      const content = fmt === 'txt' ? buildLeaderReportTxt(db) : buildLeaderReportHtml(db);
      actions.push({
        type: 'sendDocument',
        chatId,
        documentFilename: filename,
        documentContent: content,
        text: `👑 فایل ${fmt.toUpperCase()} لیست کامل لیدرها و تاریخچه انتخاب/دیموت با طرح اختصاصی WOP آماده شد.`,
      });
      return actions;
    }

    if (cmd === 'mil_power') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerMilitaryPowerListText(db),
        replyMarkup: buildOwnerMilitaryPowerListKeyboard(db),
      });
      return actions;
    }

    if (cmd === 'mil_pwr_unit') {
      const unitKey = parts[2] as ConventionalMilitaryUnitKey;
      const spec = CONVENTIONAL_MILITARY_UNITS.find((u) => u.key === unitKey);
      if (!spec) {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ یگان یافت نشد.', showAlert: true });
        return actions;
      }
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerMilitaryPowerUnitText(db, unitKey),
        replyMarkup: buildOwnerMilitaryPowerUnitKeyboard(unitKey),
      });
      return actions;
    }

    if (cmd === 'mil_pwr_edit') {
      const unitKey = parts[2] as ConventionalMilitaryUnitKey;
      const spec = CONVENTIONAL_MILITARY_UNITS.find((u) => u.key === unitKey);
      if (!spec) {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ یگان یافت نشد.', showAlert: true });
        return actions;
      }
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_mil_power_percent',
        milUnitKey: unitKey,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          `✏️ <b>تغییر درصد قدرت ${spec.emoji} ${escapeHtml(spec.label)}</b>`,
          '',
          `درصد فعلی: <b>${getMilitaryPowerMultipliers(db.settings.militaryUnitPowerMultipliers)[unitKey]}%</b>`,
          'لطفاً عدد جدید (بین <code>0</code> تا <code>200</code>) را ارسال کنید:',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'mil_pwr_reset') {
      const unitKey = parts[2] as ConventionalMilitaryUnitKey;
      const spec = CONVENTIONAL_MILITARY_UNITS.find((u) => u.key === unitKey);
      if (!spec) {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ یگان یافت نشد.', showAlert: true });
        return actions;
      }
      if (!db.settings.militaryUnitPowerMultipliers) db.settings.militaryUnitPowerMultipliers = {};
      db.settings.militaryUnitPowerMultipliers[unitKey] = 100;
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🔄 <b>قدرت ${spec.emoji} ${escapeHtml(spec.label)} به ۱۰۰٪ بازنشانی شد.</b>\n\n${buildOwnerMilitaryPowerUnitText(db, unitKey)}`,
        replyMarkup: buildOwnerMilitaryPowerUnitKeyboard(unitKey),
      });
      return actions;
    }

    if (cmd === 'mil_pwr_reset_all') {
      db.settings.militaryUnitPowerMultipliers = {};
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🔄 <b>درصد قدرت همه یگان‌ها به ۱۰۰٪ بازنشانی شد.</b>\n\n${buildOwnerMilitaryPowerListText(db)}`,
        replyMarkup: buildOwnerMilitaryPowerListKeyboard(db),
      });
      return actions;
    }

    // 1. Add Country & Paginated Countries List (Mobile-friendly)
    if (cmd === 'country_add') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_add_country',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '➕ <b>افزودن کشور جدید</b>',
          '',
          'اطلاعات کشور را با خط عمودی (<code>|</code>) جدا کرده و ارسال کنید:',
          '',
          '<code>نام کشور | پرچم | پایتخت | شهر دوم | شهر سوم | خزانه | آیدی گروه</code>',
          '',
          'مثال ساده:',
          '<code>سوئیس | 🇨🇭 | برن</code>',
          '',
          'مثال کامل:',
          '<code>سوئیس | 🇨🇭 | برن | زوریخ | ژنو | 25000000 | -1001234567890</code>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'countries') {
      const pageSize = 8;
      const totalPages = Math.max(1, Math.ceil(db.countries.length / pageSize));
      const page = Math.max(0, Math.min(totalPages - 1, Number(parts[2] ?? 0) || 0));
      const slice = db.countries.slice(page * pageSize, (page + 1) * pageSize);
      const keyboard: InlineKeyboard = [];
      for (let i = 0; i < slice.length; i += 2) {
        const row = [slice[i], slice[i + 1]]
          .filter(Boolean)
          .map((c) => ({
            text: `${c.name}${c.isSuperpower ? ' ⭐' : ''}${c.groupId ? ' 🟢' : ''}`,
            callback_data: `own:country:${c.id}`,
          }));
        keyboard.push(row);
      }
      if (totalPages > 1) {
        const navRow: InlineButton[] = [];
        if (page > 0) navRow.push({ text: '◀️ صفحه قبل', callback_data: `own:countries:${page - 1}` });
        if (page < totalPages - 1) navRow.push({ text: 'صفحه بعد ▶️', callback_data: `own:countries:${page + 1}` });
        if (navRow.length > 0) keyboard.push(navRow);
      }
      keyboard.push([
        { text: '➕ افزودن کشور جدید', callback_data: 'own:country_add' },
        { text: '🔄 ریست کشور', callback_data: 'own:country_reset_list:0' },
      ]);
      keyboard.push([{ text: '🔄 ریست همه کشورها', callback_data: 'own:countries_reset_all_ask' }]);
      keyboard.push([{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }]);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `🌍 <b>لیست کشورها (${formatNumber(db.countries.length)} کشور — صفحه ${page + 1} از ${totalPages})</b>`,
          '',
          '🟢 گروه متصل | ⭐ ابرقدرت',
          '',
          'برای مدیریت یا ویرایش هر کشور روی نام آن بزنید:',
        ].join('\n'),
        replyMarkup: keyboard,
      });
      return actions;
    }

    if (cmd === 'country_reset_list') {
      const pageSize = 8;
      const totalPages = Math.max(1, Math.ceil(db.countries.length / pageSize));
      const page = Math.max(0, Math.min(totalPages - 1, Number(parts[2] ?? 0) || 0));
      const slice = db.countries.slice(page * pageSize, (page + 1) * pageSize);
      const keyboard: InlineKeyboard = [];
      for (let i = 0; i < slice.length; i += 2) {
        const row = [slice[i], slice[i + 1]]
          .filter(Boolean)
          .map((c) => ({
            text: `${c.name}${isCountryDestroyed(c) ? ' 💀' : ''}${c.groupId ? ' 🟢' : ''}`,
            callback_data: `own:country_reset_ask:${c.id}:${page}`,
          }));
        keyboard.push(row);
      }
      if (totalPages > 1) {
        const navRow: InlineButton[] = [];
        if (page > 0) navRow.push({ text: '◀️ صفحه قبل', callback_data: `own:country_reset_list:${page - 1}` });
        if (page < totalPages - 1) navRow.push({ text: 'صفحه بعد ▶️', callback_data: `own:country_reset_list:${page + 1}` });
        if (navRow.length > 0) keyboard.push(navRow);
      }
      keyboard.push([{ text: '🔙 بازگشت به لیست کشورها', callback_data: 'own:countries:0' }]);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `🔄 <b>ریست کشور (${formatNumber(db.countries.length)} کشور — صفحه ${page + 1} از ${totalPages})</b>`,
          '',
          '🟢 گروه متصل | 💀 نابودشده',
          '',
          'کشوری را که می‌خواهید به حالت اولیه بازگردانید انتخاب کنید:',
        ].join('\n'),
        replyMarkup: keyboard,
      });
      return actions;
    }

    if (cmd === 'country_reset_ask') {
      const country = db.countries.find((c) => c.id === parts[2]);
      const page = Math.max(0, Number(parts[3] ?? 0) || 0);
      if (!country) {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور یافت نشد.', showAlert: true });
        return actions;
      }
      const groupInfo =
        country.groupId !== null
          ? `<code>${country.groupId}</code> (حفظ می‌شود ✅)`
          : 'متصل نیست';
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `⚠️ <b>تایید ریست کامل کشور ${escapeHtml(formatCountryDisplayName(country))}</b>`,
          '━━━━━━━━━━━━━━━━━━━━',
          `📌 <b>وضعیت فعلی:</b> ${isCountryDestroyed(country) ? '💀 نابودشده' : escapeHtml(country.status)}`,
          `💬 <b>گروه تلگرام متصل:</b> ${groupInfo}`,
          '',
          '<blockquote>با تایید این عملیات، تمام اطلاعات بازی این کشور (خزانه، الماس، شهرها و جمعیت، تکنولوژی، شاخص‌های رول، منابع، ساختمان‌ها، تجهیزات نظامی و لیدر) به <b>حالت پیش‌فرض ثابت</b> بازگردانده می‌شود (و در صورت ابرقدرت بودن، مقادیر پیش‌فرض ابرقدرت اعمال می‌گردد). همچنین تمام پایگاه‌های نظامی متعلق به این کشور در سایر کشورها و تمام پایگاه‌های خارجی مستقر در خاک این کشور حذف می‌شوند.\n\n✅ <b>ثبت کشور، آیدی و اتصال گروه تلگرام این کشور و دارایی سایر کشورها کاملاً بدون تغییر باقی می‌ماند.</b></blockquote>',
          '',
          'آیا از ریست کامل این کشور مطمئن هستید؟',
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید و ریست کامل کشور', callback_data: `own:country_reset_exec:${country.id}:${page}` }],
          [{ text: '❌ انصراف و بازگشت', callback_data: `own:country_reset_list:${page}` }],
        ],
      });
      return actions;
    }

    if (cmd === 'country_reset_exec') {
      const countryId = parts[2];
      const page = Math.max(0, Number(parts[3] ?? 0) || 0);
      const target = db.countries.find((c) => c.id === countryId);
      if (!target) {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: '⛔ کشور یافت نشد.', showAlert: true });
        return actions;
      }
      if (target.leaderId !== null) {
        recordLeaderDemoted(db, target, {
          demotedBy: from.id,
          reason: 'ریست کامل کشور توسط مالک از پنل',
        });
      }
      const resetRes = resetSingleCountryAtomic(db, countryId);
      if (!resetRes.ok) {
        actions.push({ type: 'answerCallbackQuery', callbackQueryId: query.id, text: `⛔ ${resetRes.error}`, showAlert: true });
        return actions;
      }
      saveDatabase(db);
      const titleAct = syncCountryGroupTitleAction(resetRes.country);
      if (titleAct) actions.push(titleAct);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          `✅ <b>کشور ${escapeHtml(formatCountryDisplayName(resetRes.country))} با موفقیت به حالت اولیه ریست شد.</b>`,
          '',
          `💬 <b>گروه متصل:</b> ${resetRes.country.groupId !== null ? `<code>${resetRes.country.groupId}</code> (حفظ شد ✅)` : 'متصل نیست'}`,
          `🏕 <b>پایگاه‌های پاک‌سازی‌شده:</b> <code>${formatNumber(resetRes.removedBasesCount)}</code> پایگاه`,
          '',
          buildCountryManageText(resetRes.country),
        ].join('\n'),
        replyMarkup: [
          [{ text: '⚙️ مدیریت این کشور', callback_data: `own:country:${resetRes.country.id}` }],
          [{ text: '🔄 ریست کشور دیگر', callback_data: `own:country_reset_list:${page}` }],
          [{ text: '🔙 بازگشت به لیست کشورها', callback_data: 'own:countries:0' }],
        ],
      });
      return actions;
    }

    if (cmd === 'countries_reset_all_ask') {
      const totalCountries = db.countries.length;
      const connectedGroups = db.countries.filter((c) => c.groupId !== null).length;
      const activeBasesCount = (db.foreignMilitaryBases ?? []).length;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          '⚠️ <b>هشدار جدی — تایید ریست همه کشورها</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `🌍 <b>تعداد کشورهای ثبت‌شده:</b> <code>${formatNumber(totalCountries)}</code> کشور`,
          `💬 <b>گروه‌های متصل (حفظ می‌شوند):</b> <code>${formatNumber(connectedGroups)}</code> گروه`,
          `🏕 <b>کل پایگاه‌های خارجی (حذف می‌شوند):</b> <code>${formatNumber(activeBasesCount)}</code> پایگاه`,
          '',
          '<blockquote>با تایید این عملیات، اطلاعات بازی <b>تمام کشورهای ثبت‌شده</b> به الگوی پیش‌فرض ثابت خودشان بازگردانده می‌شود (کشورهای ابرقدرت به پیش‌فرض ابرقدرت و کشورهای عادی به پیش‌فرض عادی). همچنین <b>تمام پایگاه‌های نظامی خارجی</b> و ارجاعات آن‌ها به‌طور کامل حذف و لیدرها آزاد می‌شوند.\n\n✅ <b>ثبت کشورها، آیدی گروه‌های تلگرام، اتصال گروه‌ها و حساب‌های مالکین کاملاً حفظ خواهند شد.</b></blockquote>',
          '',
          'آیا از اجرای ریست کامل تمام کشورها مطمئن هستید؟',
        ].join('\n'),
        replyMarkup: [
          [{ text: '✅ تایید نهایی — ریست همه کشورها', callback_data: 'own:countries_reset_all_exec' }],
          [{ text: '❌ انصراف و بازگشت', callback_data: 'own:countries:0' }],
        ],
      });
      return actions;
    }

    if (cmd === 'countries_reset_all_exec') {
      const result = resetAllCountriesAtomic(db, {
        demotedBy: from.id,
        reason: 'ریست کامل همه کشورها توسط مالک از پنل',
      });
      if (!result.ok) {
        actions.push({
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: `⛔ خطا در ریست همه کشورها: ${result.error}`,
          showAlert: true,
        });
        return actions;
      }
      saveDatabase(db);
      for (const country of db.countries) {
        const titleAct = syncCountryGroupTitleAction(country);
        if (titleAct) actions.push(titleAct);
      }
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          '✅ <b>عملیات ریست همه کشورها با موفقیت کامل انجام شد!</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `🌍 <b>تعداد کشورهای ریست‌شده:</b> <code>${formatNumber(result.resetCount)}</code> کشور`,
          `🏕 <b>پایگاه‌های حذف‌شده:</b> <code>${formatNumber(result.removedBasesCount)}</code> پایگاه`,
          '✅ تمام گروه‌های متصل، ثبت کشورها و حساب‌های مالک بدون تغییر حفظ شدند.',
        ].join('\n'),
        replyMarkup: [
          [{ text: '🌍 مشاهده لیست کشورها', callback_data: 'own:countries:0' }],
          [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
        ],
      });
      return actions;
    }

    if (cmd === 'country') {
      const country = db.countries.find((c) => c.id === parts[2]);
      if (!country) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildCountryManageText(country),
        replyMarkup: buildCountryManageKeyboard(country),
      });
      return actions;
    }

    if (cmd === 'cunlock_leader') {
      const country = db.countries.find((c) => c.id === parts[2]);
      if (!country) return actions;
      const hadLeader = country.leaderId !== null;
      recordLeaderDemoted(db, country, {
        demotedBy: from.id,
        reason: 'دیموت و حذف لیدر توسط مالک از پنل',
      });
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `${
          hadLeader
            ? `🚫 لیدر کشور <b>${escapeHtml(country.name)}</b> دیموت و حذف شد.`
            : `🔓 کشور <b>${escapeHtml(country.name)}</b> بدون لیدر فعال بود و قفل setleader باز است.`
        }\n\n${buildCountryManageText(country)}`,
        replyMarkup: buildCountryManageKeyboard(country),
      });
      return actions;
    }

    if (cmd === 'ccities') {
      const country = db.countries.find((c) => c.id === parts[2]);
      if (!country) return actions;
      const keyboard: InlineKeyboard = country.cities.map((city, idx) => [
        {
          text: `✏️ نام ${city.name}`,
          callback_data: `own:cityedit:${country.id}:${idx}:name`,
        },
        {
          text: `👥 جمعیت (${formatNumber(city.population)})`,
          callback_data: `own:cityedit:${country.id}:${idx}:pop`,
        },
      ]);
      keyboard.push([{ text: '🔙 بازگشت به کشور', callback_data: `own:country:${country.id}` }]);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🏙 <b>مدیریت شهرهای کشور ${escapeHtml(formatCountryDisplayName(country))} (${formatNumber(country.cities.length)} شهر):</b>\n\nبرای تغییر نام یا جمعیت هر شهر انتخاب کنید:`,
        replyMarkup: keyboard,
      });
      return actions;
    }

    if (cmd === 'cityedit') {
      const [, , countryId, idxStr, field] = parts;
      const idx = Number(idxStr);
      const country = db.countries.find((c) => c.id === countryId);
      if (!country || !country.cities[idx]) return actions;
      const city = country.cities[idx];
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_city_field',
        countryId,
        cityIndex: idx,
        fieldPath: field,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text:
          field === 'name'
            ? `✏️ نام جدید برای شهر «<b>${escapeHtml(city.name)}</b>» را ارسال کنید:`
            : `👥 جمعیت جدید شهر «<b>${escapeHtml(city.name)}</b>» را به صورت عدد وارد کنید (فعلی: <code>${formatNumber(city.population)}</code>):`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'cecon') {
      const country = db.countries.find((c) => c.id === parts[2]);
      if (!country) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `💰 <b>ویرایش بودجه و اقتصاد ${escapeHtml(country.name)}:</b>`,
        replyMarkup: [
          [
            { text: `💰 خزانه (${formatNumber(country.economy.treasury)})`, callback_data: `own:cedit:${country.id}:treasury` },
            { text: `💎 الماس (${formatNumber(country.economy.diamonds)})`, callback_data: `own:cedit:${country.id}:diamonds` },
          ],
          [
            { text: '📈 سود اقتصادی', callback_data: `own:cedit:${country.id}:economicProfit` },
            { text: '✈️ سود گردشگری', callback_data: `own:cedit:${country.id}:tourismProfit` },
          ],
          [{ text: `👷 نیروی کار (${formatNumber(country.economy.workforce)})`, callback_data: `own:cedit:${country.id}:workforce` }],
          [{ text: '🔙 بازگشت به کشور', callback_data: `own:country:${country.id}` }],
        ],
      });
      return actions;
    }

    if (cmd === 'cmil') {
      const country = db.countries.find((c) => c.id === parts[2]);
      if (!country) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🚀 <b>ویرایش موشک‌ها و نیروی انسانی/هوایی ${escapeHtml(country.name)}:</b>`,
        replyMarkup: [
          [
            { text: `🪖 پیاده نظام (${formatNumber(country.military.infantry)})`, callback_data: `own:cedit:${country.id}:infantry` },
            { text: `💻 مهندس سایبری (${formatNumber(country.military.cyberEngineers)})`, callback_data: `own:cedit:${country.id}:cyberEngineers` },
          ],
          [
            { text: `✈️ جنگنده (${formatNumber(country.military.fighters)})`, callback_data: `own:cedit:${country.id}:fighters` },
            { text: `💣 بمب‌افکن (${formatNumber(country.military.bombers)})`, callback_data: `own:cedit:${country.id}:bombers` },
          ],
          [
            { text: `🛸 B-2 (${formatNumber(country.military.b2Bombers)})`, callback_data: `own:cedit:${country.id}:b2Bombers` },
            { text: `🚁 بالگرد (${formatNumber(country.military.attackHelis)})`, callback_data: `own:cedit:${country.id}:attackHelis` },
          ],
          [
            { text: `🐝 پهپاد (${formatNumber(country.military.suicideDrones)})`, callback_data: `own:cedit:${country.id}:suicideDrones` },
            { text: `🖥 سایبری (${formatNumber(getCyberEspionageUses(country))})`, callback_data: `own:cedit:${country.id}:cyberEspionageUses` },
          ],
          [
            { text: `🧨 راکت (${formatNumber(country.military.rockets)})`, callback_data: `own:cedit:${country.id}:rockets` },
            { text: `🚀 کروز (${formatNumber(country.military.cruiseMissiles)})`, callback_data: `own:cedit:${country.id}:cruiseMissiles` },
          ],
          [
            { text: `☣️ شیمیایی (${formatNumber(country.military.chemicalMissiles)})`, callback_data: `own:cedit:${country.id}:chemicalMissiles` },
            { text: `💣 خوشه‌ای (${formatNumber(country.military.clusterMissiles)})`, callback_data: `own:cedit:${country.id}:clusterMissiles` },
          ],
          [
            { text: `🚀 بالستیک (${formatNumber(country.military.ballisticMissiles)})`, callback_data: `own:cedit:${country.id}:ballisticMissiles` },
            { text: `🛰 قاره‌پیما (${formatNumber(country.military.icbmMissiles)})`, callback_data: `own:cedit:${country.id}:icbmMissiles` },
          ],
          [
            { text: `☢️ هسته‌ای (${formatNumber(country.military.nuclearMissiles)})`, callback_data: `own:cedit:${country.id}:nuclearMissiles` },
            { text: `⚡ موشک EMP (${formatNumber(country.military.empMissiles)})`, callback_data: `own:cedit:${country.id}:empMissiles` },
          ],
          [
            { text: `🔥 هایپرسونیک (${formatNumber(country.military.hypersonicMissiles)})`, callback_data: `own:cedit:${country.id}:hypersonicMissiles` },
            { text: `🛡 گنبد آهنین (${formatNumber(country.military.ironDome)})`, callback_data: `own:cedit:${country.id}:ironDome` },
          ],
          [
            { text: `🔰 آستر (${country.military.aster})`, callback_data: `own:cedit:${country.id}:aster` },
            { text: `⚡ پدافند EMP (${country.military.empDefense})`, callback_data: `own:cedit:${country.id}:empDefense` },
          ],
          [
            { text: `🎯 ضدهوایی (${country.military.antiAir})`, callback_data: `own:cedit:${country.id}:antiAir` },
            { text: `🚜 تانک (${country.military.tanks})`, callback_data: `own:cedit:${country.id}:tanks` },
          ],
          [
            { text: `💣 توپخانه (${formatNumber(country.military.artillery)})`, callback_data: `own:cedit:${country.id}:artillery` },
            { text: `🛻 وانت تویوتا (${formatNumber(country.military.toyotaTrucks)})`, callback_data: `own:cedit:${country.id}:toyotaTrucks` },
          ],
          [
            { text: `🚢 ناو جنگی (${formatNumber(country.military.warships)})`, callback_data: `own:cedit:${country.id}:warships` },
            { text: `🛫 ناو هواپیمابر (${formatNumber(country.military.aircraftCarriers)})`, callback_data: `own:cedit:${country.id}:aircraftCarriers` },
          ],
          [
            { text: `🚤 قایق نظامی (${formatNumber(country.military.patrolBoats)})`, callback_data: `own:cedit:${country.id}:patrolBoats` },
            { text: `🛳 کشتی باربری (${formatNumber(country.military.cargoShips)})`, callback_data: `own:cedit:${country.id}:cargoShips` },
          ],
          [{ text: '🔙 بازگشت به کشور', callback_data: `own:country:${country.id}` }],
        ],
      });
      return actions;
    }

    if (cmd === 'cres') {
      const country = db.countries.find((c) => c.id === parts[2]);
      if (!country) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `⛽️ <b>ویرایش منابع ${escapeHtml(country.name)}:</b>`,
        replyMarkup: [
          [
            { text: `⛽️ بنزین (${formatNumber(country.resources.gasoline)})`, callback_data: `own:cedit:${country.id}:gasoline` },
            { text: `🛢 گازوئیل (${formatNumber(country.resources.diesel)})`, callback_data: `own:cedit:${country.id}:diesel` },
          ],
          [
            { text: `⚙️ فولاد (${formatNumber(country.resources.steel)})`, callback_data: `own:cedit:${country.id}:steel` },
            { text: `⛓ آهن (${formatNumber(country.resources.iron)})`, callback_data: `own:cedit:${country.id}:iron` },
          ],
          [
            { text: `☢️ اورانیوم (${formatNumber(country.resources.uranium)})`, callback_data: `own:cedit:${country.id}:uranium` },
            { text: `🌾 غذا (${formatNumber(country.resources.food)})`, callback_data: `own:cedit:${country.id}:food` },
          ],
          [{ text: '🔙 بازگشت به کشور', callback_data: `own:country:${country.id}` }],
        ],
      });
      return actions;
    }

    if (cmd === 'cstats') {
      const country = db.countries.find((c) => c.id === parts[2]);
      if (!country) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `📊 <b>ویرایش شاخص‌های رول ${escapeHtml(country.name)} (سقف مجاز ۰ تا ۱۰۰):</b>`,
        replyMarkup: [
          [
            { text: `🔬 تکنولوژی (${country.stats.technology}/100)`, callback_data: `own:cedit:${country.id}:technology` },
            { text: `🛡 امنیت (${country.stats.security}/100)`, callback_data: `own:cedit:${country.id}:security` },
          ],
          [
            { text: `🏥 بهداشت (${country.stats.health}%)`, callback_data: `own:cedit:${country.id}:health` },
            { text: `📉 بیکاری (${country.stats.unemployment}%)`, callback_data: `own:cedit:${country.id}:unemployment` },
          ],
          [{ text: `❤️ رفاه عمومی (${country.stats.welfare}/100)`, callback_data: `own:cedit:${country.id}:welfare` }],
          [{ text: '🔙 بازگشت به کشور', callback_data: `own:country:${country.id}` }],
        ],
      });
      return actions;
    }

    if (cmd === 'cedit') {
      const [, , countryId, fieldPath] = parts;
      const country = db.countries.find((c) => c.id === countryId);
      if (!country) return actions;
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_country_field',
        countryId,
        fieldPath,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const hintMap: Record<string, string> = {
        groupId: '🆔 آیدی عددی گروه تلگرام جدید را ارسال کنید (مثال: <code>-1001234567890</code> یا عبارت «<code>حذف</code>»):',
        leaderId: '👑 آیدی عددی رهبر جدید (و در صورت تمایل نام با یک فاصله) را ارسال کنید (مثال: <code>300000001 علی</code> یا عبارت «<code>حذف</code>»):',
      };
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: hintMap[fieldPath] || `✏️ مقدار عددی جدید برای «<code>${escapeHtml(fieldPath)}</code>» در کشور <b>${escapeHtml(country.name)}</b> را ارسال کنید:`,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    // 2. Admins list & management
    if (cmd === 'admins') {
      const keyboard: InlineKeyboard = db.admins.map((a) => [
        { text: `🛡 ${a.fullName} (${a.userId})`, callback_data: `own:admin_view:${a.userId}` },
      ]);
      keyboard.push([{ text: '➕ افزودن ادمین جدید', callback_data: 'own:admin_add' }]);
      keyboard.push([{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }]);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🛡 <b>لیست ادمین‌های ربات (${formatNumber(db.admins.length)} نفر)</b>\n━━━━━━━━━━━━━━━━━━━━\nبرای مشاهده مشخصات یا حذف، روی ادمین مورد نظر بزنید:`,
        replyMarkup: keyboard,
      });
      return actions;
    }

    if (cmd === 'admin_view') {
      const targetId = Number(parts[2]);
      const admin = db.admins.find((a) => a.userId === targetId);
      if (!admin) return actions;
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: [
          '🛡 <b>مشخصات ادمین:</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `👤 <b>نام:</b> <b>${escapeHtml(admin.fullName)}</b>`,
          `🆔 <b>آیدی عددی:</b> <code>${admin.userId}</code>`,
          `🔗 <b>یوزرنیم:</b> <b>${admin.username ? `@${escapeHtml(admin.username)}` : 'ثبت نشده'}</b>`,
          `👑 <b>ثبت‌شده توسط مالک:</b> <code>${admin.addedBy}</code>`,
          `📅 <b>تاریخ ثبت:</b> <b>${escapeHtml(admin.addedAt)}</b>`,
        ].join('\n'),
        replyMarkup: [
          [{ text: '🗑 حذف ادمین', callback_data: `own:admin_del:${admin.userId}` }],
          [{ text: '🔙 بازگشت به لیست ادمین‌ها', callback_data: 'own:admins' }],
        ],
      });
      return actions;
    }

    if (cmd === 'admin_del') {
      const targetId = Number(parts[2]);
      db.admins = db.admins.filter((a) => a.userId !== targetId);
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🗑 ادمین <code>${targetId}</code> با موفقیت حذف شد.`,
        replyMarkup: [[{ text: '🔙 بازگشت به لیست ادمین‌ها', callback_data: 'own:admins' }]],
      });
      return actions;
    }

    if (cmd === 'admin_add') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_add_admin',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: '➕ <b>افزودن ادمین جدید</b>\n━━━━━━━━━━━━━━━━━━━━\nآیدی عددی و نام ادمین را ارسال کنید (مثال: <code>200000002 رضا</code> یا فقط آیدی عددی):',
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    // 3. Bot Stats
    if (cmd === 'stats') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildStatsText(db),
        replyMarkup: [
          [{ text: '🔄 بروزرسانی آمار', callback_data: 'own:stats' }],
          [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
        ],
      });
      return actions;
    }

    // 4. Broadcast (Country groups ONLY, media & inline buttons preserved)
    if (cmd === 'broadcast') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_broadcast',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: [
          '📣 <b>ارسال پیام همگانی به گروه‌های کشورهای ثبت‌شده</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          'متن پیام یا تصویر دارای کپشن را ارسال کنید تا <b>فقط به گروه‌های رسمی کشورها</b> (و هر گروه دقیقاً یک‌بار، بدون ارسال به پی‌وی کاربران) فرستاده شود.',
          '<i>اختیاری: برای افزودن دکمه شیشه‌ای، در خط آخر بنویسید:</i> <code>[دکمه: عنوان دکمه | https://example.com]</code>',
        ].join('\n'),
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    // 4b. Global Rewards (🎁 پاداش همگانی)
    if (cmd === 'rewards') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildGlobalRewardsHomeText(db),
        replyMarkup: buildGlobalRewardsHomeKeyboard(),
      });
      return actions;
    }

    if (cmd === 'rwd_type') {
      const rMode = parts[2] === 'diamonds' ? 'diamonds' : parts[2] === 'both' ? 'both' : 'treasury';
      db.sessions[`${chatId}:${from.id}`] = {
        action: rMode === 'diamonds' ? 'awaiting_global_reward_diamonds' : 'awaiting_global_reward_treasury',
        rewardMode: rMode,
        rewardTreasuryAmount: 0,
        rewardDiamondAmount: 0,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      const prompt =
        rMode === 'diamonds'
          ? '💎 <b>تعداد الماس</b> پاداش همگانی برای هر کشور فعال را به صورت عدد صحیح مثبت وارد کنید:'
          : rMode === 'both'
            ? '💰 ابتدا <b>مبلغ پول خزانه</b> پاداش همگانی برای هر کشور فعال را وارد کنید (سپس تعداد الماس پرسیده می‌شود):'
            : '💰 <b>مبلغ پول خزانه</b> پاداش همگانی برای هر کشور فعال را به صورت عدد صحیح مثبت وارد کنید:';
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: prompt,
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    if (cmd === 'rwd_exec') {
      const tokenArg = parts[2];
      const sessKey = `${chatId}:${from.id}`;
      const sess = db.sessions[sessKey];
      if (!sess || !sess.rewardMode || (tokenArg && sess.confirmToken && sess.confirmToken !== tokenArg)) {
        return [{
          type: 'answerCallbackQuery',
          callbackQueryId: query.id,
          text: '⚠️ این پاداش قبلاً توزیع شده یا نشست منقضی است.',
          showAlert: true,
        }];
      }
      const idempKey = `rwd:${sess.confirmToken ?? query.id}`;
      delete db.sessions[sessKey];
      const dist = distributeGlobalRewardAtomic(db, {
        rewardType: sess.rewardMode,
        treasuryAmount: sess.rewardTreasuryAmount ?? 0,
        diamondAmount: sess.rewardDiamondAmount ?? 0,
        actorUserId: from.id,
        idempotencyKey: idempKey,
      });
      saveDatabase(db);
      if (!dist.ok) {
        return [{
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: `⛔ <b>خطا در توزیع پاداش:</b>\n${escapeHtml(dist.error)}`,
          replyMarkup: buildGlobalRewardsHomeKeyboard(),
        }];
      }
      const { record, eligibleCountries, skippedCountries, actions: groupNotices } = dist;
      const summaryLines = [
        '✅ <b>پاداش همگانی با موفقیت توزیع و ثبت شد!</b>',
        '━━━━━━━━━━━━━━━━━━━━',
        `🆔 <b>شناسه تراکنش:</b> <code>${escapeHtml(record.id)}</code>`,
        `🎁 <b>نوع پاداش:</b> <b>${record.rewardType === 'both' ? 'پول خزانه + الماس' : record.rewardType === 'treasury' ? 'پول خزانه' : 'الماس'}</b>`,
        ...(record.treasuryAmount > 0 ? [`💰 <b>مبلغ خزانه برای هر کشور:</b> <b>+${formatNumber(record.treasuryAmount)}</b>`] : []),
        ...(record.diamondAmount > 0 ? [`💎 <b>الماس برای هر کشور:</b> <b>+${formatNumber(record.diamondAmount)}</b>`] : []),
        `🟢 <b>تعداد کشورهای دریافت‌کننده:</b> <b>${eligibleCountries.length}</b> کشور (${record.recipientCountryNames.map((n) => escapeHtml(n)).join('، ')})`,
        `⏭ <b>کشورهای غیرفعال / ثبت‌نشده (نادیده گرفته‌شده):</b> <b>${skippedCountries.length}</b> کشور`,
      ];
      return [
        {
          type: 'editMessageText',
          chatId,
          messageId,
          parseMode: 'HTML',
          text: summaryLines.join('\n'),
          replyMarkup: [
            [{ text: '🎁 بازگشت به پاداش همگانی', callback_data: 'own:rewards' }],
            [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
          ],
        },
        ...groupNotices,
      ];
    }

    // 4c. Foreign Base Capacity Limits
    if (cmd === 'fbase_cfg') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildForeignBaseLimitsText(db),
        replyMarkup: buildForeignBaseLimitsKeyboard(),
      });
      return actions;
    }

    // 5. Backup DB
    if (cmd === 'backup') {
      const meta = createBackupSnapshot('manual');
      const jsonContent = exportDatabaseJson();
      actions.push({
        type: 'sendDocument',
        chatId,
        documentFilename: meta.filename,
        documentContent: jsonContent,
        text: `💾 بک‌آپ کامل دیتابیس ایجاد شد!\n📁 نام فایل: ${meta.filename}\n✅ تمام اعداد، جمعیت شهرها، بودجه و موشک‌ها دقیق حفظ شدند.`,
      });
      return actions;
    }

    // 6. Import DB
    if (cmd === 'import') {
      db.sessions[`${chatId}:${from.id}`] = {
        action: 'awaiting_import_db',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: '📥 <b>بازیابی دیتابیس از بک‌آپ</b>\n━━━━━━━━━━━━━━━━━━━━\nفایل JSON بک‌آپ را ارسال کنید یا متن JSON را همین‌جا پیست کنید:',
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    // 7. Reset Data
    if (cmd === 'reset_confirm') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: '⚠️ <b>هشدار ریست اطلاعات!</b>\n━━━━━━━━━━━━━━━━━━━━\n<b>قبل از ریست، یک بک‌آپ خودکار ایمن ذخیره می‌شود. نوع ریست را انتخاب کنید:</b>',
        replyMarkup: [
          [{ text: '🔄 ریست فقط رهبرها و خریدها', callback_data: 'own:reset_do:leaders_and_purchases' }],
          [{ text: '🔄 ریست همه کشورها (با حفظ گروه‌ها)', callback_data: 'own:countries_reset_all_ask' }],
          [{ text: '♻️ ریست کامل دیتابیس به حالت اولیه', callback_data: 'own:reset_do:full' }],
          [{ text: '❌ انصراف و بازگشت', callback_data: 'own:home' }],
        ],
      });
      return actions;
    }

    if (cmd === 'reset_do') {
      const mode = parts[2] === 'leaders_and_purchases' ? 'leaders_and_purchases' : 'full';
      const updated = resetDatabase(mode);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text:
          mode === 'full'
            ? `♻️ <b>ریست کامل دیتابیس انجام شد</b> و تمام <b>${formatNumber(updated.countries.length)}</b> کشور به مقادیر پیش‌فرض خود بازگشتند (ایموجی‌های پرمیوم، تصاویر تنظیم‌شده، چنل‌ها و تنظیمات اصلی بات حفظ شدند).`
            : '🔄 <b>رهبر تمام کشورها و سابقه خریدها ریست شد</b> (قفل setleader باز شد).',
        replyMarkup: buildOwnerMainKeyboard(updated),
      });
      return actions;
    }

    // 8. Shop purchases (unified orders + legacy purchases)
    if (cmd === 'shop_logs') {
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerShopLogsText(db),
        replyMarkup: [
          [{ text: '🔄 بروزرسانی لیست خریدها', callback_data: 'own:shop_logs' }],
          [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
        ],
      });
      return actions;
    }

    // 9. Ban / Unban
    if (cmd === 'bans') {
      const bannedList = Object.values(db.bannedUsers);
      const listText =
        bannedList.length > 0
          ? bannedList
              .map((b) => `• ${escapeHtml(b.fullName || 'کاربر')} (<code>${b.userId}</code>) — ${escapeHtml(b.reason)}`)
              .join('\n')
          : 'لیست کاربران بن‌شده خالی است.';
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: `🚫 <b>مدیریت بن و آنبن کاربران:</b>\n━━━━━━━━━━━━━━━━━━━━\n${listText}`,
        replyMarkup: [
          [
            { text: '➕ بن کردن کاربر', callback_data: 'own:ban_prompt' },
            { text: '✅ آنبن کردن کاربر', callback_data: 'own:unban_prompt' },
          ],
          [{ text: '🔙 بازگشت به پنل مالک', callback_data: 'own:home' }],
        ],
      });
      return actions;
    }

    if (cmd === 'ban_prompt' || cmd === 'unban_prompt') {
      const isBan = cmd === 'ban_prompt';
      db.sessions[`${chatId}:${from.id}`] = {
        action: isBan ? 'awaiting_ban_user' : 'awaiting_unban_user',
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      actions.push({
        type: 'sendMessage',
        chatId,
        parseMode: 'HTML',
        text: isBan
          ? '🚫 <b>بن کردن کاربر</b>\n━━━━━━━━━━━━━━━━━━━━\nآیدی عددی کاربر مورد نظر را ارسال کنید (اختیاری: آیدی + فاصله + دلیل):'
          : '✅ <b>خارج کردن کاربر از بن</b>\n━━━━━━━━━━━━━━━━━━━━\nآیدی عددی کاربر مورد نظر را ارسال کنید:',
        replyMarkup: [[{ text: '❌ انصراف', callback_data: 'own:cancel_step' }]],
      });
      return actions;
    }

    // 10. Toggle Bot ON / OFF
    if (cmd === 'toggle_bot') {
      db.settings.botEnabled = !db.settings.botEnabled;
      saveDatabase(db);
      actions.push({
        type: 'editMessageText',
        chatId,
        messageId,
        parseMode: 'HTML',
        text: buildOwnerPanelText(db),
        replyMarkup: buildOwnerMainKeyboard(db),
      });
      return actions;
    }
  }

  return actions;
}
