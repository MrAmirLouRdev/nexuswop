import type {
  BotAction,
  CampaignCombatBreakdown,
  CampaignPhaseEvent,
  CampaignSimulationState,
  ConventionalMilitaryUnitKey,
  Country,
  LandExpeditionRecord,
  MilitaryUnitPowerMultipliers,
  WopDatabase,
} from './types.ts';
import { loadDatabase, saveDatabase } from './store.ts';
import { destroyInstallationsInCityAtomic } from './bases.ts';
import { isLandlockedCountry } from './borders.ts';

export const CAMPAIGN_DURATION_MS = 120_000;

export interface ConventionalUnitSpec {
  key: ConventionalMilitaryUnitKey;
  label: string;
  emoji: string;
  category: 'air' | 'ground' | 'defense' | 'naval';
  airSupWeight: number;
  offAirWeight: number;
  groundWeight: number;
  defWeight: number;
  navalWeight: number;
}

export const CONVENTIONAL_MILITARY_UNITS: readonly ConventionalUnitSpec[] = [
  // Air Units
  { key: 'fighters', label: 'جنگنده', emoji: '✈️', category: 'air', airSupWeight: 120, offAirWeight: 55, groundWeight: 0, defWeight: 85, navalWeight: 0 },
  { key: 'bombers', label: 'بمب‌افکن', emoji: '🛩️', category: 'air', airSupWeight: 0, offAirWeight: 150, groundWeight: 0, defWeight: 0, navalWeight: 0 },
  { key: 'b2Bombers', label: 'بمب‌افکن استراتژیک B-2', emoji: '🛸', category: 'air', airSupWeight: 0, offAirWeight: 480, groundWeight: 0, defWeight: 0, navalWeight: 0 },
  { key: 'attackHelis', label: 'بالگرد تهاجمی', emoji: '🚁', category: 'air', airSupWeight: 25, offAirWeight: 75, groundWeight: 50, defWeight: 15, navalWeight: 0 },
  { key: 'suicideDrones', label: 'پهپاد انتحاری', emoji: '🐝', category: 'air', airSupWeight: 0, offAirWeight: 20, groundWeight: 12, defWeight: 0, navalWeight: 0 },
  // Ground Units
  { key: 'infantry', label: 'پیاده نظام', emoji: '🪖', category: 'ground', airSupWeight: 0, offAirWeight: 0, groundWeight: 1, defWeight: 0.65, navalWeight: 0 },
  { key: 'tanks', label: 'تانک زرهی', emoji: '🛡', category: 'ground', airSupWeight: 0, offAirWeight: 0, groundWeight: 75, defWeight: 45, navalWeight: 0 },
  { key: 'artillery', label: 'توپخانه', emoji: '💣', category: 'ground', airSupWeight: 0, offAirWeight: 0, groundWeight: 60, defWeight: 40, navalWeight: 0 },
  { key: 'toyotaTrucks', label: 'خودروی تاکتیکی', emoji: '🚙', category: 'ground', airSupWeight: 0, offAirWeight: 0, groundWeight: 20, defWeight: 10, navalWeight: 0 },
  // Air Defense Systems
  { key: 'antiAir', label: 'پدافند ضدهوایی', emoji: '🎯', category: 'defense', airSupWeight: 0, offAirWeight: 0, groundWeight: 0, defWeight: 60, navalWeight: 0 },
  { key: 'ironDome', label: 'سامانه گنبد آهنین', emoji: '🛡', category: 'defense', airSupWeight: 0, offAirWeight: 0, groundWeight: 0, defWeight: 100, navalWeight: 0 },
  { key: 'aster', label: 'سامانه پدافندی آستر', emoji: '🔰', category: 'defense', airSupWeight: 0, offAirWeight: 0, groundWeight: 0, defWeight: 190, navalWeight: 0 },
  { key: 'empDefense', label: 'پدافند الکترومغناطیسی', emoji: '⚡', category: 'defense', airSupWeight: 0, offAirWeight: 0, groundWeight: 0, defWeight: 145, navalWeight: 0 },
  // Naval Forces
  { key: 'warships', label: 'ناو جنگی', emoji: '🚢', category: 'naval', airSupWeight: 0, offAirWeight: 0, groundWeight: 0, defWeight: 35, navalWeight: 190 },
  { key: 'aircraftCarriers', label: 'ناو هواپیمابر', emoji: '🛳', category: 'naval', airSupWeight: 60, offAirWeight: 100, groundWeight: 0, defWeight: 80, navalWeight: 680 },
  { key: 'patrolBoats', label: 'قایق گشت‌زنی', emoji: '🚤', category: 'naval', airSupWeight: 0, offAirWeight: 0, groundWeight: 0, defWeight: 10, navalWeight: 50 },
] as const;

const campaignStepLocks = new Set<string>();

function escHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function fmtNum(n: number): string {
  return Math.max(0, Math.round(n)).toLocaleString('en-US');
}

function fmtCountryName(c: Country): string {
  const cleanName = c.name.trim();
  const cleanFlag = (c.flag || '').trim();
  return cleanFlag && !cleanName.startsWith(cleanFlag) ? `${cleanFlag} ${cleanName}` : cleanName;
}

function isCityDead(city: Country['cities'][number] | undefined): boolean {
  if (!city) return true;
  return city.status === 'destroyed' || Math.max(0, Math.floor(city.population ?? 0)) <= 0;
}

function isCountryDead(c: Country): boolean {
  if (c.cities.every((city) => isCityDead(city))) return true;
  if (c.status === 'destroyed') return true;
  return /نابود|تخریب\s*کامل|destroyed|inactive|غیرفعال/i.test(c.status || '');
}

export function clampMilitaryMultiplier(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 100;
  return Math.max(0, Math.min(200, Math.round(raw)));
}

export function getMilitaryPowerMultipliers(
  settingsMultipliers?: MilitaryUnitPowerMultipliers,
): Record<ConventionalMilitaryUnitKey, number> {
  const out = {} as Record<ConventionalMilitaryUnitKey, number>;
  for (const spec of CONVENTIONAL_MILITARY_UNITS) {
    out[spec.key] = clampMilitaryMultiplier(settingsMultipliers?.[spec.key]);
  }
  return out;
}

export function snapshotCountryConventionalUnits(
  country: Country,
  allowedKeys?: readonly ConventionalMilitaryUnitKey[],
): Record<ConventionalMilitaryUnitKey, number> {
  const allowedSet = allowedKeys ? new Set<ConventionalMilitaryUnitKey>(allowedKeys) : null;
  const out = {} as Record<ConventionalMilitaryUnitKey, number>;
  for (const spec of CONVENTIONAL_MILITARY_UNITS) {
    if (allowedSet && !allowedSet.has(spec.key)) {
      out[spec.key] = 0;
      continue;
    }
    const raw = country.military?.[spec.key] ?? 0;
    out[spec.key] = Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
  }
  return out;
}

