import { normalizeForeignBaseLimits, syncCountryBaseSummaries } from './store.ts';
import type {
  BaseAssistanceRequest,
  BaseTroopDeployment,
  CityInfo,
  Country,
  ForeignBaseCapacityConfig,
  ForeignBaseRequest,
  ForeignBaseTransferKey,
  ForeignMilitaryBase,
  GroundWarRecord,
  WopDatabase,
} from './types.ts';

function isCityDeactivated(city: CityInfo | undefined | null): boolean {
  if (!city) return true;
  return city.status === 'destroyed' || Math.max(0, Math.floor(city.population ?? 0)) <= 0;
}

export type CountryPowerTier = 'level1' | 'level2' | 'level3' | 'superpower';

export interface CountryClassificationInfo {
  tier: CountryPowerTier;
  label: string;
  maxBaseDeployTroops: number;
}

export function getCountryPowerClassification(country: Country): CountryClassificationInfo {
  if (country.isSuperpower) {
    return {
      tier: 'superpower',
      label: 'ابرقدرت ⭐',
      maxBaseDeployTroops: 250_000,
    };
  }
  const statusNorm = (country.status || '').replace(/[٠-٩۰-۹]/g, (d) =>
    String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) % 10),
  );
  if (/سطح\s*1|درجه\s*1|level\s*1|tier\s*1/i.test(statusNorm)) {
    return {
      tier: 'level1',
      label: 'کشور سطح ۱ 🥇',
      maxBaseDeployTroops: 200_000,
    };
  }
  if (/سطح\s*2|درجه\s*2|level\s*2|tier\s*2/i.test(statusNorm)) {
    return {
      tier: 'level2',
      label: 'کشور سطح ۲ 🥈',
      maxBaseDeployTroops: 150_000,
    };
  }
  return {
    tier: 'level3',
    label: 'کشور سطح ۳ 🥉',
    maxBaseDeployTroops: 100_000,
  };
}

export function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٬|،/g, ',');
}

export function isPureNumericInput(text: string): boolean {
  const cleaned = normalizeDigits(text).trim();
  return cleaned.length > 0 && /^[+-]?[\d,]+(?:\.\d+)?$/.test(cleaned);
}

function shortId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export function getActiveForeignBaseInCity(
  db: WopDatabase,
  hostCityId: string,
): ForeignMilitaryBase | undefined {
  return (db.foreignMilitaryBases ?? []).find(
    (b) => b.hostCityId === hostCityId && b.status === 'active',
  );
}

export function hasPendingBaseRequestForCity(
  db: WopDatabase,
  requestingCountryId: string,
  hostCityId: string,
): boolean {
  return (db.foreignBaseRequests ?? []).some(
    (r) =>
      r.status === 'pending' &&
      r.requestingCountryId === requestingCountryId &&
      r.hostCityId === hostCityId,
  );
}

export function areCountriesInActiveConflict(
  db: WopDatabase,
  countryAId: string,
  countryBId: string,
): boolean {
  return (db.groundWars ?? []).some(
    (w) =>
      w.status === 'active' &&
      ((w.attackerCountryId === countryAId && w.defenderCountryId === countryBId) ||
        (w.attackerCountryId === countryBId && w.defenderCountryId === countryAId)),
  );
}

export function getCountryOwnedForeignBases(
  db: WopDatabase,
  ownerCountryId: string,
): ForeignMilitaryBase[] {
  return (db.foreignMilitaryBases ?? []).filter((b) => b.ownerCountryId === ownerCountryId);
}

export function getForeignBasesHostedInCountry(
  db: WopDatabase,
  hostCountryId: string,
): ForeignMilitaryBase[] {
  return (db.foreignMilitaryBases ?? []).filter(
    (b) => b.hostCountryId === hostCountryId && b.status === 'active',
  );
}

export function getRelevantActiveGroundWarsForCountry(
  db: WopDatabase,
  countryId: string,
): GroundWarRecord[] {
  return (db.groundWars ?? []).filter(
    (w) =>
      w.status === 'active' &&
      (w.attackerCountryId === countryId || w.defenderCountryId === countryId),
  );
}

