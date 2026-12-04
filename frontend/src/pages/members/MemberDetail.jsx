import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CreditCard, Pencil, Plus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import { MembersAPI } from '../../services/api.js';
import { Avatar, DetailRow, Tabs } from '../../components/common/Misc.jsx';
import { ErrorState, PageSpinner } from '../../components/common/Feedback.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';
import { PaymentModal, SubscriptionModal } from '../../components/domain/SubscriptionModals.jsx';
import { RefundButton, SubscriptionActions } from '../../components/domain/Actions.jsx';
import { memberFields } from './memberFields.js';


function History({ id, table, columns, emptyKey, refreshKey }) {
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch(() => MembersAPI.history(id, table, { page, limit: 10 }), [id, table, page, refreshKey]);
  const { t } = useI18n();
  return <DataTable columns={columns(reload)} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={setPage} empty={{ title: t(emptyKey) }} />;
}

export default function MemberDetail() {
  const { id } = useParams();
  const { t, e, date, dateTime, money, isRtl } = useI18n();
  const { can, user } = useAuth();
  const { data: m, loading, error, reload } = useFetch(() => MembersAPI.get(id), [id]);
  const [tab, setTab] = useState('overview');
  const [modal, setModal] = useState(null);
  const [tick, setTick] = useState(0);
  const refresh = () => { reload(); setTick((n) => n + 1); };
  const Back = isRtl ? ArrowRight : ArrowLeft;

  if (loading && !m) return <PageSpinner />;
  if (error || !m) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;

  const staff = can('members:write');
  const tabs = [{ value: 'overview', label: t('member.overview') }];
  if (can('subscriptions:read')) tabs.push({ value: 'subscriptions', label: t('nav.subscriptions') });
  if (can('payments:read')) tabs.push({ value: 'payments', label: t('nav.payments') });
  if (can('attendance:read')) tabs.push({ value: 'attendance', label: t('nav.attendance') });

  const subCols = (reloadFn) => [
    { key: 'plan', label: t('field.plan'), render: (s) => <span className="font-semibold">{s.plan_name}</span> },
    { key: 'start', label: t('field.start_date'), render: (s) => date(s.start_date) },
    { key: 'end', label: t('field.end_date'), render: (s) => date(s.end_date) },
    { key: 'status', label: t('field.status'), render: (s) => <Badge value={s.status} /> },
    { key: 'total', label: t('field.total'), render: (s) => money(s.total_amount) },
    ...(staff ? [{ key: 'actions', label: '', render: (s) => <SubscriptionActions sub={{ ...s, member_name: m.full_name }} onChange={() => { reloadFn(); reload(); }} /> }] : []),
  ];
  const payCols = (reloadFn) => [
    { key: 'date', label: t('field.date'), render: (p) => dateTime(p.paid_at) },
    { key: 'type', label: t('field.type'), render: (p) => <Badge value={p.type} /> },
    { key: 'amount', label: t('field.amount'), render: (p) => <span className={`font-bold tabular-nums ${p.type === 'refund' ? 'text-[#ff6b86]' : ''}`}>{p.type === 'refund' ? '−' : ''}{money(p.amount)}</span> },
    { key: 'method', label: t('field.method'), render: (p) => e(p.method) },
    { key: 'status', label: t('field.status'), render: (p) => <Badge value={p.status} /> },
    { key: 'actions', label: '', render: (p) => <RefundButton payment={p} onDone={() => { reloadFn(); reload(); }} /> },
  ];
  const attCols = () => [
    { key: 'date', label: t('field.date'), render: (a) => date(a.check_in_date) },
    { key: 'in', label: t('att.check_in'), render: (a) => dateTime(a.check_in_at) },
    { key: 'out', label: t('att.check_out'), render: (a) => (a.check_out_at && !a.auto_closed ? dateTime(a.check_out_at) : a.auto_closed ? t('att.auto_closed') : '—') },
  ];
  const cs = m.current_subscription;

  return (
    <>
      {user.role !== 'member' && <Link to="/members" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-white"><Back className="h-4 w-4" />{t('nav.members')}</Link>}
      <div className="card mb-6 flex flex-wrap items-center gap-5 p-5">
        <Avatar src={m.photo_path} name={m.full_name} size="h-20 w-20" className="!text-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-extrabold">{m.full_name}</h1><Badge value={m.status} /><Badge value={m.membership_status} /></div>
          <p className="mt-1 text-sm text-muted">{m.member_code} · {t('field.join_date')} {date(m.join_date)}</p>
          {cs && <p className="mt-1 text-sm">{cs.plan_name} · {t('dash.valid_until', { date: date(cs.end_date) })}</p>}
        </div>
        {staff && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Pencil} onClick={() => setModal('edit')}>{t('common.edit')}</Button>
            <Button icon={Plus} onClick={() => setModal('sub')}>{t('sub.new')}</Button>
            {can('payments:write') && <Button variant="secondary" icon={CreditCard} onClick={() => setModal('pay')}>{t('pay.record')}</Button>}
          </div>
        )}
      </div>

      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'overview' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card p-5">
            <h2 className="mb-2 font-bold">{t('member.personal')}</h2>
            <DetailRow label={t('field.phone')}><span dir="ltr">{m.phone}</span></DetailRow>
            <DetailRow label={t('field.email')}>{m.email}</DetailRow>
            <DetailRow label={t('field.gender')}>{m.gender ? e(m.gender) : null}</DetailRow>
            <DetailRow label={t('field.dob')}>{m.date_of_birth ? date(m.date_of_birth) : null}</DetailRow>
            <DetailRow label={t('field.address')}>{m.address}</DetailRow>
            <DetailRow label={t('field.emergency_name')}>{m.emergency_contact_name}</DetailRow>
            <DetailRow label={t('field.emergency_phone')}><span dir="ltr">{m.emergency_contact_phone}</span></DetailRow>
          </div>
          <div className="card p-5">
            <h2 className="mb-2 font-bold">{t('member.activity')}</h2>
            <DetailRow label={t('member.total_visits')}>{m.total_visits}</DetailRow>
            {can('payments:read') && <DetailRow label={t('member.total_paid')}>{money(m.total_paid)}</DetailRow>}
            <DetailRow label={t('nav.trainers')}>{m.trainers?.length ? m.trainers.map((tr) => tr.full_name).join(', ') : null}</DetailRow>
            {m.notes && <DetailRow label={t('field.notes')}>{m.notes}</DetailRow>}
          </div>
        </div>
      )}
      {tab === 'subscriptions' && <History id={id} table="subscriptions" columns={subCols} emptyKey="sub.empty" refreshKey={tick} />}
      {tab === 'payments' && <History id={id} table="payments" columns={payCols} emptyKey="pay.empty" refreshKey={tick} />}
      {tab === 'attendance' && <History id={id} table="attendance" columns={attCols} emptyKey="att.empty" refreshKey={tick} />}

      <EntityModal open={modal === 'edit'} onClose={() => setModal(null)} title={t('member.edit')} size="lg" fields={memberFields(t, e, false)}
        initial={{ ...m, date_of_birth: m.date_of_birth?.slice?.(0, 10) || '', photo: m.photo_path }}
        onSubmit={async (v) => {
          const fields = memberFields(t, e, false);
          const body = Object.fromEntries(fields.map((f) => f.name).filter((n) => v[n] !== undefined).map((n) => [n, v[n]]));
          if (!body.password) delete body.password;
          if (!(body.photo instanceof File)) delete body.photo;
          await MembersAPI.update(id, body); refresh();
        }} />
      <SubscriptionModal open={modal === 'sub'} onClose={() => setModal(null)} member={m} onDone={refresh} />
      <PaymentModal open={modal === 'pay'} onClose={() => setModal(null)} member={m} onDone={refresh} />
    </>
  );
}
