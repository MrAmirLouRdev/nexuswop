import fs from 'node:fs';
import path from 'node:path';
import type {
  BotAction,
  Country,
  TradeAttackMissileKey,
  TradeItemCategory,
  TradeLimitsConfig,
  TradeOfferRecord,
  TradeRouteLimitConfig,
  TradeRouteType,
  TradeableItemKey,
  WopDatabase,
} from './types.ts';
import { normalizeTradeLimitsConfig } from './store.ts';

export function resolveSeaTradePhotoAssetPath(): string {
  const photosDir = path.resolve(process.cwd(), 'photos');
  try {
    if (fs.existsSync(photosDir)) {
      const files = fs.readdirSync(photosDir);
      const match = files.find((f) => /^seatrade\.(jpg|jpeg|png|webp)$/i.test(f));
      if (match) {
        return `/photos/${match}`;
      }
    }
  } catch {
    // fallback below
  }
  return '/photos/seatrade.jpg';
}

export const TRADE_SEA_PHOTO_PATH = '/photos/seatrade.jpg';
export const TRADE_AIR_PHOTO_PATH = '/trade-media/trade_air_convoy_1796593053511.jpg';

export const SEA_RADIOACTIVE_DURATION_MS = 20 * 60 * 1000;

export const PROHIBITED_NUCLEAR_TRADE_ITEMS = new Set<string>([
  'nuclearMissiles',
  'nuclearWeapons',
  'nuclear',
]);

export const TRADEABLE_ITEMS: Array<{
  key: TradeableItemKey;
  label: string;
  shortLabel: string;
  group: 'resource' | 'military' | 'missile';
  category: TradeItemCategory;
}> = [
  // Resources & Economy
  { key: 'workforce', label: '👷 نیروی کار', shortLabel: 'نیروی کار', group: 'resource', category: 'resources' },
  { key: 'treasury', label: '💰 پول (خزانه)', shortLabel: 'پول', group: 'resource', category: 'resources' },
  { key: 'gasoline', label: '⛽️ بنزین', shortLabel: 'بنزین', group: 'resource', category: 'resources' },
  { key: 'diesel', label: '🛢 گازوئیل', shortLabel: 'گازوئیل', group: 'resource', category: 'resources' },
  { key: 'steel', label: '⚙️ فولاد', shortLabel: 'فولاد', group: 'resource', category: 'resources' },
  { key: 'iron', label: '⛓ آهن', shortLabel: 'آهن', group: 'resource', category: 'resources' },
  { key: 'uranium', label: '☢️ اورانیوم', shortLabel: 'اورانیوم', group: 'resource', category: 'resources' },
  { key: 'food', label: '🌾 مواد غذایی', shortLabel: 'مواد غذایی', group: 'resource', category: 'resources' },
  // Non-nuclear Military Units & Equipment
  { key: 'infantry', label: '🪖 پیاده نظام', shortLabel: 'پیاده نظام', group: 'military', category: 'military' },
  { key: 'fighters', label: '✈️ جنگنده', shortLabel: 'جنگنده', group: 'military', category: 'military' },
  { key: 'bombers', label: '💣 بمب‌افکن', shortLabel: 'بمب‌افکن', group: 'military', category: 'military' },
  { key: 'attackHelis', label: '🚁 بالگرد تهاجمی', shortLabel: 'بالگرد تهاجمی', group: 'military', category: 'military' },
  { key: 'suicideDrones', label: '🐝 پهپاد انتحاری', shortLabel: 'پهپاد انتحاری', group: 'military', category: 'military' },
  { key: 'b2Bombers', label: '🛸 بمب‌افکن B-2', shortLabel: 'بمب‌افکن B-2', group: 'military', category: 'military' },
  { key: 'tanks', label: '🛡 تانک', shortLabel: 'تانک', group: 'military', category: 'military' },
  { key: 'artillery', label: '💥 توپخانه', shortLabel: 'توپخانه', group: 'military', category: 'military' },
  { key: 'antiAir', label: '🛰 پدافند هوایی', shortLabel: 'پدافند هوایی', group: 'military', category: 'military' },
  { key: 'toyotaTrucks', label: '🚙 خودرو رزمی (تویوتا)', shortLabel: 'تویوتا', group: 'military', category: 'military' },
  { key: 'warships', label: '🚢 ناو جنگی', shortLabel: 'ناو جنگی', group: 'military', category: 'military' },
  { key: 'aircraftCarriers', label: '🛳 ناو هواپیمابر', shortLabel: 'ناو هواپیمابر', group: 'military', category: 'military' },
  { key: 'patrolBoats', label: '🚤 قایق گشتی', shortLabel: 'قایق گشتی', group: 'military', category: 'military' },
  { key: 'cargoShips', label: '⛴ کشتی باری', shortLabel: 'کشتی باری', group: 'military', category: 'military' },
  // Conventional Missiles (Nuclear missiles STRICTLY excluded)
  { key: 'rockets', label: '🧨 راکت', shortLabel: 'راکت', group: 'missile', category: 'missiles' },
  { key: 'cruiseMissiles', label: '🚀 موشک کروز', shortLabel: 'کروز', group: 'missile', category: 'missiles' },
  { key: 'chemicalMissiles', label: '☣️ موشک شیمیایی', shortLabel: 'شیمیایی', group: 'missile', category: 'missiles' },
  { key: 'clusterMissiles', label: '💥 موشک خوشه‌ای', shortLabel: 'خوشه‌ای', group: 'missile', category: 'missiles' },
  { key: 'ballisticMissiles', label: '🚀 موشک بالستیک', shortLabel: 'بالستیک', group: 'missile', category: 'missiles' },
  { key: 'icbmMissiles', label: '☄️ موشک قاره‌پیما (ICBM)', shortLabel: 'ICBM', group: 'missile', category: 'missiles' },
  { key: 'empMissiles', label: '⚡ موشک EMP', shortLabel: 'EMP', group: 'missile', category: 'missiles' },
  { key: 'hypersonicMissiles', label: '🛸 موشک هایپرسونیک', shortLabel: 'هایپرسونیک', group: 'missile', category: 'missiles' },
];

