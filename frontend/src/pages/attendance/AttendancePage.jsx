import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, DoorClosed, DoorOpen, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { AttendanceAPI, errorCode, errorMessage } from '../../services/api.js';
import { Avatar, DateRange, PageHeader, SearchInput, StatCard } from '../../components/common/Misc.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import { AttendanceChart } from '../../components/charts/Charts.jsx';
import { minutes } from '../../utils/format.js';

const KNOWN = ['MEMBERSHIP_INACTIVE', 'ALREADY_CHECKED_IN', 'NOT_CHECKED_IN', 'MEMBER_NOT_ACTIVE', 'NOT_FOUND'];

/** Front-desk panel: type or scan a member code, then check in / out. Result is shown inline. */
function Desk({ onDone }) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(null);
  const [result, setResult] = useState(null);
  const input = useRef(null);

  const act = async (kind) => {
    const value = code.trim();
    if (!value) return;
    setBusy(kind); setResult(null);
    const body = { member_code: /^\d+$/.test(value) ? `GYM${value.padStart(6, '0')}` : value.toUpperCase() };
    try {
      const r = kind === 'in' ? await AttendanceAPI.checkIn(body) : await AttendanceAPI.checkOut(body);
      setResult({ ok: true, kind, row: r.data });
      setCode(''); onDone();
    } catch (err) {
      const c = errorCode(err);
      setResult({ ok: false, message: KNOWN.includes(c) ? t(`att.err.${c}`) : errorMessage(err), raw: errorMessage(err), code: c });
    } finally { setBusy(null); input.current?.focus(); }
  };

  return (
    <div className={`card mb-6 p-5 transition ${result ? (result.ok ? 'border-emerald-500/50' : 'border-brand/60 shadow-glow') : ''}`}>
      <h2 className="mb-3 font-bold">{t('att.desk')}</h2>
      <form onSubmit={(e) => { e.preventDefault(); act('in'); }} className="flex flex-wrap items-center gap-3">
        <input ref={input} autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('att.code_placeholder')} aria-label={t('att.code_placeholder')} dir="ltr" className="field !w-64 font-mono text-lg tracking-wider" />
        <Button type="submit" icon={DoorOpen} loading={busy === 'in'} disabled={!code.trim()}>{t('att.check_in')}</Button>
        <Button variant="secondary" icon={DoorClosed} loading={busy === 'out'} disabled={!code.trim()} onClick={() => act('out')}>{t('att.check_out')}</Button>
      </form>
      <p className="mt-2 text-xs text-muted">{t('att.desk_hint')}</p>
      {result && (
        <div role="status" className={`mt-4 flex items-center gap-3 rounded-lg border px-4 py-3 ${result.ok ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-brand/40 bg-brand/10'}`}>
          {result.ok ? <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-400" /> : <XCircle className="h-6 w-6 shrink-0 text-brand" />}
          {result.ok ? (
            <><Avatar src={result.row.photo_path} name={result.row.member_name} size="h-10 w-10" />
              <div><p className="font-bold">{result.row.member_name}</p><p className="text-sm text-muted">{result.kind === 'in' ? t('att.checked_in') : t('att.checked_out')}</p></div></>
          ) : <div><p className="font-bold">{result.message}</p>{result.message !== result.raw && <p className="text-sm text-muted">{result.raw}</p>}</div>}
        </div>
      )}
    </div>
  );
}

export default function AttendancePage() {
  const { t, date, time, number } = useI18n();
  const { can, user } = useAuth();
  const staff = can('attendance:write');
  const q = useListQuery();
  const { data, meta, loading, error, reload } = useFetch(() => AttendanceAPI.list(q.params), [q.key]);
  const stats = useFetch(() => AttendanceAPI.stats(), [], { enabled: staff });
  const refresh = () => { reload(); stats.reload(); };
  const s = stats.data;

  const columns = [
    ...(user.role !== 'member' ? [{ key: 'member', label: t('field.member'), sortable: true, render: (a) => <div className="flex items-center gap-3"><Avatar src={a.photo_path} name={a.member_name} size="h-9 w-9" /><div><Link to={`/members/${a.member_id}`} className="font-semibold hover:text-brand">{a.member_name}</Link><p className="text-xs text-muted">{a.member_code}</p></div></div> }] : []),
    { key: 'date', label: t('field.date'), sortable: true, render: (a) => date(a.check_in_date) },
    { key: 'in', label: t('att.check_in'), render: (a) => time(a.check_in_at) },
    { key: 'out', label: t('att.check_out'), render: (a) => (a.check_out_at ? (a.auto_closed ? <Badge tone="gray">{t('att.auto_closed')}</Badge> : time(a.check_out_at)) : <Badge tone="green">{t('att.inside')}</Badge>) },
    { key: 'dur', label: t('att.duration'), render: (a) => (a.auto_closed ? '—' : minutes(a.duration_minutes)) },
  ];

  return (
    <>
      <PageHeader title={t('nav.attendance')} subtitle={t('att.subtitle')} />
      {staff && <Desk onDone={refresh} />}
      {staff && (
        <div className="mb-6 grid gap-4 lg:grid-cols-3">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <StatCard loading={!s} label={t('dash.inside_now')} value={s && number(s.currently_inside)} icon={DoorOpen} accent />
            <StatCard loading={!s} label={t('att.today')} value={s && number(s.today_visits)} icon={CheckCircle2} />
          </div>
          <div className="card p-5 lg:col-span-2"><h2 className="mb-3 font-bold">{t('dash.attendance_chart')}</h2>{s && <AttendanceChart data={s.daily.map((d) => ({ date: d.date, visits: Number(d.visits) }))} />}</div>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {user.role !== 'member' && <SearchInput value={q.search} onChange={q.setSearch} placeholder={t('member.search')} />}
        <DateRange from={q.filters.from} to={q.filters.to} onFrom={(v) => q.setFilter('from', v)} onTo={(v) => q.setFilter('to', v)} />
      </div>
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} sort={q.sort} onSort={q.setSort} empty={{ title: t('att.empty') }} />
    </>
  );
}
