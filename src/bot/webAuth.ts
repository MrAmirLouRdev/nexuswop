import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import { getOwnerIds } from './config.ts';
import type {
  WebAuthSessionRecord,
  WebOwnerAccount,
  WebTrustedDeviceRecord,
  WopDatabase,
} from './types.ts';

export const SESSION_COOKIE_NAME = 'wop_session';
export const REMEMBER_COOKIE_NAME = 'wop_remember';
export const PRE_CSRF_COOKIE_NAME = 'wop_pre_csrf';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DEV_SESSION_SECRET_FILE = path.join(DATA_DIR, '.session-secret');

const REMEMBER_ME_DAYS = 30;
const REMEMBER_ME_MS = REMEMBER_ME_DAYS * 24 * 60 * 60 * 1000;
const SESSION_MAX_HOURS = Math.max(1, Number(process.env.SESSION_MAX_HOURS || 12));
const SESSION_IDLE_MINUTES = Math.max(5, Number(process.env.SESSION_IDLE_TIMEOUT_MINUTES || 120));
const SESSION_MAX_MS = SESSION_MAX_HOURS * 60 * 60 * 1000;
const SESSION_IDLE_MS = SESSION_IDLE_MINUTES * 60 * 1000;

const LOGIN_MAX_ATTEMPTS = Math.max(3, Number(process.env.LOGIN_MAX_ATTEMPTS || 5));
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCKOUT_MS = Math.max(60, Number(process.env.LOGIN_LOCKOUT_SECONDS || 900)) * 1000;

const ARGON2_MEMORY_KIB = 65536;
const ARGON2_PASSES = 3;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LENGTH = 32;

type Argon2SyncFn = (
  algorithm: 'argon2d' | 'argon2i' | 'argon2id',
  parameters: {
    message: string | Buffer;
    nonce: Buffer;
    parallelism: number;
    tagLength: number;
    memory: number;
    passes: number;
  },
) => Buffer;

let cachedDevSecret: string | null = null;

function getArgon2Sync(): Argon2SyncFn {
  const fn = (crypto as unknown as { argon2Sync?: Argon2SyncFn }).argon2Sync;
  if (typeof fn !== 'function') {
    throw new Error('Node crypto.argon2Sync is unavailable in this runtime. Node.js 24.7+ is required.');
  }
  return fn;
}

function toB64NoPad(buf: Buffer): string {
  return buf.toString('base64').replace(/=+$/g, '');
}

function fromB64(input: string): Buffer {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  return Buffer.from(input + pad, 'base64');
}

export function hashPasswordArgon2id(password: string): string {
  const argon2Sync = getArgon2Sync();
  const salt = crypto.randomBytes(16);
  const digest = argon2Sync('argon2id', {
    message: Buffer.from(password, 'utf8'),
    nonce: salt,
    parallelism: ARGON2_PARALLELISM,
    tagLength: ARGON2_TAG_LENGTH,
    memory: ARGON2_MEMORY_KIB,
    passes: ARGON2_PASSES,
  });
  return `$argon2id$v=19$m=${ARGON2_MEMORY_KIB},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${toB64NoPad(salt)}$${toB64NoPad(digest)}`;
}

export function verifyPasswordArgon2id(password: string, storedHash: string): boolean {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.trim().split('$');
  // Expected: ['', 'argon2id', 'v=19', 'm=65536,t=3,p=1', '<salt>', '<hash>']
  if (parts.length !== 6 || parts[1] !== 'argon2id') return false;

  const paramMap: Record<string, number> = {};
  for (const segment of parts[3].split(',')) {
    const [k, v] = segment.split('=');
    const num = Number(v);
    if (!k || !Number.isFinite(num) || num <= 0) return false;
    paramMap[k] = Math.trunc(num);
  }
  const memory = paramMap.m;
  const passes = paramMap.t;
  const parallelism = paramMap.p;
  if (!memory || !passes || !parallelism) return false;

  try {
    const salt = fromB64(parts[4]);
    const expectedDigest = fromB64(parts[5]);
    if (salt.length < 8 || expectedDigest.length < 16) return false;

    const argon2Sync = getArgon2Sync();
    const computed = argon2Sync('argon2id', {
      message: Buffer.from(password, 'utf8'),
      nonce: salt,
      parallelism,
      tagLength: expectedDigest.length,
      memory,
      passes,
    });
    if (computed.length !== expectedDigest.length) return false;
    return crypto.timingSafeEqual(computed, expectedDigest);
  } catch {
    return false;
  }
}

