import fs from 'node:fs';
import path from 'node:path';
import {
  getLiveBotUsername,
  getMaskedTelegramBotToken,
  getOwnerIds,
  getTelegramBotToken,
  setLiveBotUsername,
  setTelegramBotToken,
} from './config.ts';
import {
  buildWeeklyNotificationDeliveryActions,
  CHANNEL_VERIFY_TTL_MS,
  getMandatoryChannelId,
  isOwner,
  MANDATORY_CHANNEL_ID,
  parseGroupAndTopicInput,
  processCallbackQuery,
  processIncomingMessage,
  registerActivePanel,
} from './engine.ts';
import { loadDatabase, saveDatabase, scheduleDatabaseFlush } from './store.ts';
import { recordCampaignTrackedMessage } from './campaign.ts';
import type {
  BotAction,
  IncomingCallbackQuery,
  IncomingTelegramMessage,
  TelegramMessageEntity,
} from './types.ts';
import {
  formatBotActionsVisuals,
  getActiveCustomEmojiMap,
  getTelegramHtmlVisibleLength,
  setCustomEmojiMap,
  stripTgEmojiTags,
} from './ui.ts';

interface TelegramApiResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
  parameters?: {
    retry_after?: number;
    migrate_to_chat_id?: number;
  };
}

interface TelegramUpdate {
  update_id: number;
  message?: IncomingTelegramMessage & {
    entities?: TelegramMessageEntity[];
    caption_entities?: TelegramMessageEntity[];
    document?: {
      file_id: string;
      file_name?: string;
      mime_type?: string;
    };
    photo?: Array<{
      file_id: string;
      width?: number;
      height?: number;
    }>;
  };
  callback_query?: IncomingCallbackQuery & {
    message?: {
      message_id: number;
      chat: IncomingTelegramMessage['chat'];
      text?: string;
      caption?: string;
      photo?: Array<{ file_id: string }>;
    };
  };
}

export { getLiveBotUsername };


export interface TelegramApiCallOptions {
  timeoutMs?: number;
  maxAttempts?: number;
  fetchFn?: typeof fetch;
}

export type TelegramApiCallResult<T> =
  | { ok: true; result: T | null }
  | {
      ok: false;
      error: string;
      errorCode?: number;
      retryAfterSec?: number;
      migrateToChatId?: number;
    };

const CHANNEL_CACHE_OK_TTL_MS = 300_000;
const CHANNEL_CACHE_FAIL_TTL_MS = 10_000;
const channelMembershipCache = new Map<string, { ok: boolean; expiresAt: number }>();

export function clearChannelMembershipCache(): void {
  channelMembershipCache.clear();
}

function migrateSupergroupChatId(oldChatId: number | string, newChatId: number): number {
  const oldNum = Number(oldChatId);
  if (!Number.isSafeInteger(oldNum) || !Number.isSafeInteger(newChatId) || oldNum === newChatId) {
    return newChatId;
  }
  const db = loadDatabase();
  let changed = false;
  for (const country of db.countries) {
    if (country.groupId === oldNum) {
      country.groupId = newChatId;
      changed = true;
    }
  }
  if (db.settings.mainGroupId !== null && String(db.settings.mainGroupId) === String(oldNum)) {
    db.settings.mainGroupId = newChatId;
    changed = true;
  }
  if (db.settings.complaintGroupId !== null && String(db.settings.complaintGroupId) === String(oldNum)) {
    db.settings.complaintGroupId = newChatId;
    changed = true;
  }
  if (changed) {
    console.warn(`[Telegram Migration] Upgraded group ${oldNum} -> supergroup ${newChatId}`);
    scheduleDatabaseFlush(db, 200);
  }
  return newChatId;
}

export async function callTelegramApiWithResult<T>(
  token: string,
  method: string,
  body: Record<string, unknown>,
  options?: TelegramApiCallOptions,
): Promise<TelegramApiCallResult<T>> {
  const timeoutMs = Math.max(2_000, options?.timeoutMs ?? 12_000);
  const maxAttempts = Math.max(1, options?.maxAttempts ?? (method === 'getChatMember' ? 2 : 3));
  const doFetch = options?.fetchFn ?? fetch;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await doFetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = (await res.json()) as TelegramApiResponse<T>;
      if (!data.ok) {
        const errMsg = data.description || `${method} failed`;
        const retryAfter = data.parameters?.retry_after;
        if ((res.status === 429 || data.error_code === 429) && attempt < maxAttempts) {
          const waitSec = Math.min(Math.max(Number(retryAfter ?? 1), 1), 8);
          console.warn(
            `[Telegram API] ${method} rate-limited (429), retrying in ${waitSec}s (attempt ${attempt}/${maxAttempts})`,
          );
          await new Promise((r) => setTimeout(r, waitSec * 1000 + 150));
          continue;
        }
        console.warn(`[Telegram API] ${method} failed:`, errMsg);
        return {
          ok: false,
          error: errMsg,
          errorCode: data.error_code,
          retryAfterSec: retryAfter,
          migrateToChatId: data.parameters?.migrate_to_chat_id,
        };
      }
      return { ok: true, result: data.result ?? null };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : `${method} network error`;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        continue;
      }
      console.warn(`[Telegram API] ${method} error:`, errMsg);
      return { ok: false, error: errMsg };
    }
  }
  return { ok: false, error: `${method} failed after retries` };
}

async function callTelegramApi<T>(token: string, method: string, body: Record<string, unknown>): Promise<T | null> {
  const res = await callTelegramApiWithResult<T>(token, method, body);
  return res.ok ? res.result : null;
}

export async function checkChannelMembership(
  token: string,
  channelId: string,
  userId: number,
  options?: { bypassCache?: boolean },
): Promise<boolean> {
  const resolvedChannel = channelId || MANDATORY_CHANNEL_ID;
  const cacheKey = `${resolvedChannel}:${userId}`;
  const now = Date.now();
  if (!options?.bypassCache) {
    const cached = channelMembershipCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.ok;
    }
  }
  const res = await callTelegramApiWithResult<{ status?: string; is_member?: boolean }>(
    token,
    'getChatMember',
    {
      chat_id: resolvedChannel,
      user_id: userId,
    },
  );
  if (!res.ok || !res.result?.status) {
    if (channelMembershipCache.size > 2000) channelMembershipCache.clear();
    channelMembershipCache.set(cacheKey, { ok: false, expiresAt: now + CHANNEL_CACHE_FAIL_TTL_MS });
    return false;
  }
  const st = res.result.status;
  const isMember =
    st === 'creator' ||
    st === 'administrator' ||
    st === 'member' ||
    (st === 'restricted' && res.result.is_member === true);
  if (channelMembershipCache.size > 2000) channelMembershipCache.clear();
  channelMembershipCache.set(cacheKey, {
    ok: isMember,
    expiresAt: now + (isMember ? CHANNEL_CACHE_OK_TTL_MS : CHANNEL_CACHE_FAIL_TTL_MS),
  });
  return isMember;
}

let cachedBotUserId: number | null = null;