export function createForeignBaseRequestAtomic(
  db: WopDatabase,
  params: {
    requestingCountry: Country;
    hostCountry: Country;
    hostCityIndex: number;
    proposedBaseName: string;
    requestedByUserId: number;
  },
): { ok: true; request: ForeignBaseRequest } | { ok: false; error: string } {
  const { requestingCountry, hostCountry, hostCityIndex, proposedBaseName, requestedByUserId } =
    params;

  if (requestingCountry.id === hostCountry.id) {
    return { ok: false, error: '⛔ یک کشور نمی‌تواند در خاک خودش پایگاه نظامی خارجی احداث کند!' };
  }
  const city = hostCountry.cities[hostCityIndex];
  if (!city) {
    return { ok: false, error: '⛔ شهر انتخاب‌شده در کشور میزبان یافت نشد.' };
  }
  if (isCityDeactivated(city)) {
    return { ok: false, error: `⛔ شهر ${city.name} به‌طور کامل نابود شده است و امکان احداث پایگاه در آن وجود ندارد!` };
  }
  if (hostCountry.groupId === null) {
    return {
      ok: false,
      error: `⛔ گروه کشور ${hostCountry.name} هنوز به ربات متصل نیست و امکان ارسال درخواست وجود ندارد.`,
    };
  }
  const existingBase = getActiveForeignBaseInCity(db, city.id);
  if (existingBase) {
    return {
      ok: false,
      error: `⛔ شهر ${city.name} هم‌اکنون دارای یک پایگاه نظامی خارجی فعال («${existingBase.baseName}») است! هر شهر فقط ظرفیت ۱ پایگاه خارجی دارد.`,
    };
  }
  if (hasPendingBaseRequestForCity(db, requestingCountry.id, city.id)) {
    return {
      ok: false,
      error: `⚠️ کشور شما هم‌اکنون یک درخواست در حال بررسی برای شهر ${city.name} دارد.`,
    };
  }
  const cleanName = proposedBaseName.trim();
  if (cleanName.length < 2 || cleanName.length > 60) {
    return { ok: false, error: '⚠️ نام پایگاه باید بین ۲ تا ۶۰ کاراکتر باشد.' };
  }

  if (!Array.isArray(db.foreignBaseRequests)) db.foreignBaseRequests = [];
  const req: ForeignBaseRequest = {
    id: shortId('fbr'),
    requestingCountryId: requestingCountry.id,
    requestingCountryName: requestingCountry.name,
    hostCountryId: hostCountry.id,
    hostCountryName: hostCountry.name,
    hostCityId: city.id,
    hostCityName: city.name,
    hostCityIndex,
    proposedBaseName: cleanName,
    status: 'pending',
    requestedByUserId,
    respondedByUserId: null,
    createdAt: new Date().toISOString(),
    respondedAt: null,
    resultBaseId: null,
  };
  db.foreignBaseRequests.unshift(req);
  return { ok: true, request: req };
}

export function resolveForeignBaseRequestAtomic(
  db: WopDatabase,
  params: {
    requestId: string;
    decision: 'yes' | 'no';
    actorUserId: number;
  },
):
  | { ok: true; status: 'accepted'; request: ForeignBaseRequest; base: ForeignMilitaryBase }
  | { ok: true; status: 'rejected'; request: ForeignBaseRequest }
  | { ok: false; error: string } {
  const req = (db.foreignBaseRequests ?? []).find((r) => r.id === params.requestId);
  if (!req) {
    return { ok: false, error: '⛔ درخواست احداث پایگاه یافت نشد.' };
  }
  if (req.status !== 'pending') {
    return { ok: false, error: '⚠️ این درخواست قبلاً بررسی و تعیین تکلیف شده است.' };
  }

  const nowIso = new Date().toISOString();
  if (params.decision === 'no') {
    req.status = 'rejected';
    req.respondedByUserId = params.actorUserId;
    req.respondedAt = nowIso;
    return { ok: true, status: 'rejected', request: req };
  }

  // Transaction guard against race condition: ensure city is still free
  const occupied = getActiveForeignBaseInCity(db, req.hostCityId);
  if (occupied) {
    return {
      ok: false,
      error: `⛔ شهر ${req.hostCityName} هم‌اکنون توسط پایگاه «${occupied.baseName}» اشغال شده است و امکان احداث پایگاه دوم وجود ندارد!`,
    };
  }
  if (req.requestingCountryId === req.hostCountryId) {
    return { ok: false, error: '⛔ کشور نمی‌تواند در خاک خودش پایگاه خارجی داشته باشد.' };
  }
  const hostCountryObj = db.countries.find((c) => c.id === req.hostCountryId);
  const targetHostCity = hostCountryObj?.cities.find((c) => c.id === req.hostCityId) ?? hostCountryObj?.cities[req.hostCityIndex];
  if (!targetHostCity || isCityDeactivated(targetHostCity)) {
    req.status = 'rejected';
    req.respondedByUserId = params.actorUserId;
    req.respondedAt = nowIso;
    return { ok: false, error: `⛔ شهر ${req.hostCityName} نابود شده است و امکان احداث پایگاه در آن وجود ندارد!` };
  }

  if (!Array.isArray(db.foreignMilitaryBases)) db.foreignMilitaryBases = [];
  const base: ForeignMilitaryBase = {
    id: shortId('fb'),
    baseName: req.proposedBaseName,
    ownerCountryId: req.requestingCountryId,
    ownerCountryName: req.requestingCountryName,
    hostCountryId: req.hostCountryId,
    hostCountryName: req.hostCountryName,
    hostCityId: req.hostCityId,
    hostCityName: req.hostCityName,
    hostCityIndex: req.hostCityIndex,
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
    createdFromRequestId: req.id,
  };
  db.foreignMilitaryBases.unshift(base);
  base.inventory = {};
  req.status = 'accepted';
  req.respondedByUserId = params.actorUserId;
  req.respondedAt = nowIso;
  req.resultBaseId = base.id;
  syncCountryBaseSummaries(db);
  return { ok: true, status: 'accepted', request: req, base };
}