export function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      '[Security] SESSION_SECRET environment variable (min 32 characters) must be configured in production.',
    );
  }
  if (cachedDevSecret) return cachedDevSecret;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DEV_SESSION_SECRET_FILE)) {
      const existing = fs.readFileSync(DEV_SESSION_SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) {
        cachedDevSecret = existing;
        return cachedDevSecret;
      }
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(DEV_SESSION_SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    cachedDevSecret = generated;
    return generated;
  } catch {
    cachedDevSecret = crypto.randomBytes(48).toString('hex');
    return cachedDevSecret;
  }
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hashAuthToken(rawToken: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(rawToken).digest('hex');
}

export function deriveSessionCsrfToken(sessionTokenHash: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(`csrf:${sessionTokenHash}`).digest('base64url');
}

export function derivePreLoginCsrfToken(preCookieRaw: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(`pre_csrf:${preCookieRaw}`).digest('base64url');
}

export function safeEqualStrings(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function isRequestHttps(req: Request): boolean {
  if (req.secure) return true;
  if (process.env.NODE_ENV === 'production') {
    const pub = (process.env.PUBLIC_URL || process.env.APP_URL || '').trim().toLowerCase();
    if (pub.startsWith('https://')) return true;
  }
  return false;
}

export function shouldUseSecureCookie(req: Request): boolean {
  if (isRequestHttps(req)) return true;
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_HTTP_COOKIES !== 'true') {
    return true;
  }
  return false;
}

export function buildCookieOptions(req: Request, maxAgeMs?: number): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'lax' | 'strict' | 'none';
  path: string;
  maxAge?: number;
} {
  const secure = shouldUseSecureCookie(req);
  const sameSite = process.env.CROSS_SITE_COOKIES === 'true' && secure ? 'none' : 'lax';
  const opts: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: 'lax' | 'strict' | 'none';
    path: string;
    maxAge?: number;
  } = {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
  };
  if (typeof maxAgeMs === 'number') {
    opts.maxAge = Math.max(0, maxAgeMs);
  }
  return opts;
}

