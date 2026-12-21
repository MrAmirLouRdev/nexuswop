export type AirDefenseKey = 'ironDome' | 'aster' | 'empDefense' | 'antiAir';

export type MissileThreatKey =
  | 'rockets'
  | 'cruiseMissiles'
  | 'chemicalMissiles'
  | 'clusterMissiles'
  | 'ballisticMissiles'
  | 'icbmMissiles'
  | 'nuclearMissiles'
  | 'empMissiles'
  | 'hypersonicMissiles';

export interface MissileThreatMeta {
  key: MissileThreatKey;
  label: string;
}

export const ALL_MISSILE_THREATS: MissileThreatMeta[] = [
  { key: 'rockets', label: '🧨 راکت (کروک)' },
  { key: 'cruiseMissiles', label: '🚀 موشک کروز' },
  { key: 'chemicalMissiles', label: '☣️ موشک شیمیایی' },
  { key: 'clusterMissiles', label: '💣 موشک خوشه‌ای' },
  { key: 'ballisticMissiles', label: '🚀 موشک بالستیک' },
  { key: 'icbmMissiles', label: '🛰 موشک قاره‌پیما' },
  { key: 'nuclearMissiles', label: '☢️ موشک هسته‌ای' },
  { key: 'empMissiles', label: '⚡ موشک الکترومغناطیسی' },
  { key: 'hypersonicMissiles', label: '🔥 موشک هایپرسونیک' },
];

export const AIR_DEFENSE_LABELS: Record<AirDefenseKey, string> = {
  ironDome: '🛡 گنبد آهنین',
  aster: '🔰 پدافند آستر',
  empDefense: '⚡ پدافند الکترومغناطیسی',
  antiAir: '🎯 ضدهوایی',
};

/**
 * درصد رهگیری هر پدافند هوایی در برابر کل موشک‌ها (بر اساس عملکرد واقعی پدافندها)
 * - گنبد آهنین (Iron Dome): بسیار قوی در راکت و کروز؛ ضعیف در بالستیک؛ صفر در قاره‌پیما، هسته‌ای، هایپرسونیک و B-2
 * - آستر (SAMP/T Aster 30): قوی در کروز، بالستیک، شیمیایی و خوشه‌ای؛ محدود در قاره‌پیما و هایپرسونیک
 * - پدافند الکترومغناطیسی: تخصصی علیه موشک الکترومغناطیسی و هدایت کروز؛ متوسط در بالستیک/هایپرسونیک؛ ضعیف در راکت غیرهدایت‌شونده
 * - ضدهوایی (AAA/SHORAD): متوسط/پایین در راکت و کروز ارتفاع‌پست؛ نزدیک صفر در بالستیک و صفر در قاره‌پیما/هایپرسونیک/B-2
 */
export const DEFENSE_INTERCEPTION_RATES: Record<AirDefenseKey, Record<MissileThreatKey, number>> = {
  ironDome: {
    rockets: 92,
    cruiseMissiles: 68,
    clusterMissiles: 75,
    chemicalMissiles: 60,
    ballisticMissiles: 20,
    empMissiles: 10,
    icbmMissiles: 0,
    nuclearMissiles: 0,
    hypersonicMissiles: 0,
  },
  aster: {
    rockets: 85,
    cruiseMissiles: 92,
    chemicalMissiles: 88,
    clusterMissiles: 85,
    ballisticMissiles: 80,
    empMissiles: 55,
    icbmMissiles: 35,
    nuclearMissiles: 30,
    hypersonicMissiles: 25,
  },
  empDefense: {
    rockets: 20,
    cruiseMissiles: 85,
    chemicalMissiles: 65,
    clusterMissiles: 55,
    ballisticMissiles: 45,
    empMissiles: 90,
    icbmMissiles: 20,
    nuclearMissiles: 25,
    hypersonicMissiles: 35,
  },
  antiAir: {
    rockets: 50,
    cruiseMissiles: 45,
    chemicalMissiles: 40,
    clusterMissiles: 35,
    empMissiles: 15,
    ballisticMissiles: 5,
    icbmMissiles: 0,
    nuclearMissiles: 0,
    hypersonicMissiles: 0,
  },
};

export const B2_STEALTH_INTERCEPTION_RATES: Record<AirDefenseKey, number> = {
  ironDome: 0,
  antiAir: 0,
  empDefense: 10,
  aster: 15,
};

export function isAirDefenseKey(key: string): key is AirDefenseKey {
  return key === 'ironDome' || key === 'aster' || key === 'empDefense' || key === 'antiAir';
}