export function calculateSideCombatBreakdown(
  units: Record<ConventionalMilitaryUnitKey, number>,
  multipliers: Record<ConventionalMilitaryUnitKey, number>,
  country: Country,
  navalRelevant: boolean,
): CampaignCombatBreakdown {
  let airSuperiority = 0;
  let offensiveAir = 0;
  let groundPower = 0;
  let defensePower = 0;
  let navalPower = 0;

  for (const spec of CONVENTIONAL_MILITARY_UNITS) {
    const qty = Math.max(0, units[spec.key] ?? 0);
    if (qty <= 0) continue;
    const factor = Math.max(0, Math.min(2, (multipliers[spec.key] ?? 100) / 100));
    const eff = qty * factor;
    airSuperiority += eff * spec.airSupWeight;
    offensiveAir += eff * spec.offAirWeight;
    groundPower += eff * spec.groundWeight;
    defensePower += eff * spec.defWeight;
    navalPower += eff * spec.navalWeight;
  }

  const techRatio = Math.max(0, Math.min(100, country.stats?.technology ?? 30)) / 100;
  const secRatio = Math.max(0, Math.min(100, country.stats?.security ?? 40)) / 100;
  const readinessMult = 0.88 + 0.16 * techRatio + 0.08 * secRatio;

  airSuperiority = Math.round(airSuperiority * readinessMult);
  offensiveAir = Math.round(offensiveAir * readinessMult);
  groundPower = Math.round(groundPower * readinessMult);
  defensePower = Math.round(defensePower * readinessMult);
  navalPower = navalRelevant ? Math.round(navalPower * readinessMult) : 0;

  const totalPower = Math.round(
    airSuperiority + offensiveAir + groundPower + defensePower + navalPower,
  );

  return {
    airSuperiority,
    offensiveAir,
    groundPower,
    defensePower,
    navalPower,
    totalPower,
  };
}

export function calculateAirDefenseInterceptionPercent(
  defenderUnits: Record<ConventionalMilitaryUnitKey, number>,
  attackerUnits: Record<ConventionalMilitaryUnitKey, number>,
  multipliers: Record<ConventionalMilitaryUnitKey, number>,
): number {
  let adScore = 0;
  for (const key of ['antiAir', 'ironDome', 'aster', 'empDefense', 'fighters'] as const) {
    const spec = CONVENTIONAL_MILITARY_UNITS.find((u) => u.key === key)!;
    const qty = Math.max(0, defenderUnits[key] ?? 0);
    const factor = (multipliers[key] ?? 100) / 100;
    adScore += qty * spec.defWeight * factor;
  }
  if (adScore <= 0) return 0;

  let airAttackScore = 0;
  for (const key of ['fighters', 'bombers', 'b2Bombers', 'attackHelis', 'suicideDrones'] as const) {
    const spec = CONVENTIONAL_MILITARY_UNITS.find((u) => u.key === key)!;
    const qty = Math.max(0, attackerUnits[key] ?? 0);
    const factor = (multipliers[key] ?? 100) / 100;
    airAttackScore += qty * (spec.offAirWeight + spec.airSupWeight * 0.5) * factor;
  }

  if (airAttackScore <= 0) {
    return Math.min(82, Math.max(15, Math.round(Math.log10(adScore + 10) * 14)));
  }

  const ratio = adScore / (adScore + airAttackScore * 0.9);
  return Math.max(5, Math.min(82, Math.round(ratio * 85)));
}

function buildPhaseBar(phase: number): string {
  const clamped = Math.max(1, Math.min(5, phase));
  return `${'🟩'.repeat(clamped)}${'⬜'.repeat(5 - clamped)} (${clamped}/5)`;
}

function buildLiveCampaignStatusText(
  exp: LandExpeditionRecord,
  attackerDisplay: string,
  targetDisplay: string,
  nowMs: number,
): string {
  const sim = exp.simulation;
  if (!sim) return '';
  const elapsedSec = Math.min(120, Math.max(0, Math.floor((nowMs - sim.startedAtMs) / 1000)));
  const remainingSec = Math.max(0, Math.ceil((sim.endsAtMs - nowMs) / 1000));

  const eventsBlock = sim.events
    .map((ev) => `• <b>[${ev.elapsedSeconds}s]</b> ${ev.text}`)
    .join('\n');

  const transitNote =
    exp.transitRouteNames && exp.transitRouteNames.length > 2
      ? `\n🛣 <b>مسیر عبور زمینی:</b> ${exp.transitRouteNames.map((n) => escHtml(n)).join(' ⬅️ ')} (کارایی تدارکات: <b>${Math.round((sim.supplyFactor ?? 1) * 100)}%</b>)`
      : '';
  const transitBasesNote =
    exp.transitBaseRefs && exp.transitBaseRefs.length > 0
      ? `\n🏗 <b>پایگاه‌های مسیر:</b> ${exp.transitBaseRefs.map((b) => `${escHtml(b.baseName)} (${escHtml(b.hostCountryName)} / ${escHtml(b.hostCityName)})`).join('، ')}`
      : '';

  return [
    `⚔️ <b>گزارش عملیات نظامی — نبرد شهر ${escHtml(exp.targetCityName)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🏳️ <b>مهاجم:</b> <b>${escHtml(attackerDisplay)}</b>`,
    `🛡 <b>مدافع:</b> <b>${escHtml(targetDisplay)}</b>${transitNote}${transitBasesNote}`,
    `⏱ <b>زمان سپری‌شده:</b> <b>${elapsedSec}</b> از <b>۱۲۰</b> ثانیه (باقی‌مانده: <b>${remainingSec}</b> ثانیه)`,
    `📊 <b>پیشرفت نبرد:</b> ${buildPhaseBar(sim.completedPhase)}`,
    '━━━━━━━━━━━━━━━━━━━━',
    `<blockquote>💪 <b>مقایسه توان متعارف اولیه</b>\n\n• توان تهاجمی مهاجم: <b>${fmtNum(sim.attackerBreakdown.airSuperiority + sim.attackerBreakdown.offensiveAir + sim.attackerBreakdown.groundPower + sim.attackerBreakdown.navalPower)}</b>\n• توان دفاعی مدافع: <b>${fmtNum(sim.defenderBreakdown.defensePower + sim.defenderBreakdown.groundPower + sim.defenderBreakdown.airSuperiority + sim.defenderBreakdown.navalPower)}</b>\n• پوشش پدافند مدافع: <b>${sim.interceptionRatePercent}%</b></blockquote>`,
    '',
    `<blockquote>📡 <b>رویدادهای زنده میدان نبرد</b>\n\n${eventsBlock}</blockquote>`,
  ].join('\n');
}

