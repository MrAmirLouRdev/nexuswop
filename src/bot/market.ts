import type {
  BotMarketSuggestionItem,
  MarketItemConfig,
  MarketItemKey,
  MarketTransactionRecord,
  PendingMarketSuggestion,
  UpgradeResourceKey,
  WopDatabase,
} from './types.ts';

export const MARKET_ITEM_KEYS: MarketItemKey[] = [
  'gasoline',
  'workforce',
  'diesel',
  'steel',
  'iron',
  'uranium',
  'food',
];

export function isMarketItemKey(key: string): key is MarketItemKey {
  return (MARKET_ITEM_KEYS as string[]).includes(key);
}

export function isMarketItemEnabled(item: MarketItemConfig): boolean {
  return item.enabled !== false;
}

export function getMarketItemTargetResource(item: MarketItemConfig): UpgradeResourceKey {
  if (item.targetResource) return item.targetResource;
  return isMarketItemKey(item.id) ? item.id : 'food';
}

export function getMarketItemDailyLimit(item: MarketItemConfig): number {
  return typeof item.dailyLimit === 'number' && Number.isFinite(item.dailyLimit)
    ? Math.max(0, Math.round(item.dailyLimit))
    : 100000;
}

export function getMarketItemDailyRemaining(item: MarketItemConfig): number {
  if (typeof item.dailyRemaining === 'number' && Number.isFinite(item.dailyRemaining)) {
    return Math.max(0, Math.round(item.dailyRemaining));
  }
  return getMarketItemDailyLimit(item);
}

export function getMarketItemDailySold(item: MarketItemConfig): number {
  return typeof item.dailySold === 'number' && Number.isFinite(item.dailySold)
    ? Math.max(0, Math.round(item.dailySold))
    : 0;
}

export function isMarketItemSoldOut(item: MarketItemConfig): boolean {
  return getMarketItemDailyRemaining(item) <= 0;
}