export async function verifyBotGroupSendPermission(
  token: string,
  chatId: number | string,
): Promise<{ ok: true; title?: string; resolvedChatId: number } | { ok: false; error: string }> {
  if (typeof chatId === 'number') {
    if (!Number.isSafeInteger(chatId) || chatId >= 0) {
      return { ok: false, error: 'آیدی گروه باید یک عدد منفی معتبر تلگرامی باشد.' };
    }
  } else {
    const clean = String(chatId).trim();
    if (!/^-\d+$/.test(clean) && !/^@[A-Za-z0-9_]{3,64}$/.test(clean)) {
      return { ok: false, error: 'آیدی یا یوزرنیم گروه معتبر نیست.' };
    }
  }
  const chatRes = await callTelegramApiWithResult<{
    id: number;
    type?: string;
    title?: string;
    permissions?: { can_send_messages?: boolean };
  }>(token, 'getChat', { chat_id: chatId });
  if (!chatRes.ok || !chatRes.result) {
    return {
      ok: false,
      error: `ربات به گروه دسترسی ندارد یا گروه یافت نشد (${chatRes.ok ? 'unknown' : chatRes.error}). ابتدا ربات را عضو گروه کنید.`,
    };
  }
  if (chatRes.result.type !== 'group' && chatRes.result.type !== 'supergroup') {
    return { ok: false, error: 'آیدی واردشده مربوط به گروه/سوپرگروه نیست.' };
  }
  const resolvedChatId = chatRes.result.id;

  if (!cachedBotUserId) {
    const me = await callTelegramApiWithResult<{ id?: number }>(token, 'getMe', {});
    if (me.ok && me.result?.id) {
      cachedBotUserId = me.result.id;
    }
  }
  if (cachedBotUserId) {
    const memberRes = await callTelegramApiWithResult<{
      status?: string;
      can_send_messages?: boolean;
      can_post_messages?: boolean;
      is_member?: boolean;
    }>(token, 'getChatMember', {
      chat_id: resolvedChatId,
      user_id: cachedBotUserId,
    });
    if (!memberRes.ok || !memberRes.result?.status) {
      return { ok: false, error: 'امکان بررسی عضویت ربات در این گروه وجود ندارد.' };
    }
    const st = memberRes.result.status;
    if (st === 'left' || st === 'kicked') {
      return { ok: false, error: 'ربات هنوز عضو این گروه نیست! ابتدا ربات را به گروه اضافه کنید.' };
    }
    if (
      st === 'restricted' &&
      (memberRes.result.is_member === false || memberRes.result.can_send_messages === false)
    ) {
      return { ok: false, error: 'دسترسی ارسال پیام برای ربات در این گروه محدود (بسته) است!' };
    }
    if (st === 'member' && chatRes.result.permissions?.can_send_messages === false) {
      return { ok: false, error: 'ارسال پیام برای اعضای عادی در این گروه بسته است؛ لطفاً ربات را ادمین کنید.' };
    }
  }
  return { ok: true, title: chatRes.result.title, resolvedChatId };
}

function isFreshChannelVerified(userId: number): boolean {
  const db = loadDatabase();
  const rec = db.users[String(userId)];
  if (!rec?.channelVerified || !rec.channelVerifiedAt) return false;
  const ts = Date.parse(rec.channelVerifiedAt);
  return Number.isFinite(ts) && Date.now() - ts < CHANNEL_VERIFY_TTL_MS;
}

async function fetchTelegramDocumentText(token: string, fileId: string): Promise<string | undefined> {
  const fileInfo = await callTelegramApi<{ file_path?: string }>(token, 'getFile', { file_id: fileId });
  if (!fileInfo?.file_path) return undefined;
  const fileUrl = `https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`;
  const res = await fetch(fileUrl);
  if (!res.ok) return undefined;
  return await res.text();
}

async function downloadTelegramImageAsLocalTradeMedia(
  token: string,
  fileId: string,
  extHint: string,
): Promise<string | undefined> {
  const fileInfo = await callTelegramApi<{ file_path?: string }>(token, 'getFile', { file_id: fileId });
  if (!fileInfo?.file_path) return undefined;
  const fileUrl = `https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`;
  const res = await fetch(fileUrl);
  if (!res.ok) return undefined;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0 || buf.length > 8 * 1024 * 1024) return undefined;
  const dir = path.resolve(process.cwd(), 'data', 'trade-media');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const cleanExt = ['jpg', 'png', 'webp'].includes(extHint) ? extHint : 'jpg';
  const filename = `tg_upload_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${cleanExt}`;
  fs.writeFileSync(path.join(dir, filename), buf);
  return `/trade-media/${filename}`;
}

function resolveLocalTradeImage(photoAssetPath: string): { buffer: Buffer; filename: string; mimeType: string } | null {
  const cleanPath = photoAssetPath.trim();
  const filename = path.basename(cleanPath);
  if (!filename) return null;

  const photosDir = path.resolve(process.cwd(), 'photos');
  const dataTradeMediaDir = path.resolve(process.cwd(), 'data', 'trade-media');
  const tradeImagesDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
  const searchDirs = cleanPath.startsWith('/photos/')
    ? [photosDir, dataTradeMediaDir, tradeImagesDir]
    : [dataTradeMediaDir, tradeImagesDir, photosDir];

  for (const dir of searchDirs) {
    const absPath = path.resolve(dir, filename);
    if (!absPath.startsWith(dir + path.sep)) continue;
    if (fs.existsSync(absPath)) {
      const ext = path.extname(filename).toLowerCase();
      const mimeType =
        ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      return { buffer: fs.readFileSync(absPath), filename, mimeType };
    }
  }
  return null;
}

function recordTradeChannelMessageId(tradeId: string, sentMsgId?: number): void {
  if (!tradeId || !sentMsgId || !Number.isFinite(sentMsgId)) return;
  const db = loadDatabase();
  const trade = db.trades.find((t) => t.id === tradeId);
  if (trade) {
    trade.channelMessageId = sentMsgId;
    saveDatabase(db);
  }
}

