import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getOwnerIds, getTelegramBotToken } from './src/bot/config.ts';
import {
  DEFAULT_LATEST_UPDATE_SUMMARY,
  buildUpdateAnnouncementHtml,
  checkAndUnlockExpeditionRewards,
  collectPendingOwnerChangelogActions,
  distributeGlobalRewardAtomic,
  isOwner,
  normalizeChannelIdentifier,
  parseGroupAndTopicInput,
  processCallbackQuery,
  processIncomingMessage,
  registerActivePanel,
  registerChannelAnnouncement,
  buildMainGroupCountryStatusReportMessages,
  buildTopRankingsReportMessages,
  getTopRankingsConfig,
  resetGlobalUpgradeTimerAtomic,
  runExpiredPanelSweep,
  runMainGroupReportSweep,
  runMarketDailyResetSweep,
  runScheduledChannelLinksSweep,
  runScheduledPanelDeletionSweep,
  runTopRankingsReportSweep,
  runTradeArrivalSweep,
  syncCountryGroupTitleAction,
} from './src/bot/engine.ts';
import {
  clampStatValue,
  createBackupSnapshot,
  exportDatabaseJson,
  importDatabaseJson,
  listBackups,
  loadDatabase,
  normalizeDevelopmentConfig,
  normalizeForeignBaseLimits,
  normalizeMissileConfig,
  normalizeTradeLimitsConfig,
  readBackupFile,
  resetDatabase,
  saveDatabase,
  startMidnightBackupScheduler,
} from './src/bot/store.ts';
import {
  buildLeaderReportHtml,
  buildLeaderReportTxt,
  recordLeaderAssigned,
  recordLeaderDemoted,
} from './src/bot/leaders.ts';
import {
  createNewCountryAtomic,
  resetAllCountriesAtomic,
  resetSingleCountryAtomic,
  setCountrySuperpowerAtomic,
} from './src/bot/seed.ts';
import { runCampaignSimulationSweep } from './src/bot/campaign.ts';
import { CAMPAIGN_UNIT_POWER_SPECS, clampCampaignUnitMultiplier } from './src/bot/weaponCatalog.ts';
import { isAuthorizedOwnerTelegramId } from './src/bot/webAuth.ts';
import { ALL_TOP_RANKING_CATEGORIES } from './src/bot/devDefaults.ts';
import {
  applyBotMarketSuggestion,
  clampTrendPercent,
  generateBotMarketSuggestion,
  getMarketItemDailyLimit,
  getMarketItemDailyRemaining,
  recordMarketTransaction,
} from './src/bot/market.ts';
import {
  clearChannelMembershipCache,
  dispatchTelegramActions,
  getTelegramRunnerStatus,
  retryFailedWeeklyUpgradeNotifications,
  sendAutoBackupToOwners,
  startTelegramBotRunner,
  updateTelegramBotTokenAndRestart,
  verifyBotGroupSendPermission,
} from './src/bot/telegram.ts';
import type {
  BotAction,
  IncomingCallbackQuery,
  IncomingTelegramMessage,
  UpgradeCostItem,
  UpgradeResourceKey,
} from './src/bot/types.ts';
import {
  PRE_CSRF_COOKIE_NAME,
  REMEMBER_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  bootstrapWebOwners,
  buildCookieOptions,
  derivePreLoginCsrfToken,
  getSessionSecret,
  isOriginAllowed,
  isRequestHttps,
  parseCookies,
  performChangePassword,
  performLogoutAllDevices,
  performLogoutCurrent,
  performOwnerLogin,
  resolveOrRotateAuthContext,
  safeEqualStrings,
  type AuthContext,
} from './src/bot/webAuth.ts';

const VALID_UPGRADE_RESOURCES = new Set<UpgradeResourceKey>([
  'food',
  'treasury',
  'workforce',
  'iron',
  'steel',
  'gasoline',
  'diesel',
  'uranium',
  'diamonds',
]);

function getStatePayload() {
  const db = loadDatabase();
  const {
    sessions: _ignored,
    countryDefaults: _ignoredDefaults,
    webOwners: _ignoredOwners,
    webSessions: _ignoredSessions,
    webTrustedDevices: _ignoredDevices,
    ...safeDb
  } = db;
  return {
    db: safeDb,
    ownerIds: getOwnerIds(),
    telegram: getTelegramRunnerStatus(),
    backups: listBackups(),
  };
}

interface BackgroundTradeEvent {
  seq: number;
  createdAt: string;
  actions: BotAction[];
}

let bgEventSeq = 0;
const backgroundEvents: BackgroundTradeEvent[] = [];

function recordBackgroundActions(actions: BotAction[]): BackgroundTradeEvent[] {
  if (actions.length === 0) return [];
  const evt: BackgroundTradeEvent = {
    seq: ++bgEventSeq,
    createdAt: new Date().toISOString(),
    actions,
  };
  backgroundEvents.push(evt);
  if (backgroundEvents.length > 50) {
    backgroundEvents.splice(0, backgroundEvents.length - 50);
  }
  const token = getTelegramBotToken();
  if (token) {
    void dispatchTelegramActions(token, actions);
  }
  return [evt];
}

function configureTrustProxy(app: express.Express): void {
  const raw = process.env.TRUST_PROXY?.trim();
  if (!raw || raw.toLowerCase() === 'false' || raw === '0') {
    app.set('trust proxy', false);
    return;
  }
  const num = Number(raw);
  if (Number.isInteger(num) && num > 0 && num <= 5) {
    app.set('trust proxy', num);
    return;
  }
  if (['loopback', 'linklocal', 'uniquelocal'].includes(raw.toLowerCase())) {
    app.set('trust proxy', raw.toLowerCase());
    return;
  }
  // Allow explicit proxy IP/CIDR allowlist only (never blind wildcard)
  if (raw.toLowerCase() !== 'true') {
    app.set('trust proxy', raw);
    return;
  }
  app.set('trust proxy', 1);
}

