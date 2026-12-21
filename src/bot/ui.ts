import type { BotAction } from './types.ts';

export const UI_EMOJI = {
  // Roles & Identity
  owner: '👑',
  leader: '👑',
  admin: '🛡',
  user: '👤',
  country: '🏛',
  globe: '🌍',
  city: '🏙',

  // Categories & Actions
  assets: '💰',
  upgrade: '📈',
  role: '📊',
  market: '🏛',
  rates: '💹',
  trade: '🤝',
  missile: '🚀',
  war: '⚔️',
  base: '🏗',
  colony: '🏴',
  shop: '💎',
  statement: '📰',
  settings: '⚙️',
  report: '📋',
  inbox: '📨',

  // Resources
  treasury: '💰',
  diamonds: '💎',
  workforce: '👷',
  gasoline: '⛽️',
  diesel: '🛢',
  steel: '⚙️',
  iron: '⛓',
  uranium: '☢️',
  food: '🌾',

  // Statuses & Navigation
  active: '🟢',
  inactive: '🔴',
  superpower: '🟠',
  success: '✅',
  error: '❌',
  warning: '⚠️',
  locked: '🔒',
  pending: '⏳',
  back: '🔙',
  close: '✖️',
} as const;

export type UiEmojiKey = keyof typeof UI_EMOJI;

export interface UiEmojiCatalogItem {
  emoji: string;
  label: string;
}

