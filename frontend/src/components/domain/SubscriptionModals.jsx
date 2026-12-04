import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import EntityModal from '../forms/EntityModal.jsx';
import { DiscountsAPI, MembersAPI, PaymentsAPI, PlansAPI, SubscriptionsAPI, errorMessage } from '../../services/api.js';
import { useI18n } from '../../contexts/I18nContext.jsx';
import { toInputDay } from '../../utils/format.js';

const METHODS = ['cash', 'card', 'bank_transfer', 'online', 'other'];

/** Assign (or renew) a subscription. Pass `member` to fix the member, or leave it out to pick one. Pass `renewFrom` for a renewal. */
export function SubscriptionModal({ open, onClose, member, renewFrom, onDone }) {
  const { t, e, money } = useI18n();
  const [plans, setPlans] = useState([]);
  const [members, setMembers] = useState([]);
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    if (!open) return;
    setQuote(null);
    PlansAPI.list({ active: true, limit: 100 }).then((r) => setPlans(r.data)).catch(() => {});
    if (!member && !renewFrom) MembersAPI.list({ status: 'active', limit: 100 }).then((r) => setMembers(r.data)).catch(() => {});
  }, [open, member, renewFrom]);

  const fields = useMemo(() => [
    ...(!member && !renewFrom ? [{ name: 'member_id', label: t('field.member'), type: 'select', required: true, span: 2, emptyLabel: t('common.select'), options: members.map((m) => ({ value: m.id, label: `${m.full_name} (${m.member_code})` })) }] : []),
    { name: 'plan_id', label: t('field.plan'), type: 'select', required: true, span: 2, emptyLabel: t('common.select'), options: plans.map((p) => ({ value: p.id, label: `${p.name} · ${money(p.price)} · ${p.duration_days} ${t('common.days')}` })) },
    ...(!renewFrom ? [{ name: 'start_date', label: t('field.start_date'), type: 'date', min: toInputDay() }] : []),
    { name: 'discount_code', label: t('field.discount_code'), hint: t('sub.discount_hint') },
    { name: 'pay_now', label: t('sub.pay_now'), type: 'number', min: 0, step: '0.01', hint: t('sub.pay_now_hint') },
    { name: 'method', label: t('field.method'), type: 'select', required: true, options: METHODS.map((m) => ({ value: m, label: e(m) })), show: (v) => Number(v.pay_now) > 0 },
    { name: 'notes', label: t('field.notes'), span: 2 },
  ], [member, renewFrom, members, plans, t, e, money]);

  const checkCode = async (v) => {
    if (!v.discount_code || !v.plan_id) { setQuote(null); return; }
    try { const r = await DiscountsAPI.validate({ code: v.discount_code.toUpperCase(), plan_id: Number(v.plan_id) }); setQuote({ ok: true, ...r.data }); }
    catch (err) { setQuote({ ok: false, message: errorMessage(err) }); }
  };

  const submit = async (v) => {
    const payment = Number(v.pay_now) > 0 ? { amount: Number(v.pay_now), method: v.method || 'cash' } : undefined;
    const common = { discount_code: v.discount_code ? v.discount_code.toUpperCase() : undefined, payment };
    if (renewFrom) await SubscriptionsAPI.renew(renewFrom.id, { plan_id: v.plan_id ? Number(v.plan_id) : undefined, ...common });
    else await SubscriptionsAPI.create({ member_id: Number(member?.id || v.member_id), plan_id: Number(v.plan_id), start_date: v.start_date || undefined, notes: v.notes || undefined, ...common });
    onDone?.();
  };

  return (
    <EntityModal open={open} onClose={onClose} title={renewFrom ? t('sub.renew') : t('sub.new')} fields={fields}
      initial={{ plan_id: renewFrom ? renewFrom.plan_id : '', method: 'cash' }} onSubmit={submit}>
      {(values) => (
        <div className="flex items-center gap-2">
          {member && <p className="text-sm text-muted">{t('field.member')}: <span className="font-semibold text-white">{member.full_name}</span></p>}
          {renewFrom && <p className="text-sm text-muted">{t('field.member')}: <span className="font-semibold text-white">{renewFrom.member_name}</span></p>}
          {values.discount_code && values.plan_id && <button type="button" className="btn btn-secondary ms-auto !py-1 text-xs" onClick={() => checkCode(values)}>{t('sub.check_code')}</button>}
          {quote && <p role="status" className={`text-xs ${quote.ok ? 'text-emerald-400' : 'text-[#ff6b86]'}`}>{quote.ok ? t('sub.discount_ok', { off: money(quote.discount_amount), total: money(quote.final_price) }) : quote.message}</p>}
        </div>
      )}
    </EntityModal>
  );
}

