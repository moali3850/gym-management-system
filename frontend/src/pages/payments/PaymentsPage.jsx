import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Wallet, Undo2, Receipt } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { PaymentsAPI } from '../../services/api.js';
import { PageHeader, SearchInput, FilterSelect, StatCard, DateRange } from '../../components/common/Misc.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import { PaymentModal } from '../../components/domain/SubscriptionModals.jsx';
import { RefundButton } from '../../components/domain/Actions.jsx';

export default function PaymentsPage() {
  const { t, e, dateTime, money } = useI18n();
  const { can, user } = useAuth();
  const staff = can('payments:write');
  const q = useListQuery();
  const range = { from: q.filters.from, to: q.filters.to };
  const { data, meta, loading, error, reload } = useFetch(() => PaymentsAPI.list(q.params), [q.key]);
  const summary = useFetch(() => PaymentsAPI.summary(range), [range.from, range.to], { enabled: staff });
  const [modal, setModal] = useState(false);
  const refresh = () => { reload(); summary.reload(); };
  const s = summary.data;

  const columns = [
    { key: 'date', label: t('field.date'), sortable: true, render: (p) => dateTime(p.paid_at) },
    ...(user.role !== 'member' ? [{ key: 'member', label: t('field.member'), sortable: true, render: (p) => <div><Link to={`/members/${p.member_id}`} className="font-semibold hover:text-brand">{p.member_name}</Link><p className="text-xs text-muted">{p.member_code}</p></div> }] : []),
    { key: 'plan', label: t('field.plan'), render: (p) => p.plan_name || '—' },
    { key: 'type', label: t('field.type'), render: (p) => <Badge value={p.type} /> },
    { key: 'amount', label: t('field.amount'), sortable: true, render: (p) => <span className={`font-bold tabular-nums ${p.type === 'refund' ? 'text-[#ff6b86]' : ''}`}>{p.type === 'refund' ? '−' : ''}{money(p.amount)}</span> },
    { key: 'method', label: t('field.method'), render: (p) => e(p.method) },
    { key: 'status', label: t('field.status'), render: (p) => <Badge value={p.status} /> },
    { key: 'reference', label: t('field.reference'), render: (p) => p.reference || '—' },
    ...(can('payments:refund') ? [{ key: 'actions', label: '', render: (p) => <RefundButton payment={p} onDone={refresh} /> }] : []),
  ];

  return (
    <>
      <PageHeader title={t('nav.payments')} subtitle={t('pay.subtitle')} actions={staff && <Button icon={Plus} onClick={() => setModal(true)}>{t('pay.record')}</Button>} />
      {staff && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard loading={summary.loading && !s} label={t('pay.net_revenue')} value={s && money(s.net)} icon={Wallet} accent />
          <StatCard loading={summary.loading && !s} label={t('pay.gross')} value={s && money(s.gross)} icon={Receipt} />
          <StatCard loading={summary.loading && !s} label={t('pay.refunds')} value={s && money(s.refunds)} icon={Undo2} />
          <StatCard loading={summary.loading && !s} label={t('pay.pending')} value={s && money(s.pending)} icon={Wallet} />
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {user.role !== 'member' && <SearchInput value={q.search} onChange={q.setSearch} placeholder={t('pay.search')} />}
        <FilterSelect value={q.filters.status} onChange={(v) => q.setFilter('status', v)} placeholder={t('field.status')} options={['paid', 'pending', 'failed', 'partially_refunded', 'refunded'].map((x) => ({ value: x, label: e(x) }))} />
        <FilterSelect value={q.filters.method} onChange={(v) => q.setFilter('method', v)} placeholder={t('field.method')} options={['cash', 'card', 'bank_transfer', 'online', 'other'].map((x) => ({ value: x, label: e(x) }))} />
        <DateRange from={q.filters.from} to={q.filters.to} onFrom={(v) => q.setFilter('from', v)} onTo={(v) => q.setFilter('to', v)} />
      </div>
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} sort={q.sort} onSort={q.setSort} empty={{ title: t('pay.empty') }} />
      <PaymentModal open={modal} onClose={() => setModal(false)} onDone={refresh} />
    </>
  );
}
