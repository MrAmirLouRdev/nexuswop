import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, Laptop, LogOut, RefreshCw, Shield, ShieldAlert, Trash2 } from 'lucide-react';
import { apiFetch, setCsrfToken } from '../lib/apiClient.ts';
import type { AuthenticatedOwnerUser } from './OwnerLoginPage.tsx';

interface TrustedDeviceItem {
  id: string;
  kind: 'trusted_device' | 'session';
  deviceLabel: string;
  lastIp: string;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

interface SecuritySettingsSectionProps {
  authUser: AuthenticatedOwnerUser | null;
  enforceMode?: boolean;
  onPasswordChanged?: () => void;
  onLoggedOut: () => void;
}

export const SecuritySettingsSection: React.FC<SecuritySettingsSectionProps> = ({
  authUser,
  enforceMode = false,
  onPasswordChanged,
  onLoggedOut,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [devices, setDevices] = useState<TrustedDeviceItem[]>([]);
  const [sessions, setSessions] = useState<TrustedDeviceItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [deviceMsg, setDeviceMsg] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    if (enforceMode) return;
    setLoadingList(true);
    try {
      const res = await apiFetch('/api/auth/sessions');
      if (res.ok) {
        const data = (await res.json()) as {
          devices?: TrustedDeviceItem[];
          sessions?: TrustedDeviceItem[];
        };
        setDevices(Array.isArray(data.devices) ? data.devices : []);
        setSessions(Array.isArray(data.sessions) ? data.sessions : []);
      }
    } finally {
      setLoadingList(false);
    }
  }, [enforceMode]);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPassMsg(null);
    if (!currentPassword || !newPassword) {
      setPassMsg({ type: 'err', text: 'رمز عبور فعلی و رمز جدید را وارد کنید.' });
      return;
    }
    if (newPassword.length < 10) {
      setPassMsg({ type: 'err', text: 'رمز عبور جدید باید حداقل ۱۰ کاراکتر باشد.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: 'err', text: 'تکرار رمز عبور جدید با رمز واردشده مطابقت ندارد.' });
      return;
    }

    setChangingPass(true);
    try {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        csrfToken?: string;
        revokedDevices?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setPassMsg({ type: 'err', text: data.error || 'تغییر رمز عبور ناموفق بود.' });
        return;
      }
      if (data.csrfToken) {
        setCsrfToken(data.csrfToken);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPassMsg({
        type: 'ok',
        text: `رمز عبور با موفقیت تغییر یافت و ${data.revokedDevices ?? 0} دستگاه/توکن به خاطر سپرده‌شده قبلی لغو شدند.`,
      });
      onPasswordChanged?.();
      await fetchSessions();
    } finally {
      setChangingPass(false);
    }
  }

  async function handleRevokeItem(id: string) {
    setDeviceMsg(null);
    const res = await apiFetch(`/api/auth/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; revokedCurrent?: boolean; error?: string };
    if (!res.ok) {
      setDeviceMsg(data.error || 'لغو دسترسی دستگاه ناموفق بود.');
      return;
    }
    if (data.revokedCurrent) {
      onLoggedOut();
      return;
    }
    setDeviceMsg('دسترسی دستگاه یا نشست انتخاب‌شده با موفقیت لغو شد.');
    await fetchSessions();
  }

  async function handleLogoutAllDevices() {
    setDeviceMsg(null);
    const res = await apiFetch('/api/auth/logout-all', { method: 'POST' });
    if (res.ok) {
      onLoggedOut();
    } else {
      setDeviceMsg('خطا در خروج از همه دستگاه‌ها.');
    }
  }

  return (
    <section
      dir="rtl"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          {enforceMode ? (
            <ShieldAlert className="w-5 h-5 text-amber-400" />
          ) : (
            <Shield className="w-5 h-5 text-emerald-400" />
          )}
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              {enforceMode
                ? 'تغییر اجباری رمز عبور اولیه'
                : 'امنیت حساب مالک و مدیریت دستگاه‌های مورد اعتماد'}
            </h2>
            {authUser && (
              <p className="text-xs text-slate-400 mt-0.5">
                حساب فعال: <span className="font-mono-tabular text-slate-200">{authUser.username}</span> (شناسه مالک تلگرام:{' '}
                <span className="font-mono-tabular text-emerald-300">{authUser.ownerTelegramId}</span>)
              </p>
            )}
          </div>
        </div>
        {!enforceMode && (
          <button
            type="button"
            onClick={handleLogoutAllDevices}
            className="px-3.5 py-2 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-medium flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج از همه دستگاه‌ها
          </button>
        )}
      </div>

      {authUser?.mustChangePassword && (
        <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-600/50 text-amber-200 text-xs leading-relaxed">
          شما با رمز عبور اولیه راه‌اندازی وارد شده‌اید. برای امنیت محیط عملیاتی، لطفاً هرچه سریع‌تر رمز عبور جدید و اختصاصی تعیین کنید.
        </div>
      )}

      {/* Password Change Form */}
      <form onSubmit={handleChangePassword} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-300">رمز عبور فعلی</label>
          <input
            type="password"
            dir="ltr"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-300">رمز عبور جدید (حداقل ۱۰ کاراکتر)</label>
          <input
            type="password"
            dir="ltr"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-300">تکرار رمز عبور جدید</label>
          <input
            type="password"
            dir="ltr"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
          />
        </div>
        <button
          type="submit"
          disabled={changingPass}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-medium flex items-center justify-center gap-1.5 h-[34px]"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{changingPass ? 'در حال ذخیره...' : 'تغییر رمز عبور'}</span>
        </button>
      </form>

      {passMsg && (
        <div
          className={`p-3 rounded-lg text-xs border ${
            passMsg.type === 'ok'
              ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
              : 'bg-red-950/40 border-red-700/60 text-red-200'
          }`}
        >
          {passMsg.text}
        </div>
      )}

      {!enforceMode && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
          {/* Remembered Trusted Devices */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Laptop className="w-4 h-4 text-emerald-400" />
                دستگاه‌های مورد اعتماد (مرا به خاطر بسپار) — {devices.length}
              </h3>
              <button
                type="button"
                onClick={() => void fetchSessions()}
                disabled={loadingList}
                className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${loadingList ? 'animate-spin' : ''}`} />
                بروزرسانی
              </button>
            </div>
            {devices.length === 0 ? (
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-xs text-slate-500">
                هیچ دستگاه مورد اعتمادی ثبت نشده است.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {devices.map((dev) => (
                  <div
                    key={dev.id}
                    className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                        <span className="truncate">{dev.deviceLabel}</span>
                        {dev.isCurrent && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] shrink-0">
                            این دستگاه
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-tabular truncate">
                        IP: {dev.lastIp} · آخرین فعالیت: {new Date(dev.lastActivityAt).toLocaleString('fa-IR')}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        انقضا: {new Date(dev.expiresAt).toLocaleDateString('fa-IR')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRevokeItem(dev.id)}
                      className="px-2.5 py-1.5 rounded bg-red-500/10 hover:bg-red-500/20 text-red-300 text-[11px] flex items-center gap-1 shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      لغو
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active Sessions */}
          <div className="flex flex-col gap-2.5">
            <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-sky-400" />
              نشست‌های فعال — {sessions.length}
            </h3>
            {sessions.length === 0 ? (
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-xs text-slate-500">
                نشست فعالی یافت نشد.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {sessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                        <span className="truncate">{sess.deviceLabel}</span>
                        {sess.isCurrent && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] shrink-0">
                            نشست فعلی
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-tabular truncate">
                        IP: {sess.lastIp} · آخرین فعالیت: {new Date(sess.lastActivityAt).toLocaleString('fa-IR')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRevokeItem(sess.id)}
                      className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] shrink-0"
                    >
                      خاتمه
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {deviceMsg && (
        <div className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
          {deviceMsg}
        </div>
      )}
    </section>
  );
};