export function extractClientIp(req: Request): string {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function parseDeviceLabel(userAgent: string | undefined): string {
  const ua = (userAgent || '').trim();
  if (!ua) return 'مرورگر ناشناس';

  let browser = 'مرورگر وب';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/curl\//i.test(ua)) browser = 'CLI / Curl';

  let os = '';
  if (/iPhone|iPad|iOS/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return os ? `${browser} روی ${os}` : browser;
}

export function isAuthorizedOwnerTelegramId(userId: number | null | undefined): boolean {
  if (typeof userId !== 'number' || !Number.isFinite(userId) || userId <= 0) return false;
  return getOwnerIds().includes(userId);
}

/**
 * Bootstraps configured owner web accounts safely without overwriting existing passwords on restarts.
 */
export function bootstrapWebOwners(db: WopDatabase, saveFn: (d: WopDatabase) => void): void {
  const ownerIds = getOwnerIds();
  if (ownerIds.length === 0) return;

  if (!Array.isArray(db.webOwners)) db.webOwners = [];
  if (!Array.isArray(db.webSessions)) db.webSessions = [];
  if (!Array.isArray(db.webTrustedDevices)) db.webTrustedDevices = [];

  const specs: Array<{
    id: string;
    username: string;
    ownerTelegramId: number;
    envHash?: string;
    envInitialPassword?: string;
  }> = [];

  const primaryUsername = (process.env.OWNER_USERNAME || 'admin').trim();
  const primaryTgRaw = Number(process.env.OWNER_TELEGRAM_ID || ownerIds[0]);
  const primaryTgId = isAuthorizedOwnerTelegramId(primaryTgRaw) ? primaryTgRaw : ownerIds[0];
  if (primaryUsername && primaryTgId) {
    specs.push({
      id: 'owner_primary',
      username: primaryUsername,
      ownerTelegramId: primaryTgId,
      envHash: process.env.OWNER_PASSWORD_HASH?.trim() || undefined,
      envInitialPassword: process.env.OWNER_INITIAL_PASSWORD || undefined,
    });
  }

  const secondUsername = process.env.OWNER_2_USERNAME?.trim();
  if (secondUsername && ownerIds[1]) {
    const secondTgRaw = Number(process.env.OWNER_2_TELEGRAM_ID || ownerIds[1]);
    const secondTgId = isAuthorizedOwnerTelegramId(secondTgRaw) ? secondTgRaw : ownerIds[1];
    specs.push({
      id: 'owner_secondary',
      username: secondUsername,
      ownerTelegramId: secondTgId,
      envHash: process.env.OWNER_2_PASSWORD_HASH?.trim() || undefined,
      envInitialPassword: process.env.OWNER_2_INITIAL_PASSWORD || undefined,
    });
  }

  let changed = false;
  const nowIso = new Date().toISOString();

  for (const spec of specs) {
    const existing = db.webOwners.find(
      (a) => a.username.toLowerCase() === spec.username.toLowerCase() || a.id === spec.id,
    );

    if (!existing) {
      let passwordHash: string | null = null;
      let mustChangePassword = false;
      if (spec.envHash && spec.envHash.startsWith('$argon2id$')) {
        passwordHash = spec.envHash;
        mustChangePassword = false;
      } else if (spec.envInitialPassword && spec.envInitialPassword.length >= 6) {
        passwordHash = hashPasswordArgon2id(spec.envInitialPassword);
        mustChangePassword = true;
      }
      db.webOwners.push({
        id: spec.id,
        username: spec.username,
        ownerTelegramId: spec.ownerTelegramId,
        passwordHash,
        mustChangePassword,
        createdAt: nowIso,
        updatedAt: nowIso,
        passwordChangedAt: null,
        lastLoginAt: null,
      });
      changed = true;
    } else if (existing.passwordHash === null) {
      // Only populate password if account has not yet set a password (never reset existing changed passwords!)
      if (spec.envHash && spec.envHash.startsWith('$argon2id$')) {
        existing.passwordHash = spec.envHash;
        existing.mustChangePassword = false;
        existing.updatedAt = nowIso;
        changed = true;
      } else if (spec.envInitialPassword && spec.envInitialPassword.length >= 6) {
        existing.passwordHash = hashPasswordArgon2id(spec.envInitialPassword);
        existing.mustChangePassword = true;
        existing.updatedAt = nowIso;
        changed = true;
      }
    } else if (
      existing.mustChangePassword &&
      !existing.passwordChangedAt &&
      spec.envInitialPassword &&
      spec.envInitialPassword.length >= 6 &&
      !verifyPasswordArgon2id(spec.envInitialPassword, existing.passwordHash)
    ) {
      // Keep un-changed initial bootstrap password synced with OWNER_INITIAL_PASSWORD in ENV
      existing.passwordHash = hashPasswordArgon2id(spec.envInitialPassword);
      existing.updatedAt = nowIso;
      changed = true;
    }
  }

  if (changed) {
    saveFn(db);
  }
  for (const acc of db.webOwners) {
    console.log(
      `[WebAuth] Owner "${acc.username}" ready (passwordSet=${Boolean(acc.passwordHash)}, mustChange=${Boolean(acc.mustChangePassword)}, envInitialProvided=${Boolean(process.env.OWNER_INITIAL_PASSWORD?.trim())})`,
    );
  }
}

// =========================================================================
// Login Brute-Force Protection / Rate Limiting
// =========================================================================

interface FailureBucket {
  timestamps: number[];
  lockedUntilMs: number;
}

const loginFailureBuckets = new Map<string, FailureBucket>();

export function resetLoginRateLimiter(): void {
  loginFailureBuckets.clear();
}

function pruneFailureBuckets(nowMs: number): void {
  if (loginFailureBuckets.size <= 500) return;
  for (const [key, bucket] of loginFailureBuckets.entries()) {
    const recent = bucket.timestamps.filter((ts) => nowMs - ts < LOGIN_WINDOW_MS);
    if (recent.length === 0 && bucket.lockedUntilMs <= nowMs) {
      loginFailureBuckets.delete(key);
    } else {
      bucket.timestamps = recent;
    }
  }
}

export function checkLoginRateLimit(
  ip: string,
  username: string,
  nowMs = Date.now(),
): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  pruneFailureBuckets(nowMs);
  const keys = [`ip:${ip}`, `ip_user:${ip}:${username.toLowerCase()}`];
  let maxLockedUntil = 0;

  for (const key of keys) {
    const bucket = loginFailureBuckets.get(key);
    if (!bucket) continue;
    bucket.timestamps = bucket.timestamps.filter((ts) => nowMs - ts < LOGIN_WINDOW_MS);
    if (bucket.lockedUntilMs > nowMs) {
      maxLockedUntil = Math.max(maxLockedUntil, bucket.lockedUntilMs);
    }
  }

  if (maxLockedUntil > nowMs) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((maxLockedUntil - nowMs) / 1000)),
    };
  }
  return { allowed: true };
}

