import React, { useState } from 'react';
import { Ban, CheckCircle, Megaphone, Plus, Trash2 } from 'lucide-react';
import type { AdminRecord, AppStatePayload } from '../types.ts';
import { apiFetch } from '../lib/apiClient.ts';

interface Props {
  state: AppStatePayload;
  onStateUpdate: (next: AppStatePayload) => void;
}

export const AdminsUsersPanel: React.FC<Props> = ({ state, onStateUpdate }) => {
  const { db, ownerIds } = state;
  const [selectedAdmin, setSelectedAdmin] = useState<AdminRecord | null>(db.admins[0] ?? null);
  const [newAdminId, setNewAdminId] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [banUserId, setBanUserId] = useState('');
  const [banReason, setBanReason] = useState('');
  const [broadcastText, setBroadcastText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const usersList = Object.values(db.users).sort((a, b) => (a.lastSeenAt < b.lastSeenAt ? 1 : -1));
  const bannedList = Object.values(db.bannedUsers);

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await apiFetch('/api/admins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: Number(newAdminId), fullName: newAdminName }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'خطا در افزودن ادمین');
      return;
    }
    setNewAdminId('');
    setNewAdminName('');
    onStateUpdate(data);
  }

  async function handleDeleteAdmin(userId: number) {
    const res = await apiFetch(`/api/admins/${userId}`, { method: 'DELETE' });
    const data = await res.json();
    if (selectedAdmin?.userId === userId) setSelectedAdmin(null);
    onStateUpdate(data);
  }

  async function handleBanUser(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await apiFetch('/api/bans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: Number(banUserId), reason: banReason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'خطا در بن کردن کاربر');
      return;
    }
    setBanUserId('');
    setBanReason('');
    onStateUpdate(data);
  }

  async function handleUnbanUser(userId: number) {
    const res = await apiFetch(`/api/bans/${userId}`, { method: 'DELETE' });
    const data = await res.json();
    onStateUpdate(data);
  }

  async function handleBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    const res = await apiFetch('/api/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: broadcastText }),
    });
    const data = await res.json();
    setBroadcastText('');
    onStateUpdate(data);
  }

  return (
    <div className="flex flex-col gap-6">
      {errorMsg && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-300 text-xs">
          {errorMsg}
        </div>
      )}

      {/* Top Row: Admins Management & Ban Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Admins Section */}
        <section className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">ادمین‌های ربات</h2>
            <span className="text-xs text-slate-400 font-mono-tabular">
              {db.admins.length} ادمین · {ownerIds.length} مالک سورس
            </span>
          </div>

          <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="number"
              dir="ltr"
              value={newAdminId}
              onChange={(e) => setNewAdminId(e.target.value)}
              placeholder="آیدی عددی ادمین"
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
              required
            />
            <input
              type="text"
              value={newAdminName}
              onChange={(e) => setNewAdminName(e.target.value)}
              placeholder="نام ادمین"
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              افزودن ادمین
            </button>
          </form>

          <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg overflow-hidden">
            {db.admins.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">هیچ ادمینی ثبت نشده است.</div>
            ) : (
              db.admins.map((admin) => (
                <button
                  key={admin.userId}
                  type="button"
                  onClick={() => setSelectedAdmin(admin)}
                  className={`w-full px-4 py-2.5 flex items-center justify-between text-right text-xs transition-colors ${
                    selectedAdmin?.userId === admin.userId ? 'bg-slate-800' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <span className="font-medium text-slate-200">{admin.fullName}</span>
                  <span className="font-mono-tabular text-slate-400">{admin.userId}</span>
                </button>
              ))
            )}
          </div>

          {selectedAdmin && (
            <div className="p-4 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-4">
              <div className="text-xs flex flex-col gap-1">
                <div className="font-semibold text-slate-100">{selectedAdmin.fullName}</div>
                <div className="text-slate-400 font-mono-tabular">
                  ID: {selectedAdmin.userId} · {selectedAdmin.username ? `@${selectedAdmin.username}` : 'بدون یوزرنیم'}
                </div>
                <div className="text-slate-500">
                  دسترسی پی‌وی: فقط گزینه ۹ (بن کاربر)
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteAdmin(selectedAdmin.userId)}
                className="px-3 py-2 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف ادمین
              </button>
            </div>
          )}
        </section>

        {/* Ban / Unban Section */}
        <section className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">بن و مسدودسازی کاربران (گزینه ۹)</h2>
            <span className="text-xs text-slate-400 font-mono-tabular">{bannedList.length} مسدود</span>
          </div>

          <form onSubmit={handleBanUser} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="number"
              dir="ltr"
              value={banUserId}
              onChange={(e) => setBanUserId(e.target.value)}
              placeholder="آیدی عددی کاربر"
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
              required
            />
            <input
              type="text"
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder="دلیل بن (اختیاری)"
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Ban className="w-3.5 h-3.5" />
              بن کردن کاربر
            </button>
          </form>

          <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg overflow-hidden max-h-[240px] overflow-y-auto">
            {bannedList.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">هیچ کاربری بن نشده است.</div>
            ) : (
              bannedList.map((b) => (
                <div key={b.userId} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="text-slate-200 font-medium truncate">
                      {b.fullName || 'کاربر'} <span className="font-mono-tabular text-slate-400">({b.userId})</span>
                    </div>
                    <div className="text-slate-500 truncate">{b.reason}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnbanUser(b.userId)}
                    className="px-2.5 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs flex items-center gap-1 shrink-0"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    آنبن
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Broadcast & Shop Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <h2 className="text-base font-semibold text-slate-100">ارسال پیام همگانی (گزینه ۴)</h2>
          <form onSubmit={handleBroadcast} className="flex flex-col gap-3">
            <textarea
              rows={3}
              value={broadcastText}
              onChange={(e) => setBroadcastText(e.target.value)}
              placeholder="متن اطلاعیه همگانی برای ارسال به تمام اعضا و گروه‌های متصل..."
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={!broadcastText.trim()}
              className="self-start px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1.5"
            >
              <Megaphone className="w-3.5 h-3.5" />
              ارسال پیام همگانی
            </button>
          </form>

          <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg overflow-hidden max-h-[180px] overflow-y-auto">
            {db.broadcasts.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">هنوز پیام همگانی ثبت نشده است.</div>
            ) : (
              db.broadcasts.map((bc) => (
                <div key={bc.id} className="px-4 py-2.5 text-xs flex flex-col gap-1">
                  <div className="text-slate-200">{bc.message}</div>
                  <div className="text-slate-500 font-mono-tabular">
                    کاربران: {bc.sentToUsers} · گروه‌ها: {bc.sentToGroups} · {new Date(bc.sentAt).toLocaleString('fa-IR')}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">خریدهای فروشگاه (گزینه ۸)</h2>
            <span className="text-xs text-slate-400 font-mono-tabular">{db.shopPurchases.length} خرید</span>
          </div>
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg overflow-hidden max-h-[290px] overflow-y-auto">
            {db.shopPurchases.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                هنوز خریدی در فروشگاه (شاپ) ثبت نشده است.
              </div>
            ) : (
              db.shopPurchases.map((p) => (
                <div key={p.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="text-slate-200 font-medium">{p.itemName}</div>
                    <div className="text-slate-400">{p.countryName} · {p.buyerName}</div>
                  </div>
                  <span className="font-mono-tabular text-amber-300">
                    {p.cost.toLocaleString('en-US')} {p.currency === 'diamonds' ? 'الماس' : 'دلار'}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Registered Members Table */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">آمار ممبرهای ثبت‌شده ربات (گزینه ۳)</h2>
          <span className="text-xs text-slate-400 font-mono-tabular">{usersList.length} کاربر</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-4 py-3 font-medium">نام کاربر</th>
                <th className="px-4 py-3 font-medium">آیدی عددی</th>
                <th className="px-4 py-3 font-medium">یوزرنیم</th>
                <th className="px-4 py-3 font-medium">تعداد پیام</th>
                <th className="px-4 py-3 font-medium">آخرین فعالیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {usersList.map((u) => (
                <tr key={u.userId} className="hover:bg-slate-800/30">
                  <td className="px-4 py-2.5 text-slate-200 font-medium">{u.fullName}</td>
                  <td className="px-4 py-2.5 font-mono-tabular text-slate-300">{u.userId}</td>
                  <td className="px-4 py-2.5 font-mono-tabular text-slate-400">
                    {u.username ? `@${u.username}` : '—'}
                  </td>
                  <td className="px-4 py-2.5 font-mono-tabular text-slate-300">{u.messageCount}</td>
                  <td className="px-4 py-2.5 font-mono-tabular text-slate-400">
                    {new Date(u.lastSeenAt).toLocaleString('fa-IR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