function stripTgUserLinks(html: string): string {
  return html.replace(/<a\s+href=["']tg:\/\/user\?id=\d+["']>([\s\S]*?)<\/a>/gi, '<b>$1</b>');
}

function isCustomEmojiError(err: string): boolean {
  return /custom_emoji|tg-emoji|emoji|BUTTON_|entities|parse/i.test(err);
}

let customEmojiSuppressedUntilMs = 0;

function shouldTryCustomEmojis(): boolean {
  return Date.now() >= customEmojiSuppressedUntilMs;
}

function markCustomEmojiRejected(err: string): void {
  if (/custom_emoji|tg-emoji|DOCUMENT_INVALID|BUTTON_CUSTOM_EMOJI|emoji/i.test(err)) {
    customEmojiSuppressedUntilMs = Date.now() + 60_000;
  }
}

function hasCustomEmojiPayload(
  text?: string,
  replyMarkup?: BotAction['replyMarkup'],
): boolean {
  if (text && /<tg-emoji\b/i.test(text)) return true;
  if (replyMarkup?.some((row) => row.some((btn) => Boolean(btn.icon_custom_emoji_id)))) {
    return true;
  }
  return false;
}

function buildTelegramReplyMarkup(
  replyMarkup: BotAction['replyMarkup'],
  includeCustomEmojiIcons = true,
): { inline_keyboard: NonNullable<BotAction['replyMarkup']> } | undefined {
  if (!replyMarkup) return undefined;
  const activeMap = includeCustomEmojiIcons ? getActiveCustomEmojiMap() : {};
  const mappedKeys = includeCustomEmojiIcons
    ? Object.keys(activeMap).sort((a, b) => b.length - a.length)
    : [];

  return {
    inline_keyboard: replyMarkup.map((row) =>
      row.map((btn) => {
        if (!includeCustomEmojiIcons || !btn.icon_custom_emoji_id) {
          if (!btn.icon_custom_emoji_id) return btn;
          const { icon_custom_emoji_id: _omitted, ...plainBtn } = btn;
          return plainBtn;
        }
        let nextText = btn.text;
        const trimmed = nextText.trimStart();
        for (const k of mappedKeys) {
          if (activeMap[k] !== btn.icon_custom_emoji_id) continue;
          const variants = [k, k.replace(/\uFE0F/g, ''), k.includes('\uFE0F') ? k : `${k}\uFE0F`];
          const matchedVariant = variants.find((v) => v && trimmed.startsWith(v));
          if (matchedVariant) {
            const remainder = trimmed.slice(matchedVariant.length).trimStart();
            if (remainder.length > 0) {
              nextText = remainder;
            }
            break;
          }
        }
        return {
          ...btn,
          text: nextText,
        };
      }),
    ),
  };
}

function escHtmlTg(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function executeSingleTelegramAction(
  token: string,
  action: BotAction,
): Promise<{ ok: boolean; error?: string }> {
  if (action.type === 'sendMessage' && action.chatId && action.text) {
    let targetChatId: number | string = action.chatId;
    let replyToMsgId = action.replyToMessageId;
    let useCustomIcons = shouldTryCustomEmojis();
    let curText = useCustomIcons ? action.text : stripTgEmojiTags(action.text);
    const sendTextOnce = () =>
      callTelegramApiWithResult<{ message_id?: number }>(token, 'sendMessage', {
        chat_id: targetChatId,
        text: curText,
        parse_mode: action.parseMode ?? 'HTML',
        ...(typeof action.messageThreadId === 'number' && action.messageThreadId > 0
          ? { message_thread_id: action.messageThreadId }
          : {}),
        reply_to_message_id: replyToMsgId,
        reply_markup: buildTelegramReplyMarkup(action.replyMarkup, useCustomIcons),
      });
    let apiRes = await sendTextOnce();
    if (!apiRes.ok && apiRes.migrateToChatId) {
      targetChatId = migrateSupergroupChatId(targetChatId, apiRes.migrateToChatId);
      apiRes = await sendTextOnce();
    }
    if (
      !apiRes.ok &&
      replyToMsgId &&
      /replied message not found|message to be replied not found/i.test(apiRes.error)
    ) {
      replyToMsgId = undefined;
      apiRes = await sendTextOnce();
    }
    if (
      !apiRes.ok &&
      useCustomIcons &&
      isCustomEmojiError(apiRes.error) &&
      hasCustomEmojiPayload(curText, action.replyMarkup)
    ) {
      markCustomEmojiRejected(apiRes.error);
      curText = stripTgEmojiTags(curText);
      useCustomIcons = false;
      apiRes = await sendTextOnce();
    }
    if (
      !apiRes.ok &&
      /peer_id|user|entities|parse/i.test(apiRes.error) &&
      /tg:\/\/user\?id=/i.test(curText)
    ) {
      curText = stripTgUserLinks(curText);
      apiRes = await sendTextOnce();
    }
    const sent = apiRes.ok ? apiRes.result : null;
    if (action.tradeChannelTrackId && sent?.message_id) {
      recordTradeChannelMessageId(action.tradeChannelTrackId, sent.message_id);
    }
    if (action.campaignTrackTarget && sent?.message_id) {
      recordCampaignTrackedMessage(
        action.campaignTrackTarget.expeditionId,
        action.campaignTrackTarget.role,
        targetChatId,
        sent.message_id,
      );
    }
    if (action.trackPanel && sent?.message_id) {
      registerActivePanel(
        targetChatId,
        sent.message_id,
        action.trackPanel.ownerUserId,
        action.trackPanel.clear,
      );
    }
    return apiRes.ok ? { ok: true } : { ok: false, error: apiRes.error };
  } else if (action.type === 'sendPhoto' && action.chatId && (action.photoFileId || action.photoAssetPath)) {
    let sent: { message_id?: number } | null = null;
    let sentAsPhoto = true;
    let lastError: string | undefined;
    const rawCaption = action.text || '';
    const plainCaption = rawCaption ? stripTgEmojiTags(rawCaption) : '';
    const rawCaptionVisibleLen = getTelegramHtmlVisibleLength(rawCaption);
    const plainCaptionVisibleLen = getTelegramHtmlVisibleLength(plainCaption);
    const trimmedFallbackCaption =
      plainCaptionVisibleLen > 1024
        ? `${plainCaption.replace(/<[^>]+>/g, '').slice(0, 1017)}...`
        : plainCaption;
    const captionWithCustomEmojiOk = !rawCaption || rawCaptionVisibleLen <= 1024;

    const rawFileId = action.photoFileId?.trim() || '';
    const effectiveAssetPath =
      action.photoAssetPath?.trim() ||
      (rawFileId.startsWith('/trade-media/') || rawFileId.startsWith('/photos/') ? rawFileId : '');
    const effectiveFileId = effectiveAssetPath ? '' : rawFileId;

    if (effectiveAssetPath) {
      const local = resolveLocalTradeImage(effectiveAssetPath);
      if (local) {
        try {
          const sendMultipart = async (captionText: string | undefined, useIcons: boolean) => {
            const form = new FormData();
            form.append('chat_id', String(action.chatId));
            const blob = new Blob([new Uint8Array(local.buffer)], { type: local.mimeType });
            form.append('photo', blob, local.filename);
            if (captionText) form.append('caption', captionText);
            form.append('parse_mode', action.parseMode ?? 'HTML');
            if (action.replyToMessageId) {
              form.append('reply_to_message_id', String(action.replyToMessageId));
            }
            const mk = buildTelegramReplyMarkup(action.replyMarkup, useIcons);
            if (mk) {
              form.append('reply_markup', JSON.stringify(mk));
            }
            const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
              method: 'POST',
              body: form,
              signal: AbortSignal.timeout(20_000),
            });
            return (await res.json()) as TelegramApiResponse<{ message_id?: number }>;
          };
          const tryCustom = captionWithCustomEmojiOk && shouldTryCustomEmojis();
          const initialCaption = action.text
            ? (tryCustom ? action.text : trimmedFallbackCaption)
            : action.text;
          let data = await sendMultipart(initialCaption, tryCustom);
          if (
            !data.ok &&
            tryCustom &&
            data.description &&
            isCustomEmojiError(data.description) &&
            hasCustomEmojiPayload(action.text, action.replyMarkup)
          ) {
            markCustomEmojiRejected(data.description);
            data = await sendMultipart(action.text ? trimmedFallbackCaption : action.text, false);
          }
          if (data.ok) {
            sent = data.result ?? null;
          } else {
            lastError = data.description || 'sendPhoto(multipart) failed';
            console.warn('[Telegram API] sendPhoto(multipart) failed:', lastError);
          }
        } catch (err) {
          lastError = err instanceof Error ? err.message : 'sendPhoto(multipart) error';
          console.warn('[Telegram API] sendPhoto(multipart) error:', err);
        }
      }
    } else if (effectiveFileId) {
      const tryCustom = captionWithCustomEmojiOk && shouldTryCustomEmojis();
      let photoRes = await callTelegramApiWithResult<{ message_id?: number }>(token, 'sendPhoto', {
        chat_id: action.chatId,
        photo: effectiveFileId,
        caption: action.text ? (tryCustom ? action.text : trimmedFallbackCaption) : action.text,
        parse_mode: action.parseMode ?? 'HTML',
        reply_to_message_id: action.replyToMessageId,
        reply_markup: buildTelegramReplyMarkup(action.replyMarkup, tryCustom),
      });
      if (
        !photoRes.ok &&
        tryCustom &&
        isCustomEmojiError(photoRes.error) &&
        hasCustomEmojiPayload(action.text, action.replyMarkup)
      ) {
        markCustomEmojiRejected(photoRes.error);
        photoRes = await callTelegramApiWithResult<{ message_id?: number }>(token, 'sendPhoto', {
          chat_id: action.chatId,
          photo: effectiveFileId,
          caption: action.text ? trimmedFallbackCaption : action.text,
          parse_mode: action.parseMode ?? 'HTML',
          reply_to_message_id: action.replyToMessageId,
          reply_markup: buildTelegramReplyMarkup(action.replyMarkup, false),
        });
      }
      if (photoRes.ok) {
        sent = photoRes.result;
      } else {
        lastError = photoRes.error;
      }
    }

    // Graceful fallback to sendMessage if local image was missing or Telegram sendPhoto failed
    if (!sent && action.text) {
      sentAsPhoto = false;
      const tryCustom = shouldTryCustomEmojis();
      let msgRes = await callTelegramApiWithResult<{ message_id?: number }>(token, 'sendMessage', {
        chat_id: action.chatId,
        text: tryCustom ? action.text : stripTgEmojiTags(action.text),
        parse_mode: action.parseMode ?? 'HTML',
        reply_to_message_id: action.replyToMessageId,
        reply_markup: buildTelegramReplyMarkup(action.replyMarkup, tryCustom),
      });
      if (
        !msgRes.ok &&
        tryCustom &&
        isCustomEmojiError(msgRes.error) &&
        hasCustomEmojiPayload(action.text, action.replyMarkup)
      ) {
        markCustomEmojiRejected(msgRes.error);
        msgRes = await callTelegramApiWithResult<{ message_id?: number }>(token, 'sendMessage', {
          chat_id: action.chatId,
          text: stripTgEmojiTags(action.text),
          parse_mode: action.parseMode ?? 'HTML',
          reply_to_message_id: action.replyToMessageId,
          reply_markup: buildTelegramReplyMarkup(action.replyMarkup, false),
        });
      }
      if (msgRes.ok) {
        sent = msgRes.result;
      } else {
        lastError = msgRes.error;
      }
    }

    if (action.tradeChannelTrackId && sent?.message_id) {
      recordTradeChannelMessageId(action.tradeChannelTrackId, sent.message_id);
    }
    if (action.campaignTrackTarget && sent?.message_id) {
      recordCampaignTrackedMessage(
        action.campaignTrackTarget.expeditionId,
        action.campaignTrackTarget.role,
        action.chatId,
        sent.message_id,
      );
    }
    if (action.trackPanel && sent?.message_id) {
      registerActivePanel(
        action.chatId,
        sent.message_id,
        action.trackPanel.ownerUserId,
        action.trackPanel.clear,
        sentAsPhoto,
      );
    }
    return sent ? { ok: true } : { ok: false, error: lastError ?? 'sendPhoto failed' };
  } else if (action.type === 'editMessageText' && action.chatId && action.messageId && action.text) {
    const tryCustom = shouldTryCustomEmojis();
    let editRes = await callTelegramApiWithResult(token, 'editMessageText', {
      chat_id: action.chatId,
      message_id: action.messageId,
      text: tryCustom ? action.text : stripTgEmojiTags(action.text),
      parse_mode: action.parseMode ?? 'HTML',
      reply_markup: buildTelegramReplyMarkup(action.replyMarkup, tryCustom),
    });
    if (
      !editRes.ok &&
      tryCustom &&
      isCustomEmojiError(editRes.error) &&
      hasCustomEmojiPayload(action.text, action.replyMarkup)
    ) {
      markCustomEmojiRejected(editRes.error);
      editRes = await callTelegramApiWithResult(token, 'editMessageText', {
        chat_id: action.chatId,
        message_id: action.messageId,
        text: stripTgEmojiTags(action.text),
        parse_mode: action.parseMode ?? 'HTML',
        reply_markup: buildTelegramReplyMarkup(action.replyMarkup, false),
      });
    }
    if (!editRes.ok && !/message is not modified/i.test(editRes.error)) {
      return { ok: false, error: editRes.error };
    }
  } else if (action.type === 'editMessageCaption' && action.chatId && action.messageId) {
    const tryCustom = shouldTryCustomEmojis();
    let editCapRes = await callTelegramApiWithResult(token, 'editMessageCaption', {
      chat_id: action.chatId,
      message_id: action.messageId,
      caption: tryCustom ? action.text : (action.text ? stripTgEmojiTags(action.text) : action.text),
      parse_mode: action.parseMode ?? 'HTML',
      reply_markup: buildTelegramReplyMarkup(action.replyMarkup, tryCustom),
    });
    if (
      !editCapRes.ok &&
      tryCustom &&
      isCustomEmojiError(editCapRes.error) &&
      hasCustomEmojiPayload(action.text, action.replyMarkup)
    ) {
      markCustomEmojiRejected(editCapRes.error);
      editCapRes = await callTelegramApiWithResult(token, 'editMessageCaption', {
        chat_id: action.chatId,
        message_id: action.messageId,
        caption: action.text ? stripTgEmojiTags(action.text) : action.text,
        parse_mode: action.parseMode ?? 'HTML',
        reply_markup: buildTelegramReplyMarkup(action.replyMarkup, false),
      });
    }
    if (!editCapRes.ok && !/message is not modified/i.test(editCapRes.error)) {
      return { ok: false, error: editCapRes.error };
    }
  } else if (action.type === 'deleteMessage' && action.chatId && action.messageId) {
    await callTelegramApi(token, 'deleteMessage', {
      chat_id: action.chatId,
      message_id: action.messageId,
    });
  } else if (action.type === 'answerCallbackQuery' && action.callbackQueryId) {
    await callTelegramApi(token, 'answerCallbackQuery', {
      callback_query_id: action.callbackQueryId,
      text: action.text,
      show_alert: action.showAlert ?? false,
    });
  } else if (action.type === 'setChatTitle' && action.chatId) {
    try {
      let targetTitle = action.text?.trim() || '';
      if (!targetTitle && action.statusEmoji) {
        const chatInfo = await callTelegramApi<{ title?: string }>(token, 'getChat', {
          chat_id: action.chatId,
        });
        const liveTitle = chatInfo?.title?.trim() || '';
        const cleaned = liveTitle.replace(/^\s*(?:[🟠🟢🔴🟡⚪️🟣🔵⚫️🟤]\s*)+/u, '').trim() || 'گروه کشور';
        targetTitle = `${action.statusEmoji} ${cleaned}`.slice(0, 128);
      }
      if (targetTitle) {
        await callTelegramApi(token, 'setChatTitle', {
          chat_id: action.chatId,
          title: targetTitle.slice(0, 128),
        });
        const dbNow = loadDatabase();
        const linked = dbNow.countries.find((c) => String(c.groupId) === String(action.chatId));
        if (linked && linked.groupTitle !== targetTitle.slice(0, 128)) {
          linked.groupTitle = targetTitle.slice(0, 128);
          scheduleDatabaseFlush(dbNow);
        }
      }
    } catch {
      // Safely ignore missing Telegram permissions or failed title updates
    }
  } else if (action.type === 'sendDocument' && action.chatId && action.documentContent && action.documentFilename) {
    const form = new FormData();
    form.append('chat_id', String(action.chatId));
    if (action.text) {
      form.append('caption', action.text);
      if (action.parseMode) form.append('parse_mode', action.parseMode);
    }
    const lowerName = action.documentFilename.toLowerCase();
    const mimeType = lowerName.endsWith('.html')
      ? 'text/html; charset=utf-8'
      : lowerName.endsWith('.txt')
        ? 'text/plain; charset=utf-8'
        : 'application/json; charset=utf-8';
    const blob = new Blob([action.documentContent], { type: mimeType });
    form.append('document', blob, action.documentFilename);
    await fetch(`https://api.telegram.org/bot${token}/sendDocument`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
  }
  return { ok: true };
}

export interface WeeklyUpgradeDeliveryTransport {
  verifyPermission: (
    groupId: number,
  ) => Promise<{ ok: true; title?: string } | { ok: false; error: string }>;
  sendMessage: (
    chatId: number | string,
    text: string,
    parseMode?: 'HTML',
    replyMarkup?: BotAction['replyMarkup'],
  ) => Promise<{ ok: true; messageId?: number } | { ok: false; error: string }>;
  retryDelayMs?: number;
  maxTransientRetries?: number;
}

export function isTransientTelegramError(error: string): boolean {
  return /429|too many requests|retry after|502|503|504|bad gateway|service unavailable|gateway timeout|timeout|etimedout|econnreset|eai_again|fetch failed|network|socket/i.test(
    error,
  );
}

function createLiveWeeklyTransport(token: string): WeeklyUpgradeDeliveryTransport {
  return {
    verifyPermission: (groupId) => verifyBotGroupSendPermission(token, groupId),
    sendMessage: async (chatId, text, parseMode, replyMarkup) => {
      const res = await callTelegramApiWithResult<{ message_id?: number }>(token, 'sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: parseMode ?? 'HTML',
        reply_markup: replyMarkup ? { inline_keyboard: replyMarkup } : undefined,
      });
      if (!res.ok) return { ok: false, error: res.error };
      return { ok: true, messageId: res.result?.message_id };
    },
    retryDelayMs: 600,
    maxTransientRetries: 2,
  };
}

async function deliverSingleWeeklyUpgradeNotification(
  action: BotAction,
  transport: WeeklyUpgradeDeliveryTransport,
): Promise<{ ok: boolean; skippedAlreadySent?: boolean; messageId?: number; error?: string; attempts: number }> {
  const meta = action.weeklyUpgradeDelivery!;
  const maxRetries = Math.max(0, transport.maxTransientRetries ?? 2);
  const retryDelayMs = Math.max(0, transport.retryDelayMs ?? 600);

  // Never repeat an already-delivered notification
  const checkDb = loadDatabase();
  const existingRec = (checkDb.weeklyProductionLogs ?? []).find((r) => r.id === meta.recordId);
  const existingEntry = existingRec?.notificationDeliveries?.find((d) => d.countryId === meta.countryId);
  if (existingEntry?.status === 'sent') {
    return { ok: true, skippedAlreadySent: true, messageId: existingEntry.messageId, attempts: 0 };
  }

  let attempts = 0;
  let lastError = 'خطای نامشخص ارسال';

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    attempts += 1;

    // Step 1: Verify bot is a member of the target group and has send permission
    const perm = await transport.verifyPermission(meta.groupId);
    if (!perm.ok) {
      lastError = perm.error;
      if (attempt < maxRetries && isTransientTelegramError(lastError)) {
        if (retryDelayMs > 0) await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
        continue;
      }
      console.error(
        `[WeeklyUpgrade Delivery] FAILED country="${meta.countryName}" groupId=${meta.groupId} error="${lastError}"`,
      );
      return { ok: false, error: lastError, attempts };
    }

    // Step 2: Send the country-specific report to the country's connected group
    const sent = await transport.sendMessage(meta.groupId, action.text || '', action.parseMode ?? 'HTML');
    if (sent.ok) {
      return { ok: true, messageId: sent.messageId, attempts };
    }

    lastError = sent.error;
    if (attempt < maxRetries && isTransientTelegramError(lastError)) {
      console.warn(
        `[WeeklyUpgrade Delivery] Transient failure (attempt ${attempts}/${maxRetries + 1}) country="${meta.countryName}" groupId=${meta.groupId} error="${lastError}" — retrying...`,
      );
      if (retryDelayMs > 0) await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
      continue;
    }

    console.error(
      `[WeeklyUpgrade Delivery] FAILED country="${meta.countryName}" groupId=${meta.groupId} error="${lastError}"`,
    );
    return { ok: false, error: lastError, attempts };
  }

  console.error(
    `[WeeklyUpgrade Delivery] FAILED country="${meta.countryName}" groupId=${meta.groupId} error="${lastError}"`,
  );
  return { ok: false, error: lastError, attempts };
}