export function isTradeableItemKey(key: string): key is TradeableItemKey {
  if (!key || PROHIBITED_NUCLEAR_TRADE_ITEMS.has(key)) return false;
  return TRADEABLE_ITEMS.some((i) => i.key === key);
}

export const TRADE_ATTACK_MISSILES: Array<{
  key: TradeAttackMissileKey;
  label: string;
}> = [
  { key: 'rockets', label: '🧨 راکت' },
  { key: 'cruiseMissiles', label: '🚀 موشک کروز' },
  { key: 'ballisticMissiles', label: '🚀 موشک بالستیک' },
  { key: 'icbmMissiles', label: '🛰 موشک قاره‌پیما' },
  { key: 'clusterMissiles', label: '💣 موشک خوشه‌ای' },
  { key: 'chemicalMissiles', label: '☣️ موشک شیمیایی' },
];

export function isTradeAttackMissileKey(key: string): key is TradeAttackMissileKey {
  return TRADE_ATTACK_MISSILES.some((m) => m.key === key);
}

export function getTradeableItemLabel(key: TradeableItemKey): string {
  return TRADEABLE_ITEMS.find((i) => i.key === key)?.label ?? key;
}

export function getTradeAttackMissileLabel(key: TradeAttackMissileKey): string {
  return TRADE_ATTACK_MISSILES.find((m) => m.key === key)?.label ?? key;
}

export function getCountryTradeItemStock(country: Country, key: TradeableItemKey): number {
  switch (key) {
    case 'workforce':
      return country.economy.workforce;
    case 'treasury':
      return country.economy.treasury;
    case 'gasoline':
      return country.resources.gasoline;
    case 'diesel':
      return country.resources.diesel;
    case 'steel':
      return country.resources.steel;
    case 'iron':
      return country.resources.iron;
    case 'uranium':
      return country.resources.uranium;
    case 'food':
      return country.resources.food;
    case 'infantry':
      return country.military.infantry;
    case 'fighters':
      return country.military.fighters;
    case 'bombers':
      return country.military.bombers;
    case 'attackHelis':
      return country.military.attackHelis;
    case 'suicideDrones':
      return country.military.suicideDrones;
    case 'b2Bombers':
      return country.military.b2Bombers;
    case 'tanks':
      return country.military.tanks;
    case 'artillery':
      return country.military.artillery;
    case 'antiAir':
      return country.military.antiAir;
    case 'toyotaTrucks':
      return country.military.toyotaTrucks;
    case 'warships':
      return country.military.warships;
    case 'aircraftCarriers':
      return country.military.aircraftCarriers;
    case 'patrolBoats':
      return country.military.patrolBoats;
    case 'cargoShips':
      return country.military.cargoShips;
    case 'rockets':
      return country.military.rockets;
    case 'cruiseMissiles':
      return country.military.cruiseMissiles;
    case 'chemicalMissiles':
      return country.military.chemicalMissiles;
    case 'clusterMissiles':
      return country.military.clusterMissiles;
    case 'ballisticMissiles':
      return country.military.ballisticMissiles;
    case 'icbmMissiles':
      return country.military.icbmMissiles;
    case 'empMissiles':
      return country.military.empMissiles;
    case 'hypersonicMissiles':
      return country.military.hypersonicMissiles;
  }
}

