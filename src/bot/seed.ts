import type {
  Country,
  CountryBuildings,
  CountryDefaultRecord,
  CountryDefaultTemplate,
  CountryMilitary,
  CountryResources,
  MarketItemConfig,
  MissilePowerConfig,
  ShopPackage,
  UpgradeRecipe,
  WopDatabase,
} from './types.ts';
import { getMainChannelIdFromEnv } from './config.ts';
import { recordLeaderDemoted } from './leaders.ts';
import {
  CURRENT_COUNTRY_DEFAULT_TEMPLATE_VERSION,
  findRebalancedProfileForCountry,
  type RebalancedCountryProfile,
} from './countryProfiles.ts';
import {
  createDefaultCyberEspionageConfig,
  createDefaultDevelopmentConfig,
  createDefaultForeignBaseLimits,
  createDefaultMissileConfig,
  createDefaultPopulationBoostConfig,
  createDefaultTopRankingsConfig,
  createDefaultTradeLimitsConfig,
} from './devDefaults.ts';

export interface SuperpowerBonusProfile {
  treasury: number;
  diamonds: number;
  workforce: number;
  economicProfit: number;
  resources: CountryResources;
  military: Partial<CountryMilitary>;
}

export const SUPERPOWER_BONUS_PROFILE: SuperpowerBonusProfile = {
  treasury: 25_000_000,
  diamonds: 5,
  workforce: 100_000,
  economicProfit: 100_000,
  resources: {
    gasoline: 8_000,
    diesel: 8_000,
    steel: 10_000,
    iron: 12_000,
    uranium: 3_000,
    food: 80_000,
  },
  military: {
    infantry: 20_000,
    fighters: 150,
    bombers: 100,
    b2Bombers: 25,
    attackHelis: 100,
    suicideDrones: 100,
    ironDome: 200,
    aster: 25,
    empDefense: 25,
    tanks: 250,
    artillery: 200,
    antiAir: 150,
    cruiseMissiles: 10,
    ballisticMissiles: 10,
    icbmMissiles: 4,
    nuclearMissiles: 2,
    warships: 100,
    patrolBoats: 80,
  },
};

function cloneSuperpowerBonus(bonus: SuperpowerBonusProfile = SUPERPOWER_BONUS_PROFILE): SuperpowerBonusProfile {
  return {
    treasury: bonus.treasury,
    diamonds: bonus.diamonds,
    workforce: bonus.workforce,
    economicProfit: bonus.economicProfit,
    resources: { ...bonus.resources },
    military: { ...bonus.military },
  };
}

function cloneBuildings(b: CountryBuildings): CountryBuildings {
  return {
    dieselRefinery: { ...b.dieselRefinery },
    steelFactory: { ...b.steelFactory },
    ironFactory: { ...b.ironFactory },
    uraniumMine: { ...b.uraniumMine },
    foodFactory: { ...b.foodFactory },
    workerRecruitment: { ...b.workerRecruitment },
    gasolineFactory: { ...b.gasolineFactory },
    bank: { ...b.bank },
  };
}

export function syncCountryBaseSummaries(db: WopDatabase): void {
  const countsByOwner = new Map<string, Map<string, { targetCountryName: string; count: number }>>();
  for (const base of db.foreignMilitaryBases ?? []) {
    if (base.status !== 'active') continue;
    let ownerMap = countsByOwner.get(base.ownerCountryId);
    if (!ownerMap) {
      ownerMap = new Map();
      countsByOwner.set(base.ownerCountryId, ownerMap);
    }
    const existing = ownerMap.get(base.hostCountryId);
    if (existing) {
      existing.count += 1;
    } else {
      ownerMap.set(base.hostCountryId, { targetCountryName: base.hostCountryName, count: 1 });
    }
  }
  for (const country of db.countries) {
    const ownerMap = countsByOwner.get(country.id);
    if (!ownerMap) {
      country.bases = [];
      continue;
    }
    country.bases = Array.from(ownerMap.entries()).map(([targetCountryId, info]) => ({
      targetCountryId,
      targetCountryName: info.targetCountryName,
      count: info.count,
    }));
  }
}

export function applySuperpowerBonusToCountry(country: Country): boolean {
  if (country.superpowerBonusApplied) {
    return false;
  }
  const bonus = cloneSuperpowerBonus(SUPERPOWER_BONUS_PROFILE);
  country.economy.treasury = Math.max(0, country.economy.treasury + bonus.treasury);
  country.economy.diamonds = Math.max(0, country.economy.diamonds + bonus.diamonds);
  country.economy.workforce = Math.max(0, country.economy.workforce + bonus.workforce);
  country.economy.economicProfit = Math.max(0, country.economy.economicProfit + bonus.economicProfit);
  for (const rk of Object.keys(bonus.resources) as Array<keyof CountryResources>) {
    country.resources[rk] = Math.max(0, (country.resources[rk] ?? 0) + (bonus.resources[rk] ?? 0));
  }
  for (const mk of Object.keys(bonus.military) as Array<keyof CountryMilitary>) {
    country.military[mk] = Math.max(0, (country.military[mk] ?? 0) + (bonus.military[mk] ?? 0));
  }
  country.appliedSuperpowerBonus = bonus;
  country.superpowerBonusApplied = true;
  return true;
}

export function removeSuperpowerBonusFromCountry(country: Country): boolean {
  if (!country.superpowerBonusApplied) {
    delete country.appliedSuperpowerBonus;
    country.superpowerBonusApplied = false;
    return false;
  }
  const applied = country.appliedSuperpowerBonus ?? SUPERPOWER_BONUS_PROFILE;
  country.economy.treasury = Math.max(0, country.economy.treasury - (applied.treasury ?? 0));
  country.economy.diamonds = Math.max(0, country.economy.diamonds - (applied.diamonds ?? 0));
  country.economy.workforce = Math.max(0, country.economy.workforce - (applied.workforce ?? 0));
  country.economy.economicProfit = Math.max(0, country.economy.economicProfit - (applied.economicProfit ?? 0));
  for (const rk of Object.keys(applied.resources ?? {}) as Array<keyof CountryResources>) {
    country.resources[rk] = Math.max(0, (country.resources[rk] ?? 0) - (applied.resources[rk] ?? 0));
  }
  for (const mk of Object.keys(applied.military ?? {}) as Array<keyof CountryMilitary>) {
    country.military[mk] = Math.max(0, (country.military[mk] ?? 0) - (applied.military[mk] ?? 0));
  }
  delete country.appliedSuperpowerBonus;
  country.superpowerBonusApplied = false;
  return true;
}

export function getDefaultStatusForProfileTier(tier?: 'level1' | 'level2' | 'level3' | null): string {
  if (tier === 'level1') return 'کشور سطح ۱';
  if (tier === 'level2') return 'کشور سطح ۲';
  return 'کشور سطح ۳';
}

export function setCountrySuperpowerAtomic(
  country: Country,
  enable: boolean,
  statusOverride?: string,
): { isSuperpower: boolean; bonusAppliedNow: boolean; bonusRemovedNow: boolean } {
  if (enable) {
    country.isSuperpower = true;
    const bonusAppliedNow = applySuperpowerBonusToCountry(country);
    country.status = statusOverride?.trim() || 'ابرقدرت';
    return { isSuperpower: true, bonusAppliedNow, bonusRemovedNow: false };
  }
  country.isSuperpower = false;
  const bonusRemovedNow = removeSuperpowerBonusFromCountry(country);
  if (statusOverride?.trim()) {
    country.status = statusOverride.trim();
  } else if (/ابرقدرت/i.test(country.status)) {
    const prof = findRebalancedProfileForCountry(country.id, country.name, country.flag);
    country.status = getDefaultStatusForProfileTier(prof?.tier);
  }
  return { isSuperpower: false, bonusAppliedNow: false, bonusRemovedNow };
}