export function startGroundWarAtomic(
  db: WopDatabase,
  params: {
    attacker: Country;
    defender: Country;
    targetCityIndex: number;
    troopCount: number;
    startedByUserId: number;
  },
): { ok: true; war: GroundWarRecord } | { ok: false; error: string } {
  const { attacker, defender, targetCityIndex, troopCount, startedByUserId } = params;
  if (attacker.id === defender.id) {
    return { ok: false, error: '⛔ امکان لشکرکشی به کشور خودتان وجود ندارد.' };
  }
  const city = defender.cities[targetCityIndex];
  if (!city) {
    return { ok: false, error: '⛔ شهر هدف یافت نشد.' };
  }
  if (isCityDeactivated(city)) {
    return { ok: false, error: `⛔ شهر ${city.name} نابود شده است و امکان لشکرکشی به آن وجود ندارد!` };
  }
  const count = Math.floor(troopCount);
  if (!Number.isFinite(count) || count <= 0 || !Number.isInteger(troopCount)) {
    return { ok: false, error: '⚠️ تعداد نیروهای اعزامی باید عدد صحیح و بزرگتر از صفر باشد.' };
  }
  if (attacker.military.infantry < count) {
    return {
      ok: false,
      error: `⛔ نیروی پیاده‌نظام کافی ندارید! موجودی فعلی: ${attacker.military.infantry.toLocaleString('en-US')}`,
    };
  }

  attacker.military.infantry -= count;
  if (!Array.isArray(db.groundWars)) db.groundWars = [];
  const war: GroundWarRecord = {
    id: shortId('gw'),
    attackerCountryId: attacker.id,
    attackerCountryName: attacker.name,
    defenderCountryId: defender.id,
    defenderCountryName: defender.name,
    targetCityId: city.id,
    targetCityName: city.name,
    targetCityIndex,
    attackerTroopsInitial: count,
    attackerTroopsRemaining: count,
    defenderTroopsCommitted: 0,
    status: 'active',
    startedByUserId,
    startedAt: new Date().toISOString(),
    endedAt: null,
  };
  db.groundWars.unshift(war);
  return { ok: true, war };
}

export function resolveGroundWarBattleAtomic(
  db: WopDatabase,
  warId: string,
): { ok: true; war: GroundWarRecord; outcomeText: string } | { ok: false; error: string } {
  const war = (db.groundWars ?? []).find((w) => w.id === warId);
  if (!war) return { ok: false, error: '⛔ جنگ مورد نظر یافت نشد.' };
  if (war.status !== 'active') return { ok: false, error: '⚠️ این جنگ قبلاً به پایان رسیده است.' };

  const attacker = db.countries.find((c) => c.id === war.attackerCountryId);
  const defender = db.countries.find((c) => c.id === war.defenderCountryId);
  if (!attacker || !defender) return { ok: false, error: '⛔ اطلاعات کشورهای درگیر یافت نشد.' };

  const atkForce = war.attackerTroopsRemaining;
  const defFromReserve = Math.min(defender.military.infantry, Math.max(0, Math.floor(defender.military.infantry * 0.25)));
  const defForce = war.defenderTroopsCommitted + defFromReserve;

  war.endedAt = new Date().toISOString();
  if (atkForce > defForce) {
    const surviving = Math.max(0, atkForce - Math.floor(defForce * 0.65));
    attacker.military.infantry += surviving;
    defender.military.infantry = Math.max(0, defender.military.infantry - defFromReserve);
    const city = defender.cities[war.targetCityIndex];
    if (city) {
      city.population = Math.max(0, city.population - Math.min(city.population, Math.floor(atkForce * 0.05)));
      if (city.population <= 0 && city.status !== 'destroyed') {
        city.population = 0;
        city.status = 'destroyed';
        city.destroyedAt = war.endedAt;
        city.destroyedByCountryId = attacker.id;
        city.destroyedByCountryName = attacker.name;
        city.reconstructionStartedAt = null;
        city.reconstructionEndsAt = null;
        destroyInstallationsInCityAtomic(db, defender, city.id);
      }
    }
    war.status = 'attacker_won';
    return {
      ok: true,
      war,
      outcomeText: `🏴 پیروزی مهاجم (${attacker.name}) در نبرد شهر ${war.targetCityName}! (${surviving.toLocaleString('en-US')} نیرو به پادگان ${attacker.name} بازگشتند)`,
    };
  }

  const defSurviving = Math.max(0, defFromReserve - Math.floor(atkForce * 0.45));
  defender.military.infantry = Math.max(0, defender.military.infantry - defFromReserve + defSurviving);
  war.status = 'defender_won';
  return {
    ok: true,
    war,
    outcomeText: `🛡 پیروزی مدافع (${defender.name}) و دفع لشکرکشی از شهر ${war.targetCityName}!`,
  };
}