export function recordLoginFailure(ip: string, username: string, nowMs = Date.now()): void {
  const keys = [`ip:${ip}`, `ip_user:${ip}:${username.toLowerCase()}`];
  for (const key of keys) {
    const maxAllowed = key.startsWith('ip:') ? LOGIN_MAX_ATTEMPTS * 2 : LOGIN_MAX_ATTEMPTS;
    const bucket = loginFailureBuckets.get(key) ?? { timestamps: [], lockedUntilMs: 0 };
    bucket.timestamps = bucket.timestamps.filter((ts) => nowMs - ts < LOGIN_WINDOW_MS);
    bucket.timestamps.push(nowMs);
    if (bucket.timestamps.length >= maxAllowed) {
      bucket.lockedUntilMs = nowMs + LOGIN_LOCKOUT_MS;
    }
    loginFailureBuckets.set(key, bucket);
  }
}

export function clearLoginFailures(ip: string, username: string): void {
  loginFailureBuckets.delete(`ip_user:${ip}:${username.toLowerCase()}`);
}

// =========================================================================
// Cleanup & Indexed Lookup
// =========================================================================

export function cleanupAuthRecords(db: WopDatabase, nowMs = Date.now()): boolean {
  const retentionCutoff = nowMs - 7 * 24 * 60 * 60 * 1000;
  let dirty = false;

  if (Array.isArray(db.webSessions)) {
    const nextSessions = db.webSessions.filter((s) => {
      if (s.revokedAt) {
        const revMs = Date.parse(s.revokedAt);
        return Number.isFinite(revMs) && revMs > retentionCutoff;
      }
      const expMs = Date.parse(s.expiresAt);
      const idleMs = Date.parse(s.lastActivityAt);
      return Number.isFinite(expMs) && expMs > nowMs && Number.isFinite(idleMs) && nowMs - idleMs <= SESSION_IDLE_MS;
    });
    if (nextSessions.length !== db.webSessions.length) {
      db.webSessions = nextSessions;
      dirty = true;
    }
  }

  if (Array.isArray(db.webTrustedDevices)) {
    const nextDevices = db.webTrustedDevices.filter((d) => {
      if (d.revokedAt) {
        const revMs = Date.parse(d.revokedAt);
        return Number.isFinite(revMs) && revMs > retentionCutoff;
      }
      const expMs = Date.parse(d.expiresAt);
      return Number.isFinite(expMs) && expMs > nowMs;
    });
    if (nextDevices.length !== db.webTrustedDevices.length) {
      db.webTrustedDevices = nextDevices;
      dirty = true;
    }
  }

  return dirty;
}

// =========================================================================
// CORS & Origin Validation
// =========================================================================

export function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>();
  const rawList = [
    process.env.ALLOWED_ORIGINS || '',
    process.env.PUBLIC_URL || '',
    process.env.APP_URL || '',
    process.env.FRONTEND_URL || '',
  ];
  for (const chunk of rawList) {
    for (const part of chunk.split(',')) {
      const trimmed = part.trim();
      if (!trimmed || trimmed === 'MY_APP_URL') continue;
      try {
        const u = new URL(trimmed);
        origins.add(u.origin);
      } catch {
        // ignore invalid URL placeholder
      }
    }
  }
  if (process.env.NODE_ENV !== 'production') {
    const port = Number(process.env.PORT) || 3000;
    origins.add(`http://localhost:${port}`);
    origins.add(`http://127.0.0.1:${port}`);
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
  }
  return origins;
}

