import type {
  ConventionalMilitaryUnitKey,
  CountryMilitary,
  ForeignBaseTransferKey,
  MissilePowerKey,
  TradeableItemKey,
} from './types.ts';

export const MISSILE_POWER_ORDER: readonly MissilePowerKey[] = [
  'rockets',
  'cruiseMissiles',
  'chemicalMissiles',
  'clusterMissiles',
  'ballisticMissiles',
  'icbmMissiles',
  'empMissiles',
  'hypersonicMissiles',
  'nuclearMissiles',
] as const;

export interface MilitaryFieldMeta {
  key: keyof CountryMilitary;
  label: string;
}

export const COUNTRY_MILITARY_GROUPS: ReadonlyArray<{
  id: 'missiles' | 'airAndPersonnel' | 'defenseAndGround' | 'naval';
  title: string;
  items: readonly MilitaryFieldMeta[];
}> = [
  {
    id: 'missiles',
    title: '🚀 موشک‌ها و زرادخانه موشکی (۹ نوع)',
    items: [
      { key: 'rockets', label: '🧨 راکت (کروک)' },
      { key: 'cruiseMissiles', label: '🚀 موشک کروز' },
      { key: 'chemicalMissiles', label: '☣️ موشک شیمیایی' },
      { key: 'clusterMissiles', label: '💣 موشک خوشه‌ای' },
      { key: 'ballisticMissiles', label: '🚀 موشک بالستیک' },
      { key: 'icbmMissiles', label: '🛰 موشک قاره‌پیما' },
      { key: 'nuclearMissiles', label: '☢️ موشک هسته‌ای' },
      { key: 'empMissiles', label: '⚡ موشک الکترومغناطیسی (EMP)' },
      { key: 'hypersonicMissiles', label: '🔥 موشک هایپرسونیک' },
    ],
  },
  {
    id: 'airAndPersonnel',
    title: '✈️ نیروی انسانی و هوایی',
    items: [
      { key: 'infantry', label: '🪖 پیاده نظام' },
      { key: 'cyberEngineers', label: '💻 مهندس سایبری' },
      { key: 'fighters', label: '✈️ جنگنده' },
      { key: 'bombers', label: '💣 بمب‌افکن' },
      { key: 'b2Bombers', label: '🛸 بمب‌افکن پنهان‌کار B-2' },
      { key: 'attackHelis', label: '🚁 بالگرد تهاجمی' },
      { key: 'suicideDrones', label: '🐝 پهپاد انتحاری' },
    ],
  },
  {
    id: 'defenseAndGround',
    title: '🛡 پدافند هوایی و نیروهای زرهی/زمینی',
    items: [
      { key: 'ironDome', label: '🛡 پدافند گنبد آهنین' },
      { key: 'aster', label: '🔰 پدافند آستر' },
      { key: 'empDefense', label: '⚡ پدافند الکترومغناطیسی' },
      { key: 'antiAir', label: '🎯 پدافند ضدهوایی' },
      { key: 'tanks', label: '🚜 تانک' },
      { key: 'artillery', label: '💣 توپخانه' },
      { key: 'toyotaTrucks', label: '🚙 خودروی تاکتیکی / وانت' },
    ],
  },
  {
    id: 'naval',
    title: '⚓ نیروی دریایی',
    items: [
      { key: 'warships', label: '🚢 ناو جنگی' },
      { key: 'aircraftCarriers', label: '🛳 ناو هواپیمابر' },
      { key: 'patrolBoats', label: '🚤 قایق نظامی' },
      { key: 'cargoShips', label: '🚢 کشتی باربری' },
    ],
  },
] as const;

export const CAMPAIGN_UNIT_POWER_SPECS: ReadonlyArray<{
  key: ConventionalMilitaryUnitKey;
  label: string;
  category: 'air' | 'ground' | 'defense' | 'naval';
}> = [
  { key: 'fighters', label: '✈️ جنگنده', category: 'air' },
  { key: 'bombers', label: '🛩️ بمب‌افکن', category: 'air' },
  { key: 'b2Bombers', label: '🛸 بمب‌افکن استراتژیک B-2', category: 'air' },
  { key: 'attackHelis', label: '🚁 بالگرد تهاجمی', category: 'air' },
  { key: 'suicideDrones', label: '🐝 پهپاد انتحاری', category: 'air' },
  { key: 'infantry', label: '🪖 پیاده نظام', category: 'ground' },
  { key: 'tanks', label: '🛡 تانک زرهی', category: 'ground' },
  { key: 'artillery', label: '💣 توپخانه', category: 'ground' },
  { key: 'toyotaTrucks', label: '🚙 خودروی تاکتیکی', category: 'ground' },
  { key: 'antiAir', label: '🎯 پدافند ضدهوایی', category: 'defense' },
  { key: 'ironDome', label: '🛡 سامانه گنبد آهنین', category: 'defense' },
  { key: 'aster', label: '🔰 سامانه پدافندی آستر', category: 'defense' },
  { key: 'empDefense', label: '⚡ پدافند الکترومغناطیسی', category: 'defense' },
  { key: 'warships', label: '🚢 ناو جنگی', category: 'naval' },
  { key: 'aircraftCarriers', label: '🛳 ناو هواپیمابر', category: 'naval' },
  { key: 'patrolBoats', label: '🚤 قایق گشت‌زنی', category: 'naval' },
] as const;

export const FOREIGN_BASE_TRANSFER_CAPS: ReadonlyArray<{
  key: ForeignBaseTransferKey;
  label: string;
}> = [
  { key: 'infantry', label: '🪖 پیاده نظام' },
  { key: 'rockets', label: '🧨 راکت' },
  { key: 'cruiseMissiles', label: '🚀 موشک کروز' },
  { key: 'clusterMissiles', label: '💣 موشک خوشه‌ای' },
  { key: 'ballisticMissiles', label: '🚀 موشک بالستیک' },
  { key: 'icbmMissiles', label: '🛰 موشک قاره‌پیما' },
  { key: 'hypersonicMissiles', label: '🔥 موشک هایپرسونیک' },
  { key: 'tanks', label: '🚜 تانک' },
  { key: 'artillery', label: '💣 توپخانه' },
  { key: 'antiAir', label: '🎯 ضدهوایی' },
  { key: 'toyotaTrucks', label: '🚙 خودروی تاکتیکی' },
  { key: 'fighters', label: '✈️ جنگنده' },
  { key: 'bombers', label: '💣 بمب‌افکن' },
  { key: 'b2Bombers', label: '🛸 بمب‌افکن B-2' },
  { key: 'attackHelis', label: '🚁 بالگرد' },
  { key: 'suicideDrones', label: '🐝 پهپاد انتحاری' },
] as const;

export const TRADE_MISSILE_LIMIT_SPECS: ReadonlyArray<{
  key: TradeableItemKey;
  label: string;
}> = [
  { key: 'rockets', label: '🧨 راکت (کروک)' },
  { key: 'cruiseMissiles', label: '🚀 موشک کروز' },
  { key: 'chemicalMissiles', label: '☣️ موشک شیمیایی' },
  { key: 'clusterMissiles', label: '💣 موشک خوشه‌ای' },
  { key: 'ballisticMissiles', label: '🚀 موشک بالستیک' },
  { key: 'icbmMissiles', label: '🛰 موشک قاره‌پیما' },
  { key: 'empMissiles', label: '⚡ موشک EMP' },
  { key: 'hypersonicMissiles', label: '🔥 موشک هایپرسونیک' },
] as const;

export function clampCampaignUnitMultiplier(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 100;
  return Math.max(0, Math.min(200, Math.round(num)));
}