export function initializeCampaignSimulation(params: {
  db: WopDatabase;
  attacker: Country;
  defender: Country;
  selectedAttackerUnits?: readonly ConventionalMilitaryUnitKey[];
  transitCount?: number;
  nowMs?: number;
  rng?: () => number;
}): CampaignSimulationState {
  const { db, attacker, defender } = params;
  const nowMs = params.nowMs ?? Date.now();
  const multipliers = getMilitaryPowerMultipliers(db.settings.militaryUnitPowerMultipliers);
  const validKeySet = new Set<ConventionalMilitaryUnitKey>(CONVENTIONAL_MILITARY_UNITS.map((s) => s.key));
  const normalizedSelected = params.selectedAttackerUnits
    ? Array.from(new Set(params.selectedAttackerUnits)).filter((k) => validKeySet.has(k))
    : undefined;
  const atkUnits = snapshotCountryConventionalUnits(attacker, normalizedSelected);
  const defUnits = snapshotCountryConventionalUnits(defender);
  const transitCount = Math.max(0, Math.floor(params.transitCount ?? 0));
  const supplyFactor = Math.max(0.88, Math.round((1 - transitCount * 0.04) * 100) / 100);

  const neitherLandlocked = !isLandlockedCountry(attacker) && !isLandlockedCountry(defender);
  const navalRelevant =
    neitherLandlocked &&
    (atkUnits.warships + atkUnits.aircraftCarriers + atkUnits.patrolBoats > 0 ||
      defUnits.warships + defUnits.aircraftCarriers + defUnits.patrolBoats > 0);

  const atkBreakdownRaw = calculateSideCombatBreakdown(atkUnits, multipliers, attacker, navalRelevant);
  const atkBreakdown: CampaignCombatBreakdown = {
    airSuperiority: Math.round(atkBreakdownRaw.airSuperiority * supplyFactor),
    offensiveAir: Math.round(atkBreakdownRaw.offensiveAir * supplyFactor),
    groundPower: Math.round(atkBreakdownRaw.groundPower * supplyFactor),
    defensePower: Math.round(atkBreakdownRaw.defensePower * supplyFactor),
    navalPower: Math.round(atkBreakdownRaw.navalPower * supplyFactor),
    totalPower: Math.round(atkBreakdownRaw.totalPower * supplyFactor),
  };
  const defBreakdown = calculateSideCombatBreakdown(defUnits, multipliers, defender, navalRelevant);
  const interceptionRatePercent = calculateAirDefenseInterceptionPercent(defUnits, atkUnits, multipliers);

  let airSuperioritySide: CampaignSimulationState['airSuperioritySide'] = 'none';
  if (atkBreakdown.airSuperiority > 0 || defBreakdown.airSuperiority > 0) {
    const airRatio = atkBreakdown.airSuperiority / Math.max(1, defBreakdown.airSuperiority);
    if (airRatio >= 1.35) airSuperioritySide = 'attacker';
    else if (airRatio <= 0.74) airSuperioritySide = 'defender';
    else airSuperioritySide = 'contested';
  }

  const phase1Text =
    atkBreakdown.totalPower <= 0 && defBreakdown.totalPower <= 0
      ? 'یگان‌های شناسایی از دو طرف اعزام شدند؛ هیچ‌یک از دو کشور نیروی متعارف فعالی در منطقه ندارد.'
      : atkBreakdown.totalPower <= 0
        ? `آغاز لشکرکشی گزارش شد، اما مهاجم نیروی متعارف رزمی قابل اتکایی در اختیار ندارد و مواضع دفاعی <b>${escHtml(defender.name)}</b> آماده دفاع هستند.`
        : transitCount > 0
          ? `عملیات نظامی رسمی با مجوز عبور از <b>${transitCount}</b> کشور سر راه آغاز شد؛ یگان‌های متعارف <b>${escHtml(attacker.name)}</b> وارد محور عملیاتی شهر شدند.`
          : `عملیات نظامی رسمی آغاز شد؛ یگان‌های متعارف <b>${escHtml(attacker.name)}</b> از مرز زمینی به سوی محورهای دفاعی شهر پیشروی کردند.`;

  return {
    startedAtMs: nowMs,
    endsAtMs: nowMs + CAMPAIGN_DURATION_MS,
    completedPhase: 1,
    finalizedAt: null,
    selectedAttackerUnits: normalizedSelected,
    powerMultipliersSnapshot: multipliers,
    attackerUnitsInitial: atkUnits,
    defenderUnitsInitial: defUnits,
    attackerBreakdown: atkBreakdown,
    defenderBreakdown: defBreakdown,
    navalRelevant,
    transitCount,
    supplyFactor,
    interceptionRatePercent,
    airSuperioritySide,
    phase2SuccessRatio: 0.5,
    phase3SuccessRatio: 0.5,
    phase4BalanceScore: 0.5,
    events: [
      { phase: 1, elapsedSeconds: 0, text: phase1Text },
    ],
    trackedMessages: [],
  };
}

function computeBoundedUnitLoss(
  unitQty: number,
  rate: number,
  maxCapRate: number,
  rng: () => number,
): number {
  if (unitQty <= 0 || rate <= 0) return 0;
  const jittered = Math.min(maxCapRate, Math.max(0, rate * (0.85 + rng() * 0.30)));
  // Use Math.floor so tiny units (e.g. 1 carrier or 2 bombers) are not wiped out in minor skirmishes
  return Math.min(unitQty, Math.floor(unitQty * jittered));
}

function addPendingLoss(
  bucket: Partial<Record<ConventionalMilitaryUnitKey, number>>,
  key: ConventionalMilitaryUnitKey,
  qty: number,
): void {
  if (qty <= 0) return;
  bucket[key] = (bucket[key] ?? 0) + qty;
}