export function deployTroopsThroughForeignBaseAtomic(
  db: WopDatabase,
  params: {
    baseId: string;
    warId: string;
    sendingCountry: Country;
    troopCount: number;
    deployedByUserId: number;
    deploymentType?: 'reinforcement' | 'assistance';
    assistanceRequestId?: string | null;
    deploymentSource?: 'base' | 'country';
    idempotencyKey?: string;
  },
):
  | {
      ok: true;
      deployment: BaseTroopDeployment;
      base: ForeignMilitaryBase;
      war: GroundWarRecord;
      hostCountry: Country;
    }
  | { ok: false; error: string } {
  const {
    baseId,
    warId,
    sendingCountry,
    troopCount,
    deployedByUserId,
    deploymentType = 'reinforcement',
    assistanceRequestId = null,
    deploymentSource = 'country',
    idempotencyKey,
  } = params;

  if (idempotencyKey && db.processedBaseDeployments?.[idempotencyKey]) {
    return {
      ok: false,
      error: '⚠️ این عملیات اعزام قبلاً پردازش شده و امکان اعزام تکراری وجود ندارد.',
    };
  }

  const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === baseId);
  if (!base) {
    return { ok: false, error: '⛔ پایگاه نظامی خارجی یافت نشد.' };
  }
  if (base.ownerCountryId !== sendingCountry.id) {
    return { ok: false, error: '⛔ این پایگاه متعلق به کشور شما نیست!' };
  }
  if (base.status !== 'active') {
    return { ok: false, error: '⛔ این پایگاه در حال حاضر فعال نیست و امکان اعزام نیرو ندارد.' };
  }
  if (areCountriesInActiveConflict(db, sendingCountry.id, base.hostCountryId)) {
    return {
      ok: false,
      error: `⛔ به دلیل درگیری نظامی فعال بین ${sendingCountry.name} و ${base.hostCountryName}، بهره‌برداری از این پایگاه برای اعزام نیرو فعلاً مسدود است.`,
    };
  }

  const hostCountry = db.countries.find((c) => c.id === base.hostCountryId);
  if (!hostCountry) {
    return { ok: false, error: '⛔ کشور میزبان یافت نشد.' };
  }
  const hostCity = hostCountry.cities.find((c) => c.id === base.hostCityId) ?? hostCountry.cities[base.hostCityIndex];
  if (!hostCity || isCityDeactivated(hostCity)) {
    return { ok: false, error: `⛔ شهر میزبان (${base.hostCityName}) نابود شده است و پایگاه قابل استفاده نیست!` };
  }

  const war = (db.groundWars ?? []).find((w) => w.id === warId);
  if (!war || war.status !== 'active') {
    return { ok: false, error: '⛔ جنگ زمینی فعال مورد نظر یافت نشد یا به پایان رسیده است.' };
  }
  const hostInWar = war.attackerCountryId === hostCountry.id || war.defenderCountryId === hostCountry.id;
  if (!hostInWar) {
    return {
      ok: false,
      error: `⛔ امکان اعزام نیرو از این پایگاه به جنگ‌های غیرمرتبط با کشور میزبان (${hostCountry.name}) وجود ندارد!`,
    };
  }

  const count = Math.floor(troopCount);
  if (!Number.isFinite(count) || count <= 0 || !Number.isInteger(troopCount)) {
    return { ok: false, error: '⚠️ تعداد نیروهای اعزامی باید عددی صحیح و بزرگتر از صفر باشد.' };
  }

  const classification = getCountryPowerClassification(sendingCountry);
  if (count > classification.maxBaseDeployTroops) {
    return {
      ok: false,
      error: `⛔ تعداد درخواستی (${count.toLocaleString('en-US')}) از سقف مجاز ${classification.label} (${classification.maxBaseDeployTroops.toLocaleString('en-US')} نیرو) بیشتر است!`,
    };
  }
  if (deploymentSource === 'base') {
    if (!base.inventory) base.inventory = {};
    const stationedInfantry = Math.max(0, Math.floor(base.inventory.infantry ?? 0));
    if (stationedInfantry < count) {
      return {
        ok: false,
        error: `⛔ موجودی پیاده‌نظام مستقر در پایگاه «${base.baseName}» کافی نیست! موجودی پایگاه: ${stationedInfantry.toLocaleString('en-US')} | مورد نیاز: ${count.toLocaleString('en-US')}`,
      };
    }
    base.inventory.infantry = stationedInfantry - count;
    base.updatedAt = new Date().toISOString();
  } else {
    if (sendingCountry.military.infantry < count) {
      return {
        ok: false,
        error: `⛔ موجودی پیاده‌نظام کشور ${sendingCountry.name} کافی نیست! موجودی فعلی: ${sendingCountry.military.infantry.toLocaleString('en-US')} | مورد نیاز: ${count.toLocaleString('en-US')}`,
      };
    }
    // Atomic deduction from sending country reserve
    sendingCountry.military.infantry -= count;
  }

  if (war.defenderCountryId === hostCountry.id) {
    war.defenderTroopsCommitted += count;
  } else {
    war.attackerTroopsRemaining += count;
  }

  if (!Array.isArray(db.baseTroopDeployments)) db.baseTroopDeployments = [];
  const deployment: BaseTroopDeployment = {
    id: shortId('bdep'),
    baseId: base.id,
    baseName: base.baseName,
    warId: war.id,
    sendingCountryId: sendingCountry.id,
    sendingCountryName: sendingCountry.name,
    hostCountryId: hostCountry.id,
    hostCountryName: hostCountry.name,
    troopCount: count,
    deploymentType,
    assistanceRequestId,
    deployedByUserId,
    deployedAt: new Date().toISOString(),
  };
  db.baseTroopDeployments.unshift(deployment);
  if (idempotencyKey) {
    if (!db.processedBaseDeployments) db.processedBaseDeployments = {};
    db.processedBaseDeployments[idempotencyKey] = deployment.id;
  }
  return { ok: true, deployment, base, war, hostCountry };
}

