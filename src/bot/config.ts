import fs from 'node:fs';
import path from 'node:path';

/**
 * Owner Telegram User IDs configuration.
 * Set OWNER_IDS in your .env (comma-separated numeric Telegram user IDs)
 * or optionally add IDs to SOURCE_OWNER_IDS in local deployments.
 */
export const SOURCE_OWNER_IDS: number[] = [];

export const DEFAULT_MAIN_CHANNEL_ID = '@your_main_channel';

export const AUTO_BACKUP_TIMEZONE = 'Asia/Tehran';
export const AUTO_BACKUP_HOUR = 0;
export const AUTO_BACKUP_MINUTE = 0;

const BOT_TOKEN_FILE = path.resolve(process.cwd(), 'data', '.bot-token');

export function getOwnerIds(): number[] {
  const rawEnv = process.env.OWNER_IDS?.trim();
  const parsedEnv = rawEnv
    ? rawEnv
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0)
    : [];
  return Array.from(new Set([...SOURCE_OWNER_IDS, ...parsedEnv])).filter(
    (n) => Number.isFinite(n) && n > 0,
  );
}

export function getMainChannelIdFromEnv(): string {
  return process.env.MAIN_CHANNEL_ID?.trim() || DEFAULT_MAIN_CHANNEL_ID;
}

export function getTelegramBotToken(): string {
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  try {
    if (fs.existsSync(BOT_TOKEN_FILE)) {
      const saved = fs.readFileSync(BOT_TOKEN_FILE, 'utf-8').trim();
      if (saved) return saved;
    }
  } catch {
    // fallback to env
  }
  return envToken || '';
}

export function setTelegramBotToken(token: string): void {
  const clean = token.trim();
  const dir = path.dirname(BOT_TOKEN_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!clean) {
    if (fs.existsSync(BOT_TOKEN_FILE)) {
      fs.unlinkSync(BOT_TOKEN_FILE);
    }
    delete process.env.TELEGRAM_BOT_TOKEN;
    return;
  }
  fs.writeFileSync(BOT_TOKEN_FILE, clean, 'utf-8');
  process.env.TELEGRAM_BOT_TOKEN = clean;
}

export function getMaskedTelegramBotToken(): string | null {
  const token = getTelegramBotToken();
  if (!token) return null;
  if (token.length <= 12) return '••••••••';
  return `${token.slice(0, 8)}...${token.slice(-4)}`;
}

let liveBotUsername: string | null = null;

export function setLiveBotUsername(username: string | null): void {
  liveBotUsername = username ? username.replace(/^@+/, '').trim() || null : null;
}

export function getLiveBotUsername(): string | null {
  return liveBotUsername;
}

