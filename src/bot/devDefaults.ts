import type {
  CountryDevelopmentConfig,
  CyberEspionageConfig,
  ForeignBaseCapacityConfig,
  MissileNuclearConfig,
  PopulationBoostConfig,
  TopRankingCategoryKey,
  TopRankingsConfig,
  TradeLimitsConfig,
} from './types.ts';

export function createDefaultDevelopmentConfig(): CountryDevelopmentConfig {
  return {
    maxTechnology: 100,
    maxSecurity: 100,
    maxHealth: 100,
    maxUnemployment: 100,
    maxWelfare: 100,
    techGainPerUpgrade: 5,
    techCostTable: [300000, 600000, 1000000, 1500000, 2000000],
    techExtraStepCost: 600000,
    buildingMaxLevel: 20,
    buildingTechRequirements: {
      '2': 5,
      '3': 10,
      '4': 15,
      '5': 20,
      '6': 25,
      '7': 30,
      '8': 35,
      '9': 40,
      '10': 45,
      '11': 50,
      '12': 56,
      '13': 62,
      '14': 68,
      '15': 74,
      '16': 80,
      '17': 85,
      '18': 90,
      '19': 95,
      '20': 100,
    },
    securityWorkforceCost: 500,
    securityGain: 5,
    healthMoneyCost: 400000,
    healthGain: 5,
    unemploymentMoneyCost: 350000,
    unemploymentWorkforceCost: 400,
    unemploymentReduction: 5,
    welfareMoneyCost: 500000,
    welfareBaseGain: 6,
    welfareGoodHealthThreshold: 60,
    welfareHighHealthBonus: 2,
    welfareLowHealthThreshold: 35,
    welfareLowHealthPenalty: 2,
    welfareGoodSecurityThreshold: 60,
    welfareHighSecurityBonus: 2,
    welfareLowSecurityThreshold: 30,
    welfareLowSecurityPenalty: 2,
    welfareHighUnemploymentThreshold: 30,
    welfareHighUnemploymentPenalty: 2,
    welfareEconomicBonusThreshold: 300000,
    welfareEconomicBonus: 1,
    welfareOnHealthUpgrade: 1,
    welfareOnSecurityUpgrade: 1,
    welfareOnUnemploymentFix: 2,
    welfarePenaltyOnAttack: 3,
  };
}

export function createDefaultMissileConfig(): MissileNuclearConfig {
  return {
    maxInterceptionCap: 85,
    defenseStrengthWeight: 100,
    interceptionProbability: 25,
    nuclearPopulationLossPercent: 80,
    nuclearTreasuryLossPercent: 35,
    nuclearWelfarePenalty: 15,
    reconstructionMoneyCost: 5000000,
    reconstructionWorkforceCost: 10000,
    reconstructionDurationSeconds: 300,
  };
}

export function createDefaultForeignBaseLimits(): ForeignBaseCapacityConfig {
  return {
    maxInfantry: 100000,
    maxMissiles: 50,
    maxArmorAndVehicles: 500,
    maxAirUnits: 100,
    categoryCaps: {},
  };
}

export function createDefaultCyberEspionageConfig(): CyberEspionageConfig {
  return {
    enabled: true,
    costs: [
      { resource: 'iron', amount: 200, enabled: true },
      { resource: 'diesel', amount: 200, enabled: true },
    ],
  };
}

export function createDefaultTradeLimitsConfig(): TradeLimitsConfig {
  return {
    air: {
      maxPerShipment: 1_000_000,
      maxPerCycle: 3_000_000,
      cycleWindowSeconds: 86_400,
      enabledCategories: {
        resources: true,
        missiles: true,
        military: true,
      },
      perItemMaxShipment: {
        rockets: 100,
        cruiseMissiles: 50,
        chemicalMissiles: 50,
        clusterMissiles: 50,
        ballisticMissiles: 40,
        icbmMissiles: 25,
        empMissiles: 25,
        hypersonicMissiles: 25,
      },
    },
    sea: {
      maxPerShipment: 5_000_000,
      maxPerCycle: 15_000_000,
      cycleWindowSeconds: 86_400,
      enabledCategories: {
        resources: true,
        missiles: true,
        military: true,
      },
      perItemMaxShipment: {
        rockets: 300,
        cruiseMissiles: 150,
        chemicalMissiles: 150,
        clusterMissiles: 150,
        ballisticMissiles: 100,
        icbmMissiles: 60,
        empMissiles: 60,
        hypersonicMissiles: 60,
      },
    },
  };
}

export function createDefaultPopulationBoostConfig(): PopulationBoostConfig {
  return {
    enabled: true,
    populationStep: 300_000,
    baseFoodCost: 50_000,
    foodCostIncrement: 25_000,
  };
}

export const ALL_TOP_RANKING_CATEGORIES: readonly TopRankingCategoryKey[] = [
  'treasury',
  'missiles',
  'military',
  'population',
  'technology',
  'buildings',
  'diamonds',
  'resources',
];

export function createDefaultTopRankingsConfig(): TopRankingsConfig {
  return {
    enabled: true,
    sendTime: '23:30',
    timezone: 'Asia/Tehran',
    topCount: 3,
    showValues: true,
    categories: ['treasury', 'missiles', 'military'],
    lastSentDate: null,
  };
}
