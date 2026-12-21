import type { Country, LeaderHistoryRecord, WopDatabase } from './types.ts';

function escapeHtmlSafe(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatTehranDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleString('fa-IR', { timeZone: 'Asia/Tehran' });
}

export function recordLeaderAssigned(
  db: WopDatabase,
  country: Country,
  params: {
    leaderId: number;
    leaderName: string;
    leaderUsername?: string | null;
    assignedBy: number;
    method: LeaderHistoryRecord['assignedMethod'];
    assignedAt?: string;
  },
): void {
  if (!Array.isArray(db.leaderHistory)) {
    db.leaderHistory = [];
  }
  const nowIso = params.assignedAt || new Date().toISOString();

  // Close any previous still-active entry for this country before opening the new one
  for (const entry of db.leaderHistory) {
    if (entry.countryId === country.id && entry.demotedAt === null) {
      entry.demotedAt = nowIso;
      entry.demotedBy = params.assignedBy;
      entry.demoteReason = 'جایگزینی لیدر جدید توسط مالک';
    }
  }

  country.leaderId = params.leaderId;
  country.leaderName = params.leaderName;
  country.leaderUsername = params.leaderUsername ?? null;
  country.leaderAssignedAt = nowIso;
  country.leaderSetByCommand = true;

  db.leaderHistory.unshift({
    id: `lh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    countryId: country.id,
    countryName: country.name,
    countryFlag: country.flag,
    leaderId: params.leaderId,
    leaderName: params.leaderName,
    leaderUsername: params.leaderUsername ?? null,
    assignedAt: nowIso,
    assignedBy: params.assignedBy,
    assignedMethod: params.method,
    demotedAt: null,
    demotedBy: null,
    demoteReason: null,
  });
}

export function recordLeaderDemoted(
  db: WopDatabase,
  country: Country,
  params: {
    demotedBy: number;
    reason?: string;
  },
): void {
  if (!Array.isArray(db.leaderHistory)) {
    db.leaderHistory = [];
  }
  const nowIso = new Date().toISOString();
  const reason = params.reason || 'دیموت و حذف توسط مالک';

  let closedAny = false;
  for (const entry of db.leaderHistory) {
    if (entry.countryId === country.id && entry.demotedAt === null) {
      entry.demotedAt = nowIso;
      entry.demotedBy = params.demotedBy;
      entry.demoteReason = reason;
      closedAny = true;
    }
  }

  if (!closedAny && country.leaderId !== null) {
    db.leaderHistory.unshift({
      id: `lh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      countryId: country.id,
      countryName: country.name,
      countryFlag: country.flag,
      leaderId: country.leaderId,
      leaderName: country.leaderName || `لیدر (${country.leaderId})`,
      leaderUsername: country.leaderUsername ?? null,
      assignedAt: country.leaderAssignedAt || db.updatedAt || nowIso,
      assignedBy: params.demotedBy,
      assignedMethod: 'migration',
      demotedAt: nowIso,
      demotedBy: params.demotedBy,
      demoteReason: reason,
    });
  }

  country.leaderId = null;
  country.leaderName = null;
  country.leaderUsername = null;
  country.leaderAssignedAt = null;
  country.leaderSetByCommand = false;
}

export function syncExistingLeadersIntoHistory(db: WopDatabase): void {
  if (!Array.isArray(db.leaderHistory)) {
    db.leaderHistory = [];
  }
  for (const country of db.countries) {
    if (country.leaderId !== null) {
      const assignedAt = country.leaderAssignedAt || db.updatedAt || new Date().toISOString();
      if (!country.leaderAssignedAt) {
        country.leaderAssignedAt = assignedAt;
      }
      const hasOpen = db.leaderHistory.some(
        (h) => h.countryId === country.id && h.leaderId === country.leaderId && h.demotedAt === null,
      );
      if (!hasOpen) {
        db.leaderHistory.unshift({
          id: `lh_mig_${country.id}_${country.leaderId}`,
          countryId: country.id,
          countryName: country.name,
          countryFlag: country.flag,
          leaderId: country.leaderId,
          leaderName: country.leaderName || `لیدر (${country.leaderId})`,
          leaderUsername: country.leaderUsername ?? null,
          assignedAt,
          assignedBy: 0,
          assignedMethod: 'migration',
          demotedAt: null,
          demotedBy: null,
          demoteReason: null,
        });
      }
    }
  }
}

