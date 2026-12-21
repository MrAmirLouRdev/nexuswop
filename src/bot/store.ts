import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  BackupMeta,
  BaseAssistanceRequest,
  BaseTroopDeployment,
  ChangelogRecord,
  CityOwnershipHistoryRecord,
  CityReconstructionRecord,
  ColonizationAgreement,
  ConventionalMilitaryUnitKey,
  CountryDefaultRecord,
  CountryDevelopmentConfig,
  CyberEspionageConfig,
  ForeignBaseCapacityConfig,
  ForeignBaseRequest,
  ForeignBaseTransferKey,
  ForeignMilitaryBase,
  GlobalRewardRecord,
  GroundWarRecord,
  LandExpeditionRecord,
  LockedTreasuryReward,
  MarketTransactionRecord,
  MilitaryUnitPowerMultipliers,
  MissileAttackRecord,
  MissileNuclearConfig,
  PopulationBoostConfig,
  ScheduledPanelDeletionRecord,
  TopRankingCategoryKey,
  TopRankingsConfig,
  TradeLimitsConfig,
  TradeRouteLimitConfig,
  TradeableItemKey,
  UpgradeResourceKey,
  WebAuthSessionRecord,
  WebOwnerAccount,
  WebTrustedDeviceRecord,
  WeeklyProductionRecord,
  WopDatabase,
} from './types.ts';
import {
  createDefaultCyberEspionageConfig,
  createDefaultDevelopmentConfig,
  createDefaultForeignBaseLimits,
  createDefaultMarketItems,
  createDefaultMissileConfig,
  createDefaultMissilePowers,
  createDefaultShopPackages,
  createDefaultTradeLimitsConfig,
  createDefaultUpgradeRecipes,
  createInitialDatabase,
  ensureCountryDefaultsPopulated,
  getDefaultStatusForProfileTier,
  instantiateCountryFromTemplate,
  syncCountryBaseSummaries,
} from './seed.ts';
export { syncCountryBaseSummaries };
import { REBALANCED_COUNTRY_PROFILES, findRebalancedProfileForCountry } from './countryProfiles.ts';
import { AUTO_BACKUP_HOUR, AUTO_BACKUP_MINUTE, AUTO_BACKUP_TIMEZONE, DEFAULT_MAIN_CHANNEL_ID, getOwnerIds } from './config.ts';
import { ALL_TOP_RANKING_CATEGORIES, createDefaultPopulationBoostConfig, createDefaultTopRankingsConfig } from './devDefaults.ts';
import { recordLeaderDemoted, syncExistingLeadersIntoHistory } from './leaders.ts';
import { setCustomEmojiMap } from './ui.ts';

export const CURRENT_DB_VERSION = 18;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'wop-database.json');
const DB_MIRROR_FILE = path.join(DATA_DIR, 'wop-database.mirror.json');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const SEED_SNAPSHOT_FILE = fileURLToPath(new URL('./seed-snapshot.json', import.meta.url));

let cachedDb: WopDatabase | null = null;
let autoBackupTimer: ReturnType<typeof setInterval> | null = null;
let dirsEnsured = false;
let pendingMirrorContent: string | null = null;
let mirrorFlushTimer: ReturnType<typeof setTimeout> | null = null;
let softDirtyTimer: ReturnType<typeof setTimeout> | null = null;

function ensureDirectories(): void {
  if (dirsEnsured) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
  dirsEnsured = true;
}

function scheduleMirrorWrite(serialized: string): void {
  pendingMirrorContent = serialized;
  if (mirrorFlushTimer) return;
  mirrorFlushTimer = setTimeout(() => {
    mirrorFlushTimer = null;
    const payload = pendingMirrorContent;
    pendingMirrorContent = null;
    if (!payload) return;
    try {
      atomicWriteFile(DB_MIRROR_FILE, payload);
    } catch (err) {
      console.warn('[DB Mirror] Failed to write mirror file:', err);
    }
  }, 600);
  mirrorFlushTimer.unref?.();
}