export function addCountryTradeItemStock(country: Country, key: TradeableItemKey, delta: number): void {
  const apply = (cur: number) => Math.max(0, Math.round(cur + delta));
  switch (key) {
    case 'workforce':
      country.economy.workforce = apply(country.economy.workforce);
      break;
    case 'treasury':
      country.economy.treasury = apply(country.economy.treasury);
      break;
    case 'gasoline':
      country.resources.gasoline = apply(country.resources.gasoline);
      break;
    case 'diesel':
      country.resources.diesel = apply(country.resources.diesel);
      break;
    case 'steel':
      country.resources.steel = apply(country.resources.steel);
      break;
    case 'iron':
      country.resources.iron = apply(country.resources.iron);
      break;
    case 'uranium':
      country.resources.uranium = apply(country.resources.uranium);
      break;
    case 'food':
      country.resources.food = apply(country.resources.food);
      break;
    case 'infantry':
      country.military.infantry = apply(country.military.infantry);
      break;
    case 'fighters':
      country.military.fighters = apply(country.military.fighters);
      break;
    case 'bombers':
      country.military.bombers = apply(country.military.bombers);
      break;
    case 'attackHelis':
      country.military.attackHelis = apply(country.military.attackHelis);
      break;
    case 'suicideDrones':
      country.military.suicideDrones = apply(country.military.suicideDrones);
      break;
    case 'b2Bombers':
      country.military.b2Bombers = apply(country.military.b2Bombers);
      break;
    case 'tanks':
      country.military.tanks = apply(country.military.tanks);
      break;
    case 'artillery':
      country.military.artillery = apply(country.military.artillery);
      break;
    case 'antiAir':
      country.military.antiAir = apply(country.military.antiAir);
      break;
    case 'toyotaTrucks':
      country.military.toyotaTrucks = apply(country.military.toyotaTrucks);
      break;
    case 'warships':
      country.military.warships = apply(country.military.warships);
      break;
    case 'aircraftCarriers':
      country.military.aircraftCarriers = apply(country.military.aircraftCarriers);
      break;
    case 'patrolBoats':
      country.military.patrolBoats = apply(country.military.patrolBoats);
      break;
    case 'cargoShips':
      country.military.cargoShips = apply(country.military.cargoShips);
      break;
    case 'rockets':
      country.military.rockets = apply(country.military.rockets);
      break;
    case 'cruiseMissiles':
      country.military.cruiseMissiles = apply(country.military.cruiseMissiles);
      break;
    case 'chemicalMissiles':
      country.military.chemicalMissiles = apply(country.military.chemicalMissiles);
      break;
    case 'clusterMissiles':
      country.military.clusterMissiles = apply(country.military.clusterMissiles);
      break;
    case 'ballisticMissiles':
      country.military.ballisticMissiles = apply(country.military.ballisticMissiles);
      break;
    case 'icbmMissiles':
      country.military.icbmMissiles = apply(country.military.icbmMissiles);
      break;
    case 'empMissiles':
      country.military.empMissiles = apply(country.military.empMissiles);
      break;
    case 'hypersonicMissiles':
      country.military.hypersonicMissiles = apply(country.military.hypersonicMissiles);
      break;
  }
}

export function getTradeLimitsConfig(db: WopDatabase): TradeLimitsConfig {
  return normalizeTradeLimitsConfig(db.settings.tradeLimitsConfig);
}