export function buildOwnerLeadersSummaryText(db: WopDatabase): string {
  const history = db.leaderHistory ?? [];
  const activeCount = db.countries.filter((c) => c.leaderId !== null).length;
  const demotedCount = history.filter((h) => h.demotedAt !== null).length;

  const countryLines = db.countries.map((c, idx) => {
    if (c.leaderId === null) {
      return `${idx + 1}. ${escapeHtmlSafe(c.name)} — <i>بدون لیدر</i>`;
    }
    const uname = c.leaderUsername ? ` (@${escapeHtmlSafe(c.leaderUsername)})` : '';
    return `${idx + 1}. <b>${escapeHtmlSafe(c.name)}</b>: 👑 <b>${escapeHtmlSafe(c.leaderName || 'لیدر')}</b>${uname} (<code>${c.leaderId}</code>)`;
  });

  const recentDemotions = history
    .filter((h) => h.demotedAt !== null)
    .slice(0, 5)
    .map((h) => {
      return `• <b>${escapeHtmlSafe(h.countryName)}</b> | 👤 ${escapeHtmlSafe(h.leaderName)} (<code>${h.leaderId}</code>)`;
    });

  return [
    '👑 <b>گزارش رسمی لیدرهای کشورها (WOP v' + db.version + ')</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `🌍 <b>کل کشورها:</b> <b>${db.countries.length}</b>  |  🟢 <b>لیدرهای فعال:</b> <b>${activeCount}</b>  |  🔴 <b>سوابق دیموت:</b> <b>${demotedCount}</b>`,
    '━━━━━━━━━━━━━━━━━━━━',
    '📋 <b>وضعیت فعلی کشورها:</b>',
    ...countryLines,
    ...(recentDemotions.length > 0
      ? ['━━━━━━━━━━━━━━━━━━━━', '🕘 <b>آخرین سوابق دیموت‌شده:</b>', ...recentDemotions]
      : []),
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>برای دریافت فایل کامل، فرمت مورد نظر را انتخاب کنید:</b>',
  ].join('\n');
}

export function buildLeaderReportTxt(db: WopDatabase): string {
  const history = db.leaderHistory ?? [];
  const activeCount = db.countries.filter((c) => c.leaderId !== null).length;
  const demotedCount = history.filter((h) => h.demotedAt !== null).length;
  const generatedAt = formatTehranDateTime(new Date().toISOString());

  const lines: string[] = [
    '╔══════════════════════════════════════════════════════════════════════╗',
    '║               WOP WAR BOT COMMAND — OFFICIAL LEADERS REPORT          ║',
    '║                    گزارش جامع لیدرهای کشورها (طرح WOP)               ║',
    '╠══════════════════════════════════════════════════════════════════════╣',
    `║  نسخه دیتابیس: v${db.version}    |    تاریخ گزارش: ${generatedAt}`,
    `║  کل کشورها: ${db.countries.length}    |    لیدرهای فعال: ${activeCount}    |    تعداد دیموت‌ها: ${demotedCount}`,
    '╚══════════════════════════════════════════════════════════════════════╝',
    '',
    '────────────────────────────────────────────────────────────────────────',
    ' [۱] لیست فعلی لیدرهای کشورها (وضعیت پایدار)',
    '────────────────────────────────────────────────────────────────────────',
  ];

  db.countries.forEach((c, idx) => {
    const openRec = history.find((h) => h.countryId === c.id && h.leaderId === c.leaderId && h.demotedAt === null);
    if (c.leaderId === null) {
      lines.push(`  ${idx + 1}. ${c.name} | وضعیت: بدون لیدر (آزاد برای ثبت توسط مالک)`);
    } else {
      const uname = c.leaderUsername ? `@${c.leaderUsername}` : 'ندارد';
      const since = formatTehranDateTime(c.leaderAssignedAt ?? openRec?.assignedAt);
      lines.push(
        `  ${idx + 1}. ${c.name} | لیدر: ${c.leaderName || 'تنظیم‌شده'} | آیدی: ${c.leaderId} | یوزرنیم: ${uname} | تاریخ لیدر شدن: ${since}`,
      );
    }
  });

  lines.push('');
  lines.push('────────────────────────────────────────────────────────────────────────');
  lines.push(' [۲] تاریخچه کامل لیدر شدن و دیموت شدن (Leader & Demote Timeline)');
  lines.push('────────────────────────────────────────────────────────────────────────');

  if (history.length === 0) {
    lines.push('  هنوز سابقه ثبت یا دیموت لیدری ثبت نشده است.');
  } else {
    history.forEach((h, idx) => {
      const statusLabel = h.demotedAt ? '🔴 دیموت‌شده' : '🟢 فعال';
      const uname = h.leaderUsername ? `@${h.leaderUsername}` : 'ندارد';
      const promotedAt = formatTehranDateTime(h.assignedAt);
      const demotedAt = h.demotedAt ? formatTehranDateTime(h.demotedAt) : 'هنوز فعال است';
      const reason = h.demoteReason ? ` | علت: ${h.demoteReason}` : '';
      lines.push(
        `  #${idx + 1} [${statusLabel}] ${h.countryName} — ${h.leaderName} (${h.leaderId} / ${uname})`,
      );
      lines.push(
        `      تاریخ لیدر شدن: ${promotedAt}  |  تاریخ دیموت شدن: ${demotedAt}${reason}`,
      );
    });
  }

  lines.push('');
  lines.push('════════════════════════════════════════════════════════════════════════');
  lines.push(' Generated by WOP War Bot Command · Persistent Database Engine v' + db.version);
  return lines.join('\n');
}

