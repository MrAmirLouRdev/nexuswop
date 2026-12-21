import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ExternalLink, Image as ImageIcon, Reply, Send, Shield, Trash2, Upload, UserPlus, X } from 'lucide-react';
import type { AppStatePayload, BotAction, InlineButton, InlineKeyboard } from '../types.ts';
import { apiFetch } from '../lib/apiClient.ts';

interface ChatBubble {
  id: number;
  chatId: number | string;
  senderId: number;
  senderName: string;
  isBot: boolean;
  text: string;
  hasPhoto?: boolean;
  photoUrl?: string;
  photoLabel?: string;
  replyToId?: number;
  replyToName?: string;
  replyToText?: string;
  replyMarkup?: InlineKeyboard;
  documentFilename?: string;
  documentContent?: string;
  timestamp: string;
}

function unescapeHtml(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}

function renderInlineFormatting(input: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /<(b|i|code)>([\s\S]*?)<\/\1>|<a\s+href="([^"]+)">([\s\S]*?)<\/a>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(unescapeHtml(input.slice(lastIndex, match.index)));
    }
    if (match[3] !== undefined) {
      const href = unescapeHtml(match[3]);
      const inner = renderInlineFormatting(match[4] ?? '', `${keyPrefix}-a-${idx}`);
      nodes.push(
        <a
          key={`${keyPrefix}-a-${idx}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-400 hover:text-sky-300 underline"
        >
          {inner}
        </a>,
      );
    } else {
      const tag = (match[1] || '').toLowerCase();
      const inner = renderInlineFormatting(match[2] ?? '', `${keyPrefix}-${idx}`);
      if (tag === 'b') {
        nodes.push(
          <strong key={`${keyPrefix}-b-${idx}`} className="font-bold text-white">
            {inner}
          </strong>,
        );
      } else if (tag === 'i') {
        nodes.push(
          <em key={`${keyPrefix}-i-${idx}`} className="italic text-slate-300">
            {inner}
          </em>,
        );
      } else {
        nodes.push(
          <code
            key={`${keyPrefix}-c-${idx}`}
            className="font-mono-tabular bg-slate-950/90 border border-slate-800 px-1.5 py-0.5 rounded text-emerald-300 text-xs"
          >
            {inner}
          </code>,
        );
      }
    }
    lastIndex = regex.lastIndex;
    idx += 1;
  }

  if (lastIndex < input.length) {
    nodes.push(unescapeHtml(input.slice(lastIndex)));
  }
  return nodes;
}

function renderTelegramHtml(raw: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const quoteRegex = /<blockquote>([\s\S]*?)<\/blockquote>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let qIdx = 0;

  while ((match = quoteRegex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      const before = raw.slice(lastIndex, match.index);
      parts.push(
        <span key={`txt-${qIdx}`} className="whitespace-pre-wrap">
          {renderInlineFormatting(before, `t-${qIdx}`)}
        </span>,
      );
    }
    parts.push(
      <blockquote
        key={`bq-${qIdx}`}
        className="my-2.5 rounded-lg bg-slate-950/75 border border-slate-700/80 px-3.5 py-3 text-xs leading-7 text-slate-200 whitespace-pre-wrap"
      >
        {renderInlineFormatting(match[1], `q-${qIdx}`)}
      </blockquote>,
    );
    lastIndex = quoteRegex.lastIndex;
    qIdx += 1;
  }

  if (lastIndex < raw.length) {
    parts.push(
      <span key="txt-tail" className="whitespace-pre-wrap">
        {renderInlineFormatting(raw.slice(lastIndex), 'tail')}
      </span>,
    );
  }
  return parts;
}

interface PersonaOption {
  key: string;
  label: string;
  id: number;
  firstName: string;
  username: string;
  roleHint: string;
}

interface Props {
  state: AppStatePayload;
  onStateUpdate: (next: AppStatePayload) => void;
}

export const TelegramSimulator: React.FC<Props> = ({ state, onStateUpdate }) => {
  const { db, ownerIds } = state;

  const personas = useMemo<PersonaOption[]>(() => {
    const firstAdmin = db.admins[0];
    const ownerPersonas: PersonaOption[] = (ownerIds.length > 0 ? ownerIds : [100000001]).map(
      (oid, idx) => ({
        key: `owner${idx + 1}`,
        label: `مالک ${idx + 1}`,
        id: oid,
        firstName: `مالک ${idx + 1}`,
        username: `owner_${idx + 1}`,
        roleHint: 'owner',
      }),
    );
    const base: PersonaOption[] = [
      ...ownerPersonas,
      {
        key: 'admin1',
        label: firstAdmin ? `ادمین (${firstAdmin.fullName})` : 'ادمین',
        id: firstAdmin?.userId ?? 200000001,
        firstName: firstAdmin?.fullName ?? 'ادمین اول',
        username: firstAdmin?.username ?? 'wop_admin',
        roleHint: 'admin',
      },
      {
        key: 'normal1',
        label: 'کاربر عادی ۱',
        id: 300000011,
        firstName: 'آرمان',
        username: 'arman_player',
        roleHint: 'normaluser',
      },
      {
        key: 'normal2',
        label: 'کاربر عادی ۲',
        id: 300000012,
        firstName: 'کیان',
        username: 'kian_player',
        roleHint: 'normaluser',
      },
    ];

    for (const c of db.countries) {
      if (c.leaderId && !base.some((p) => p.id === c.leaderId)) {
        base.push({
          key: `leader_${c.id}`,
          label: `👑 لیدر ${c.name} (${c.leaderName || c.leaderId})`,
          id: c.leaderId,
          firstName: c.leaderName || `لیدر ${c.name}`,
          username: c.leaderUsername || `leader_${c.id}`,
          roleHint: 'leader',
        });
      }
    }

    return base;
  }, [db.admins, db.countries, ownerIds]);

  const authorizedGroups = useMemo(
    () => db.countries.filter((c) => c.groupId !== null),
    [db.countries],
  );

  const [selectedPersonaKey, setSelectedPersonaKey] = useState<string>('owner1');
  const [selectedRoomKey, setSelectedRoomKey] = useState<string>('pv');
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatBubble | null>(null);
  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [toastAlert, setToastAlert] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const msgIdRef = useRef<number>(100);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgSeqRef = useRef<number>(0);

  const activePersona = personas.find((p) => p.key === selectedPersonaKey) ?? personas[0];
  const tradeChannelResolved =
    db.settings.tradeChannelId || db.settings.statementChannelId || db.settings.mainChannelId;

  const activeChat = useMemo(() => {
    if (selectedRoomKey === 'pv') {
      return {
        id: activePersona.id as number | string,
        type: 'private' as const,
        title: `پی‌وی ربات (${activePersona.label})`,
      };
    }
    if (selectedRoomKey === 'trade_channel' && tradeChannelResolved) {
      return {
        id: tradeChannelResolved as number | string,
        type: 'channel' as const,
        title: `چنل تجارت (${tradeChannelResolved})`,
      };
    }
    if (selectedRoomKey === 'updates_channel' && db.settings.updatesChannelId) {
      return {
        id: db.settings.updatesChannelId as number | string,
        type: 'channel' as const,
        title: `چنل آپدیت‌ها (${db.settings.updatesChannelId})`,
      };
    }
    const newsChannel = db.settings.eventsChannelId || db.settings.statementChannelId;
    if ((selectedRoomKey === 'events_channel' || selectedRoomKey === 'statement_channel') && newsChannel) {
      return {
        id: newsChannel as number | string,
        type: 'channel' as const,
        title: `چنل نیوز (${newsChannel})`,
      };
    }
    if (selectedRoomKey === 'payment_debug_channel' && db.settings.paymentDebugChannelId) {
      return {
        id: db.settings.paymentDebugChannelId as number | string,
        type: 'channel' as const,
        title: `چنل Payment Debugs (${db.settings.paymentDebugChannelId})`,
      };
    }
    if (selectedRoomKey === 'random_group') {
      return {
        id: -100999888777 as number | string,
        type: 'supergroup' as const,
        title: 'گروه رندوم غیرمجاز (-100999888777)',
      };
    }
    const country = authorizedGroups.find((c) => c.id === selectedRoomKey) ?? authorizedGroups[0];
    if (country && country.groupId !== null) {
      return {
        id: country.groupId as number | string,
        type: 'supergroup' as const,
        title: `گروه ${country.name} (${country.groupId})`,
      };
    }
    return {
      id: -100999888777 as number | string,
      type: 'supergroup' as const,
      title: 'گروه بدون کشور متصل',
    };
  }, [
    selectedRoomKey,
    activePersona,
    authorizedGroups,
    tradeChannelResolved,
    db.settings.statementChannelId,
    db.settings.updatesChannelId,
    db.settings.eventsChannelId,
    db.settings.paymentDebugChannelId,
  ]);

  const roomMessages = useMemo(
    () => messages.filter((m) => m.chatId === activeChat.id),
    [messages, activeChat.id],
  );

  function applyActions(actions: BotAction[], isFromPoll = false) {
    for (const action of actions) {
      if (action.type === 'answerCallbackQuery' && action.text) {
        setToastAlert(action.text);
        setTimeout(() => setToastAlert(null), 4000);
      } else if ((action.type === 'sendMessage' || action.type === 'sendPhoto') && action.chatId) {
        const nextId = ++msgIdRef.current;
        const resolvedPhotoUrl = action.photoAssetPath
          ? action.photoAssetPath
          : action.photoFileId &&
              (action.photoFileId.startsWith('/') || action.photoFileId.startsWith('http'))
            ? action.photoFileId
            : undefined;
        if (action.tradeChannelTrackId) {
          void apiFetch('/api/trades/track-sim-msg', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tradeId: action.tradeChannelTrackId, messageId: nextId }),
          });
        }
        if (!isFromPoll && action.trackPanel) {
          void apiFetch('/api/panels/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chatId: action.chatId,
              messageId: nextId,
              ownerUserId: action.trackPanel.ownerUserId,
              clear: action.trackPanel.clear,
              isPhoto: action.type === 'sendPhoto',
            }),
          });
        }
        setMessages((prev) => {
          const repliedTarget = action.replyToMessageId
            ? prev.find((m) => m.id === action.replyToMessageId && m.chatId === action.chatId)
            : undefined;
          return [
            ...prev,
            {
              id: nextId,
              chatId: action.chatId!,
              senderId: 999999999,
              senderName: 'WOP Bot',
              isBot: true,
              text: action.text || '',
              hasPhoto: action.type === 'sendPhoto',
              photoUrl: resolvedPhotoUrl,
              photoLabel: action.photoAssetPath
                ? 'تصویر کاروان تجاری'
                : action.photoFileId
                  ? `پیوست تصویری (${action.photoFileId})`
                  : undefined,
              replyToId: repliedTarget?.id,
              replyToName: repliedTarget?.senderName,
              replyToText: repliedTarget?.text,
              replyMarkup: action.replyMarkup,
              timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
            },
          ];
        });
      } else if (
        (action.type === 'editMessageText' || action.type === 'editMessageCaption') &&
        action.chatId &&
        action.messageId
      ) {
        if (!isFromPoll && action.trackPanel) {
          void apiFetch('/api/panels/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chatId: action.chatId,
              messageId: action.messageId,
              ownerUserId: action.trackPanel.ownerUserId,
              clear: action.trackPanel.clear,
              isPhoto: action.type === 'editMessageCaption',
            }),
          });
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === action.messageId && m.chatId === action.chatId
              ? { ...m, text: action.text ?? m.text, replyMarkup: action.replyMarkup }
              : m,
          ),
        );
      } else if (action.type === 'deleteMessage' && action.chatId && action.messageId) {
        if (!isFromPoll) {
          void apiFetch('/api/panels/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chatId: action.chatId,
              messageId: action.messageId,
              ownerUserId: 0,
              clear: true,
            }),
          });
        }
        setMessages((prev) =>
          prev.filter((m) => !(m.id === action.messageId && m.chatId === action.chatId)),
        );
      } else if (action.type === 'sendDocument' && action.chatId && action.documentContent) {
        const nextId = ++msgIdRef.current;
        setMessages((prev) => [
          ...prev,
          {
            id: nextId,
            chatId: action.chatId!,
            senderId: 999999999,
            senderName: 'WOP Bot',
            isBot: true,
            text: action.text || 'فایل بک‌آپ ارسال شد.',
            documentFilename: action.documentFilename,
            documentContent: action.documentContent,
            timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    }
  }

  const hasInTransitTrades = db.trades.some((t) => t.status === 'in_transit');
  const hasTrackedSimPanels = messages.some((m) => m.isBot && m.replyMarkup && m.replyMarkup.length > 0);
  const shouldPollBgEvents =
    hasInTransitTrades ||
    hasTrackedSimPanels ||
    Boolean(db.settings.updatesChannelId || db.settings.eventsChannelId);

  useEffect(() => {
    if (!shouldPollBgEvents) return;
    const timer = setInterval(async () => {
      try {
        const res = await apiFetch(`/api/trades/events?since=${bgSeqRef.current}`);
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data.latestSeq === 'number') {
          bgSeqRef.current = Math.max(bgSeqRef.current, data.latestSeq);
        }
        if (Array.isArray(data.events) && data.events.length > 0) {
          for (const evt of data.events) {
            if (Array.isArray(evt.actions)) {
              applyActions(evt.actions, true);
            }
          }
          if (data.state) onStateUpdate(data.state);
        }
      } catch {
        // ignore transient polling glitches
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [shouldPollBgEvents]);

  async function sendSimulatedMessage(
    textOverride?: string,
    opts?: {
      botJoined?: boolean;
      documentContent?: string;
      documentName?: string;
      photoFileId?: string;
      caption?: string;
      forcePv?: boolean;
    },
  ) {
    const text = (textOverride ?? inputText).trim();
    if (!text && !opts?.botJoined && !opts?.documentContent && !opts?.photoFileId) return;

    const targetChat = opts?.forcePv
      ? { id: activePersona.id, type: 'private' as const, title: `پی‌وی ربات (${activePersona.label})` }
      : activeChat;

    const userMsgId = ++msgIdRef.current;
    const displayUserText = opts?.botJoined
      ? 'ربات به گروه اضافه شد'
      : opts?.documentName
        ? `فایل ارسال شد: ${opts.documentName}`
        : opts?.photoFileId
          ? `🧾 تصویر رسید واریز ارسال شد${opts.caption ? `: ${opts.caption}` : ''}`
          : text;

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        chatId: targetChat.id,
        senderId: activePersona.id,
        senderName: activePersona.label,
        isBot: false,
        text: displayUserText,
        hasPhoto: Boolean(opts?.photoFileId),
        photoLabel: opts?.photoFileId ? `تصویر ارسالی (${opts.photoFileId})` : undefined,
        replyToId: replyTo?.id,
        replyToName: replyTo?.senderName,
        replyToText: replyTo?.text,
        timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);

    if (!textOverride) setInputText('');

    setIsSending(true);
    try {
      const payload = {
        message_id: userMsgId,
        from: {
          id: activePersona.id,
          first_name: activePersona.firstName,
          username: activePersona.username,
        },
        chat: {
          id: targetChat.id,
          type: targetChat.type,
          title: targetChat.title,
        },
        text: opts?.botJoined ? '/bot_added' : text,
        caption: opts?.caption,
        photoFileId: opts?.photoFileId,
        reply_to_message: replyTo
          ? {
              message_id: replyTo.id,
              from: {
                id: replyTo.senderId,
                is_bot: replyTo.isBot,
                first_name: replyTo.senderName,
              },
              text: replyTo.text,
            }
          : undefined,
        new_chat_members: opts?.botJoined
          ? [{ id: 999999999, is_bot: true, first_name: 'WOP Bot' }]
          : undefined,
        documentContent: opts?.documentContent,
        documentName: opts?.documentName,
      };

      setReplyTo(null);

      const res = await apiFetch('/api/sim/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.actions) applyActions(data.actions);
      if (data.state) onStateUpdate(data.state);
    } finally {
      setIsSending(false);
    }
  }

  async function handleInlineButton(msg: ChatBubble, btn: InlineButton) {
    if (btn.url) {
      const startMatch = /[?&]start=([^&]+)/.exec(btn.url);
      if (startMatch) {
        const startParam = decodeURIComponent(startMatch[1]);
        setSelectedRoomKey('pv');
        setReplyTo(null);
        await sendSimulatedMessage(`/start ${startParam}`, { forcePv: true });
        return;
      }
      setToastAlert(`🔗 لینک دکمه تلگرام: ${btn.url}`);
      setTimeout(() => setToastAlert(null), 5000);
      return;
    }

    if (!btn.callback_data) return;

    setIsSending(true);
    try {
      const res = await apiFetch('/api/sim/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `cb-${Date.now()}`,
          from: {
            id: activePersona.id,
            first_name: activePersona.firstName,
            username: activePersona.username,
          },
          data: btn.callback_data,
          message: {
            message_id: msg.id,
            chat: {
              id: msg.chatId,
              type: activeChat.type,
              title: activeChat.title,
            },
            text: msg.text,
            hasPhoto: Boolean(msg.hasPhoto),
          },
        }),
      });
      const data = await res.json();
      if (data.actions) applyActions(data.actions);
      if (data.state) onStateUpdate(data.state);
    } finally {
      setIsSending(false);
    }
  }

  function downloadDocumentFile(filename: string, content: string) {
    const mimeType = filename.endsWith('.html')
      ? 'text/html;charset=utf-8'
      : filename.endsWith('.txt')
        ? 'text/plain;charset=utf-8'
        : 'application/json;charset=utf-8';
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleUploadJsonFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    await sendSimulatedMessage('', { documentContent: content, documentName: file.name });
    e.target.value = '';
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Simulator Controls Sidebar */}
      <aside className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-5">
        <div>
          <h2 className="text-base font-semibold text-slate-100">محیط آزمایش و شبیه‌ساز تلگرام</h2>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            تمام قوانین پنل مالک، ادمین، کاربر عادی، گروه مجاز و گروه رندوم عیناً با موتور واقعی ربات اجرا می‌شوند.
          </p>
        </div>

        {/* Chat Room Selector */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-slate-300">انتخاب چت یا گروه</label>
          <select
            value={selectedRoomKey}
            onChange={(e) => {
              setSelectedRoomKey(e.target.value);
              setReplyTo(null);
            }}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
          >
            <option value="pv">چت خصوصی با ربات (PV)</option>
            {authorizedGroups.map((country) => (
              <option key={country.id} value={country.id}>
                گروه مجاز: {country.name} ({country.groupId})
              </option>
            ))}
            {tradeChannelResolved && (
              <option value="trade_channel">
                چنل تجارت ({tradeChannelResolved})
              </option>
            )}
            {(db.settings.eventsChannelId || db.settings.statementChannelId) && (
              <option value="events_channel">
                چنل نیوز ({db.settings.eventsChannelId || db.settings.statementChannelId})
              </option>
            )}
            {db.settings.updatesChannelId && (
              <option value="updates_channel">
                چنل آپدیت‌ها ({db.settings.updatesChannelId})
              </option>
            )}
            {db.settings.paymentDebugChannelId && (
              <option value="payment_debug_channel">
                چنل Payment Debugs ({db.settings.paymentDebugChannelId})
              </option>
            )}
            <option value="random_group">گروه رندوم غیرمجاز (-100999888777)</option>
          </select>
        </div>

        {/* Active Persona Selector */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-slate-300">شخصیت ارسال‌کننده پیام</label>
          <div className="grid grid-cols-1 gap-1.5">
            {personas.map((persona) => {
              const isSelected = persona.key === selectedPersonaKey;
              return (
                <button
                  key={persona.key}
                  type="button"
                  onClick={() => setSelectedPersonaKey(persona.key)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm border transition-colors text-right ${
                    isSelected
                      ? 'bg-emerald-500/10 border-emerald-500/60 text-emerald-300'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="truncate">{persona.label}</span>
                  <span className="font-mono-tabular text-xs text-slate-400 shrink-0 mr-2">
                    {persona.id} · {persona.roleHint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-col gap-2 pt-2 border-t border-slate-800">
          <span className="text-xs font-medium text-slate-300">دستورات سریع</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => sendSimulatedMessage(selectedRoomKey === 'pv' ? '/start' : 'منو')}
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              {selectedRoomKey === 'pv' ? 'ارسال /start' : 'ارسال «منو»'}
            </button>
            <button
              type="button"
              onClick={() => sendSimulatedMessage('menu')}
              disabled={selectedRoomKey === 'pv'}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-xs font-medium transition-colors whitespace-nowrap"
            >
              ارسال menu
            </button>
            <button
              type="button"
              onClick={() => sendSimulatedMessage('', { botJoined: true })}
              disabled={selectedRoomKey === 'pv'}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              اد شدن ربات (BOT ON)
            </button>
            <button
              type="button"
              onClick={() => sendSimulatedMessage('\\setleader')}
              disabled={selectedRoomKey === 'pv'}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" />
              اجرای \setleader
            </button>
          </div>
          {selectedRoomKey === 'pv' ? (
            <button
              type="button"
              onClick={() =>
                sendSimulatedMessage('', {
                  photoFileId: `sim_receipt_${Date.now().toString(36)}`,
                  caption: inputText.trim() || 'رسید کارت‌به‌کارت بانکی',
                })
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              ارسال تصویر رسید / عکس تستی (در پی‌وی)
            </button>
          ) : activeChat.type !== 'channel' ? (
            <button
              type="button"
              onClick={() =>
                sendSimulatedMessage('', {
                  photoFileId: `sim_stmt_${Date.now().toString(36)}`,
                  caption: inputText.trim() || 'متن بیانیه رسمی همراه با تصویر',
                })
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              ارسال عکس + کپشن (برای تست بیانیه)
            </button>
          ) : null}
          <p className="text-xs text-slate-400 leading-relaxed">
            برای تست دستور <span className="font-mono-tabular text-slate-200">\setleader</span>: ابتدا با «کاربر عادی ۱» یک پیام در گروه مجاز بفرستید، روی دکمه ریپلای آن پیام کلیک کنید، سپس شخصیت را به مالک یا ادمین تغییر دهید و <span className="font-mono-tabular text-slate-200">\setleader</span> بزنید.
          </p>
        </div>

        {/* Telegram Live Status */}
        <div className="mt-auto pt-3 border-t border-slate-800 text-xs text-slate-400 flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span>اتصال واقعی تلگرام:</span>
            <span className={state.telegram.configured ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
              {state.telegram.configured
                ? state.telegram.botUsername
                  ? `@${state.telegram.botUsername} (متصل)`
                  : 'توکن فعال'
                : 'توکن تنظیم نشده (فقط شبیه‌ساز)'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>مالکان سورس:</span>
            <span className="font-mono-tabular text-slate-300">{ownerIds.join(' / ')}</span>
          </div>
        </div>
      </aside>

      {/* Chat Viewport */}
      <section className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl flex flex-col min-h-[640px] max-h-[780px] overflow-hidden">
        {/* Chat Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-100 truncate">{activeChat.title}</h3>
            <p className="text-xs text-slate-400 font-mono-tabular">
              Chat ID: {activeChat.id} · Sender: {activePersona.id}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMessages((prev) => prev.filter((m) => m.chatId !== activeChat.id))}
            className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            پاک کردن صفحه
          </button>
        </div>

        {/* Toast Alert for AnswerCallbackQuery */}
        {toastAlert && (
          <div className="mx-5 mt-3 px-4 py-2.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs">
            {toastAlert}
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3 bg-slate-950/40">
          {roomMessages.length === 0 && (
            <div className="m-auto text-center max-w-md flex flex-col items-center gap-3 py-10">
              <p className="text-sm font-medium text-slate-200">گفتگو خالی است</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {selectedRoomKey === 'pv'
                  ? 'با شخصیت مالک، ادمین یا کاربر عادی پیام بفرستید تا رفتار ربات در چت خصوصی را ببینید.'
                  : 'ربات را به گروه اضافه کنید یا پیام «منو» بفرستید.'}
              </p>
              <button
                type="button"
                onClick={() => sendSimulatedMessage(selectedRoomKey === 'pv' ? '/start' : 'منو')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
              >
                {selectedRoomKey === 'pv' ? 'شروع با /start' : 'باز کردن پنل «منو»'}
              </button>
            </div>
          )}

          {roomMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[88%] ${msg.isBot ? 'self-start' : 'self-end'}`}
            >
              <div
                className={`rounded-xl px-4 py-3 border ${
                  msg.isBot
                    ? 'bg-slate-900 border-slate-800 text-slate-100'
                    : 'bg-emerald-950/60 border-emerald-800/50 text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-1.5 text-xs">
                  <span className={msg.isBot ? 'font-semibold text-emerald-400' : 'font-medium text-slate-300'}>
                    {msg.senderName}
                  </span>
                  <div className="flex items-center gap-2 text-slate-400">
                    <span className="font-mono-tabular">{msg.timestamp}</span>
                    {!msg.isBot && activeChat.type !== 'private' && (
                      <button
                        type="button"
                        onClick={() => setReplyTo(msg)}
                        title="ریپلای روی این پیام"
                        className="hover:text-emerald-400 transition-colors"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {msg.replyToName && (
                  <div className="mb-2 px-2.5 py-1.5 rounded bg-slate-950/60 border border-slate-800 text-xs text-slate-400 truncate">
                    پاسخ به {msg.replyToName}: {msg.replyToText}
                  </div>
                )}

                {msg.hasPhoto && msg.photoUrl ? (
                  <div className="mb-2.5 overflow-hidden rounded-lg border border-slate-700/80 bg-slate-950">
                    <img
                      src={msg.photoUrl}
                      alt={msg.photoLabel || 'تصویر ارسالی'}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-56 object-cover"
                    />
                  </div>
                ) : (
                  msg.hasPhoto && (
                    <div className="mb-2 px-3 py-2 rounded-lg bg-slate-950/75 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{msg.photoLabel || 'پیوست تصویر رسید واریز'}</span>
                    </div>
                  )
                )}

                <div className="text-sm leading-relaxed break-words">
                  {msg.isBot ? renderTelegramHtml(msg.text) : <span className="whitespace-pre-wrap">{msg.text}</span>}
                </div>

                {msg.documentFilename && msg.documentContent && (
                  <button
                    type="button"
                    onClick={() => downloadDocumentFile(msg.documentFilename!, msg.documentContent!)}
                    className="mt-2.5 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 hover:border-emerald-500 text-xs text-emerald-300 transition-colors"
                  >
                    <span className="truncate font-mono-tabular">{msg.documentFilename}</span>
                    <Download className="w-4 h-4 shrink-0" />
                  </button>
                )}
              </div>

              {/* Inline Keyboard Buttons (Telegram Style) */}
              {msg.replyMarkup && msg.replyMarkup.length > 0 && (
                <div className="mt-1.5 flex flex-col gap-1.5">
                  {msg.replyMarkup.map((row, rIdx) => (
                    <div
                      key={rIdx}
                      className="grid gap-1.5"
                      style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}
                    >
                      {row.map((btn, bIdx) => (
                        <button
                          key={bIdx}
                          type="button"
                          disabled={isSending}
                          onClick={() => handleInlineButton(msg, btn)}
                          className="px-3 py-2 rounded-lg bg-slate-800/95 hover:bg-slate-700 border border-slate-700/80 text-slate-100 text-xs font-medium text-center transition-colors truncate flex items-center justify-center gap-1"
                        >
                          <span className="truncate">{btn.text}</span>
                          {btn.url && <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Reply Preview Bar */}
        {replyTo && (
          <div className="px-5 py-2 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3 text-xs">
            <div className="truncate text-slate-300">
              در حال ریپلای به <span className="font-semibold text-emerald-400">{replyTo.senderName}</span>: {replyTo.text}
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Message Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendSimulatedMessage();
          }}
          className="p-3.5 border-t border-slate-800 bg-slate-950/80 flex items-center gap-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleUploadJsonFile}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="ارسال فایل JSON بک‌آپ"
            className="p-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 shrink-0"
          >
            <Upload className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="پیام خود را بنویسید (مثال: منو، /start، \setleader)..."
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={isSending || !inputText.trim()}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            ارسال
          </button>
        </form>
      </section>
    </div>
  );
};
