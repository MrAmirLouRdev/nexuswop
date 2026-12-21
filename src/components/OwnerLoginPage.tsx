import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { apiFetch, setCsrfToken } from '../lib/apiClient.ts';

export interface AuthenticatedOwnerUser {
  id: string;
  username: string;
  ownerTelegramId: number;
  mustChangePassword: boolean;
  enforcePasswordChange: boolean;
  lastLoginAt: string | null;
}

interface OwnerLoginPageProps {
  onLoginSuccess: (user: AuthenticatedOwnerUser) => void;
}

export const OwnerLoginPage: React.FC<OwnerLoginPageProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!username.trim() || !password) {
      setErrorMsg('لطفاً نام کاربری و رمز عبور را وارد کنید.');
      return;
    }

    setSubmitting(true);
    try {
      // Ensure fresh pre-login CSRF token if not yet acquired
      const preRes = await apiFetch('/api/auth/me');
      if (preRes.ok) {
        const preData = (await preRes.json()) as {
          authenticated?: boolean;
          csrfToken?: string;
          user?: AuthenticatedOwnerUser;
        };
        if (preData.csrfToken) {
          setCsrfToken(preData.csrfToken);
        }
        if (preData.authenticated && preData.user) {
          onLoginSuccess(preData.user);
          return;
        }
      }

      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password,
          rememberMe,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean;
        csrfToken?: string;
        user?: AuthenticatedOwnerUser;
        error?: string;
      };

      if (!res.ok || !data.authenticated || !data.user) {
        setErrorMsg(data.error || 'نام کاربری یا رمز عبور نامعتبر است.');
        return;
      }

      if (data.csrfToken) {
        setCsrfToken(data.csrfToken);
      }
      setPassword('');
      onLoginSuccess(data.user);
    } catch {
      setErrorMsg('خطا در برقراری ارتباط امن با سرور. لطفاً دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl flex flex-col gap-6">
        <div className="flex flex-col gap-2 text-center items-center">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100 mt-1">
            ورود به پنل مدیریت WOP War Bot
          </h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            دسترسی این بخش منحصراً محدود به مالکان تاییدشده ربات است.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-950/50 border border-red-700/70 text-red-200 text-xs leading-relaxed"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="owner-username" className="text-xs font-medium text-slate-300">
              نام کاربری
            </label>
            <input
              id="owner-username"
              name="username"
              type="text"
              dir="ltr"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              disabled={submitting}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-emerald-500 focus:outline-none text-sm text-slate-100 placeholder:text-slate-600"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="owner-password" className="text-xs font-medium text-slate-300">
              رمز عبور
            </label>
            <div className="relative">
              <input
                id="owner-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                disabled={submitting}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-emerald-500 focus:outline-none text-sm text-slate-100 placeholder:text-slate-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={submitting}
              className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-emerald-600 focus:ring-emerald-500 focus:ring-offset-0"
            />
            <span>مرا به خاطر بسپار (دستگاه مورد اعتماد به مدت ۳۰ روز)</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            <span>{submitting ? 'در حال بررسی اعتبار...' : 'ورود به پنل مالک'}</span>
          </button>
        </form>

        <div className="border-t border-slate-800 pt-4 flex items-center justify-center gap-2 text-[11px] text-slate-500">
          <Lock className="w-3.5 h-3.5 text-slate-400" />
          <span>احراز هویت امن با Argon2id، توکن دستگاه HttpOnly و محافظت CSRF</span>
        </div>
      </div>
    </div>
  );
};