export function getSortedDefenseRatesForMissile(missileKey: MissileThreatKey): Array<{
  defense: AirDefenseKey;
  label: string;
  rate: number;
}> {
  return (Object.keys(AIR_DEFENSE_LABELS) as AirDefenseKey[])
    .map((defense) => ({
      defense,
      label: AIR_DEFENSE_LABELS[defense],
      rate: DEFENSE_INTERCEPTION_RATES[defense][missileKey],
    }))
    .sort((a, b) => b.rate - a.rate);
}

export interface AirDefenseInterceptionBreakdown {
  baseInterceptionProbability: number;
  finalInterceptionProbability: number;
  defenseStrength: number;
  totalOperationalDefenses: number;
  weightedCapablePower: number;
  capApplied: number;
}

/**
 * Intelligent & Balanced Air Defense Interception Calculation
 *
 * Exact documented formula:
 * 1. Clamp missile-specific `baseProb` to [0, 100].
 * 2. Compute `totalOperationalDefenses` across all 4 systems (`ironDome`, `aster`, `empDefense`, `antiAir`)
 *    ignoring destroyed/zero/negative counts, and compute `weightedCapablePower` weighted by each system's
 *    real match efficiency `DEFENSE_INTERCEPTION_RATES[defKey][threat] / 100` * `operationalReadiness`.
 * 3. Absolute Owner Rules:
 *    - If `baseProb === 0`: returns `0%` ALWAYS (no air defense bonus can ever intercept a 0% missile).
 *    - If `baseProb === 100`: returns `100%` whenever `totalOperationalDefenses > 0 && operationalReadiness > 0`
 *      (a valid defense interception attempt exists); otherwise `0%`.
 * 4. Standard Combat (0 < baseProb < 100):
 *    - Saturating diminishing-returns battery curve: `batteryScore = effectivePower / (effectivePower + 350)` in [0, 1),
 *      preventing infinite linear stacking of air defense units.
 *    - Tech & security readiness factor: `upgradeMultiplier = 0.65 + 0.35 * (0.65 * tech/100 + 0.35 * security/100)`.
 *    - Combined `defenseStrength = clamp(batteryScore * upgradeMultiplier * (defenseStrengthWeight / 100), 0, 1)`.
 *    - Combined interception chance:
 *        `floor = (totalOperationalDefenses > 0 && operationalReadiness > 0) ? 0.15 : 0.10`
 *        `rawProb = baseProb * (floor + (1 - floor) * defenseStrength) + defenseStrength * max(0, maxCap - baseProb) * 0.45`
 *      clamped to [0, maxInterceptionCap] (default cap 85%).
 */
export function calculateAirDefenseInterception(params: {
  threat: MissileThreatKey;
  baseInterceptionProbability: number;
  defenderCounts: Record<AirDefenseKey, number>;
  defenderTechnology?: number;
  defenderSecurity?: number;
  operationalReadiness?: number;
  maxInterceptionCap?: number;
  defenseStrengthWeight?: number;
}): AirDefenseInterceptionBreakdown {
  const baseProb = Math.max(0, Math.min(100, Number(params.baseInterceptionProbability) || 0));
  const cap = Math.max(10, Math.min(99, Number(params.maxInterceptionCap ?? 85)));
  const weight = Math.max(0, Math.min(200, Number(params.defenseStrengthWeight ?? 100)));
  const readiness = Math.max(0, Math.min(1, Number(params.operationalReadiness ?? 1)));
  const techNorm = Math.max(0, Math.min(100, Number(params.defenderTechnology ?? 0))) / 100;
  const secNorm = Math.max(0, Math.min(100, Number(params.defenderSecurity ?? 0))) / 100;

  let totalOperationalDefenses = 0;
  let weightedCapablePower = 0;

  for (const defKey of ['aster', 'empDefense', 'ironDome', 'antiAir'] as AirDefenseKey[]) {
    const count = Math.max(0, Math.floor(Number(params.defenderCounts[defKey] ?? 0)));
    if (count <= 0) continue;
    totalOperationalDefenses += count;
    const matchRate = Math.max(0, DEFENSE_INTERCEPTION_RATES[defKey][params.threat] ?? 0) / 100;
    if (matchRate > 0) {
      weightedCapablePower += count * matchRate;
    }
  }

  // Rule 1: 0% base probability -> interception strictly impossible
  if (baseProb <= 0) {
    return {
      baseInterceptionProbability: 0,
      finalInterceptionProbability: 0,
      defenseStrength: 0,
      totalOperationalDefenses,
      weightedCapablePower,
      capApplied: cap,
    };
  }

  // Rule 2: 100% base probability -> guaranteed interception whenever a valid defense attempt is possible
  if (baseProb >= 100) {
    const canAttempt = totalOperationalDefenses > 0 && readiness > 0;
    return {
      baseInterceptionProbability: 100,
      finalInterceptionProbability: canAttempt ? 100 : 0,
      defenseStrength: canAttempt ? 1 : 0,
      totalOperationalDefenses,
      weightedCapablePower,
      capApplied: 100,
    };
  }

  // No operational defense systems available (or readiness is 0): cannot intercept
  if (totalOperationalDefenses <= 0 || readiness <= 0) {
    return {
      baseInterceptionProbability: baseProb,
      finalInterceptionProbability: 0,
      defenseStrength: 0,
      totalOperationalDefenses,
      weightedCapablePower: 0,
      capApplied: cap,
    };
  }

  const effectivePower = weightedCapablePower * readiness;
  const batteryScore = effectivePower > 0 ? effectivePower / (effectivePower + 350) : 0;
  const upgradeMultiplier = 0.65 + 0.35 * (0.65 * techNorm + 0.35 * secNorm);
  const defenseStrength = Math.max(
    0,
    Math.min(1, batteryScore * upgradeMultiplier * (weight / 100)),
  );

  // Operational defenses exist: weak capable coverage starts from a bounded low floor (12% of baseProb)
  // and scales smoothly with operational defense strength up to maxInterceptionCap.
  const operationalFloor = 0.12;
  const rawProb =
    baseProb * (operationalFloor + (1 - operationalFloor) * defenseStrength) +
    defenseStrength * Math.max(0, cap - baseProb) * 0.45;
  const finalInterceptionProbability = Math.round(Math.max(0, Math.min(cap, rawProb)) * 100) / 100;

  return {
    baseInterceptionProbability: baseProb,
    finalInterceptionProbability,
    defenseStrength: Math.round(defenseStrength * 1000) / 1000,
    totalOperationalDefenses,
    weightedCapablePower,
    capApplied: cap,
  };
}

