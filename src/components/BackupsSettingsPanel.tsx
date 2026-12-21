import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Crosshair,
  Download,
  Gem,
  Image as ImageIcon,
  KeyRound,
  Megaphone,
  Plane,
  Plus,
  Power,
  Radio,
  RotateCcw,
  Save,
  Send,
  Shield,
  Ship,
  Sliders,
  Store,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type {
  AppStatePayload,
  CountryDevelopmentConfig,
  ForeignBaseCapacityConfig,
  MarketItemConfig,
  MilitaryUnitPowerMultipliers,
  MissileNuclearConfig,
  MissilePowerConfig,
  ShopPackage,
  TradeLimitsConfig,
  UpgradeRecipe,
  UpgradeResourceKey,
} from '../types.ts';
import type { TopRankingCategoryKey, TopRankingsConfig } from '../bot/types.ts';
import {
  ALL_TOP_RANKING_CATEGORIES,
  createDefaultDevelopmentConfig,
  createDefaultForeignBaseLimits,
  createDefaultMissileConfig,
  createDefaultTopRankingsConfig,
  createDefaultTradeLimitsConfig,
} from '../bot/devDefaults.ts';
import {
  ALL_MISSILE_THREATS,
  B2_STEALTH_INTERCEPTION_RATES,
  DEFENSE_INTERCEPTION_RATES,
} from '../bot/defense.ts';
import {
  CAMPAIGN_UNIT_POWER_SPECS,
  FOREIGN_BASE_TRANSFER_CAPS,
  MISSILE_POWER_ORDER,
  TRADE_MISSILE_LIMIT_SPECS,
  clampCampaignUnitMultiplier,
} from '../bot/weaponCatalog.ts';
import {
  clampTrendPercent,
  formatTrendBadge,
  getEffectiveBuyCosts,
  getEffectiveSellPrice,
  getMarketUnitBuyRates,
  getMarketUnitSellRate,
} from '../bot/market.ts';
import { apiFetch, buildApiUrl } from '../lib/apiClient.ts';
import type { AuthenticatedOwnerUser } from './OwnerLoginPage.tsx';
import { SecuritySettingsSection } from './SecuritySettingsSection.tsx';

const RESOURCE_OPTIONS: Array<{ value: UpgradeResourceKey; label: string }> = [
  { value: 'food', label: 'مواد غذایی / غذا' },
  { value: 'treasury', label: 'پول (خزانه)' },
  { value: 'workforce', label: 'نیروی کار' },
  { value: 'iron', label: 'آهن' },
  { value: 'steel', label: 'فولاد' },
  { value: 'gasoline', label: 'بنزین' },
  { value: 'diesel', label: 'گازوئیل' },
  { value: 'uranium', label: 'اورانیوم' },
  { value: 'diamonds', label: 'الماس' },
];

const LATEST_UPDATE_DEFAULT_TEXT = [
  '• بسته شدن خودکار تمامی پنل‌های باز پس از ۱۲۰ ثانیه بدون فعالیت با پیام «پنل بسته شد»',
  '• افزوده شدن دکمه شیشه‌ای «❌ انصراف» در تمامی مراحل چندمرحله‌ای ربات به جای ارسال متنی',
  '• محدود شدن صدور بیانیه رسمی (📰 بیانیه) فقط به رهبر رسمی همان کشور',
  '• پشتیبانی دستور setleader هم با ریپلای روی پیام کاربر و هم با نوشتن آیدی عددی یا یوزرنیم جلوی دستور',
  '• راه‌اندازی «چنل آپدیت‌ها» با درج خودکار آیدی چنل در انتهای اطلاعیه و «چنل نیوز» برای گزارش زنده موشک‌ها، تجارت‌ها و بیانیه‌ها',
  '• رفع کامل نمایش لیست سفارش‌ها و خریدهای فروشگاه در پنل مالک',
].join('\n');

interface Props {
  state: AppStatePayload;
  onStateUpdate: (next: AppStatePayload) => void;
  authUser: AuthenticatedOwnerUser | null;
  onPasswordChanged?: () => void;
  onLoggedOut: () => void;
}