export const UI_EMOJI_CATALOG: readonly UiEmojiCatalogItem[] = [
  // Primary Bot Icons (Page 1)
  { emoji: '👑', label: 'مالک / رهبر' },
  { emoji: '🛡', label: 'ادمین / دفاع' },
  { emoji: '⚔️', label: 'لشکرکشی / جنگ' },
  { emoji: '🚀', label: 'موشک' },
  { emoji: '💰', label: 'خزانه / دارایی' },
  { emoji: '💎', label: 'الماس / شاپ' },
  { emoji: '🏛', label: 'کشور / بازار آزاد' },
  { emoji: '🌍', label: 'جهان / کشورها' },
  { emoji: '🏙', label: 'شهر' },
  { emoji: '🏗', label: 'پایگاه نظامی' },
  { emoji: '📈', label: 'ارتقا / سود' },
  { emoji: '📊', label: 'آمار / رول' },
  { emoji: '🤝', label: 'تجارت' },
  { emoji: '⛽️', label: 'بنزین' },
  { emoji: '🛢', label: 'گازوئیل' },
  { emoji: '⛓', label: 'آهن' },
  { emoji: '☢️', label: 'اورانیوم / هسته‌ای' },
  { emoji: '🌾', label: 'مواد غذایی' },
  { emoji: '👥', label: 'جمعیت / اعضا' },
  { emoji: '👷', label: 'نیروی کار' },
  { emoji: '✅', label: 'تایید / موفق' },
  { emoji: '❌', label: 'رد / خطا' },
  { emoji: '⛔', label: 'ممنوع / غیرمجاز' },
  { emoji: '⚠️', label: 'هشدار' },
  { emoji: '🔒', label: 'قفل' },

  // Roles, People & Status
  { emoji: '👤', label: 'کاربر' },
  { emoji: '🤖', label: 'ربات' },
  { emoji: '🟢', label: 'روشن / فعال' },
  { emoji: '🔴', label: 'خاموش / نابود' },
  { emoji: '🟠', label: 'ابرقدرت' },
  { emoji: '🟡', label: 'زرد' },
  { emoji: '🟣', label: 'بنفش' },
  { emoji: '🔵', label: 'آبی' },
  { emoji: '⚫️', label: 'سیاه' },
  { emoji: '🟤', label: 'قهوه‌ای' },
  { emoji: '⚪️', label: 'سفید / خاموش' },
  { emoji: '🟩', label: 'نوار سبز' },
  { emoji: '⬜', label: 'انتخاب نشده' },
  { emoji: '☑️', label: 'انتخاب همه' },
  { emoji: '🔓', label: 'باز کردن قفل' },
  { emoji: '🔐', label: 'دسترسی امنیتی' },
  { emoji: '⏳', label: 'در انتظار' },
  { emoji: '⌛️', label: 'زمان‌سنج' },
  { emoji: '🔄', label: 'بروزرسانی / ریست' },
  { emoji: '🔁', label: 'تکرار' },
  { emoji: '✨', label: 'پرمیوم / ویژه' },
  { emoji: '⭐', label: 'ستاره' },
  { emoji: '🌟', label: 'ابرقدرت ویژه' },
  { emoji: '🔰', label: 'آیتم سطح' },
  { emoji: '🎉', label: 'موفقیت / تبریک' },
  { emoji: '💪', label: 'توان رزمی' },
  { emoji: '🏆', label: 'پیروزی / جام' },
  { emoji: '🎖', label: 'نشان نظامی' },
  { emoji: '🥈', label: 'کشور سطح ۲' },
  { emoji: '🚫', label: 'بن / ممنوعیت' },
  { emoji: '✖️', label: 'بستن' },
  { emoji: '❓', label: 'پرسش' },
  { emoji: 'ℹ️', label: 'راهنما / اطلاع' },
  { emoji: '🆘', label: 'کمک فوری' },
  { emoji: '▫️', label: 'بولت لیست' },

  // Places, Economy & Resources
  { emoji: '🌐', label: 'شبکه / وب' },
  { emoji: '🏠', label: 'خانه' },
  { emoji: '🏰', label: 'پایگاه مستقر' },
  { emoji: '🏦', label: 'بانک' },
  { emoji: '🏥', label: 'بهداشت / سلامت' },
  { emoji: '🏭', label: 'کارخانه' },
  { emoji: '🗺', label: 'نقشه / لیست پایگاه' },
  { emoji: '🛣', label: 'مسیر زمینی' },
  { emoji: '🛤', label: 'مسیر تدارکات' },
  { emoji: '🚧', label: 'محدودیت / مسدود' },
  { emoji: '🌊', label: 'دریا / مسیر آبی' },
  { emoji: '🏕', label: 'اردوگاه' },
  { emoji: '💵', label: 'هزینه نقدی' },
  { emoji: '💳', label: 'کارت بانکی' },
  { emoji: '🛒', label: 'فروشگاه' },
  { emoji: '📉', label: 'کاهش / افت' },
  { emoji: '💹', label: 'نرخ منابع' },
  { emoji: '⚖️', label: 'تعادل / بیکاری' },
  { emoji: '📦', label: 'محموله / موجودی' },
  { emoji: '💼', label: 'مدیریت دارایی' },
  { emoji: '🚜', label: 'کشاورزی / غذا' },
  { emoji: '🚚', label: 'انتقال / حمل' },
  { emoji: '🚗', label: 'خودرو' },
  { emoji: '🚙', label: 'خودروی نظامی' },
  { emoji: '🛻', label: 'وانت / تویوتا' },
  { emoji: '🛳', label: 'کشتی تجاری' },
  { emoji: '⛴', label: 'شناور دریایی' },
  { emoji: '🚤', label: 'قایق جنگی' },
  { emoji: '🛫', label: 'تجارت هوایی' },

  // Warfare, Missiles & Defense
  { emoji: '✈️', label: 'جنگنده' },
  { emoji: '🛩️', label: 'بمب‌افکن' },
  { emoji: '🚁', label: 'بالگرد' },
  { emoji: '🛸', label: 'پرنده پنهانکار / B2' },
  { emoji: '🛰', label: 'جنگ الکترونیک / ماهواره' },
  { emoji: '🪖', label: 'پیاده‌نظام' },
  { emoji: '🚢', label: 'ناو جنگی' },
  { emoji: '⚓️', label: 'ناو هواپیمابر / دریایی' },
  { emoji: '💣', label: 'بمب / بمباران' },
  { emoji: '💥', label: 'انفجار / خسارت' },
  { emoji: '🔥', label: 'درگیری فعال / آتش' },
  { emoji: '☣️', label: 'شیمیایی / رادیواکتیو' },
  { emoji: '⚡', label: 'الکترومغناطیس' },
  { emoji: '☄️', label: 'هایپرسونیک / شهاب' },
  { emoji: '🧨', label: 'راکت / توپخانه' },
  { emoji: '🐝', label: 'پهپاد انتحاری' },
  { emoji: '💀', label: 'تلفات / نابودی' },
  { emoji: '🏴', label: 'استعمار' },
  { emoji: '🏳️', label: 'کشور مهاجم' },
  { emoji: '🏁', label: 'پایان نبرد' },
  { emoji: '🎯', label: 'هدف‌گیری' },
  { emoji: '🔬', label: 'تکنولوژی' },
  { emoji: '🛠', label: 'تعمیر / تجهیزات' },
  { emoji: '🎭', label: 'رول کشور' },
  { emoji: '❤️', label: 'رضایت عمومی' },
  { emoji: '💠', label: 'الماس / ویژه' },
  { emoji: '🎲', label: 'شانس / تصادفی' },

  // Navigation, Controls & Reports
  { emoji: '🔙', label: 'بازگشت' },
  { emoji: '⬅️', label: 'قبلی' },
  { emoji: '➡️', label: 'بعدی' },
  { emoji: '⬆️', label: 'ارتقا به سطح بالا' },
  { emoji: '⬇️', label: 'کاهش' },
  { emoji: '◀️', label: 'صفحه قبل' },
  { emoji: '▶️', label: 'صفحه بعد' },
  { emoji: '⏭', label: 'رد کردن' },
  { emoji: '↔', label: 'جابه‌جایی' },
  { emoji: '🔝', label: 'بالا' },
  { emoji: '➕', label: 'افزودن' },
  { emoji: '➖', label: 'کم کردن' },
  { emoji: '🔍', label: 'جستجو / بررسی' },
  { emoji: '🔘', label: 'حالت دکمه' },
  { emoji: '👁', label: 'مشاهده / پیش‌نمایش' },
  { emoji: '🏷', label: 'نام / برچسب' },
  { emoji: '📌', label: 'پین / نکته' },
  { emoji: '📍', label: 'موقعیت / شهر' },
  { emoji: '🔖', label: 'نشانک' },
  { emoji: '🔗', label: 'لینک اتصال' },
  { emoji: '🆔', label: 'آیدی عددی' },
  { emoji: '🔢', label: 'تعداد / عدد' },
  { emoji: '🧮', label: 'محاسبه' },
  { emoji: '💬', label: 'پیام' },
  { emoji: '🔔', label: 'اعلان' },
  { emoji: '🚨', label: 'هشدار فوری / حمله' },
  { emoji: '📢', label: 'اعلامیه / اطلاعیه' },
  { emoji: '📣', label: 'پیام همگانی' },
  { emoji: '📡', label: 'چنل نیوز / رادار' },
  { emoji: '📰', label: 'بیانیه / اخبار' },
  { emoji: '📜', label: 'متن بیانیه' },
  { emoji: '📋', label: 'گزارش / لیست' },
  { emoji: '📝', label: 'ثبت / فرم' },
  { emoji: '📄', label: 'صفحه / سند' },
  { emoji: '📂', label: 'دسته / پوشه باز' },
  { emoji: '📁', label: 'پوشه' },
  { emoji: '📥', label: 'وارد کردن / ورودی' },
  { emoji: '📤', label: 'خروجی / ارسال' },
  { emoji: '📨', label: 'درخواست‌ها' },
  { emoji: '📩', label: 'پیام دریافتی' },
  { emoji: '📭', label: 'صندوق خالی' },
  { emoji: '🧾', label: 'رسید / فیش' },
  { emoji: '🗑', label: 'حذف' },
  { emoji: '✏️', label: 'ویرایش' },
  { emoji: '✍️', label: 'تایپ / تنظیم' },
  { emoji: '🔧', label: 'تنظیم دستی' },
  { emoji: '⚙️', label: 'تنظیمات / فولاد' },
  { emoji: '🔌', label: 'خاموش کردن' },
  { emoji: '💻', label: 'سیستم' },
  { emoji: '🖥', label: 'مهندسی سایبری' },
  { emoji: '⌨️', label: 'ورودی متن' },
  { emoji: '🖼', label: 'تصویر' },
  { emoji: '📸', label: 'عکس / اسکرین‌شات' },
  { emoji: '💾', label: 'بک‌آپ / ذخیره' },
  { emoji: '🎨', label: 'سفارشی' },
  { emoji: '🎛', label: 'منوها و منابع' },
  { emoji: '🧹', label: 'پاکسازی' },
  { emoji: '♻️', label: 'ریست / بازیابی' },
  { emoji: '📅', label: 'تاریخ / تقویم' },
  { emoji: '🗓', label: 'زمان‌بندی' },
  { emoji: '⏰', label: 'تایمر / ساعت' },
  { emoji: '⏱', label: 'مدت زمان' },
  { emoji: '🕒', label: 'ساعت انتظار' },
  { emoji: '🕘', label: 'ساعت برنامه' },
  { emoji: '📞', label: 'پشتیبانی' },
  { emoji: '🎁', label: 'پاداش همگانی' },
];