export function advanceCampaignToPhase(
  exp: LandExpeditionRecord,
  targetPhase: 2 | 3 | 4,
  rng: () => number = Math.random,
): void {
  const sim = exp.simulation;
  if (!sim || sim.completedPhase >= targetPhase || sim.finalizedAt) return;

  if (!sim.pendingAttackerLosses) sim.pendingAttackerLosses = {};
  if (!sim.pendingDefenderLosses) sim.pendingDefenderLosses = {};

  const cityName = escHtml(exp.targetCityName);
  const atk = sim.attackerUnitsInitial;
  const def = sim.defenderUnitsInitial;
  const atkAirTotal = atk.fighters + atk.bombers + atk.b2Bombers + atk.attackHelis + atk.suicideDrones;
  const defAdTotal = def.antiAir + def.ironDome + def.aster + def.empDefense;
  const jitter = (rng() - 0.5) * 0.16;

  if (targetPhase === 2) {
    const rawAirAdvantage =
      sim.attackerBreakdown.airSuperiority + sim.defenderBreakdown.airSuperiority === 0
        ? 0.5
        : sim.attackerBreakdown.airSuperiority /
          Math.max(1, sim.attackerBreakdown.airSuperiority + sim.defenderBreakdown.airSuperiority * 0.9 + defAdTotal * 40);
    const score = Math.max(0.05, Math.min(0.95, rawAirAdvantage - (sim.interceptionRatePercent / 250) + jitter));
    sim.phase2SuccessRatio = Math.round(score * 100) / 100;

    const airRatioDefOverAtk = sim.defenderBreakdown.airSuperiority / Math.max(1, sim.attackerBreakdown.airSuperiority + 500);
    const airRatioAtkOverDef = sim.attackerBreakdown.airSuperiority / Math.max(1, sim.defenderBreakdown.airSuperiority + 500);

    let atkFighterLoss = 0;
    let defFighterLoss = 0;
    if (atk.fighters > 0 && (def.fighters > 0 || defAdTotal > 0)) {
      const adPressure = sim.interceptionRatePercent / 100;
      const rate = Math.min(0.11, 0.025 + Math.min(0.05, airRatioDefOverAtk * 0.03) + adPressure * 0.045);
      atkFighterLoss = computeBoundedUnitLoss(atk.fighters, rate, 0.12, rng);
      addPendingLoss(sim.pendingAttackerLosses, 'fighters', atkFighterLoss);
    }
    if (def.fighters > 0 && atk.fighters > 0) {
      const rate = Math.min(0.10, 0.02 + Math.min(0.06, airRatioAtkOverDef * 0.035));
      defFighterLoss = computeBoundedUnitLoss(def.fighters, rate, 0.11, rng);
      addPendingLoss(sim.pendingDefenderLosses, 'fighters', defFighterLoss);
    }

    const lossNote =
      atkFighterLoss > 0 || defFighterLoss > 0
        ? ` (تلفات درگیری هوایی: ${atkFighterLoss > 0 ? `${fmtNum(atkFighterLoss)} جنگنده مهاجم` : ''}${atkFighterLoss > 0 && defFighterLoss > 0 ? ' و ' : ''}${defFighterLoss > 0 ? `${fmtNum(defFighterLoss)} جنگنده مدافع` : ''})`
        : '';

    let text: string;
    if (atk.fighters > 0 && def.fighters > 0) {
      if (sim.airSuperioritySide === 'attacker') {
        text = `✈️ جنگنده‌های مهاجم در آسمان <b>${cityName}</b> برتری هوایی نسبی به‌دست آوردند؛ سامانه‌های دفاعی مدافع (${sim.interceptionRatePercent}% پوشش رهگیری) فعال شدند${lossNote}.`;
      } else if (sim.airSuperioritySide === 'defender') {
        text = `🛡️ رهگیرهای مدافع و سامانه‌های پدافندی درگیری هوایی اطراف <b>${cityName}</b> را مهار کردند و پیشروی هوایی مهاجم با مقاومت روبه‌رو شد${lossNote}.`;
      } else {
        text = `✈️ نیروهای هوایی دو کشور وارد نبردی رقابتی بر فراز <b>${cityName}</b> شدند${lossNote}.`;
      }
    } else if (atk.fighters === 0 && def.fighters > 0) {
      text = `🛡️ مدافع با گشت‌زنی جنگنده‌های خود کنترل آسمان <b>${cityName}</b> را در دست گرفت (مهاجم اسکادران جنگنده‌ای در نبرد ندارد).`;
    } else if (atk.fighters > 0 && def.fighters === 0) {
      text = defAdTotal > 0
        ? `✈️ جنگنده‌های مهاجم وارد حریم <b>${cityName}</b> شدند و با آتش پدافند زمین‌به‌هوای مدافع مواجه گردیدند${lossNote}.`
        : `✈️ جنگنده‌های مهاجم بر فراز <b>${cityName}</b> بدون مانع هوایی و پدافندی عملیات شناسایی و پوشش هوایی انجام دادند.`;
    } else if (defAdTotal > 0 && atkAirTotal > 0) {
      text = `🛡️ سامانه‌های پدافندی مدافع (${fmtNum(defAdTotal)} سامانه) برای مقابله با پرنده‌های ضربتی مهاجم در حومه <b>${cityName}</b> فعال شدند.`;
    } else {
      text = `🪖 در نبود درگیری جنگنده‌ها، یگان‌های پیشتاز زمینی دو طرف در محور <b>${cityName}</b> آرایش نبرد گرفتند.`;
    }
    sim.events.push({ phase: 2, elapsedSeconds: 20, text });
    sim.completedPhase = 2;
    return;
  }

  if (targetPhase === 3) {
    const atkGround = sim.attackerBreakdown.groundPower + sim.attackerBreakdown.offensiveAir * (1 - sim.interceptionRatePercent / 115);
    const defHold = sim.defenderBreakdown.groundPower + sim.defenderBreakdown.defensePower * 0.7;
    const rawPhase3 =
      atkGround + defHold === 0
        ? 0.5
        : atkGround / Math.max(1, atkGround + defHold);
    const score = Math.max(0.05, Math.min(0.95, rawPhase3 * 0.8 + sim.phase2SuccessRatio * 0.2 + jitter));
    sim.phase3SuccessRatio = Math.round(score * 100) / 100;

    // Air strikes vs Air Defense casualties (matchup-accurate: stealth B-2 only exposed to Aster/EMP/Fighters; low-alt helis/drones face MANPADS from ground troops)
    const adActiveFactor = sim.interceptionRatePercent / 100;
    const hasDefenderAdOrFighters = defAdTotal > 0 || def.fighters > 0;
    const hasDefGround = def.infantry + def.tanks > 0;
    let interceptedUnits = 0;

    if (hasDefenderAdOrFighters) {
      const bomberLoss = computeBoundedUnitLoss(atk.bombers, 0.02 + adActiveFactor * 0.085, 0.12, rng);
      // B-2 stealth bombers evade Iron Dome & conventional Anti-Air; only Aster, EMP Defense, and enemy Fighters pose threat
      const stealthThreatFactor = Math.min(
        1,
        (def.aster * 1.6 + def.empDefense * 1.4 + def.fighters * 0.4) / Math.max(120, atk.b2Bombers * 15 + 180),
      );
      const b2Loss = stealthThreatFactor > 0.05
        ? computeBoundedUnitLoss(atk.b2Bombers, stealthThreatFactor * 0.045, 0.06, rng)
        : 0;
      const heliLoss = computeBoundedUnitLoss(atk.attackHelis, 0.025 + adActiveFactor * 0.08, 0.12, rng);
      const droneLoss = computeBoundedUnitLoss(atk.suicideDrones, 0.05 + adActiveFactor * 0.11, 0.18, rng);
      addPendingLoss(sim.pendingAttackerLosses, 'bombers', bomberLoss);
      addPendingLoss(sim.pendingAttackerLosses, 'b2Bombers', b2Loss);
      addPendingLoss(sim.pendingAttackerLosses, 'attackHelis', heliLoss);
      addPendingLoss(sim.pendingAttackerLosses, 'suicideDrones', droneLoss);
      interceptedUnits = bomberLoss + b2Loss + heliLoss + droneLoss;
    } else if (hasDefGround && (atk.attackHelis > 0 || atk.suicideDrones > 0)) {
      // Realistic frontline small-arms / MANPADS attrition against low-flying helicopters & drones
      const heliManpadsLoss = computeBoundedUnitLoss(atk.attackHelis, 0.025, 0.04, rng);
      const droneExpended = computeBoundedUnitLoss(atk.suicideDrones, 0.06, 0.09, rng);
      addPendingLoss(sim.pendingAttackerLosses, 'attackHelis', heliManpadsLoss);
      addPendingLoss(sim.pendingAttackerLosses, 'suicideDrones', droneExpended);
      interceptedUnits = heliManpadsLoss + droneExpended;
    }
    sim.airInterceptedCount = interceptedUnits;

    // Air Defense systems suffer realistic minor attrition ONLY when attacker actually launches air strikes
    if (atkAirTotal > 0 && defAdTotal > 0) {
      const penetrationFactor = Math.max(0.15, 1 - adActiveFactor * 0.65);
      const baseAdAttrition = Math.min(
        0.07,
        0.015 + penetrationFactor * 0.045 * Math.min(1.4, sim.attackerBreakdown.offensiveAir / Math.max(1, sim.defenderBreakdown.defensePower)),
      );
      const adRoleScale: Record<'antiAir' | 'ironDome' | 'aster' | 'empDefense', number> = {
        antiAir: 1.25,
        ironDome: 0.95,
        aster: 0.72,
        empDefense: 0.68,
      };
      for (const adKey of ['antiAir', 'ironDome', 'aster', 'empDefense'] as const) {
        const adLost = computeBoundedUnitLoss(def[adKey], baseAdAttrition * adRoleScale[adKey], 0.09, rng);
        addPendingLoss(sim.pendingDefenderLosses, adKey, adLost);
      }
    }

    // Naval losses ONLY occur when naval forces meaningfully clash (non-landlocked theater + fleets on both sides)
    const atkNavalCount = atk.warships + atk.aircraftCarriers + atk.patrolBoats;
    const defNavalCount = def.warships + def.aircraftCarriers + def.patrolBoats;
    const navalClash = sim.navalRelevant && atkNavalCount > 0 && defNavalCount > 0;
    sim.navalEngaged = navalClash;

    let atkNavalLost = 0;
    let defNavalLost = 0;
    if (navalClash) {
      const navRatioAtk = sim.attackerBreakdown.navalPower / Math.max(1, sim.defenderBreakdown.navalPower);
      const atkNavRate = Math.max(0.015, Math.min(0.075, 0.04 / Math.sqrt(Math.max(0.35, navRatioAtk))));
      const defNavRate = Math.max(0.015, Math.min(0.075, 0.04 * Math.sqrt(Math.min(2.8, navRatioAtk))));
      for (const nKey of ['warships', 'patrolBoats', 'aircraftCarriers'] as const) {
        const cap = nKey === 'aircraftCarriers' ? 0.04 : 0.08;
        const mult = nKey === 'aircraftCarriers' ? 0.45 : 1.0;
        const aL = computeBoundedUnitLoss(atk[nKey], atkNavRate * mult, cap, rng);
        const dL = computeBoundedUnitLoss(def[nKey], defNavRate * mult, cap, rng);
        addPendingLoss(sim.pendingAttackerLosses, nKey, aL);
        addPendingLoss(sim.pendingDefenderLosses, nKey, dL);
        atkNavalLost += aL;
        defNavalLost += dL;
      }
    }

    const hasAtkBombers = atk.bombers + atk.b2Bombers > 0;
    const hasAtkDronesOrHelis = atk.attackHelis + atk.suicideDrones > 0;
    const parts: string[] = [];

    if (hasAtkBombers || hasAtkDronesOrHelis) {
      if (sim.interceptionRatePercent >= 50 && interceptedUnits > 0) {
        parts.push(
          `🛡️ پدافند هوایی مدافع بخشی از یورش هوایی به <b>${cityName}</b> را مهار و <b>${fmtNum(interceptedUnits)}</b> فروند/پهپاد مهاجم را ساقط کرد.`,
        );
      } else if (hasAtkBombers && score >= 0.52) {
        parts.push(
          `💥 بمب‌افکن‌های مهاجم مواضع پشتیبانی <b>${cityName}</b> را هدف گرفتند${interceptedUnits > 0 ? ` (${fmtNum(interceptedUnits)} پرنده در آتش پدافند آسیب دید/سقوط کرد)` : ''}.`,
        );
      } else if (hasAtkDronesOrHelis) {
        parts.push(
          `🚁 بالگردها و پهپادهای تهاجمی در محور <b>${cityName}</b> وارد پشتیبانی نزدیک شدند${interceptedUnits > 0 ? ` (${fmtNum(interceptedUnits)} فروند هدف پدافند قرار گرفت)` : ''}.`,
        );
      } else {
        parts.push(
          `💥 تبادل آتش هوایی و پدافندی در اطراف <b>${cityName}</b> جریان یافت.`,
        );
      }
    } else if (atk.infantry + atk.tanks + atk.artillery > 0) {
      if (score >= 0.55) {
        parts.push(`🪖 یگان‌های زرهی و توپخانه مهاجم خطوط بیرونی <b>${cityName}</b> را زیر آتش سنگین گرفتند.`);
      } else {
        parts.push(`🛡️ خط دفاعی زمینی <b>${cityName}</b> در برابر فشار نیروهای پیاده و زرهی مهاجم ایستادگی کرد.`);
      }
    } else {
      parts.push(`📍 گزارش درگیری محدود در حومه <b>${cityName}</b> ثبت شد.`);
    }

    if (navalClash) {
      const navNote = atkNavalLost + defNavalLost > 0 ? ` (تلفات دریایی: ${fmtNum(atkNavalLost)} شناور مهاجم و ${fmtNum(defNavalLost)} شناور مدافع)` : '';
      parts.push(
        sim.attackerBreakdown.navalPower >= sim.defenderBreakdown.navalPower
          ? `🚢 نبرد دریایی به برتری پشتیبانی ساحلی مهاجم انجامید${navNote}.`
          : `⚓ ناوگان مدافع درگیری دریایی را کنترل و مسیر تدارکات مهاجم را محدود کرد${navNote}.`,
      );
    }

    sim.events.push({ phase: 3, elapsedSeconds: 45, text: parts.join(' ') });
    sim.completedPhase = 3;
    return;
  }

  // Phase 4 (75-100s): Ground engagement attrition & shifting balance of power
  const momentum = Math.max(
    0.05,
    Math.min(0.95, sim.phase2SuccessRatio * 0.3 + sim.phase3SuccessRatio * 0.7 + jitter * 0.8),
  );
  sim.phase4BalanceScore = Math.round(momentum * 100) / 100;

  const atkGroundEffective = sim.attackerBreakdown.groundPower + sim.attackerBreakdown.offensiveAir * 0.25 * (1 - sim.interceptionRatePercent / 120);
  const defGroundEffective = sim.defenderBreakdown.groundPower + sim.defenderBreakdown.defensePower * 0.35;

  // Unit-specific ground survivability & exposure (rear artillery survives better unless hunted by enemy air/drones)
  const defHasCounterBatteryAir = def.fighters + def.bombers + def.attackHelis + def.suicideDrones > 0;
  const atkHasCounterBatteryAir = atk.fighters + atk.bombers + atk.b2Bombers + atk.attackHelis + atk.suicideDrones > 0;
  const groundExposureScale = (key: 'infantry' | 'tanks' | 'artillery' | 'toyotaTrucks', enemyHasAir: boolean): number => {
    if (key === 'toyotaTrucks') return 1.18;
    if (key === 'infantry') return 1.0;
    if (key === 'tanks') return 0.9;
    return enemyHasAir ? 0.8 : 0.55; // artillery
  };

  if (defGroundEffective > 0 && sim.attackerBreakdown.groundPower > 0) {
    const gRatioAtk = atkGroundEffective / Math.max(1, defGroundEffective);
    const atkGroundRate = Math.max(0.015, Math.min(0.11, 0.046 / Math.sqrt(Math.max(0.35, gRatioAtk))));
    for (const gKey of ['infantry', 'tanks', 'artillery', 'toyotaTrucks'] as const) {
      const unitRate = atkGroundRate * groundExposureScale(gKey, defHasCounterBatteryAir);
      addPendingLoss(sim.pendingAttackerLosses, gKey, computeBoundedUnitLoss(atk[gKey], unitRate, 0.13, rng));
    }
  }
  if (atkGroundEffective > 0 && sim.defenderBreakdown.groundPower > 0) {
    const gRatioAtk = atkGroundEffective / Math.max(1, defGroundEffective);
    // Strong air defense reduces incoming air-to-ground support casualties on defender ground forces
    const adProtection = Math.max(0.65, 1 - sim.interceptionRatePercent / 220);
    const defGroundRate = Math.max(0.015, Math.min(0.11, 0.046 * Math.sqrt(Math.min(2.8, gRatioAtk)) * adProtection));
    for (const gKey of ['infantry', 'tanks', 'artillery', 'toyotaTrucks'] as const) {
      const unitRate = defGroundRate * groundExposureScale(gKey, atkHasCounterBatteryAir);
      addPendingLoss(sim.pendingDefenderLosses, gKey, computeBoundedUnitLoss(def[gKey], unitRate, 0.13, rng));
    }
  }

  let p4Text: string;
  if (sim.attackerBreakdown.totalPower === 0 && sim.defenderBreakdown.totalPower > 0) {
    p4Text = `🛡️ نیروهای مدافع بر تمام محورهای شهر <b>${cityName}</b> مسلط هستند و تهاجم عملاً متوقف شده است.`;
  } else if (sim.attackerBreakdown.groundPower === 0 && sim.defenderBreakdown.groundPower > 0) {
    p4Text = `🛡️ به دلیل نبود نیروی زمینی و زرهی مهاجم، خطوط دفاعی <b>${cityName}</b> بدون امکان پیشروی زمینی مهاجم حفظ شد.`;
  } else if (momentum >= 0.62) {
    p4Text = `⚔️ موازنه قوای زمینی و پشتیبانی در <b>${cityName}</b> به سود مهاجم تغییر یافته و مدافعان تحت فشار قرار گرفتند.`;
  } else if (momentum <= 0.38) {
    p4Text = `🛡️ ضدحمله منظم و دفاع چندلایه در <b>${cityName}</b> ابتکار عمل را در دست مدافع قرار داد و پیشروی مهاجم متوقف شد.`;
  } else {
    p4Text = `⚖️ نبرد فرسایشی متوازن در محور <b>${cityName}</b> ادامه دارد و هر دو طرف متحمل خساراتی در یگان‌های درگیر شدند.`;
  }

  sim.events.push({ phase: 4, elapsedSeconds: 75, text: p4Text });
  sim.completedPhase = 4;
}