export function getTradeRouteLimitConfig(db: WopDatabase, route: TradeRouteType): TradeRouteLimitConfig {
  const cfg = getTradeLimitsConfig(db);
  return route === 'sea' ? cfg.sea : cfg.air;
}

export function getEffectiveTradeMaxPerShipment(
  db: WopDatabase,
  route: TradeRouteType,
  itemKey: TradeableItemKey,
): number {
  const routeCfg = getTradeRouteLimitConfig(db, route);
  const perItem = routeCfg.perItemMaxShipment?.[itemKey];
  if (typeof perItem === 'number' && Number.isFinite(perItem) && perItem > 0) {
    return routeCfg.maxPerShipment > 0 ? Math.min(routeCfg.maxPerShipment, perItem) : perItem;
  }
  return routeCfg.maxPerShipment;
}

export function getTradeCycleUsage(
  db: WopDatabase,
  countryId: string,
  route: TradeRouteType,
  nowMs = Date.now(),
  excludeTradeId?: string,
): { usedAmount: number; maxPerCycle: number; remaining: number; cycleWindowSeconds: number } {
  const routeCfg = getTradeRouteLimitConfig(db, route);
  const cutoffMs = nowMs - Math.max(60, routeCfg.cycleWindowSeconds) * 1000;
  let usedAmount = 0;

  for (const t of db.trades) {
    if (excludeTradeId && t.id === excludeTradeId) continue;
    if (t.route !== route) continue;
    if (t.status === 'rejected') continue;
    const refIso = t.startedAt ?? t.createdAt;
    const refMs = Date.parse(refIso);
    if (!Number.isFinite(refMs) || refMs < cutoffMs) continue;

    if (t.fromCountryId === countryId) {
      usedAmount += Math.max(0, Math.round(t.offerAmount));
    }
    if (t.toCountryId === countryId && (t.status === 'in_transit' || t.status === 'completed')) {
      usedAmount += Math.max(0, Math.round(t.wantAmount));
    }
  }

  const maxPerCycle = Math.max(0, Math.round(routeCfg.maxPerCycle));
  const remaining = maxPerCycle > 0 ? Math.max(0, maxPerCycle - usedAmount) : Number.MAX_SAFE_INTEGER;
  return {
    usedAmount,
    maxPerCycle,
    remaining,
    cycleWindowSeconds: routeCfg.cycleWindowSeconds,
  };
}

export function validateTradeItemAgainstLimits(
  db: WopDatabase,
  params: {
    countryId: string;
    route: TradeRouteType;
    itemKey: string;
    amount: number;
    nowMs?: number;
    excludeTradeId?: string;
  },
): { ok: true } | { ok: false; reason: string; maxAllowed?: number } {
  const routeLabel = params.route === 'sea' ? 'تجارت دریایی' : 'تجارت هوایی';
  if (!params.itemKey || PROHIBITED_NUCLEAR_TRADE_ITEMS.has(params.itemKey) || !isTradeableItemKey(params.itemKey)) {
    return {
      ok: false,
      reason: '☢️ سلاح‌های هسته‌ای و موشک‌های اتمی مطلقاً قابل معامله در تجارت نیستند.',
    };
  }

  const itemMeta = TRADEABLE_ITEMS.find((i) => i.key === params.itemKey);
  if (!itemMeta) {
    return {
      ok: false,
      reason: '⚠️ کالای انتخاب‌شده برای تجارت مجاز نیست.',
    };
  }

  const routeCfg = getTradeRouteLimitConfig(db, params.route);
  const catEnabled = routeCfg.enabledCategories[itemMeta.category];
  if (!catEnabled) {
    const catTitle =
      itemMeta.category === 'resources'
        ? 'منابع'
        : itemMeta.category === 'missiles'
          ? 'موشک‌های متعارف'
          : 'تجهیزات نظامی غیرهسته‌ای';
    return {
      ok: false,
      reason: `🚫 دسته «${catTitle}» در تنظیمات ${routeLabel} غیرفعال شده است.`,
    };
  }

  const amount = Math.round(Number(params.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      ok: false,
      reason: '⚠️ مقدار معامله باید یک عدد صحیح مثبت باشد.',
    };
  }

  const maxShipment = getEffectiveTradeMaxPerShipment(db, params.route, itemMeta.key);
  if (maxShipment > 0 && amount > maxShipment) {
    return {
      ok: false,
      maxAllowed: maxShipment,
      reason: `⚠️ سقف مجاز ارسال در هر محموله برای ${itemMeta.shortLabel} در ${routeLabel} حداکثر <b>${fmtNum(maxShipment)}</b> است.`,
    };
  }

  const cycle = getTradeCycleUsage(db, params.countryId, params.route, params.nowMs ?? Date.now(), params.excludeTradeId);
  if (cycle.maxPerCycle > 0 && amount > cycle.remaining) {
    return {
      ok: false,
      maxAllowed: cycle.remaining,
      reason:
        `⚠️ سقف حجم مجاز ${routeLabel} در چرخه فعلی (<b>${fmtNum(cycle.maxPerCycle)}</b>) پر شده یا کافی نیست.\n` +
        `📦 سهمیه باقی‌مانده کشور شما: <b>${fmtNum(cycle.remaining)}</b>`,
    };
  }

  return { ok: true };
}