// ============================================================================
// Foreign Base Inventory Transfers, Capacity Rules, & Prohibited Weapons Guard
// ============================================================================

export const PROHIBITED_BASE_TRANSFER_KEYS = new Set<string>([
  'nuclearMissiles',
  'chemicalMissiles',
  'empMissiles',
]);

export type ForeignBaseTransferGroup = 'infantry' | 'missiles' | 'armor' | 'air';

export const PERMITTED_BASE_TRANSFER_META: Record<
  ForeignBaseTransferKey,
  { label: string; group: ForeignBaseTransferGroup }
> = {
  infantry: { label: '🪖 پیاده نظام', group: 'infantry' },
  rockets: { label: '🧨 راکت (کروک)', group: 'missiles' },
  cruiseMissiles: { label: '🚀 موشک کروز', group: 'missiles' },
  clusterMissiles: { label: '💣 موشک خوشه‌ای', group: 'missiles' },
  ballisticMissiles: { label: '🚀 موشک بالستیک', group: 'missiles' },
  icbmMissiles: { label: '🛰 موشک قاره‌پیما', group: 'missiles' },
  hypersonicMissiles: { label: '🔥 موشک هایپرسونیک', group: 'missiles' },
  tanks: { label: '🚜 تانک', group: 'armor' },
  artillery: { label: '💥 توپخانه', group: 'armor' },
  antiAir: { label: '🎯 ضدهوایی', group: 'armor' },
  toyotaTrucks: { label: '🛻 خودروی نظامی (تویوتا)', group: 'armor' },
  fighters: { label: '✈️ جنگنده', group: 'air' },
  bombers: { label: '💣 بمب‌افکن', group: 'air' },
  b2Bombers: { label: '🛸 بمب‌افکن B-2', group: 'air' },
  attackHelis: { label: '🚁 بالگرد تهاجمی', group: 'air' },
  suicideDrones: { label: '🐝 پهپاد انتحاری', group: 'air' },
};