export function applyCityCaptureAndRewardAtomic(params: {
  db: WopDatabase;
  exp: LandExpeditionRecord;
  attacker: Country;
  target: Country;
  decidedByUserId: number;
  nowMs?: number;
}):
  | { ok: true; capturedCityName: string; rewardAmount: number }
  | { ok: false; reason: string } {
  const { db, exp, attacker, target, decidedByUserId } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const targetCityIdx = target.cities.findIndex((c) => c.id === exp.targetCityId);
  const targetCity = targetCityIdx >= 0 ? target.cities[targetCityIdx] : undefined;
  if (!targetCity) {
    exp.status = 'cancelled';
    exp.decidedByUserId = decidedByUserId;
    exp.decidedAt = nowIso;
    return { ok: false, reason: 'شهر مورد نظر دیگر در کنترل کشور هدف نیست.' };
  }
  if (isCityDead(targetCity)) {
    exp.status = 'cancelled';
    exp.decidedByUserId = decidedByUserId;
    exp.decidedAt = nowIso;
    return { ok: false, reason: 'شهر هدف نابود شده است و قابل تصاحب نیست.' };
  }
  if (attacker.cities.some((c) => c.id === targetCity.id)) {
    exp.status = 'cancelled';
    exp.decidedByUserId = decidedByUserId;
    exp.decidedAt = nowIso;
    return { ok: false, reason: 'این شهر هم‌اکنون متعلق به کشور مهاجم است.' };
  }

  const [capturedCity] = target.cities.splice(targetCityIdx, 1);
  capturedCity.originalCountryId = capturedCity.originalCountryId ?? target.id;
  capturedCity.capturedFromCountryId = target.id;
  capturedCity.capturedAt = nowIso;
  attacker.cities.push(capturedCity);
  const newAttackerCityIdx = attacker.cities.length - 1;

  for (const base of db.foreignMilitaryBases ?? []) {
    if (base.hostCountryId !== target.id) continue;
    if (base.hostCityId === capturedCity.id) {
      base.hostCountryId = attacker.id;
      base.hostCountryName = attacker.name;
      base.hostCityIndex = newAttackerCityIdx;
      base.updatedAt = nowIso;
    } else if (base.hostCityIndex > targetCityIdx) {
      base.hostCityIndex = Math.max(0, base.hostCityIndex - 1);
      base.updatedAt = nowIso;
    }
  }

  if (!Array.isArray(db.cityOwnershipHistory)) db.cityOwnershipHistory = [];
  db.cityOwnershipHistory.unshift({
    id: `chist_${nowMs.toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`,
    cityId: capturedCity.id,
    cityName: capturedCity.name,
    fromCountryId: target.id,
    fromCountryName: target.name,
    toCountryId: attacker.id,
    toCountryName: attacker.name,
    expeditionId: exp.id,
    transferredAt: nowIso,
  });

  const rewardAmount = Math.max(0, Math.floor(target.economy.treasury * 0.1));
  target.economy.treasury = Math.max(0, target.economy.treasury - rewardAmount);
  exp.capturedTreasuryReward = rewardAmount;
  exp.status = 'attacker_won';
  exp.decidedByUserId = decidedByUserId;
  exp.decidedAt = nowIso;

  if (rewardAmount > 0) {
    if (!Array.isArray(db.lockedTreasuryRewards)) db.lockedTreasuryRewards = [];
    db.lockedTreasuryRewards.unshift({
      id: `lrew_${nowMs.toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`,
      expeditionId: exp.id,
      attackerCountryId: attacker.id,
      attackerCountryName: attacker.name,
      sourceCountryId: target.id,
      sourceCountryName: target.name,
      cityId: capturedCity.id,
      cityName: capturedCity.name,
      amount: rewardAmount,
      baselineSecurity: attacker.stats.security,
      baselineWelfare: attacker.stats.welfare,
      requiredSecurityGain: 3,
      requiredWelfareGain: 3,
      status: 'locked',
      capturedAt: nowIso,
      unlockedAt: null,
    });
  }

  // Cancel any other active/pending expeditions targeting the same city
  for (const other of db.landExpeditions ?? []) {
    if (
      other.id !== exp.id &&
      other.targetCityId === capturedCity.id &&
      (other.status === 'pending_decision' || other.status === 'simulating')
    ) {
      other.status = 'cancelled';
      other.decidedByUserId = decidedByUserId;
      other.decidedAt = nowIso;
      if (other.simulation && !other.simulation.finalizedAt) {
        other.simulation.finalizedAt = nowIso;
      }
    }
  }

  return { ok: true, capturedCityName: capturedCity.name, rewardAmount };
}