export function getSeaRadioactiveRemainingMs(country: Country, nowMs = Date.now()): number {
  if (!country.seaRadioactiveUntil) return 0;
  const untilMs = Date.parse(country.seaRadioactiveUntil);
  if (!Number.isFinite(untilMs) || untilMs <= nowMs) return 0;
  return untilMs - nowMs;
}

export function formatRemainingDuration(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0 && secs > 0) return `${mins} دقیقه و ${secs} ثانیه`;
  if (mins > 0) return `${mins} دقیقه`;
  return `${secs} ثانیه`;
}

export function resolveTradeChannelTarget(db: WopDatabase): string | number | null {
  return (
    db.settings.tradeChannelId?.trim() ||
    db.settings.statementChannelId?.trim() ||
    db.settings.mainChannelId?.trim() ||
    null
  );
}

function localAssetExists(assetPath: string): boolean {
  const filename = path.basename(assetPath.trim());
  if (!filename) return false;
  const photosPath = path.resolve(process.cwd(), 'photos', filename);
  const dataTradePath = path.resolve(process.cwd(), 'data', 'trade-media', filename);
  const assetsPath = path.resolve(process.cwd(), 'src', 'assets', 'images', filename);
  return fs.existsSync(photosPath) || fs.existsSync(dataTradePath) || fs.existsSync(assetsPath);
}

export function resolveTradeMedia(
  db: WopDatabase,
  route: 'sea' | 'air',
): { photoFileId?: string; photoAssetPath?: string } {
  const custom = (route === 'sea' ? db.settings.tradeSeaPhoto : db.settings.tradeAirPhoto)?.trim();
  if (custom) {
    if (custom.startsWith('/trade-media/') || custom.startsWith('/photos/')) {
      if (localAssetExists(custom)) {
        return { photoAssetPath: custom };
      }
    } else {
      return { photoFileId: custom };
    }
  }
  return {
    photoAssetPath: route === 'sea' ? resolveSeaTradePhotoAssetPath() : TRADE_AIR_PHOTO_PATH,
  };
}