export function isOriginAllowed(origin: string | undefined, req: Request): boolean {
  if (!origin) return true;
  let normalizedOrigin: string;
  try {
    normalizedOrigin = new URL(origin).origin;
  } catch {
    return false;
  }
  const host = req.get('host');
  if (host) {
    const proto = isRequestHttps(req) ? 'https' : 'http';
    if (normalizedOrigin === `${proto}://${host}`) return true;
  }
  return getAllowedOrigins().has(normalizedOrigin);
}

// =========================================================================
// Core Session / Remember-Me Auth Flows
// =========================================================================

export interface AuthContext {
  authenticated: boolean;
  account?: WebOwnerAccount;
  session?: WebAuthSessionRecord;
  csrfToken: string;
  mustChangePassword?: boolean;
  rotatedRememberMe?: boolean;
}

export function shouldEnforcePasswordChange(account: WebOwnerAccount): boolean {
  return Boolean(
    account.mustChangePassword &&
      (process.env.NODE_ENV === 'production' || process.env.FORCE_INITIAL_PASSWORD_CHANGE === 'true'),
  );
}

export function resolveOrRotateAuthContext(
  db: WopDatabase,
  req: Request,
  res: Response,
  saveFn: (d: WopDatabase) => void,
  nowMs = Date.now(),
): AuthContext {
  const cookies = parseCookies(req);
  const rawSessionToken = cookies[SESSION_COOKIE_NAME];
  const rawRememberToken = cookies[REMEMBER_COOKIE_NAME];
  const nowIso = new Date(nowMs).toISOString();

  const cleaned = cleanupAuthRecords(db, nowMs);

  // 1. Validate active server-side session first
  if (rawSessionToken) {
    const sessionHash = hashAuthToken(rawSessionToken);
    const session = (db.webSessions ?? []).find(
      (s) => s.tokenHash === sessionHash && !s.revokedAt,
    );
    if (session) {
      const expMs = Date.parse(session.expiresAt);
      const lastActMs = Date.parse(session.lastActivityAt);
      const validTime =
        Number.isFinite(expMs) &&
        expMs > nowMs &&
        Number.isFinite(lastActMs) &&
        nowMs - lastActMs <= SESSION_IDLE_MS;

      const account = (db.webOwners ?? []).find((a) => a.id === session.ownerAccountId);
      if (
        validTime &&
        account &&
        account.passwordHash !== null &&
        isAuthorizedOwnerTelegramId(account.ownerTelegramId) &&
        isAuthorizedOwnerTelegramId(session.ownerTelegramId)
      ) {
        const ip = extractClientIp(req);
        if (nowMs - lastActMs >= 60_000 || session.lastIp !== ip) {
          session.lastActivityAt = nowIso;
          session.lastIp = ip;
          if (session.trustedDeviceId) {
            const dev = (db.webTrustedDevices ?? []).find(
              (d) => d.id === session.trustedDeviceId && !d.revokedAt,
            );
            if (dev) {
              dev.lastActivityAt = nowIso;
              dev.lastIp = ip;
            }
          }
          saveFn(db);
        } else if (cleaned) {
          saveFn(db);
        }

        return {
          authenticated: true,
          account,
          session,
          csrfToken: deriveSessionCsrfToken(session.tokenHash),
          mustChangePassword: shouldEnforcePasswordChange(account),
        };
      }
    }
  }

  // 2. No valid active session: check Remember-Me trusted-device cookie (with rotation!)
  if (rawRememberToken) {
    const remHash = hashAuthToken(rawRememberToken);
    const device = (db.webTrustedDevices ?? []).find(
      (d) => d.tokenHash === remHash && !d.revokedAt,
    );
    if (device && Date.parse(device.expiresAt) > nowMs) {
      const account = (db.webOwners ?? []).find((a) => a.id === device.ownerAccountId);
      if (
        account &&
        account.passwordHash !== null &&
        isAuthorizedOwnerTelegramId(account.ownerTelegramId) &&
        isAuthorizedOwnerTelegramId(device.ownerTelegramId)
      ) {
        const ip = extractClientIp(req);
        const ua = req.get('user-agent') || device.userAgent || '';

        // Rotate BOTH remember-me token and session ID atomically
        const nextRawRemember = generateSecureToken(32);
        const nextRememberHash = hashAuthToken(nextRawRemember);
        device.tokenHash = nextRememberHash;
        device.rotatedAt = nowIso;
        device.lastActivityAt = nowIso;
        device.lastIp = ip;
        device.expiresAt = new Date(nowMs + REMEMBER_ME_MS).toISOString();

        const nextRawSession = generateSecureToken(32);
        const nextSessionHash = hashAuthToken(nextRawSession);
        const newSession: WebAuthSessionRecord = {
          id: `ws_${nowMs.toString(36)}_${generateSecureToken(6)}`,
          tokenHash: nextSessionHash,
          ownerAccountId: account.id,
          ownerUsername: account.username,
          ownerTelegramId: account.ownerTelegramId,
          trustedDeviceId: device.id,
          deviceLabel: parseDeviceLabel(ua),
          userAgent: ua.slice(0, 240),
          lastIp: ip,
          createdAt: nowIso,
          lastActivityAt: nowIso,
          expiresAt: new Date(nowMs + SESSION_MAX_MS).toISOString(),
          revokedAt: null,
        };
        if (!Array.isArray(db.webSessions)) db.webSessions = [];
        db.webSessions.unshift(newSession);
        saveFn(db);

        res.cookie(REMEMBER_COOKIE_NAME, nextRawRemember, buildCookieOptions(req, REMEMBER_ME_MS));
        res.cookie(SESSION_COOKIE_NAME, nextRawSession, buildCookieOptions(req, SESSION_MAX_MS));

        return {
          authenticated: true,
          account,
          session: newSession,
          csrfToken: deriveSessionCsrfToken(newSession.tokenHash),
          mustChangePassword: shouldEnforcePasswordChange(account),
          rotatedRememberMe: true,
        };
      }
    }
    // Invalid / revoked / expired remember cookie: clear it immediately
    res.clearCookie(REMEMBER_COOKIE_NAME, buildCookieOptions(req));
  }

  if (rawSessionToken) {
    res.clearCookie(SESSION_COOKIE_NAME, buildCookieOptions(req));
  }
  if (cleaned) {
    saveFn(db);
  }

  // Ensure anonymous pre-login CSRF cookie exists for login protection
  let preCookieRaw = cookies[PRE_CSRF_COOKIE_NAME];
  if (!preCookieRaw || preCookieRaw.length < 16) {
    preCookieRaw = generateSecureToken(24);
    res.cookie(PRE_CSRF_COOKIE_NAME, preCookieRaw, buildCookieOptions(req, 2 * 60 * 60 * 1000));
  }

  return {
    authenticated: false,
    csrfToken: derivePreLoginCsrfToken(preCookieRaw),
  };
}