export async function createServerApp(options?: { enableVite?: boolean; enableBackgroundWorkers?: boolean }) {
  const app = express();
  app.disable('x-powered-by');
  configureTrustProxy(app);
  app.use(express.json({ limit: '10mb' }));

  // Validate cryptographic secret & bootstrap initial owner accounts cleanly
  getSessionSecret();
  const initialDb = loadDatabase();
  bootstrapWebOwners(initialDb, saveDatabase);

  // Global security headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    if (process.env.NODE_ENV === 'production' && isRequestHttps(req)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Strict CORS & Origin allowlist for all /api/* routes (no wildcard with credentials)
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    const origin = req.headers.origin;
    if (origin) {
      if (!isOriginAllowed(origin, req)) {
        res.status(403).json({ error: 'مبدأ درخواست (Origin) مجاز نیست.' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', new URL(origin).origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const dataTradeMediaDir = path.resolve(process.cwd(), 'data', 'trade-media');
  if (!fs.existsSync(dataTradeMediaDir)) {
    fs.mkdirSync(dataTradeMediaDir, { recursive: true });
  }
  const tradeImagesDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
  if (!fs.existsSync(tradeImagesDir)) {
    fs.mkdirSync(tradeImagesDir, { recursive: true });
  }
  app.use('/trade-media', express.static(dataTradeMediaDir));
  app.use('/trade-media', express.static(tradeImagesDir));

  const photosDir = path.resolve(process.cwd(), 'photos');
  if (!fs.existsSync(photosDir)) {
    fs.mkdirSync(photosDir, { recursive: true });
  }
  app.use('/photos', express.static(photosDir));

  // Public health check (no secrets or game state)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public auth status probe (never leaks DB, owner IDs, or bot tokens)
  app.get('/api/auth/me', (req, res) => {
    const db = loadDatabase();
    const auth = resolveOrRotateAuthContext(db, req, res, saveDatabase);
    if (!auth.authenticated || !auth.account) {
      res.json({ authenticated: false, csrfToken: auth.csrfToken });
      return;
    }
    res.json({
      authenticated: true,
      csrfToken: auth.csrfToken,
      user: {
        id: auth.account.id,
        username: auth.account.username,
        ownerTelegramId: auth.account.ownerTelegramId,
        mustChangePassword: auth.account.mustChangePassword,
        enforcePasswordChange: Boolean(auth.mustChangePassword),
        lastLoginAt: auth.account.lastLoginAt ?? null,
      },
    });
  });

  // Owner login (rate-limited + CSRF-protected + Argon2id + Remember Me trusted-device issuance)
  app.post('/api/auth/login', (req, res) => {
    const db = loadDatabase();
    const cookies = parseCookies(req);
    const headerCsrf = String(req.get('x-csrf-token') || '');
    const preCookie = cookies[PRE_CSRF_COOKIE_NAME];
    const validPreCsrf = Boolean(
      preCookie && safeEqualStrings(headerCsrf, derivePreLoginCsrfToken(preCookie)),
    );
    let validActiveCsrf = false;
    if (!validPreCsrf) {
      const existingAuth = resolveOrRotateAuthContext(db, req, res, saveDatabase);
      validActiveCsrf = Boolean(
        existingAuth.authenticated && safeEqualStrings(headerCsrf, existingAuth.csrfToken),
      );
    }
    if (!validPreCsrf && !validActiveCsrf) {
      res.status(403).json({ error: 'توکن امنیتی CSRF نامعتبر است. صفحه را رفرش کنید و دوباره تلاش کنید.' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rememberMe = Boolean(req.body?.rememberMe);

    const loginRes = performOwnerLogin({
      db,
      username,
      password,
      rememberMe,
      req,
      res,
      saveFn: saveDatabase,
    });
    if (!loginRes.ok) {
      if (loginRes.retryAfterSeconds) {
        res.setHeader('Retry-After', String(loginRes.retryAfterSeconds));
      }
      res.status(loginRes.status).json({ error: loginRes.error });
      return;
    }

    res.json({
      authenticated: true,
      csrfToken: loginRes.csrfToken,
      user: {
        id: loginRes.account.id,
        username: loginRes.account.username,
        ownerTelegramId: loginRes.account.ownerTelegramId,
        mustChangePassword: loginRes.account.mustChangePassword,
        enforcePasswordChange: loginRes.mustChangePassword,
        lastLoginAt: loginRes.account.lastLoginAt ?? null,
      },
    });
  });

  // Global /api authentication, CSRF, and initial-password-change guard for ALL remaining routes
  app.use('/api', (req, res, next) => {
    const db = loadDatabase();
    const auth = resolveOrRotateAuthContext(db, req, res, saveDatabase);
    if (!auth.authenticated || !auth.account || !auth.session) {
      res.status(401).json({ error: 'احراز هویت الزامی است. لطفاً ابتدا وارد پنل مالک شوید.' });
      return;
    }
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method.toUpperCase())) {
      const headerCsrf = String(req.get('x-csrf-token') || '');
      if (!safeEqualStrings(headerCsrf, auth.csrfToken)) {
        res.status(403).json({ error: 'توکن امنیتی CSRF نامعتبر یا منقضی است.' });
        return;
      }
    }
    if (
      auth.mustChangePassword &&
      !['/auth/logout', '/auth/logout-all', '/auth/change-password'].includes(req.path)
    ) {
      res.status(403).json({
        error: 'برای ادامه کار در محیط عملیاتی، ابتدا باید رمز عبور اولیه خود را تغییر دهید.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
      return;
    }
    (res.locals as { auth?: AuthContext }).auth = auth;
    next();
  });

  // Authenticated auth & device management endpoints
  app.post('/api/auth/logout', (req, res) => {
    const db = loadDatabase();
    const auth = (res.locals as { auth: AuthContext }).auth;
    performLogoutCurrent(db, auth, req, res, saveDatabase);
    res.json({ ok: true });
  });

  app.post('/api/auth/logout-all', (req, res) => {
    const db = loadDatabase();
    const auth = (res.locals as { auth: AuthContext }).auth;
    const result = performLogoutAllDevices(db, auth.account!.id, req, res, saveDatabase);
    res.json({ ok: true, ...result });
  });

  app.post('/api/auth/change-password', (req, res) => {
    const db = loadDatabase();
    const auth = (res.locals as { auth: AuthContext }).auth;
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const result = performChangePassword({
      db,
      account: auth.account!,
      currentSession: auth.session!,
      currentPassword,
      newPassword,
      req,
      res,
      saveFn: saveDatabase,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      ok: true,
      csrfToken: result.csrfToken,
      revokedDevices: result.revokedDevices,
      mustChangePassword: false,
      enforcePasswordChange: false,
    });
  });

  app.get('/api/auth/sessions', (_req, res) => {
    const db = loadDatabase();
    const auth = (res.locals as { auth: AuthContext }).auth;
    const nowMs = Date.now();

    const activeDevices = (db.webTrustedDevices ?? [])
      .filter((d) => d.ownerAccountId === auth.account!.id && !d.revokedAt && Date.parse(d.expiresAt) > nowMs)
      .map((d) => ({
        id: d.id,
        kind: 'trusted_device' as const,
        deviceLabel: d.deviceLabel,
        lastIp: d.lastIp,
        createdAt: d.createdAt,
        lastActivityAt: d.lastActivityAt,
        expiresAt: d.expiresAt,
        isCurrent: d.id === auth.session?.trustedDeviceId,
      }));

    const activeSessions = (db.webSessions ?? [])
      .filter((s) => s.ownerAccountId === auth.account!.id && !s.revokedAt && Date.parse(s.expiresAt) > nowMs)
      .map((s) => ({
        id: s.id,
        kind: 'session' as const,
        deviceLabel: s.deviceLabel,
        lastIp: s.lastIp,
        createdAt: s.createdAt,
        lastActivityAt: s.lastActivityAt,
        expiresAt: s.expiresAt,
        trustedDeviceId: s.trustedDeviceId ?? null,
        isCurrent: s.id === auth.session?.id,
      }));

    res.json({ devices: activeDevices, sessions: activeSessions });
  });

  app.delete('/api/auth/devices/:id', (req, res) => {
    const db = loadDatabase();
    const auth = (res.locals as { auth: AuthContext }).auth;
    const targetId = req.params.id;
    const nowIso = new Date().toISOString();

    const dev = (db.webTrustedDevices ?? []).find(
      (d) => d.id === targetId && d.ownerAccountId === auth.account!.id && !d.revokedAt,
    );
    if (dev) {
      dev.revokedAt = nowIso;
      for (const s of db.webSessions ?? []) {
        if (s.trustedDeviceId === dev.id && !s.revokedAt) {
          s.revokedAt = nowIso;
        }
      }
      const revokedCurrent = auth.session?.trustedDeviceId === dev.id;
      saveDatabase(db);
      if (revokedCurrent) {
        res.clearCookie(SESSION_COOKIE_NAME, buildCookieOptions(req));
        res.clearCookie(REMEMBER_COOKIE_NAME, buildCookieOptions(req));
      }
      res.json({ ok: true, revokedCurrent });
      return;
    }

    const sess = (db.webSessions ?? []).find(
      (s) => s.id === targetId && s.ownerAccountId === auth.account!.id && !s.revokedAt,
    );
    if (sess) {
      sess.revokedAt = nowIso;
      const revokedCurrent = sess.id === auth.session?.id;
      saveDatabase(db);
      if (revokedCurrent) {
        res.clearCookie(SESSION_COOKIE_NAME, buildCookieOptions(req));
      }
      res.json({ ok: true, revokedCurrent });
      return;
    }

    res.status(404).json({ error: 'دستگاه یا نشست مورد نظر یافت نشد.' });
  });

  // Protected Owner Panel API Routes
  app.get('/api/state', (_req, res) => {
    res.json(getStatePayload());
  });

  app.post('/api/sim/message', (req, res) => {
    try {
      const msg = req.body as IncomingTelegramMessage;
      if (!msg || !msg.chat || typeof msg.chat.id !== 'number') {
        res.status(400).json({ error: 'ساختار پیام نامعتبر است.' });
        return;
      }
      const actions = processIncomingMessage({ ...msg, isChannelMember: true });
      res.json({ actions, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطای سرور' });
    }
  });

  app.post('/api/sim/callback', (req, res) => {
    try {
      const query = req.body as IncomingCallbackQuery;
      if (!query || !query.from || typeof query.from.id !== 'number') {
        res.status(400).json({ error: 'ساختار کال‌بک نامعتبر است.' });
        return;
      }
      const actions = processCallbackQuery({ ...query, isChannelMember: true });
      res.json({ actions, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطای سرور' });
    }
  });

  app.post('/api/countries', (req, res) => {
    try {
      const auth = (res.locals as { auth?: AuthContext }).auth;
      if (!auth?.account || !isAuthorizedOwnerTelegramId(auth.account.ownerTelegramId)) {
        res.status(403).json({ error: 'فقط مالک تاییدشده مجاز به افزودن کشور جدید است.' });
        return;
      }
      const db = loadDatabase();
      const body = (req.body || {}) as Record<string, unknown>;
      const result = createNewCountryAtomic(db, {
        name: String(body.name || ''),
        flag: String(body.flag || ''),
        groupId:
          body.groupId === null || body.groupId === undefined || body.groupId === ''
            ? null
            : Number(body.groupId),
        leaderId:
          body.leaderId === null || body.leaderId === undefined || body.leaderId === ''
            ? null
            : Number(body.leaderId),
        leaderName: typeof body.leaderName === 'string' ? body.leaderName : null,
        cities: Array.isArray(body.cities)
          ? body.cities.map((c: unknown) => {
              const item = (c || {}) as Record<string, unknown>;
              return {
                name: String(item.name || ''),
                population: Number(item.population ?? 0),
              };
            })
          : undefined,
        treasury: body.treasury !== undefined ? Number(body.treasury) : undefined,
        diamonds: body.diamonds !== undefined ? Number(body.diamonds) : undefined,
        workforce: body.workforce !== undefined ? Number(body.workforce) : undefined,
        isSuperpower: typeof body.isSuperpower === 'boolean' ? body.isSuperpower : false,
        status: typeof body.status === 'string' ? body.status : undefined,
        stats:
          body.stats && typeof body.stats === 'object'
            ? (body.stats as Partial<typeof db.countries[0]['stats']>)
            : undefined,
      });

      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      if (result.country.leaderId !== null) {
        const lid = result.country.leaderId;
        result.country.leaderId = null;
        recordLeaderAssigned(db, result.country, {
          leaderId: lid,
          leaderName: result.country.leaderName || db.users[String(lid)]?.fullName || `رهبر (${lid})`,
          leaderUsername: db.users[String(lid)]?.username || null,
          assignedBy: auth.account.ownerTelegramId,
          method: 'web_panel',
        });
      }

      saveDatabase(db);
      const titleSync = syncCountryGroupTitleAction(result.country);
      if (titleSync) {
        saveDatabase(db);
        recordBackgroundActions([titleSync]);
      }

      res.status(201).json({ country: result.country, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ایجاد کشور جدید' });
    }
  });

  app.patch('/api/countries/:id', (req, res) => {
    try {
      const db = loadDatabase();
      const country = db.countries.find((c) => c.id === req.params.id);
      if (!country) {
        res.status(404).json({ error: 'کشور یافت نشد.' });
        return;
      }

      const body = req.body as Record<string, unknown>;

      if ('groupId' in body) {
        if (body.groupId === null || body.groupId === '') {
          country.groupId = null;
          country.groupInitialized = false;
        } else {
          const gid = Number(body.groupId);
          if (!Number.isFinite(gid)) {
            res.status(400).json({ error: 'آیدی گروه باید عدد معتبر باشد.' });
            return;
          }
          country.groupId = gid;
        }
      }

      if ('leaderId' in body) {
        const ownerActor =
          (res.locals as { auth?: AuthContext }).auth?.account?.ownerTelegramId ??
          getOwnerIds()[0] ??
          100000001;
        if (body.leaderId === null || body.leaderId === '') {
          recordLeaderDemoted(db, country, {
            demotedBy: ownerActor,
            reason: 'دیموت و حذف لیدر از پنل مدیریت وب',
          });
        } else {
          const lid = Number(body.leaderId);
          if (!Number.isFinite(lid) || lid <= 0) {
            res.status(400).json({ error: 'آیدی رهبر باید عدد مثبت معتبر باشد.' });
            return;
          }
          const nextName =
            typeof body.leaderName === 'string' && body.leaderName.trim()
              ? body.leaderName.trim()
              : db.users[String(lid)]?.fullName || `رهبر (${lid})`;
          if (country.leaderId !== lid) {
            recordLeaderAssigned(db, country, {
              leaderId: lid,
              leaderName: nextName,
              leaderUsername: db.users[String(lid)]?.username || null,
              assignedBy: ownerActor,
              method: 'web_panel',
            });
          } else {
            country.leaderName = nextName;
          }
          if ('leaderSetByCommand' in body) {
            country.leaderSetByCommand = Boolean(body.leaderSetByCommand);
          }
        }
      }

      if (typeof body.isSuperpower === 'boolean') {
        setCountrySuperpowerAtomic(
          country,
          body.isSuperpower,
          typeof body.status === 'string' && body.status.trim() ? body.status.trim() : undefined,
        );
      } else if (typeof body.status === 'string' && body.status.trim()) {
        country.status = body.status.trim();
      }

      if (Array.isArray(body.cities) && body.cities.length === country.cities.length) {
        for (let i = 0; i < country.cities.length; i++) {
          const incomingCity = body.cities[i] as Record<string, unknown>;
          const pop = Number(incomingCity.population);
          if (typeof incomingCity.name !== 'string' || !incomingCity.name.trim() || !Number.isFinite(pop) || pop < 0) {
            res.status(400).json({ error: 'نام و جمعیت شهرها باید معتبر باشند.' });
            return;
          }
          country.cities[i].name = incomingCity.name.trim();
          country.cities[i].population = pop;
        }
      }

      if (body.economy && typeof body.economy === 'object') {
        const econ = body.economy as Record<string, unknown>;
        for (const k of ['treasury', 'diamonds', 'economicProfit', 'tourismProfit', 'workforce'] as const) {
          if (k in econ) {
            const v = Number(econ[k]);
            if (Number.isFinite(v) && v >= 0) country.economy[k] = v;
          }
        }
      }

      if (body.resources && typeof body.resources === 'object') {
        const resObj = body.resources as Record<string, unknown>;
        for (const k of ['gasoline', 'diesel', 'steel', 'iron', 'uranium', 'food'] as const) {
          if (k in resObj) {
            const v = Number(resObj[k]);
            if (Number.isFinite(v) && v >= 0) country.resources[k] = v;
          }
        }
      }

      if (body.military && typeof body.military === 'object') {
        const mil = body.military as Record<string, unknown>;
        for (const k of Object.keys(country.military) as Array<keyof typeof country.military>) {
          if (k in mil) {
            const v = Number(mil[k]);
            if (Number.isFinite(v) && v >= 0) country.military[k] = v;
          }
        }
      }

      if ('cyberEspionageUses' in body) {
        const ce = Number(body.cyberEspionageUses);
        if (Number.isFinite(ce) && ce >= 0) {
          country.cyberEspionageUses = Math.floor(ce);
        }
      }

      if (body.stats && typeof body.stats === 'object') {
        const st = body.stats as Record<string, unknown>;
        const cfg = normalizeDevelopmentConfig(db.settings.developmentConfig);
        const capMap: Record<keyof typeof country.stats, number> = {
          technology: cfg.maxTechnology,
          welfare: cfg.maxWelfare,
          unemployment: cfg.maxUnemployment,
          health: cfg.maxHealth,
          security: cfg.maxSecurity,
        };
        for (const k of ['technology', 'welfare', 'unemployment', 'health', 'security'] as const) {
          if (k in st) {
            const v = Number(st[k]);
            if (Number.isFinite(v)) {
              country.stats[k] = clampStatValue(v, Math.min(100, capMap[k]));
            }
          }
        }
        checkAndUnlockExpeditionRewards(db, country);
      }

      saveDatabase(db);
      if ('groupId' in body || typeof body.isSuperpower === 'boolean' || (typeof body.status === 'string' && body.status.trim())) {
        const titleSync = syncCountryGroupTitleAction(country);
        if (titleSync) {
          saveDatabase(db);
          recordBackgroundActions([titleSync]);
        }
      }
      res.json(getStatePayload());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ویرایش کشور' });
    }
  });

  app.post('/api/admins', (req, res) => {
    const db = loadDatabase();
    const userId = Number(req.body?.userId);
    const fullName = String(req.body?.fullName || '').trim();
    const username = req.body?.username ? String(req.body.username).trim() : undefined;
    if (!Number.isFinite(userId) || userId <= 0) {
      res.status(400).json({ error: 'آیدی عددی معتبر وارد کنید.' });
      return;
    }
    if (isOwner(userId)) {
      res.status(400).json({ error: 'این کاربر مالک ربات است.' });
      return;
    }
    if (db.admins.some((a) => a.userId === userId)) {
      res.status(400).json({ error: 'این ادمین قبلاً ثبت شده است.' });
      return;
    }
    db.admins.push({
      userId,
      fullName: fullName || `ادمین (${userId})`,
      username,
      addedBy: getOwnerIds()[0] ?? 100000001,
      addedAt: new Date().toISOString(),
    });
    saveDatabase(db);
    res.json(getStatePayload());
  });

  app.delete('/api/admins/:userId', (req, res) => {
    const db = loadDatabase();
    const userId = Number(req.params.userId);
    db.admins = db.admins.filter((a) => a.userId !== userId);
    saveDatabase(db);
    res.json(getStatePayload());
  });

  app.post('/api/bans', (req, res) => {
    const db = loadDatabase();
    const userId = Number(req.body?.userId);
    const reason = String(req.body?.reason || 'تخلف از قوانین').trim();
    if (!Number.isFinite(userId) || userId <= 0) {
      res.status(400).json({ error: 'آیدی عددی معتبر وارد کنید.' });
      return;
    }
    if (isOwner(userId)) {
      res.status(400).json({ error: 'مالک ربات قابل بن شدن نیست.' });
      return;
    }
    db.bannedUsers[String(userId)] = {
      userId,
      fullName: db.users[String(userId)]?.fullName,
      username: db.users[String(userId)]?.username,
      reason,
      bannedBy: getOwnerIds()[0] ?? 100000001,
      bannedAt: new Date().toISOString(),
    };
    saveDatabase(db);
    res.json(getStatePayload());
  });

  app.delete('/api/bans/:userId', (req, res) => {
    const db = loadDatabase();
    delete db.bannedUsers[String(Number(req.params.userId))];
    saveDatabase(db);
    res.json(getStatePayload());
  });

  app.post('/api/settings', async (req, res) => {
    const db = loadDatabase();
    if (typeof req.body?.botEnabled === 'boolean') {
      db.settings.botEnabled = req.body.botEnabled;
    }
    if (typeof req.body?.mainChannelId === 'string' && req.body.mainChannelId.trim()) {
      const normalizedMain = normalizeChannelIdentifier(req.body.mainChannelId);
      if (normalizedMain && normalizedMain !== db.settings.mainChannelId) {
        db.settings.mainChannelId = normalizedMain;
        for (const u of Object.values(db.users)) {
          u.channelVerified = false;
          u.channelVerifiedAt = null;
        }
        clearChannelMembershipCache();
      }
    }
    if ('statementChannelId' in (req.body || {})) {
      const val = req.body.statementChannelId;
      db.settings.statementChannelId =
        typeof val === 'string' && val.trim() ? val.trim() : null;
    }
    if ('updatesChannelId' in (req.body || {})) {
      const val = req.body.updatesChannelId;
      db.settings.updatesChannelId =
        typeof val === 'string' && val.trim() ? val.trim() : null;
    }
    if ('eventsChannelId' in (req.body || {})) {
      const val = req.body.eventsChannelId;
      db.settings.eventsChannelId =
        typeof val === 'string' && val.trim() ? val.trim() : null;
    }
    if ('paymentDebugChannelId' in (req.body || {})) {
      const val = req.body.paymentDebugChannelId;
      db.settings.paymentDebugChannelId =
        typeof val === 'string' && val.trim() ? val.trim() : null;
    }
    if ('supportId' in (req.body || {})) {
      const val = req.body.supportId;
      db.settings.supportId =
        typeof val === 'string' && val.trim() ? val.trim() : null;
    }
    if (typeof req.body?.paymentCardNumber === 'string' && req.body.paymentCardNumber.trim()) {
      db.settings.paymentCardNumber = req.body.paymentCardNumber.trim();
    }
    if (typeof req.body?.paymentCardHolder === 'string' && req.body.paymentCardHolder.trim()) {
      db.settings.paymentCardHolder = req.body.paymentCardHolder.trim();
    }
    if (req.body?.setLeaderScope === 'per_country' || req.body?.setLeaderScope === 'global') {
      db.settings.setLeaderScope = req.body.setLeaderScope;
    }
    if ('tradeChannelId' in (req.body || {})) {
      const val = req.body.tradeChannelId;
      db.settings.tradeChannelId =
        typeof val === 'string' && val.trim() ? val.trim() : null;
    }
    if ('tradeTransitSeconds' in (req.body || {})) {
      const sec = Number(req.body.tradeTransitSeconds);
      if (Number.isFinite(sec)) {
        db.settings.tradeTransitSeconds = Math.min(3600, Math.max(15, Math.round(sec)));
      }
    }
    if ('tradeSeaPhoto' in (req.body || {})) {
      const val = req.body.tradeSeaPhoto;
      db.settings.tradeSeaPhoto =
        typeof val === 'string' && val.trim() ? val.trim() : null;
    }
    if ('tradeAirPhoto' in (req.body || {})) {
      const val = req.body.tradeAirPhoto;
      db.settings.tradeAirPhoto =
        typeof val === 'string' && val.trim() ? val.trim() : null;
    }
    if (typeof req.body?.tradeSeaLaunchText === 'string' && req.body.tradeSeaLaunchText.trim()) {
      db.settings.tradeSeaLaunchText = req.body.tradeSeaLaunchText.trim();
    }
    if (typeof req.body?.tradeAirLaunchText === 'string' && req.body.tradeAirLaunchText.trim()) {
      db.settings.tradeAirLaunchText = req.body.tradeAirLaunchText.trim();
    }
    if (req.body?.developmentConfig && typeof req.body.developmentConfig === 'object') {
      db.settings.developmentConfig = normalizeDevelopmentConfig({
        ...(db.settings.developmentConfig ?? {}),
        ...req.body.developmentConfig,
      });
    }
    if (req.body?.missileConfig && typeof req.body.missileConfig === 'object') {
      db.settings.missileConfig = normalizeMissileConfig({
        ...(db.settings.missileConfig ?? {}),
        ...req.body.missileConfig,
      });
      // Keep nuclearMissiles in missilePowers in strict two-way sync with missileConfig
      const nukePower = db.missilePowers.find((m) => m.id === 'nuclearMissiles');
      if (nukePower) {
        nukePower.populationLossPercent = db.settings.missileConfig.nuclearPopulationLossPercent;
        nukePower.treasuryLossPercent = db.settings.missileConfig.nuclearTreasuryLossPercent;
      }
    }
    if (req.body?.foreignBaseLimits && typeof req.body.foreignBaseLimits === 'object') {
      db.settings.foreignBaseLimits = normalizeForeignBaseLimits({
        ...(db.settings.foreignBaseLimits ?? {}),
        ...req.body.foreignBaseLimits,
      });
    }
    if (req.body?.tradeLimitsConfig && typeof req.body.tradeLimitsConfig === 'object') {
      db.settings.tradeLimitsConfig = normalizeTradeLimitsConfig(req.body.tradeLimitsConfig);
    }
    if (req.body?.militaryUnitPowerMultipliers && typeof req.body.militaryUnitPowerMultipliers === 'object') {
      const rawMults = req.body.militaryUnitPowerMultipliers as Record<string, unknown>;
      const nextMults: NonNullable<typeof db.settings.militaryUnitPowerMultipliers> = {};
      for (const spec of CAMPAIGN_UNIT_POWER_SPECS) {
        if (spec.key in rawMults) {
          nextMults[spec.key] = clampCampaignUnitMultiplier(rawMults[spec.key]);
        } else if (db.settings.militaryUnitPowerMultipliers?.[spec.key] !== undefined) {
          nextMults[spec.key] = db.settings.militaryUnitPowerMultipliers[spec.key];
        }
      }
      db.settings.militaryUnitPowerMultipliers = nextMults;
    }
    if ('mainGroupId' in (req.body || {})) {
      const rawGid = req.body.mainGroupId;
      if (rawGid === null || rawGid === '' || rawGid === undefined) {
        db.settings.mainGroupId = null;
        db.settings.mainGroupTopicId = null;
      } else {
        const parsed = parseGroupAndTopicInput(String(rawGid));
        if (!parsed) {
          res.status(400).json({
            error: 'لینک یا آیدی گروه اصلی نامعتبر است (مثال: -1001234567890 یا https://t.me/c/1234567890/42).',
          });
          return;
        }
        let effectiveGid: string | number = parsed.chatId;
        const liveToken = getTelegramBotToken();
        if (liveToken) {
          const check = await verifyBotGroupSendPermission(liveToken, parsed.chatId);
          if (!check.ok) {
            res.status(400).json({ error: check.error });
            return;
          }
          effectiveGid = check.resolvedChatId;
        }
        const conflictCountry = db.countries.find(
          (c) => c.groupId !== null && String(c.groupId) === String(effectiveGid),
        );
        if (conflictCountry) {
          res.status(409).json({ error: `این آیدی گروه به کشور ${conflictCountry.name} متصل است.` });
          return;
        }
        db.settings.mainGroupId = effectiveGid;
        if (parsed.topicId) {
          db.settings.mainGroupTopicId = parsed.topicId;
        }
      }
    }
    if ('mainGroupTopicId' in (req.body || {})) {
      const rawTid = req.body.mainGroupTopicId;
      if (rawTid === null || rawTid === '' || rawTid === undefined) {
        if (!('mainGroupId' in (req.body || {})) || !db.settings.mainGroupId) {
          db.settings.mainGroupTopicId = null;
        } else {
          const maybeParsed = parseGroupAndTopicInput(String(req.body.mainGroupId));
          if (!maybeParsed?.topicId) {
            db.settings.mainGroupTopicId = null;
          }
        }
      } else {
        const tid = Number(rawTid);
        if (!Number.isSafeInteger(tid) || tid <= 0) {
          res.status(400).json({ error: 'آیدی تاپیک گروه اصلی باید یک عدد صحیح مثبت باشد.' });
          return;
        }
        db.settings.mainGroupTopicId = tid;
      }
    }
    if (typeof req.body?.mainGroupReportTime === 'string') {
      const cleaned = req.body.mainGroupReportTime.trim();
      const m = /^(\d{1,2}):(\d{1,2})$/.exec(cleaned);
      if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) {
        res.status(400).json({ error: 'فرمت ساعت گزارش خودکار گروه اصلی باید HH:MM باشد (مثال: 00:00 یا 20:30).' });
        return;
      }
      db.settings.mainGroupReportTime = `${String(Number(m[1])).padStart(2, '0')}:${String(Number(m[2])).padStart(2, '0')}`;
    }
    if (typeof req.body?.mainGroupReportEnabled === 'boolean') {
      db.settings.mainGroupReportEnabled = req.body.mainGroupReportEnabled;
    }
    if (typeof req.body?.marketResetTime === 'string') {
      const cleanedMkt = req.body.marketResetTime.trim();
      const mm = /^(\d{1,2}):(\d{1,2})$/.exec(cleanedMkt);
      if (!mm || Number(mm[1]) > 23 || Number(mm[2]) > 59) {
        res.status(400).json({ error: 'فرمت ساعت ریست روزانه بازار آزاد باید HH:MM باشد.' });
        return;
      }
      db.settings.marketResetTime = `${String(Number(mm[1])).padStart(2, '0')}:${String(Number(mm[2])).padStart(2, '0')}`;
    }
    if (req.body?.topRankingsConfig && typeof req.body.topRankingsConfig === 'object') {
      const curTop = getTopRankingsConfig(db);
      const rawTop = req.body.topRankingsConfig as Record<string, unknown>;
      const validCatSet = new Set<string>(ALL_TOP_RANKING_CATEGORIES);
      let nextTime = curTop.sendTime;
      if (typeof rawTop.sendTime === 'string') {
        const cleanedT = rawTop.sendTime.trim();
        const tm = /^(\d{1,2}):(\d{1,2})$/.exec(cleanedT);
        if (!tm || Number(tm[1]) > 23 || Number(tm[2]) > 59) {
          res.status(400).json({ error: 'فرمت ساعت گزارش برترین‌ها باید HH:MM باشد (مثال: 23:30).' });
          return;
        }
        nextTime = `${String(Number(tm[1])).padStart(2, '0')}:${String(Number(tm[2])).padStart(2, '0')}`;
      }
      const nextCats = Array.isArray(rawTop.categories)
        ? Array.from(
            new Set(
              rawTop.categories.filter(
                (c): c is (typeof ALL_TOP_RANKING_CATEGORIES)[number] =>
                  typeof c === 'string' && validCatSet.has(c),
              ),
            ),
          )
        : curTop.categories;
      db.settings.topRankingsConfig = {
        ...curTop,
        enabled: typeof rawTop.enabled === 'boolean' ? rawTop.enabled : curTop.enabled,
        sendTime: nextTime,
        topCount:
          typeof rawTop.topCount === 'number' && Number.isFinite(rawTop.topCount)
            ? Math.max(1, Math.min(10, Math.round(rawTop.topCount)))
            : curTop.topCount,
        showValues: typeof rawTop.showValues === 'boolean' ? rawTop.showValues : curTop.showValues,
        categories: nextCats.length > 0 ? nextCats : curTop.categories,
      };
    }
    saveDatabase(db);
    res.json(getStatePayload());
  });

  app.post('/api/top-rankings/send-now', (_req, res) => {
    try {
      const db = loadDatabase();
      const targetCh = db.settings.eventsChannelId?.trim() || db.settings.statementChannelId?.trim() || null;
      if (!targetCh) {
        res.status(400).json({ error: 'ابتدا چنل نیوز را تنظیم کنید.' });
        return;
      }
      const chunks = buildTopRankingsReportMessages(db);
      recordBackgroundActions(
        chunks.map((text) => ({
          type: 'sendMessage' as const,
          chatId: targetCh,
          parseMode: 'HTML' as const,
          text,
        })),
      );
      res.json({ ok: true, chunksCount: chunks.length, channelId: targetCh, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ارسال گزارش برترین‌ها' });
    }
  });

  app.post('/api/main-group/send-report', (_req, res) => {
    try {
      const db = loadDatabase();
      const targetGroupId = db.settings.mainGroupId;
      if (targetGroupId === null || targetGroupId === undefined) {
        res.status(400).json({ error: 'ابتدا آیدی گروه اصلی را تنظیم کنید.' });
        return;
      }
      const mainTopicId =
        typeof db.settings.mainGroupTopicId === 'number' && db.settings.mainGroupTopicId > 0
          ? db.settings.mainGroupTopicId
          : undefined;
      const chunks = buildMainGroupCountryStatusReportMessages(db);
      recordBackgroundActions(
        chunks.map((text) => ({
          type: 'sendMessage' as const,
          chatId: targetGroupId,
          ...(mainTopicId ? { messageThreadId: mainTopicId } : {}),
          parseMode: 'HTML' as const,
          text,
        })),
      );
      res.json({ ok: true, chunksCount: chunks.length, groupId: targetGroupId, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ارسال گزارش گروه اصلی' });
    }
  });

  app.post('/api/weekly-upgrade/reset-timer', (_req, res) => {
    try {
      const db = loadDatabase();
      resetGlobalUpgradeTimerAtomic(db);
      res.json({ ok: true, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ریست تایمر آپ هفتگی' });
    }
  });

  app.post('/api/weekly-upgrade/:recordId/retry-notifications', async (req, res) => {
    try {
      const recordId = String(req.params.recordId || '').trim();
      const ownerId = getOwnerIds()[0] ?? 0;
      const result = await retryFailedWeeklyUpgradeNotifications(recordId, ownerId);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json({ ...result, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در تلاش مجدد ارسال اعلان‌های آپ هفتگی' });
    }
  });

  app.post('/api/countries/reset-all', (_req, res) => {
    try {
      const auth = (res.locals as { auth?: AuthContext }).auth;
      if (!auth?.account || !isAuthorizedOwnerTelegramId(auth.account.ownerTelegramId)) {
        res.status(403).json({ error: 'فقط مالک تاییدشده مجاز به ریست همه کشورها است.' });
        return;
      }
      const db = loadDatabase();
      const result = resetAllCountriesAtomic(db, {
        demotedBy: auth.account.ownerTelegramId,
        reason: 'ریست کامل همه کشورها توسط مالک از پنل وب',
      });
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      saveDatabase(db);
      const syncActs = db.countries
        .map((c) => syncCountryGroupTitleAction(c))
        .filter((a): a is NonNullable<typeof a> => Boolean(a));
      if (syncActs.length > 0) {
        recordBackgroundActions(syncActs);
      }
      res.json({
        ok: true,
        resetCount: result.resetCount,
        removedBasesCount: result.removedBasesCount,
        state: getStatePayload(),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ریست همه کشورها' });
    }
  });

  app.post('/api/countries/:id/reset', (req, res) => {
    try {
      const auth = (res.locals as { auth?: AuthContext }).auth;
      if (!auth?.account || !isAuthorizedOwnerTelegramId(auth.account.ownerTelegramId)) {
        res.status(403).json({ error: 'فقط مالک تاییدشده مجاز به ریست کشور است.' });
        return;
      }
      const countryId = String(req.params.id || '').trim();
      const db = loadDatabase();
      const existing = db.countries.find((c) => c.id === countryId);
      if (!existing) {
        res.status(404).json({ error: 'کشور یافت نشد.' });
        return;
      }
      const ownerId = auth.account.ownerTelegramId ?? getOwnerIds()[0] ?? 0;
      if (existing.leaderId !== null) {
        recordLeaderDemoted(db, existing, {
          demotedBy: ownerId,
          reason: 'ریست کامل کشور توسط مالک از پنل وب',
        });
      }
      const result = resetSingleCountryAtomic(db, countryId);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      saveDatabase(db);
      const titleAct = syncCountryGroupTitleAction(result.country);
      if (titleAct) {
        recordBackgroundActions([titleAct]);
      }
      res.json({
        ok: true,
        country: result.country,
        removedBasesCount: result.removedBasesCount,
        preservedGroupId: result.country.groupId,
        state: getStatePayload(),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ریست کشور' });
    }
  });

  app.post('/api/bot-token', async (req, res) => {
    try {
      const token = typeof req.body?.token === 'string' ? req.body.token : '';
      const result = await updateTelegramBotTokenAndRestart(token);
      if (!result.ok) {
        res.status(400).json({ error: result.error || 'خطا در تغییر توکن ربات.' });
        return;
      }
      res.json({ ok: true, botUsername: result.botUsername ?? null, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در اتصال توکن جدید' });
    }
  });

  app.post('/api/trades/upload-photo', (req, res) => {
    try {
      const route = req.body?.route === 'air' ? 'air' : req.body?.route === 'sea' ? 'sea' : null;
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      if (!route || !dataUrl) {
        res.status(400).json({ error: 'مسیر تجارت (sea/air) یا تصویر معتبر ارسال نشده است.' });
        return;
      }
      const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'فرمت تصویر باید JPG، PNG یا WebP باشد.' });
        return;
      }
      const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 4 * 1024 * 1024) {
        res.status(400).json({ error: 'حجم تصویر باید حداکثر ۴ مگابایت باشد.' });
        return;
      }
      const filename = `custom_trade_${route}_${Date.now()}.${ext}`;
      const targetPath = path.resolve(dataTradeMediaDir, filename);
      if (!targetPath.startsWith(dataTradeMediaDir + path.sep)) {
        res.status(400).json({ error: 'مسیر نامعتبر.' });
        return;
      }
      fs.writeFileSync(targetPath, buffer);
      const assetPath = `/trade-media/${filename}`;
      const db = loadDatabase();
      if (route === 'sea') {
        db.settings.tradeSeaPhoto = assetPath;
      } else {
        db.settings.tradeAirPhoto = assetPath;
      }
      saveDatabase(db);
      res.json({ assetPath, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در آپلود تصویر تجارت' });
    }
  });

  app.get('/api/trades/events', (req, res) => {
    const since = Number(req.query?.since) || 0;
    const events = backgroundEvents.filter((e) => e.seq > since);
    const sweepActions = [...runTradeArrivalSweep(), ...runExpiredPanelSweep()];
    if (sweepActions.length > 0) {
      const created = recordBackgroundActions(sweepActions);
      res.json({ events: [...events, ...created], latestSeq: bgEventSeq, state: getStatePayload() });
      return;
    }
    res.json({ events, latestSeq: bgEventSeq });
  });

  app.post('/api/trades/tick', (_req, res) => {
    const sweepActions = [...runTradeArrivalSweep(), ...runExpiredPanelSweep()];
    const created = recordBackgroundActions(sweepActions);
    res.json({ actions: sweepActions, events: created, latestSeq: bgEventSeq, state: getStatePayload() });
  });

  app.post('/api/panels/track', (req, res) => {
    const chatId = req.body?.chatId;
    const messageId = Number(req.body?.messageId);
    const ownerUserId = Number(req.body?.ownerUserId) || 0;
    const clear = Boolean(req.body?.clear);
    const isPhoto = Boolean(req.body?.isPhoto);
    if ((typeof chatId !== 'number' && typeof chatId !== 'string') || !Number.isFinite(messageId) || messageId <= 0) {
      res.status(400).json({ error: 'شناسه چت یا پیام نامعتبر است.' });
      return;
    }
    registerActivePanel(chatId, messageId, ownerUserId, clear, isPhoto);
    res.json({ ok: true });
  });

  app.post('/api/updates/publish', (req, res) => {
    const db = loadDatabase();
    const targetChannel = db.settings.updatesChannelId?.trim();
    if (!targetChannel) {
      res.status(400).json({ error: 'ابتدا آیدی چنل آپدیت‌ها را تنظیم و ذخیره کنید.' });
      return;
    }
    const customText = typeof req.body?.text === 'string' && req.body.text.trim() ? req.body.text.trim() : '';
    const latest = Array.isArray(db.changelogs) ? db.changelogs[0] : undefined;
    if (!customText && latest?.publishedAt) {
      res.status(409).json({ error: 'آخرین گزارش آپدیت قبلاً منتشر شده است و امکان ارسال تکراری همین نسخه وجود ندارد.' });
      return;
    }
    const rawText = customText
      ? customText
      : latest
        ? `📌 ${latest.title}${latest.version ? ` (${latest.version})` : ''}\n${latest.changes.map((it) => `• ${it}`).join('\n')}`
        : DEFAULT_LATEST_UPDATE_SUMMARY;
    if (!customText && latest) {
      latest.publishedAt = new Date().toISOString();
      latest.publishedChannelId = targetChannel;
    }
    const html = buildUpdateAnnouncementHtml(targetChannel, rawText);
    const ann = registerChannelAnnouncement(db, {
      channelId: targetChannel,
      renderedHtml: html,
      plainText: rawText,
      authorId: getOwnerIds()[0] ?? 0,
      authorName: 'مدیریت WOP',
    });
    saveDatabase(db);
    recordBackgroundActions([
      {
        type: 'sendMessage',
        chatId: targetChannel,
        parseMode: 'HTML',
        text: html,
        replyMarkup: ann.replyMarkup,
      },
    ]);
    res.json({ ok: true, publishedText: html, state: getStatePayload() });
  });

  app.post('/api/trades/track-sim-msg', (req, res) => {
    const tradeId = typeof req.body?.tradeId === 'string' ? req.body.tradeId : '';
    const messageId = Number(req.body?.messageId);
    if (!tradeId || !Number.isFinite(messageId) || messageId <= 0) {
      res.status(400).json({ error: 'شناسه تجارت یا پیام نامعتبر است.' });
      return;
    }
    const db = loadDatabase();
    const trade = db.trades.find((t) => t.id === tradeId);
    if (trade) {
      trade.channelMessageId = messageId;
      saveDatabase(db);
    }
    res.json({ ok: true });
  });

  app.post('/api/shop-packages', (req, res) => {
    const db = loadDatabase();
    const diamonds = Number(req.body?.diamonds);
    const priceToman = Number(req.body?.priceToman);
    if (!Number.isFinite(diamonds) || !Number.isInteger(diamonds) || diamonds <= 0) {
      res.status(400).json({ error: 'تعداد الماس باید عدد صحیح مثبت باشد.' });
      return;
    }
    if (!Number.isFinite(priceToman) || priceToman <= 0) {
      res.status(400).json({ error: 'قیمت پکیج باید عددی مثبت باشد.' });
      return;
    }
    db.shopPackages.push({
      id: `d${diamonds}_${Date.now().toString(36)}`,
      diamonds: Math.round(diamonds),
      priceToman: Math.round(priceToman),
    });
    db.shopPackages.sort((a, b) => a.diamonds - b.diamonds);
    saveDatabase(db);
    res.json(getStatePayload());
  });

  app.patch('/api/shop-packages/:id', (req, res) => {
    const db = loadDatabase();
    const pkg = db.shopPackages.find((p) => p.id === req.params.id);
    if (!pkg) {
      res.status(404).json({ error: 'پکیج یافت نشد.' });
      return;
    }
    if ('diamonds' in (req.body || {})) {
      const d = Number(req.body.diamonds);
      if (!Number.isFinite(d) || !Number.isInteger(d) || d <= 0) {
        res.status(400).json({ error: 'تعداد الماس باید عدد صحیح مثبت باشد.' });
        return;
      }
      pkg.diamonds = Math.round(d);
    }
    if ('priceToman' in (req.body || {})) {
      const pr = Number(req.body.priceToman);
      if (!Number.isFinite(pr) || pr <= 0) {
        res.status(400).json({ error: 'قیمت پکیج باید عددی مثبت باشد.' });
        return;
      }
      pkg.priceToman = Math.round(pr);
    }
    db.shopPackages.sort((a, b) => a.diamonds - b.diamonds);
    saveDatabase(db);
    res.json(getStatePayload());
  });

  app.delete('/api/shop-packages/:id', (req, res) => {
    const db = loadDatabase();
    if (db.shopPackages.length <= 1) {
      res.status(400).json({ error: 'حداقل یک پکیج باید در فروشگاه باقی بماند.' });
      return;
    }
    db.shopPackages = db.shopPackages.filter((p) => p.id !== req.params.id);
    saveDatabase(db);
    res.json(getStatePayload());
  });

  app.patch('/api/upgrade-recipes/:id', (req, res) => {
    try {
      const db = loadDatabase();
      const recipe = db.upgradeRecipes.find((r) => r.id === req.params.id);
      if (!recipe) {
        res.status(404).json({ error: 'دستورالعمل ارتقا یافت نشد.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      if ('gainAmount' in body) {
        const gain = Number(body.gainAmount);
        if (!Number.isFinite(gain) || gain <= 0) {
          res.status(400).json({ error: 'مقدار افزایش باید عددی بزرگتر از صفر باشد.' });
          return;
        }
        recipe.gainAmount = Math.round(gain);
      }

      if ('costs' in body) {
        if (!Array.isArray(body.costs) || body.costs.length < 1 || body.costs.length > 4) {
          res.status(400).json({ error: 'هر ارتقا باید بین ۱ تا ۴ منبع هزینه داشته باشد.' });
          return;
        }
        const validatedCosts: UpgradeCostItem[] = [];
        for (const item of body.costs) {
          if (!item || typeof item !== 'object') {
            res.status(400).json({ error: 'ساختار هزینه نامعتبر است.' });
            return;
          }
          const rec = item as Record<string, unknown>;
          const resource = String(rec.resource || '') as UpgradeResourceKey;
          const amount = Number(rec.amount);
          const enabled = typeof rec.enabled === 'boolean' ? rec.enabled : true;
          if (!VALID_UPGRADE_RESOURCES.has(resource) || !Number.isFinite(amount) || amount < 0) {
            res.status(400).json({ error: 'نوع محصول یا مقدار هزینه (X) نامعتبر است.' });
            return;
          }
          validatedCosts.push({ resource, amount: Math.round(amount), enabled });
        }
        if (!validatedCosts.some((c) => c.enabled !== false)) {
          res.status(400).json({ error: 'حداقل یک شرط باید فعال باقی بماند.' });
          return;
        }
        recipe.costs = validatedCosts;
      }

      saveDatabase(db);
      res.json(getStatePayload());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ذخیره فرمول ارتقا' });
    }
  });

  app.patch('/api/market-items/:id', (req, res) => {
    try {
      const db = loadDatabase();
      const item = db.marketItems.find((m) => m.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'کالای بازار آزاد یافت نشد.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      if ('packSize' in body) {
        const pack = Number(body.packSize);
        if (!Number.isFinite(pack) || pack <= 0) {
          res.status(400).json({ error: 'تعداد در بسته باید عدد مثبت باشد.' });
          return;
        }
        item.packSize = Math.round(pack);
      }

      if ('sellPrice' in body) {
        const sp = Number(body.sellPrice);
        if (!Number.isFinite(sp) || sp <= 0) {
          res.status(400).json({ error: 'قیمت فروش بسته باید عدد مثبت باشد.' });
          return;
        }
        item.sellPrice = Math.round(sp);
      }

      if ('sellResource' in body) {
        const sr = String(body.sellResource || '') as UpgradeResourceKey;
        if (!VALID_UPGRADE_RESOURCES.has(sr)) {
          res.status(400).json({ error: 'ارز/محصول دریافتی فروش نامعتبر است.' });
          return;
        }
        item.sellResource = sr;
      }

      if ('trendPercent' in body) {
        const tr = Number(body.trendPercent);
        if (!Number.isFinite(tr)) {
          res.status(400).json({ error: 'درصد صعود یا نزول نامعتبر است.' });
          return;
        }
        item.trendPercent = clampTrendPercent(tr);
      }

      if ('buyCosts' in body) {
        if (!Array.isArray(body.buyCosts) || body.buyCosts.length < 1 || body.buyCosts.length > 4) {
          res.status(400).json({ error: 'هر کالای بازار باید بین ۱ تا ۴ شرط خرید داشته باشد.' });
          return;
        }
        const validated: UpgradeCostItem[] = [];
        for (const cost of body.buyCosts) {
          if (!cost || typeof cost !== 'object') {
            res.status(400).json({ error: 'ساختار شرط خرید نامعتبر است.' });
            return;
          }
          const rec = cost as Record<string, unknown>;
          const resource = String(rec.resource || '') as UpgradeResourceKey;
          const amount = Number(rec.amount);
          const enabled = typeof rec.enabled === 'boolean' ? rec.enabled : true;
          if (!VALID_UPGRADE_RESOURCES.has(resource) || !Number.isFinite(amount) || amount < 0) {
            res.status(400).json({ error: 'نوع محصول یا مقدار شرط خرید نامعتبر است.' });
            return;
          }
          validated.push({ resource, amount: Math.round(amount), enabled });
        }
        if (!validated.some((c) => c.enabled !== false)) {
          res.status(400).json({ error: 'حداقل یک شرط خرید باید فعال باشد.' });
          return;
        }
        item.buyCosts = validated;
      }

      if ('enabled' in body && typeof body.enabled === 'boolean') {
        item.enabled = body.enabled;
      }

      if ('label' in body && typeof body.label === 'string' && body.label.trim()) {
        item.label = body.label.trim();
      }

      if ('targetResource' in body) {
        const tr = String(body.targetResource || '') as UpgradeResourceKey;
        if (!VALID_UPGRADE_RESOURCES.has(tr)) {
          res.status(400).json({ error: 'منبع هدف نامعتبر است.' });
          return;
        }
        item.targetResource = tr;
      }

      if ('dailyLimit' in body) {
        const dl = Number(body.dailyLimit);
        if (!Number.isFinite(dl) || dl < 0) {
          res.status(400).json({ error: 'سقف موجودی روزانه باید عدد غیرمنفی باشد.' });
          return;
        }
        item.dailyLimit = Math.round(dl);
        if (item.dailyRemaining === undefined) {
          item.dailyRemaining = item.dailyLimit;
        }
      }

      if ('dailyRemaining' in body) {
        const dr = Number(body.dailyRemaining);
        if (!Number.isFinite(dr) || dr < 0) {
          res.status(400).json({ error: 'موجودی باقی‌مانده باید عدد غیرمنفی باشد.' });
          return;
        }
        const before = getMarketItemDailyRemaining(item);
        const nextRem = Math.round(dr);
        item.dailyRemaining = nextRem;
        if (before !== nextRem) {
          recordMarketTransaction(db, {
            itemId: item.id,
            itemLabel: item.label,
            type: 'owner_adjust',
            quantity: nextRem - before,
            remainingBefore: before,
            remainingAfter: nextRem,
            note: 'تغییر دستی از پنل وب مالک',
          });
        }
      }

      saveDatabase(db);
      res.json(getStatePayload());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ذخیره کالای بازار' });
    }
  });

  app.post('/api/market-items', (req, res) => {
    try {
      const db = loadDatabase();
      const body = req.body as Record<string, unknown>;
      const label = typeof body?.label === 'string' ? body.label.trim() : '';
      const targetResource = String(body?.targetResource || '') as UpgradeResourceKey;
      const buyPrice = Number(body?.buyPrice);
      const sellPrice = Number(body?.sellPrice);
      const dailyLimit = body?.dailyLimit !== undefined ? Number(body.dailyLimit) : 100000;
      if (!label || !VALID_UPGRADE_RESOURCES.has(targetResource)) {
        res.status(400).json({ error: 'نام کالا یا منبع هدف نامعتبر است.' });
        return;
      }
      if (!Number.isFinite(buyPrice) || buyPrice <= 0 || !Number.isFinite(sellPrice) || sellPrice <= 0) {
        res.status(400).json({ error: 'قیمت واحد خرید و فروش باید مثبت باشند.' });
        return;
      }
      if (!Number.isFinite(dailyLimit) || dailyLimit < 0) {
        res.status(400).json({ error: 'موجودی روزانه باید عدد غیرمنفی باشد.' });
        return;
      }
      db.marketItems.push({
        id: `mkt_${Date.now().toString(36)}`,
        label,
        targetResource,
        enabled: true,
        packSize: 1,
        buyCosts: [{ resource: 'treasury', amount: Math.round(buyPrice), enabled: true }],
        sellPrice: Math.round(sellPrice),
        sellResource: 'treasury',
        trendPercent: 0,
        dailyLimit: Math.round(dailyLimit),
        dailyRemaining: Math.round(dailyLimit),
        dailySold: 0,
        totalSold: 0,
        lastResetDate: null,
      });
      saveDatabase(db);
      res.json(getStatePayload());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در افزودن کالای بازار' });
    }
  });

  app.post('/api/market-items/:id/reset-inventory', (req, res) => {
    try {
      const db = loadDatabase();
      if (req.params.id === 'all') {
        for (const item of db.marketItems) {
          const before = getMarketItemDailyRemaining(item);
          const limit = getMarketItemDailyLimit(item);
          item.dailyRemaining = limit;
          item.dailySold = 0;
          recordMarketTransaction(db, {
            itemId: item.id,
            itemLabel: item.label,
            type: 'owner_reset',
            quantity: limit,
            remainingBefore: before,
            remainingAfter: limit,
            note: 'ریست دستی کل بازار از پنل وب مالک',
          });
        }
        saveDatabase(db);
        res.json(getStatePayload());
        return;
      }
      const item = db.marketItems.find((m) => m.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'کالای بازار آزاد یافت نشد.' });
        return;
      }
      const before = getMarketItemDailyRemaining(item);
      const limit = getMarketItemDailyLimit(item);
      item.dailyRemaining = limit;
      item.dailySold = 0;
      recordMarketTransaction(db, {
        itemId: item.id,
        itemLabel: item.label,
        type: 'owner_reset',
        quantity: limit,
        remainingBefore: before,
        remainingAfter: limit,
        note: 'ریست دستی کالا از پنل وب مالک',
      });
      saveDatabase(db);
      res.json(getStatePayload());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ریست موجودی کالا' });
    }
  });

  app.post('/api/market-items/bot-suggestion', (req, res) => {
    try {
      const db = loadDatabase();
      const mode = req.body?.mode === 'apply' ? 'apply' : 'preview';
      if (mode === 'preview') {
        const suggestion = generateBotMarketSuggestion(db);
        saveDatabase(db);
        res.json({ suggestion, state: getStatePayload() });
        return;
      }
      const applied = applyBotMarketSuggestion(db);
      saveDatabase(db);
      res.json({ applied, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در پیشنهاد بازار بات' });
    }
  });

  app.patch('/api/missile-powers/:id', (req, res) => {
    try {
      const db = loadDatabase();
      const power = db.missilePowers.find((m) => m.id === req.params.id);
      if (!power) {
        res.status(404).json({ error: 'موشک مورد نظر یافت نشد.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      if ('interceptionProbability' in body) {
        const ip = Number(body.interceptionProbability);
        if (!Number.isFinite(ip) || ip < 0 || ip > 100) {
          res.status(400).json({ error: 'احتمال رهگیری موشک باید عددی بین ۰ تا ۱۰۰ باشد.' });
          return;
        }
        power.interceptionProbability = Math.round(ip);
      }

      if ('populationLossPercent' in body) {
        const pp = Number(body.populationLossPercent);
        if (!Number.isFinite(pp) || pp < 0 || pp > 100) {
          res.status(400).json({ error: 'درصد تلفات جمعیت باید بین ۰ تا ۱۰۰ باشد.' });
          return;
        }
        power.populationLossPercent = Math.round(pp * 100) / 100;
        if (power.id === 'nuclearMissiles' && db.settings.missileConfig) {
          db.settings.missileConfig.nuclearPopulationLossPercent = Math.round(power.populationLossPercent);
        }
      }

      if ('treasuryLossPercent' in body) {
        const tp = Number(body.treasuryLossPercent);
        if (!Number.isFinite(tp) || tp < 0 || tp > 100) {
          res.status(400).json({ error: 'درصد خسارت خزانه باید بین ۰ تا ۱۰۰ باشد.' });
          return;
        }
        power.treasuryLossPercent = Math.round(tp * 100) / 100;
        if (power.id === 'nuclearMissiles' && db.settings.missileConfig) {
          db.settings.missileConfig.nuclearTreasuryLossPercent = Math.round(power.treasuryLossPercent);
        }
      }

      if ('populationDamage' in body) {
        const popDmg = Number(body.populationDamage);
        if (Number.isFinite(popDmg) && popDmg >= 0) {
          power.populationDamage = Math.round(popDmg);
        }
      }

      if ('treasuryDamage' in body) {
        const trsDmg = Number(body.treasuryDamage);
        if (Number.isFinite(trsDmg) && trsDmg >= 0) {
          power.treasuryDamage = Math.round(trsDmg);
        }
      }

      saveDatabase(db);
      res.json(getStatePayload());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در ذخیره قدرت موشک' });
    }
  });

  app.post('/api/rewards/global', (req, res) => {
    try {
      const db = loadDatabase();
      const rewardType =
        req.body?.rewardType === 'diamonds'
          ? 'diamonds'
          : req.body?.rewardType === 'both'
            ? 'both'
            : 'treasury';
      const treasuryAmount = Number(req.body?.treasuryAmount ?? 0);
      const diamondAmount = Number(req.body?.diamondAmount ?? 0);
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim()
          ? req.body.idempotencyKey.trim()
          : `web_rwd_${Date.now()}`;
      const actorUserId = getOwnerIds()[0] ?? 100000001;
      const result = distributeGlobalRewardAtomic(db, {
        rewardType,
        treasuryAmount,
        diamondAmount,
        actorUserId,
        idempotencyKey,
      });
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      if (result.actions.length > 0) {
        recordBackgroundActions(result.actions);
      }
      res.json({ record: result.record, state: getStatePayload() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در توزیع پاداش همگانی' });
    }
  });

  app.post('/api/broadcast', (req, res) => {
    const db = loadDatabase();
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'متن پیام همگانی الزامی است.' });
      return;
    }
    const uniqueGroups = new Set<number>();
    const deliveredNames: string[] = [];
    for (const c of db.countries) {
      if (c.groupId !== null && Number.isFinite(c.groupId) && !uniqueGroups.has(c.groupId)) {
        uniqueGroups.add(c.groupId);
        deliveredNames.push(c.name);
      }
    }
    db.broadcasts.unshift({
      id: `bc-${Date.now()}`,
      senderId:
        (res.locals as { auth?: AuthContext }).auth?.account?.ownerTelegramId ??
        getOwnerIds()[0] ??
        100000001,
      message,
      sentToUsers: 0,
      sentToGroups: uniqueGroups.size,
      failedCount: 0,
      deliveredGroupNames: deliveredNames,
      failedGroups: [],
      sentAt: new Date().toISOString(),
    });
    saveDatabase(db);
    res.json(getStatePayload());
  });

  app.post('/api/backups', (_req, res) => {
    const meta = createBackupSnapshot('manual');
    res.json({ meta, state: getStatePayload() });
  });

  app.get('/api/backups/download', (_req, res) => {
    const json = exportDatabaseJson();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="wop-backup-${Date.now()}.json"`);
    res.send(json);
  });

  app.get('/api/backups/file/:filename', (req, res) => {
    try {
      const content = readBackupFile(req.params.filename);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${path.basename(req.params.filename)}"`);
      res.send(content);
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'فایل یافت نشد.' });
    }
  });

  app.post('/api/backups/import', (req, res) => {
    try {
      const jsonText = typeof req.body?.jsonText === 'string' ? req.body.jsonText : JSON.stringify(req.body);
      importDatabaseJson(jsonText);
      res.json(getStatePayload());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'فایل بک‌آپ نامعتبر است.' });
    }
  });

  app.post('/api/reset', (req, res) => {
    const mode = req.body?.mode === 'leaders_and_purchases' ? 'leaders_and_purchases' : 'full';
    resetDatabase(mode);
    res.json(getStatePayload());
  });

  app.get('/api/leaders/export', (req, res) => {
    const db = loadDatabase();
    const fmt = req.query?.format === 'txt' ? 'txt' : 'html';
    const stamp = new Date().toISOString().slice(0, 10);
    if (fmt === 'txt') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="wop-leaders-report-${stamp}.txt"`);
      res.send(buildLeaderReportTxt(db));
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="wop-leaders-report-${stamp}.html"`);
    res.send(buildLeaderReportHtml(db));
  });

  const enableBg = options?.enableBackgroundWorkers !== false;
  if (enableBg) {
    // Start Midnight 00:00 Auto Backup Scheduler
    startMidnightBackupScheduler(async (meta, jsonContent) => {
      await sendAutoBackupToOwners(meta.filename, jsonContent);
    });

    // Start Trade Arrival & 60s Panel Auto-Close Scheduler (checks every 1 second for accurate 4-min delivery)
    setInterval(() => {
      try {
        const arrivalActions = runTradeArrivalSweep();
        const expiredPanelActions = runExpiredPanelSweep();
        const scheduledDeleteActions = runScheduledPanelDeletionSweep();
        const channelLinksActions = runScheduledChannelLinksSweep();
        const mainGroupReportActions = runMainGroupReportSweep();
        const topRankingsActions = runTopRankingsReportSweep();
        const campaignSimulationActions = runCampaignSimulationSweep();
        runMarketDailyResetSweep();
        const combined = [
          ...arrivalActions,
          ...expiredPanelActions,
          ...scheduledDeleteActions,
          ...channelLinksActions,
          ...mainGroupReportActions,
          ...topRankingsActions,
          ...campaignSimulationActions,
        ];
        if (combined.length > 0) {
          recordBackgroundActions(combined);
        }
      } catch (err) {
        console.warn('[Background Sweep] error:', err);
      }
    }, 1000);

    // Start Live Telegram Polling if TELEGRAM_BOT_TOKEN is configured
    startTelegramBotRunner();
    if (getTelegramBotToken()) {
      const pendingChangelogs = collectPendingOwnerChangelogActions();
      if (pendingChangelogs.length > 0) {
        recordBackgroundActions(pendingChangelogs);
      }
    }
  }

  const distDir = path.resolve(process.cwd(), 'dist');
  const shouldServeVite =
    options?.enableVite !== false && !(process.env.NODE_ENV === 'production' && fs.existsSync(distDir));

  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else if (shouldServeVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  return app;
}

export async function bootstrap() {
  const app = await createServerApp({ enableVite: true, enableBackgroundWorkers: true });
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST?.trim() || '0.0.0.0';
  app.listen(port, host, () => {
    const publicHint = process.env.PUBLIC_URL?.trim();
    console.log(
      publicHint && publicHint !== 'MY_APP_URL'
        ? `WOP War Bot server listening on port ${port} (${publicHint})`
        : `WOP War Bot server listening on http://localhost:${port}`,
    );
  });
}

const isMainEntry =
  typeof process.argv[1] === 'string' &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMainEntry) {
  void bootstrap();
}
