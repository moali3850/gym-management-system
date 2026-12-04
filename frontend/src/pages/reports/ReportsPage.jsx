import { useState } from 'react';
import { toast } from 'react-toastify';
import { Download, Printer } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import { ReportsAPI, errorMessage } from '../../services/api.js';
import { DateRange, PageHeader, StatCard, Tabs } from '../../components/common/Misc.jsx';
import Button from '../../components/common/Button.jsx';
import { EmptyState, ErrorState, Skeleton } from '../../components/common/Feedback.jsx';
import { RevenueChart } from '../../components/charts/Charts.jsx';
import { addDays, toInputDay } from '../../utils/format.js';

const TYPES = ['members', 'attendance', 'revenue', 'subscriptions', 'trainers', 'classes', 'equipment'];
const MONEY_COLS = new Set(['amount', 'price', 'discount_amount', 'total_amount', 'paid', 'cost']);
const DATE_COLS = new Set(['join_date', 'membership_end', 'check_in_date', 'start_date', 'end_date', 'scheduled_for', 'performed_at_day']);
const DATETIME_COLS = new Set(['check_in_at', 'check_out_at', 'paid_at', 'start_at']);
const ENUM_COLS = new Set(['status', 'type', 'method', 'gender', 'membership_status']);

export default function ReportsPage() {
  const { t, e, money, date, dateTime, number } = useI18n();
  const [type, setType] = useState('revenue');
  const [from, setFrom] = useState(addDays(toInputDay(), -29));
  const [to, setTo] = useState(toInputDay());
  const [busy, setBusy] = useState(false);
  const { data: r, loading, error, reload } = useFetch(() => ReportsAPI.run(type, { from, to }), [type, from, to]);

  const cell = (col, v) => {
    if (v === null || v === undefined || v === '') return '—';
    if (MONEY_COLS.has(col)) return money(v);
    if (DATETIME_COLS.has(col)) return dateTime(v);
    if (DATE_COLS.has(col) || (col === 'performed_at' && String(v).length === 10)) return date(v);
    if (ENUM_COLS.has(col)) return e(v);
    return typeof v === 'number' ? number(v) : String(v);
  };
  const download = async () => {
    setBusy(true);
    try {
      const blob = await ReportsAPI.csv(type, { from, to });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${type}-report-${from}_${to}.csv`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  const summaryEntries = r ? Object.entries(r.summary || {}) : [];

  return (
    <>
      <PageHeader title={t('nav.reports')} subtitle={t('report.subtitle')}
        actions={<><Button variant="secondary" icon={Printer} onClick={() => window.print()}>{t('report.print')}</Button><Button icon={Download} loading={busy} onClick={download} disabled={!r?.rows?.length}>{t('report.csv')}</Button></>} />
      <Tabs value={type} onChange={setType} tabs={TYPES.map((x) => ({ value: x, label: t(`report.${x}`) }))} />
      <div className="no-print mb-4"><DateRange from={from} to={to} onFrom={setFrom} onTo={setTo} /></div>

      {error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {loading && !r ? [1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />) : summaryEntries.map(([k, v]) => (
              <StatCard key={k} label={t(`report.s.${k}`)} value={MONEY_COLS.has(k) || ['gross', 'refunds', 'net', 'value'].includes(k) ? money(v) : number(v)} />
            ))}
          </div>
          {type === 'revenue' && r?.chart?.length > 0 && (
            <div className="card mb-4 p-5"><h2 className="mb-3 font-bold">{t('report.net_by_month')}</h2><RevenueChart data={r.chart.map((x) => ({ month: x.month, revenue: Number(x.net) }))} /></div>
          )}
          <div className="card overflow-hidden">
            {loading && !r ? <div className="space-y-2 p-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-8" />)}</div> : !r?.rows?.length ? <EmptyState title={t('report.empty')} /> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse">
                  <thead className="border-b border-line bg-surface/60"><tr>{r.columns.map((c) => <th key={c} className="th">{t(`col.${c}`)}</th>)}</tr></thead>
                  <tbody>{r.rows.slice(0, 500).map((row, i) => (
                    <tr key={i} className="border-b border-line/60 last:border-0 hover:bg-white/[.03]">{r.columns.map((c) => <td key={c} className="td whitespace-nowrap">{cell(c, row[c])}</td>)}</tr>))}
                  </tbody>
                </table>
                {r.rows.length > 500 && <p className="border-t border-line px-4 py-3 text-xs text-muted">{t('report.truncated', { n: number(r.rows.length) })}</p>}
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
