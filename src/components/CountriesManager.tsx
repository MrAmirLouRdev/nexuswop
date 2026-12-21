import React, { useEffect, useMemo, useState } from 'react';
import { Check, Crown, Download, FileText, Plus, RotateCcw, Search, Unlock, X } from 'lucide-react';
import type { AppStatePayload, Country } from '../types.ts';
import { COUNTRY_MILITARY_GROUPS } from '../bot/weaponCatalog.ts';
import { apiFetch, buildApiUrl } from '../lib/apiClient.ts';

function formatTehranDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

interface Props {
  state: AppStatePayload;
  onStateUpdate: (next: AppStatePayload) => void;
}

export const CountriesManager: React.FC<Props> = ({ state, onStateUpdate }) => {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(state.db.countries[0]?.id ?? 'iran');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [resettingCountry, setResettingCountry] = useState(false);
  const [resetAllConfirm, setResetAllConfirm] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newFlag, setNewFlag] = useState('🏳️');
  const [newGroupId, setNewGroupId] = useState('');
  const [newLeaderId, setNewLeaderId] = useState('');
  const [newTreasury, setNewTreasury] = useState('20000000');
  const [newDiamonds, setNewDiamonds] = useState('5');
  const [newWorkforce, setNewWorkforce] = useState('140000');
  const [newCity1, setNewCity1] = useState('');
  const [newCity2, setNewCity2] = useState('');
  const [newCity3, setNewCity3] = useState('');
  const [newSuperpower, setNewSuperpower] = useState(false);

  async function handleCreateCountry(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    setCreating(true);
    try {
      const cities = [
        { name: newCity1.trim() || `${newName.trim()} مرکزی`, population: 5_000_000 },
        { name: newCity2.trim() || 'شهر دوم', population: 2_500_000 },
        { name: newCity3.trim() || 'شهر سوم', population: 1_500_000 },
      ];
      const res = await apiFetch('/api/countries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          flag: newFlag.trim(),
          groupId: newGroupId.trim() ? Number(newGroupId.trim()) : null,
          leaderId: newLeaderId.trim() ? Number(newLeaderId.trim()) : null,
          treasury: Number(newTreasury || 20_000_000),
          diamonds: Number(newDiamonds || 0),
          workforce: Number(newWorkforce || 140_000),
          isSuperpower: newSuperpower,
          cities,
        }),
      });
      const data = (await res.json()) as {
        country?: Country;
        state?: AppStatePayload;
        error?: string;
      };
      if (!res.ok || !data.state || !data.country) {
        setAddError(data.error || 'ایجاد کشور ناموفق بود.');
        return;
      }
      onStateUpdate(data.state);
      setSelectedId(data.country.id);
      setShowAddForm(false);
      setNewName('');
      setNewFlag('🏳️');
      setNewGroupId('');
      setNewLeaderId('');
      setNewCity1('');
      setNewCity2('');
      setNewCity3('');
      setNewSuperpower(false);
      setFeedback(`کشور جدید «${data.country.name}» با موفقیت ایجاد و به بازی اضافه شد.`);
    } catch {
      setAddError('خطا در برقراری ارتباط با سرور');
    } finally {
      setCreating(false);
    }
  }

  const filteredCountries = useMemo(() => {
    const q = search.trim();
    if (!q) return state.db.countries;
    return state.db.countries.filter(
      (c) =>
        c.name.includes(q) ||
        c.cities.some((city) => city.name.includes(q)) ||
        String(c.groupId ?? '').includes(q),
    );
  }, [state.db.countries, search]);

  const selectedCountry = useMemo(
    () => state.db.countries.find((c) => c.id === selectedId) ?? state.db.countries[0],
    [state.db.countries, selectedId],
  );

  const [draft, setDraft] = useState<Country | null>(selectedCountry ?? null);

  useEffect(() => {
    if (selectedCountry) {
      setDraft(structuredClone(selectedCountry));
      setFeedback(null);
    }
  }, [selectedCountry]);

  if (!draft) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-sm text-slate-400">
        هیچ کشوری در دیتابیس یافت نشد.
      </div>
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/countries/${draft.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId: draft.groupId,
          leaderId: draft.leaderId,
          leaderName: draft.leaderName,
          leaderSetByCommand: draft.leaderSetByCommand,
          isSuperpower: draft.isSuperpower,
          status: draft.status,
          cities: draft.cities,
          economy: draft.economy,
          resources: draft.resources,
          military: draft.military,
          cyberEspionageUses: draft.cyberEspionageUses ?? 0,
          stats: draft.stats,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(`خطا: ${data.error || 'ذخیره‌سازی ناموفق بود'}`);
        return;
      }
      onStateUpdate(data);
      setFeedback('تغییرات با موفقیت در دیتابیس ذخیره شد.');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetSingleCountry() {
    if (!draft) return;
    setResettingCountry(true);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/countries/${draft.id}/reset`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(`خطا در ریست کشور: ${data.error || 'عملیات ناموفق بود'}`);
        return;
      }
      if (data.state) onStateUpdate(data.state);
      setFeedback(`کشور ${draft.name} به الگوی پیش‌فرض ثابت خود ریست شد و تمام پایگاه‌های مرتبط پاک‌سازی شدند.`);
    } finally {
      setResettingCountry(false);
    }
  }

  async function handleResetAllCountries() {
    setResettingCountry(true);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/countries/reset-all', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(`خطا در ریست همه کشورها: ${data.error || 'عملیات ناموفق بود'}`);
        return;
      }
      if (data.state) onStateUpdate(data.state);
      setResetAllConfirm(false);
      setFeedback(
        `همه ${data.resetCount ?? ''} کشور به مقادیر پیش‌فرض خود ریست شدند و ${data.removedBasesCount ?? 0} پایگاه پاک‌سازی شد.`,
      );
    } finally {
      setResettingCountry(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {showAddForm && (
        <form
          onSubmit={handleCreateCountry}
          className="bg-slate-900 border border-emerald-700/50 rounded-xl p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <h3 className="text-base font-semibold text-slate-100">افزودن کشور جدید</h3>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setAddError(null);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {addError && (
            <div className="p-3 rounded-lg bg-red-950/50 border border-red-700/60 text-red-200 text-xs">
              {addError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              نام کشور *
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="مثال: سوئیس"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              پرچم *
              <input
                type="text"
                required
                value={newFlag}
                onChange={(e) => setNewFlag(e.target.value)}
                placeholder="🇨🇭"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              آیدی گروه تلگرام (اختیاری)
              <input
                type="text"
                dir="ltr"
                value={newGroupId}
                onChange={(e) => setNewGroupId(e.target.value)}
                placeholder="-1001234567890"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              آیدی رهبر (اختیاری)
              <input
                type="text"
                dir="ltr"
                value={newLeaderId}
                onChange={(e) => setNewLeaderId(e.target.value)}
                placeholder="300000001"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              نام پایتخت
              <input
                type="text"
                value={newCity1}
                onChange={(e) => setNewCity1(e.target.value)}
                placeholder="برن"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              نام شهر دوم
              <input
                type="text"
                value={newCity2}
                onChange={(e) => setNewCity2(e.target.value)}
                placeholder="زوریخ"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              نام شهر سوم
              <input
                type="text"
                value={newCity3}
                onChange={(e) => setNewCity3(e.target.value)}
                placeholder="ژنو"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              خزانه اولیه
              <input
                type="number"
                min={0}
                value={newTreasury}
                onChange={(e) => setNewTreasury(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              الماس اولیه
              <input
                type="number"
                min={0}
                value={newDiamonds}
                onChange={(e) => setNewDiamonds(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              نیروی کار اولیه
              <input
                type="number"
                min={0}
                value={newWorkforce}
                onChange={(e) => setNewWorkforce(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-200 pt-5">
              <input
                type="checkbox"
                checked={newSuperpower}
                onChange={(e) => setNewSuperpower(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-emerald-600"
              />
              ابرقدرت
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={creating}
                className="w-full px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium"
              >
                {creating ? 'در حال ایجاد...' : 'ثبت و ایجاد کشور'}
              </button>
            </div>
          </div>
        </form>
      )}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Countries List */}
      <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">کشورهای بازی ({state.db.countries.length})</h2>
            <div className="flex items-center gap-1.5">
              {!resetAllConfirm ? (
                <button
                  type="button"
                  onClick={() => setResetAllConfirm(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-medium flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  ریست همه کشورها
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={resettingCountry}
                    onClick={() => void handleResetAllCountries()}
                    className="px-2 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-[11px] font-medium"
                  >
                    تایید ریست همه
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetAllConfirm(false)}
                    className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
                  >
                    انصراف
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                افزودن کشور
              </button>
            </div>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی کشور، شهر یا آیدی گروه..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pr-9 pl-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-800/80 max-h-[680px] overflow-y-auto">
          {filteredCountries.map((country) => {
            const totalPop = country.cities.reduce((s, c) => s + c.population, 0);
            const isSelected = country.id === draft.id;
            return (
              <button
                key={country.id}
                type="button"
                onClick={() => setSelectedId(country.id)}
                className={`w-full px-4 py-3 text-right transition-colors flex items-center justify-between gap-3 ${
                  isSelected ? 'bg-slate-800/90' : 'hover:bg-slate-800/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-100 truncate">{country.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5 truncate">
                    {country.groupId !== null ? `گروه: ${country.groupId}` : 'گروه ثبت نشده'} ·{' '}
                    {country.leaderName ? `رهبر: ${country.leaderName}` : 'بدون رهبر'}
                  </div>
                </div>
                <div className="text-left shrink-0">
                  <div className="text-xs font-mono-tabular text-slate-300">
                    {totalPop.toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] text-slate-500">جمعیت کل</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Country Editor */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">ویرایش اطلاعات {draft.name}</h2>
            <p className="text-xs text-slate-400 mt-1">
              آیدی گروه تلگرام، رهبر، ۳ شهر بزرگ، بودجه و قدرت موشکی کشور را مستقیماً مدیریت کنید.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={resettingCountry}
              onClick={() => void handleResetSingleCountry()}
              className="px-3.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-50 text-amber-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ریست کشور به پیش‌فرض
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Check className="w-4 h-4" />
              {saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
            </button>
          </div>
        </div>

        {feedback && (
          <div className="px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs">
            {feedback}
          </div>
        )}

        {/* Group & Leader */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-300">آیدی عددی گروه تلگرام</label>
            <input
              type="text"
              dir="ltr"
              value={draft.groupId ?? ''}
              onChange={(e) => {
                const v = e.target.value.trim();
                setDraft({ ...draft, groupId: v === '' ? null : Number(v) });
              }}
              placeholder="-1001234567890"
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-300">آیدی عددی رهبر (Leader ID)</label>
            <input
              type="text"
              dir="ltr"
              value={draft.leaderId ?? ''}
              onChange={(e) => {
                const v = e.target.value.trim();
                setDraft({
                  ...draft,
                  leaderId: v === '' ? null : Number(v),
                  leaderSetByCommand: v !== '',
                });
              }}
              placeholder="بدون رهبر"
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-300">نام رهبر و دیموت توسط مالک</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draft.leaderName ?? ''}
                onChange={(e) => setDraft({ ...draft, leaderName: e.target.value || null })}
                placeholder="نام رهبر..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                title="دیموت و حذف رهبر (ثبت تاریخ دیموت)"
                onClick={() =>
                  setDraft({
                    ...draft,
                    leaderId: null,
                    leaderName: null,
                    leaderUsername: null,
                    leaderSetByCommand: false,
                    leaderAssignedAt: null,
                  })
                }
                className="p-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 shrink-0"
              >
                <Unlock className="w-4 h-4" />
              </button>
            </div>
            {draft.leaderId !== null && (
              <span className="text-[11px] text-emerald-400 font-mono-tabular">
                📅 تاریخ لیدر شدن: {formatTehranDate(draft.leaderAssignedAt)} (ماندگار تا زمان دیموت)
              </span>
            )}
          </div>
        </div>

        {/* Superpower Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 rounded-lg bg-slate-950/70 border border-slate-800">
          <div>
            <div className="text-xs font-semibold text-slate-200">وضعیت ابرقدرت و قابلیت استعمار</div>
            <div className="text-xs text-slate-400 mt-0.5">
              {draft.isSuperpower
                ? 'این کشور به عنوان ابرقدرت تنظیم شده است و گزینه «استعمار» در پنل آن فعال است.'
                : 'این کشور ابرقدرت نیست و گزینه «استعمار» در پنل گروهی آن نمایش داده نمی‌شود.'}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {([
              { level: 1, label: '🥇 سطح ۱ (200K)', statusText: 'کشور سطح ۱', regex: /سطح\s*1|سطح\s*۱|level\s*1/i },
              { level: 2, label: '🥈 سطح ۲ (150K)', statusText: 'کشور سطح ۲', regex: /سطح\s*2|سطح\s*۲|level\s*2/i },
              { level: 3, label: '🥉 سطح ۳ (100K)', statusText: 'کشور سطح ۳', regex: /سطح\s*3|سطح\s*۳|level\s*3|کشوری\s*ساده/i },
            ] as const).map((tierBtn) => {
              const isSelected = !draft.isSuperpower && tierBtn.regex.test(draft.status || 'کشور سطح ۳');
              return (
                <button
                  key={tierBtn.level}
                  type="button"
                  onClick={async () => {
                    const updated = { ...draft, isSuperpower: false, status: tierBtn.statusText };
                    setDraft(updated);
                    const res = await apiFetch(`/api/countries/${draft.id}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ isSuperpower: false, status: tierBtn.statusText }),
                    });
                    const data = await res.json();
                    if (res.ok) {
                      onStateUpdate(data);
                      setFeedback(`کشور ${draft.name} به ${tierBtn.label} تنظیم شد.`);
                    }
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-sky-500/20 border border-sky-500/50 text-sky-300 hover:bg-sky-500/30'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                  }`}
                >
                  {tierBtn.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={async () => {
                const nextVal = !draft.isSuperpower;
                const payload = nextVal
                  ? { isSuperpower: true, status: 'ابرقدرت جهانی' }
                  : { isSuperpower: false };
                const updated = { ...draft, isSuperpower: nextVal, ...(nextVal ? { status: 'ابرقدرت جهانی' } : {}) };
                setDraft(updated);
                const res = await apiFetch(`/api/countries/${draft.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload),
                });
                const data = await res.json();
                if (res.ok) {
                  onStateUpdate(data);
                  setFeedback(
                    nextVal
                      ? `⭐ کشور ${draft.name} به عنوان ابرقدرت (سقف اعزام ۲۵۰,۰۰۰ و استعمار فعال) تنظیم شد.`
                      : `وضعیت ابرقدرت از کشور ${draft.name} برداشته شد.`,
                  );
                }
              }}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                draft.isSuperpower
                  ? 'bg-amber-500/20 border border-amber-500/50 text-amber-300 hover:bg-amber-500/30'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {draft.isSuperpower ? 'لغو وضعیت ابرقدرت' : 'تنظیم به عنوان ابرقدرت (250K)'}
            </button>
          </div>
        </div>

        {/* 3 Major Cities */}
        <div className="flex flex-col gap-3 pt-4 border-t border-slate-800">
          <h3 className="text-sm font-semibold text-slate-200">۳ شهر بزرگ کشور و جمعیت آن‌ها</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {draft.cities.map((city, idx) => (
              <div key={city.id} className="bg-slate-950/60 border border-slate-800 rounded-lg p-3.5 flex flex-col gap-2.5">
                <span className="text-xs text-slate-400">
                  {idx === 0 ? 'شهر اول (پایتخت)' : idx === 1 ? 'شهر دوم' : 'شهر سوم'}
                </span>
                <input
                  type="text"
                  value={city.name}
                  onChange={(e) => {
                    const nextCities = [...draft.cities] as Country['cities'];
                    nextCities[idx] = { ...nextCities[idx], name: e.target.value };
                    setDraft({ ...draft, cities: nextCities });
                  }}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
                <label className="text-[11px] text-slate-400">جمعیت</label>
                <input
                  type="number"
                  min={0}
                  dir="ltr"
                  value={city.population}
                  onChange={(e) => {
                    const nextCities = [...draft.cities] as Country['cities'];
                    nextCities[idx] = { ...nextCities[idx], population: Number(e.target.value) || 0 };
                    setDraft({ ...draft, cities: nextCities });
                  }}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Economy & Resources */}
        <div className="flex flex-col gap-3 pt-4 border-t border-slate-800">
          <h3 className="text-sm font-semibold text-slate-200">شاخص‌های رول و توسعه کشور (حداکثر مجاز: ۱۰۰)</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { key: 'technology', label: 'تکنولوژی (۰ تا ۱۰۰)' },
              { key: 'security', label: 'امنیت (۰ تا ۱۰۰)' },
              { key: 'health', label: 'درصد بهداشت (۰ تا ۱۰۰)' },
              { key: 'unemployment', label: 'درصد بیکاری (۰ تا ۱۰۰)' },
              { key: 'welfare', label: 'رفاه عمومی (۰ تا ۱۰۰)' },
            ].map((item) => (
              <div key={item.key} className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">{item.label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  dir="ltr"
                  value={draft.stats[item.key as keyof Country['stats']]}
                  onChange={(e) => {
                    const num = Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0)));
                    setDraft({
                      ...draft,
                      stats: {
                        ...draft.stats,
                        [item.key]: num,
                      },
                    });
                  }}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-800">
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-slate-200">بودجه و اقتصاد</h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'treasury', label: 'خزانه ملی' },
                { key: 'diamonds', label: 'الماس' },
                { key: 'economicProfit', label: 'سود اقتصادی (داخلی)' },
                { key: 'tourismProfit', label: 'سود گردشگری' },
                { key: 'workforce', label: 'نیروی کار' },
              ].map((item) => (
                <div key={item.key} className="flex flex-col gap-1">
                  <label className="text-xs text-slate-400">{item.label}</label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={draft.economy[item.key as keyof Country['economy']]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        economy: {
                          ...draft.economy,
                          [item.key]: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-slate-200">منابع استراتژیک</h3>
            <div className="grid grid-cols-3 gap-3">
              {[
                { key: 'gasoline', label: 'بنزین' },
                { key: 'diesel', label: 'گازوئیل' },
                { key: 'steel', label: 'فولاد' },
                { key: 'iron', label: 'آهن' },
                { key: 'uranium', label: 'اورانیوم' },
                { key: 'food', label: 'مواد غذایی' },
              ].map((item) => (
                <div key={item.key} className="flex flex-col gap-1">
                  <label className="text-xs text-slate-400">{item.label}</label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={draft.resources[item.key as keyof Country['resources']]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        resources: {
                          ...draft.resources,
                          [item.key]: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Missiles & Complete Military Assets */}
        <div className="flex flex-col gap-5 pt-4 border-t border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-200">
              تسلیحات کامل، موشک‌ها و تجهیزات نظامی کشور
            </h3>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400">🖥 سهمیه جاسوسی سایبری:</label>
              <input
                type="number"
                min={0}
                dir="ltr"
                value={draft.cyberEspionageUses ?? 0}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    cyberEspionageUses: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                  })
                }
                className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-sm font-mono-tabular text-cyan-300 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {COUNTRY_MILITARY_GROUPS.map((group) => (
            <div
              key={group.id}
              className="bg-slate-950/50 border border-slate-800 rounded-xl p-4 flex flex-col gap-3"
            >
              <h4 className="text-xs font-semibold text-emerald-300">{group.title}</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {group.items.map((item) => (
                  <div key={item.key} className="flex flex-col gap-1">
                    <label className="text-xs text-slate-400">{item.label}</label>
                    <input
                      type="number"
                      min={0}
                      dir="ltr"
                      value={draft.military[item.key] ?? 0}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          military: {
                            ...draft.military,
                            [item.key]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          },
                        })
                      }
                      className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </form>
    </div>

    {/* Leader Registry & History + WOP Export */}
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
            <Crown className="w-4 h-4 text-emerald-400" />
            لیست لیدرهای کشورها و تاریخچه لیدر شدن / دیموت شدن
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            تمامی لیدرها به صورت ماندگار در دیتابیس حفظ می‌شوند تا زمانی که مالک آن‌ها را دیموت/حذف کند. خروجی کامل با طرح اختصاصی WOP آماده دانلود است.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={buildApiUrl('/api/leaders/export?format=html')}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            خروجی HTML (طرح WOP)
          </a>
          <a
            href={buildApiUrl('/api/leaders/export?format=txt')}
            className="px-3.5 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            خروجی TXT (طرح WOP)
          </a>
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-800 rounded-lg">
        <table className="w-full text-xs text-right">
          <thead className="bg-slate-950 text-slate-300 border-b border-slate-800">
            <tr>
              <th className="px-3.5 py-2.5 font-semibold">کشور</th>
              <th className="px-3.5 py-2.5 font-semibold">لیدر</th>
              <th className="px-3.5 py-2.5 font-semibold">آیدی عددی</th>
              <th className="px-3.5 py-2.5 font-semibold">تاریخ لیدر شدن</th>
              <th className="px-3.5 py-2.5 font-semibold">تاریخ دیموت شدن</th>
              <th className="px-3.5 py-2.5 font-semibold">روش / وضعیت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
            {(state.db.leaderHistory ?? []).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                  هنوز هیچ رکورد انتصاب یا دیموت لیدری ثبت نشده است.
                </td>
              </tr>
            ) : (
              (state.db.leaderHistory ?? []).slice(0, 40).map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-900/50">
                  <td className="px-3.5 py-2 font-medium text-slate-100">{rec.countryName}</td>
                  <td className="px-3.5 py-2 text-slate-200">
                    {rec.leaderName}
                    {rec.leaderUsername ? (
                      <span className="text-slate-400 font-mono-tabular mr-1.5">@{rec.leaderUsername}</span>
                    ) : null}
                  </td>
                  <td className="px-3.5 py-2 font-mono-tabular text-slate-300">{rec.leaderId}</td>
                  <td className="px-3.5 py-2 font-mono-tabular text-emerald-300">{formatTehranDate(rec.assignedAt)}</td>
                  <td className="px-3.5 py-2 font-mono-tabular text-rose-300">
                    {rec.demotedAt ? formatTehranDate(rec.demotedAt) : '— (فعال)'}
                  </td>
                  <td className="px-3.5 py-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                        rec.demotedAt
                          ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {rec.demotedAt ? 'دیموت شده' : `لیدر فعلی (${rec.assignedMethod})`}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
    </div>
  );
};