function buildTemplateFromCountry(country: Country, missilesScale = 1): CountryDefaultTemplate {
  const prof = findRebalancedProfileForCountry(country.id, country.name, country.flag);
  return {
    id: country.id,
    name: country.name,
    flag: country.flag,
    missilesScale,
    status: /ابرقدرت/i.test(country.status) ? getDefaultStatusForProfileTier(prof?.tier) : country.status,
    cities: country.cities.map((c, idx) => ({
      id: c.id || `${country.id}-city-${idx + 1}`,
      name: c.name,
      population: Math.max(0, Math.round(c.population)),
      isCapital: idx === 0 ? true : Boolean(c.isCapital),
    })),
    stats: { ...country.stats },
    economy: { ...country.economy },
    resources: { ...country.resources },
    buildings: cloneBuildings(country.buildings),
    military: { ...country.military },
    shopItems: [...(country.shopItems ?? [])],
  };
}

function buildSuperpowerTemplateFromNormal(normal: CountryDefaultTemplate): CountryDefaultTemplate {
  const res: CountryResources = { ...normal.resources };
  for (const rk of Object.keys(SUPERPOWER_BONUS_PROFILE.resources) as Array<keyof CountryResources>) {
    res[rk] = Math.max(0, (res[rk] ?? 0) + (SUPERPOWER_BONUS_PROFILE.resources[rk] ?? 0));
  }
  const mil: CountryMilitary = { ...normal.military };
  for (const mk of Object.keys(SUPERPOWER_BONUS_PROFILE.military) as Array<keyof CountryMilitary>) {
    mil[mk] = Math.max(0, (mil[mk] ?? 0) + (SUPERPOWER_BONUS_PROFILE.military[mk] ?? 0));
  }
  return {
    ...normal,
    status: 'ابرقدرت',
    cities: normal.cities.map((c) => ({ ...c })),
    stats: { ...normal.stats },
    economy: {
      ...normal.economy,
      treasury: Math.max(0, normal.economy.treasury + SUPERPOWER_BONUS_PROFILE.treasury),
      diamonds: Math.max(0, normal.economy.diamonds + SUPERPOWER_BONUS_PROFILE.diamonds),
      workforce: Math.max(0, normal.economy.workforce + SUPERPOWER_BONUS_PROFILE.workforce),
      economicProfit: Math.max(0, normal.economy.economicProfit + SUPERPOWER_BONUS_PROFILE.economicProfit),
    },
    resources: res,
    buildings: cloneBuildings(normal.buildings),
    military: mil,
    shopItems: [...normal.shopItems],
  };
}

export function buildCountryDefaultRecord(normalCountry: Country, missilesScale = 1): CountryDefaultRecord {
  const normal = buildTemplateFromCountry(normalCountry, missilesScale);
  return {
    countryId: normal.id,
    templateVersion: CURRENT_COUNTRY_DEFAULT_TEMPLATE_VERSION,
    normal,
    superpower: buildSuperpowerTemplateFromNormal(normal),
    createdAt: new Date().toISOString(),
  };
}

export function instantiateCountryFromTemplate(
  record: CountryDefaultRecord,
  isSuperpower: boolean,
  groupState: { groupId: number | null; groupTitle?: string | null; groupInitialized?: boolean; flag?: string; name?: string },
): Country {
  const tpl = isSuperpower ? record.superpower : record.normal;
  return {
    id: record.countryId,
    name: groupState.name ?? tpl.name,
    flag: groupState.flag ?? tpl.flag,
    groupId: groupState.groupId,
    groupTitle: groupState.groupTitle ?? null,
    groupInitialized: Boolean(groupState.groupInitialized),
    leaderId: null,
    leaderUsername: null,
    leaderName: null,
    leaderAssignedAt: null,
    leaderSetByCommand: false,
    isSuperpower,
    superpowerBonusApplied: isSuperpower,
    appliedSuperpowerBonus: isSuperpower ? cloneSuperpowerBonus(SUPERPOWER_BONUS_PROFILE) : undefined,
    status: tpl.status,
    cities: tpl.cities.map((c, idx) => ({
      id: c.id || `${record.countryId}-city-${idx + 1}`,
      name: c.name,
      population: Math.max(0, Math.round(c.population)),
      isCapital: idx === 0 ? true : Boolean(c.isCapital),
      populationBoostCount: 0,
      originalCountryId: record.countryId,
      status: 'operational' as const,
    })),
    stats: { ...tpl.stats },
    economy: { ...tpl.economy },
    resources: { ...tpl.resources },
    buildings: cloneBuildings(tpl.buildings),
    military: { ...tpl.military },
    bases: [],
    shopItems: [...tpl.shopItems],
    seaRadioactiveUntil: null,
    cyberEspionageUses: 0,
    cyberEspionageUnlocked: false,
  };
}

export function ensureCountryDefaultsPopulated(db: WopDatabase): void {
  if (!db.countryDefaults || typeof db.countryDefaults !== 'object') {
    db.countryDefaults = {};
  }
  const builtins = createInitialCountries();
  const builtinMap = new Map(builtins.map((c) => [c.id, c]));
  for (const country of db.countries) {
    const existing = db.countryDefaults[country.id];
    const profile = findRebalancedProfileForCountry(country.id, country.name, country.flag);
    const existingVer = existing?.templateVersion ?? 0;

    // Keep existing custom templates if already on latest template version
    if (existing && existing.normal && existing.superpower) {
      if (existingVer >= CURRENT_COUNTRY_DEFAULT_TEMPLATE_VERSION) {
        continue;
      }
      if (!profile) {
        existing.templateVersion = CURRENT_COUNTRY_DEFAULT_TEMPLATE_VERSION;
        existing.normal.economy.diamonds = 5;
        existing.superpower.economy.diamonds = 5 + SUPERPOWER_BONUS_PROFILE.diamonds;
        continue;
      }
    }

    const fallbackPops = [5_000_000, 2_500_000, 1_500_000];
    const ownOriginCities = country.cities.filter(
      (city) => !city.capturedFromCountryId && (!city.originalCountryId || city.originalCountryId === country.id),
    );
    const derivedCities =
      ownOriginCities.length > 0
        ? ownOriginCities.map((city, idx) => ({
            name: city.name,
            population:
              city.previousPopulationBeforeNuke && city.previousPopulationBeforeNuke > 0
                ? city.previousPopulationBeforeNuke
                : city.population > 0
                  ? city.population
                  : fallbackPops[idx] ?? 1_500_000,
          }))
        : [
            { name: `${normalizeCountryCompareName(country.name, country.flag) || country.name} مرکزی`, population: 5_000_000 },
            { name: 'شهر دوم', population: 2_500_000 },
            { name: 'شهر سوم', population: 1_500_000 },
          ];

    if (profile) {
      const tierStatus = getDefaultStatusForProfileTier(profile.tier);
      const tierScale = profile.tier === 'level1' ? 3 : profile.tier === 'level2' ? 2 : 1;
      const normalCountry = createCountry({
        id: country.id,
        name: country.name,
        flag: country.flag,
        groupId: country.groupId,
        cities: (profile.cities ? [...profile.cities] : derivedCities).map((c) => ({
          name: c.name,
          population: c.population,
        })),
        treasury: profile.economy.treasury,
        diamonds: profile.economy.diamonds,
        workforce: profile.economy.workforce,
        missilesScale: tierScale,
        isSuperpower: false,
        status: tierStatus,
        profile,
      });
      db.countryDefaults[country.id] = buildCountryDefaultRecord(
        normalCountry,
        tierScale,
      );
      continue;
    }

    const builtin = builtinMap.get(country.id);
    if (builtin) {
      const builtinProf = findRebalancedProfileForCountry(builtin.id, builtin.name, builtin.flag);
      const builtinScale = builtinProf?.tier === 'level1' ? 3 : builtinProf?.tier === 'level2' ? 2 : 1;
      db.countryDefaults[country.id] = buildCountryDefaultRecord(builtin, builtinScale);
      continue;
    }

    const scratchNormal = createCountry({
      id: country.id,
      name: country.name,
      flag: country.flag,
      groupId: country.groupId,
      cities: derivedCities,
      treasury:
        country.isSuperpower && country.superpowerBonusApplied
          ? Math.max(
              0,
              country.economy.treasury -
                (country.appliedSuperpowerBonus?.treasury ?? SUPERPOWER_BONUS_PROFILE.treasury),
            )
          : 20_000_000,
      isSuperpower: false,
    });
    db.countryDefaults[country.id] = buildCountryDefaultRecord(scratchNormal, 1);
  }
}