function deductSynchronizedCasualties(
  country: Country,
  pending: Partial<Record<ConventionalMilitaryUnitKey, number>>,
  outcomeAdjust: number,
  maxCapRate: number,
  allowedKeys?: readonly ConventionalMilitaryUnitKey[],
): Partial<Record<ConventionalMilitaryUnitKey, number>> {
  const allowedSet = allowedKeys ? new Set<ConventionalMilitaryUnitKey>(allowedKeys) : null;
  const actualLosses: Partial<Record<ConventionalMilitaryUnitKey, number>> = {};
  for (const spec of CONVENTIONAL_MILITARY_UNITS) {
    if (allowedSet && !allowedSet.has(spec.key)) continue;
    const plannedRaw = Math.max(0, pending[spec.key] ?? 0);
    const liveQty = Math.max(0, Math.floor(country.military?.[spec.key] ?? 0));
    if (plannedRaw <= 0 || liveQty <= 0) continue;

    // Slight winner/loser disengagement factor, bounded strictly below maxCapRate and liveQty (never wipes out entire units on an ordinary battle)
    const adjusted = Math.round(plannedRaw * outcomeAdjust);
    const hardCap = Math.max(plannedRaw > 0 ? 1 : 0, Math.floor(liveQty * maxCapRate));
    const deducted = Math.min(liveQty, hardCap, Math.max(0, adjusted));
    if (deducted > 0) {
      country.military[spec.key] = Math.max(0, liveQty - deducted);
      actualLosses[spec.key] = deducted;
    }
  }
  return actualLosses;
}

function formatLossesBlock(losses: Partial<Record<ConventionalMilitaryUnitKey, number>>): string {
  const lines: string[] = [];
  for (const spec of CONVENTIONAL_MILITARY_UNITS) {
    const lost = losses[spec.key] ?? 0;
    if (lost > 0) {
      lines.push(`• ${spec.emoji} ${spec.label}: <b>-${fmtNum(lost)}</b>`);
    }
  }
  return lines.length > 0 ? lines.join('\n') : '• تلفات قابل‌توجهی ثبت نشد ✅';
}