export async function processWeeklyUpgradeDeliveries(
  token: string,
  weeklyActions: BotAction[],
  transportOverride?: WeeklyUpgradeDeliveryTransport,
): Promise<{
  recordId: string;
  sentCount: number;
  failedCount: number;
  skippedAlreadySentCount: number;
  failedDetails: Array<{ countryId: string; countryName: string; groupId: number; error: string }>;
}[]> {
  if (weeklyActions.length === 0) return [];
  const transport = transportOverride ?? createLiveWeeklyTransport(token);

  const perRecordOutcomes = new Map<
    string,
    {
      summaryTarget?: BotAction['weeklyUpgradeSummaryTarget'];
      results: Array<{
        countryId: string;
        countryName: string;
        groupId: number;
        ok: boolean;
        skippedAlreadySent?: boolean;
        messageId?: number;
        error?: string;
        attempts: number;
        attemptedAt: string;
      }>;
    }
  >();

  // Deliver to every connected country group concurrently & independently so one failure never blocks others
  await Promise.all(
    weeklyActions.map(async (act) => {
      const meta = act.weeklyUpgradeDelivery!;
      const outcome = await deliverSingleWeeklyUpgradeNotification(act, transport);
      let bucket = perRecordOutcomes.get(meta.recordId);
      if (!bucket) {
        bucket = { results: [] };
        perRecordOutcomes.set(meta.recordId, bucket);
      }
      if (act.weeklyUpgradeSummaryTarget) {
        bucket.summaryTarget = act.weeklyUpgradeSummaryTarget;
      }
      bucket.results.push({
        countryId: meta.countryId,
        countryName: meta.countryName,
        groupId: meta.groupId,
        ok: outcome.ok,
        skippedAlreadySent: outcome.skippedAlreadySent,
        messageId: outcome.messageId,
        error: outcome.error,
        attempts: outcome.attempts,
        attemptedAt: new Date().toISOString(),
      });
    }),
  );

  // Persist per-country delivery statuses to DB without touching resources or cooldown
  const db = loadDatabase();
  let changed = false;
  const summaries: Array<{
    recordId: string;
    sentCount: number;
    failedCount: number;
    skippedAlreadySentCount: number;
    failedDetails: Array<{ countryId: string; countryName: string; groupId: number; error: string }>;
  }> = [];

  for (const [recordId, bucket] of perRecordOutcomes.entries()) {
    const rec = (db.weeklyProductionLogs ?? []).find((r) => r.id === recordId);
    if (rec) {
      if (!Array.isArray(rec.notificationDeliveries)) rec.notificationDeliveries = [];
      for (const r of bucket.results) {
        if (r.skippedAlreadySent) continue;
        const entry = rec.notificationDeliveries.find((d) => d.countryId === r.countryId);
        if (entry) {
          entry.attempts = (entry.attempts ?? 0) + r.attempts;
          entry.lastAttemptAt = r.attemptedAt;
          if (r.ok) {
            entry.status = 'sent';
            entry.deliveredAt = r.attemptedAt;
            entry.messageId = r.messageId;
            entry.error = undefined;
          } else {
            entry.status = 'failed';
            entry.error = r.error || 'خطای نامشخص ارسال';
          }
          changed = true;
        }
      }
    }

    const allDeliveries = rec?.notificationDeliveries ?? [];
    const sentCount = allDeliveries.filter((d) => d.status === 'sent').length;
    const failedDeliveries = allDeliveries.filter((d) => d.status !== 'sent');
    const skippedAlreadySentCount = bucket.results.filter((r) => r.skippedAlreadySent).length;
    const failedDetails = failedDeliveries.map((d) => ({
      countryId: d.countryId,
      countryName: d.countryName,
      groupId: d.groupId,
      error: d.error || 'ارسال نشده',
    }));

    summaries.push({
      recordId,
      sentCount,
      failedCount: failedDetails.length,
      skippedAlreadySentCount,
      failedDetails,
    });

    if (bucket.summaryTarget) {
      const failLines =
        failedDetails.length > 0
          ? failedDetails.map(
              (f) => `• ❌ <b>${escHtmlTg(f.countryName)}</b> (<code>${f.groupId}</code>): ${escHtmlTg(f.error)}`,
            )
          : ['• ✅ گزارش اختصاصی تمام گروه‌های متصل با موفقیت تحویل داده شد.'];
      const retryMarkup =
        failedDetails.length > 0
          ? [[{ text: '🔄 تلاش مجدد ارسال اعلان‌های ناموفق', callback_data: `own:weekly_retry:${recordId}` }]]
          : undefined;
      const summaryHtml = [
        '📨 <b>وضعیت تحویل اعلان آپ هفتگی به گروه‌های کشورها</b>',
        '━━━━━━━━━━━━━━━━━━━━',
        `✅ <b>تحویل موفق:</b> <b>${sentCount}</b> گروه`,
        `❌ <b>تحویل ناموفق:</b> <b>${failedDetails.length}</b> گروه`,
        ...failLines,
      ].join('\n');
      // Technical delivery status report MUST ONLY be sent to Owner private Telegram chats (never to country groups, admins, leaders, or users)
      const ownerChatIds = Array.from(
        new Set(getOwnerIds().filter((id) => Number.isFinite(id) && id > 0)),
      );
      for (const ownerChatId of ownerChatIds) {
        await transport.sendMessage(ownerChatId, summaryHtml, 'HTML', retryMarkup);
      }
    }
  }

  if (changed) {
    saveDatabase(db);
  }
  return summaries;
}