/**
 * Unified single-pass resolution for missile attacks (city launches & trade convoy attacks).
 * Resolves interception exactly once per launch and computes bounded defense attrition.
 */
export function resolveMissileAttackEngagement(params: {
  threat: MissileThreatKey;
  incomingCount: number;
  baseInterceptionProbability: number;
  defenderCounts: Record<AirDefenseKey, number>;
  defenderTechnology?: number;
  defenderSecurity?: number;
  operationalReadiness?: number;
  maxInterceptionCap?: number;
  defenseStrengthWeight?: number;
}): {
  breakdown: AirDefenseInterceptionBreakdown;
  intercepted: number;
  penetrated: number;
  defenseLosses: Record<AirDefenseKey, number>;
  perSystem: Record<AirDefenseKey, { fired: number; intercepted: number }>;
} {
  const incomingCount = Math.max(0, Math.floor(params.incomingCount));
  const breakdown = calculateAirDefenseInterception(params);
  const defenseLosses: Record<AirDefenseKey, number> = {
    ironDome: 0,
    aster: 0,
    empDefense: 0,
    antiAir: 0,
  };
  const perSystem: Record<AirDefenseKey, { fired: number; intercepted: number }> = {
    ironDome: { fired: 0, intercepted: 0 },
    aster: { fired: 0, intercepted: 0 },
    empDefense: { fired: 0, intercepted: 0 },
    antiAir: { fired: 0, intercepted: 0 },
  };

  if (incomingCount <= 0) {
    return { breakdown, intercepted: 0, penetrated: 0, defenseLosses, perSystem };
  }

  const p = Math.max(0, Math.min(1, breakdown.finalInterceptionProbability / 100));
  let intercepted = 0;

  if (p >= 1) {
    intercepted = incomingCount;
  } else if (p > 0) {
    if (incomingCount <= 2000) {
      for (let i = 0; i < incomingCount; i++) {
        if (Math.random() < p) intercepted += 1;
      }
    } else {
      const mean = incomingCount * p;
      const stdDev = Math.sqrt(incomingCount * p * (1 - p));
      const u1 = Math.max(1e-7, Math.random());
      const u2 = Math.random();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      intercepted = Math.min(incomingCount, Math.max(0, Math.round(mean + z * stdDev)));
    }
  }

  const penetrated = Math.max(0, incomingCount - intercepted);

  // Allocate per-system fired & intercepted counts proportionally across capable operational systems
  const defKeys: AirDefenseKey[] = ['ironDome', 'aster', 'empDefense', 'antiAir'];
  const readiness = Math.max(0, Math.min(1, Number(params.operationalReadiness ?? 1)));
  if (readiness > 0) {
    const weights: Record<AirDefenseKey, number> = {
      ironDome: 0,
      aster: 0,
      empDefense: 0,
      antiAir: 0,
    };
    let totalWeight = 0;
    for (const defKey of defKeys) {
      const batteryCount = Math.max(0, Math.floor(params.defenderCounts[defKey] ?? 0));
      const rate = Math.max(0, DEFENSE_INTERCEPTION_RATES[defKey][params.threat] ?? 0) / 100;
      if (batteryCount > 0 && rate > 0) {
        weights[defKey] = batteryCount * rate;
        totalWeight += weights[defKey];
      }
    }

    if (totalWeight > 0) {
      const distribute = (total: number): Record<AirDefenseKey, number> => {
        const out: Record<AirDefenseKey, number> = {
          ironDome: 0,
          aster: 0,
          empDefense: 0,
          antiAir: 0,
        };
        if (total <= 0) return out;
        let allocated = 0;
        const remainders: Array<{ key: AirDefenseKey; rem: number }> = [];
        for (const k of defKeys) {
          const exact = (total * weights[k]) / totalWeight;
          const base = Math.floor(exact);
          out[k] = base;
          allocated += base;
          remainders.push({ key: k, rem: exact - base });
        }
        remainders.sort((a, b) => b.rem - a.rem);
        let left = total - allocated;
        for (const item of remainders) {
          if (left <= 0) break;
          if (weights[item.key] > 0) {
            out[item.key] += 1;
            left -= 1;
          }
        }
        return out;
      };

      const distributedIntercepted = distribute(intercepted);
      const distributedFired = distribute(incomingCount);
      for (const k of defKeys) {
        perSystem[k] = {
          intercepted: distributedIntercepted[k],
          fired: Math.max(distributedIntercepted[k], distributedFired[k]),
        };
      }
    }
  }

  // Bounded attrition on operational air defenses proportional to penetrated missiles (max 25%)
  if (penetrated > 0 && breakdown.totalOperationalDefenses > 0) {
    for (const defKey of ['aster', 'empDefense', 'ironDome', 'antiAir'] as AirDefenseKey[]) {
      const batteryCount = Math.max(0, Math.floor(params.defenderCounts[defKey] ?? 0));
      if (batteryCount <= 0) continue;
      const maxAttrition = Math.floor(batteryCount * 0.25);
      if (maxAttrition <= 0) continue;
      const rate = DEFENSE_INTERCEPTION_RATES[defKey][params.threat] ?? 0;
      const attritionFactor = rate > 0 ? 0.1 + Math.random() * 0.08 : 0.04;
      defenseLosses[defKey] = Math.max(0, Math.min(maxAttrition, Math.ceil(penetrated * attritionFactor)));
    }
  }

  return {
    breakdown,
    intercepted,
    penetrated,
    defenseLosses,
    perSystem,
  };
}

