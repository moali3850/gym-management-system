import { useState } from 'react';
import { toast } from 'react-toastify';
import { Ban, CreditCard, PauseCircle, PlayCircle, RefreshCw, Undo2 } from 'lucide-react';
import Button from '../common/Button.jsx';
import { ConfirmDialog } from '../common/Modal.jsx';
import EntityModal from '../forms/EntityModal.jsx';
import { PaymentModal, SubscriptionModal } from './SubscriptionModals.jsx';
import { PaymentsAPI, SubscriptionsAPI, errorMessage } from '../../services/api.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';

/** Buttons for one subscription row: pay balance, renew, freeze/unfreeze, cancel. Staff only (the API enforces it as well). */
export function SubscriptionActions({ sub, onChange }) {
  const { t } = useI18n();
  const { can } = useAuth();
  const [dlg, setDlg] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!can('subscriptions:write')) return null;

  const run = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); setDlg(null); onChange?.(); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  const live = ['active', 'pending', 'frozen'].includes(sub.status);
  return (
    <div className="flex flex-wrap justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      {Number(sub.balance_due) > 0 && sub.status !== 'cancelled' && can('payments:write') && <Button size="sm" variant="ghost" icon={CreditCard} onClick={() => setDlg('pay')}>{t('pay.collect')}</Button>}
      {['active', 'expired'].includes(sub.status) && <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => setDlg('renew')}>{t('sub.renew')}</Button>}
      {sub.status === 'active' && sub.start_date <= new Date().toISOString().slice(0, 10) && <Button size="sm" variant="ghost" icon={PauseCircle} onClick={() => setDlg('freeze')}>{t('sub.freeze')}</Button>}
      {sub.status === 'frozen' && <Button size="sm" variant="ghost" icon={PlayCircle} loading={busy} onClick={() => run(() => SubscriptionsAPI.unfreeze(sub.id), t('sub.unfrozen'))}>{t('sub.unfreeze')}</Button>}
      {live && <Button size="sm" variant="ghost" icon={Ban} onClick={() => setDlg('cancel')} aria-label={t('sub.cancel')} />}

      <PaymentModal open={dlg === 'pay'} onClose={() => setDlg(null)} subscription={sub} onDone={onChange} />
      <SubscriptionModal open={dlg === 'renew'} onClose={() => setDlg(null)} renewFrom={sub} onDone={onChange} />
      <EntityModal open={dlg === 'freeze'} onClose={() => setDlg(null)} title={t('sub.freeze')} size="sm" fields={[{ name: 'reason', label: t('sub.freeze_reason'), span: 2, hint: t('sub.freeze_hint') }]}
        initial={{ reason: '' }} onSubmit={async (v) => { await SubscriptionsAPI.freeze(sub.id, { reason: v.reason }); onChange?.(); }} successMessage={t('sub.frozen')} />
      <ConfirmDialog open={dlg === 'cancel'} onClose={() => setDlg(null)} loading={busy} title={t('sub.cancel')} message={t('sub.cancel_confirm')} confirmLabel={t('sub.cancel')}
        onConfirm={() => run(() => SubscriptionsAPI.cancel(sub.id), t('sub.cancelled'))} />
    </div>
  );
}

export function RefundButton({ payment, onDone }) {
  const { t, money } = useI18n();
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  if (!can('payments:refund') || payment.type !== 'payment' || !['paid', 'partially_refunded'].includes(payment.status)) return null;
  return (
    <>
      <Button size="sm" variant="ghost" icon={Undo2} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>{t('pay.refund')}</Button>
      <EntityModal open={open} onClose={() => setOpen(false)} title={t('pay.refund')} size="sm"
        fields={[{ name: 'amount', label: t('field.amount'), type: 'number', required: true, min: 0.01, step: '0.01', hint: t('pay.refund_hint', { amount: money(payment.amount) }) }, { name: 'reason', label: t('field.reason'), span: 2 }]}
        initial={{ amount: '', reason: '' }} onSubmit={async (v) => { await PaymentsAPI.refund(payment.id, { amount: Number(v.amount), reason: v.reason || undefined }); onDone?.(); }} successMessage={t('pay.refunded')} />
    </>
  );
}