export async function retryFailedWeeklyUpgradeNotifications(
  recordId: string,
  actorUserId: number,
  triggerChatId?: number | string,
  transportOverride?: WeeklyUpgradeDeliveryTransport,
): Promise<
  | {
      ok: true;
      sentCount: number;
      failedCount: number;
      failedDetails: Array<{ countryId: string; countryName: string; groupId: number; error: string }>;
    }
  | { ok: false; error: string }
> {
  const db = loadDatabase();
  const record = (db.weeklyProductionLogs ?? []).find((r) => r.id === recordId);
  if (!record) {
    return { ok: false, error: 'رکورد آپ هفتگی یافت نشد.' };
  }
  const retryActions = buildWeeklyNotificationDeliveryActions(
    record,
    triggerChatId ?? record.chatId,
    actorUserId,
  );
  if (retryActions.length === 0) {
    const sentCount = (record.notificationDeliveries ?? []).filter((d) => d.status === 'sent').length;
    return { ok: true, sentCount, failedCount: 0, failedDetails: [] };
  }
  const token = getTelegramBotToken();
  if (!token && !transportOverride) {
    return { ok: false, error: 'توکن ربات تلگرام تنظیم نشده است.' };
  }
  const [summary] = await processWeeklyUpgradeDeliveries(token, retryActions, transportOverride);
  return {
    ok: true,
    sentCount: summary?.sentCount ?? 0,
    failedCount: summary?.failedCount ?? 0,
    failedDetails: summary?.failedDetails ?? [],
  };
}