export function performOwnerLogin(params: {
  db: WopDatabase;
  username: string;
  password: string;
  rememberMe: boolean;
  req: Request;
  res: Response;
  saveFn: (d: WopDatabase) => void;
  nowMs?: number;
}):
  | {
      ok: true;
      account: WebOwnerAccount;
      session: WebAuthSessionRecord;
      csrfToken: string;
      mustChangePassword: boolean;
    }
  | { ok: false; status: number; error: string; retryAfterSeconds?: number } {
  const { db, username, password, rememberMe, req, res, saveFn } = params;
  const nowMs = params.nowMs ?? Date.now();
  const cleanUser = username.trim();
  const ip = extractClientIp(req);

  const rl = checkLoginRateLimit(ip, cleanUser, nowMs);
  if (!rl.allowed) {
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: rl.retryAfterSeconds,
      error: 'تعداد تلاش‌های ناموفق ورود بیش از حد مجاز بوده است. لطفاً دقایقی دیگر دوباره تلاش کنید.',
    };
  }

  if (!cleanUser || !password) {
    recordLoginFailure(ip, cleanUser, nowMs);
    return {
      ok: false,
      status: 401,
      error: 'نام کاربری یا رمز عبور نامعتبر است.',
    };
  }

  const account = (db.webOwners ?? []).find(
    (a) => a.username.toLowerCase() === cleanUser.toLowerCase(),
  );

  // Never distinguish invalid username vs invalid password vs missing passwordHash
  const validPass =
    Boolean(account && account.passwordHash && isAuthorizedOwnerTelegramId(account.ownerTelegramId)) &&
    verifyPasswordArgon2id(password, account!.passwordHash!);

  if (!validPass || !account) {
    recordLoginFailure(ip, cleanUser, nowMs);
    return {
      ok: false,
      status: 401,
      error: 'نام کاربری یا رمز عبور نامعتبر است.',
    };
  }

  clearLoginFailures(ip, cleanUser);

  const nowIso = new Date(nowMs).toISOString();
  const ua = (req.get('user-agent') || '').slice(0, 240);
  const deviceLabel = parseDeviceLabel(ua);

  // Invalidate any pre-existing session cookie presented on login (prevents session fixation)
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) {
    const oldHash = hashAuthToken(cookies[SESSION_COOKIE_NAME]);
    for (const oldSess of db.webSessions ?? []) {
      if (oldSess.tokenHash === oldHash && !oldSess.revokedAt) {
        oldSess.revokedAt = nowIso;
      }
    }
  }

  let trustedDeviceId: string | null = null;
  if (rememberMe) {
    const rawRemember = generateSecureToken(32);
    const rememberHash = hashAuthToken(rawRemember);
    const device: WebTrustedDeviceRecord = {
      id: `wdev_${nowMs.toString(36)}_${generateSecureToken(6)}`,
      tokenHash: rememberHash,
      ownerAccountId: account.id,
      ownerUsername: account.username,
      ownerTelegramId: account.ownerTelegramId,
      deviceLabel,
      userAgent: ua,
      lastIp: ip,
      createdAt: nowIso,
      lastActivityAt: nowIso,
      expiresAt: new Date(nowMs + REMEMBER_ME_MS).toISOString(),
      rotatedAt: nowIso,
      revokedAt: null,
    };
    if (!Array.isArray(db.webTrustedDevices)) db.webTrustedDevices = [];
    db.webTrustedDevices.unshift(device);
    trustedDeviceId = device.id;
    res.cookie(REMEMBER_COOKIE_NAME, rawRemember, buildCookieOptions(req, REMEMBER_ME_MS));
  } else {
    // Do NOT create persistent remember token; clear any previous remember cookie
    res.clearCookie(REMEMBER_COOKIE_NAME, buildCookieOptions(req));
  }

  const rawSession = generateSecureToken(32);
  const sessionHash = hashAuthToken(rawSession);
  const session: WebAuthSessionRecord = {
    id: `ws_${nowMs.toString(36)}_${generateSecureToken(6)}`,
    tokenHash: sessionHash,
    ownerAccountId: account.id,
    ownerUsername: account.username,
    ownerTelegramId: account.ownerTelegramId,
    trustedDeviceId,
    deviceLabel,
    userAgent: ua,
    lastIp: ip,
    createdAt: nowIso,
    lastActivityAt: nowIso,
    expiresAt: new Date(nowMs + SESSION_MAX_MS).toISOString(),
    revokedAt: null,
  };
  if (!Array.isArray(db.webSessions)) db.webSessions = [];
  db.webSessions.unshift(session);

  account.lastLoginAt = nowIso;
  account.updatedAt = nowIso;
  res.clearCookie(PRE_CSRF_COOKIE_NAME, buildCookieOptions(req));
  saveFn(db);

  // When rememberMe is false, session cookie has no persistent Max-Age (expires on browser close + server idle/max timeout)
  res.cookie(
    SESSION_COOKIE_NAME,
    rawSession,
    rememberMe ? buildCookieOptions(req, SESSION_MAX_MS) : buildCookieOptions(req),
  );

  return {
    ok: true,
    account,
    session,
    csrfToken: deriveSessionCsrfToken(session.tokenHash),
    mustChangePassword: shouldEnforcePasswordChange(account),
  };
}

