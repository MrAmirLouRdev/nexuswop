import type {
  ActivePanelRecord,
  AdminRecord,
  BackupMeta,
  BannedUserRecord,
  BaseAssistanceRequest,
  BaseTroopDeployment,
  BotAction,
  BotSettings,
  BotUserRecord,
  BroadcastFailedTarget,
  BroadcastRecord,
  ChangelogRecord,
  CityOperationalStatus,
  CityReconstructionRecord,
  Country,
  CountryDevelopmentConfig,
  CyberEspionageConfig,
  ForeignBaseCapacityConfig,
  ForeignBaseRequest,
  ForeignBaseTransferKey,
  ForeignMilitaryBase,
  GlobalRewardRecord,
  GroundWarRecord,
  InlineButton,
  InlineKeyboard,
  LeaderHistoryRecord,
  MarketItemConfig,
  MarketItemKey,
  MilitaryUnitPowerMultipliers,
  MissileAttackRecord,
  MissileNuclearConfig,
  MissilePowerConfig,
  MissilePowerKey,
  PendingMarketSuggestion,
  ShopOrder,
  ShopPackage,
  ShopPurchaseRecord,
  StatementRecord,
  TradeAttackMissileKey,
  TradeLimitsConfig,
  TradeOfferRecord,
  TradeRouteType,
  TradeableItemKey,
  UpgradeCostItem,
  UpgradeRecipe,
  UpgradeResourceKey,
  UpgradeTargetKey,
  WeeklyProductionRecord,
} from './bot/types.ts';

export type {
  ActivePanelRecord,
  AdminRecord,
  BackupMeta,
  BannedUserRecord,
  BaseAssistanceRequest,
  BaseTroopDeployment,
  BotAction,
  BotSettings,
  BotUserRecord,
  BroadcastFailedTarget,
  BroadcastRecord,
  ChangelogRecord,
  CityOperationalStatus,
  CityReconstructionRecord,
  Country,
  CountryDevelopmentConfig,
  CyberEspionageConfig,
  ForeignBaseCapacityConfig,
  ForeignBaseRequest,
  ForeignBaseTransferKey,
  ForeignMilitaryBase,
  GlobalRewardRecord,
  GroundWarRecord,
  InlineButton,
  InlineKeyboard,
  LeaderHistoryRecord,
  MarketItemConfig,
  MarketItemKey,
  MilitaryUnitPowerMultipliers,
  MissileAttackRecord,
  MissileNuclearConfig,
  MissilePowerConfig,
  MissilePowerKey,
  PendingMarketSuggestion,
  ShopOrder,
  ShopPackage,
  ShopPurchaseRecord,
  StatementRecord,
  TradeAttackMissileKey,
  TradeLimitsConfig,
  TradeOfferRecord,
  TradeRouteType,
  TradeableItemKey,
  UpgradeCostItem,
  UpgradeRecipe,
  UpgradeResourceKey,
  UpgradeTargetKey,
  WeeklyProductionRecord,
};

export interface AppStatePayload {
  db: {
    version: number;
    updatedAt: string;
    countries: Country[];
    leaderHistory: LeaderHistoryRecord[];
    admins: AdminRecord[];
    users: Record<string, BotUserRecord>;
    bannedUsers: Record<string, BannedUserRecord>;
    shopPurchases: ShopPurchaseRecord[];
    shopPackages: ShopPackage[];
    shopOrders: ShopOrder[];
    broadcasts: BroadcastRecord[];
    statements: StatementRecord[];
    upgradeRecipes: UpgradeRecipe[];
    missilePowers: MissilePowerConfig[];
    marketItems: MarketItemConfig[];
    pendingMarketSuggestion?: PendingMarketSuggestion | null;
    trades: TradeOfferRecord[];
    foreignBaseRequests?: ForeignBaseRequest[];
    foreignMilitaryBases?: ForeignMilitaryBase[];
    groundWars?: GroundWarRecord[];
    baseTroopDeployments?: BaseTroopDeployment[];
    baseAssistanceRequests?: BaseAssistanceRequest[];
    missileAttackRecords?: MissileAttackRecord[];
    cityReconstructions?: CityReconstructionRecord[];
    globalRewards?: GlobalRewardRecord[];
    weeklyProductionLogs?: WeeklyProductionRecord[];
    changelogs?: ChangelogRecord[];
    settings: BotSettings;
    activePanels?: Record<string, ActivePanelRecord>;
  };
  ownerIds: number[];
  telegram: {
    configured: boolean;
    maskedToken?: string | null;
    pollingActive: boolean;
    botUsername: string | null;
    lastError: string | null;
  };
  backups: BackupMeta[];
}