/**
 * Legacy helper updated to remain balanced and bounded (never auto-sweeps to 100%).
 */
export function simulateDefenseEngagement(params: {
  threat: MissileThreatKey | 'b2Bombers';
  incomingCount: number;
  defenderCounts: Record<AirDefenseKey, number>;
}): {
  intercepted: number;
  penetrated: number;
  defenseLosses: Record<AirDefenseKey, number>;
} {
  const { threat, incomingCount, defenderCounts } = params;
  if (incomingCount <= 0) {
    return {
      intercepted: 0,
      penetrated: 0,
      defenseLosses: { ironDome: 0, aster: 0, empDefense: 0, antiAir: 0 },
    };
  }
  if (threat === 'b2Bombers') {
    let remainingThreat = incomingCount;
    const defenseLosses: Record<AirDefenseKey, number> = {
      ironDome: 0,
      aster: 0,
      empDefense: 0,
      antiAir: 0,
    };
    for (const defKey of ['aster', 'empDefense', 'ironDome', 'antiAir'] as AirDefenseKey[]) {
      const batteryCount = Math.max(0, defenderCounts[defKey] ?? 0);
      if (batteryCount <= 0) continue;
      const rate = B2_STEALTH_INTERCEPTION_RATES[defKey];
      if (rate > 0 && remainingThreat > 0) {
        const effectiveP = Math.min(0.45, (rate / 100) * (batteryCount / (batteryCount + 200)));
        let interceptedHere = 0;
        for (let i = 0; i < remainingThreat; i++) {
          if (Math.random() < effectiveP) interceptedHere += 1;
        }
        remainingThreat = Math.max(0, remainingThreat - interceptedHere);
      }
      const maxAttrition = Math.floor(batteryCount * 0.25);
      defenseLosses[defKey] = Math.max(0, Math.min(maxAttrition, Math.ceil(remainingThreat * 0.25)));
    }
    return {
      intercepted: Math.max(0, incomingCount - remainingThreat),
      penetrated: remainingThreat,
      defenseLosses,
    };
  }

  const res = resolveMissileAttackEngagement({
    threat,
    incomingCount,
    baseInterceptionProbability: 35,
    defenderCounts,
  });
  return {
    intercepted: res.intercepted,
    penetrated: res.penetrated,
    defenseLosses: res.defenseLosses,
  };
}
