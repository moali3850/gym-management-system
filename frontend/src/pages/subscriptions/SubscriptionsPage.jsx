import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, CalendarClock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { SubscriptionsAPI } from '../../services/api.js';
import { PageHeader, SearchInput, FilterSelect } from '../../components/common/Misc.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import { SubscriptionModal } from '../../components/domain/SubscriptionModals.jsx';
import { SubscriptionActions } from '../../components/domain/Actions.jsx';

function ExpiringPanel() {
  const { t, date } = useI18n();
  const { data } = useFetch(() => SubscriptionsAPI.expiring(7));
  if (!data?.length) return null;
  return (
    <div className="card mb-6 border-brand/40 p-5">
      <h2 className="mb-3 flex items-center gap-2 font-bold"><CalendarClock className="h-5 w-5 text-brand" />{t('sub.expiring_title', { n: data.length })}</h2>
      <div className="flex flex-wrap gap-2">
        {data.slice(0, 12).map((s) => (
          <Link key={s.id} to={`/members/${s.member_id}`} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm hover:border-brand">
            <span className="font-semibold">{s.member_name}</span> <span className="text-muted">· {date(s.end_date)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function SubscriptionsPage() {
  const { t, e, date, money } = useI18n();
  const { can, user } = useAuth();
  const write = can('subscriptions:write');
  const q = useListQuery();
  const { data, meta, loading, error, reload } = useFetch(() => SubscriptionsAPI.list(q.params), [q.key]);
  const [modal, setModal] = useState(false);

  const columns = [
    ...(user.role !== 'member' ? [{ key: 'member', label: t('field.member'), sortable: true, render: (s) => <div><Link to={`/members/${s.member_id}`} className="font-semibold hover:text-brand">{s.member_name}</Link><p className="text-xs text-muted">{s.member_code}</p></div> }] : []),
    { key: 'plan', label: t('field.plan'), render: (s) => s.plan_name },
    { key: 'start', label: t('field.start_date'), sortable: true, render: (s) => date(s.start_date) },
    { key: 'end', label: t('field.end_date'), sortable: true, render: (s) => date(s.end_date) },
    { key: 'status', label: t('field.status'), render: (s) => <Badge value={s.status} /> },
    { key: 'total', label: t('field.total'), sortable: true, render: (s) => <div><span className="font-semibold">{money(s.total_amount)}</span>{Number(s.discount_amount) > 0 && <p className="text-xs text-muted">−{money(s.discount_amount)}</p>}</div> },
    { key: 'balance', label: t('pay.balance'), render: (s) => (Number(s.balance_due) > 0 && s.status !== 'cancelled' ? <span className="font-semibold text-[#ff6b86]">{money(s.balance_due)}</span> : <span className="text-muted">—</span>) },
    ...(write ? [{ key: 'actions', label: '', render: (s) => <SubscriptionActions sub={s} onChange={reload} /> }] : []),
  ];

  return (
    <>
      <PageHeader title={t('nav.subscriptions')} subtitle={t('sub.subtitle')} actions={write && <Button icon={Plus} onClick={() => setModal(true)}>{t('sub.new')}</Button>} />
      {write && <ExpiringPanel />}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {user.role !== 'member' && <SearchInput value={q.search} onChange={q.setSearch} placeholder={t('sub.search')} />}
        <FilterSelect value={q.filters.status} onChange={(v) => q.setFilter('status', v)} placeholder={t('field.status')} options={['pending', 'active', 'frozen', 'expired', 'cancelled'].map((s) => ({ value: s, label: e(s) }))} />
      </div>
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} sort={q.sort} onSort={q.setSort} empty={{ title: t('sub.empty') }} />
      <SubscriptionModal open={modal} onClose={() => setModal(false)} onDone={reload} />
    </>
  );
}