export {
  createDefaultCyberEspionageConfig,
  createDefaultDevelopmentConfig,
  createDefaultForeignBaseLimits,
  createDefaultMissileConfig,
  createDefaultTradeLimitsConfig,
};

export function createDefaultUpgradeRecipes(): UpgradeRecipe[] {
  return [
    {
      id: 'workforce',
      category: 'resources',
      label: '👷 نیروی کار',
      gainAmount: 5000,
      costs: [
        { resource: 'food', amount: 500 },
        { resource: 'treasury', amount: 20000 },
      ],
    },
    {
      id: 'gasoline',
      category: 'resources',
      label: '⛽️ بنزین',
      gainAmount: 1000,
      costs: [
        { resource: 'iron', amount: 250 },
        { resource: 'steel', amount: 150 },
      ],
    },
    {
      id: 'diesel',
      category: 'resources',
      label: '🛢 گازوئیل',
      gainAmount: 1000,
      costs: [
        { resource: 'workforce', amount: 300 },
        { resource: 'iron', amount: 250 },
      ],
    },
    {
      id: 'iron',
      category: 'resources',
      label: '⛓ آهن',
      gainAmount: 1500,
      costs: [
        { resource: 'steel', amount: 150 },
        { resource: 'gasoline', amount: 200 },
      ],
    },
    {
      id: 'uranium',
      category: 'resources',
      label: '☢️ اورانیوم',
      gainAmount: 500,
      costs: [
        { resource: 'food', amount: 400 },
        { resource: 'workforce', amount: 300 },
      ],
    },
    {
      id: 'food',
      category: 'resources',
      label: '🌾 مواد غذایی',
      gainAmount: 3000,
      costs: [
        { resource: 'workforce', amount: 200 },
        { resource: 'iron', amount: 150 },
      ],
    },
    {
      id: 'steel',
      category: 'resources',
      label: '⚙️ فولاد',
      gainAmount: 1000,
      costs: [
        { resource: 'iron', amount: 300 },
        { resource: 'diesel', amount: 200 },
      ],
    },
    {
      id: 'bank',
      category: 'resources',
      label: '🏦 بانک ملی',
      gainAmount: 50000,
      costs: [
        { resource: 'treasury', amount: 1000000 },
        { resource: 'steel', amount: 400 },
      ],
    },
    // نیروی انسانی و هوایی
    {
      id: 'infantry',
      category: 'military',
      label: '🪖 پیاده نظام',
      gainAmount: 1000,
      costs: [
        { resource: 'workforce', amount: 500 },
        { resource: 'food', amount: 400 },
      ],
    },
    {
      id: 'cyberEngineers',
      category: 'military',
      label: '💻 مهندس سایبری',
      gainAmount: 50,
      costs: [
        { resource: 'workforce', amount: 100 },
        { resource: 'treasury', amount: 150000 },
      ],
    },
    {
      id: 'fighters',
      category: 'military',
      label: '✈️ جنگنده',
      gainAmount: 10,
      costs: [
        { resource: 'steel', amount: 400 },
        { resource: 'gasoline', amount: 300 },
        { resource: 'treasury', amount: 500000 },
      ],
    },
    {
      id: 'bombers',
      category: 'military',
      label: '💣 بمب‌افکن',
      gainAmount: 10,
      costs: [
        { resource: 'steel', amount: 600 },
        { resource: 'gasoline', amount: 450 },
        { resource: 'iron', amount: 300 },
      ],
    },
    {
      id: 'b2Bombers',
      category: 'military',
      label: '🛸 بمب‌افکن B-2',
      gainAmount: 5,
      costs: [
        { resource: 'steel', amount: 1200 },
        { resource: 'gasoline', amount: 800 },
        { resource: 'treasury', amount: 2000000 },
      ],
    },
    {
      id: 'attackHelis',
      category: 'military',
      label: '🚁 بالگرد تهاجمی',
      gainAmount: 15,
      costs: [
        { resource: 'steel', amount: 250 },
        { resource: 'diesel', amount: 200 },
        { resource: 'workforce', amount: 100 },
      ],
    },
    {
      id: 'suicideDrones',
      category: 'military',
      label: '🐝 پهپاد انتحاری',
      gainAmount: 25,
      costs: [
        { resource: 'iron', amount: 200 },
        { resource: 'gasoline', amount: 150 },
        { resource: 'treasury', amount: 100000 },
      ],
    },
    // پدافند هوایی و موشکی (مجزا از واحدهای دریایی)
    {
      id: 'ironDome',
      category: 'defense',
      label: '🛡 پدافند گنبد آهنین',
      gainAmount: 10,
      costs: [
        { resource: 'steel', amount: 300 },
        { resource: 'treasury', amount: 200000 },
      ],
    },
    {
      id: 'aster',
      category: 'defense',
      label: '🔰 پدافند آستر',
      gainAmount: 5,
      costs: [
        { resource: 'steel', amount: 500 },
        { resource: 'treasury', amount: 450000 },
      ],
    },
    {
      id: 'empDefense',
      category: 'defense',
      label: '⚡ پدافند الکترومغناطیسی',
      gainAmount: 5,
      costs: [
        { resource: 'uranium', amount: 200 },
        { resource: 'treasury', amount: 350000 },
      ],
    },
    {
      id: 'antiAir',
      category: 'defense',
      label: '🎯 ضدهوایی',
      gainAmount: 15,
      costs: [
        { resource: 'iron', amount: 300 },
        { resource: 'steel', amount: 150 },
      ],
    },
    // قدرت موشکی (تولید و ارتقای انواع موشک)
    {
      id: 'rockets',
      category: 'missiles',
      label: '🧨 راکت (کروک)',
      gainAmount: 50,
      costs: [
        { resource: 'iron', amount: 150 },
        { resource: 'gasoline', amount: 100 },
      ],
    },
    {
      id: 'cruiseMissiles',
      category: 'missiles',
      label: '🚀 موشک کروز',
      gainAmount: 10,
      costs: [
        { resource: 'steel', amount: 300 },
        { resource: 'gasoline', amount: 250 },
        { resource: 'treasury', amount: 300000 },
      ],
    },
    {
      id: 'chemicalMissiles',
      category: 'missiles',
      label: '☣️ موشک شیمیایی',
      gainAmount: 10,
      costs: [
        { resource: 'steel', amount: 250 },
        { resource: 'diesel', amount: 200 },
        { resource: 'treasury', amount: 350000 },
      ],
    },
    {
      id: 'clusterMissiles',
      category: 'missiles',
      label: '💣 موشک خوشه‌ای',
      gainAmount: 10,
      costs: [
        { resource: 'steel', amount: 350 },
        { resource: 'iron', amount: 300 },
        { resource: 'treasury', amount: 400000 },
      ],
    },
    {
      id: 'ballisticMissiles',
      category: 'missiles',
      label: '🚀 موشک بالستیک',
      gainAmount: 5,
      costs: [
        { resource: 'steel', amount: 500 },
        { resource: 'gasoline', amount: 400 },
        { resource: 'treasury', amount: 700000 },
      ],
    },
    {
      id: 'icbmMissiles',
      category: 'missiles',
      label: '🛰 موشک قاره‌پیما',
      gainAmount: 2,
      costs: [
        { resource: 'steel', amount: 900 },
        { resource: 'uranium', amount: 300 },
        { resource: 'treasury', amount: 2000000 },
      ],
    },
    {
      id: 'nuclearMissiles',
      category: 'missiles',
      label: '☢️ موشک هسته‌ای',
      gainAmount: 1,
      costs: [
        { resource: 'uranium', amount: 1000 },
        { resource: 'steel', amount: 1200 },
        { resource: 'treasury', amount: 5000000 },
      ],
    },
    {
      id: 'empMissiles',
      category: 'missiles',
      label: '⚡ موشک الکترومغناطیسی',
      gainAmount: 3,
      costs: [
        { resource: 'uranium', amount: 400 },
        { resource: 'steel', amount: 500 },
        { resource: 'treasury', amount: 1500000 },
      ],
    },
    {
      id: 'hypersonicMissiles',
      category: 'missiles',
      label: '🔥 موشک هایپرسونیک',
      gainAmount: 2,
      costs: [
        { resource: 'steel', amount: 1000 },
        { resource: 'gasoline', amount: 600 },
        { resource: 'treasury', amount: 3500000 },
      ],
    },
  ];
}