export const ALL_PERMITTED_BASE_TRANSFER_KEYS = Object.keys(
  PERMITTED_BASE_TRANSFER_META,
) as ForeignBaseTransferKey[];

export function isPermittedBaseTransferKey(key: string): key is ForeignBaseTransferKey {
  if (PROHIBITED_BASE_TRANSFER_KEYS.has(key)) return false;
  return Object.prototype.hasOwnProperty.call(PERMITTED_BASE_TRANSFER_META, key);
}

export function getBaseInventoryGroupUsage(
  base: ForeignMilitaryBase,
  group: ForeignBaseTransferGroup,
): number {
  const inv = base.inventory ?? {};
  let total = 0;
  for (const key of ALL_PERMITTED_BASE_TRANSFER_KEYS) {
    if (PERMITTED_BASE_TRANSFER_META[key].group === group) {
      total += Math.max(0, Math.floor(inv[key] ?? 0));
    }
  }
  return total;
}

export function getForeignBaseLimits(db: WopDatabase): ForeignBaseCapacityConfig {
  return normalizeForeignBaseLimits(db.settings.foreignBaseLimits);
}

export function getBaseTransferRemainingCapacity(
  db: WopDatabase,
  base: ForeignMilitaryBase,
  itemKey: ForeignBaseTransferKey,
): { groupLimit: number; groupUsed: number; itemCap: number | null; itemUsed: number; remaining: number } {
  const limits = getForeignBaseLimits(db);
  const meta = PERMITTED_BASE_TRANSFER_META[itemKey];
  const groupLimit =
    meta.group === 'infantry'
      ? limits.maxInfantry
      : meta.group === 'missiles'
        ? limits.maxMissiles
        : meta.group === 'armor'
          ? limits.maxArmorAndVehicles
          : limits.maxAirUnits;
  const groupUsed = getBaseInventoryGroupUsage(base, meta.group);
  const groupRemaining = Math.max(0, groupLimit - groupUsed);

  const customCap = limits.categoryCaps?.[itemKey];
  const itemUsed = Math.max(0, Math.floor(base.inventory?.[itemKey] ?? 0));
  if (typeof customCap === 'number' && Number.isFinite(customCap) && customCap >= 0) {
    const itemRemaining = Math.max(0, customCap - itemUsed);
    return {
      groupLimit,
      groupUsed,
      itemCap: customCap,
      itemUsed,
      remaining: Math.min(groupRemaining, itemRemaining),
    };
  }
  return {
    groupLimit,
    groupUsed,
    itemCap: null,
    itemUsed,
    remaining: groupRemaining,
  };
}