export function recordMarketTransaction(
  db: WopDatabase,
  tx: Omit<MarketTransactionRecord, 'id' | 'createdAt'> & { createdAt?: string },
): MarketTransactionRecord {
  if (!Array.isArray(db.marketTransactions)) db.marketTransactions = [];
  const rec: MarketTransactionRecord = {
    id: `mtx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: tx.createdAt ?? new Date().toISOString(),
    ...tx,
  };
  db.marketTransactions.unshift(rec);
  if (db.marketTransactions.length > 500) {
    db.marketTransactions = db.marketTransactions.slice(0, 500);
  }
  return rec;
}

function getMarketScheduleDateAndTime(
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

export function runMarketDailyResetForDb(db: WopDatabase, nowMs = Date.now()): boolean {
  const timeRaw = (db.settings.marketResetTime || '00:00').trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeRaw);
  const targetHour = match ? Number(match[1]) : 0;
  const targetMinute = match ? Number(match[2]) : 0;
  const tz = db.settings.marketResetTimezone?.trim() || db.settings.mainGroupReportTimezone?.trim() || 'Asia/Tehran';

  const { dateKey, hour, minute } = getMarketScheduleDateAndTime(nowMs, tz);
  if (hour * 60 + minute < targetHour * 60 + targetMinute) {
    return false;
  }
  if (db.settings.lastMarketResetDate === dateKey || db.processedMarketResetDates?.[dateKey]) {
    return false;
  }

  const nowIso = new Date(nowMs).toISOString();
  db.settings.lastMarketResetDate = dateKey;
  if (!db.processedMarketResetDates) db.processedMarketResetDates = {};
  db.processedMarketResetDates[dateKey] = nowIso;
  const oldKeys = Object.keys(db.processedMarketResetDates);
  if (oldKeys.length > 35) {
    for (const oldKey of oldKeys.slice(0, oldKeys.length - 35)) {
      delete db.processedMarketResetDates[oldKey];
    }
  }

  for (const item of db.marketItems) {
    const before = getMarketItemDailyRemaining(item);
    const limit = getMarketItemDailyLimit(item);
    item.dailyRemaining = limit;
    item.dailySold = 0;
    item.lastResetDate = dateKey;
    recordMarketTransaction(db, {
      itemId: item.id,
      itemLabel: item.label,
      type: 'daily_reset',
      quantity: limit,
      remainingBefore: before,
      remainingAfter: limit,
      note: `ریست روزانه (${dateKey} ${timeRaw})`,
      createdAt: nowIso,
    });
  }
  return true;
}

export function normalizeItemToDirectUnitPricing(item: MarketItemConfig): void {
  const oldPack = Math.max(1, item.packSize || 1);
  if (oldPack === 1) return;
  for (const c of item.buyCosts) {
    if (c.amount > 0) {
      c.amount = Math.max(1, Math.round(c.amount / oldPack));
    }
  }
  item.sellPrice = Math.max(1, Math.round(item.sellPrice / oldPack));
  item.packSize = 1;
}

export function clampTrendPercent(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(-75, Math.min(250, Math.round(raw)));
}

export function getEffectiveTrendMultiplier(trendPercent: number): number {
  const clamped = clampTrendPercent(trendPercent);
  return Math.max(0.25, 1 + clamped / 100);
}

export function getEffectiveBuyCosts(
  item: MarketItemConfig,
): Array<{ resource: UpgradeResourceKey; amount: number; baseAmount: number }> {
  const mult = getEffectiveTrendMultiplier(item.trendPercent);
  return item.buyCosts
    .filter((c) => c.enabled !== false)
    .map((c) => ({
      resource: c.resource,
      baseAmount: c.amount,
      amount: c.amount > 0 ? Math.max(1, Math.round(c.amount * mult)) : 0,
    }));
}

export function getEffectiveSellPrice(item: MarketItemConfig): number {
  const mult = getEffectiveTrendMultiplier(item.trendPercent);
  return Math.max(1, Math.round(item.sellPrice * mult));
}

export function getMarketUnitBuyRates(
  item: MarketItemConfig,
): Array<{ resource: UpgradeResourceKey; unitRate: number; unitRounded: number }> {
  const mult = getEffectiveTrendMultiplier(item.trendPercent);
  const packDivisor = Math.max(1, item.packSize);
  return item.buyCosts
    .filter((c) => c.enabled !== false)
    .map((c) => {
      const unitRate = c.amount > 0 ? (c.amount * mult) / packDivisor : 0;
      const unitRounded = unitRate > 0 ? Math.max(1, Math.round(unitRate)) : 0;
      return {
        resource: c.resource,
        unitRate,
        unitRounded,
      };
    });
}

export function getMarketTotalBuyCosts(
  item: MarketItemConfig,
  unitsQty: number,
): Array<{ resource: UpgradeResourceKey; amount: number }> {
  const qty = Math.max(1, Math.floor(unitsQty));
  return getMarketUnitBuyRates(item).map((r) => ({
    resource: r.resource,
    amount: r.unitRate > 0 ? Math.max(1, Math.round(r.unitRate * qty)) : 0,
  }));
}

export function getMarketUnitSellRate(item: MarketItemConfig): { unitRate: number; unitRounded: number } {
  const mult = getEffectiveTrendMultiplier(item.trendPercent);
  const packDivisor = Math.max(1, item.packSize);
  const unitRate = (Math.max(1, item.sellPrice) * mult) / packDivisor;
  return {
    unitRate,
    unitRounded: Math.max(1, Math.round(unitRate)),
  };
}

export function getMarketTotalSellPayout(item: MarketItemConfig, unitsQty: number): number {
  const qty = Math.max(1, Math.floor(unitsQty));
  const { unitRate } = getMarketUnitSellRate(item);
  return Math.max(1, Math.round(unitRate * qty));
}

export function formatTrendBadge(trendPercent: number): string {
  const pct = clampTrendPercent(trendPercent);
  if (pct > 0) return `📈 صعودی (+${pct}%)`;
  if (pct < 0) return `📉 نزولی (${pct}%)`;
  return '➖ ثابت (۰٪)';
}

function formatCompactMoney(amount: number): string {
  if (amount >= 1_000_000_000) {
    const b = (amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '');
    return `${b} میلیارد`;
  }
  if (amount >= 1_000_000) {
    const m = (amount / 1_000_000).toFixed(1).replace(/\.0$/, '');
    return `${m} میل`;
  }
  return amount.toLocaleString('en-US');
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateBotMarketSuggestion(db: WopDatabase): PendingMarketSuggestion {
  const items = db.marketItems;
  // Ensure realistic mix of bullish (up) and bearish (down) trends
  const indices = items.map((_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const bullishSet = new Set(indices.slice(0, Math.min(4, Math.ceil(items.length / 2))));
  const bullSteps = [10, 15, 20, 25, 30, 35, 45];
  const bearSteps = [-10, -15, -20, -25, -30, -35];
  const packChoices = [20, 25, 50, 75, 100];

  const suggestedItems: BotMarketSuggestionItem[] = items.map((item, idx) => {
    const isBull = bullishSet.has(idx);
    const trendPercent = isBull
      ? bullSteps[randomInt(0, bullSteps.length - 1)]
      : bearSteps[randomInt(0, bearSteps.length - 1)];

    const samplePacks = item.id === 'food' ? 50 : packChoices[randomInt(0, packChoices.length - 1)];
    const mult = getEffectiveTrendMultiplier(trendPercent);
    const activeCosts = item.buyCosts.filter((c) => c.enabled !== false);
    const primaryTreasury = activeCosts.find((c) => c.resource === 'treasury') ?? activeCosts[0];
    const perPackEst = primaryTreasury
      ? Math.max(1, Math.round(primaryTreasury.amount * mult))
      : Math.max(1, Math.round(item.sellPrice * mult));
    const totalEst = perPackEst * samplePacks;
    const totalUnits = samplePacks * item.packSize;

    const dirLabel = trendPercent > 0 ? `صعودی (+${trendPercent}%)` : `نزولی (${trendPercent}%)`;
    const sampleSummary = `${samplePacks} بسته ${item.label.replace(/^[^\s]+\s*/, '')} (${totalUnits.toLocaleString('en-US')} واحد) ≈ ${formatCompactMoney(totalEst)}`;

    return {
      itemId: item.id,
      label: item.label,
      trendPercent,
      samplePacks,
      sampleSummary: `${dirLabel} — ${sampleSummary}`,
    };
  });

  const topBull = suggestedItems.find((s) => s.trendPercent > 0) ?? suggestedItems[0];
  const suggestion: PendingMarketSuggestion = {
    id: `sug-${Date.now().toString(36)}`,
    generatedAt: new Date().toISOString(),
    headline: `🤖 پیشنهاد امروز بات: ${topBull.label} ${topBull.sampleSummary}`,
    items: suggestedItems,
  };

  db.pendingMarketSuggestion = suggestion;
  return suggestion;
}

export function applyBotMarketSuggestion(
  db: WopDatabase,
  suggestion?: PendingMarketSuggestion | null,
): PendingMarketSuggestion {
  const active = suggestion ?? db.pendingMarketSuggestion ?? generateBotMarketSuggestion(db);
  for (const sugItem of active.items) {
    const target = db.marketItems.find((m) => m.id === sugItem.itemId);
    if (target) {
      target.trendPercent = clampTrendPercent(sugItem.trendPercent);
      target.lastSuggestionNote = sugItem.sampleSummary;
    }
  }
  db.pendingMarketSuggestion = null;
  return active;
}