export function finalizeCampaignSimulationAtomic(
  db: WopDatabase,
  exp: LandExpeditionRecord,
  nowMs = Date.now(),
  rng: () => number = Math.random,
): { finalized: boolean; actions: BotAction[] } {
  const sim = exp.simulation;
  if (!sim || exp.status !== 'simulating' || sim.finalizedAt) {
    return { finalized: false, actions: [] };
  }

  // Ensure phases 2..4 are populated seamlessly even after restart downtime recovery
  if (sim.completedPhase < 2) advanceCampaignToPhase(exp, 2, rng);
  if (sim.completedPhase < 3) advanceCampaignToPhase(exp, 3, rng);
  if (sim.completedPhase < 4) advanceCampaignToPhase(exp, 4, rng);

  const attacker = db.countries.find((c) => c.id === exp.attackerCountryId);
  const defender = db.countries.find((c) => c.id === exp.targetCountryId);
  const nowIso = new Date(nowMs).toISOString();

  if (!attacker || !defender) {
    exp.status = 'cancelled';
    exp.decidedAt = nowIso;
    sim.completedPhase = 5;
    sim.finalizedAt = nowIso;
    saveDatabase(db);
    return { finalized: true, actions: [] };
  }

  let atkEff =
    sim.attackerBreakdown.airSuperiority * 0.25 +
    sim.attackerBreakdown.offensiveAir * 0.25 * (1 - sim.interceptionRatePercent / 140) +
    sim.attackerBreakdown.groundPower * 0.38 +
    (sim.navalRelevant ? sim.attackerBreakdown.navalPower * 0.12 : 0);

  // Land expeditions cannot occupy a defended city without actual ground forces
  if (sim.attackerBreakdown.groundPower <= 0 && sim.defenderBreakdown.groundPower > 0) {
    atkEff *= 0.22;
  }

  const defEff =
    (sim.defenderBreakdown.defensePower * 0.25 +
      sim.defenderBreakdown.groundPower * 0.30 +
      sim.defenderBreakdown.airSuperiority * 0.12 +
      (sim.navalRelevant ? sim.defenderBreakdown.navalPower * 0.12 : 0)) *
    1.05; // modest home-defense fortification advantage

  let winProbability: number;
  if (atkEff <= 0 && defEff > 0) {
    winProbability = 0;
  } else if (defEff <= 0 && atkEff > 0) {
    winProbability = 0.98;
  } else if (atkEff <= 0 && defEff <= 0) {
    winProbability = 0.25;
  } else {
    const powerRatio = atkEff / Math.max(1, defEff);
    const baseLogistic = 1 / (1 + Math.exp(-2.35 * Math.log(powerRatio)));
    const phaseMomentum = (sim.phase4BalanceScore - 0.5) * 0.12;
    winProbability = Math.max(0.04, Math.min(0.96, baseLogistic + phaseMomentum));
  }

  sim.winProbabilityPercent = Math.round(winProbability * 100);
  const attackerWonRoll = rng() < winProbability;
  const outcome: 'attacker_won' | 'attacker_lost' = attackerWonRoll ? 'attacker_won' : 'attacker_lost';

  // Apply exact synchronized, realistic, bounded casualties accumulated during Phases 2..4 (matches narrative numbers 1:1)
  const allowedAttackerKeys = sim.selectedAttackerUnits ?? exp.selectedAttackerUnits;
  const attackerLosses =
    atkEff <= 0
      ? {}
      : deductSynchronizedCasualties(
          attacker,
          sim.pendingAttackerLosses ?? {},
          1.0,
          0.18,
          allowedAttackerKeys,
        );
  const defenderLosses =
    defEff <= 0
      ? {}
      : deductSynchronizedCasualties(defender, sim.pendingDefenderLosses ?? {}, 1.0, 0.18);

  sim.attackerLosses = attackerLosses;
  sim.defenderLosses = defenderLosses;

  // Apply bounded city battle casualties (scaled by offensive penetration & reduced by city security)
  const targetCity = defender.cities.find((c) => c.id === exp.targetCityId);
  let cityCasualties = 0;
  if (targetCity && !isCityDead(targetCity) && atkEff > 0) {
    const defSecMitigation = Math.max(0.75, 1 - Math.max(0, Math.min(100, defender.stats?.security ?? 40)) / 400);
    const pct = attackerWonRoll
      ? Math.max(0.008, Math.min(0.065, 0.038 * (1 - sim.interceptionRatePercent / 200) * defSecMitigation))
      : Math.max(0.005, Math.min(0.035, 0.018 * (1 - sim.interceptionRatePercent / 180) * defSecMitigation));
    cityCasualties = Math.min(targetCity.population, Math.max(0, Math.round(targetCity.population * pct)));
    targetCity.population = Math.max(0, targetCity.population - cityCasualties);
    if (targetCity.population <= 0) {
      targetCity.population = 0;
      targetCity.status = 'destroyed';
      targetCity.destroyedAt = nowIso;
      targetCity.destroyedByCountryId = attacker.id;
      targetCity.destroyedByCountryName = attacker.name;
      targetCity.reconstructionStartedAt = null;
      targetCity.reconstructionEndsAt = null;
      destroyInstallationsInCityAtomic(db, defender, targetCity.id);
    }
  }
  sim.cityCasualties = cityCasualties;

  let captureInfo: { ok: true; capturedCityName: string; rewardAmount: number } | { ok: false; reason: string } | null = null;
  if (outcome === 'attacker_won') {
    captureInfo = applyCityCaptureAndRewardAtomic({
      db,
      exp,
      attacker,
      target: defender,
      decidedByUserId: 0,
      nowMs,
    });
    if (!captureInfo.ok) {
      exp.status = 'attacker_lost';
      sim.winner = 'attacker_lost';
    } else {
      sim.winner = 'attacker_won';
    }
  } else {
    exp.status = 'attacker_lost';
    exp.decidedByUserId = 0;
    exp.decidedAt = nowIso;
    sim.winner = 'attacker_lost';
  }

  const finalOutcomeText =
    sim.winner === 'attacker_won' && captureInfo?.ok
      ? `🏴 پیروزی نهایی مهاجم! کشور <b>${escHtml(attacker.name)}</b> شهر <b>${escHtml(exp.targetCityName)}</b> را تصاحب کرد (پاداش قفل‌شده ۱۰٪ خزانه: <b>${fmtNum(captureInfo.rewardAmount)}</b> 💰).`
      : `🛡️ پیروزی نهایی مدافع! کشور <b>${escHtml(defender.name)}</b> با موفقیت از شهر <b>${escHtml(exp.targetCityName)}</b> دفاع کرد و تهاجم دفع شد.`;

  sim.events.push({
    phase: 5,
    elapsedSeconds: 120,
    text: sim.winner === 'attacker_won'
      ? `🏁 نبرد ۱۲۰ ثانیه‌ای به پایان رسید؛ نیروهای <b>${escHtml(attacker.name)}</b> کنترل <b>${escHtml(exp.targetCityName)}</b> را در دست گرفتند.`
      : `🏁 نبرد ۱۲۰ ثانیه‌ای به پایان رسید؛ مدافعان <b>${escHtml(defender.name)}</b> شهر <b>${escHtml(exp.targetCityName)}</b> را حفظ کردند.`,
  });
  sim.completedPhase = 5;
  sim.finalizedAt = nowIso;

  const attackerTotalPower =
    sim.attackerBreakdown.airSuperiority +
    sim.attackerBreakdown.offensiveAir +
    sim.attackerBreakdown.groundPower +
    sim.attackerBreakdown.navalPower;
  const defenderTotalPower =
    sim.defenderBreakdown.defensePower +
    sim.defenderBreakdown.groundPower +
    sim.defenderBreakdown.airSuperiority +
    sim.defenderBreakdown.navalPower;

  const eventsSummary = sim.events
    .map((ev) => `• <b>[${ev.elapsedSeconds}s]</b> ${ev.text}`)
    .join('\n');

  const transitReportLine =
    exp.transitRouteNames && exp.transitRouteNames.length > 2
      ? `\n🛣 <b>مسیر عبور:</b> ${exp.transitRouteNames.map((n) => escHtml(n)).join(' ⬅️ ')} (کارایی تدارکات: <b>${Math.round((sim.supplyFactor ?? 1) * 100)}%</b>)`
      : '';
  const transitBasesReportLine =
    exp.transitBaseRefs && exp.transitBaseRefs.length > 0
      ? `\n🏗 <b>پایگاه‌های عبوری:</b> ${exp.transitBaseRefs.map((b) => `${escHtml(b.baseName)} (${escHtml(b.hostCountryName)} / ${escHtml(b.hostCityName)})`).join('، ')}`
      : '';

  const finalReportHtml = [
    `🏁 <b>گزارش نهایی نبرد ۱۲۰ ثانیه‌ای — شهر ${escHtml(exp.targetCityName)}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🏳️ <b>مهاجم:</b> <b>${escHtml(fmtCountryName(attacker))}</b>`,
    `🛡 <b>مدافع:</b> <b>${escHtml(fmtCountryName(defender))}</b>${transitReportLine}${transitBasesReportLine}`,
    `⏱ <b>مدت نبرد:</b> <b>۱۲۰ ثانیه (۵ فاز کامل)</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `<blockquote>📊 <b>مقایسه توان اولیه و عملکرد دفاعی</b>\n\n• توان متعارف مهاجم: <b>${fmtNum(attackerTotalPower)}</b>\n• توان دفاعی و متعارف مدافع: <b>${fmtNum(defenderTotalPower)}</b>\n• عملکرد پدافند هوایی مدافع: <b>${sim.interceptionRatePercent}%</b> رهگیری\n• شانس پیروزی محاسبه‌شده مهاجم: <b>${sim.winProbabilityPercent}%</b></blockquote>`,
    '',
    `<blockquote>📡 <b>رویدادهای کلیدی نبرد</b>\n\n${eventsSummary}</blockquote>`,
    '',
    `<blockquote>💥 <b>تلفات نیروهای متعارف و شهر</b>\n\n🏳️ <b>تلفات ${escHtml(attacker.name)}:</b>\n${formatLossesBlock(attackerLosses)}\n\n🛡 <b>تلفات ${escHtml(defender.name)}:</b>\n${formatLossesBlock(defenderLosses)}\n\n👥 <b>تلفات غیرنظامی شهر ${escHtml(exp.targetCityName)}:</b> <b>${fmtNum(cityCasualties)}</b> نفر</blockquote>`,
    '━━━━━━━━━━━━━━━━━━━━',
    `🏆 <b>نتیجه نهایی:</b> ${finalOutcomeText}`,
  ].join('\n');

  sim.finalReportHtml = finalReportHtml;
  const defenderJustDestroyed = isCountryDead(defender);
  if (defenderJustDestroyed) {
    defender.status = 'نابودشده';
  }
  saveDatabase(db);

  const actions: BotAction[] = [];
  const editedChats = new Set<string>();

  // Update tracked live messages cleanly in-place where messageId is known
  for (const tracked of sim.trackedMessages ?? []) {
    const key = `${tracked.chatId}:${tracked.messageId}`;
    if (editedChats.has(key)) continue;
    editedChats.add(key);
    actions.push({
      type: 'editMessageText',
      chatId: tracked.chatId,
      messageId: tracked.messageId,
      parseMode: 'HTML',
      text: finalReportHtml,
      replyMarkup: [],
    });
  }

  // Deliver automatic final campaign report strictly to Channel, Attacker group, and Defender group (NO Admin private approval messages!)
  if (exp.channelId && !sim.trackedMessages?.some((t) => String(t.chatId) === String(exp.channelId))) {
    actions.push({ type: 'sendMessage', chatId: exp.channelId, parseMode: 'HTML', text: finalReportHtml });
  }
  if (attacker.groupId !== null && !sim.trackedMessages?.some((t) => String(t.chatId) === String(attacker.groupId))) {
    actions.push({ type: 'sendMessage', chatId: attacker.groupId, parseMode: 'HTML', text: finalReportHtml });
  }
  if (
    defender.groupId !== null &&
    defender.groupId !== attacker.groupId &&
    !sim.trackedMessages?.some((t) => String(t.chatId) === String(defender.groupId))
  ) {
    actions.push({ type: 'sendMessage', chatId: defender.groupId, parseMode: 'HTML', text: finalReportHtml });
  }
  if (defenderJustDestroyed && defender.groupId !== null) {
    actions.push({ type: 'setChatTitle', chatId: defender.groupId, statusEmoji: '🔴' });
  }

  return { finalized: true, actions };
}

export function buildCampaignInitialTrackerText(
  exp: LandExpeditionRecord,
  attacker: Country,
  defender: Country,
  nowMs = Date.now(),
): string {
  return buildLiveCampaignStatusText(exp, fmtCountryName(attacker), fmtCountryName(defender), nowMs);
}

export function runCampaignSimulationSweep(
  nowMs = Date.now(),
  rng: () => number = Math.random,
): BotAction[] {
  const db = loadDatabase();
  const active = (db.landExpeditions ?? []).filter(
    (e) => e.status === 'simulating' && e.simulation && !e.simulation.finalizedAt,
  );
  if (active.length === 0) return [];

  const allActions: BotAction[] = [];
  let dbDirty = false;

  for (const exp of active) {
    if (campaignStepLocks.has(exp.id)) continue;
    campaignStepLocks.add(exp.id);
    try {
      const sim = exp.simulation;
      if (!sim || exp.status !== 'simulating' || sim.finalizedAt) continue;

      const elapsedMs = nowMs - sim.startedAtMs;

      if (nowMs >= sim.endsAtMs || elapsedMs >= CAMPAIGN_DURATION_MS) {
        const res = finalizeCampaignSimulationAtomic(db, exp, nowMs, rng);
        if (res.finalized) {
          dbDirty = true;
          allActions.push(...res.actions);
        }
        continue;
      }

      let targetPhase: 2 | 3 | 4 | null = null;
      if (elapsedMs >= 75_000 && sim.completedPhase < 4) targetPhase = 4;
      else if (elapsedMs >= 45_000 && sim.completedPhase < 3) targetPhase = 3;
      else if (elapsedMs >= 20_000 && sim.completedPhase < 2) targetPhase = 2;

      if (targetPhase !== null) {
        // Fill any intermediate missed phase sequentially (important for restart recovery!)
        for (const p of [2, 3, 4] as const) {
          if (p <= targetPhase && sim.completedPhase < p) {
            advanceCampaignToPhase(exp, p, rng);
            dbDirty = true;
          }
        }

        const attacker = db.countries.find((c) => c.id === exp.attackerCountryId);
        const defender = db.countries.find((c) => c.id === exp.targetCountryId);
        const statusText = buildLiveCampaignStatusText(
          exp,
          attacker ? fmtCountryName(attacker) : exp.attackerCountryName,
          defender ? fmtCountryName(defender) : exp.targetCountryName,
          nowMs,
        );

        for (const tracked of sim.trackedMessages ?? []) {
          allActions.push({
            type: 'editMessageText',
            chatId: tracked.chatId,
            messageId: tracked.messageId,
            parseMode: 'HTML',
            text: statusText,
          });
        }
      }
    } finally {
      campaignStepLocks.delete(exp.id);
    }
  }

  if (dbDirty) {
    saveDatabase(db);
  }
  return allActions;
}

export function recordCampaignTrackedMessage(
  expeditionId: string,
  role: 'channel' | 'attacker' | 'defender',
  chatId: number | string,
  messageId: number,
): void {
  if (!Number.isFinite(messageId) || messageId <= 0) return;
  const db = loadDatabase();
  const exp = (db.landExpeditions ?? []).find((e) => e.id === expeditionId);
  if (!exp?.simulation) return;
  if (!Array.isArray(exp.simulation.trackedMessages)) exp.simulation.trackedMessages = [];
  const exists = exp.simulation.trackedMessages.some(
    (m) => m.role === role && String(m.chatId) === String(chatId),
  );
  if (!exists) {
    exp.simulation.trackedMessages.push({ role, chatId, messageId });
    saveDatabase(db);
  }
}