export function createDefaultMissilePowers(): MissilePowerConfig[] {
  return [
    {
      id: 'rockets',
      label: '🧨 راکت (کروک)',
      interceptionProbability: 45,
      populationLossPercent: 1,
      treasuryLossPercent: 1,
      populationDamage: 500,
      treasuryDamage: 50000,
    },
    {
      id: 'cruiseMissiles',
      label: '🚀 موشک کروز',
      interceptionProbability: 35,
      populationLossPercent: 3,
      treasuryLossPercent: 2,
      populationDamage: 5000,
      treasuryDamage: 400000,
    },
    {
      id: 'clusterMissiles',
      label: '💣 موشک خوشه‌ای',
      interceptionProbability: 32,
      populationLossPercent: 5,
      treasuryLossPercent: 3,
      populationDamage: 12000,
      treasuryDamage: 600000,
    },
    {
      id: 'chemicalMissiles',
      label: '☣️ موشک شیمیایی',
      interceptionProbability: 30,
      populationLossPercent: 8,
      treasuryLossPercent: 3,
      populationDamage: 25000,
      treasuryDamage: 500000,
    },
    {
      id: 'ballisticMissiles',
      label: '🚀 موشک بالستیک',
      interceptionProbability: 25,
      populationLossPercent: 10,
      treasuryLossPercent: 6,
      populationDamage: 30000,
      treasuryDamage: 1200000,
    },
    {
      id: 'empMissiles',
      label: '⚡ موشک الکترومغناطیسی',
      interceptionProbability: 22,
      populationLossPercent: 2,
      treasuryLossPercent: 10,
      populationDamage: 2000,
      treasuryDamage: 2000000,
    },
    {
      id: 'icbmMissiles',
      label: '🛰 موشک قاره‌پیما',
      interceptionProbability: 18,
      populationLossPercent: 18,
      treasuryLossPercent: 12,
      populationDamage: 80000,
      treasuryDamage: 3000000,
    },
    {
      id: 'hypersonicMissiles',
      label: '🔥 موشک هایپرسونیک',
      interceptionProbability: 10,
      populationLossPercent: 22,
      treasuryLossPercent: 15,
      populationDamage: 100000,
      treasuryDamage: 4000000,
    },
    {
      id: 'nuclearMissiles',
      label: '☢️ موشک هسته‌ای',
      interceptionProbability: 12,
      populationLossPercent: 80,
      treasuryLossPercent: 35,
      populationDamage: 500000,
      treasuryDamage: 8000000,
    },
  ];
}

export function createDefaultMarketItems(): MarketItemConfig[] {
  return [
    {
      id: 'gasoline',
      label: '⛽️ بنزین',
      targetResource: 'gasoline',
      enabled: true,
      packSize: 200,
      buyCosts: [{ resource: 'treasury', amount: 450000, enabled: true }],
      sellPrice: 360000,
      sellResource: 'treasury',
      trendPercent: 10,
      dailyLimit: 100000,
      dailyRemaining: 100000,
      dailySold: 0,
      totalSold: 0,
      lastResetDate: null,
    },
    {
      id: 'workforce',
      label: '👷 نیروی کار',
      targetResource: 'workforce',
      enabled: true,
      packSize: 50,
      buyCosts: [{ resource: 'treasury', amount: 220000, enabled: true }],
      sellPrice: 175000,
      sellResource: 'treasury',
      trendPercent: 0,
      dailyLimit: 100000,
      dailyRemaining: 100000,
      dailySold: 0,
      totalSold: 0,
      lastResetDate: null,
    },
    {
      id: 'diesel',
      label: '🛢 گازوئیل',
      targetResource: 'diesel',
      enabled: true,
      packSize: 200,
      buyCosts: [{ resource: 'treasury', amount: 380000, enabled: true }],
      sellPrice: 300000,
      sellResource: 'treasury',
      trendPercent: -10,
      dailyLimit: 100000,
      dailyRemaining: 100000,
      dailySold: 0,
      totalSold: 0,
      lastResetDate: null,
    },
    {
      id: 'steel',
      label: '⚙️ فولاد',
      targetResource: 'steel',
      enabled: true,
      packSize: 150,
      buyCosts: [{ resource: 'treasury', amount: 420000, enabled: true }],
      sellPrice: 335000,
      sellResource: 'treasury',
      trendPercent: 15,
      dailyLimit: 100000,
      dailyRemaining: 100000,
      dailySold: 0,
      totalSold: 0,
      lastResetDate: null,
    },
    {
      id: 'iron',
      label: '⛓ آهن',
      targetResource: 'iron',
      enabled: true,
      packSize: 200,
      buyCosts: [{ resource: 'treasury', amount: 280000, enabled: true }],
      sellPrice: 220000,
      sellResource: 'treasury',
      trendPercent: -5,
      dailyLimit: 100000,
      dailyRemaining: 100000,
      dailySold: 0,
      totalSold: 0,
      lastResetDate: null,
    },
    {
      id: 'uranium',
      label: '☢️ اورانیوم',
      targetResource: 'uranium',
      enabled: true,
      packSize: 25,
      buyCosts: [{ resource: 'treasury', amount: 950000, enabled: true }],
      sellPrice: 760000,
      sellResource: 'treasury',
      trendPercent: 20,
      dailyLimit: 100000,
      dailyRemaining: 100000,
      dailySold: 0,
      totalSold: 0,
      lastResetDate: null,
    },
    {
      id: 'food',
      label: '🌾 مواد غذایی',
      targetResource: 'food',
      enabled: true,
      packSize: 200,
      buyCosts: [{ resource: 'treasury', amount: 200000, enabled: true }],
      sellPrice: 160000,
      sellResource: 'treasury',
      trendPercent: 0,
      dailyLimit: 100000,
      dailyRemaining: 100000,
      dailySold: 0,
      totalSold: 0,
      lastResetDate: null,
    },
  ];
}