function atomicWriteFile(targetPath: string, content: string): void {
  ensureDirectories();
  const tempPath = `${targetPath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
  fs.writeFileSync(tempPath, content, 'utf-8');
  try {
    fs.renameSync(tempPath, targetPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EPERM' || code === 'EBUSY' || code === 'EACCES') {
      fs.writeFileSync(targetPath, content, 'utf-8');
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {
        // ignore cleanup error
      }
      return;
    }
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

export function clampStatValue(value: number, max = 100): number {
  const safeMax = Number.isFinite(max) ? Math.max(1, Math.min(100, Math.round(max))) : 100;
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(safeMax, Math.round(value)));
}

export function normalizeDevelopmentConfig(raw: unknown): CountryDevelopmentConfig {
  const def = createDefaultDevelopmentConfig();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const capNum = (v: unknown, fb: number, min = 0, max = 100_000_000) => {
    const n = normalizeNumber(v, fb);
    return Math.max(min, Math.min(max, Math.round(n)));
  };

  const techCostTable = Array.isArray(obj.techCostTable)
    ? obj.techCostTable
        .map((x) => Math.max(1, Math.round(normalizeNumber(x, 0))))
        .filter((n) => Number.isFinite(n) && n > 0)
    : [];

  const reqObj: Record<string, number> = { ...def.buildingTechRequirements };
  if (obj.buildingTechRequirements && typeof obj.buildingTechRequirements === 'object') {
    for (const [lvlKey, val] of Object.entries(obj.buildingTechRequirements as Record<string, unknown>)) {
      const lvlNum = Number(lvlKey);
      if (Number.isInteger(lvlNum) && lvlNum >= 2 && lvlNum <= 50) {
        reqObj[String(lvlNum)] = clampStatValue(normalizeNumber(val, 0), 100);
      }
    }
  }

  return {
    maxTechnology: capNum(obj.maxTechnology, def.maxTechnology, 1, 100),
    maxSecurity: capNum(obj.maxSecurity, def.maxSecurity, 1, 100),
    maxHealth: capNum(obj.maxHealth, def.maxHealth, 1, 100),
    maxUnemployment: capNum(obj.maxUnemployment, def.maxUnemployment, 1, 100),
    maxWelfare: capNum(obj.maxWelfare, def.maxWelfare, 1, 100),
    techGainPerUpgrade: capNum(obj.techGainPerUpgrade, def.techGainPerUpgrade, 1, 50),
    techCostTable: techCostTable.length > 0 ? techCostTable : def.techCostTable,
    techExtraStepCost: capNum(obj.techExtraStepCost, def.techExtraStepCost, 1),
    buildingMaxLevel: capNum(obj.buildingMaxLevel, def.buildingMaxLevel, 2, 50),
    buildingTechRequirements: reqObj,
    securityWorkforceCost: capNum(obj.securityWorkforceCost, def.securityWorkforceCost, 1),
    securityGain: capNum(obj.securityGain, def.securityGain, 1, 100),
    healthMoneyCost: capNum(obj.healthMoneyCost, def.healthMoneyCost, 1),
    healthGain: capNum(obj.healthGain, def.healthGain, 1, 100),
    unemploymentMoneyCost: capNum(obj.unemploymentMoneyCost, def.unemploymentMoneyCost, 0),
    unemploymentWorkforceCost: capNum(obj.unemploymentWorkforceCost, def.unemploymentWorkforceCost, 1),
    unemploymentReduction: capNum(obj.unemploymentReduction, def.unemploymentReduction, 1, 100),
    welfareMoneyCost: capNum(obj.welfareMoneyCost, def.welfareMoneyCost, 1),
    welfareBaseGain: capNum(obj.welfareBaseGain, def.welfareBaseGain, 1, 100),
    welfareGoodHealthThreshold: capNum(obj.welfareGoodHealthThreshold, def.welfareGoodHealthThreshold, 0, 100),
    welfareHighHealthBonus: capNum(obj.welfareHighHealthBonus, def.welfareHighHealthBonus, 0, 50),
    welfareLowHealthThreshold: capNum(obj.welfareLowHealthThreshold, def.welfareLowHealthThreshold, 0, 100),
    welfareLowHealthPenalty: capNum(obj.welfareLowHealthPenalty, def.welfareLowHealthPenalty, 0, 50),
    welfareGoodSecurityThreshold: capNum(obj.welfareGoodSecurityThreshold, def.welfareGoodSecurityThreshold, 0, 100),
    welfareHighSecurityBonus: capNum(obj.welfareHighSecurityBonus, def.welfareHighSecurityBonus, 0, 50),
    welfareLowSecurityThreshold: capNum(obj.welfareLowSecurityThreshold, def.welfareLowSecurityThreshold, 0, 100),
    welfareLowSecurityPenalty: capNum(obj.welfareLowSecurityPenalty, def.welfareLowSecurityPenalty, 0, 50),
    welfareHighUnemploymentThreshold: capNum(obj.welfareHighUnemploymentThreshold, def.welfareHighUnemploymentThreshold, 0, 100),
    welfareHighUnemploymentPenalty: capNum(obj.welfareHighUnemploymentPenalty, def.welfareHighUnemploymentPenalty, 0, 50),
    welfareEconomicBonusThreshold: capNum(obj.welfareEconomicBonusThreshold, def.welfareEconomicBonusThreshold, 0),
    welfareEconomicBonus: capNum(obj.welfareEconomicBonus, def.welfareEconomicBonus, 0, 50),
    welfareOnHealthUpgrade: capNum(obj.welfareOnHealthUpgrade, def.welfareOnHealthUpgrade, 0, 20),
    welfareOnSecurityUpgrade: capNum(obj.welfareOnSecurityUpgrade, def.welfareOnSecurityUpgrade, 0, 20),
    welfareOnUnemploymentFix: capNum(obj.welfareOnUnemploymentFix, def.welfareOnUnemploymentFix, 0, 20),
    welfarePenaltyOnAttack: capNum(obj.welfarePenaltyOnAttack, def.welfarePenaltyOnAttack, 0, 50),
  };
}

export function normalizeMissileConfig(raw: unknown): MissileNuclearConfig {
  const def = createDefaultMissileConfig();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const capNum = (v: unknown, fb: number, min = 0, max = 500_000_000) => {
    const n = normalizeNumber(v, fb);
    return Math.max(min, Math.min(max, Math.round(n)));
  };
  return {
    maxInterceptionCap: capNum(obj.maxInterceptionCap, def.maxInterceptionCap, 10, 99),
    defenseStrengthWeight: capNum(obj.defenseStrengthWeight, def.defenseStrengthWeight, 0, 200),
    interceptionProbability: capNum(obj.interceptionProbability, def.interceptionProbability ?? 25, 0, 100),
    nuclearPopulationLossPercent: capNum(obj.nuclearPopulationLossPercent, def.nuclearPopulationLossPercent, 0, 100),
    nuclearTreasuryLossPercent: capNum(obj.nuclearTreasuryLossPercent, def.nuclearTreasuryLossPercent, 0, 100),
    nuclearWelfarePenalty: capNum(obj.nuclearWelfarePenalty, def.nuclearWelfarePenalty, 0, 100),
    reconstructionMoneyCost: capNum(obj.reconstructionMoneyCost, def.reconstructionMoneyCost, 0),
    reconstructionWorkforceCost: capNum(obj.reconstructionWorkforceCost, def.reconstructionWorkforceCost, 0),
    reconstructionDurationSeconds: capNum(obj.reconstructionDurationSeconds, def.reconstructionDurationSeconds, 5, 604_800),
  };
}

export function normalizeForeignBaseLimits(raw: unknown): ForeignBaseCapacityConfig {
  const def = createDefaultForeignBaseLimits();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const capNum = (v: unknown, fb: number, min = 0, max = 100_000_000) => {
    const n = normalizeNumber(v, fb);
    return Math.max(min, Math.min(max, Math.round(n)));
  };
  const categoryCaps: Partial<Record<ForeignBaseTransferKey, number>> = {};
  if (obj.categoryCaps && typeof obj.categoryCaps === 'object') {
    for (const [k, v] of Object.entries(obj.categoryCaps as Record<string, unknown>)) {
      const n = normalizeNumber(v, NaN);
      if (Number.isFinite(n) && n >= 0) {
        categoryCaps[k as ForeignBaseTransferKey] = Math.round(n);
      }
    }
  }
  return {
    maxInfantry: capNum(obj.maxInfantry, def.maxInfantry, 0),
    maxMissiles: capNum(obj.maxMissiles, def.maxMissiles, 0),
    maxArmorAndVehicles: capNum(obj.maxArmorAndVehicles, def.maxArmorAndVehicles, 0),
    maxAirUnits: capNum(obj.maxAirUnits, def.maxAirUnits, 0),
    categoryCaps,
  };
}

export function normalizeCyberEspionageConfig(raw: unknown): CyberEspionageConfig {
  const def = createDefaultCyberEspionageConfig();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const validRes = new Set<UpgradeResourceKey>([
    'food', 'treasury', 'workforce', 'iron', 'steel', 'gasoline', 'diesel', 'uranium', 'diamonds',
  ]);
  const costs = Array.isArray(obj.costs)
    ? obj.costs
        .filter((c) => c && typeof c === 'object' && validRes.has((c as Record<string, unknown>).resource as UpgradeResourceKey))
        .map((c) => {
          const item = c as Record<string, unknown>;
          return {
            resource: item.resource as UpgradeResourceKey,
            amount: Math.max(0, Math.round(normalizeNumber(item.amount, 0))),
            enabled: item.enabled !== false,
          };
        })
    : def.costs;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : def.enabled,
    costs: costs.length > 0 ? costs : def.costs,
  };
}

export function normalizeTradeLimitsConfig(raw: unknown): TradeLimitsConfig {
  const def = createDefaultTradeLimitsConfig();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const normRoute = (rawRoute: unknown, fb: TradeRouteLimitConfig): TradeRouteLimitConfig => {
    if (!rawRoute || typeof rawRoute !== 'object') return fb;
    const rObj = rawRoute as Record<string, unknown>;
    const rawCats =
      rObj.enabledCategories && typeof rObj.enabledCategories === 'object'
        ? (rObj.enabledCategories as Record<string, unknown>)
        : {};
    const perItemMaxShipment: Partial<Record<TradeableItemKey, number>> = {};
    const rawPerItem =
      rObj.perItemMaxShipment && typeof rObj.perItemMaxShipment === 'object'
        ? (rObj.perItemMaxShipment as Record<string, unknown>)
        : {};
    for (const [k, v] of Object.entries(rawPerItem)) {
      if (k === 'nuclearMissiles') continue;
      const n = normalizeNumber(v, NaN);
      if (Number.isFinite(n) && n >= 0) {
        perItemMaxShipment[k as TradeableItemKey] = Math.round(n);
      }
    }
    return {
      maxPerShipment: Math.max(1, Math.round(normalizeNumber(rObj.maxPerShipment, fb.maxPerShipment))),
      maxPerCycle: Math.max(1, Math.round(normalizeNumber(rObj.maxPerCycle, fb.maxPerCycle))),
      cycleWindowSeconds: Math.max(60, Math.round(normalizeNumber(rObj.cycleWindowSeconds, fb.cycleWindowSeconds))),
      enabledCategories: {
        resources: typeof rawCats.resources === 'boolean' ? rawCats.resources : fb.enabledCategories.resources,
        missiles: typeof rawCats.missiles === 'boolean' ? rawCats.missiles : fb.enabledCategories.missiles,
        military: typeof rawCats.military === 'boolean' ? rawCats.military : fb.enabledCategories.military,
      },
      perItemMaxShipment,
    };
  };
  return {
    air: normRoute(obj.air, def.air),
    sea: normRoute(obj.sea, def.sea),
  };
}

function normalizeNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

export function validateDatabasePayload(raw: unknown): WopDatabase {
  if (!raw || typeof raw !== 'object') {
    throw new Error('ساختار فایل دیتابیس نامعتبر است.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.countries) || obj.countries.length === 0) {
    throw new Error('لیست کشورها در فایل دیتابیس یافت نشد یا خالی است.');
  }

  const fallback = createInitialDatabase();
  const rawVersion = normalizeNumber(obj.version, 1);
  const merged: WopDatabase = {
    version: CURRENT_DB_VERSION,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    countries: obj.countries.map((c: unknown) => {
      const country = c as Record<string, unknown>;
      if (!country || typeof country !== 'object' || typeof country.id !== 'string' || typeof country.name !== 'string') {
        throw new Error('اطلاعات یکی از کشورها ناقص است.');
      }
      if (!Array.isArray(country.cities)) {
        throw new Error(`لیست شهرهای کشور ${country.name} نامعتبر است.`);
      }
      const rawStats = (country.stats && typeof country.stats === 'object' ? country.stats : {}) as Record<string, unknown>;
      const cities = (country.cities as Array<Record<string, unknown>>).map((cItem) => {
        const st = cItem.status;
        const popNum = Math.max(0, Math.floor(normalizeNumber(cItem.population, 0)));
        // Update 8 & Update 20: destroyed or zero-population cities remain permanently destroyed & inactive
        const status =
          st === 'destroyed' || st === 'reconstructing' || popNum <= 0
            ? 'destroyed'
            : 'operational';
        return {
          ...cItem,
          population: status === 'destroyed' ? 0 : popNum,
          status,
          reconstructionStartedAt: null,
          reconstructionEndsAt: null,
        };
      });
      const matchedProfile = findRebalancedProfileForCountry(
        country.id,
        country.name,
        typeof country.flag === 'string' ? country.flag : undefined,
      );
      let migratedCities = cities;
      if (rawVersion < 18 && matchedProfile?.cities) {
        const canonicalOwnerByCityName = new Map<string, string>();
        for (const p of REBALANCED_COUNTRY_PROFILES) {
          for (const pc of p.cities ?? []) {
            canonicalOwnerByCityName.set(pc.name.trim(), p.key);
          }
        }
        const ownDefaultNames = new Set(matchedProfile.cities.map((pc) => pc.name.trim()));
        const filteredCities = cities.filter((cItem) => {
          const cName = String((cItem as { name?: unknown }).name ?? '').trim();
          const ownerKey = canonicalOwnerByCityName.get(cName);
          if (ownerKey && ownerKey !== matchedProfile.key && !ownDefaultNames.has(cName)) {
            return false;
          }
          return true;
        });
        if (filteredCities.length > 0) {
          migratedCities = filteredCities;
        }
      }
      const rawMil = (country.military && typeof country.military === 'object'
        ? { ...(country.military as Record<string, unknown>) }
        : {}) as Record<string, unknown>;
      delete rawMil.doomsdayPlanes;
      // Update 8: Cyber Engineering is quantity-based; safely migrate legacy permanent unlock without granting unlimited uses
      const migratedCyberUses =
        typeof country.cyberEspionageUses === 'number' && Number.isFinite(country.cyberEspionageUses)
          ? Math.max(0, Math.floor(country.cyberEspionageUses))
          : country.cyberEspionageUnlocked === true
            ? 1
            : 0;
      const isSuper = Boolean(country.isSuperpower);
      const rawStatus = typeof country.status === 'string' ? country.status.trim() : '';
      const migratedStatus =
        rawVersion < 13 &&
        !isSuper &&
        (!rawStatus ||
          /^(شما کشوری ساده هستید|کشور عادی|کشور سطح\s*[123]|درجه\s*[123]|level\s*[123]|tier\s*[123])$/i.test(
            rawStatus.replace(/[٠-٩۰-۹]/g, (d) => String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) % 10)),
          ))
          ? getDefaultStatusForProfileTier(matchedProfile?.tier)
          : rawStatus || (isSuper ? 'ابرقدرت' : 'کشور سطح ۳');
      let migratedBuildings = country.buildings as WopDatabase['countries'][number]['buildings'] | undefined;
      let migratedStats = rawStats;
      let migratedEconomy = country.economy;
      let migratedResources = country.resources;
      let migratedMilitary = rawMil;
      let migratedSuperBonusApplied = Boolean(country.superpowerBonusApplied);
      if (rawVersion < 16 && matchedProfile && migratedBuildings && typeof migratedBuildings === 'object') {
        const isUnclaimed = country.leaderId === null || country.leaderId === undefined;
        if (isUnclaimed || matchedProfile.tier === 'level2') {
          const curEcon =
            country.economy && typeof country.economy === 'object'
              ? (country.economy as Record<string, unknown>)
              : {};
          const curDiamonds = Math.max(0, Math.round(normalizeNumber(curEcon.diamonds, 0)));
          migratedStats = { ...matchedProfile.stats };
          migratedEconomy = {
            ...matchedProfile.economy,
            diamonds: Math.max(curDiamonds, matchedProfile.economy.diamonds),
          };
          migratedResources = { ...matchedProfile.resources };
          migratedBuildings = JSON.parse(JSON.stringify(matchedProfile.buildings)) as WopDatabase['countries'][number]['buildings'];
          migratedMilitary = { ...matchedProfile.military };
          migratedSuperBonusApplied = false;
        } else {
          const nextB = { ...migratedBuildings } as Record<string, { level: number; upgradeCost: number }>;
          for (const [bKey, defEntry] of Object.entries(matchedProfile.buildings)) {
            const curEntry = nextB[bKey];
            const curLvl = curEntry && typeof curEntry.level === 'number' && Number.isFinite(curEntry.level)
              ? Math.max(0, Math.round(curEntry.level))
              : 0;
            const nextLvl =
              matchedProfile.tier === 'level3' && (rawVersion === 14 || rawVersion === 15)
                ? defEntry.level
                : Math.max(curLvl, defEntry.level);
            const ratePerLevel = defEntry.level > 0 ? defEntry.upgradeCost / defEntry.level : 0;
            nextB[bKey] = {
              level: nextLvl,
              upgradeCost: ratePerLevel > 0 ? Math.round(nextLvl * ratePerLevel) : defEntry.upgradeCost,
            };
          }
          migratedBuildings = nextB as unknown as WopDatabase['countries'][number]['buildings'];
        }
      }
      const effStats = migratedStats as Record<string, unknown>;
      const effMil = migratedMilitary as Record<string, unknown>;
      let migratedAppliedSuperBonus = country.appliedSuperpowerBonus as
        | { diamonds?: number; [k: string]: unknown }
        | undefined;
      if (rawVersion < 18) {
        const baseEcon =
          migratedEconomy && typeof migratedEconomy === 'object'
            ? { ...(migratedEconomy as Record<string, unknown>) }
            : {};
        baseEcon.diamonds = isSuper ? 10 : 5;
        migratedEconomy = baseEcon as unknown as WopDatabase['countries'][number]['economy'];
        if (migratedAppliedSuperBonus && typeof migratedAppliedSuperBonus === 'object') {
          migratedAppliedSuperBonus = { ...migratedAppliedSuperBonus, diamonds: 5 };
        }
      }
      return {
        isSuperpower: false,
        seaRadioactiveUntil: null,
        leaderAssignedAt: null,
        groupTitle: null,
        ...country,
        ...(migratedEconomy ? { economy: migratedEconomy } : {}),
        ...(migratedResources ? { resources: migratedResources } : {}),
        ...(migratedBuildings ? { buildings: migratedBuildings } : {}),
        ...(migratedAppliedSuperBonus ? { appliedSuperpowerBonus: migratedAppliedSuperBonus } : {}),
        status: migratedStatus,
        superpowerBonusApplied: migratedSuperBonusApplied,
        military: effMil,
        cyberEspionageUses: migratedCyberUses,
        cyberEspionageUnlocked: false,
        cities: migratedCities,
        stats: {
          technology: clampStatValue(normalizeNumber(effStats.technology, 20), 100),
          welfare: clampStatValue(normalizeNumber(effStats.welfare, 50), 100),
          unemployment: clampStatValue(normalizeNumber(effStats.unemployment, 15), 100),
          health: clampStatValue(normalizeNumber(effStats.health, 40), 100),
          security: clampStatValue(normalizeNumber(effStats.security, 40), 100),
        },
      } as unknown as WopDatabase['countries'][number];
    }),
    countryDefaults:
      obj.countryDefaults && typeof obj.countryDefaults === 'object'
        ? (obj.countryDefaults as Record<string, CountryDefaultRecord>)
        : {},
    leaderHistory: Array.isArray(obj.leaderHistory)
      ? (obj.leaderHistory as WopDatabase['leaderHistory'])
      : [],
    admins: Array.isArray(obj.admins) ? (obj.admins as WopDatabase['admins']) : [],
    users: obj.users && typeof obj.users === 'object' ? (obj.users as WopDatabase['users']) : {},
    bannedUsers:
      obj.bannedUsers && typeof obj.bannedUsers === 'object'
        ? (obj.bannedUsers as WopDatabase['bannedUsers'])
        : {},
    shopPurchases: Array.isArray(obj.shopPurchases)
      ? (obj.shopPurchases as WopDatabase['shopPurchases'])
      : [],
    shopPackages:
      Array.isArray(obj.shopPackages) && obj.shopPackages.length > 0
        ? (obj.shopPackages as WopDatabase['shopPackages'])
        : createDefaultShopPackages(),
    shopOrders: Array.isArray(obj.shopOrders)
      ? (obj.shopOrders as WopDatabase['shopOrders'])
      : [],
    broadcasts: Array.isArray(obj.broadcasts) ? (obj.broadcasts as WopDatabase['broadcasts']) : [],
    statements: Array.isArray(obj.statements) ? (obj.statements as WopDatabase['statements']) : [],
    upgradeRecipes: (() => {
      const defaults = createDefaultUpgradeRecipes();
      if (!Array.isArray(obj.upgradeRecipes) || obj.upgradeRecipes.length === 0) {
        return defaults;
      }
      const existingList = (obj.upgradeRecipes as Array<{ id: string }>).filter(
        (item) => String(item.id) !== 'doomsdayPlanes',
      ) as WopDatabase['upgradeRecipes'];
      const defaultMap = new Map(defaults.map((d) => [d.id, d]));
      const mergedRecipes: WopDatabase['upgradeRecipes'] = existingList.map((item) => {
        const def = defaultMap.get(item.id);
        return {
          ...item,
          category: item.category ?? def?.category ?? 'resources',
        };
      });
      const existingIds = new Set(mergedRecipes.map((r) => r.id));
      for (const def of defaults) {
        if (!existingIds.has(def.id)) {
          mergedRecipes.push(def);
        }
      }
      return mergedRecipes;
    })(),
    missilePowers: (() => {
      const defaults = createDefaultMissilePowers();
      const defaultMap = new Map(defaults.map((d) => [d.id, d]));
      const legacyMissileCfg =
        obj.settings && typeof obj.settings === 'object'
          ? ((obj.settings as Record<string, unknown>).missileConfig as Record<string, unknown> | undefined)
          : undefined;
      if (!Array.isArray(obj.missilePowers) || obj.missilePowers.length === 0) {
        return defaults;
      }
      const existingList = obj.missilePowers as Array<Partial<WopDatabase['missilePowers'][number]> & { id: WopDatabase['missilePowers'][number]['id'] }>;
      const mergedPowers: WopDatabase['missilePowers'] = existingList.map((item) => {
        const def = defaultMap.get(item.id);
        const isNuke = item.id === 'nuclearMissiles';
        const migratedPopPct =
          typeof item.populationLossPercent === 'number' && Number.isFinite(item.populationLossPercent)
            ? Math.max(0, Math.min(100, item.populationLossPercent))
            : isNuke && legacyMissileCfg && typeof legacyMissileCfg.nuclearPopulationLossPercent === 'number'
              ? Math.max(0, Math.min(100, legacyMissileCfg.nuclearPopulationLossPercent))
              : def?.populationLossPercent ?? 5;
        const migratedTrsPct =
          typeof item.treasuryLossPercent === 'number' && Number.isFinite(item.treasuryLossPercent)
            ? Math.max(0, Math.min(100, item.treasuryLossPercent))
            : isNuke && legacyMissileCfg && typeof legacyMissileCfg.nuclearTreasuryLossPercent === 'number'
              ? Math.max(0, Math.min(100, legacyMissileCfg.nuclearTreasuryLossPercent))
              : def?.treasuryLossPercent ?? 4;
        const migratedIntercept =
          typeof item.interceptionProbability === 'number' && Number.isFinite(item.interceptionProbability)
            ? Math.max(0, Math.min(100, Math.round(item.interceptionProbability)))
            : def?.interceptionProbability ?? 25;
        return {
          id: item.id,
          label: item.label ?? def?.label ?? item.id,
          interceptionProbability: migratedIntercept,
          populationLossPercent: Math.round(migratedPopPct * 100) / 100,
          treasuryLossPercent: Math.round(migratedTrsPct * 100) / 100,
          populationDamage: item.populationDamage ?? def?.populationDamage,
          treasuryDamage: item.treasuryDamage ?? def?.treasuryDamage,
        };
      });
      const existingIds = new Set(mergedPowers.map((p) => p.id));
      for (const def of defaults) {
        if (!existingIds.has(def.id)) {
          mergedPowers.push(def);
        }
      }
      return mergedPowers;
    })(),
    marketItems: (() => {
      const defaults = createDefaultMarketItems();
      if (!Array.isArray(obj.marketItems) || obj.marketItems.length === 0) {
        return defaults;
      }
      const existingList = obj.marketItems as WopDatabase['marketItems'];
      const mergedItems: WopDatabase['marketItems'] = existingList.map((item) => {
        const limit =
          typeof item.dailyLimit === 'number' && Number.isFinite(item.dailyLimit)
            ? Math.max(0, Math.round(item.dailyLimit))
            : 100000;
        const remaining =
          typeof item.dailyRemaining === 'number' && Number.isFinite(item.dailyRemaining)
            ? Math.max(0, Math.round(item.dailyRemaining))
            : limit;
        return {
          ...item,
          enabled: item.enabled !== false,
          targetResource: item.targetResource ?? (['gasoline', 'workforce', 'diesel', 'steel', 'iron', 'uranium', 'food'].includes(item.id) ? (item.id as UpgradeResourceKey) : 'food'),
          sellResource: item.sellResource ?? 'treasury',
          trendPercent: Number.isFinite(item.trendPercent) ? item.trendPercent : 0,
          dailyLimit: limit,
          dailyRemaining: remaining,
          dailySold:
            typeof item.dailySold === 'number' && Number.isFinite(item.dailySold)
              ? Math.max(0, Math.round(item.dailySold))
              : 0,
          totalSold:
            typeof item.totalSold === 'number' && Number.isFinite(item.totalSold)
              ? Math.max(0, Math.round(item.totalSold))
              : 0,
          lastResetDate:
            typeof item.lastResetDate === 'string' && item.lastResetDate.trim()
              ? item.lastResetDate.trim()
              : null,
          buyCosts: Array.isArray(item.buyCosts) && item.buyCosts.length > 0
            ? item.buyCosts.map((c) => ({ ...c, enabled: c.enabled !== false }))
            : [{ resource: 'treasury', amount: 100000, enabled: true }],
        };
      });
      const existingIds = new Set(mergedItems.map((m) => m.id));
      for (const def of defaults) {
        if (!existingIds.has(def.id)) {
          mergedItems.push(def);
        }
      }
      return mergedItems;
    })(),
    pendingMarketSuggestion:
      obj.pendingMarketSuggestion && typeof obj.pendingMarketSuggestion === 'object'
        ? (obj.pendingMarketSuggestion as WopDatabase['pendingMarketSuggestion'])
        : null,
    trades: Array.isArray(obj.trades) ? (obj.trades as WopDatabase['trades']) : [],
    foreignBaseRequests: Array.isArray(obj.foreignBaseRequests)
      ? (obj.foreignBaseRequests as ForeignBaseRequest[])
      : [],
    foreignMilitaryBases: (() => {
      if (!Array.isArray(obj.foreignMilitaryBases)) return [];
      const seenActiveCities = new Set<string>();
      const validBases: ForeignMilitaryBase[] = [];
      for (const item of obj.foreignMilitaryBases as ForeignMilitaryBase[]) {
        if (!item || typeof item !== 'object' || !item.id || !item.hostCityId) continue;
        if (item.ownerCountryId === item.hostCountryId) continue;
        if (item.status === 'active') {
          if (seenActiveCities.has(item.hostCityId)) continue;
          seenActiveCities.add(item.hostCityId);
        }
        const normalizedInv: Partial<Record<ForeignBaseTransferKey, number>> = {};
        if (item.inventory && typeof item.inventory === 'object') {
          for (const [k, v] of Object.entries(item.inventory as Record<string, unknown>)) {
            const num = normalizeNumber(v, 0);
            if (num > 0) normalizedInv[k as ForeignBaseTransferKey] = Math.floor(num);
          }
        }
        validBases.push({
          ...item,
          inventory: normalizedInv,
        });
      }
      return validBases;
    })(),
    groundWars: Array.isArray(obj.groundWars) ? (obj.groundWars as GroundWarRecord[]) : [],
    baseTroopDeployments: Array.isArray(obj.baseTroopDeployments)
      ? (obj.baseTroopDeployments as BaseTroopDeployment[])
      : [],
    baseAssistanceRequests: Array.isArray(obj.baseAssistanceRequests)
      ? (obj.baseAssistanceRequests as BaseAssistanceRequest[])
      : [],
    missileAttackRecords: Array.isArray(obj.missileAttackRecords)
      ? (obj.missileAttackRecords as MissileAttackRecord[])
      : [],
    cityReconstructions: Array.isArray(obj.cityReconstructions)
      ? (obj.cityReconstructions as CityReconstructionRecord[])
      : [],
    globalRewards: Array.isArray(obj.globalRewards)
      ? (obj.globalRewards as GlobalRewardRecord[])
      : [],
    weeklyProductionLogs: Array.isArray(obj.weeklyProductionLogs)
      ? (obj.weeklyProductionLogs as WeeklyProductionRecord[])
      : [],
    changelogs: (() => {
      const existing = Array.isArray(obj.changelogs) ? (obj.changelogs as ChangelogRecord[]) : [];
      if (existing.length === 0) return fallback.changelogs;
      const existingIds = new Set(existing.map((c) => c.id));
      const missingDefaults = (fallback.changelogs ?? []).filter((c) => !existingIds.has(c.id));
      return [...missingDefaults, ...existing];
    })(),
    colonizations: Array.isArray(obj.colonizations)
      ? (obj.colonizations as ColonizationAgreement[]).map((col) =>
          col &&
          (rawVersion < 11 ||
            (col.superpowerSharePercent === 60 && col.targetSharePercent === 40))
            ? {
                ...col,
                superpowerSharePercent: 40,
                targetSharePercent: 60,
              }
            : col,
        )
      : [],
    landExpeditions: Array.isArray(obj.landExpeditions)
      ? (obj.landExpeditions as LandExpeditionRecord[])
      : [],
    lockedTreasuryRewards: Array.isArray(obj.lockedTreasuryRewards)
      ? (obj.lockedTreasuryRewards as LockedTreasuryReward[])
      : [],
    cityOwnershipHistory: Array.isArray(obj.cityOwnershipHistory)
      ? (obj.cityOwnershipHistory as CityOwnershipHistoryRecord[])
      : [],
    complaints: Array.isArray(obj.complaints) ? obj.complaints : [],
    lastChannelLinksBroadcastAt:
      typeof obj.lastChannelLinksBroadcastAt === 'string' ? obj.lastChannelLinksBroadcastAt : null,
    processedChannelBroadcastCycles:
      obj.processedChannelBroadcastCycles && typeof obj.processedChannelBroadcastCycles === 'object'
        ? (obj.processedChannelBroadcastCycles as Record<string, string>)
        : {},
    processedMissileCallbacks:
      obj.processedMissileCallbacks && typeof obj.processedMissileCallbacks === 'object'
        ? (obj.processedMissileCallbacks as Record<string, string>)
        : {},
    processedRewardKeys:
      obj.processedRewardKeys && typeof obj.processedRewardKeys === 'object'
        ? (obj.processedRewardKeys as Record<string, string>)
        : {},
    processedBaseTransfers:
      obj.processedBaseTransfers && typeof obj.processedBaseTransfers === 'object'
        ? (obj.processedBaseTransfers as Record<string, string>)
        : {},
    processedBaseDeployments:
      obj.processedBaseDeployments && typeof obj.processedBaseDeployments === 'object'
        ? (obj.processedBaseDeployments as Record<string, string>)
        : {},
    processedWeeklyCycles:
      obj.processedWeeklyCycles && typeof obj.processedWeeklyCycles === 'object'
        ? (obj.processedWeeklyCycles as Record<string, string>)
        : {},
    processedExpeditions:
      obj.processedExpeditions && typeof obj.processedExpeditions === 'object'
        ? (obj.processedExpeditions as Record<string, string>)
        : {},
    processedEspionageDiscoveries:
      obj.processedEspionageDiscoveries && typeof obj.processedEspionageDiscoveries === 'object'
        ? (obj.processedEspionageDiscoveries as Record<string, string>)
        : {},
    processedEspionageCallbacks:
      obj.processedEspionageCallbacks && typeof obj.processedEspionageCallbacks === 'object'
        ? (obj.processedEspionageCallbacks as Record<string, string>)
        : {},
    processedMainGroupReportDates:
      obj.processedMainGroupReportDates && typeof obj.processedMainGroupReportDates === 'object'
        ? (obj.processedMainGroupReportDates as Record<string, string>)
        : {},
    processedTopRankingsDates:
      obj.processedTopRankingsDates && typeof obj.processedTopRankingsDates === 'object'
        ? (obj.processedTopRankingsDates as Record<string, string>)
        : {},
    processedMarketResetDates:
      obj.processedMarketResetDates && typeof obj.processedMarketResetDates === 'object'
        ? (obj.processedMarketResetDates as Record<string, string>)
        : {},
    marketTransactions: Array.isArray(obj.marketTransactions)
      ? (obj.marketTransactions as MarketTransactionRecord[])
      : [],
    settings: {
      ...fallback.settings,
      ...(obj.settings && typeof obj.settings === 'object' ? (obj.settings as Partial<WopDatabase['settings']>) : {}),
      mainChannelId: (() => {
        const cur =
          obj.settings && typeof (obj.settings as Partial<WopDatabase['settings']>).mainChannelId === 'string'
            ? (obj.settings as Partial<WopDatabase['settings']>).mainChannelId!.trim()
            : '';
        if (!cur || (rawVersion < 6 && cur === '@WOP_Official')) {
          return fallback.settings.mainChannelId;
        }
        return cur;
      })(),
      updatesChannelId:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).updatesChannelId === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).updatesChannelId?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).updatesChannelId!.trim()
          : null,
      eventsChannelId:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).eventsChannelId === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).eventsChannelId?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).eventsChannelId!.trim()
          : null,
      tradeChannelId:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).tradeChannelId === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).tradeChannelId?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).tradeChannelId!.trim()
          : fallback.settings.tradeChannelId,
      tradeTransitSeconds:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).tradeTransitSeconds === 'number' &&
        Number.isFinite((obj.settings as Partial<WopDatabase['settings']>).tradeTransitSeconds)
          ? rawVersion < 2 && (obj.settings as Partial<WopDatabase['settings']>).tradeTransitSeconds === 90
            ? 240
            : Math.max(
                15,
                Math.min(3600, Math.round((obj.settings as Partial<WopDatabase['settings']>).tradeTransitSeconds!)),
              )
          : fallback.settings.tradeTransitSeconds,
      tradeSeaPhoto:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).tradeSeaPhoto === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).tradeSeaPhoto?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).tradeSeaPhoto!.trim()
          : null,
      tradeAirPhoto:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).tradeAirPhoto === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).tradeAirPhoto?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).tradeAirPhoto!.trim()
          : null,
      landExpeditionImageFileId:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).landExpeditionImageFileId === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).landExpeditionImageFileId?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).landExpeditionImageFileId!.trim()
          : null,
      tradeSeaLaunchText:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).tradeSeaLaunchText === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).tradeSeaLaunchText?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).tradeSeaLaunchText!.trim()
          : fallback.settings.tradeSeaLaunchText,
      tradeAirLaunchText:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).tradeAirLaunchText === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).tradeAirLaunchText?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).tradeAirLaunchText!.trim()
          : fallback.settings.tradeAirLaunchText,
      complaintGroupId: (() => {
        const raw =
          obj.settings && typeof obj.settings === 'object'
            ? (obj.settings as Partial<WopDatabase['settings']>).complaintGroupId
            : undefined;
        if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw !== 0) return raw;
        if (typeof raw === 'string' && raw.trim()) {
          const t = raw.trim();
          return /^-?\d+$/.test(t) ? Number(t) : t;
        }
        return null;
      })(),
      complaintTopicId: (() => {
        const raw =
          obj.settings && typeof obj.settings === 'object'
            ? (obj.settings as Partial<WopDatabase['settings']>).complaintTopicId
            : undefined;
        return typeof raw === 'number' && Number.isInteger(raw) && raw > 0 ? raw : null;
      })(),
      developmentConfig: (() => {
        const devCfg = normalizeDevelopmentConfig(
          obj.settings && typeof obj.settings === 'object'
            ? (obj.settings as Partial<WopDatabase['settings']>).developmentConfig
            : undefined,
        );
        if (rawVersion < 16 && devCfg.buildingMaxLevel <= 10) {
          const defDev = createDefaultDevelopmentConfig();
          devCfg.buildingMaxLevel = defDev.buildingMaxLevel;
          devCfg.buildingTechRequirements = { ...defDev.buildingTechRequirements };
        }
        return devCfg;
      })(),
      missileConfig: normalizeMissileConfig(
        obj.settings && typeof obj.settings === 'object'
          ? (obj.settings as Partial<WopDatabase['settings']>).missileConfig
          : undefined,
      ),
      foreignBaseLimits: normalizeForeignBaseLimits(
        obj.settings && typeof obj.settings === 'object'
          ? (obj.settings as Partial<WopDatabase['settings']>).foreignBaseLimits
          : undefined,
      ),
      cyberEspionageConfig: normalizeCyberEspionageConfig(
        obj.settings && typeof obj.settings === 'object'
          ? (obj.settings as Partial<WopDatabase['settings']>).cyberEspionageConfig
          : undefined,
      ),
      tradeLimitsConfig: normalizeTradeLimitsConfig(
        obj.settings && typeof obj.settings === 'object'
          ? (obj.settings as Partial<WopDatabase['settings']>).tradeLimitsConfig
          : undefined,
      ),
      channelLinksBroadcastIntervalSeconds: (() => {
        const rawInterval =
          obj.settings &&
          typeof (obj.settings as Partial<WopDatabase['settings']>).channelLinksBroadcastIntervalSeconds === 'number' &&
          Number.isFinite((obj.settings as Partial<WopDatabase['settings']>).channelLinksBroadcastIntervalSeconds)
            ? Math.max(60, Math.round((obj.settings as Partial<WopDatabase['settings']>).channelLinksBroadcastIntervalSeconds!))
            : 43200;
        if (rawVersion < 17 && rawInterval === 21600) {
          return 43200;
        }
        return rawInterval;
      })(),
      mainGroupId: (() => {
        const raw =
          obj.settings && typeof obj.settings === 'object'
            ? (obj.settings as Partial<WopDatabase['settings']>).mainGroupId
            : undefined;
        if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw < 0) return raw;
        if (typeof raw === 'string' && raw.trim()) {
          const t = raw.trim();
          if (/^-\d+$/.test(t)) return Number(t);
          return t;
        }
        return null;
      })(),
      mainGroupTopicId: (() => {
        const raw =
          obj.settings && typeof obj.settings === 'object'
            ? (obj.settings as Partial<WopDatabase['settings']>).mainGroupTopicId
            : undefined;
        return typeof raw === 'number' && Number.isInteger(raw) && raw > 0 ? raw : null;
      })(),
      mainGroupReportTime:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).mainGroupReportTime === 'string' &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test((obj.settings as Partial<WopDatabase['settings']>).mainGroupReportTime!.trim())
          ? (obj.settings as Partial<WopDatabase['settings']>).mainGroupReportTime!.trim()
          : '00:00',
      mainGroupReportEnabled:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).mainGroupReportEnabled === 'boolean'
          ? (obj.settings as Partial<WopDatabase['settings']>).mainGroupReportEnabled!
          : true,
      mainGroupReportTimezone:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).mainGroupReportTimezone === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).mainGroupReportTimezone?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).mainGroupReportTimezone!.trim()
          : 'Asia/Tehran',
      lastMainGroupReportDate:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).lastMainGroupReportDate === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).lastMainGroupReportDate?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).lastMainGroupReportDate!.trim()
          : null,
      marketResetTime:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).marketResetTime === 'string' &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test((obj.settings as Partial<WopDatabase['settings']>).marketResetTime!.trim())
          ? (obj.settings as Partial<WopDatabase['settings']>).marketResetTime!.trim()
          : '00:00',
      marketResetTimezone:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).marketResetTimezone === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).marketResetTimezone?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).marketResetTimezone!.trim()
          : 'Asia/Tehran',
      lastMarketResetDate:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).lastMarketResetDate === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).lastMarketResetDate?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).lastMarketResetDate!.trim()
          : null,
      lastGlobalUpgradeAt:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).lastGlobalUpgradeAt === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).lastGlobalUpgradeAt?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).lastGlobalUpgradeAt!.trim()
          : null,
      globalUpgradeCooldownUntil:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).globalUpgradeCooldownUntil === 'string' &&
        (obj.settings as Partial<WopDatabase['settings']>).globalUpgradeCooldownUntil?.trim()
          ? (obj.settings as Partial<WopDatabase['settings']>).globalUpgradeCooldownUntil!.trim()
          : null,
      militaryUnitPowerMultipliers: (() => {
        const raw =
          obj.settings &&
          typeof (obj.settings as Partial<WopDatabase['settings']>).militaryUnitPowerMultipliers === 'object' &&
          (obj.settings as Partial<WopDatabase['settings']>).militaryUnitPowerMultipliers
            ? ((obj.settings as Partial<WopDatabase['settings']>).militaryUnitPowerMultipliers as Record<string, unknown>)
            : {};
        const out: MilitaryUnitPowerMultipliers = {};
        const allowedKeys: ConventionalMilitaryUnitKey[] = [
          'fighters',
          'bombers',
          'b2Bombers',
          'attackHelis',
          'suicideDrones',
          'infantry',
          'tanks',
          'artillery',
          'toyotaTrucks',
          'antiAir',
          'ironDome',
          'aster',
          'empDefense',
          'warships',
          'aircraftCarriers',
          'patrolBoats',
        ];
        for (const k of allowedKeys) {
          const val = raw[k];
          if (typeof val === 'number' && Number.isFinite(val)) {
            out[k] = Math.max(0, Math.min(200, Math.round(val)));
          }
        }
        return out;
      })(),
      customEmojiMap: (() => {
        const raw =
          obj.settings &&
          typeof (obj.settings as Partial<WopDatabase['settings']>).customEmojiMap === 'object' &&
          (obj.settings as Partial<WopDatabase['settings']>).customEmojiMap
            ? ((obj.settings as Partial<WopDatabase['settings']>).customEmojiMap as Record<string, unknown>)
            : {};
        const clean: Record<string, string> = {};
        for (const [k, v] of Object.entries(raw)) {
          const emojiKey = String(k ?? '').trim();
          const idStr = String(v ?? '').trim();
          if (emojiKey && /^\d{10,24}$/.test(idStr)) {
            clean[emojiKey] = idStr;
          }
        }
        return clean;
      })(),
      customEmojiMenuLocked:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).customEmojiMenuLocked === 'boolean'
          ? Boolean((obj.settings as Partial<WopDatabase['settings']>).customEmojiMenuLocked)
          : false,
      customEmojiButtonsEnabled:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).customEmojiButtonsEnabled === 'boolean'
          ? Boolean((obj.settings as Partial<WopDatabase['settings']>).customEmojiButtonsEnabled)
          : true,
      customEmojisEnabled:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).customEmojisEnabled === 'boolean'
          ? Boolean((obj.settings as Partial<WopDatabase['settings']>).customEmojisEnabled)
          : false,
      groundCampaignsEnabled:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).groundCampaignsEnabled === 'boolean'
          ? Boolean((obj.settings as Partial<WopDatabase['settings']>).groundCampaignsEnabled)
          : true,
      missileAttacksEnabled:
        obj.settings &&
        typeof (obj.settings as Partial<WopDatabase['settings']>).missileAttacksEnabled === 'boolean'
          ? Boolean((obj.settings as Partial<WopDatabase['settings']>).missileAttacksEnabled)
          : true,
      populationBoostConfig: (() => {
        const def = createDefaultPopulationBoostConfig();
        const raw =
          obj.settings &&
          typeof (obj.settings as Partial<WopDatabase['settings']>).populationBoostConfig === 'object' &&
          (obj.settings as Partial<WopDatabase['settings']>).populationBoostConfig
            ? ((obj.settings as Partial<WopDatabase['settings']>).populationBoostConfig as Partial<PopulationBoostConfig>)
            : {};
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
            typeof raw.foodCostIncrement === 'number' &&
            Number.isFinite(raw.foodCostIncrement) &&
            raw.foodCostIncrement >= 0
              ? Math.round(raw.foodCostIncrement)
              : def.foodCostIncrement,
        };
      })(),
      topRankingsConfig: (() => {
        const def = createDefaultTopRankingsConfig();
        const raw =
          obj.settings &&
          typeof (obj.settings as Partial<WopDatabase['settings']>).topRankingsConfig === 'object' &&
          (obj.settings as Partial<WopDatabase['settings']>).topRankingsConfig
            ? ((obj.settings as Partial<WopDatabase['settings']>).topRankingsConfig as Partial<TopRankingsConfig>)
            : {};
        const validCatSet = new Set<string>(ALL_TOP_RANKING_CATEGORIES);
        const rawCats = Array.isArray(raw.categories)
          ? raw.categories.filter((k): k is TopRankingCategoryKey => typeof k === 'string' && validCatSet.has(k))
          : def.categories;
        const uniqueCats = Array.from(new Set(rawCats));
        const sendTimeStr =
          typeof raw.sendTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.sendTime.trim())
            ? raw.sendTime.trim()
            : def.sendTime;
        return {
          enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
          sendTime: sendTimeStr,
          timezone: typeof raw.timezone === 'string' && raw.timezone.trim() ? raw.timezone.trim() : def.timezone,
          topCount:
            typeof raw.topCount === 'number' && Number.isFinite(raw.topCount)
              ? Math.max(1, Math.min(10, Math.round(raw.topCount)))
              : def.topCount,
          showValues: typeof raw.showValues === 'boolean' ? raw.showValues : def.showValues,
          categories: uniqueCats.length > 0 ? uniqueCats : [...def.categories],
          lastSentDate: typeof raw.lastSentDate === 'string' && raw.lastSentDate.trim() ? raw.lastSentDate.trim() : null,
        };
      })(),
    },
    sessions: obj.sessions && typeof obj.sessions === 'object' ? (obj.sessions as WopDatabase['sessions']) : {},
    activePanels:
      obj.activePanels && typeof obj.activePanels === 'object'
        ? (obj.activePanels as WopDatabase['activePanels'])
        : {},
    scheduledPanelDeletions: Array.isArray(obj.scheduledPanelDeletions)
      ? (obj.scheduledPanelDeletions as ScheduledPanelDeletionRecord[])
      : [],
    webOwners: Array.isArray(obj.webOwners) ? (obj.webOwners as WebOwnerAccount[]) : [],
    webSessions: Array.isArray(obj.webSessions) ? (obj.webSessions as WebAuthSessionRecord[]) : [],
    webTrustedDevices: Array.isArray(obj.webTrustedDevices)
      ? (obj.webTrustedDevices as WebTrustedDeviceRecord[])
      : [],
  };

  if (rawVersion < 18) {
    for (const c of merged.countries) {
      const prof = findRebalancedProfileForCountry(c.id, c.name, c.flag);
      if (!prof?.cities) continue;
      for (let idx = 0; idx < prof.cities.length; idx++) {
        const pc = prof.cities[idx]!;
        const exists = c.cities.some((city) => city.name.trim() === pc.name.trim());
        if (!exists) {
          c.cities.splice(Math.min(idx, c.cities.length), 0, {
            id: `${c.id}-city-${idx + 1}`,
            name: pc.name,
            population: pc.population,
            isCapital: idx === 0,
            populationBoostCount: 0,
            originalCountryId: c.id,
            capturedFromCountryId: null,
            status: 'operational',
          });
        }
      }
    }
    const cityOwnerSetByCountry = new Map(
      merged.countries.map((c) => [c.id, new Set(c.cities.map((city) => city.name.trim()))]),
    );
    const canonicalOwnerByCity = new Map<string, string>();
    for (const p of REBALANCED_COUNTRY_PROFILES) {
      for (const pc of p.cities ?? []) {
        canonicalOwnerByCity.set(pc.name.trim(), p.key);
      }
    }
    merged.cityOwnershipHistory = (merged.cityOwnershipHistory ?? []).filter((hist) => {
      const cityName = hist.cityName.trim();
      const origSet = cityOwnerSetByCountry.get(hist.fromCountryId);
      if (origSet && origSet.has(cityName)) return false;
      const canonicalKey = canonicalOwnerByCity.get(cityName);
      if (canonicalKey) {
        const canonicalCountry = merged.countries.find(
          (c) => findRebalancedProfileForCountry(c.id, c.name, c.flag)?.key === canonicalKey,
        );
        if (canonicalCountry && cityOwnerSetByCountry.get(canonicalCountry.id)?.has(cityName)) {
          return false;
        }
      }
      return true;
    });
  }

  ensureCountryDefaultsPopulated(merged);
  syncExistingLeadersIntoHistory(merged);
  syncCountryBaseSummaries(merged);
  return merged;
}

function tryLoadFromPath(filePath: string): { db: WopDatabase; rawVersion: number } | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rawVersion = normalizeNumber(parsed?.version, 1);
    return { db: validateDatabasePayload(parsed), rawVersion };
  } catch {
    return null;
  }
}

function recoverFromMirrorOrBackups(): WopDatabase | null {
  const fromMirror = tryLoadFromPath(DB_MIRROR_FILE);
  if (fromMirror) {
    console.warn('[DB Recovery] Recovered database cleanly from wop-database.mirror.json');
    return fromMirror.db;
  }
  try {
    if (fs.existsSync(BACKUPS_DIR)) {
      const files = fs
        .readdirSync(BACKUPS_DIR)
        .filter((f) => f.endsWith('.json'))
        .map((filename) => {
          const fullPath = path.join(BACKUPS_DIR, filename);
          return { fullPath, mtime: fs.statSync(fullPath).mtimeMs };
        })
        .sort((a, b) => b.mtime - a.mtime);
      for (const item of files) {
        const recovered = tryLoadFromPath(item.fullPath);
        if (recovered) {
          console.warn(`[DB Recovery] Recovered database cleanly from backup ${path.basename(item.fullPath)}`);
          return recovered.db;
        }
      }
    }
  } catch {
    // fallback below
  }
  return null;
}

function tryLoadSeedSnapshot(): WopDatabase | null {
  try {
    if (!fs.existsSync(SEED_SNAPSHOT_FILE)) return null;
    const raw = fs.readFileSync(SEED_SNAPSHOT_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return validateDatabasePayload(parsed);
  } catch (err) {
    console.warn('[DB Seed Snapshot] Failed to load seed-snapshot.json:', err);
    return null;
  }
}

function isUntouchedDefaultStub(db: WopDatabase): boolean {
  return (
    db.countries.length === 10 &&
    db.countries.every((c) => c.leaderId === null || c.leaderId === undefined) &&
    db.statements.length === 0 &&
    Object.keys(db.settings.customEmojiMap ?? {}).length === 0 &&
    db.settings.mainChannelId === DEFAULT_MAIN_CHANNEL_ID &&
    !db.settings.statementChannelId &&
    !db.settings.landExpeditionImageFileId &&
    !db.settings.tradeSeaPhoto &&
    !db.settings.tradeAirPhoto
  );
}

export function loadDatabase(): WopDatabase {
  if (cachedDb) {
    setCustomEmojiMap(
      cachedDb.settings.customEmojiMap ?? {},
      cachedDb.settings.customEmojiButtonsEnabled ?? true,
      cachedDb.settings.customEmojisEnabled ?? false,
    );
    return cachedDb;
  }
  ensureDirectories();
  const fromPrimary = tryLoadFromPath(DB_FILE);
  if (fromPrimary) {
    if (isUntouchedDefaultStub(fromPrimary.db)) {
      const seeded = tryLoadSeedSnapshot();
      if (seeded) {
        console.log('[DB Bootstrap] Upgraded untouched default stub from seed-snapshot.json.');
        return saveDatabase(seeded);
      }
    }
    cachedDb = fromPrimary.db;
    setCustomEmojiMap(
      cachedDb.settings.customEmojiMap ?? {},
      cachedDb.settings.customEmojiButtonsEnabled ?? true,
      cachedDb.settings.customEmojisEnabled ?? false,
    );
    if (fromPrimary.rawVersion < CURRENT_DB_VERSION || !fs.existsSync(DB_MIRROR_FILE)) {
      saveDatabase(fromPrimary.db);
    }
    return cachedDb;
  }

  if (fs.existsSync(DB_FILE)) {
    try {
      const corruptPath = path.join(BACKUPS_DIR, `corrupt-${Date.now()}.json`);
      fs.copyFileSync(DB_FILE, corruptPath);
    } catch {
      // ignore backup copy failure
    }
  }

  const recovered = recoverFromMirrorOrBackups();
  if (recovered) {
    return saveDatabase(recovered);
  }

  const seeded = tryLoadSeedSnapshot();
  if (seeded) {
    console.log('[DB Bootstrap] Initialized fresh database from seed-snapshot.json.');
    return saveDatabase(seeded);
  }

  const initial = createInitialDatabase();
  saveDatabase(initial);
  return initial;
}

export function saveDatabase(db: WopDatabase): WopDatabase {
  if (softDirtyTimer) {
    clearTimeout(softDirtyTimer);
    softDirtyTimer = null;
  }
  db.version = CURRENT_DB_VERSION;
  db.updatedAt = new Date().toISOString();
  for (const country of db.countries) {
    if (country.stats) {
      country.stats.technology = clampStatValue(country.stats.technology, 100);
      country.stats.welfare = clampStatValue(country.stats.welfare, 100);
      country.stats.unemployment = clampStatValue(country.stats.unemployment, 100);
      country.stats.health = clampStatValue(country.stats.health, 100);
      country.stats.security = clampStatValue(country.stats.security, 100);
    }
  }
  cachedDb = db;
  setCustomEmojiMap(
    db.settings.customEmojiMap ?? {},
    db.settings.customEmojiButtonsEnabled ?? true,
    db.settings.customEmojisEnabled ?? false,
  );
  const serialized = JSON.stringify(db);
  atomicWriteFile(DB_FILE, serialized);
  scheduleMirrorWrite(serialized);
  return db;
}

export function scheduleDatabaseFlush(db: WopDatabase, delayMs = 750): void {
  cachedDb = db;
  if (softDirtyTimer) return;
  softDirtyTimer = setTimeout(() => {
    softDirtyTimer = null;
    if (cachedDb) {
      saveDatabase(cachedDb);
    }
  }, delayMs);
  softDirtyTimer.unref?.();
}

export function exportDatabaseJson(): string {
  const db = loadDatabase();
  const exportPayload: WopDatabase = {
    ...db,
    sessions: {},
    activePanels: {},
    webSessions: [],
    webTrustedDevices: [],
  };
  return JSON.stringify(exportPayload, null, 2);
}

export function createBackupSnapshot(type: 'auto' | 'manual', customTag?: string): BackupMeta {
  ensureDirectories();
  const db = loadDatabase();
  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const prefix = type === 'auto' ? 'auto-00-00' : 'manual';
  const suffix = customTag ? `-${customTag}` : '';
  const filename = `wop-backup-${prefix}-${stamp}${suffix}.json`;
  const targetPath = path.join(BACKUPS_DIR, filename);

  const payload = JSON.stringify(
    { ...db, sessions: {}, activePanels: {}, webSessions: [], webTrustedDevices: [] },
    null,
    2,
  );
  atomicWriteFile(targetPath, payload);

  const stat = fs.statSync(targetPath);
  return {
    filename,
    createdAt: now.toISOString(),
    type,
    sizeBytes: stat.size,
  };
}

export function listBackups(): BackupMeta[] {
  ensureDirectories();
  const files = fs.readdirSync(BACKUPS_DIR).filter((f) => f.endsWith('.json'));
  const items: BackupMeta[] = files.map((filename) => {
    const fullPath = path.join(BACKUPS_DIR, filename);
    const stat = fs.statSync(fullPath);
    return {
      filename,
      createdAt: stat.mtime.toISOString(),
      type: filename.includes('auto-00-00') ? 'auto' : 'manual',
      sizeBytes: stat.size,
    };
  });
  return items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function readBackupFile(filename: string): string {
  ensureDirectories();
  const sanitized = path.basename(filename);
  const resolved = path.resolve(BACKUPS_DIR, sanitized);
  if (!resolved.startsWith(BACKUPS_DIR + path.sep) || !fs.existsSync(resolved)) {
    throw new Error('فایل بک‌آپ یافت نشد.');
  }
  return fs.readFileSync(resolved, 'utf-8');
}

export function importDatabaseJson(jsonText: string): WopDatabase {
  // Take a safety snapshot before overwriting
  createBackupSnapshot('manual', 'pre-import');
  const current = loadDatabase();
  const parsed = JSON.parse(jsonText);
  const validated = validateDatabasePayload(parsed);
  if ((!validated.webOwners || validated.webOwners.length === 0) && current.webOwners?.length) {
    validated.webOwners = current.webOwners;
  }
  if ((!validated.webSessions || validated.webSessions.length === 0) && current.webSessions?.length) {
    validated.webSessions = current.webSessions;
  }
  if (
    (!validated.webTrustedDevices || validated.webTrustedDevices.length === 0) &&
    current.webTrustedDevices?.length
  ) {
    validated.webTrustedDevices = current.webTrustedDevices;
  }
  return saveDatabase(validated);
}

export function resetDatabase(mode: 'full' | 'leaders_and_purchases'): WopDatabase {
  createBackupSnapshot('manual', 'pre-reset');
  const current = loadDatabase();
  if (mode === 'leaders_and_purchases') {
    for (const country of current.countries) {
      if (country.leaderId !== null) {
        recordLeaderDemoted(current, country, {
          demotedBy: 0,
          reason: 'ریست گروهی لیدرها از پنل مدیریت',
        });
      } else {
        country.leaderId = null;
        country.leaderUsername = null;
        country.leaderName = null;
        country.leaderAssignedAt = null;
        country.leaderSetByCommand = false;
      }
    }
    current.shopPurchases = [];
    current.shopOrders = [];
    current.settings.globalLeaderSetUsed = false;
    current.sessions = {};
    current.activePanels = {};
    return saveDatabase(current);
  }
  ensureCountryDefaultsPopulated(current);
  const preservedDefaults = JSON.parse(
    JSON.stringify(current.countryDefaults ?? {}),
  ) as NonNullable<WopDatabase['countryDefaults']>;

  const fresh = createInitialDatabase();
  const rebuiltCountries = current.countries.map((cur) => {
    const defRec = preservedDefaults[cur.id];
    if (defRec) {
      return instantiateCountryFromTemplate(defRec, Boolean(cur.isSuperpower), {
        groupId: null,
        groupTitle: null,
        groupInitialized: false,
        flag: cur.flag,
        name: cur.name,
      });
    }
    return {
      ...cur,
      groupId: null,
      groupTitle: null,
      groupInitialized: false,
      leaderId: null,
      leaderUsername: null,
      leaderName: null,
      leaderAssignedAt: null,
      leaderSetByCommand: false,
      bases: [],
    };
  });
  const existingIds = new Set(rebuiltCountries.map((c) => c.id));
  for (const starter of fresh.countries) {
    if (!existingIds.has(starter.id)) {
      rebuiltCountries.push({
        ...starter,
        groupId: null,
        groupInitialized: false,
      });
    }
  }
  fresh.countries = rebuiltCountries;
  fresh.countryDefaults = preservedDefaults;
  ensureCountryDefaultsPopulated(fresh);

  // Preserve ALL registered channels, connected channel IDs, channel configurations & bot settings
  fresh.settings.mainChannelId = current.settings.mainChannelId;
  fresh.settings.statementChannelId = current.settings.statementChannelId;
  fresh.settings.updatesChannelId = current.settings.updatesChannelId;
  fresh.settings.eventsChannelId = current.settings.eventsChannelId;
  fresh.settings.tradeChannelId = current.settings.tradeChannelId;
  fresh.settings.paymentDebugChannelId = current.settings.paymentDebugChannelId;
  fresh.settings.tradeTransitSeconds = current.settings.tradeTransitSeconds;
  fresh.settings.tradeSeaPhoto = current.settings.tradeSeaPhoto;
  fresh.settings.tradeAirPhoto = current.settings.tradeAirPhoto;
  fresh.settings.tradeSeaLaunchText = current.settings.tradeSeaLaunchText;
  fresh.settings.tradeAirLaunchText = current.settings.tradeAirLaunchText;
  fresh.settings.complaintGroupId = current.settings.complaintGroupId ?? null;
  fresh.settings.complaintTopicId = current.settings.complaintTopicId ?? null;
  fresh.settings.landExpeditionImageFileId = current.settings.landExpeditionImageFileId ?? null;
  fresh.settings.colonizationRequestExpirySeconds = current.settings.colonizationRequestExpirySeconds ?? 86400;
  fresh.settings.supportId = current.settings.supportId;
  fresh.settings.paymentCardNumber = current.settings.paymentCardNumber;
  fresh.settings.paymentCardHolder = current.settings.paymentCardHolder;
  fresh.settings.setLeaderScope = current.settings.setLeaderScope ?? 'per_country';
  fresh.settings.channelLinksBroadcastIntervalSeconds =
    current.settings.channelLinksBroadcastIntervalSeconds ?? 43200;
  fresh.settings.developmentConfig = JSON.parse(
    JSON.stringify(current.settings.developmentConfig ?? normalizeDevelopmentConfig(undefined)),
  ) as WopDatabase['settings']['developmentConfig'];
  fresh.settings.missileConfig = JSON.parse(
    JSON.stringify(current.settings.missileConfig ?? normalizeMissileConfig(undefined)),
  ) as WopDatabase['settings']['missileConfig'];
  fresh.settings.foreignBaseLimits = JSON.parse(
    JSON.stringify(current.settings.foreignBaseLimits ?? normalizeForeignBaseLimits(undefined)),
  ) as WopDatabase['settings']['foreignBaseLimits'];
  fresh.settings.cyberEspionageConfig = JSON.parse(
    JSON.stringify(current.settings.cyberEspionageConfig ?? normalizeCyberEspionageConfig(undefined)),
  ) as WopDatabase['settings']['cyberEspionageConfig'];
  fresh.settings.tradeLimitsConfig = JSON.parse(
    JSON.stringify(current.settings.tradeLimitsConfig ?? normalizeTradeLimitsConfig(undefined)),
  ) as WopDatabase['settings']['tradeLimitsConfig'];
  fresh.settings.militaryUnitPowerMultipliers = JSON.parse(
    JSON.stringify(current.settings.militaryUnitPowerMultipliers ?? {}),
  ) as WopDatabase['settings']['militaryUnitPowerMultipliers'];
  fresh.settings.mainGroupId = current.settings.mainGroupId ?? null;
  fresh.settings.mainGroupTopicId = current.settings.mainGroupTopicId ?? null;
  fresh.settings.mainGroupReportTime = current.settings.mainGroupReportTime ?? '00:00';
  fresh.settings.mainGroupReportEnabled = current.settings.mainGroupReportEnabled ?? true;
  fresh.settings.mainGroupReportTimezone = current.settings.mainGroupReportTimezone ?? 'Asia/Tehran';
  fresh.settings.marketResetTime = current.settings.marketResetTime ?? '00:00';
  fresh.settings.marketResetTimezone = current.settings.marketResetTimezone ?? 'Asia/Tehran';
  fresh.settings.customEmojiMap = JSON.parse(
    JSON.stringify(current.settings.customEmojiMap ?? {}),
  ) as Record<string, string>;
  fresh.settings.customEmojisEnabled = current.settings.customEmojisEnabled ?? false;
  fresh.settings.customEmojiMenuLocked = current.settings.customEmojiMenuLocked ?? false;
  fresh.settings.customEmojiButtonsEnabled = current.settings.customEmojiButtonsEnabled ?? true;
  fresh.settings.groundCampaignsEnabled = current.settings.groundCampaignsEnabled ?? true;
  fresh.settings.missileAttacksEnabled = current.settings.missileAttacksEnabled ?? true;
  fresh.settings.populationBoostConfig = current.settings.populationBoostConfig
    ? { ...current.settings.populationBoostConfig }
    : createDefaultPopulationBoostConfig();
  fresh.settings.topRankingsConfig = current.settings.topRankingsConfig
    ? {
        ...current.settings.topRankingsConfig,
        categories: [...(current.settings.topRankingsConfig.categories ?? [])],
        lastSentDate: null,
      }
    : createDefaultTopRankingsConfig();
  fresh.settings.botEnabled = current.settings.botEnabled;
  fresh.changelogs = Array.isArray(current.changelogs) && current.changelogs.length > 0 ? current.changelogs : fresh.changelogs;

  // Preserve ONLY registered bot owners and their access state; reset all regular players, admins, and game records
  fresh.admins = [];
  fresh.webOwners = current.webOwners ?? [];
  fresh.webSessions = current.webSessions ?? [];
  fresh.webTrustedDevices = current.webTrustedDevices ?? [];
  for (const country of fresh.countries) {
    country.groupId = null;
    country.groupInitialized = false;
  }
  const ownerIdSet = new Set(getOwnerIds());
  for (const ownerId of ownerIdSet) {
    const existingOwner = current.users[String(ownerId)];
    if (existingOwner) {
      fresh.users[String(ownerId)] = { ...existingOwner, messageCount: 0 };
    }
  }
  return saveDatabase(fresh);
}

function getTehranDateAndTime(now: Date): { dateKey: string; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: AUTO_BACKUP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const hour = Number(map.hour === '24' ? '0' : map.hour);
  const minute = Number(map.minute);
  const dateKey = `${map.year}-${map.month}-${map.day}`;
  return { dateKey, hour, minute };
}

export function startMidnightBackupScheduler(
  onAutoBackupCreated?: (meta: BackupMeta, jsonContent: string) => Promise<void>,
): void {
  if (autoBackupTimer) {
    return;
  }
  ensureDirectories();
  autoBackupTimer = setInterval(async () => {
    try {
      const now = new Date();
      const { dateKey, hour, minute } = getTehranDateAndTime(now);
      const db = loadDatabase();
      if (
        hour === AUTO_BACKUP_HOUR &&
        minute === AUTO_BACKUP_MINUTE &&
        db.settings.lastAutoBackupDate !== dateKey
      ) {
        const meta = createBackupSnapshot('auto');
        db.settings.lastAutoBackupDate = dateKey;
        db.settings.lastAutoBackupAt = meta.createdAt;
        saveDatabase(db);
        console.log(`[AutoBackup 00:00] Created snapshot: ${meta.filename}`);
        if (onAutoBackupCreated) {
          const jsonContent = exportDatabaseJson();
          await onAutoBackupCreated(meta, jsonContent);
        }
      }
    } catch (err) {
      console.error('[AutoBackup 00:00] Error:', err);
    }
  }, 20_000);
}