export function performLogoutCurrent(
  db: WopDatabase,
  auth: AuthContext,
  req: Request,
  res: Response,
  saveFn: (d: WopDatabase) => void,
): void {
  const nowIso = new Date().toISOString();
  if (auth.session) {
    auth.session.revokedAt = nowIso;
    if (auth.session.trustedDeviceId) {
      const dev = (db.webTrustedDevices ?? []).find((d) => d.id === auth.session!.trustedDeviceId);
      if (dev && !dev.revokedAt) {
        dev.revokedAt = nowIso;
      }
    }
    saveFn(db);
  }
  res.clearCookie(SESSION_COOKIE_NAME, buildCookieOptions(req));
  res.clearCookie(REMEMBER_COOKIE_NAME, buildCookieOptions(req));
}

export function performLogoutAllDevices(
  db: WopDatabase,
  ownerAccountId: string,
  req: Request,
  res: Response,
  saveFn: (d: WopDatabase) => void,
): { revokedSessions: number; revokedDevices: number } {
  const nowIso = new Date().toISOString();
  let revokedSessions = 0;
  let revokedDevices = 0;

  for (const s of db.webSessions ?? []) {
    if (s.ownerAccountId === ownerAccountId && !s.revokedAt) {
      s.revokedAt = nowIso;
      revokedSessions += 1;
    }
  }
  for (const d of db.webTrustedDevices ?? []) {
    if (d.ownerAccountId === ownerAccountId && !d.revokedAt) {
      d.revokedAt = nowIso;
      revokedDevices += 1;
    }
  }

  saveFn(db);
  res.clearCookie(SESSION_COOKIE_NAME, buildCookieOptions(req));
  res.clearCookie(REMEMBER_COOKIE_NAME, buildCookieOptions(req));
  return { revokedSessions, revokedDevices };
}