export function createCountry(params: {
  id: string;
  name: string;
  flag: string;
  groupId: number | null;
  cities: Array<{ name: string; population: number }>;
  treasury: number;
  diamonds?: number;
  workforce?: number;
  missilesScale?: number;
  isSuperpower?: boolean;
  status?: string;
  stats?: Partial<Country['stats']>;
  resources?: Partial<Country['resources']>;
  profile?: RebalancedCountryProfile;
}): Country {
  const scale = params.missilesScale ?? 1;
  const prof = params.profile;
  const cleanFlag = params.flag.trim();
  const cleanName = params.name.trim();
  const displayName = cleanFlag && !cleanName.startsWith(cleanFlag) ? `${cleanFlag} ${cleanName}` : cleanName;
  const safeCities = (params.cities.length > 0 ? params.cities : [{ name: 'پایتخت', population: 1_000_000 }]).map(
    (c, idx) => ({
      id: `${params.id}-city-${idx + 1}`,
      name: c.name.trim(),
      population: Math.max(0, Math.round(c.population)),
      isCapital: idx === 0,
      originalCountryId: params.id,
      status: 'operational' as const,
    }),
  );
  const superPower = Boolean(params.isSuperpower);
  const country: Country = {
    id: params.id,
    name: displayName,
    flag: cleanFlag || '🏳️',
    groupId: params.groupId,
    groupTitle: null,
    groupInitialized: false,
    leaderId: null,
    leaderUsername: null,
    leaderName: null,
    leaderAssignedAt: null,
    leaderSetByCommand: false,
    isSuperpower: superPower,
    superpowerBonusApplied: false,
    status: params.status?.trim() || (superPower ? 'ابرقدرت' : getDefaultStatusForProfileTier(prof?.tier)),
    cities: safeCities,
    stats: {
      technology: Math.max(0, Math.min(100, Math.round(params.stats?.technology ?? prof?.stats.technology ?? 30))),
      welfare: Math.max(0, Math.min(100, Math.round(params.stats?.welfare ?? prof?.stats.welfare ?? 50))),
      unemployment: Math.max(0, Math.min(100, Math.round(params.stats?.unemployment ?? prof?.stats.unemployment ?? 10))),
      health: Math.max(0, Math.min(100, Math.round(params.stats?.health ?? prof?.stats.health ?? 40))),
      security: Math.max(0, Math.min(100, Math.round(params.stats?.security ?? prof?.stats.security ?? 40))),
    },
    economy: {
      diamonds: Math.max(0, Math.round(params.diamonds ?? prof?.economy.diamonds ?? 5)),
      treasury: Math.max(0, Math.round(params.treasury ?? prof?.economy.treasury ?? 20_000_000)),
      economicProfit: prof?.economy.economicProfit ?? 200000,
      tourismProfit: prof?.economy.tourismProfit ?? 50000,
      workforce: Math.max(0, Math.round(params.workforce ?? prof?.economy.workforce ?? 140000)),
    },
    resources: {
      gasoline: Math.max(0, Math.round(params.resources?.gasoline ?? prof?.resources.gasoline ?? 5000)),
      diesel: Math.max(0, Math.round(params.resources?.diesel ?? prof?.resources.diesel ?? 7000)),
      steel: Math.max(0, Math.round(params.resources?.steel ?? prof?.resources.steel ?? 9000)),
      iron: Math.max(0, Math.round(params.resources?.iron ?? prof?.resources.iron ?? 15000)),
      uranium: Math.max(0, Math.round(params.resources?.uranium ?? prof?.resources.uranium ?? 2500)),
      food: Math.max(0, Math.round(params.resources?.food ?? prof?.resources.food ?? 100000)),
    },
    buildings: prof
      ? cloneBuildings(prof.buildings)
      : {
          dieselRefinery: { level: 4, upgradeCost: 32000 },
          steelFactory: { level: 4, upgradeCost: 20000 },
          ironFactory: { level: 4, upgradeCost: 20000 },
          uraniumMine: { level: 3, upgradeCost: 4500 },
          foodFactory: { level: 4, upgradeCost: 320000 },
          workerRecruitment: { level: 4, upgradeCost: 40000 },
          gasolineFactory: { level: 4, upgradeCost: 32000 },
          bank: { level: 4, upgradeCost: 2000000 },
        },
    military: prof
      ? { ...prof.military }
      : {
          infantry: 40000 * scale,
          cyberEngineers: 0,
          fighters: 150 * scale,
          bombers: 300 * scale,
          b2Bombers: 0,
          attackHelis: 150 * scale,
          suicideDrones: 100 * scale,
          ironDome: 500 * scale,
          aster: 0,
          empDefense: 0,
          tanks: 450 * scale,
          artillery: 400 * scale,
          antiAir: 100 * scale,
          toyotaTrucks: 0,
          cruiseMissiles: 5 * scale,
          rockets: 0,
          chemicalMissiles: 0,
          clusterMissiles: 0,
          ballisticMissiles: 10 * scale,
          icbmMissiles: 2 * scale,
          nuclearMissiles: 0,
          empMissiles: 0,
          hypersonicMissiles: 0,
          warships: 150 * scale,
          aircraftCarriers: 0,
          patrolBoats: 120 * scale,
          cargoShips: 10 * scale,
        },
    bases: [],
    shopItems: ['قابلیت 2 جنگ آفلاین'],
    cyberEspionageUses: 0,
  };
  if (superPower) {
    applySuperpowerBonusToCountry(country);
  }
  return country;
}