export async function dispatchTelegramActions(
  token: string,
  actions: BotAction[],
  originChatId?: number | string,
): Promise<void> {
  if (actions.length === 0) return;
  const dbSettings = loadDatabase().settings;
  setCustomEmojiMap(
    dbSettings.customEmojiMap ?? {},
    dbSettings.customEmojiButtonsEnabled ?? true,
    dbSettings.customEmojisEnabled ?? false,
  );
  const formattedActions = formatBotActionsVisuals(actions);
  const answerActions = formattedActions.filter((a) => a.type === 'answerCallbackQuery');
  const weeklyDeliveryActions = formattedActions.filter((a) => Boolean(a.weeklyUpgradeDelivery));
  const otherActions = formattedActions.filter(
    (a) => a.type !== 'answerCallbackQuery' && !a.weeklyUpgradeDelivery,
  );
  const broadcastStats = new Map<
    string,
    {
      succeeded: string[];
      failed: Array<{ countryId: string; countryName: string; chatId: number; error: string }>;
    }
  >();

  const dispatchBatch = async (subset: BotAction[]) => {
    if (subset.length === 0) return;
    // Group notifications/edits by chatId so per-chat message ordering stays intact while distinct chats dispatch concurrently
    const byChat = new Map<string, BotAction[]>();
    for (const act of subset) {
      const key = String(act.chatId ?? 'global');
      const list = byChat.get(key);
      if (list) list.push(act);
      else byChat.set(key, [act]);
    }
    await Promise.all(
      Array.from(byChat.values()).map(async (chatActions) => {
        for (const act of chatActions) {
          const outcome = await executeSingleTelegramAction(token, act);
          if (!outcome.ok && !act.broadcastDelivery) {
            console.warn(
              `[Telegram Dispatch] ${act.type} to ${String(act.chatId ?? 'unknown')} failed: ${outcome.error || 'Delivery failed'}`,
            );
          }
          if (act.broadcastDelivery) {
            const { broadcastId, countryId, countryName } = act.broadcastDelivery;
            let entry = broadcastStats.get(broadcastId);
            if (!entry) {
              entry = { succeeded: [], failed: [] };
              broadcastStats.set(broadcastId, entry);
            }
            if (outcome.ok) {
              entry.succeeded.push(countryName);
            } else {
              entry.failed.push({
                countryId,
                countryName,
                chatId: Number(act.chatId ?? 0),
                error: outcome.error || 'Delivery failed',
              });
            }
          }
        }
      }),
    );
  };

  const hasSyncSummary =
    weeklyDeliveryActions.length > 0 || otherActions.some((a) => Boolean(a.broadcastSummaryTarget));
  if (!hasSyncSummary && originChatId !== undefined) {
    const originKey = String(originChatId);
    const sameChatActions = otherActions.filter((a) => String(a.chatId ?? originKey) === originKey);
    const crossChatActions = otherActions.filter((a) => String(a.chatId ?? originKey) !== originKey);
    if (crossChatActions.length > 0) {
      void dispatchBatch(crossChatActions).catch((err) => {
        console.warn('[Telegram Cross-Chat Dispatch] error:', err);
      });
    }
    await Promise.all([
      ...answerActions.map((act) => executeSingleTelegramAction(token, act)),
      dispatchBatch(sameChatActions),
    ]);
    return;
  }

  await Promise.all([
    ...answerActions.map((act) => executeSingleTelegramAction(token, act)),
    dispatchBatch(otherActions),
    weeklyDeliveryActions.length > 0
      ? processWeeklyUpgradeDeliveries(token, weeklyDeliveryActions)
      : Promise.resolve([]),
  ]);

  // Finalize per-group delivery summary & report back to Owner
  const summaryTargets = otherActions.filter((a) => a.broadcastSummaryTarget);
  if (summaryTargets.length > 0) {
    const db = loadDatabase();
    let changed = false;
    for (const targetAct of summaryTargets) {
      const meta = targetAct.broadcastSummaryTarget!;
      const stats = broadcastStats.get(meta.broadcastId);
      if (!stats) continue;
      const rec = db.broadcasts.find((b) => b.id === meta.broadcastId);
      if (rec) {
        rec.sentToGroups = stats.succeeded.length;
        rec.failedCount = stats.failed.length;
        rec.deliveredGroupNames = stats.succeeded;
        rec.failedGroups = stats.failed;
        changed = true;
      }
      const failLines =
        stats.failed.length > 0
          ? stats.failed.map((f) => `• ❌ ${f.countryName} (<code>${f.chatId}</code>): ${f.error}`)
          : ['• ✅ هیچ خطایی رخ نداد.'];
      await callTelegramApi(token, 'sendMessage', {
        chat_id: meta.ownerChatId,
        parse_mode: 'HTML',
        text: [
          '📊 <b>گزارش نهایی ارسال پیام همگانی (گروه‌های کشورها)</b>',
          '━━━━━━━━━━━━━━━━━━━━',
          `✅ <b>موفق (${stats.succeeded.length}):</b> ${stats.succeeded.length > 0 ? stats.succeeded.join('، ') : 'ندارد'}`,
          `❌ <b>ناموفق (${stats.failed.length}):</b>`,
          ...failLines,
        ].join('\n'),
      });
    }
    if (changed) saveDatabase(db);
  }
}