export const BackupsSettingsPanel: React.FC<Props> = ({
  state,
  onStateUpdate,
  authUser,
  onPasswordChanged,
  onLoggedOut,
}) => {
  const { db, backups, ownerIds } = state;
  const [channelId, setChannelId] = useState(db.settings.mainChannelId);
  const [statementChannelId, setStatementChannelId] = useState(db.settings.statementChannelId ?? '');
  const [updatesChannelId, setUpdatesChannelId] = useState(db.settings.updatesChannelId ?? '');
  const [eventsChannelId, setEventsChannelId] = useState(db.settings.eventsChannelId ?? '');
  const [mainGroupId, setMainGroupId] = useState(
    db.settings.mainGroupId !== null && db.settings.mainGroupId !== undefined ? String(db.settings.mainGroupId) : '',
  );
  const [mainGroupTopicId, setMainGroupTopicId] = useState(
    db.settings.mainGroupTopicId !== null && db.settings.mainGroupTopicId !== undefined
      ? String(db.settings.mainGroupTopicId)
      : '',
  );
  const [mainGroupReportTime, setMainGroupReportTime] = useState(db.settings.mainGroupReportTime ?? '00:00');
  const [mainGroupReportEnabled, setMainGroupReportEnabled] = useState(db.settings.mainGroupReportEnabled !== false);
  const [sendingMainGroupReport, setSendingMainGroupReport] = useState(false);
  const [topRankingsCfg, setTopRankingsCfg] = useState<TopRankingsConfig>(() => ({
    ...createDefaultTopRankingsConfig(),
    ...(db.settings.topRankingsConfig ?? {}),
    categories: [...(db.settings.topRankingsConfig?.categories ?? createDefaultTopRankingsConfig().categories)],
  }));
  const [sendingTopRankings, setSendingTopRankings] = useState(false);
  const [paymentDebugChannelId, setPaymentDebugChannelId] = useState(db.settings.paymentDebugChannelId ?? '');
  const [supportId, setSupportId] = useState(db.settings.supportId ?? '');
  const [paymentCardNumber, setPaymentCardNumber] = useState(db.settings.paymentCardNumber ?? '');
  const [paymentCardHolder, setPaymentCardHolder] = useState(db.settings.paymentCardHolder ?? '');
  const [setLeaderScope, setSetLeaderScope] = useState<'per_country' | 'global'>(db.settings.setLeaderScope);
  const [updatePostText, setUpdatePostText] = useState(LATEST_UPDATE_DEFAULT_TEXT);
  const [publishingUpdate, setPublishingUpdate] = useState(false);
  const [tradeChannelId, setTradeChannelId] = useState(db.settings.tradeChannelId ?? '');
  const [tradeTransitSeconds, setTradeTransitSeconds] = useState<number>(db.settings.tradeTransitSeconds ?? 240);
  const [tradeSeaPhoto, setTradeSeaPhoto] = useState(db.settings.tradeSeaPhoto ?? '');
  const [tradeAirPhoto, setTradeAirPhoto] = useState(db.settings.tradeAirPhoto ?? '');
  const [tradeSeaLaunchText, setTradeSeaLaunchText] = useState(db.settings.tradeSeaLaunchText ?? '');
  const [tradeAirLaunchText, setTradeAirLaunchText] = useState(db.settings.tradeAirLaunchText ?? '');
  const [devConfig, setDevConfig] = useState<CountryDevelopmentConfig>(() => ({
    ...createDefaultDevelopmentConfig(),
    ...(db.settings.developmentConfig ?? {}),
  }));
  const [techCostText, setTechCostText] = useState(() =>
    (db.settings.developmentConfig?.techCostTable ?? createDefaultDevelopmentConfig().techCostTable).join(', '),
  );
  const [savingDevConfig, setSavingDevConfig] = useState(false);
  const [missileConfig, setMissileConfig] = useState<MissileNuclearConfig>(() => ({
    ...createDefaultMissileConfig(),
    ...(db.settings.missileConfig ?? {}),
  }));
  const [savingMissileConfig, setSavingMissileConfig] = useState(false);
  const [foreignBaseLimits, setForeignBaseLimits] = useState<ForeignBaseCapacityConfig>(() => ({
    ...createDefaultForeignBaseLimits(),
    ...(db.settings.foreignBaseLimits ?? {}),
  }));
  const [savingBaseLimits, setSavingBaseLimits] = useState(false);
  const [militaryMultipliers, setMilitaryMultipliers] = useState<MilitaryUnitPowerMultipliers>(() => ({
    ...(db.settings.militaryUnitPowerMultipliers ?? {}),
  }));
  const [savingMilMultipliers, setSavingMilMultipliers] = useState(false);
  const [tradeLimits, setTradeLimits] = useState<TradeLimitsConfig>(() => ({
    ...createDefaultTradeLimitsConfig(),
    ...(db.settings.tradeLimitsConfig ?? {}),
  }));
  const [savingTradeLimits, setSavingTradeLimits] = useState(false);
  const [rewardType, setRewardType] = useState<'treasury' | 'diamonds' | 'both'>('treasury');
  const [rewardTreasury, setRewardTreasury] = useState('1000000');
  const [rewardDiamonds, setRewardDiamonds] = useState('10');
  const [sendingReward, setSendingReward] = useState(false);
  const [uploadingPhotoRoute, setUploadingPhotoRoute] = useState<'sea' | 'air' | null>(null);
  const [botTokenInput, setBotTokenInput] = useState('');
  const [savingBotToken, setSavingBotToken] = useState(false);
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [resetConfirmStep, setResetConfirmStep] = useState<'none' | 'leaders' | 'full'>('none');
  const [recipeFilter, setRecipeFilter] = useState<'all' | 'resources' | 'military' | 'defense' | 'missiles'>('all');
  const [draftRecipes, setDraftRecipes] = useState<UpgradeRecipe[]>(() =>
    structuredClone(db.upgradeRecipes ?? []),
  );
  const [draftPowers, setDraftPowers] = useState<MissilePowerConfig[]>(() =>
    structuredClone(db.missilePowers ?? []),
  );
  const [draftPackages, setDraftPackages] = useState<ShopPackage[]>(() =>
    structuredClone(db.shopPackages ?? []),
  );
  const [draftMarketItems, setDraftMarketItems] = useState<MarketItemConfig[]>(() =>
    structuredClone(db.marketItems ?? []),
  );
  const [newPkgDiamonds, setNewPkgDiamonds] = useState('');
  const [newPkgPrice, setNewPkgPrice] = useState('');
  const [savingRecipeId, setSavingRecipeId] = useState<string | null>(null);
  const [savingMarketId, setSavingMarketId] = useState<string | null>(null);
  const [marketResetTime, setMarketResetTime] = useState(db.settings.marketResetTime ?? '00:00');
  const [newMarketLabel, setNewMarketLabel] = useState('');
  const [newMarketResource, setNewMarketResource] = useState<UpgradeResourceKey>('gasoline');
  const [newMarketBuyPrice, setNewMarketBuyPrice] = useState('3000');
  const [newMarketSellPrice, setNewMarketSellPrice] = useState('2400');
  const [newMarketDailyLimit, setNewMarketDailyLimit] = useState('100000');
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [savingPowerId, setSavingPowerId] = useState<string | null>(null);
  const [savingPkgId, setSavingPkgId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const seaPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const airPhotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftRecipes(structuredClone(db.upgradeRecipes ?? []));
  }, [db.upgradeRecipes]);

  useEffect(() => {
    setDraftMarketItems(structuredClone(db.marketItems ?? []));
  }, [db.marketItems]);

  useEffect(() => {
    setDraftPowers(structuredClone(db.missilePowers ?? []));
  }, [db.missilePowers]);

  useEffect(() => {
    setDraftPackages(structuredClone(db.shopPackages ?? []));
  }, [db.shopPackages]);

  useEffect(() => {
    setStatementChannelId(db.settings.statementChannelId ?? '');
    setUpdatesChannelId(db.settings.updatesChannelId ?? '');
    setEventsChannelId(db.settings.eventsChannelId ?? '');
    setMainGroupId(
      db.settings.mainGroupId !== null && db.settings.mainGroupId !== undefined ? String(db.settings.mainGroupId) : '',
    );
    setMainGroupTopicId(
      db.settings.mainGroupTopicId !== null && db.settings.mainGroupTopicId !== undefined
        ? String(db.settings.mainGroupTopicId)
        : '',
    );
    setMainGroupReportTime(db.settings.mainGroupReportTime ?? '00:00');
    setMainGroupReportEnabled(db.settings.mainGroupReportEnabled !== false);
    if (db.settings.topRankingsConfig) {
      setTopRankingsCfg({
        ...createDefaultTopRankingsConfig(),
        ...db.settings.topRankingsConfig,
        categories: [...(db.settings.topRankingsConfig.categories ?? createDefaultTopRankingsConfig().categories)],
      });
    }
    setMarketResetTime(db.settings.marketResetTime ?? '00:00');
    setPaymentDebugChannelId(db.settings.paymentDebugChannelId ?? '');
    setSupportId(db.settings.supportId ?? '');
    setPaymentCardNumber(db.settings.paymentCardNumber ?? '');
    setPaymentCardHolder(db.settings.paymentCardHolder ?? '');
    setTradeChannelId(db.settings.tradeChannelId ?? '');
    setTradeTransitSeconds(db.settings.tradeTransitSeconds ?? 240);
    setTradeSeaPhoto(db.settings.tradeSeaPhoto ?? '');
    setTradeAirPhoto(db.settings.tradeAirPhoto ?? '');
    setTradeSeaLaunchText(db.settings.tradeSeaLaunchText ?? '');
    setTradeAirLaunchText(db.settings.tradeAirLaunchText ?? '');
    if (db.settings.developmentConfig) {
      setDevConfig({
        ...createDefaultDevelopmentConfig(),
        ...db.settings.developmentConfig,
        buildingTechRequirements: {
          ...createDefaultDevelopmentConfig().buildingTechRequirements,
          ...(db.settings.developmentConfig.buildingTechRequirements ?? {}),
        },
      });
      setTechCostText((db.settings.developmentConfig.techCostTable ?? []).join(', '));
    }
  }, [
    db.settings.statementChannelId,
    db.settings.updatesChannelId,
    db.settings.eventsChannelId,
    db.settings.mainGroupId,
    db.settings.mainGroupTopicId,
    db.settings.mainGroupReportTime,
    db.settings.mainGroupReportEnabled,
    db.settings.topRankingsConfig,
    db.settings.marketResetTime,
    db.settings.paymentDebugChannelId,
    db.settings.supportId,
    db.settings.paymentCardNumber,
    db.settings.paymentCardHolder,
    db.settings.tradeChannelId,
    db.settings.tradeTransitSeconds,
    db.settings.tradeSeaPhoto,
    db.settings.tradeAirPhoto,
    db.settings.tradeSeaLaunchText,
    db.settings.tradeAirLaunchText,
    db.settings.developmentConfig,
    db.settings.missileConfig,
  ]);

  useEffect(() => {
    if (db.settings.missileConfig) {
      setMissileConfig({
        ...createDefaultMissileConfig(),
        ...db.settings.missileConfig,
      });
    }
  }, [db.settings.missileConfig]);

  useEffect(() => {
    if (db.settings.foreignBaseLimits) {
      setForeignBaseLimits({
        ...createDefaultForeignBaseLimits(),
        ...db.settings.foreignBaseLimits,
      });
    }
  }, [db.settings.foreignBaseLimits]);

  useEffect(() => {
    setMilitaryMultipliers({ ...(db.settings.militaryUnitPowerMultipliers ?? {}) });
  }, [db.settings.militaryUnitPowerMultipliers]);

  useEffect(() => {
    if (db.settings.tradeLimitsConfig) {
      const def = createDefaultTradeLimitsConfig();
      setTradeLimits({
        air: {
          ...def.air,
          ...db.settings.tradeLimitsConfig.air,
          perItemMaxShipment: {
            ...def.air.perItemMaxShipment,
            ...(db.settings.tradeLimitsConfig.air?.perItemMaxShipment ?? {}),
          },
        },
        sea: {
          ...def.sea,
          ...db.settings.tradeLimitsConfig.sea,
          perItemMaxShipment: {
            ...def.sea.perItemMaxShipment,
            ...(db.settings.tradeLimitsConfig.sea?.perItemMaxShipment ?? {}),
          },
        },
      });
    }
  }, [db.settings.tradeLimitsConfig]);

  async function saveMilitaryMultipliers(resetAll = false) {
    setSavingMilMultipliers(true);
    setStatusMsg(null);
    try {
      const payload = resetAll ? {} : militaryMultipliers;
      const res = await apiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ militaryUnitPowerMultipliers: payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'خطا در ذخیره ضرایب قدرت واحدهای نظامی.');
        return;
      }
      if (resetAll) setMilitaryMultipliers({});
      onStateUpdate(data);
      setStatusMsg(
        resetAll
          ? 'قدرت تمام واحدهای نظامی متعارف به پیش‌فرض ۱۰۰٪ بازنشانی شد.'
          : 'تنظیمات قدرت واحدهای نظامی متعارف ذخیره و در ربات اعمال شد.',
      );
    } finally {
      setSavingMilMultipliers(false);
    }
  }

  async function saveTradeLimitsConfig() {
    setSavingTradeLimits(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tradeLimitsConfig: tradeLimits }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'خطا در ذخیره سقف تجارت تسلیحات.');
        return;
      }
      onStateUpdate(data);
      setStatusMsg('سقف ارسال موشک و تسلیحات در تجارت هوایی و دریایی ذخیره شد.');
    } finally {
      setSavingTradeLimits(false);
    }
  }

  async function saveMissileConfig() {
    setSavingMissileConfig(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ missileConfig }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'خطا در ذخیره تنظیمات پدافند و بازسازی هسته‌ای.');
        return;
      }
      onStateUpdate(data);
      setStatusMsg('تنظیمات بالانس پدافند هوایی، تخریب هسته‌ای و بازسازی شهر ذخیره شد.');
    } finally {
      setSavingMissileConfig(false);
    }
  }

  async function saveForeignBaseLimits() {
    setSavingBaseLimits(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ foreignBaseLimits }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'خطا در ذخیره ظرفیت پایگاه‌های خارجی.');
        return;
      }
      onStateUpdate(data);
      setStatusMsg('ظرفیت‌های پایگاه‌های نظامی خارجی ذخیره شد.');
    } finally {
      setSavingBaseLimits(false);
    }
  }

  async function distributeGlobalReward() {
    setSendingReward(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/rewards/global', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rewardType,
          treasuryAmount: rewardType === 'diamonds' ? 0 : Math.floor(Number(rewardTreasury) || 0),
          diamondAmount: rewardType === 'treasury' ? 0 : Math.floor(Number(rewardDiamonds) || 0),
          idempotencyKey: `web_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'خطا در توزیع پاداش همگانی.');
        return;
      }
      if (data.state) onStateUpdate(data.state);
      setStatusMsg(`پاداش همگانی برای ${data.record?.recipientCountryIds?.length ?? 0} کشور فعال توزیع و ثبت شد.`);
    } finally {
      setSendingReward(false);
    }
  }

  async function saveDevelopmentConfig() {
    setSavingDevConfig(true);
    setStatusMsg(null);
    try {
      const parsedTable = techCostText
        .split(/[,،\s]+/)
        .map((s) => Math.round(Number(s.trim())))
        .filter((n) => Number.isFinite(n) && n >= 0);
      const nextCfg: CountryDevelopmentConfig = {
        ...devConfig,
        techCostTable: parsedTable.length > 0 ? parsedTable : devConfig.techCostTable,
      };
      const res = await apiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ developmentConfig: nextCfg }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'خطا در ذخیره تنظیمات توسعه.');
        return;
      }
      onStateUpdate(data);
      setStatusMsg('تنظیمات تکنولوژی، سقف لول ساختمان‌ها، امنیت، بهداشت، بیکاری و رفاه عمومی ذخیره شد.');
    } finally {
      setSavingDevConfig(false);
    }
  }

  async function saveAllSettings(customMsg?: string) {
    setStatusMsg(null);
    const res = await apiFetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mainChannelId: channelId,
        statementChannelId: statementChannelId.trim() || null,
        updatesChannelId: updatesChannelId.trim() || null,
        eventsChannelId: eventsChannelId.trim() || null,
        mainGroupId: mainGroupId.trim() || null,
        mainGroupTopicId: mainGroupTopicId.trim() ? Number(mainGroupTopicId.trim()) : null,
        mainGroupReportTime: mainGroupReportTime.trim() || '00:00',
        mainGroupReportEnabled,
        topRankingsConfig: topRankingsCfg,
        paymentDebugChannelId: paymentDebugChannelId.trim() || null,
        supportId: supportId.trim() || null,
        paymentCardNumber: paymentCardNumber.trim(),
        paymentCardHolder: paymentCardHolder.trim(),
        setLeaderScope,
        tradeChannelId: tradeChannelId.trim() || null,
        tradeTransitSeconds: Math.min(3600, Math.max(15, Number(tradeTransitSeconds) || 240)),
        tradeSeaPhoto: tradeSeaPhoto.trim() || null,
        tradeAirPhoto: tradeAirPhoto.trim() || null,
        tradeSeaLaunchText: tradeSeaLaunchText.trim(),
        tradeAirLaunchText: tradeAirLaunchText.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data?.error || 'خطا در ذخیره تنظیمات.');
      return;
    }
    onStateUpdate(data);
    setStatusMsg(customMsg ?? 'تنظیمات کانال‌ها، گروه اصلی، تجارت، پشتیبانی، کارت بانکی و ربات ذخیره شد.');
  }

  async function handleSendMainGroupReportNow() {
    setSendingMainGroupReport(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/main-group/send-report', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'خطا در ارسال گزارش گروه اصلی');
      if (data?.state) onStateUpdate(data.state);
      setStatusMsg(`گزارش وضعیت کشورها و شهرها در گروه اصلی (${data.groupId}) ارسال شد.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'خطا در ارسال گزارش');
    } finally {
      setSendingMainGroupReport(false);
    }
  }

  async function handleSendTopRankingsNow() {
    setSendingTopRankings(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/top-rankings/send-now', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'خطا در ارسال گزارش برترین‌ها');
      if (data?.state) onStateUpdate(data.state);
      setStatusMsg(`گزارش برترین‌های جهان در چنل نیوز (${data.channelId}) منتشر شد.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'خطا در ارسال گزارش برترین‌ها');
    } finally {
      setSendingTopRankings(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    await saveAllSettings();
  }

  async function handlePublishUpdate() {
    setPublishingUpdate(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/updates/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: updatePostText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'خطا در انتشار اطلاعیه در چنل آپدیت‌ها.');
        return;
      }
      if (data.state) onStateUpdate(data.state);
      setStatusMsg(`اطلاعیه آپدیت با آیدی چنل در پایین پیام در ${db.settings.updatesChannelId} منتشر شد.`);
    } finally {
      setPublishingUpdate(false);
    }
  }

  async function handleTradePhotoUpload(route: 'sea' | 'air', file: File) {
    if (file.size > 4 * 1024 * 1024) {
      setStatusMsg('حجم تصویر نباید بیشتر از ۴ مگابایت باشد.');
      return;
    }
    setUploadingPhotoRoute(route);
    setStatusMsg(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('خطا در خواندن فایل تصویر'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch('/api/trades/upload-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ route, dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`خطا در آپلود تصویر: ${data.error}`);
        return;
      }
      if (data.state) onStateUpdate(data.state);
      if (route === 'sea') setTradeSeaPhoto(data.assetPath);
      else setTradeAirPhoto(data.assetPath);
      setStatusMsg(`تصویر کاروان ${route === 'sea' ? 'دریایی 🚢' : 'هوایی ✈️'} با موفقیت ذخیره شد.`);
    } finally {
      setUploadingPhotoRoute(null);
    }
  }

  async function handleResetTradePhoto(route: 'sea' | 'air') {
    if (route === 'sea') setTradeSeaPhoto('');
    else setTradeAirPhoto('');
    const res = await apiFetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(route === 'sea' ? { tradeSeaPhoto: null } : { tradeAirPhoto: null }),
    });
    const data = await res.json();
    onStateUpdate(data);
    setStatusMsg(`تصویر ${route === 'sea' ? 'دریایی' : 'هوایی'} به حالت پیش‌فرض بازگشت.`);
  }

  async function handleUpdateBotToken(e: React.FormEvent, clearToken = false) {
    e.preventDefault();
    setSavingBotToken(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/bot-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: clearToken ? '' : botTokenInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`خطا در تغییر توکن ربات: ${data.error}`);
        return;
      }
      if (data.state) onStateUpdate(data.state);
      setBotTokenInput('');
      setStatusMsg(
        clearToken
          ? 'اتصال زنده ربات تلگرام قطع شد و سرور در حالت شبیه‌ساز قرار گرفت.'
          : `توکن ربات جدید با موفقیت متصل شد! (@${data.botUsername || 'connected'})`,
      );
    } finally {
      setSavingBotToken(false);
    }
  }

  async function handleToggleBot() {
    const res = await apiFetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ botEnabled: !db.settings.botEnabled }),
    });
    const data = await res.json();
    onStateUpdate(data);
  }

  async function handleCreateBackup() {
    const res = await apiFetch('/api/backups', { method: 'POST' });
    const data = await res.json();
    if (data.state) onStateUpdate(data.state);
    setStatusMsg(`بک‌آپ جدید با نام ${data.meta?.filename} ذخیره شد.`);
  }

  async function handleImportJson(textPayload: string) {
    setStatusMsg(null);
    const res = await apiFetch('/api/backups/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonText: textPayload }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(`خطا در بازیابی دیتابیس: ${data.error}`);
      return;
    }
    setImportText('');
    onStateUpdate(data);
    setStatusMsg('دیتابیس با موفقیت از فایل بک‌آپ بازیابی شد (تمامی اعداد دقیقاً حفظ شدند).');
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await handleImportJson(text);
    e.target.value = '';
  }

  async function handleReset(mode: 'full' | 'leaders_and_purchases') {
    const res = await apiFetch('/api/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    const data = await res.json();
    setResetConfirmStep('none');
    onStateUpdate(data);
    setStatusMsg(
      mode === 'full'
        ? 'ریست کامل دیتابیس انجام شد.'
        : 'رهبران کشورها و خریدهای فروشگاه ریست شدند.',
    );
  }

  function updateRecipeDraft(recipeId: string, updater: (r: UpgradeRecipe) => UpgradeRecipe) {
    setDraftRecipes((prev) => prev.map((r) => (r.id === recipeId ? updater(r) : r)));
  }

  async function handleSaveRecipe(recipe: UpgradeRecipe) {
    setStatusMsg(null);
    if (!recipe.costs.some((c) => c.enabled !== false)) {
      setStatusMsg(`خطا در ذخیره فرمول ${recipe.label}: حداقل یک شرط باید فعال باقی بماند.`);
      return;
    }
    setSavingRecipeId(recipe.id);
    try {
      const res = await apiFetch(`/api/upgrade-recipes/${encodeURIComponent(recipe.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gainAmount: recipe.gainAmount,
          costs: recipe.costs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`خطا در ذخیره فرمول ${recipe.label}: ${data.error}`);
        return;
      }
      onStateUpdate(data);
      setStatusMsg(`فرمول ارتقای «${recipe.label}» ذخیره و در ربات تلگرام اعمال شد.`);
    } finally {
      setSavingRecipeId(null);
    }
  }

  function updateMarketDraft(itemId: string, updater: (m: MarketItemConfig) => MarketItemConfig) {
    setDraftMarketItems((prev) => prev.map((m) => (m.id === itemId ? updater(m) : m)));
  }

  async function handleSaveMarketItem(item: MarketItemConfig) {
    setStatusMsg(null);
    if (!item.buyCosts.some((c) => c.enabled !== false)) {
      setStatusMsg(`خطا در ذخیره ${item.label}: حداقل یک شرط خرید باید فعال باقی بماند.`);
      return;
    }
    setSavingMarketId(item.id);
    try {
      const res = await apiFetch(`/api/market-items/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: item.enabled !== false,
          packSize: item.packSize,
          sellPrice: item.sellPrice,
          sellResource: item.sellResource,
          trendPercent: clampTrendPercent(item.trendPercent),
          buyCosts: item.buyCosts,
          dailyLimit: Math.max(0, Math.round(Number(item.dailyLimit ?? 100000))),
          dailyRemaining: Math.max(0, Math.round(Number(item.dailyRemaining ?? item.dailyLimit ?? 100000))),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`خطا در ذخیره نرخ ${item.label}: ${data.error}`);
        return;
      }
      onStateUpdate(data);
      setStatusMsg(`تنظیمات بازار و نرخ «${item.label}» ذخیره و در ربات اعمال شد.`);
    } finally {
      setSavingMarketId(null);
    }
  }

  async function handleResetMarketInventory(itemId: string) {
    setStatusMsg(null);
    setSavingMarketId(itemId);
    try {
      const res = await apiFetch(`/api/market-items/${encodeURIComponent(itemId)}/reset-inventory`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data?.error || 'خطا در ریست موجودی بازار');
        return;
      }
      onStateUpdate(data);
      setStatusMsg(itemId === 'all' ? 'موجودی روزانه کل کالاهای بازار ریست شد.' : 'موجودی روزانه کالا ریست شد.');
    } finally {
      setSavingMarketId(null);
    }
  }

  async function handleAddMarketItem() {
    setStatusMsg(null);
    const res = await apiFetch('/api/market-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        label: newMarketLabel.trim(),
        targetResource: newMarketResource,
        buyPrice: Number(newMarketBuyPrice),
        sellPrice: Number(newMarketSellPrice),
        dailyLimit: Number(newMarketDailyLimit),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data?.error || 'خطا در افزودن کالای جدید');
      return;
    }
    onStateUpdate(data);
    setNewMarketLabel('');
    setStatusMsg('کالای جدید با موفقیت به بازار آزاد اضافه شد.');
  }

  async function handleSaveMarketResetTime() {
    setStatusMsg(null);
    const res = await apiFetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ marketResetTime: marketResetTime.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data?.error || 'خطا در ذخیره ساعت ریست بازار');
      return;
    }
    onStateUpdate(data);
    setStatusMsg(`ساعت ریست روزانه بازار به ${marketResetTime.trim()} تغییر یافت.`);
  }

  async function handleBotSuggestion(mode: 'preview' | 'apply') {
    setStatusMsg(null);
    setSuggestLoading(true);
    try {
      const res = await apiFetch('/api/market-items/bot-suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`خطا در پیشنهاد بازار بات: ${data.error}`);
        return;
      }
      if (data.state) onStateUpdate(data.state);
      setStatusMsg(
        mode === 'preview'
          ? 'پیشنهاد صعودی/نزولی جدید توسط بات تولید شد. در صورت تایید روی «اعمال پیشنهاد بات» کلیک کنید.'
          : 'پیشنهاد بازار بات روی تمامی کالاهای نرخ منابع و بازار آزاد اعمال شد.',
      );
    } finally {
      setSuggestLoading(false);
    }
  }

  function updatePowerDraft(powerId: string, updater: (p: MissilePowerConfig) => MissilePowerConfig) {
    setDraftPowers((prev) => prev.map((p) => (p.id === powerId ? updater(p) : p)));
  }

  async function handleSavePower(power: MissilePowerConfig) {
    setStatusMsg(null);
    setSavingPowerId(power.id);
    try {
      const res = await apiFetch(`/api/missile-powers/${encodeURIComponent(power.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interceptionProbability: power.interceptionProbability,
          populationLossPercent: power.populationLossPercent,
          treasuryLossPercent: power.treasuryLossPercent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`خطا در ذخیره قدرت ${power.label}: ${data.error}`);
        return;
      }
      onStateUpdate(data);
      setStatusMsg(`قدرت تخریب «${power.label}» ذخیره و در ربات اعمال شد.`);
    } finally {
      setSavingPowerId(null);
    }
  }

  async function handleSavePackage(pkg: ShopPackage) {
    setStatusMsg(null);
    setSavingPkgId(pkg.id);
    try {
      const res = await apiFetch(`/api/shop-packages/${encodeURIComponent(pkg.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          diamonds: pkg.diamonds,
          priceToman: pkg.priceToman,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`خطا در ذخیره پکیج الماس: ${data.error}`);
        return;
      }
      onStateUpdate(data);
      setStatusMsg(`بسته ${pkg.diamonds} الماس با قیمت ${pkg.priceToman.toLocaleString('en-US')} تومان ذخیره شد.`);
    } finally {
      setSavingPkgId(null);
    }
  }

  async function handleAddPackage(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const diamonds = Number(newPkgDiamonds);
    const priceToman = Number(newPkgPrice);
    const res = await apiFetch('/api/shop-packages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ diamonds, priceToman }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(`خطا در افزودن پکیج: ${data.error}`);
      return;
    }
    setNewPkgDiamonds('');
    setNewPkgPrice('');
    onStateUpdate(data);
    setStatusMsg(`پکیج ${diamonds} الماس به فروشگاه اضافه شد.`);
  }

  async function handleDeletePackage(pkgId: string) {
    setStatusMsg(null);
    const res = await apiFetch(`/api/shop-packages/${encodeURIComponent(pkgId)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(`خطا در حذف پکیج: ${data.error}`);
      return;
    }
    onStateUpdate(data);
    setStatusMsg('پکیج الماس حذف شد.');
  }

  return (
    <div className="flex flex-col gap-6">
      {statusMsg && (
        <div className="px-4 py-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs">
          {statusMsg}
        </div>
      )}

      {/* Prominent Live Bot API Token Switcher */}
      <section className="bg-slate-900 border border-emerald-500/30 rounded-xl p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-400" />
              تغییر و اتصال توکن ربات تلگرام (Bot API Token)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              توکن جدید دریافتی از <span className="font-mono-tabular text-slate-200">@BotFather</span> را وارد کرده و روی «ثبت و اتصال به ربات جدید» بزنید تا بدون نیاز به ریستارت، ربات روی توکن جدید متصل شود.
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-lg border text-xs font-mono-tabular ${
              state.telegram.configured
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/40 text-amber-300'
            }`}
          >
            {state.telegram.configured
              ? state.telegram.botUsername
                ? `متصل: @${state.telegram.botUsername}`
                : `توکن فعال (${state.telegram.maskedToken || 'محفوظ'})`
              : 'توکن تنظیم نشده (فقط شبیه‌ساز)'}
          </span>
        </div>

        <form onSubmit={(e) => void handleUpdateBotToken(e, false)} className="flex flex-wrap items-center gap-2.5">
          <input
            type="password"
            dir="ltr"
            value={botTokenInput}
            onChange={(e) => setBotTokenInput(e.target.value)}
            placeholder="1234567890:AAF... (توکن جدید ربات تلگرام)"
            className="flex-1 min-w-[260px] bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2.5 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={savingBotToken || !botTokenInput.trim()}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-medium whitespace-nowrap"
          >
            {savingBotToken ? 'در حال بررسی و اتصال...' : 'ثبت و اتصال به ربات جدید'}
          </button>
          {state.telegram.configured && (
            <button
              type="button"
              disabled={savingBotToken}
              onClick={(e) => void handleUpdateBotToken(e, true)}
              className="px-3.5 py-2.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-medium whitespace-nowrap"
            >
              قطع اتصال ربات
            </button>
          )}
        </form>
      </section>

      {/* Upgrade Recipes Editor (X amounts & swappable products) */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              تنظیم هزینه و محصولات ارتقا و توسعه (مقادیر X)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              برای بالا بردن هر بخش (منابع، نیروی انسانی/هوایی، پدافند و قدرت موشکی)، هم مقدار X، هم مقدار افزایش و هم نوع محصول مصرفی قابل تغییر است.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'resources', label: 'منابع و نیروی کار' },
                { id: 'military', label: 'نیروی انسانی و هوایی' },
                { id: 'defense', label: 'پدافند' },
                { id: 'missiles', label: '🚀 قدرت موشکی' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRecipeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  recipeFilter === tab.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {draftRecipes
            .filter((recipe) => {
              if (recipeFilter === 'all') return true;
              const cat =
                recipe.category ??
                ([
                  'rockets',
                  'cruiseMissiles',
                  'chemicalMissiles',
                  'clusterMissiles',
                  'ballisticMissiles',
                  'icbmMissiles',
                  'nuclearMissiles',
                  'empMissiles',
                  'hypersonicMissiles',
                ].includes(recipe.id)
                  ? 'missiles'
                  : ['ironDome', 'aster', 'empDefense', 'antiAir'].includes(recipe.id)
                    ? 'defense'
                    : ['workforce', 'gasoline', 'diesel', 'iron', 'uranium', 'food', 'steel'].includes(recipe.id)
                      ? 'resources'
                      : 'military');
              return cat === recipeFilter;
            })
            .map((recipe) => (
            <div
              key={recipe.id}
              className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <span className="text-sm font-semibold text-slate-100">{recipe.label}</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">افزایش:</span>
                  <input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={recipe.gainAmount}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value) || 0);
                      updateRecipeDraft(recipe.id, (r) => ({ ...r, gainAmount: val }));
                    }}
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono-tabular text-emerald-300 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {recipe.costs.map((cost, idx) => {
                  const isEnabled = cost.enabled !== false;
                  const activeCount = recipe.costs.filter((c) => c.enabled !== false).length;
                  return (
                    <div
                      key={idx}
                      className={`flex items-center gap-1.5 ${isEnabled ? '' : 'opacity-55'}`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (isEnabled && activeCount <= 1) {
                            setStatusMsg('حداقل یک شرط در هر بخش باید فعال باقی بماند.');
                            return;
                          }
                          updateRecipeDraft(recipe.id, (r) => ({
                            ...r,
                            costs: r.costs.map((c, cIdx) =>
                              cIdx === idx ? { ...c, enabled: !isEnabled } : c,
                            ),
                          }));
                        }}
                        title={isEnabled ? 'غیرفعال کردن موقت این شرط' : 'فعال کردن این شرط'}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium shrink-0 transition-colors ${
                          isEnabled
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {isEnabled ? 'فعال' : 'خاموش'}
                      </button>
                      <select
                        value={cost.resource}
                        onChange={(e) => {
                          const nextRes = e.target.value as UpgradeResourceKey;
                          updateRecipeDraft(recipe.id, (r) => ({
                            ...r,
                            costs: r.costs.map((c, cIdx) =>
                              cIdx === idx ? { ...c, resource: nextRes } : c,
                            ),
                          }));
                        }}
                        className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        {RESOURCE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        dir="ltr"
                        value={cost.amount}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          updateRecipeDraft(recipe.id, (r) => ({
                            ...r,
                            costs: r.costs.map((c, cIdx) =>
                              cIdx === idx ? { ...c, amount: val } : c,
                            ),
                          }));
                        }}
                        className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                      />
                      {recipe.costs.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateRecipeDraft(recipe.id, (r) => {
                              const nextCosts = r.costs.filter((_, cIdx) => cIdx !== idx);
                              if (!nextCosts.some((c) => c.enabled !== false) && nextCosts[0]) {
                                nextCosts[0] = { ...nextCosts[0], enabled: true };
                              }
                              return { ...r, costs: nextCosts };
                            })
                          }
                          title="حذف این مورد"
                          className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/40 hover:text-red-300 text-slate-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 mt-auto border-t border-slate-800/70">
                {recipe.costs.length < 4 ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateRecipeDraft(recipe.id, (r) => ({
                        ...r,
                        costs: [...r.costs, { resource: 'iron', amount: 100, enabled: true }],
                      }))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    افزودن شرط
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={savingRecipeId === recipe.id}
                  onClick={() => handleSaveRecipe(recipe)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingRecipeId === recipe.id ? 'در حال ذخیره...' : 'ذخیره'}
                </button>
              </div>
            </div>
          ))}
        </div>

        {(recipeFilter === 'defense' || recipeFilter === 'all') && (
          <div className="mt-2 pt-4 border-t border-slate-800 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                جدول درصد رهگیری کل موشک‌ها با پدافندهای هوایی (مجزا از پدافند دریایی)
              </h3>
              <span className="text-xs text-slate-400">
                بمب‌افکن B-2: گنبد آهنین ۰٪ (حتی با ۱۰۰۰ عدد) · آستر {B2_STEALTH_INTERCEPTION_RATES.aster}٪ · الکترومغناطیسی {B2_STEALTH_INTERCEPTION_RATES.empDefense}٪
              </span>
            </div>
            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-950 text-slate-300 border-b border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">نوع موشک / تهدید</th>
                    <th className="px-3.5 py-2.5 font-semibold">🛡 گنبد آهنین</th>
                    <th className="px-3.5 py-2.5 font-semibold">🔰 پدافند آستر</th>
                    <th className="px-3.5 py-2.5 font-semibold">⚡ الکترومغناطیسی</th>
                    <th className="px-3.5 py-2.5 font-semibold">🎯 ضدهوایی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
                  {ALL_MISSILE_THREATS.map((missile) => (
                    <tr key={missile.key} className="hover:bg-slate-900/60">
                      <td className="px-3.5 py-2 font-medium text-slate-100">{missile.label}</td>
                      <td className="px-3.5 py-2 font-mono-tabular text-slate-200">
                        {DEFENSE_INTERCEPTION_RATES.ironDome[missile.key]}%
                      </td>
                      <td className="px-3.5 py-2 font-mono-tabular text-emerald-300 font-semibold">
                        {DEFENSE_INTERCEPTION_RATES.aster[missile.key]}%
                      </td>
                      <td className="px-3.5 py-2 font-mono-tabular text-slate-200">
                        {DEFENSE_INTERCEPTION_RATES.empDefense[missile.key]}%
                      </td>
                      <td className="px-3.5 py-2 font-mono-tabular text-slate-300">
                        {DEFENSE_INTERCEPTION_RATES.antiAir[missile.key]}%
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-900/40 text-amber-200">
                    <td className="px-3.5 py-2 font-medium">🛸 بمب‌افکن پنهان‌کار B-2</td>
                    <td className="px-3.5 py-2 font-mono-tabular">۰٪ (غیرقابل رهگیری)</td>
                    <td className="px-3.5 py-2 font-mono-tabular">{B2_STEALTH_INTERCEPTION_RATES.aster}%</td>
                    <td className="px-3.5 py-2 font-mono-tabular">{B2_STEALTH_INTERCEPTION_RATES.empDefense}%</td>
                    <td className="px-3.5 py-2 font-mono-tabular">۰٪ (غیرقابل رهگیری)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(recipeFilter === 'missiles' || recipeFilter === 'all') && (
          <div className="mt-2 pt-4 border-t border-slate-800 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Crosshair className="w-4 h-4 text-emerald-400" />
                تنظیم قدرت و میزان تخریب هر موشک (جمعیت شهر هدف و خزانه)
              </h3>
              <span className="text-xs text-slate-400">
                مقادیر پایه تخریب (در هنگام اصابت واقعی با نوسان منطقی محاسبه و فقط به خزانه و جمعیت شهر هدف اعمال می‌شود)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[...draftPowers]
                .sort((a, b) => {
                  const ia = MISSILE_POWER_ORDER.indexOf(a.id);
                  const ib = MISSILE_POWER_ORDER.indexOf(b.id);
                  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
                })
                .map((power) => (
                <div
                  key={power.id}
                  className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                    <span className="text-sm font-semibold text-slate-100">{power.label}</span>
                    <button
                      type="button"
                      disabled={savingPowerId === power.id}
                      onClick={() => handleSavePower(power)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingPowerId === power.id ? 'ذخیره...' : 'ذخیره'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-slate-300">🎯 رهگیری (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        dir="ltr"
                        value={power.interceptionProbability}
                        onChange={(e) => {
                          const val = Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0)));
                          updatePowerDraft(power.id, (p) => ({ ...p, interceptionProbability: val }));
                        }}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-emerald-300 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-slate-400">👥 تلفات شهر (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        dir="ltr"
                        value={power.populationLossPercent}
                        onChange={(e) => {
                          const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                          updatePowerDraft(power.id, (p) => ({ ...p, populationLossPercent: val }));
                        }}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-rose-300 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-slate-400">💰 خسارت خزانه (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        dir="ltr"
                        value={power.treasuryLossPercent}
                        onChange={(e) => {
                          const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                          updatePowerDraft(power.id, (p) => ({ ...p, treasuryLossPercent: val }));
                        }}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-amber-300 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Air Defense Balancing, Nuclear Destruction & City Reconstruction Settings */}
            <div className="mt-3 p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div>
                  <h4 className="text-sm font-semibold text-slate-100">
                    🛡 تنظیمات بالانس پدافند هوایی، تخریب هسته‌ای و بازسازی شهر
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    سقف حداکثر احتمال رهگیری پدافند، ضریب قدرت پدافند، خسارت پایه هسته‌ای و هزینه/زمان بازسازی شهر تخریب‌شده
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingMissileConfig}
                  onClick={() => void saveMissileConfig()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingMissileConfig ? 'در حال ذخیره...' : 'ذخیره تنظیمات پدافند و هسته‌ای'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-300">🛡 سقف رهگیری (%)</label>
                  <input
                    type="number"
                    min={10}
                    max={99}
                    dir="ltr"
                    value={missileConfig.maxInterceptionCap}
                    onChange={(e) =>
                      setMissileConfig({
                        ...missileConfig,
                        maxInterceptionCap: Math.min(99, Math.max(10, Math.round(Number(e.target.value) || 85))),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-emerald-300"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-300">⚖️ ضریب پدافند (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    dir="ltr"
                    value={missileConfig.defenseStrengthWeight}
                    onChange={(e) =>
                      setMissileConfig({
                        ...missileConfig,
                        defenseStrengthWeight: Math.min(200, Math.max(0, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-cyan-300"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">☢️ تلفات جمعیت (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    dir="ltr"
                    value={missileConfig.nuclearPopulationLossPercent}
                    onChange={(e) =>
                      setMissileConfig({
                        ...missileConfig,
                        nuclearPopulationLossPercent: Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-rose-300"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">💰 افت خزانه اتمی (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    dir="ltr"
                    value={missileConfig.nuclearTreasuryLossPercent}
                    onChange={(e) =>
                      setMissileConfig({
                        ...missileConfig,
                        nuclearTreasuryLossPercent: Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-amber-300"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">❤️ افت رفاه اتمی</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    dir="ltr"
                    value={missileConfig.nuclearWelfarePenalty}
                    onChange={(e) =>
                      setMissileConfig({
                        ...missileConfig,
                        nuclearWelfarePenalty: Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">💰 پول بازسازی شهر</label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={missileConfig.reconstructionMoneyCost}
                    onChange={(e) =>
                      setMissileConfig({
                        ...missileConfig,
                        reconstructionMoneyCost: Math.max(0, Math.round(Number(e.target.value) || 0)),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-emerald-300"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">👷 کارگر بازسازی شهر</label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={missileConfig.reconstructionWorkforceCost}
                    onChange={(e) =>
                      setMissileConfig({
                        ...missileConfig,
                        reconstructionWorkforceCost: Math.max(0, Math.round(Number(e.target.value) || 0)),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-cyan-300"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">⏱ زمان بازسازی (ثانیه)</label>
                  <input
                    type="number"
                    min={5}
                    max={604800}
                    dir="ltr"
                    value={missileConfig.reconstructionDurationSeconds}
                    onChange={(e) =>
                      setMissileConfig({
                        ...missileConfig,
                        reconstructionDurationSeconds: Math.min(604800, Math.max(5, Math.round(Number(e.target.value) || 300))),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-slate-100"
                  />
                </div>
              </div>
            </div>
            {/* Foreign Base Capacity Limits */}
            <div className="mt-3 p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div>
                  <h4 className="text-sm font-semibold text-slate-100">
                    🏗 محدودیت ظرفیت پایگاه‌های نظامی خارجی
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    سقف مجاز پیاده‌نظام، موشک‌های متعارف، تجهیزات زرهی و واحدهای هوایی قابل استقرار در هر پایگاه خارجی
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingBaseLimits}
                  onClick={() => void saveForeignBaseLimits()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingBaseLimits ? 'در حال ذخیره...' : 'ذخیره ظرفیت پایگاه‌ها'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-300">🪖 سقف پیاده‌نظام</label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={foreignBaseLimits.maxInfantry}
                    onChange={(e) =>
                      setForeignBaseLimits({
                        ...foreignBaseLimits,
                        maxInfantry: Math.max(0, Math.round(Number(e.target.value) || 0)),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-300">🚀 سقف موشک‌ها</label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={foreignBaseLimits.maxMissiles}
                    onChange={(e) =>
                      setForeignBaseLimits({
                        ...foreignBaseLimits,
                        maxMissiles: Math.max(0, Math.round(Number(e.target.value) || 0)),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-amber-300"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-300">🚜 سقف زرهی و زمینی</label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={foreignBaseLimits.maxArmorAndVehicles}
                    onChange={(e) =>
                      setForeignBaseLimits({
                        ...foreignBaseLimits,
                        maxArmorAndVehicles: Math.max(0, Math.round(Number(e.target.value) || 0)),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-cyan-300"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-300">✈️ سقف واحدهای هوایی</label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={foreignBaseLimits.maxAirUnits}
                    onChange={(e) =>
                      setForeignBaseLimits({
                        ...foreignBaseLimits,
                        maxAirUnits: Math.max(0, Math.round(Number(e.target.value) || 0)),
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-emerald-300"
                  />
                </div>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-slate-300 hover:text-emerald-300">
                  سقف اختصاصی هر سلاح در پایگاه خارجی (در صورت خالی/۰ بودن از سقف دسته استفاده می‌شود)
                </summary>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 mt-3">
                  {FOREIGN_BASE_TRANSFER_CAPS.map((capSpec) => (
                    <div key={capSpec.key} className="flex flex-col gap-1">
                      <label className="text-[11px] text-slate-400 truncate">{capSpec.label}</label>
                      <input
                        type="number"
                        min={0}
                        dir="ltr"
                        value={foreignBaseLimits.categoryCaps?.[capSpec.key] ?? ''}
                        placeholder="پیش‌فرض دسته"
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          const nextCaps = { ...(foreignBaseLimits.categoryCaps ?? {}) };
                          if (raw === '') {
                            delete nextCaps[capSpec.key];
                          } else {
                            nextCaps[capSpec.key] = Math.max(0, Math.round(Number(raw) || 0));
                          }
                          setForeignBaseLimits({ ...foreignBaseLimits, categoryCaps: nextCaps });
                        }}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono-tabular text-slate-100"
                      />
                    </div>
                  ))}
                </div>
              </details>
            </div>

            {/* Trade Per-Weapon Shipment Limits */}
            <div className="mt-3 p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div>
                  <h4 className="text-sm font-semibold text-slate-100">
                    🚢✈️ سقف ارسال موشک‌ها در تجارت دریایی و هوایی
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    حداکثر تعداد مجاز هر موشک در هر محموله هوایی و دریایی (هماهنگ با تنظیمات تجارت در ربات)
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingTradeLimits}
                  onClick={() => void saveTradeLimitsConfig()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingTradeLimits ? 'در حال ذخیره...' : 'ذخیره سقف تجارت موشک‌ها'}
                </button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(['air', 'sea'] as const).map((route) => (
                  <div key={route} className="bg-slate-900/60 border border-slate-800 rounded-lg p-3 flex flex-col gap-2.5">
                    <div className="text-xs font-semibold text-slate-200">
                      {route === 'air' ? '✈️ مسیر هوایی (حداکثر هر محموله)' : '🚢 مسیر دریایی (حداکثر هر محموله)'}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {TRADE_MISSILE_LIMIT_SPECS.map((mSpec) => (
                        <div key={mSpec.key} className="flex flex-col gap-1">
                          <label className="text-[11px] text-slate-400 truncate">{mSpec.label}</label>
                          <input
                            type="number"
                            min={0}
                            dir="ltr"
                            value={tradeLimits[route].perItemMaxShipment?.[mSpec.key] ?? 0}
                            onChange={(e) =>
                              setTradeLimits({
                                ...tradeLimits,
                                [route]: {
                                  ...tradeLimits[route],
                                  perItemMaxShipment: {
                                    ...(tradeLimits[route].perItemMaxShipment ?? {}),
                                    [mSpec.key]: Math.max(0, Math.round(Number(e.target.value) || 0)),
                                  },
                                },
                              })
                            }
                            className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono-tabular text-slate-100"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Global Rewards (🎁 پاداش همگانی) */}
            <div className="mt-3 p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div>
                  <h4 className="text-sm font-semibold text-slate-100">
                    🎁 پاداش همگانی به کشورهای فعال
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    توزیع پول خزانه یا الماس فقط برای کشورهای فعال ثبت‌شده همراه با ثبت تاریخچه و اعلان در گروه هر کشور
                  </p>
                </div>
                <button
                  type="button"
                  disabled={sendingReward}
                  onClick={() => void distributeGlobalReward()}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Gem className="w-3.5 h-3.5" />
                  {sendingReward ? 'در حال توزیع...' : 'توزیع پاداش همگانی'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-300">نوع پاداش</label>
                  <select
                    value={rewardType}
                    onChange={(e) =>
                      setRewardType(e.target.value as 'treasury' | 'diamonds' | 'both')
                    }
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="treasury">💰 پول خزانه</option>
                    <option value="diamonds">💎 الماس</option>
                    <option value="both">💰💎 هر دو با هم</option>
                  </select>
                </div>
                {rewardType !== 'diamonds' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-300">مبلغ خزانه</label>
                    <input
                      type="number"
                      min={1}
                      dir="ltr"
                      value={rewardTreasury}
                      onChange={(e) => setRewardTreasury(e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-amber-300"
                    />
                  </div>
                )}
                {rewardType !== 'treasury' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-slate-300">تعداد الماس</label>
                    <input
                      type="number"
                      min={1}
                      dir="ltr"
                      value={rewardDiamonds}
                      onChange={(e) => setRewardDiamonds(e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-cyan-300"
                    />
                  </div>
                )}
              </div>
              {(db.globalRewards?.length ?? 0) > 0 && (
                <div className="text-[11px] text-slate-400 pt-1">
                  آخرین پاداش: {db.globalRewards![0].recipientCountryIds.length} کشور فعال (
                  {db.globalRewards![0].treasuryAmount > 0 ? `+${db.globalRewards![0].treasuryAmount.toLocaleString('en-US')} پول ` : ''}
                  {db.globalRewards![0].diamondAmount > 0 ? `+${db.globalRewards![0].diamondAmount.toLocaleString('en-US')} الماس` : ''}
                  )
                </div>
              )}
            </div>
          </div>
        )}

        {(recipeFilter === 'military' || recipeFilter === 'all') && (
          <div className="mt-2 pt-4 border-t border-slate-800 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  ⚔️ قدرت واحدهای نظامی متعارف در لشکرکشی خودکار (۰٪ تا ۲۰۰٪)
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  هماهنگ با منوی «⚔️ تنظیم قدرت واحدهای نظامی» در پنل مالک تلگرام (پیش‌فرض هر واحد: ۱۰۰٪)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingMilMultipliers}
                  onClick={() => void saveMilitaryMultipliers(true)}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-medium"
                >
                  بازنشانی به ۱۰۰٪
                </button>
                <button
                  type="button"
                  disabled={savingMilMultipliers}
                  onClick={() => void saveMilitaryMultipliers(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingMilMultipliers ? 'در حال ذخیره...' : 'ذخیره قدرت واحدهای نظامی'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {CAMPAIGN_UNIT_POWER_SPECS.map((spec) => (
                <div key={spec.key} className="flex flex-col gap-1 bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                  <label className="text-[11px] text-slate-300 truncate">{spec.label}</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={200}
                      dir="ltr"
                      value={militaryMultipliers[spec.key] ?? 100}
                      onChange={(e) =>
                        setMilitaryMultipliers({
                          ...militaryMultipliers,
                          [spec.key]: clampCampaignUnitMultiplier(e.target.value),
                        })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono-tabular text-emerald-300"
                    />
                    <span className="text-[11px] text-slate-400">%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Free Market & Resource Rates + Bot Suggestion */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <Store className="w-4 h-4 text-emerald-400" />
              مدیریت بازار آزاد و نرخ منابع (پکی ۷ کالا + نوسان صعودی/نزولی)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              نرخ بسته، شرایط خرید چندمحصولی (با قابلیت فعال/خاموش کردن هر شرط)، قیمت فروش و درصد صعود یا نزول بازار را تنظیم کنید.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1">
              <span className="text-[11px] text-slate-400">ریست روزانه:</span>
              <input
                type="text"
                dir="ltr"
                value={marketResetTime}
                onChange={(e) => setMarketResetTime(e.target.value)}
                className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono-tabular text-slate-100"
              />
              <button
                type="button"
                onClick={handleSaveMarketResetTime}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-emerald-300"
              >
                ثبت ساعت
              </button>
            </div>
            <button
              type="button"
              disabled={savingMarketId === 'all'}
              onClick={() => handleResetMarketInventory('all')}
              className="px-3 py-2 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-200 text-xs font-medium disabled:opacity-50"
            >
              ریست کل موجودی‌ها
            </button>
            <button
              type="button"
              disabled={suggestLoading}
              onClick={() => handleBotSuggestion('preview')}
              className="px-3.5 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
            >
              <Bot className="w-4 h-4" />
              {suggestLoading ? 'در حال تحلیل...' : 'پیشنهاد بات (نوسان بازار)'}
            </button>
            {db.pendingMarketSuggestion && (
              <button
                type="button"
                disabled={suggestLoading}
                onClick={() => handleBotSuggestion('apply')}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                اعمال پیشنهاد بات
              </button>
            )}
          </div>
        </div>

        {db.pendingMarketSuggestion && (
          <div className="bg-amber-950/25 border border-amber-500/40 rounded-xl p-4 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-200">
                {db.pendingMarketSuggestion.headline}
              </span>
              <span className="text-[11px] font-mono-tabular text-slate-400">
                {new Date(db.pendingMarketSuggestion.generatedAt).toLocaleTimeString('fa-IR')}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
              {db.pendingMarketSuggestion.items.map((sug) => (
                <div
                  key={sug.itemId}
                  className="bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-slate-100 shrink-0">{sug.label}</span>
                  <span
                    className={`text-[11px] truncate ${
                      sug.trendPercent > 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {sug.sampleSummary}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Add New Market Item */}
        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-slate-400">نام کالای جدید</label>
            <input
              type="text"
              value={newMarketLabel}
              onChange={(e) => setNewMarketLabel(e.target.value)}
              placeholder="مثال: ⛽️ بنزین ویژه"
              className="w-36 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-slate-400">منبع هدف</label>
            <select
              value={newMarketResource}
              onChange={(e) => setNewMarketResource(e.target.value as UpgradeResourceKey)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100"
            >
              {RESOURCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-slate-400">قیمت ۱ واحد خرید</label>
            <input
              type="number"
              dir="ltr"
              min={1}
              value={newMarketBuyPrice}
              onChange={(e) => setNewMarketBuyPrice(e.target.value)}
              className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-slate-400">قیمت ۱ واحد فروش</label>
            <input
              type="number"
              dir="ltr"
              min={1}
              value={newMarketSellPrice}
              onChange={(e) => setNewMarketSellPrice(e.target.value)}
              className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-slate-400">موجودی روزانه</label>
            <input
              type="number"
              dir="ltr"
              min={0}
              value={newMarketDailyLimit}
              onChange={(e) => setNewMarketDailyLimit(e.target.value)}
              className="w-28 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <button
            type="button"
            disabled={!newMarketLabel.trim()}
            onClick={handleAddMarketItem}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-medium"
          >
            + افزودن کالا
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {draftMarketItems.map((item) => {
            const effCosts = getEffectiveBuyCosts(item);
            const effSell = getEffectiveSellPrice(item);
            const unitBuyRates = getMarketUnitBuyRates(item);
            const unitSell = getMarketUnitSellRate(item);
            const sellLabel = RESOURCE_OPTIONS.find((o) => o.value === item.sellResource)?.label ?? item.sellResource;
            const trendClamped = clampTrendPercent(item.trendPercent);
            const remStock = item.dailyRemaining ?? item.dailyLimit ?? 100000;
            const dailyLimit = item.dailyLimit ?? 100000;
            const soldToday = item.dailySold ?? 0;

            return (
              <div
                key={item.id}
                className={`bg-slate-950/70 border rounded-xl p-4 flex flex-col gap-3 ${
                  item.enabled === false
                    ? 'border-rose-500/40 opacity-80'
                    : remStock <= 0
                      ? 'border-amber-500/40'
                      : 'border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                      {item.label}
                      {item.enabled === false && <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">غیرفعال</span>}
                      {item.enabled !== false && remStock <= 0 && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">اتمام موجودی</span>}
                    </span>
                    <span
                      className={`text-[11px] flex items-center gap-1 mt-0.5 ${
                        trendClamped > 0
                          ? 'text-emerald-300'
                          : trendClamped < 0
                            ? 'text-rose-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {trendClamped > 0 ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : trendClamped < 0 ? (
                        <TrendingDown className="w-3 h-3" />
                      ) : null}
                      {formatTrendBadge(trendClamped)}
                    </span>
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.enabled !== false}
                      onChange={(e) =>
                        updateMarketDraft(item.id, (m) => ({ ...m, enabled: e.target.checked }))
                      }
                    />
                    فعال
                  </label>
                </div>

                {/* Daily Inventory & Stock Controls */}
                <div className="grid grid-cols-2 gap-2 bg-slate-900/60 border border-slate-800/80 rounded-lg p-2.5">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] text-slate-400">سقف روزانه:</span>
                    <input
                      type="number"
                      min={0}
                      dir="ltr"
                      value={dailyLimit}
                      onChange={(e) => {
                        const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                        updateMarketDraft(item.id, (m) => ({ ...m, dailyLimit: val }));
                      }}
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono-tabular text-slate-100"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] text-slate-400">باقی‌مانده فعلی (فروش امروز: {soldToday.toLocaleString('en-US')}):</span>
                    <input
                      type="number"
                      min={0}
                      dir="ltr"
                      value={remStock}
                      onChange={(e) => {
                        const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                        updateMarketDraft(item.id, (m) => ({ ...m, dailyRemaining: val }));
                      }}
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono-tabular text-emerald-300"
                    />
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
                    <span>ضریب پایه (packSize):</span>
                    <input
                      type="number"
                      min={1}
                      dir="ltr"
                      value={item.packSize}
                      onChange={(e) => {
                        const val = Math.max(1, Math.round(Number(e.target.value) || 0));
                        updateMarketDraft(item.id, (m) => ({ ...m, packSize: val }));
                      }}
                      className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-xs font-mono-tabular text-slate-200"
                    />
                  </div>
                </div>

                {/* Trend Percent Controls */}
                <div className="flex flex-col gap-1.5 bg-slate-900/60 border border-slate-800/80 rounded-lg p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-300">درصد صعود / نزول بازار (٪):</span>
                    <input
                      type="number"
                      min={-75}
                      max={250}
                      dir="ltr"
                      value={item.trendPercent}
                      onChange={(e) => {
                        const val = clampTrendPercent(Number(e.target.value) || 0);
                        updateMarketDraft(item.id, (m) => ({ ...m, trendPercent: val }));
                      }}
                      className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {[-25, -10, 0, 15, 30].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => updateMarketDraft(item.id, (m) => ({ ...m, trendPercent: preset }))}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono-tabular border ${
                          trendClamped === preset
                            ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {preset > 0 ? `+${preset}%` : `${preset}%`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Multi-condition Buy Costs */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] text-slate-400">شرایط خرید هر بسته (پایه قبل از نوسان):</span>
                  {item.buyCosts.map((cost, idx) => {
                    const isEnabled = cost.enabled !== false;
                    const activeCount = item.buyCosts.filter((c) => c.enabled !== false).length;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center gap-1.5 ${isEnabled ? '' : 'opacity-55'}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isEnabled && activeCount <= 1) {
                              setStatusMsg('حداقل یک شرط خرید باید فعال باقی بماند.');
                              return;
                            }
                            updateMarketDraft(item.id, (m) => ({
                              ...m,
                              buyCosts: m.buyCosts.map((c, cIdx) =>
                                cIdx === idx ? { ...c, enabled: !isEnabled } : c,
                              ),
                            }));
                          }}
                          className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium shrink-0 ${
                            isEnabled
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-slate-900 border-slate-700 text-slate-400'
                          }`}
                        >
                          {isEnabled ? 'فعال' : 'خاموش'}
                        </button>
                        <select
                          value={cost.resource}
                          onChange={(e) => {
                            const nextRes = e.target.value as UpgradeResourceKey;
                            updateMarketDraft(item.id, (m) => ({
                              ...m,
                              buyCosts: m.buyCosts.map((c, cIdx) =>
                                cIdx === idx ? { ...c, resource: nextRes } : c,
                              ),
                            }));
                          }}
                          className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                        >
                          {RESOURCE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          dir="ltr"
                          value={cost.amount}
                          onChange={(e) => {
                            const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                            updateMarketDraft(item.id, (m) => ({
                              ...m,
                              buyCosts: m.buyCosts.map((c, cIdx) =>
                                cIdx === idx ? { ...c, amount: val } : c,
                              ),
                            }));
                          }}
                          className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                        />
                        {item.buyCosts.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateMarketDraft(item.id, (m) => {
                                const next = m.buyCosts.filter((_, cIdx) => cIdx !== idx);
                                if (!next.some((c) => c.enabled !== false) && next[0]) {
                                  next[0] = { ...next[0], enabled: true };
                                }
                                return { ...m, buyCosts: next };
                              })
                            }
                            title="حذف شرط"
                            className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/40 hover:text-red-300 text-slate-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Sell Payout */}
                <div className="flex flex-col gap-1 pt-1 border-t border-slate-800/60">
                  <span className="text-[11px] text-slate-400">دریافتی فروش هر بسته (پایه):</span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={item.sellResource}
                      onChange={(e) => {
                        const nextRes = e.target.value as UpgradeResourceKey;
                        updateMarketDraft(item.id, (m) => ({ ...m, sellResource: nextRes }));
                      }}
                      className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      {RESOURCE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      dir="ltr"
                      value={item.sellPrice}
                      onChange={(e) => {
                        const val = Math.max(1, Math.round(Number(e.target.value) || 0));
                        updateMarketDraft(item.id, (m) => ({ ...m, sellPrice: val }));
                      }}
                      className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-amber-300 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Live Calculated Rate Preview */}
                <div className="text-[11px] bg-slate-900/50 border border-slate-800/70 rounded-lg px-2.5 py-2 text-slate-300 flex flex-col gap-1">
                  <div>
                    قیمت خرید هر ۱ واحد:{' '}
                    <span className="font-mono-tabular text-emerald-300">
                      {unitBuyRates
                        .map((c) => {
                          const lbl = RESOURCE_OPTIONS.find((o) => o.value === c.resource)?.label ?? c.resource;
                          return `${Math.round(c.unitRate * 100) / 100} ${lbl}`;
                        })
                        .join(' + ')}
                    </span>
                  </div>
                  <div>
                    قیمت فروش هر ۱ واحد:{' '}
                    <span className="font-mono-tabular text-amber-300">
                      {(Math.round(unitSell.unitRate * 100) / 100).toLocaleString('en-US')} {sellLabel}
                    </span>
                    {' | '}
                    کل فروش پایه:{' '}
                    <span className="font-mono-tabular text-slate-400">{effSell.toLocaleString('en-US')}</span>
                  </div>
                  <div className="text-slate-400">
                    نرخ پایه بسته: {effCosts.map((c) => `${c.amount.toLocaleString('en-US')}`).join(' + ')}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 mt-auto border-t border-slate-800/70">
                  <div className="flex items-center gap-1.5">
                    {item.buyCosts.length < 4 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateMarketDraft(item.id, (m) => ({
                            ...m,
                            buyCosts: [...m.buyCosts, { resource: 'workforce', amount: 50, enabled: true }],
                          }))
                        }
                        className="px-2 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        شرط
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={savingMarketId === item.id}
                      onClick={() => handleResetMarketInventory(item.id)}
                      className="px-2 py-1.5 rounded-lg border border-indigo-500/40 hover:bg-indigo-500/20 text-indigo-300 text-xs flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      ریست موجودی
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={savingMarketId === item.id}
                    onClick={() => handleSaveMarketItem(item)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingMarketId === item.id ? 'در حال ذخیره...' : 'ذخیره'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Auto Backup 00:00 & Manual Snapshot */}
        <section className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-100">بک‌آپ خودکار شبانه (00:00) و دستی</h2>
              <p className="text-xs text-slate-400 mt-1">
                هر شب ساعت 00:00 به وقت تهران، سیستم به‌طور خودکار از تمامی اعداد، جمعیت شهرها، بودجه و موشک‌ها بک‌آپ اتمیک می‌گیرد.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs bg-slate-950/60 border border-slate-800 rounded-lg p-3.5">
            <div>
              <span className="text-slate-400 block">زمان آخرین بک‌آپ 00:00</span>
              <span className="font-mono-tabular text-slate-200 mt-1 block">
                {db.settings.lastAutoBackupAt
                  ? new Date(db.settings.lastAutoBackupAt).toLocaleString('fa-IR')
                  : 'در انتظار ساعت 00:00'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">وضعیت دیتابیس</span>
              <span className="font-mono-tabular text-emerald-300 mt-1 block">
                v{db.version ?? 2} · اتمیک + فایل آینه
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">تعداد فایل‌های بک‌آپ</span>
              <span className="font-mono-tabular text-slate-200 mt-1 block">{backups.length} فایل</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCreateBackup}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              گرفتن بک‌آپ فوری
            </button>
            <a
              href={buildApiUrl('/api/backups/download')}
              className="px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              دانلود مستقیم دیتابیس فعلی
            </a>
            <a
              href={buildApiUrl('/api/leaders/export?format=html')}
              className="px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-medium flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              گزارش لیدرها HTML
            </a>
            <a
              href={buildApiUrl('/api/leaders/export?format=txt')}
              className="px-3.5 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              گزارش لیدرها TXT
            </a>
          </div>

          <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg overflow-hidden max-h-[240px] overflow-y-auto">
            {backups.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">هنوز بک‌آپ ذخیره‌شده‌ای وجود ندارد.</div>
            ) : (
              backups.map((b) => (
                <div key={b.filename} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-slate-200 truncate">{b.filename}</div>
                    <div className="text-slate-500 font-mono-tabular">
                      {b.type === 'auto' ? 'خودکار 00:00' : 'دستی'} · {(b.sizeBytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <a
                    href={buildApiUrl(`/api/backups/file/${encodeURIComponent(b.filename)}`)}
                    className="px-2.5 py-1.5 rounded border border-slate-700 hover:bg-slate-800 text-slate-200 flex items-center gap-1 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    دانلود
                  </a>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Import DB + Bot Settings */}
        <section className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-slate-100">وارد کردن دیتابیس (گزینه ۶)</h2>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleFileSelect}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-medium flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                انتخاب فایل JSON از سیستم
              </button>
            </div>
            <textarea
              rows={3}
              dir="ltr"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='{"version": 1, "countries": [...]}'
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              disabled={!importText.trim()}
              onClick={() => handleImportJson(importText)}
              className="self-start px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-medium"
            >
              وارد کردن و جایگزینی دیتابیس
            </button>
          </div>

          <form onSubmit={handleSaveSettings} className="pt-4 border-t border-slate-800 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-slate-200">تنظیمات ربات، کانال‌ها و شاپ الماس</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">آیدی چنل اصلی (Join Us Now!)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">آیدی چنل نیوز (بیانیه، موشک، تجارت و لشکرکشی)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={eventsChannelId || statementChannelId}
                  onChange={(e) => {
                    setEventsChannelId(e.target.value);
                    setStatementChannelId(e.target.value);
                  }}
                  placeholder="@WOP_News یا -100..."
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">آیدی چنل آپدیت‌ها (اطلاعیه نسخه‌های جدید)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={updatesChannelId}
                  onChange={(e) => setUpdatesChannelId(e.target.value)}
                  placeholder="@WOP_Updates یا -100..."
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">گروه و تاپیک اصلی (Main Group — آیدی یا لینک تاپیک)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={mainGroupId}
                    onChange={(e) => setMainGroupId(e.target.value)}
                    placeholder="-1001234567890 یا https://t.me/c/.../..."
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={mainGroupTopicId}
                    onChange={(e) => setMainGroupTopicId(e.target.value)}
                    placeholder="Topic ID"
                    title="آیدی تاپیک (اختیاری)"
                    className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">ساعت گزارش خودکار روزانه گروه اصلی (تهران HH:MM)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={mainGroupReportTime}
                    onChange={(e) => setMainGroupReportTime(e.target.value)}
                    placeholder="00:00"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                  <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={mainGroupReportEnabled}
                      onChange={(e) => setMainGroupReportEnabled(e.target.checked)}
                    />
                    گزارش فعال
                  </label>
                  <button
                    type="button"
                    disabled={sendingMainGroupReport || !db.settings.mainGroupId}
                    onClick={handleSendMainGroupReportNow}
                    className="px-2.5 py-2 rounded-lg text-[11px] font-bold bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 hover:bg-indigo-500/30 disabled:opacity-50 whitespace-nowrap"
                  >
                    {sendingMainGroupReport ? 'ارسال...' : 'ارسال گزارش'}
                  </button>
                </div>
              </div>
              <div className="sm:col-span-2 rounded-lg border border-amber-500/30 bg-amber-950/15 p-3 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">🏆 گزارش روزانه برترین‌ها (چنل نیوز — Quote)</span>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={topRankingsCfg.enabled}
                        onChange={(e) => setTopRankingsCfg({ ...topRankingsCfg, enabled: e.target.checked })}
                      />
                      ارسال خودکار
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={topRankingsCfg.showValues}
                        onChange={(e) => setTopRankingsCfg({ ...topRankingsCfg, showValues: e.target.checked })}
                      />
                      نمایش عدد خزانه/جمعیت
                    </label>
                    <button
                      type="button"
                      disabled={sendingTopRankings || !(db.settings.eventsChannelId || db.settings.statementChannelId)}
                      onClick={handleSendTopRankingsNow}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500/20 border border-amber-500/40 text-amber-200 hover:bg-amber-500/30 disabled:opacity-50 whitespace-nowrap"
                    >
                      {sendingTopRankings ? 'ارسال...' : 'ارسال همین الان'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">ساعت ارسال (HH:MM):</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={topRankingsCfg.sendTime}
                      onChange={(e) => setTopRankingsCfg({ ...topRankingsCfg, sendTime: e.target.value })}
                      placeholder="23:30"
                      className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono-tabular text-slate-100"
                    />
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">نفرات:</span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={topRankingsCfg.topCount}
                      onChange={(e) =>
                        setTopRankingsCfg({
                          ...topRankingsCfg,
                          topCount: Math.max(1, Math.min(10, Number(e.target.value) || 3)),
                        })
                      }
                      className="w-16 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono-tabular text-slate-100"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['treasury', '💰 خزانه'],
                        ['missiles', '🚀 موشک'],
                        ['military', '⚔️ نظامی'],
                        ['population', '👥 جمعیت'],
                        ['technology', '🧠 تکنولوژی'],
                        ['buildings', '🏗 ساختمان'],
                        ['diamonds', '💎 الماس'],
                        ['resources', '📦 منابع'],
                      ] as Array<[TopRankingCategoryKey, string]>
                    ).map(([catKey, label]) => {
                      const active = topRankingsCfg.categories.includes(catKey);
                      return (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() => {
                            if (active && topRankingsCfg.categories.length <= 1) return;
                            const next = active
                              ? topRankingsCfg.categories.filter((k) => k !== catKey)
                              : ALL_TOP_RANKING_CATEGORIES.filter(
                                  (k) => k === catKey || topRankingsCfg.categories.includes(k),
                                );
                            setTopRankingsCfg({ ...topRankingsCfg, categories: next });
                          }}
                          className={`px-2 py-1 rounded text-[11px] border ${
                            active
                              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                              : 'bg-slate-900 border-slate-700 text-slate-400'
                          }`}
                        >
                          {label} {active ? '✅' : '❌'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">چنل Payment Debugs (تایید/رد رسید شاپ)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={paymentDebugChannelId}
                  onChange={(e) => setPaymentDebugChannelId(e.target.value)}
                  placeholder="@WOP_PayDebug یا -100..."
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">آیدی پشتیبانی (دکمه هنگام رد واریزی)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={supportId}
                  onChange={(e) => setSupportId(e.target.value)}
                  placeholder="@WOP_Support"
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">شماره کارت بانکی شاپ</label>
                <input
                  type="text"
                  dir="ltr"
                  value={paymentCardNumber}
                  onChange={(e) => setPaymentCardNumber(e.target.value)}
                  placeholder="0000-0000-0000-0000"
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">نام صاحب کارت</label>
                <input
                  type="text"
                  value={paymentCardHolder}
                  onChange={(e) => setPaymentCardHolder(e.target.value)}
                  placeholder="نام و نام خانوادگی"
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="text-xs text-slate-400">محدوده یکبار مصرف بودن \setleader</label>
                <select
                  value={setLeaderScope}
                  onChange={(e) => setSetLeaderScope(e.target.value as 'per_country' | 'global')}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="per_country">یکبار برای هر کشور در دیتابیس</option>
                  <option value="global">فقط یکبار در کل دیتابیس</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
              >
                ذخیره تنظیمات
              </button>
              <button
                type="button"
                onClick={handleToggleBot}
                className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 border ${
                  db.settings.botEnabled
                    ? 'bg-red-600/15 border-red-500/40 text-red-300 hover:bg-red-600/25'
                    : 'bg-emerald-600/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/25'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {db.settings.botEnabled ? 'خاموش کردن ربات (گزینه ۱۰)' : 'روشن کردن ربات (گزینه ۱۰)'}
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-slate-800 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-sky-400" />
                انتشار اطلاعیه در چنل آپدیت‌ها
              </h3>
              <span className="text-xs font-mono-tabular text-slate-400" dir="ltr">
                {db.settings.updatesChannelId ? db.settings.updatesChannelId : 'چنل آپدیت‌ها ثبت نشده'}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              متن تغییرات را ویرایش یا تایید کنید؛ هنگام ارسال، آیدی چنل آپدیت‌ها به‌صورت خودکار در انتهای پیام درج می‌شود.
            </p>
            <textarea
              rows={5}
              value={updatePostText}
              onChange={(e) => setUpdatePostText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-sky-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-400" />
                چنل نیوز: <span className="font-mono-tabular text-slate-300" dir="ltr">{db.settings.eventsChannelId ?? db.settings.statementChannelId ?? 'غیرفعال'}</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUpdatePostText(LATEST_UPDATE_DEFAULT_TEXT)}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
                >
                  بازگردانی متن آخرین آپدیت‌ها
                </button>
                <button
                  type="button"
                  disabled={publishingUpdate || !db.settings.updatesChannelId || !updatePostText.trim()}
                  onClick={handlePublishUpdate}
                  className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {publishingUpdate ? 'در حال ارسال...' : 'انتشار در چنل آپدیت‌ها'}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Diamond Shop Packages Editor */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <Gem className="w-4 h-4 text-emerald-400" />
              مدیریت پکیج‌ها و لیست قیمت الماس شاپ (💎)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              دکمه‌های شاپ داخل گروه بر اساس پکیج‌های زیر با ایموجی الماس نمایش داده می‌شوند.
            </p>
          </div>
          <form onSubmit={handleAddPackage} className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              dir="ltr"
              placeholder="تعداد الماس"
              value={newPkgDiamonds}
              onChange={(e) => setNewPkgDiamonds(e.target.value)}
              className="w-28 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="number"
              min={1}
              dir="ltr"
              placeholder="قیمت (تومان)"
              value={newPkgPrice}
              onChange={(e) => setNewPkgPrice(e.target.value)}
              className="w-32 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={!newPkgDiamonds || !newPkgPrice}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              افزودن پکیج
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {draftPackages.map((pkg) => (
            <div
              key={pkg.id}
              className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-300">
                  💎 {pkg.diamonds.toLocaleString('en-US')} الماس
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={savingPkgId === pkg.id}
                    onClick={() => handleSavePackage(pkg)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs flex items-center gap-1"
                  >
                    <Save className="w-3 h-3" />
                    ذخیره
                  </button>
                  <button
                    type="button"
                    disabled={draftPackages.length <= 1}
                    onClick={() => handleDeletePackage(pkg.id)}
                    className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/40 hover:text-red-300 disabled:opacity-30 text-slate-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">تعداد الماس</label>
                  <input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={pkg.diamonds}
                    onChange={(e) => {
                      const val = Math.max(1, Math.round(Number(e.target.value) || 0));
                      setDraftPackages((prev) =>
                        prev.map((p) => (p.id === pkg.id ? { ...p, diamonds: val } : p)),
                      );
                    }}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">قیمت (تومان)</label>
                  <input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={pkg.priceToman}
                    onChange={(e) => {
                      const val = Math.max(1, Math.round(Number(e.target.value) || 0));
                      setDraftPackages((prev) =>
                        prev.map((p) => (p.id === pkg.id ? { ...p, priceToman: val } : p)),
                      );
                    }}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono-tabular text-amber-300 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trade Channel, Convoy Media (Sea & Air) & Launch Text Templates */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-emerald-400" />
              تنظیمات تجارت، عکس‌های کاروان دریایی/هوایی و متن حرکت
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              آیدی چنل اطلاع‌رسانی تجارت، مدت زمان رسیدن کاروان، عکس اختصاصی کاروان دریایی و هوایی و متن زیر تصویر را مدیریت کنید.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void saveAllSettings('تنظیمات تجارت، تصاویر و متن‌های کاروان ذخیره و در ربات اعمال شد.')}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            ذخیره تنظیمات تجارت
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">آیدی چنل تجارت (پست حرکت کاروان + دکمه حمله موشکی)</label>
            <input
              type="text"
              dir="ltr"
              value={tradeChannelId}
              onChange={(e) => setTradeChannelId(e.target.value)}
              placeholder="@WOP_Trade یا -100..."
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">مدت زمان رسیدن محموله (ثانیه — پیش‌فرض ۲۴۰ / ۴ دقیقه)</label>
            <input
              type="number"
              min={15}
              max={3600}
              dir="ltr"
              value={tradeTransitSeconds}
              onChange={(e) => setTradeTransitSeconds(Math.max(15, Number(e.target.value) || 240))}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-emerald-300 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Sea Trade Photo & Text */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-cyan-300 flex items-center gap-2">
                <Ship className="w-4 h-4" />
                عکس و متن تجارت دریایی
              </span>
              <button
                type="button"
                onClick={() => void handleResetTradePhoto('sea')}
                className="text-[11px] text-slate-400 hover:text-slate-200 underline"
              >
                بازگردانی تصویر پیش‌فرض
              </button>
            </div>
            <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900 aspect-video flex items-center justify-center">
              <img
                src={
                  tradeSeaPhoto && (tradeSeaPhoto.startsWith('/') || tradeSeaPhoto.startsWith('http'))
                    ? tradeSeaPhoto
                    : '/photos/seatrade.jpg'
                }
                alt="تصویر تجارت دریایی"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={seaPhotoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleTradePhotoUpload('sea', file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={uploadingPhotoRoute === 'sea'}
                onClick={() => seaPhotoInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-100 flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadingPhotoRoute === 'sea' ? 'در حال آپلود...' : 'آپلود عکس جدید دریایی'}
              </button>
              <input
                type="text"
                dir="ltr"
                value={tradeSeaPhoto}
                onChange={(e) => setTradeSeaPhoto(e.target.value)}
                placeholder="لینک عکس یا Telegram file_id (اختیاری)"
                className="flex-1 min-w-[180px] bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-400">متن شروع محموله دریایی</label>
              <textarea
                rows={4}
                value={tradeSeaLaunchText}
                onChange={(e) => setTradeSeaLaunchText(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 leading-relaxed"
              />
            </div>
          </div>

          {/* Air Trade Photo & Text */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-amber-300 flex items-center gap-2">
                <Plane className="w-4 h-4" />
                عکس و متن تجارت هوایی
              </span>
              <button
                type="button"
                onClick={() => void handleResetTradePhoto('air')}
                className="text-[11px] text-slate-400 hover:text-slate-200 underline"
              >
                بازگردانی تصویر پیش‌فرض
              </button>
            </div>
            <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900 aspect-video flex items-center justify-center">
              <img
                src={
                  tradeAirPhoto && (tradeAirPhoto.startsWith('/') || tradeAirPhoto.startsWith('http'))
                    ? tradeAirPhoto
                    : '/trade-media/trade_air_convoy_1796593053511.jpg'
                }
                alt="تصویر تجارت هوایی"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={airPhotoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleTradePhotoUpload('air', file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={uploadingPhotoRoute === 'air'}
                onClick={() => airPhotoInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-100 flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadingPhotoRoute === 'air' ? 'در حال آپلود...' : 'آپلود عکس جدید هوایی'}
              </button>
              <input
                type="text"
                dir="ltr"
                value={tradeAirPhoto}
                onChange={(e) => setTradeAirPhoto(e.target.value)}
                placeholder="لینک عکس یا Telegram file_id (اختیاری)"
                className="flex-1 min-w-[180px] bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-400">متن شروع محموله هوایی</label>
              <textarea
                rows={4}
                value={tradeAirLaunchText}
                onChange={(e) => setTradeAirLaunchText(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 leading-relaxed"
              />
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-400">
          متغیرهای قابل استفاده در متن: <span className="font-mono-tabular text-emerald-300">{'{fromCountry}'}</span> ·{' '}
          <span className="font-mono-tabular text-emerald-300">{'{toCountry}'}</span> ·{' '}
          <span className="font-mono-tabular text-emerald-300">{'{fromCity}'}</span> ·{' '}
          <span className="font-mono-tabular text-emerald-300">{'{toCity}'}</span> ·{' '}
          <span className="font-mono-tabular text-emerald-300">{'{offer}'}</span> ·{' '}
          <span className="font-mono-tabular text-emerald-300">{'{want}'}</span> ·{' '}
          <span className="font-mono-tabular text-emerald-300">{'{seconds}'}</span>
        </p>
      </section>

      {/* Country Role & Development Config */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              تنظیمات تکنولوژی، ساختمان‌ها، امنیت، بهداشت، بیکاری و رفاه عمومی (سقف ۱۰۰)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              تکنولوژی با هزینه پلکانی پول ارتقا می‌یابد و سقف لول ساختمان‌ها (بانک و کارخانه‌ها) را کنترل می‌کند. امنیت، بهداشت، بیکاری و رفاه مستقل از تکنولوژی هستند.
            </p>
          </div>
          <button
            type="button"
            disabled={savingDevConfig}
            onClick={() => void saveDevelopmentConfig()}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            {savingDevConfig ? 'در حال ذخیره...' : 'ذخیره تنظیمات توسعه و رول'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 flex flex-col gap-1">
            <label className="text-xs text-slate-400">جدول هزینه پلکانی تکنولوژی (اعداد با کاما جدا شوند)</label>
            <input
              type="text"
              dir="ltr"
              value={techCostText}
              onChange={(e) => setTechCostText(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">افزایش هزینه هر پله پس از جدول</label>
            <input
              type="number"
              min={0}
              dir="ltr"
              value={devConfig.techExtraStepCost}
              onChange={(e) => setDevConfig({ ...devConfig, techExtraStepCost: Number(e.target.value) || 0 })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">افزایش تکنولوژی هر ارتقا</label>
            <input
              type="number"
              min={1}
              max={100}
              dir="ltr"
              value={devConfig.techGainPerUpgrade}
              onChange={(e) => setDevConfig({ ...devConfig, techGainPerUpgrade: Math.max(1, Number(e.target.value) || 1) })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">سقف لول ساختمان‌ها</label>
            <input
              type="number"
              min={2}
              max={30}
              dir="ltr"
              value={devConfig.buildingMaxLevel}
              onChange={(e) => setDevConfig({ ...devConfig, buildingMaxLevel: Math.max(2, Number(e.target.value) || 10) })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">هزینه نیروی کار امنیت</label>
            <input
              type="number"
              min={0}
              dir="ltr"
              value={devConfig.securityWorkforceCost}
              onChange={(e) => setDevConfig({ ...devConfig, securityWorkforceCost: Math.max(0, Number(e.target.value) || 0) })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">هزینه پول بهداشت</label>
            <input
              type="number"
              min={0}
              dir="ltr"
              value={devConfig.healthMoneyCost}
              onChange={(e) => setDevConfig({ ...devConfig, healthMoneyCost: Math.max(0, Number(e.target.value) || 0) })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">هزینه پول اشتغال‌زایی</label>
            <input
              type="number"
              min={0}
              dir="ltr"
              value={devConfig.unemploymentMoneyCost}
              onChange={(e) => setDevConfig({ ...devConfig, unemploymentMoneyCost: Math.max(0, Number(e.target.value) || 0) })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">نیروی کار اشتغال‌زایی</label>
            <input
              type="number"
              min={0}
              dir="ltr"
              value={devConfig.unemploymentWorkforceCost}
              onChange={(e) => setDevConfig({ ...devConfig, unemploymentWorkforceCost: Math.max(0, Number(e.target.value) || 0) })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">هزینه طرح رفاه عمومی</label>
            <input
              type="number"
              min={0}
              dir="ltr"
              value={devConfig.welfareMoneyCost}
              onChange={(e) => setDevConfig({ ...devConfig, welfareMoneyCost: Math.max(0, Number(e.target.value) || 0) })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">افت رفاه در حمله موشکی</label>
            <input
              type="number"
              min={0}
              max={50}
              dir="ltr"
              value={devConfig.welfarePenaltyOnAttack}
              onChange={(e) => setDevConfig({ ...devConfig, welfarePenaltyOnAttack: Math.max(0, Number(e.target.value) || 0) })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
            />
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800 flex flex-col gap-2">
          <div className="text-xs font-semibold text-slate-300">حداقل تکنولوژی لازم برای ارتقای ساختمان‌ها (لول ۲ تا {devConfig.buildingMaxLevel})</div>
          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2">
            {Array.from({ length: Math.max(1, devConfig.buildingMaxLevel - 1) }, (_, idx) => idx + 2).map((lvl) => (
              <div key={lvl} className="flex flex-col gap-1">
                <label className="text-[11px] text-slate-400">لول {lvl}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  dir="ltr"
                  value={devConfig.buildingTechRequirements[String(lvl)] ?? Math.min(100, (lvl - 1) * 10)}
                  onChange={(e) =>
                    setDevConfig({
                      ...devConfig,
                      buildingTechRequirements: {
                        ...devConfig.buildingTechRequirements,
                        [String(lvl)]: Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))),
                      },
                    })
                  }
                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono-tabular text-slate-100"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Reset & Bot API Token Switcher */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-3">
          <h2 className="text-base font-semibold text-slate-100">ریست اطلاعات دیتابیس (گزینه ۷)</h2>
          <p className="text-xs text-slate-400">
            پیش از هر ریست، به‌طور خودکار یک بک‌آپ ایمن در سرور ذخیره می‌شود تا اطلاعات از بین نرود.
          </p>

          {resetConfirmStep === 'none' ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setResetConfirmStep('leaders')}
                className="px-3.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-medium flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                ریست رهبرها و خریدها
              </button>
              <button
                type="button"
                onClick={() => setResetConfirmStep('full')}
                className="px-3.5 py-2 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-medium flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                ریست کامل دیتابیس
              </button>
            </div>
          ) : (
            <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-700/50 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-red-200">
                {resetConfirmStep === 'full'
                  ? 'آیا از ریست کامل دیتابیس مطمئن هستید؟'
                  : 'آیا از ریست رهبرها و خریدهای فروشگاه مطمئن هستید؟'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleReset(resetConfirmStep === 'full' ? 'full' : 'leaders_and_purchases')}
                  className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-medium"
                >
                  بله، اجرا شود
                </button>
                <button
                  type="button"
                  onClick={() => setResetConfirmStep('none')}
                  className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
                >
                  انصراف
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-2">
          <h2 className="text-base font-semibold text-slate-100">تنظیم ۲ مالک اصلی در سورس</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            آیدی عددی ۲ مالک اصلی در فایل <span className="font-mono-tabular text-slate-200">src/bot/config.ts</span> داخل ثابت{' '}
            <span className="font-mono-tabular text-slate-200">SOURCE_OWNER_IDS</span> تنظیم می‌شود (مقادیر فعلی:{' '}
            <span className="font-mono-tabular text-emerald-300">{ownerIds.join(' , ')}</span>).
          </p>
        </section>
      </div>

      {/* Owner Security, Password Change & Trusted Devices */}
      <SecuritySettingsSection
        authUser={authUser}
        onPasswordChanged={onPasswordChanged}
        onLoggedOut={onLoggedOut}
      />
    </div>
  );
};