const DIVIDER_LINE = '──────────────';
const MAX_TELEGRAM_TEXT_LENGTH = 4096;
const MAX_TELEGRAM_CAPTION_LENGTH = 1024;

let customEmojiOverride: Record<string, string> | null = null;
let customEmojiButtonsOverride: boolean | null = null;
let customEmojisGlobalEnabled = false;

function parseCustomEmojiMapFromEnv(): Record<string, string> {
  const raw = process.env.TELEGRAM_CUSTOM_EMOJI_MAP?.trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, string> = {};
    for (const [key, val] of Object.entries(parsed)) {
      const idStr = String(val ?? '').trim();
      if (/^\d{10,24}$/.test(idStr)) {
        const resolvedEmoji = key in UI_EMOJI ? UI_EMOJI[key as UiEmojiKey] : key;
        if (resolvedEmoji) {
          clean[resolvedEmoji] = idStr;
        }
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function setCustomEmojiMap(
  map: Record<string, string> | null,
  buttonsEnabled?: boolean,
  globalEnabled?: boolean,
): void {
  if (typeof buttonsEnabled === 'boolean') {
    customEmojiButtonsOverride = buttonsEnabled;
  }
  if (typeof globalEnabled === 'boolean') {
    customEmojisGlobalEnabled = globalEnabled;
  }
  if (!map) {
    customEmojiOverride = null;
    return;
  }
  const clean: Record<string, string> = {};
  for (const [key, val] of Object.entries(map)) {
    const idStr = String(val ?? '').trim();
    if (/^\d{10,24}$/.test(idStr)) {
      const resolvedEmoji = key in UI_EMOJI ? UI_EMOJI[key as UiEmojiKey] : key;
      if (resolvedEmoji) {
        clean[resolvedEmoji] = idStr;
      }
    }
  }
  customEmojiOverride = clean;
}

export function isCustomEmojisGlobalEnabled(): boolean {
  return customEmojisGlobalEnabled;
}

export function isButtonCustomEmojiEnabled(): boolean {
  return customEmojiButtonsOverride ?? true;
}

export function getConfiguredCustomEmojiMap(): Record<string, string> {
  const fromEnv = parseCustomEmojiMapFromEnv();
  if (!customEmojiOverride) return fromEnv;
  return { ...fromEnv, ...customEmojiOverride };
}

export function getActiveCustomEmojiMap(): Record<string, string> {
  if (!customEmojisGlobalEnabled) return {};
  return getConfiguredCustomEmojiMap();
}

function expandEmojiMapWithVariants(map: Record<string, string>): Record<string, string> {
  const expanded: Record<string, string> = {};
  for (const [k, id] of Object.entries(map)) {
    if (!k || !/^\d{10,24}$/.test(id)) continue;
    expanded[k] = id;
    const stripped = k.replace(/\uFE0F/g, '');
    if (stripped && !expanded[stripped]) {
      expanded[stripped] = id;
    }
    const withSel = k.includes('\uFE0F') ? k : `${k}\uFE0F`;
    if (!k.includes('\uFE0F') && !expanded[withSel]) {
      expanded[withSel] = id;
    }
  }
  return expanded;
}

export function getTelegramHtmlVisibleLength(html: string): number {
  if (!html) return 0;
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .length;
}

export function stripTgEmojiTags(html: string): string {
  return html.replace(/<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi, '$1');
}

export function renderUiEmoji(
  keyOrEmoji: UiEmojiKey | string,
  customMap?: Record<string, string>,
): string {
  const fallback = keyOrEmoji in UI_EMOJI ? UI_EMOJI[keyOrEmoji as UiEmojiKey] : keyOrEmoji;
  const activeMap = customMap ?? getActiveCustomEmojiMap();
  const customId = activeMap[fallback];
  if (customId && /^\d{10,24}$/.test(customId)) {
    return `<tg-emoji emoji-id="${customId}">${fallback}</tg-emoji>`;
  }
  return fallback;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function applyCustomEmojisToHtml(
  html: string,
  customMap?: Record<string, string>,
): string {
  const rawMap = customMap ?? getActiveCustomEmojiMap();
  const map = expandEmojiMapWithVariants(rawMap);
  const keys = Object.keys(map).filter((k) => k.length > 0 && /^\d{10,24}$/.test(map[k]));
  if (keys.length === 0) return html;

  // Sort longest emoji sequences first (e.g. variation selectors)
  keys.sort((a, b) => b.length - a.length);
  const emojiRegex = new RegExp(keys.map(escapeRegExp).join('|'), 'g');

  // Split by HTML tags so we NEVER mutate tag names, attributes, <code>, or existing <tg-emoji>
  const tokens = html.split(/(<[^>]+>)/g);
  let insideCode = false;
  let insideTgEmoji = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (!tok) continue;
    if (tok.startsWith('<') && tok.endsWith('>')) {
      const lower = tok.toLowerCase();
      if (lower.startsWith('<code') || lower.startsWith('<pre')) insideCode = true;
      else if (lower.startsWith('</code') || lower.startsWith('</pre')) insideCode = false;
      else if (lower.startsWith('<tg-emoji')) insideTgEmoji = true;
      else if (lower.startsWith('</tg-emoji')) insideTgEmoji = false;
      continue;
    }
    if (insideCode || insideTgEmoji) continue;
    tokens[i] = tok.replace(emojiRegex, (match) => {
      const id = map[match];
      return id ? `<tg-emoji emoji-id="${id}">${match}</tg-emoji>` : match;
    });
  }

  return tokens.join('');
}

export function formatBotMessageHtml(
  rawHtml: string,
  options?: { isCaption?: boolean; customEmojiMap?: Record<string, string> },
): string {
  if (!rawHtml || typeof rawHtml !== 'string') return rawHtml;
  const maxLen = options?.isCaption ? MAX_TELEGRAM_CAPTION_LENGTH : MAX_TELEGRAM_TEXT_LENGTH;

  // Preserve blockquote internals untouched while adding clean breathing room around section dividers
  const blockquoteSlots: string[] = [];
  let working = rawHtml.replace(/<blockquote>[\s\S]*?<\/blockquote>/gi, (m) => {
    const idx = blockquoteSlots.push(m) - 1;
    return `__BQ_SLOT_${idx}__`;
  });

  // Normalize heavy divider lines (━━━━━) into sleek spaced section dividers
  working = working.replace(/^[ \t]*[━─═]{6,}[ \t]*$/gm, `\n${DIVIDER_LINE}\n`);

  // Normalize trailing spaces per line while preserving blockquote internals
  working = working.replace(/[ \t]+$/gm, '');

  // Collapse 3+ consecutive newlines to at most 1 blank line (2 newlines)
  working = working.replace(/\n{3,}/g, '\n\n');

  // Clean leading/trailing dividers or blank lines
  working = working.replace(new RegExp(`^(?:\\s*${DIVIDER_LINE}\\s*)+`), '');
  working = working.replace(new RegExp(`(?:\\s*${DIVIDER_LINE}\\s*)+$`), '');
  working = working.trim();

  // Clean stray double spaces after non-whitespace characters outside HTML tags & code blocks
  {
    const segs = working.split(/(<[^>]+>)/g);
    let inPreOrCode = false;
    for (let i = 0; i < segs.length; i += 1) {
      const seg = segs[i];
      if (!seg) continue;
      if (seg.startsWith('<') && seg.endsWith('>')) {
        const lower = seg.toLowerCase();
        if (lower.startsWith('<code') || lower.startsWith('<pre')) inPreOrCode = true;
        else if (lower.startsWith('</code') || lower.startsWith('</pre')) inPreOrCode = false;
        continue;
      }
      if (!inPreOrCode) {
        segs[i] = seg.replace(/([^\s\n]) {2,}/g, '$1 ');
      }
    }
    working = segs.join('');
  }

  // Restore blockquotes with clean separation after each blockquote if followed directly by another section
  working = working.replace(/__BQ_SLOT_(\d+)__/g, (_m, idxStr) => blockquoteSlots[Number(idxStr)] ?? '');
  working = working.replace(/(<\/blockquote>)\n(?!\n)/gi, '$1\n\n');
  working = working.replace(/\n{3,}/g, '\n\n').trim();

  // Apply Telegram Premium Custom Emoji upgrades if configured
  const withEmojis = applyCustomEmojisToHtml(working, options?.customEmojiMap);
  if (getTelegramHtmlVisibleLength(withEmojis) <= maxLen) {
    return withEmojis;
  }

  // Fallback: keep compact spacing if expanded spacing exceeded Telegram's limit
  const compact = applyCustomEmojisToHtml(rawHtml.trim(), options?.customEmojiMap);
  if (getTelegramHtmlVisibleLength(compact) <= maxLen) {
    return compact;
  }
  return rawHtml;
}

export function applyButtonCustomEmojis(
  replyMarkup: BotAction['replyMarkup'],
  customMap?: Record<string, string>,
  buttonsEnabled?: boolean,
): BotAction['replyMarkup'] {
  if (!replyMarkup || replyMarkup.length === 0) return replyMarkup;
  const enabled = buttonsEnabled ?? isButtonCustomEmojiEnabled();
  if (!enabled) return replyMarkup;
  const map = expandEmojiMapWithVariants(customMap ?? getActiveCustomEmojiMap());
  const keys = Object.keys(map)
    .filter((k) => k.length > 0 && /^\d{10,24}$/.test(map[k]))
    .sort((a, b) => b.length - a.length);
  if (keys.length === 0) return replyMarkup;

  return replyMarkup.map((row) =>
    row.map((btn) => {
      if (btn.icon_custom_emoji_id || !btn.text) return btn;
      const trimmed = btn.text.trimStart();
      for (const emojiKey of keys) {
        if (trimmed.startsWith(emojiKey)) {
          return {
            ...btn,
            icon_custom_emoji_id: map[emojiKey],
          };
        }
      }
      return btn;
    }),
  );
}

export function formatBotActionsVisuals(actions: BotAction[]): BotAction[] {
  const activeMap = getActiveCustomEmojiMap();
  const btnEnabled = isButtonCustomEmojiEnabled();
  return actions.map((act) => {
    const nextMarkup = act.replyMarkup
      ? applyButtonCustomEmojis(act.replyMarkup, activeMap, btnEnabled)
      : act.replyMarkup;

    if (!act.text || act.parseMode !== 'HTML') {
      return nextMarkup !== act.replyMarkup ? { ...act, replyMarkup: nextMarkup } : act;
    }
    if (
      act.type === 'sendMessage' ||
      act.type === 'editMessageText' ||
      act.type === 'sendPhoto' ||
      act.type === 'editMessageCaption'
    ) {
      const isCaption = act.type === 'sendPhoto' || act.type === 'editMessageCaption';
      return {
        ...act,
        text: formatBotMessageHtml(act.text, { isCaption, customEmojiMap: activeMap }),
        ...(nextMarkup !== undefined ? { replyMarkup: nextMarkup } : {}),
      };
    }
    return nextMarkup !== act.replyMarkup ? { ...act, replyMarkup: nextMarkup } : act;
  });
}