export function transferToForeignBaseAtomic(
  db: WopDatabase,
  params: {
    baseId: string;
    sendingCountry: Country;
    itemKey: string;
    quantity: number;
    actorUserId: number;
    idempotencyKey?: string;
  },
):
  | {
      ok: true;
      base: ForeignMilitaryBase;
      itemKey: ForeignBaseTransferKey;
      transferred: number;
      baseStockAfter: number;
      countryStockAfter: number;
    }
  | { ok: false; error: string } {
  const { baseId, sendingCountry, itemKey, quantity, actorUserId, idempotencyKey } = params;

  if (idempotencyKey && db.processedBaseTransfers?.[idempotencyKey]) {
    return {
      ok: false,
      error: '⚠️ این انتقال قبلاً ثبت و اجرا شده است و امکان اجرای تکراری وجود ندارد.',
    };
  }

  // Strictly block prohibited strategic weapons on backend regardless of UI
  if (PROHIBITED_BASE_TRANSFER_KEYS.has(itemKey)) {
    return {
      ok: false,
      error: '☢️⛔ انتقال سلاح‌های هسته‌ای، شیمیایی و الکترومغناطیسی (مغناطیسی) به پایگاه‌های نظامی خارجی مطلقاً ممنوع است!',
    };
  }

  if (!isPermittedBaseTransferKey(itemKey)) {
    return { ok: false, error: '⛔ نوع نیرو یا تجهیزات انتخاب‌شده برای انتقال به پایگاه مجاز نیست.' };
  }

  const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === baseId);
  if (!base) {
    return { ok: false, error: '⛔ پایگاه نظامی خارجی یافت نشد.' };
  }
  if (base.ownerCountryId !== sendingCountry.id) {
    return {
      ok: false,
      error: '⛔ فقط کشور مالک این پایگاه مجاز به انتقال نیرو یا مدیریت موجودی آن است!',
    };
  }
  if (base.status !== 'active') {
    return { ok: false, error: '⛔ این پایگاه فعال نیست و امکان انتقال نیرو به آن وجود ندارد.' };
  }
  const hostCountryObj = db.countries.find((c) => c.id === base.hostCountryId);
  const hostCityObj = hostCountryObj?.cities.find((c) => c.id === base.hostCityId) ?? hostCountryObj?.cities[base.hostCityIndex];
  if (hostCityObj?.status === 'destroyed') {
    return { ok: false, error: `⛔ شهر میزبان (${base.hostCityName}) نابود شده است و انتقال نیرو به این پایگاه غیرممکن است.` };
  }
  if (sendingCountry.leaderId === null || sendingCountry.leaderId !== actorUserId) {
    return { ok: false, error: '⛔ فقط رهبر رسمی کشور مالک مجاز به انتقال نیرو است.' };
  }

  const qty = Math.floor(quantity);
  if (!Number.isFinite(quantity) || !Number.isInteger(quantity) || qty <= 0) {
    return { ok: false, error: '⚠️ مقدار انتقال باید یک عدد صحیح و بزرگتر از صفر باشد.' };
  }

  const countryStock = Math.max(0, Math.floor(sendingCountry.military[itemKey] ?? 0));
  if (countryStock < qty) {
    return {
      ok: false,
      error: `⛔ موجودی ${PERMITTED_BASE_TRANSFER_META[itemKey].label} در ذخیره کشور کافی نیست! موجودی فعلی: ${countryStock.toLocaleString('en-US')}`,
    };
  }

  const capInfo = getBaseTransferRemainingCapacity(db, base, itemKey);
  if (qty > capInfo.remaining) {
    return {
      ok: false,
      error: `⛔ ظرفیت باقی‌مانده پایگاه برای ${PERMITTED_BASE_TRANSFER_META[itemKey].label} کافی نیست! ظرفیت باقی‌مانده: ${capInfo.remaining.toLocaleString('en-US')} | درخواستی: ${qty.toLocaleString('en-US')}`,
    };
  }

  // Atomic deduction from country inventory & addition to base inventory
  sendingCountry.military[itemKey] = countryStock - qty;
  if (!base.inventory) base.inventory = {};
  const prevBaseStock = Math.max(0, Math.floor(base.inventory[itemKey] ?? 0));
  base.inventory[itemKey] = prevBaseStock + qty;
  base.updatedAt = new Date().toISOString();

  if (idempotencyKey) {
    if (!db.processedBaseTransfers) db.processedBaseTransfers = {};
    db.processedBaseTransfers[idempotencyKey] = `${base.id}:${itemKey}:${qty}`;
    const keys = Object.keys(db.processedBaseTransfers);
    if (keys.length > 500) {
      for (const oldKey of keys.slice(0, keys.length - 500)) {
        delete db.processedBaseTransfers[oldKey];
      }
    }
  }

  return {
    ok: true,
    base,
    itemKey,
    transferred: qty,
    baseStockAfter: base.inventory[itemKey] ?? qty,
    countryStockAfter: sendingCountry.military[itemKey],
  };
}