export function formatTradeDurationLabel(transitSeconds: number): string {
  const sec = Math.max(15, Math.round(transitSeconds));
  if (sec % 60 === 0) {
    return `${fmtNum(sec / 60)} دقیقه`;
  }
  if (sec > 60) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${fmtNum(mins)} دقیقه و ${fmtNum(rem)} ثانیه`;
  }
  return `${fmtNum(sec)} ثانیه`;
}

export function formatTradeLaunchCaption(
  db: WopDatabase,
  trade: TradeOfferRecord,
  transitSeconds: number,
): string {
  const defaultTemplate =
    trade.route === 'sea'
      ? '🚢 یک محموله دریایی از کشور {fromCountry} به سمت کشور {toCountry} ارسال شد!'
      : '✈️ یک محموله هوایی از کشور {fromCountry} به سمت کشور {toCountry} ارسال شد!';
  const template =
    (trade.route === 'sea' ? db.settings.tradeSeaLaunchText : db.settings.tradeAirLaunchText)?.trim() ||
    defaultTemplate;
  const offerStr = `${getTradeableItemLabel(trade.offerItem)} (${fmtNum(trade.offerAmount)})`;
  const wantStr = `${getTradeableItemLabel(trade.wantItem)} (${fmtNum(trade.wantAmount)})`;
  const durationLabel = formatTradeDurationLabel(transitSeconds);

  const rendered = template
    .replace(/\{fromCountry\}/g, `<b>${escapeHtmlTrade(trade.fromCountryName)}</b>`)
    .replace(/\{toCountry\}/g, `<b>${escapeHtmlTrade(trade.toCountryName)}</b>`)
    .replace(/\{fromCity\}/g, `<b>${escapeHtmlTrade(trade.fromCityName)}</b>`)
    .replace(/\{toCity\}/g, `<b>${escapeHtmlTrade(trade.toCityName)}</b>`)
    .replace(/\{offer\}/g, escapeHtmlTrade(offerStr))
    .replace(/\{want\}/g, escapeHtmlTrade(wantStr))
    .replace(/\{seconds\}/g, fmtNum(transitSeconds))
    .replace(/\{duration\}/g, escapeHtmlTrade(durationLabel));

  return [
    rendered,
    '━━━━━━━━━━━━━━━━━━━━',
    `⏳ <b>زمان رسیدن:</b> تا <b>${escapeHtmlTrade(durationLabel)}</b> دیگر`,
    '🎯 <i>سایر کشورها می‌توانند این محموله را هدف قرار دهند.</i>',
  ].join('\n');
}

function escapeHtmlTrade(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function completeTradeDelivery(
  db: WopDatabase,
  trade: TradeOfferRecord,
  nowMs = Date.now(),
): BotAction[] {
  if (trade.status !== 'in_transit') return [];

  const fromCountry = db.countries.find((c) => c.id === trade.fromCountryId);
  const toCountry = db.countries.find((c) => c.id === trade.toCountryId);

  if (fromCountry) {
    addCountryTradeItemStock(fromCountry, trade.wantItem, trade.wantAmount);
  }
  if (toCountry) {
    addCountryTradeItemStock(toCountry, trade.offerItem, trade.offerAmount);
  }

  trade.status = 'completed';
  trade.completedAt = new Date(nowMs).toISOString();

  const routeBadge = trade.route === 'sea' ? '🚢 دریایی' : '✈️ هوایی';
  const actions: BotAction[] = [];
  const chTarget = trade.channelChatId ?? resolveTradeChannelTarget(db);

  // Privacy-preserving arrival notice: NEVER reveal cargo contents, quantities, or images
  const publicArrivalText = [
    '✅ <b>تکمیل محموله تجاری</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🛤 <b>مسیر:</b> <b>${routeBadge}</b> — <b>${escapeHtmlTrade(trade.fromCountryName)}</b> ⬅️ <b>${escapeHtmlTrade(trade.toCountryName)}</b>`,
    '🏁 محموله تجاری با امنیت کامل به مقصد رسید.',
  ].join('\n');

  if (chTarget) {
    actions.push({
      type: 'sendMessage',
      chatId: chTarget,
      replyToMessageId: trade.channelMessageId ?? undefined,
      parseMode: 'HTML',
      text: publicArrivalText,
    });
  }

  const evCh = db.settings.eventsChannelId?.trim();
  if (evCh && evCh !== String(chTarget ?? '').trim()) {
    actions.push({
      type: 'sendMessage',
      chatId: evCh,
      parseMode: 'HTML',
      text: `📡 <b>[چنل نیوز] تکمیل تجارت</b>\n━━━━━━━━━━━━━━━━━━━━\n${publicArrivalText}`,
    });
  }

  const privateArrivalText = [
    '✅ <b>تحویل محموله تجاری</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🛤 <b>مسیر:</b> <b>${routeBadge}</b> (${escapeHtmlTrade(trade.fromCountryName)} ⬅️ ${escapeHtmlTrade(trade.toCountryName)})`,
    '🏁 محموله شما با امنیت کامل به مقصد رسید.',
  ].join('\n');

  if (fromCountry?.groupId !== null && fromCountry?.groupId !== undefined) {
    actions.push({
      type: 'sendMessage',
      chatId: fromCountry.groupId,
      parseMode: 'HTML',
      text: privateArrivalText,
    });
  }

  if (
    toCountry?.groupId !== null &&
    toCountry?.groupId !== undefined &&
    toCountry.groupId !== fromCountry?.groupId
  ) {
    actions.push({
      type: 'sendMessage',
      chatId: toCountry.groupId,
      parseMode: 'HTML',
      text: privateArrivalText,
    });
  }

  return actions;
}