/** Record a manual payment against a member (optionally against one subscription). */
export function PaymentModal({ open, onClose, member, subscription, onDone }) {
  const { t, e, money } = useI18n();
  const [members, setMembers] = useState([]);
  const [subs, setSubs] = useState([]);
  const [memberId, setMemberId] = useState(member?.id || subscription?.member_id || '');

  useEffect(() => {
    if (!open) return;
    setMemberId(member?.id || subscription?.member_id || '');
    if (!member && !subscription) MembersAPI.list({ limit: 100 }).then((r) => setMembers(r.data)).catch(() => {});
  }, [open, member, subscription]);
  useEffect(() => {
    if (!open || !memberId || subscription) return;
    SubscriptionsAPI.list({ member_id: memberId, limit: 50 }).then((r) => setSubs(r.data.filter((s) => Number(s.balance_due) > 0 && ['active', 'pending', 'frozen', 'expired'].includes(s.status)))).catch(() => setSubs([]));
  }, [open, memberId, subscription]);

  const fields = [
    ...(!member && !subscription ? [{ name: 'member_id', label: t('field.member'), type: 'select', required: true, span: 2, emptyLabel: t('common.select'), options: members.map((m) => ({ value: m.id, label: `${m.full_name} (${m.member_code})` })) }] : []),
    ...(!subscription ? [{ name: 'subscription_id', label: t('field.subscription'), type: 'select', span: 2, emptyLabel: t('pay.no_subscription'), options: subs.map((s) => ({ value: s.id, label: `${s.plan_name} · ${t('pay.balance')}: ${money(s.balance_due)}` })) }] : []),
    { name: 'amount', label: t('field.amount'), type: 'number', required: true, min: 0.01, step: '0.01', hint: subscription ? t('pay.balance_hint', { amount: money(subscription.balance_due) }) : undefined },
    { name: 'method', label: t('field.method'), type: 'select', required: true, options: METHODS.map((m) => ({ value: m, label: e(m) })) },
    { name: 'status', label: t('field.status'), type: 'select', required: true, options: [{ value: 'paid', label: e('paid') }, { value: 'pending', label: e('pending') }] },
    { name: 'reference', label: t('field.reference') },
    { name: 'notes', label: t('field.notes'), span: 2 },
  ];
  return (
    <EntityModal open={open} onClose={onClose} title={t('pay.record')} fields={fields}
      initial={{ method: 'cash', status: 'paid', amount: subscription ? subscription.balance_due : '' }}
      onSubmit={async (v) => {
        await PaymentsAPI.create({ member_id: Number(member?.id || subscription?.member_id || v.member_id), subscription_id: subscription ? subscription.id : v.subscription_id ? Number(v.subscription_id) : undefined, amount: Number(v.amount), method: v.method, status: v.status, reference: v.reference || undefined, notes: v.notes || undefined });
        toast.success(t('pay.recorded'));
        onDone?.();
      }}
      successMessage={false}
      onValuesChange={(v) => { if (v.member_id && v.member_id !== memberId) setMemberId(v.member_id); }} />
  );
}