export function createBaseAssistanceRequestAtomic(
  db: WopDatabase,
  params: {
    baseId: string;
    warId: string;
    hostCountry: Country;
    requestedTroops: number;
    requestedByUserId: number;
  },
):
  | { ok: true; request: BaseAssistanceRequest; base: ForeignMilitaryBase; ownerCountry: Country; war: GroundWarRecord }
  | { ok: false; error: string } {
  const { baseId, warId, hostCountry, requestedTroops, requestedByUserId } = params;
  const base = (db.foreignMilitaryBases ?? []).find((b) => b.id === baseId);
  if (!base || base.status !== 'active') {
    return { ok: false, error: '⛔ پایگاه نظامی خارجی فعال یافت نشد.' };
  }
  if (base.hostCountryId !== hostCountry.id) {
    return { ok: false, error: '⛔ این پایگاه در خاک کشور شما قرار ندارد!' };
  }
  const ownerCountry = db.countries.find((c) => c.id === base.ownerCountryId);
  if (!ownerCountry) {
    return { ok: false, error: '⛔ کشور مالک پایگاه یافت نشد.' };
  }
  const hostCityObj = hostCountry.cities.find((c) => c.id === base.hostCityId) ?? hostCountry.cities[base.hostCityIndex];
  if (!hostCityObj || isCityDeactivated(hostCityObj)) {
    return { ok: false, error: `⛔ شهر ${base.hostCityName} نابود شده است و این پایگاه دیگر عملیاتی نیست!` };
  }
  if (ownerCountry.groupId === null) {
    return { ok: false, error: `⛔ گروه کشور ${ownerCountry.name} به ربات متصل نیست.` };
  }
  if (areCountriesInActiveConflict(db, hostCountry.id, ownerCountry.id)) {
    return {
      ok: false,
      error: `⛔ به دلیل درگیری نظامی فعال با ${ownerCountry.name}، امکان درخواست کمک از این پایگاه وجود ندارد.`,
    };
  }
  const war = (db.groundWars ?? []).find((w) => w.id === warId && w.status === 'active');
  if (!war || (war.attackerCountryId !== hostCountry.id && war.defenderCountryId !== hostCountry.id)) {
    return { ok: false, error: '⛔ جنگ زمینی فعال مرتبط با کشور شما یافت نشد.' };
  }
  if (war.attackerCountryId === ownerCountry.id || war.defenderCountryId === ownerCountry.id) {
    return { ok: false, error: '⚠️ کشور مالک پایگاه مستقیماً در این جنگ حضور دارد.' };
  }

  const count = Math.floor(requestedTroops);
  if (!Number.isFinite(count) || count <= 0 || !Number.isInteger(requestedTroops)) {
    return { ok: false, error: '⚠️ تعداد نیروی درخواستی باید عدد صحیح و بزرگتر از صفر باشد.' };
  }
  const ownerCap = getCountryPowerClassification(ownerCountry);
  if (count > ownerCap.maxBaseDeployTroops) {
    return {
      ok: false,
      error: `⛔ حداکثر سقف اعزام نیرو از سوی ${ownerCountry.name} (${ownerCap.label}) برابر ${ownerCap.maxBaseDeployTroops.toLocaleString('en-US')} نیرو است!`,
    };
  }

  const dup = (db.baseAssistanceRequests ?? []).some(
    (r) => r.status === 'pending' && r.baseId === base.id && r.warId === war.id,
  );
  if (dup) {
    return {
      ok: false,
      error: `⚠️ هم‌اکنون یک درخواست کمک نظامی در انتظار پاسخ برای پایگاه «${base.baseName}» در این جنگ ثبت شده است.`,
    };
  }

  if (!Array.isArray(db.baseAssistanceRequests)) db.baseAssistanceRequests = [];
  const req: BaseAssistanceRequest = {
    id: shortId('fba'),
    baseId: base.id,
    baseName: base.baseName,
    requestingHostCountryId: hostCountry.id,
    requestingHostCountryName: hostCountry.name,
    ownerCountryId: ownerCountry.id,
    ownerCountryName: ownerCountry.name,
    hostCityId: base.hostCityId,
    hostCityName: base.hostCityName,
    warId: war.id,
    requestedTroops: count,
    status: 'pending',
    requestedByUserId,
    respondedByUserId: null,
    createdAt: new Date().toISOString(),
    respondedAt: null,
  };
  db.baseAssistanceRequests.unshift(req);
  return { ok: true, request: req, base, ownerCountry, war };
}

export function destroyInstallationsInCityAtomic(
  db: WopDatabase,
  hostCountry: Country,
  cityId: string,
): {
  destroyedForeignBases: ForeignMilitaryBase[];
  cancelledBaseRequestsCount: number;
  closedWarsCount: number;
} {
  const nowIso = new Date().toISOString();
  const destroyedForeignBases: ForeignMilitaryBase[] = [];
  const affectedOwners = new Set<string>();

  for (const base of db.foreignMilitaryBases ?? []) {
    if (base.hostCountryId === hostCountry.id && base.hostCityId === cityId && base.status !== 'destroyed') {
      base.status = 'destroyed';
      base.inventory = {};
      base.updatedAt = nowIso;
      destroyedForeignBases.push(base);
      affectedOwners.add(base.ownerCountryId);
    }
  }
  for (const ownerId of affectedOwners) {
    void ownerId;
  }
  syncCountryBaseSummaries(db);

  let cancelledBaseRequestsCount = 0;
  for (const req of db.foreignBaseRequests ?? []) {
    if (req.hostCityId === cityId && req.status === 'pending') {
      req.status = 'rejected';
      req.respondedAt = nowIso;
      cancelledBaseRequestsCount += 1;
    }
  }
  for (const aReq of db.baseAssistanceRequests ?? []) {
    if (aReq.hostCityId === cityId && aReq.status === 'pending') {
      aReq.status = 'rejected';
      aReq.respondedAt = nowIso;
    }
  }

  let closedWarsCount = 0;
  for (const war of db.groundWars ?? []) {
    if (war.targetCityId === cityId && war.status === 'active') {
      war.status = 'defender_won';
      war.endedAt = nowIso;
      closedWarsCount += 1;
    }
  }

  return { destroyedForeignBases, cancelledBaseRequestsCount, closedWarsCount };
}