export function buildLeaderReportHtml(db: WopDatabase): string {
  const history = db.leaderHistory ?? [];
  const activeCount = db.countries.filter((c) => c.leaderId !== null).length;
  const demotedCount = history.filter((h) => h.demotedAt !== null).length;
  const generatedAt = escapeHtmlSafe(formatTehranDateTime(new Date().toISOString()));

  const countryRowsHtml = db.countries
    .map((c, idx) => {
      const openRec = history.find((h) => h.countryId === c.id && h.leaderId === c.leaderId && h.demotedAt === null);
      const isLeader = c.leaderId !== null;
      const leaderTitle = isLeader ? escapeHtmlSafe(c.leaderName || 'لیدر کشور') : 'بدون لیدر';
      const leaderIdStr = isLeader ? String(c.leaderId) : '—';
      const uname = isLeader && c.leaderUsername ? `@${escapeHtmlSafe(c.leaderUsername)}` : '—';
      const promoted = isLeader ? escapeHtmlSafe(formatTehranDateTime(c.leaderAssignedAt ?? openRec?.assignedAt)) : '—';
      const badge = isLeader
        ? '<span class="badge active">🟢 فعال</span>'
        : '<span class="badge empty">⚪️ بدون لیدر</span>';

      return `
        <tr>
          <td class="mono">${idx + 1}</td>
          <td class="country-cell">${escapeHtmlSafe(c.name)}</td>
          <td>${badge}</td>
          <td>${leaderTitle}</td>
          <td class="mono" dir="ltr">${leaderIdStr}</td>
          <td class="mono" dir="ltr">${uname}</td>
          <td class="mono">${promoted}</td>
        </tr>`;
    })
    .join('');

  const historyRowsHtml =
    history.length === 0
      ? `<tr><td colspan="7" class="empty-row">هنوز تاریخچه‌ای از ثبت یا دیموت لیدر ثبت نشده است.</td></tr>`
      : history
          .map((h, idx) => {
            const isDemoted = Boolean(h.demotedAt);
            const badge = isDemoted
              ? '<span class="badge demoted">🔴 دیموت‌شده</span>'
              : '<span class="badge active">🟢 فعال</span>';
            const uname = h.leaderUsername ? `@${escapeHtmlSafe(h.leaderUsername)}` : '—';
            const assignedAt = escapeHtmlSafe(formatTehranDateTime(h.assignedAt));
            const demotedAt = h.demotedAt ? escapeHtmlSafe(formatTehranDateTime(h.demotedAt)) : 'هم‌اکنون فعال';
            const reason = h.demoteReason ? escapeHtmlSafe(h.demoteReason) : '—';

            return `
              <tr>
                <td class="mono">${idx + 1}</td>
                <td class="country-cell">${escapeHtmlSafe(h.countryName)}</td>
                <td>${escapeHtmlSafe(h.leaderName)} <span class="sub-id">(${h.leaderId} · ${uname})</span></td>
                <td>${badge}</td>
                <td class="mono">${assignedAt}</td>
                <td class="mono">${demotedAt}</td>
                <td>${reason}</td>
              </tr>`;
          })
          .join('');

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WOP Leaders Report — گزارش رسمی لیدرها</title>
  <style>
    :root {
      --bg: #020617;
      --panel: #0f172a;
      --panel-2: #111c33;
      --border: #1e293b;
      --text: #f1f5f9;
      --muted: #94a3b8;
      --emerald: #10b981;
      --amber: #f59e0b;
      --rose: #f43f5e;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 18px;
      background: radial-gradient(circle at top right, #062c24 0%, var(--bg) 42%);
      color: var(--text);
      font-family: "Vazirmatn", "Segoe UI", Tahoma, sans-serif;
      line-height: 1.6;
    }
    .container { max-width: 1120px; margin: 0 auto; }
    .hero {
      background: linear-gradient(135deg, #064e3b 0%, #0f172a 65%);
      border: 1px solid rgba(16, 185, 129, 0.35);
      border-radius: 16px;
      padding: 24px 28px;
      margin-bottom: 22px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .hero-brand { display: flex; align-items: center; gap: 14px; }
    .crest {
      width: 52px; height: 52px; border-radius: 12px;
      background: rgba(16, 185, 129, 0.16);
      border: 1px solid rgba(16, 185, 129, 0.45);
      display: flex; align-items: center; justify-content: center;
      font-weight: 800; font-size: 16px; color: #34d399; letter-spacing: 1px;
    }
    h1 { margin: 0; font-size: 20px; color: #fff; }
    .subtitle { margin: 4px 0 0; font-size: 13px; color: #a7f3d0; }
    .meta { text-align: left; font-size: 12px; color: var(--muted); }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 14px;
      margin-bottom: 24px;
    }
    .kpi {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px 18px;
    }
    .kpi-label { font-size: 12px; color: var(--muted); }
    .kpi-value { font-size: 24px; font-weight: 700; margin-top: 6px; color: var(--emerald); font-variant-numeric: tabular-nums; }
    .section {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
      margin-bottom: 22px;
    }
    .section-header {
      padding: 15px 20px;
      background: var(--panel-2);
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .section-header h2 { margin: 0; font-size: 15px; color: #fff; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th {
      text-align: right;
      padding: 11px 14px;
      font-size: 12px;
      color: var(--muted);
      background: rgba(2, 6, 23, 0.45);
      border-bottom: 1px solid var(--border);
      white-space: nowrap;
    }
    td {
      padding: 11px 14px;
      border-bottom: 1px solid rgba(30, 41, 59, 0.7);
      vertical-align: middle;
    }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: rgba(15, 23, 42, 0.65); }
    .country-cell { font-weight: 600; color: #f8fafc; white-space: nowrap; }
    .mono { font-variant-numeric: tabular-nums; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
    .sub-id { font-size: 11px; color: var(--muted); display: inline-block; }
    .badge {
      display: inline-block; padding: 3px 9px; border-radius: 6px;
      font-size: 11px; font-weight: 600; white-space: nowrap;
    }
    .badge.active { background: rgba(16, 185, 129, 0.14); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); }
    .badge.demoted { background: rgba(244, 63, 94, 0.14); color: #fda4af; border: 1px solid rgba(244, 63, 94, 0.35); }
    .badge.empty { background: rgba(148, 163, 184, 0.12); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.28); }
    .empty-row { text-align: center; color: var(--muted); padding: 24px; }
    .footer { text-align: center; font-size: 12px; color: var(--muted); padding-top: 6px; }
  </style>
</head>
<body>
  <div class="container">
    <header class="hero">
      <div class="hero-brand">
        <div class="crest">WOP</div>
        <div>
          <h1>گزارش رسمی لیدرهای کشورها و سوابق دیموت</h1>
          <p class="subtitle">WOP War Bot Command · سیستم دیتابیس پایدار (بدون ریست شدن خودکار در آپدیت‌ها)</p>
        </div>
      </div>
      <div class="meta">
        <div>نسخه دیتابیس: <strong>v${db.version}</strong></div>
        <div>تاریخ تولید گزارش: <strong>${generatedAt}</strong></div>
      </div>
    </header>

    <section class="kpi-grid">
      <div class="kpi"><div class="kpi-label">کل کشورها</div><div class="kpi-value">${db.countries.length}</div></div>
      <div class="kpi"><div class="kpi-label">لیدرهای فعال فعلی</div><div class="kpi-value">${activeCount}</div></div>
      <div class="kpi"><div class="kpi-label">کل انتصاب‌های ثبت‌شده</div><div class="kpi-value">${history.length}</div></div>
      <div class="kpi"><div class="kpi-label">تعداد دیموت‌ها</div><div class="kpi-value" style="color: var(--rose)">${demotedCount}</div></div>
    </section>

    <section class="section">
      <div class="section-header">
        <h2>👑 وضعیت فعلی لیدرهای کشورها</h2>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>کشور</th>
              <th>وضعیت</th>
              <th>نام لیدر</th>
              <th>آیدی عددی</th>
              <th>یوزرنیم</th>
              <th>تاریخ لیدر شدن</th>
            </tr>
          </thead>
          <tbody>${countryRowsHtml}</tbody>
        </table>
      </div>
    </section>

    <section class="section">
      <div class="section-header">
        <h2>🕘 تاریخچه کامل لیدر شدن و دیموت شدن</h2>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>کشور</th>
              <th>لیدر</th>
              <th>وضعیت</th>
              <th>تاریخ لیدر شدن</th>
              <th>تاریخ دیموت شدن</th>
              <th>توضیحات / علت</th>
            </tr>
          </thead>
          <tbody>${historyRowsHtml}</tbody>
        </table>
      </div>
    </section>

    <div class="footer">WOP War Bot Command · Persistent Database Archive</div>
  </div>
</body>
</html>`;
}
