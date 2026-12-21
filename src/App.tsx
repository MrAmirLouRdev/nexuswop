import React, { Component, useCallback, useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { AdminsUsersPanel } from './components/AdminsUsersPanel.tsx';
import { BackupsSettingsPanel } from './components/BackupsSettingsPanel.tsx';
import { CountriesManager } from './components/CountriesManager.tsx';
import { OwnerLoginPage, type AuthenticatedOwnerUser } from './components/OwnerLoginPage.tsx';
import { SecuritySettingsSection } from './components/SecuritySettingsSection.tsx';
import { TelegramSimulator } from './components/TelegramSimulator.tsx';
import { apiFetch, onApiUnauthorized, setCsrfToken } from './lib/apiClient.ts';
import type { AppStatePayload } from './types.ts';

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(err: Error) {
    return { hasError: true, message: err?.message || 'خطای غیرمنتظره در رابط کاربری' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-900 border border-red-700/60 rounded-xl p-6 flex flex-col gap-3">
            <h2 className="text-base font-semibold text-red-300">خطا در بارگذاری داشبورد</h2>
            <p className="text-xs text-slate-300 font-mono-tabular break-all">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="self-start px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
            >
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

type ActiveTab = 'simulator' | 'countries' | 'admins' | 'backups';

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authUser, setAuthUser] = useState<AuthenticatedOwnerUser | null>(null);
  const [state, setState] = useState<AppStatePayload | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('simulator');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoggedOut = useCallback(() => {
    setAuthUser(null);
    setState(null);
    setCsrfToken('');
  }, []);

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      setError(null);
      const res = await apiFetch('/api/state');
      if (res.status === 401) {
        handleLoggedOut();
        return;
      }
      if (!res.ok) throw new Error('دریافت اطلاعات سرور ناموفق بود.');
      const data = (await res.json()) as AppStatePayload;
      setState(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در اتصال به سرور');
    } finally {
      setLoading(false);
    }
  }, [handleLoggedOut]);

  const checkSession = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth/me');
      if (!res.ok) {
        handleLoggedOut();
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        csrfToken?: string;
        user?: AuthenticatedOwnerUser;
      };
      if (data.csrfToken) {
        setCsrfToken(data.csrfToken);
      }
      if (data.authenticated && data.user) {
        setAuthUser(data.user);
        if (!data.user.enforcePasswordChange) {
          void fetchState();
        }
      } else {
        handleLoggedOut();
      }
    } catch {
      handleLoggedOut();
    } finally {
      setAuthChecked(true);
    }
  }, [fetchState, handleLoggedOut]);

  useEffect(() => {
    onApiUnauthorized(() => {
      handleLoggedOut();
    });
    void checkSession();
    return () => {
      onApiUnauthorized(null);
    };
  }, [checkSession, handleLoggedOut]);

  async function handleToggleBotPower() {
    if (!state) return;
    const res = await apiFetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ botEnabled: !state.db.settings.botEnabled }),
    });
    if (res.ok) {
      const next = (await res.json()) as AppStatePayload;
      setState(next);
    }
  }

  async function handleLogout() {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    handleLoggedOut();
  }

  if (!authChecked) {
    return (
      <AppErrorBoundary>
        <div dir="rtl" className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl px-6 py-4 text-xs">
            در حال بررسی نشست امنیتی...
          </div>
        </div>
      </AppErrorBoundary>
    );
  }

  if (!authUser) {
    return (
      <AppErrorBoundary>
        <OwnerLoginPage
          onLoginSuccess={(user) => {
            setAuthUser(user);
            if (!user.enforcePasswordChange) {
              void fetchState();
            }
          }}
        />
      </AppErrorBoundary>
    );
  }

  if (authUser.enforcePasswordChange) {
    return (
      <AppErrorBoundary>
        <div dir="rtl" className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
          <header className="border-b border-slate-800 bg-slate-900/90 px-6 py-4 flex items-center justify-between max-w-[1440px] w-full mx-auto">
            <span className="text-lg font-bold tracking-tight text-slate-100">WOP War Bot</span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              خروج
            </button>
          </header>
          <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-8">
            <SecuritySettingsSection
              authUser={authUser}
              enforceMode
              onPasswordChanged={() => {
                const updated: AuthenticatedOwnerUser = {
                  ...authUser,
                  mustChangePassword: false,
                  enforcePasswordChange: false,
                };
                setAuthUser(updated);
                void fetchState();
              }}
              onLoggedOut={handleLoggedOut}
            />
          </main>
        </div>
      </AppErrorBoundary>
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'simulator', label: 'شبیه‌ساز ربات' },
    { id: 'countries', label: 'کشورها و شهرها' },
    { id: 'admins', label: 'ادمین‌ها و کاربران' },
    { id: 'backups', label: 'بک‌آپ و تنظیمات' },
  ];

  return (
    <AppErrorBoundary>
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('simulator');
            }}
            className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            WOP War Bot
          </a>

          {/* Zone 2: 4 Single-line Nav Links */}
          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`pb-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-emerald-500 text-slate-100'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action & Owner Session */}
          <div className="shrink-0 flex items-center gap-2.5">
            <span className="hidden sm:inline-block text-xs text-slate-400 font-mono-tabular">
              {authUser.username}
            </span>
            <button
              type="button"
              onClick={handleToggleBotPower}
              disabled={!state}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                state?.db.settings.botEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-red-600 hover:bg-red-500 text-white'
              }`}
            >
              {state?.db.settings.botEnabled ? 'ربات روشن است' : 'ربات خاموش است'}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="خروج از پنل مالک"
              className="px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6 flex flex-col gap-6">
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-24 rounded-xl bg-slate-900 border border-slate-800 animate-pulse" />
            ))}
          </div>
        )}

        {error && (
          <div className="p-6 rounded-xl bg-red-950/30 border border-red-800 text-red-200 flex items-center justify-between gap-4">
            <span className="text-sm">{error}</span>
            <button
              type="button"
              onClick={() => void fetchState()}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-medium"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {state && (
          <>
            {/* Compact KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
                <div className="text-xs text-slate-400">کشورها و گروه‌های متصل</div>
                <div className="text-xl font-semibold text-slate-100 font-mono-tabular mt-1">
                  {state.db.countries.filter((c) => c.groupId !== null).length} / {state.db.countries.length}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
                <div className="text-xs text-slate-400">رهبران ثبت‌شده</div>
                <div className="text-xl font-semibold text-slate-100 font-mono-tabular mt-1">
                  {state.db.countries.filter((c) => c.leaderId !== null).length} / {state.db.countries.length}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
                <div className="text-xs text-slate-400">ممبرهای کل / ادمین‌ها</div>
                <div className="text-xl font-semibold text-slate-100 font-mono-tabular mt-1">
                  {Object.keys(state.db.users).length} · {state.db.admins.length}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
                <div className="text-xs text-slate-400">بک‌آپ خودکار 00:00</div>
                <div className="text-sm font-medium text-emerald-400 mt-2 truncate">
                  {state.db.settings.lastAutoBackupAt
                    ? new Date(state.db.settings.lastAutoBackupAt).toLocaleString('fa-IR')
                    : 'زمان‌بندی فعال (تهران 00:00)'}
                </div>
              </div>
            </div>

            {activeTab === 'simulator' && (
              <TelegramSimulator state={state} onStateUpdate={setState} />
            )}
            {activeTab === 'countries' && (
              <CountriesManager state={state} onStateUpdate={setState} />
            )}
            {activeTab === 'admins' && (
              <AdminsUsersPanel state={state} onStateUpdate={setState} />
            )}
            {activeTab === 'backups' && (
              <BackupsSettingsPanel
                state={state}
                onStateUpdate={setState}
                authUser={authUser}
                onPasswordChanged={() => {
                  setAuthUser((prev) =>
                    prev ? { ...prev, mustChangePassword: false, enforcePasswordChange: false } : prev,
                  );
                }}
                onLoggedOut={handleLoggedOut}
              />
            )}
          </>
        )}
      </main>
      </div>
    </AppErrorBoundary>
  );
}