export async function sendAutoBackupToOwners(filename: string, jsonContent: string): Promise<void> {
  const token = getTelegramBotToken();
  if (!token) return;
  const ownerIds = getOwnerIds();
  for (const ownerId of ownerIds) {
    await dispatchTelegramActions(token, [
      {
        type: 'sendDocument',
        chatId: ownerId,
        documentFilename: filename,
        documentContent: jsonContent,
        text: `🕛 بک‌آپ خودکار شبانه (ساعت 00:00)\n📁 ${filename}\n✅ تمام اطلاعات و اعداد با موفقیت ذخیره شدند.`,
      },
    ]);
  }
}

let pollingActive = false;
let pollingGen = 0;
let pollingAbort: AbortController | null = null;
let lastPollError: string | null = null;

export function getTelegramRunnerStatus(): {
  configured: boolean;
  maskedToken: string | null;
  pollingActive: boolean;
  botUsername: string | null;
  lastError: string | null;
} {
  return {
    configured: Boolean(getTelegramBotToken()),
    maskedToken: getMaskedTelegramBotToken(),
    pollingActive,
    botUsername: getLiveBotUsername(),
    lastError: lastPollError,
  };
}

export async function updateTelegramBotTokenAndRestart(newToken: string): Promise<{
  ok: boolean;
  botUsername?: string | null;
  error?: string;
}> {
  const clean = newToken.trim();
  if (!clean) {
    pollingGen += 1;
    pollingActive = false;
    pollingAbort?.abort();
    pollingAbort = null;
    setTelegramBotToken('');
    setLiveBotUsername(null);
    lastPollError = null;
    return { ok: true, botUsername: null };
  }

  // Validate token format lightly before calling Telegram API
  if (!/^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(clean)) {
    return {
      ok: false,
      error: 'فرمت توکن API ربات معتبر نیست (باید شبیه 123456789:ABC... باشد).',
    };
  }

  // Verify token directly against Telegram getMe
  try {
    const res = await fetch(`https://api.telegram.org/bot${clean}/getMe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = (await res.json()) as TelegramApiResponse<{ username?: string }>;
    if (!data.ok) {
      return {
        ok: false,
        error: `توکن توسط تلگرام رد شد: ${data.description || 'Unauthorized'}`,
      };
    }

    // Stop previous runner cleanly
    pollingGen += 1;
    pollingActive = false;
    pollingAbort?.abort();
    pollingAbort = null;

    setTelegramBotToken(clean);
    setLiveBotUsername(data.result?.username ?? null);
    lastPollError = null;

    startTelegramBotRunner();
    return { ok: true, botUsername: getLiveBotUsername() };
  } catch (err) {
    return {
      ok: false,
      error: `خطا در ارتباط با API تلگرام: ${err instanceof Error ? err.message : 'Network error'}`,
    };
  }
}

export function startTelegramBotRunner(): void {
  const token = getTelegramBotToken();
  if (!token) {
    pollingActive = false;
    console.log('[Telegram] TELEGRAM_BOT_TOKEN not set; running in Web Console + Simulator mode.');
    return;
  }

  if (pollingActive) return;
  pollingGen += 1;
  const myGen = pollingGen;
  const controller = new AbortController();
  pollingAbort = controller;
  pollingActive = true;

  void (async () => {
    const me = await callTelegramApi<{ username?: string }>(token, 'getMe', {});
    if (myGen !== pollingGen) return;
    if (me?.username) {
      setLiveBotUsername(me.username);
      console.log(`[Telegram] Connected live as @${me.username}`);
    }

    let offset = 0;
    const perChatQueue = new Map<string, Promise<void>>();
    const enqueueChatWork = (chatKey: string, job: () => Promise<void>) => {
      const prev = perChatQueue.get(chatKey) ?? Promise.resolve();
      const next = prev
        .then(job)
        .catch((err) => {
          console.warn('[Telegram Update Dispatch] error:', err);
        })
        .finally(() => {
          if (perChatQueue.get(chatKey) === next) {
            perChatQueue.delete(chatKey);
          }
        });
      perChatQueue.set(chatKey, next);
    };
    while (pollingActive && myGen === pollingGen) {
      const pollAbort = new AbortController();
      const onRunnerAbort = () => pollAbort.abort();
      controller.signal.addEventListener('abort', onRunnerAbort, { once: true });
      const pollTimer = setTimeout(() => pollAbort.abort(new Error('getUpdates timeout')), 35_000);
      try {
        const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            offset,
            timeout: 25,
            allowed_updates: ['message', 'callback_query'],
          }),
          signal: pollAbort.signal,
        });
        const data = (await res.json()) as TelegramApiResponse<TelegramUpdate[]>;
        if (myGen !== pollingGen) break;
        if (!data.ok) {
          lastPollError = data.description || 'getUpdates failed';
          await new Promise((r) => setTimeout(r, 4000));
          continue;
        }
        const updates = data.result;
        lastPollError = null;
        if (Array.isArray(updates)) {
          for (const upd of updates) {
            if (myGen !== pollingGen) break;
            offset = upd.update_id + 1;
            if (upd.message) {
              const msg = upd.message;
              const pollReceivedAtMs = Date.now();
              const chatKey = msg.from ? `${msg.chat.id}:${msg.from.id}` : String(msg.chat.id);
              enqueueChatWork(chatKey, async () => {
                const incoming: IncomingTelegramMessage = { ...msg };
                const dbSnap = loadDatabase();
                const isPrivateChat = msg.chat.type === 'private';
                const sess = msg.from ? dbSnap.sessions[`${msg.chat.id}:${msg.from.id}`] : undefined;
                const rawTxt = (msg.text || '').trim();
                const lowerTxt = rawTxt.toLowerCase();

                // Owner PV /ping real-time latency diagnostics (for host & Telegram API measurement)
                if (
                  isPrivateChat &&
                  msg.from &&
                  isOwner(msg.from.id) &&
                  (/^[\\/]?ping(?:@[a-z0-9_]+)?$/i.test(rawTxt) || rawTxt === 'پینگ')
                ) {
                  const queueWaitMs = Math.max(0, Date.now() - pollReceivedAtMs);
                  const elStart = performance.now();
                  await new Promise((r) => setTimeout(r, 0));
                  const eventLoopLagMs = Math.max(0, +(performance.now() - elStart).toFixed(1));

                  const dbStart = performance.now();
                  loadDatabase();
                  const dbReadMs = Math.max(0.1, +(performance.now() - dbStart).toFixed(2));

                  const getMeStart = performance.now();
                  const getMeRes = await callTelegramApiWithResult<{ username?: string }>(token, 'getMe', {});
                  const getMeMs = Math.round(performance.now() - getMeStart);

                  const inboundApproxMs =
                    typeof msg.date === 'number' && msg.date > 0
                      ? Math.max(0, Math.round(pollReceivedAtMs - msg.date * 1000))
                      : null;

                  const sendStart = performance.now();
                  const probeMsg = await callTelegramApiWithResult<{ message_id?: number }>(token, 'sendMessage', {
                    chat_id: msg.chat.id,
                    reply_to_message_id: msg.message_id,
                    parse_mode: 'HTML',
                    text: '🏓 <b>در حال اندازه‌گیری تاخیر و پینگ سرور تا تلگرام...</b>',
                  });
                  const sendApiMs = Math.round(performance.now() - sendStart);

                  const maxApiMs = Math.max(getMeMs, sendApiMs);
                  const healthBadge =
                    !getMeRes.ok
                      ? '🔴 خطا در ارتباط با API تلگرام'
                      : maxApiMs <= 250
                        ? '🟢 عالی (ارتباط سرور و تلگرام سریع است)'
                        : maxApiMs <= 700
                          ? '🟡 متوسط (کمی تاخیر شبکه بین هاست و تلگرام وجود دارد)'
                          : '🔴 کند (تاخیر بالا بین هاست و api.telegram.org)';

                  const upSec = Math.floor(process.uptime());
                  const uh = Math.floor(upSec / 3600);
                  const um = Math.floor((upSec % 3600) / 60);
                  const us = upSec % 60;
                  const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

                  const reportLines = [
                    '🏓 <b>گزارش تست پینگ و تاخیر ربات (Pong!)</b>',
                    '━━━━━━━━━━━━━━━━━━━━',
                    `📡 <b>پینگ API تلگرام (<code>getMe</code>):</b> <code>${getMeMs} ms</code>`,
                    `📤 <b>تاخیر ارسال پیام (<code>sendMessage</code>):</b> <code>${sendApiMs} ms</code>`,
                    ...(inboundApproxMs !== null
                      ? [`📥 <b>تاخیر دریافت پیام تا سرور:</b> <code>${inboundApproxMs} ms</code> <i>(دقت ۱ ثانیه‌ای تلگرام)</i>`]
                      : []),
                    `⚙️ <b>خواندن دیتابیس و موتور:</b> <code>${dbReadMs} ms</code>`,
                    `⏳ <b>انتظار صف داخلی / Event Loop:</b> <code>${queueWaitMs} ms</code> / <code>${eventLoopLagMs} ms</code>`,
                    '━━━━━━━━━━━━━━━━━━━━',
                    `⏱ <b>Uptime سرور:</b> <code>${uh}h ${um}m ${us}s</code>`,
                    `💾 <b>مصرف RAM:</b> <code>${rssMb} MB</code>`,
                    `🌐 <b>خطای اخیر Polling:</b> <code>${lastPollError ? escHtmlTg(lastPollError) : 'ندارد ✅'}</code>`,
                    `📊 <b>وضعیت کلی:</b> <b>${healthBadge}</b>`,
                  ];

                  if (probeMsg.ok && probeMsg.result?.message_id) {
                    await callTelegramApiWithResult(token, 'editMessageText', {
                      chat_id: msg.chat.id,
                      message_id: probeMsg.result.message_id,
                      parse_mode: 'HTML',
                      text: reportLines.join('\n'),
                    });
                  }
                  return;
                }
                const needsChannelPreCheck =
                  isPrivateChat ||
                  Boolean(sess) ||
                  /^[\\/]?setleader(?:@[a-z0-9_]+)?(?:\s+(.+))?$/i.test(rawTxt) ||
                  lowerTxt === 'منو' ||
                  lowerTxt === 'پنل' ||
                  /^[\\/]?(?:menu|panel)(?:@[a-z0-9_]+)?$/i.test(rawTxt);
                const needsDocDownload = isPrivateChat || Boolean(sess);

                if (needsChannelPreCheck && msg.from && !msg.from.is_bot && msg.from.id !== 1087968824) {
                  if (!isFreshChannelVerified(msg.from.id)) {
                    const mandatoryCh = getMandatoryChannelId(dbSnap);
                    incoming.isChannelMember = await checkChannelMembership(token, mandatoryCh, msg.from.id);
                  }
                }
                if (needsDocDownload && msg.document?.file_id) {
                  incoming.documentName = msg.document.file_name;
                  const docMime = (msg.document.mime_type || '').toLowerCase();
                  const docName = (msg.document.file_name || '').toLowerCase();
                  const imgExtMatch = /\.(jpeg|jpg|png|webp)$/i.exec(docName);
                  if (docMime.startsWith('image/') || imgExtMatch) {
                    const ext =
                      docMime.includes('png') || imgExtMatch?.[1]?.toLowerCase() === 'png'
                        ? 'png'
                        : docMime.includes('webp') || imgExtMatch?.[1]?.toLowerCase() === 'webp'
                          ? 'webp'
                          : 'jpg';
                    const localAsset = await downloadTelegramImageAsLocalTradeMedia(
                      token,
                      msg.document.file_id,
                      ext,
                    );
                    if (localAsset) {
                      incoming.photoFileId = localAsset;
                    }
                  } else {
                    incoming.documentContent = await fetchTelegramDocumentText(token, msg.document.file_id);
                  }
                }
                if (Array.isArray(msg.photo) && msg.photo.length > 0) {
                  const largest = msg.photo[msg.photo.length - 1];
                  incoming.photoFileId = largest.file_id;
                }
                if (msg.from && msg.text && sess?.action === 'awaiting_main_group_id') {
                  const parsed = parseGroupAndTopicInput(msg.text);
                  if (parsed) {
                    const check = await verifyBotGroupSendPermission(token, parsed.chatId);
                    incoming.verifiedMainGroupCheck = {
                      groupId: parsed.chatId,
                      resolvedGroupId: check.ok ? check.resolvedChatId : undefined,
                      ok: check.ok,
                      error: check.ok ? undefined : check.error,
                    };
                  }
                }
                const actions = processIncomingMessage(incoming);
                await dispatchTelegramActions(token, actions, msg.chat.id);
              });
            } else if (upd.callback_query) {
              const cq = upd.callback_query;
              const originChat = cq.message?.chat?.id ?? cq.from.id;
              const chatKey = `${originChat}:${cq.from.id}`;
              enqueueChatWork(chatKey, async () => {
                let fromIsChannelAdmin: boolean | undefined;
                if (
                  cq.data?.startsWith('stmt:del:') &&
                  cq.message?.chat?.id !== undefined
                ) {
                  const msgChatId = cq.message.chat.id;
                  const actorId = cq.from.id;
                  if (
                    actorId === msgChatId ||
                    actorId === 1087968824 ||
                    cq.from.username === 'Channel_Bot'
                  ) {
                    fromIsChannelAdmin = true;
                  } else {
                    const member = await callTelegramApi<{ status?: string }>(token, 'getChatMember', {
                      chat_id: msgChatId,
                      user_id: actorId,
                    });
                    fromIsChannelAdmin =
                      member?.status === 'creator' || member?.status === 'administrator';
                  }
                }

                let isChannelMember: boolean | undefined;
                const isVerifyClick = cq.data === 'auth:verify';
                const isAnonBot = cq.from.is_bot || cq.from.id === 1087968824 || cq.from.username === 'Channel_Bot';
                if (!isAnonBot && (isVerifyClick || !isFreshChannelVerified(cq.from.id))) {
                  const dbSnap = loadDatabase();
                  const mandatoryCh = getMandatoryChannelId(dbSnap);
                  isChannelMember = await checkChannelMembership(token, mandatoryCh, cq.from.id, {
                    bypassCache: isVerifyClick,
                  });
                }

                const normalizedQuery: IncomingCallbackQuery = {
                  ...cq,
                  fromIsChannelAdmin,
                  isChannelMember,
                  message: cq.message
                    ? {
                        ...cq.message,
                        hasPhoto: Boolean(
                          Array.isArray(cq.message.photo) && cq.message.photo.length > 0,
                        ),
                      }
                    : undefined,
                };
                const actions = processCallbackQuery(normalizedQuery);
                await dispatchTelegramActions(token, actions, originChat);
              });
            }
          }
        }
      } catch (err) {
        if (myGen !== pollingGen) break;
        lastPollError = err instanceof Error ? err.message : 'Polling error';
        const isPollTimeout =
          err instanceof Error &&
          (err.name === 'AbortError' || /getUpdates timeout|aborted/i.test(err.message));
        await new Promise((r) => setTimeout(r, isPollTimeout ? 500 : 3000));
      } finally {
        clearTimeout(pollTimer);
        controller.signal.removeEventListener('abort', onRunnerAbort);
      }
    }
  })();
}