export function performChangePassword(params: {
  db: WopDatabase;
  account: WebOwnerAccount;
  currentSession: WebAuthSessionRecord;
  currentPassword: string;
  newPassword: string;
  req: Request;
  res: Response;
  saveFn: (d: WopDatabase) => void;
}):
  | { ok: true; csrfToken: string; revokedDevices: number }
  | { ok: false; status: number; error: string } {
  const { db, account, currentSession, currentPassword, newPassword, req, res, saveFn } = params;

  if (!account.passwordHash || !verifyPasswordArgon2id(currentPassword, account.passwordHash)) {
    return { ok: false, status: 400, error: 'رمز عبور فعلی صحیح نیست.' };
  }
  if (typeof newPassword !== 'string' || newPassword.length < 10) {
    return { ok: false, status: 400, error: 'رمز عبور جدید باید حداقل ۱۰ کاراکتر باشد.' };
  }
  if (newPassword === currentPassword) {
    return { ok: false, status: 400, error: 'رمز عبور جدید نباید با رمز عبور فعلی یکسان باشد.' };
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  account.passwordHash = hashPasswordArgon2id(newPassword);
  account.mustChangePassword = false;
  account.passwordChangedAt = nowIso;
  account.updatedAt = nowIso;

  // Revoke ALL remembered devices & ALL other sessions on password change
  let revokedDevices = 0;
  for (const dev of db.webTrustedDevices ?? []) {
    if (dev.ownerAccountId === account.id && !dev.revokedAt) {
      dev.revokedAt = nowIso;
      revokedDevices += 1;
    }
  }
  for (const s of db.webSessions ?? []) {
    if (s.ownerAccountId === account.id && s.id !== currentSession.id && !s.revokedAt) {
      s.revokedAt = nowIso;
    }
  }

  // Rotate current session token as well and detach remembered device
  const nextRawSession = generateSecureToken(32);
  const nextSessionHash = hashAuthToken(nextRawSession);
  currentSession.tokenHash = nextSessionHash;
  currentSession.trustedDeviceId = null;
  currentSession.lastActivityAt = nowIso;
  currentSession.expiresAt = new Date(nowMs + SESSION_MAX_MS).toISOString();

  saveFn(db);
  res.clearCookie(REMEMBER_COOKIE_NAME, buildCookieOptions(req));
  res.cookie(SESSION_COOKIE_NAME, nextRawSession, buildCookieOptions(req));

  return {
    ok: true,
    csrfToken: deriveSessionCsrfToken(currentSession.tokenHash),
    revokedDevices,
  };
}