function normalizeCountryCompareName(rawName: string, flag?: string): string {
  let s = rawName.trim();
  if (flag && flag.trim()) {
    s = s.replace(flag.trim(), '').trim();
  }
  return s
    .replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function createNewCountryAtomic(
  db: WopDatabase,
  params: {
    name: string;
    flag: string;
    groupId?: number | null;
    leaderId?: number | null;
    leaderName?: string | null;
    cities?: Array<{ name: string; population: number }>;
    treasury?: number;
    diamonds?: number;
    workforce?: number;
    isSuperpower?: boolean;
    status?: string;
    stats?: Partial<Country['stats']>;
    resources?: Partial<Country['resources']>;
    missilesScale?: number;
  },
): { ok: true; country: Country } | { ok: false; error: string } {
  const cleanFlag = String(params.flag || '').trim();
  const rawName = String(params.name || '').trim();
  if (!rawName || rawName.length < 2) {
    return { ok: false, error: 'نام کشور باید حداقل ۲ کاراکتر باشد.' };
  }
  if (!cleanFlag) {
    return { ok: false, error: 'ایموجی پرچم کشور الزامی است.' };
  }

  const normalizedIncoming = normalizeCountryCompareName(rawName, cleanFlag);
  if (!normalizedIncoming) {
    return { ok: false, error: 'نام کشور نامعتبر است.' };
  }

  const duplicateName = db.countries.some(
    (c) => normalizeCountryCompareName(c.name, c.flag) === normalizedIncoming,
  );
  if (duplicateName) {
    return { ok: false, error: 'کشوری با این نام قبلاً در سیستم ثبت شده است.' };
  }

  const groupId =
    params.groupId !== undefined && params.groupId !== null && Number.isFinite(Number(params.groupId))
      ? Number(params.groupId)
      : null;
  if (groupId !== null && db.countries.some((c) => c.groupId === groupId)) {
    return { ok: false, error: 'این آیدی گروه تلگرام قبلاً به کشور دیگری متصل شده است.' };
  }

  const rawCities = Array.isArray(params.cities)
    ? params.cities
        .map((c) => ({ name: String(c?.name || '').trim(), population: Number(c?.population ?? 0) }))
        .filter((c) => c.name.length > 0 && Number.isFinite(c.population) && c.population > 0)
    : [];
  const cities =
    rawCities.length > 0
      ? rawCities
      : [
          { name: `${normalizedIncoming === rawName.toLowerCase() ? rawName : rawName} مرکزی`, population: 5_000_000 },
          { name: 'شهر دوم', population: 2_500_000 },
          { name: 'شهر سوم', population: 1_500_000 },
        ];

  const treasury = Number(params.treasury ?? 20_000_000);
  if (!Number.isFinite(treasury) || treasury < 0) {
    return { ok: false, error: 'مقدار خزانه باید عددی غیرمنفی باشد.' };
  }

  const baseSlug =
    rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'country';
  let candidateId = baseSlug;
  let suffix = 1;
  while (db.countries.some((c) => c.id === candidateId)) {
    candidateId = `${baseSlug}_${Date.now().toString(36).slice(-4)}_${suffix++}`;
  }

  ensureCountryDefaultsPopulated(db);

  const normalBaseline = createCountry({
    id: candidateId,
    name: rawName,
    flag: cleanFlag,
    groupId,
    cities,
    treasury,
    diamonds: params.diamonds,
    workforce: params.workforce,
    missilesScale: params.missilesScale ?? 1,
    isSuperpower: false,
    status: params.isSuperpower ? 'کشور سطح ۳' : params.status,
    stats: params.stats,
    resources: params.resources,
  });

  const defaultRecord = buildCountryDefaultRecord(normalBaseline, params.missilesScale ?? 1);
  if (!db.countryDefaults) {
    db.countryDefaults = {};
  }
  db.countryDefaults[candidateId] = defaultRecord;

  const country = instantiateCountryFromTemplate(defaultRecord, Boolean(params.isSuperpower), {
    groupId,
    groupTitle: null,
    groupInitialized: false,
    name: normalBaseline.name,
    flag: normalBaseline.flag,
  });
  if (params.status?.trim() && !params.isSuperpower) {
    country.status = params.status.trim();
  }

  if (params.leaderId !== undefined && params.leaderId !== null) {
    const lid = Number(params.leaderId);
    if (!Number.isFinite(lid) || lid <= 0) {
      delete db.countryDefaults[candidateId];
      return { ok: false, error: 'آیدی عددی رهبر باید عدد صحیح مثبت باشد.' };
    }
    country.leaderId = lid;
    country.leaderName =
      params.leaderName?.trim() || db.users[String(lid)]?.fullName || `رهبر (${lid})`;
    country.leaderUsername = db.users[String(lid)]?.username ?? null;
    country.leaderAssignedAt = new Date().toISOString();
    country.leaderSetByCommand = false;
  }

  db.countries.push(country);
  return { ok: true, country };
}

export function resetSingleCountryAtomic(
  db: WopDatabase,
  countryId: string,
): { ok: true; country: Country; hadLeader: boolean; removedBasesCount: number } | { ok: false; error: string } {
  ensureCountryDefaultsPopulated(db);
  const idx = db.countries.findIndex((c) => c.id === countryId);
  if (idx < 0) {
    return { ok: false, error: 'کشور مورد نظر در دیتابیس یافت نشد.' };
  }

  const current = db.countries[idx]!;
  const hadLeader = current.leaderId !== null && current.leaderId !== undefined;
  const defaultRecord = db.countryDefaults?.[current.id];
  if (!defaultRecord) {
    return { ok: false, error: 'الگوی پیش‌فرض کشور یافت نشد.' };
  }

  // Respect current Superpower flag while keeping immutable normal/superpower templates untouched
  const freshCountry = instantiateCountryFromTemplate(defaultRecord, Boolean(current.isSuperpower), {
    groupId: current.groupId,
    groupTitle: current.groupTitle ?? null,
    groupInitialized: Boolean(current.groupInitialized),
    flag: current.flag,
    name: current.name,
  });

  db.countries[idx] = freshCountry;

  // Remove any captured/duplicated copies of this country's cities still held by other countries
  const restoredOwnCityNames = new Set(freshCountry.cities.map((c) => c.name.trim()));
  for (const other of db.countries) {
    if (other.id === countryId) continue;
    const otherOwnNames = new Set(
      (db.countryDefaults?.[other.id]?.normal?.cities ?? []).map((c) => c.name.trim()),
    );
    const remainingCities = other.cities.filter((c) => {
      if (c.capturedFromCountryId === countryId || c.originalCountryId === countryId) {
        return false;
      }
      if (restoredOwnCityNames.has(c.name.trim()) && !otherOwnNames.has(c.name.trim())) {
        return false;
      }
      return true;
    });
    if (remainingCities.length > 0 && remainingCities.length !== other.cities.length) {
      other.cities = remainingCities;
    }
  }
  db.cityOwnershipHistory = (db.cityOwnershipHistory ?? []).filter(
    (h) => h.fromCountryId !== countryId && h.toCountryId !== countryId,
  );

  const nowIso = new Date().toISOString();
  // Clean up active progress involving this country without touching other countries' gameplay data
  for (const col of db.colonizations ?? []) {
    if (
      (col.superpowerCountryId === countryId || col.targetCountryId === countryId) &&
      (col.status === 'active' || col.status === 'pending')
    ) {
      col.status = 'cancelled';
      col.cancelledAt = nowIso;
    }
  }
  for (const war of db.groundWars ?? []) {
    if ((war.attackerCountryId === countryId || war.defenderCountryId === countryId) && war.status === 'active') {
      war.status = 'ended';
      war.endedAt = nowIso;
    }
  }
  for (const exp of db.landExpeditions ?? []) {
    if (
      (exp.attackerCountryId === countryId || exp.targetCountryId === countryId) &&
      (exp.status === 'simulating' || exp.status === 'pending_decision')
    ) {
      exp.status = 'cancelled';
      exp.decidedAt = nowIso;
    }
  }

  // Update 24: Delete every base owned by OR hosted inside the reset country, plus deployments & requests
  const removedBaseIds = new Set<string>();
  const remainingBases = [];
  for (const base of db.foreignMilitaryBases ?? []) {
    if (base.ownerCountryId === countryId || base.hostCountryId === countryId) {
      removedBaseIds.add(base.id);
    } else {
      remainingBases.push(base);
    }
  }
  db.foreignMilitaryBases = remainingBases;
  db.baseTroopDeployments = (db.baseTroopDeployments ?? []).filter(
    (dep) =>
      !removedBaseIds.has(dep.baseId) &&
      dep.sendingCountryId !== countryId &&
      dep.hostCountryId !== countryId,
  );
  db.foreignBaseRequests = (db.foreignBaseRequests ?? []).filter(
    (req) =>
      req.requestingCountryId !== countryId &&
      req.hostCountryId !== countryId &&
      (!req.resultBaseId || !removedBaseIds.has(req.resultBaseId)),
  );
  db.baseAssistanceRequests = (db.baseAssistanceRequests ?? []).filter(
    (req) =>
      !removedBaseIds.has(req.baseId) &&
      req.requestingHostCountryId !== countryId &&
      req.ownerCountryId !== countryId,
  );
  syncCountryBaseSummaries(db);

  db.lockedTreasuryRewards = (db.lockedTreasuryRewards ?? []).filter(
    (rew) => !(rew.attackerCountryId === countryId && rew.status === 'locked'),
  );
  if (current.groupId !== null && db.sessions) {
    const prefix = `${current.groupId}:`;
    for (const key of Object.keys(db.sessions)) {
      if (key.startsWith(prefix)) {
        delete db.sessions[key];
      }
    }
  }

  return { ok: true, country: freshCountry, hadLeader, removedBasesCount: removedBaseIds.size };
}

export function resetAllCountriesAtomic(
  db: WopDatabase,
  options?: { demotedBy?: number; reason?: string },
): { ok: true; resetCount: number; removedBasesCount: number } | { ok: false; error: string } {
  const rollbackSnapshot = JSON.stringify(db);
  try {
    ensureCountryDefaultsPopulated(db);
    const demotedBy = options?.demotedBy ?? 0;
    const reason = options?.reason ?? 'ریست کامل همه کشورها توسط مالک';
    const removedBasesCount = (db.foreignMilitaryBases ?? []).length;

    let resetCount = 0;
    for (let i = 0; i < db.countries.length; i++) {
      const current = db.countries[i]!;
      if (current.leaderId !== null) {
        recordLeaderDemoted(db, current, { demotedBy, reason });
      }
      const defaultRecord = db.countryDefaults?.[current.id];
      if (!defaultRecord) {
        throw new Error(`الگوی پیش‌فرض کشور ${current.name} یافت نشد.`);
      }
      const freshCountry = instantiateCountryFromTemplate(defaultRecord, Boolean(current.isSuperpower), {
        groupId: current.groupId,
        groupTitle: current.groupTitle ?? null,
        groupInitialized: Boolean(current.groupInitialized),
        flag: current.flag,
        name: current.name,
      });
      db.countries[i] = freshCountry;
      resetCount += 1;
    }

    const nowIso = new Date().toISOString();
    // Remove ALL foreign military bases and base references across every country
    db.foreignMilitaryBases = [];
    db.baseTroopDeployments = [];
    db.foreignBaseRequests = [];
    db.baseAssistanceRequests = [];
    for (const country of db.countries) {
      country.bases = [];
    }

    for (const col of db.colonizations ?? []) {
      if (col.status === 'active' || col.status === 'pending') {
        col.status = 'cancelled';
        col.cancelledAt = nowIso;
      }
    }
    for (const war of db.groundWars ?? []) {
      if (war.status === 'active') {
        war.status = 'ended';
        war.endedAt = nowIso;
      }
    }
    for (const exp of db.landExpeditions ?? []) {
      if (exp.status === 'simulating' || exp.status === 'pending_decision') {
        exp.status = 'cancelled';
        exp.decidedAt = nowIso;
      }
    }
    db.lockedTreasuryRewards = (db.lockedTreasuryRewards ?? []).filter((rew) => rew.status !== 'locked');
    db.cityOwnershipHistory = [];

    if (db.sessions) {
      for (const country of db.countries) {
        if (country.groupId !== null) {
          const prefix = `${country.groupId}:`;
          for (const key of Object.keys(db.sessions)) {
            if (key.startsWith(prefix)) {
              delete db.sessions[key];
            }
          }
        }
      }
    }

    return { ok: true, resetCount, removedBasesCount };
  } catch (err) {
    try {
      const restored = JSON.parse(rollbackSnapshot) as Record<string, unknown>;
      const dbRecord = db as unknown as Record<string, unknown>;
      for (const key of Object.keys(dbRecord)) {
        if (!(key in restored)) {
          delete dbRecord[key];
        }
      }
      Object.assign(dbRecord, restored);
    } catch {
      // fallback if snapshot parse failed unexpectedly
    }
    return { ok: false, error: err instanceof Error ? err.message : 'خطای غیرمنتظره هنگام ریست همه کشورها' };
  }
}

export function createInitialCountries(): Country[] {
  const seedSpecs: Array<{
    id: string;
    name: string;
    flag: string;
    groupId: number | null;
    fallbackCities: Array<{ name: string; population: number }>;
  }> = [
    {
      id: 'iran',
      name: 'ایران',
      flag: '🇮🇷',
      groupId: -1001000000001,
      fallbackCities: [
        { name: 'تهران', population: 9_000_000 },
        { name: 'مشهد', population: 3_300_000 },
        { name: 'اصفهان', population: 2_200_000 },
      ],
    },
    {
      id: 'usa',
      name: 'آمریکا',
      flag: '🇺🇸',
      groupId: -1001000000002,
      fallbackCities: [
        { name: 'واشنگتن', population: 710_000 },
        { name: 'نیویورک', population: 8_500_000 },
        { name: 'لس‌آنجلس', population: 3_900_000 },
      ],
    },
    {
      id: 'russia',
      name: 'روسیه',
      flag: '🇷🇺',
      groupId: null,
      fallbackCities: [
        { name: 'مسکو', population: 12_600_000 },
        { name: 'سن پترزبورگ', population: 5_400_000 },
        { name: 'نووسیبیرسک', population: 1_600_000 },
      ],
    },
    {
      id: 'china',
      name: 'چین',
      flag: '🇨🇳',
      groupId: null,
      fallbackCities: [
        { name: 'پکن', population: 21_500_000 },
        { name: 'شانگهای', population: 24_800_000 },
        { name: 'گوانگژو', population: 15_300_000 },
      ],
    },
    {
      id: 'germany',
      name: 'آلمان',
      flag: '🇩🇪',
      groupId: null,
      fallbackCities: [
        { name: 'برلین', population: 3_700_000 },
        { name: 'مونیخ', population: 1_500_000 },
        { name: 'فرانکفورت', population: 760_000 },
      ],
    },
    {
      id: 'france',
      name: 'فرانسه',
      flag: '🇫🇷',
      groupId: null,
      fallbackCities: [
        { name: 'پاریس', population: 2_160_000 },
        { name: 'مارسی', population: 870_000 },
        { name: 'لیون', population: 520_000 },
      ],
    },
    {
      id: 'uk',
      name: 'انگلیس',
      flag: '🇬🇧',
      groupId: null,
      fallbackCities: [
        { name: 'لندن', population: 8_980_000 },
        { name: 'منچستر', population: 550_000 },
        { name: 'بیرمنگام', population: 1_140_000 },
      ],
    },
    {
      id: 'turkey',
      name: 'ترکیه',
      flag: '🇹🇷',
      groupId: null,
      fallbackCities: [
        { name: 'آنکارا', population: 5_600_000 },
        { name: 'استانبول', population: 15_400_000 },
        { name: 'ازمیر', population: 4_300_000 },
      ],
    },
    {
      id: 'saudi',
      name: 'عربستان',
      flag: '🇸🇦',
      groupId: null,
      fallbackCities: [
        { name: 'ریاض', population: 7_600_000 },
        { name: 'جده', population: 4_700_000 },
        { name: 'دمام', population: 1_500_000 },
      ],
    },
    {
      id: 'india',
      name: 'هند',
      flag: '🇮🇳',
      groupId: null,
      fallbackCities: [
        { name: 'دهلی نو', population: 16_700_000 },
        { name: 'بمبئی', population: 20_400_000 },
        { name: 'بنگلور', population: 12_300_000 },
      ],
    },
  ];
  return seedSpecs.map((spec) => {
    const profile = findRebalancedProfileForCountry(spec.id, spec.name, spec.flag) ?? undefined;
    return createCountry({
      id: spec.id,
      name: spec.name,
      flag: spec.flag,
      groupId: spec.groupId,
      cities: (profile?.cities ?? spec.fallbackCities).map((c) => ({ name: c.name, population: c.population })),
      treasury: profile?.economy.treasury ?? 25_000_000,
      diamonds: profile?.economy.diamonds ?? 5,
      workforce: profile?.economy.workforce ?? 140_000,
      missilesScale: profile?.tier === 'level1' ? 3 : profile?.tier === 'level2' ? 2 : 1,
      profile,
    });
  });
}

export function createDefaultShopPackages(): ShopPackage[] {
  return [
    { id: 'd10', diamonds: 10, priceToman: 50000 },
    { id: 'd25', diamonds: 25, priceToman: 115000 },
    { id: 'd50', diamonds: 50, priceToman: 210000 },
    { id: 'd100', diamonds: 100, priceToman: 390000 },
    { id: 'd250', diamonds: 250, priceToman: 900000 },
    { id: 'd500', diamonds: 500, priceToman: 1700000 },
  ];
}

export function createInitialDatabase(): WopDatabase {
  const now = new Date().toISOString();
  const initial: WopDatabase = {
    version: 2,
    updatedAt: now,
    countries: createInitialCountries(),
    countryDefaults: {},
    leaderHistory: [],
    admins: [
      {
        userId: 200000001,
        username: 'wop_admin',
        fullName: 'ادمین اول (نمونه)',
        addedBy: 100000001,
        addedAt: now,
      },
    ],
    users: {
      '100000001': {
        userId: 100000001,
        username: 'owner_one',
        fullName: 'مالک اول',
        firstSeenAt: now,
        lastSeenAt: now,
        messageCount: 0,
      },
      '100000002': {
        userId: 100000002,
        username: 'owner_two',
        fullName: 'مالک دوم',
        firstSeenAt: now,
        lastSeenAt: now,
        messageCount: 0,
      },
      '200000001': {
        userId: 200000001,
        username: 'wop_admin',
        fullName: 'ادمین اول (نمونه)',
        firstSeenAt: now,
        lastSeenAt: now,
        messageCount: 0,
      },
    },
    bannedUsers: {},
    shopPurchases: [],
    shopPackages: createDefaultShopPackages(),
    shopOrders: [],
    broadcasts: [],
    statements: [],
    upgradeRecipes: createDefaultUpgradeRecipes(),
    missilePowers: createDefaultMissilePowers(),
    marketItems: createDefaultMarketItems(),
    pendingMarketSuggestion: null,
    trades: [],
    foreignBaseRequests: [],
    foreignMilitaryBases: [],
    groundWars: [],
    baseTroopDeployments: [],
    baseAssistanceRequests: [],
    missileAttackRecords: [],
    cityReconstructions: [],
    globalRewards: [],
    weeklyProductionLogs: [],
    changelogs: [
      {
        id: 'chg_u17_initial',
        version: 'Update 17',
        title: 'WOP WAR – DEVELOPMENT UPDATE 17',
        changes: [
          'Added a persistent global 72-hour cooldown for Global Weekly Upgrades across all connected country groups, displaying exact remaining cooldown time when triggered early.',
          'Added Owner-only "🔄 Reset Global Upgrade Timer" panel in the Owner Panel (and Web API) to view last execution & remaining cooldown and immediately clear the 72-hour timer without triggering upgrades.',
          'Protected against simultaneous executions and ensured failed or incomplete runs never start a new cooldown.',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
      {
        id: 'chg_u16_initial',
        version: 'Update 16',
        title: 'WOP WAR – DEVELOPMENT UPDATE 16',
        changes: [
          'Fixed and hardened Global Weekly Upgrade execution across all active countries with connected groups from any connected country group (via both panel button and /weekly / آپ هفتگی command), strictly excluding unconnected, inactive, or destroyed countries.',
          'Calculated each country’s weekly upgrade independently from its own building levels and performance while preventing duplicate execution across all groups and logging successful, skipped, and failed countries.',
          'Redesigned the Weekly Upgrade Report with clear sections, spacing, per-country blockquote results, safe Telegram message chunking, and an exact final overall summary (total countries upgraded, total upgrades applied, total levels processed, and total units produced).',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
      {
        id: 'chg_u15_initial',
        version: 'Update 15',
        title: 'WOP WAR – DEVELOPMENT UPDATE 15',
        changes: [
          'Polished visual layout, section spacing, and consistent dividers across all bot menus, reports, notifications, and panels for all user roles.',
          'Added centralized emoji consistency helper (src/bot/ui.ts) with full Telegram Premium Custom Emoji (<tg-emoji>) readiness via TELEGRAM_CUSTOM_EMOJI_MAP while preserving HTML safety and Telegram message length limits.',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
      {
        id: 'chg_u14_initial',
        version: 'Update 14',
        title: 'WOP WAR – DEVELOPMENT UPDATE 14',
        changes: [
          'Removed remaining city population and remaining treasury balances from missile attack Debugs/Events channel reports while keeping actual casualty/damage figures, percentages, and game mechanics unchanged.',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
      {
        id: 'chg_u13_initial',
        version: 'Update 13',
        title: 'WOP WAR – DEVELOPMENT UPDATE 13',
        changes: [
          'Updated all country official announcements (بیانیه) to display the live leader attribution footer formatted as "👤 Leader of [Country]: [Leader Name]" (preferring @username or clickable leader name from the live database).',
          'Kept leader profile synchronization up to date with country leader records while preserving existing announcement formatting, interactive delete buttons, and Leader-only permissions.',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
      {
        id: 'chg_u12_initial',
        version: 'Update 12',
        title: 'WOP WAR – DEVELOPMENT UPDATE 12',
        changes: [
          'Enforced strict privacy: removed locked rewards and confidential data from public channels and non-authorized destinations.',
          'Updated military campaign announcements to show the attacking country leader title and removed dates/timestamps from all Telegram bot posts except Updates Channel posts.',
          'Hidden all missile interception percentages and interception tables from Leaders in UI and backend callbacks (Owner-only access).',
          'Cleaned up Assets panel by removing Shop Item (2 Offline Wars) and Cyber Engineering Quota lines without altering stored data.',
          'Added Owner-configurable Main Group ID and scheduled daily automated Country & City Status Report (with in-group Owner controls).',
          'Upgraded Free Market to custom quantity input with dynamic unit pricing calculated from Owner configuration and preview before confirmation.',
          'Updated Colonization revenue split from 60%/40% to 40% Colonizer / 60% Colonized across agreements and weekly distributions.',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
      {
        id: 'chg_u11_initial',
        version: 'Update 11',
        title: 'WOP WAR – DEVELOPMENT UPDATE 11',
        changes: [
          'Translated all Land Expedition declaration prompts, previews, and announcements to natural Persian.',
          'Added Owner-only Add Country (افزودن کشور) in both Telegram Owner Panel and Web Owner Panel with duplicate/group validation and full system compatibility.',
          'Fixed Land Expedition Admin PV notification delivery (safe fallback retry, delivery audit & fallback deep-link, /start lexp_ handler, and Owner/Admin PV pending decisions inbox).',
          'Simplified declarations to contain only exact escaped declaration text, leader name + country flag, and date.',
          'Improved line spacing, removed duplicate country flags, and paginated country lists for mobile readability.',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
      {
        id: 'chg_u9_initial',
        version: 'Update 9',
        title: 'WOP WAR – DEVELOPMENT UPDATE 9',
        changes: [
          'Removed duplicate Role Upgrade entry from Development & Upgrade while keeping Role section intact.',
          'Added conventional missiles and non-nuclear military items to Air/Sea Trade with strict nuclear prohibition and Owner-configurable per-route, per-cycle, and per-item limits.',
          'Upgraded Land Expedition with private Admin/Owner victory decision, real city ownership transfer, and 10% target treasury reward unlocked after +3 Security and +3 Welfare.',
          'Standardized Main Menu greeting, Assets, Role, Declarations, and Missile Attack Reports with clickable Telegram user mentions and country flags.',
          'Added persistent 6-hour connected player channel broadcast scheduler excluding payment channels.',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
      {
        id: 'chg_u8_initial',
        version: 'Update 8',
        title: 'WOP WAR – DEVELOPMENT UPDATE 8',
        changes: [
          'Automatic country status emojis (🟠/🟢/🔴) synchronized cleanly on country group titles.',
          'Permanent city destruction after nuclear attacks: removed city reconstruction and destroys all installations/foreign bases inside destroyed cities.',
          'Removed Doomsday Aircraft across menus, shop, upgrades, trade, and inventories while preserving other aircraft safely.',
          'Added Superpower Colonization system with target group approval/rejection, 60%/40% weekly production split, and management panel.',
          'Added separate Owner Panel setting for Land Expedition Declaration Image without altering ordinary user declarations.',
          'Converted Cyber Engineering to atomic quantity-based usage with per-use consumption and duplicate-request protection.',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
      {
        id: 'chg_u7_initial',
        version: 'Update 7',
        title: 'WOP WAR – DEVELOPMENT UPDATE 7',
        changes: [
          'Global Weekly Upgrade system now processes all registered countries once per weekly cycle.',
          'Closed group panel messages automatically disappear after 30 seconds.',
          'Full Database Reset preserves all registered channels, configs, and bot owners.',
          'Investment section temporarily disabled from user menus.',
          'Land Expedition now collects a declaration quote and publishes to the connected channel.',
          'Cyber Espionage added to Trade & Role with configurable resource cost and active cargo reveal.',
          'Automatic Update Changelog history and owner notifications added.',
        ],
        createdAt: now,
        publishedAt: null,
        publishedChannelId: null,
        notifiedOwnerIds: [],
      },
    ],
    colonizations: [],
    landExpeditions: [],
    lockedTreasuryRewards: [],
    cityOwnershipHistory: [],
    lastChannelLinksBroadcastAt: null,
    processedChannelBroadcastCycles: {},
    processedMissileCallbacks: {},
    processedRewardKeys: {},
    processedBaseTransfers: {},
    processedBaseDeployments: {},
    processedWeeklyCycles: {},
    processedExpeditions: {},
    processedEspionageDiscoveries: {},
    processedEspionageCallbacks: {},
    processedMainGroupReportDates: {},
    processedTopRankingsDates: {},
    processedMarketResetDates: {},
    marketTransactions: [],
    settings: {
      botEnabled: true,
      mainChannelId: getMainChannelIdFromEnv(),
      statementChannelId: null,
      updatesChannelId: null,
      eventsChannelId: null,
      tradeChannelId: null,
      tradeTransitSeconds: 240,
      tradeSeaPhoto: null,
      tradeAirPhoto: null,
      tradeSeaLaunchText:
        '🚢 یک محموله دریایی از کشور {fromCountry} به سمت کشور {toCountry} ارسال شد!',
      tradeAirLaunchText:
        '✈️ یک محموله هوایی از کشور {fromCountry} به سمت کشور {toCountry} ارسال شد!',
      paymentDebugChannelId: null,
      supportId: '@WOP_Support',
      paymentCardNumber: '0000-0000-0000-0000',
      paymentCardHolder: 'مدیریت ربات WOP',
      setLeaderScope: 'per_country',
      globalLeaderSetUsed: false,
      lastAutoBackupDate: null,
      lastAutoBackupAt: null,
      developmentConfig: createDefaultDevelopmentConfig(),
      missileConfig: createDefaultMissileConfig(),
      foreignBaseLimits: createDefaultForeignBaseLimits(),
      cyberEspionageConfig: createDefaultCyberEspionageConfig(),
      landExpeditionImageFileId: null,
      colonizationRequestExpirySeconds: 86400,
      tradeLimitsConfig: createDefaultTradeLimitsConfig(),
      channelLinksBroadcastIntervalSeconds: 43200,
      mainGroupId: null,
      mainGroupTopicId: null,
      mainGroupReportTime: '00:00',
      mainGroupReportEnabled: true,
      mainGroupReportTimezone: 'Asia/Tehran',
      lastMainGroupReportDate: null,
      marketResetTime: '00:00',
      marketResetTimezone: 'Asia/Tehran',
      lastMarketResetDate: null,
      lastGlobalUpgradeAt: null,
      globalUpgradeCooldownUntil: null,
      customEmojiMap: {},
      customEmojisEnabled: false,
      customEmojiMenuLocked: false,
      customEmojiButtonsEnabled: true,
      groundCampaignsEnabled: true,
      missileAttacksEnabled: true,
      populationBoostConfig: createDefaultPopulationBoostConfig(),
      topRankingsConfig: createDefaultTopRankingsConfig(),
    },
    sessions: {},
    activePanels: {},
    scheduledPanelDeletions: [],
    webOwners: [],
    webSessions: [],
    webTrustedDevices: [],
  };
  ensureCountryDefaultsPopulated(initial);
  return initial;
}
