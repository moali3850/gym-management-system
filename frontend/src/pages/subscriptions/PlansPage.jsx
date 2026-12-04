import { useState } from 'react';
import { toast } from 'react-toastify';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import { PlansAPI, errorMessage } from '../../services/api.js';
import { PageHeader } from '../../components/common/Misc.jsx';
import { EmptyState, ErrorState, Skeleton } from '../../components/common/Feedback.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import { ConfirmDialog } from '../../components/common/Modal.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';

export default function PlansPage() {
  const { t, money } = useI18n();
  const { can } = useAuth();
  const write = can('plans:write');
  const { data, loading, error, reload } = useFetch(() => PlansAPI.list({ limit: 100 }));
  const [modal, setModal] = useState(null);
  const [toRemove, setToRemove] = useState(null);

  const fields = [
    { name: 'name', label: t('field.name'), required: true },
    { name: 'price', label: t('field.price'), type: 'number', required: true, min: 0, step: '0.01' },
    { name: 'duration_days', label: t('plan.duration_days'), type: 'number', required: true, min: 1, step: '1', hint: t('plan.duration_hint') },
    { name: 'is_active', label: t('field.status'), type: 'checkbox', checkLabel: t('plan.available') },
    { name: 'description', label: t('field.description'), type: 'textarea' },
    { name: 'features', label: t('plan.features'), type: 'textarea', rows: 4, hint: t('plan.features_hint') },
  ];
  const save = async (v) => {
    const body = { name: v.name, price: Number(v.price), duration_days: Number(v.duration_days), is_active: !!v.is_active, description: v.description || '', features: String(v.features || '').split('\n').map((s) => s.trim()).filter(Boolean) };
    if (modal.id) await PlansAPI.update(modal.id, body); else await PlansAPI.create(body);
    reload();
  };
  const remove = async () => {
    try { const r = await PlansAPI.remove(toRemove.id); toast.success(r.data.deactivated ? t('plan.deactivated') : t('common.deleted')); setToRemove(null); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader title={t('nav.plans')} subtitle={t('plan.subtitle')} actions={write && <Button icon={Plus} onClick={() => setModal({})}>{t('plan.add')}</Button>} />
      {error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div>
        : loading && !data ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-72" />)}</div>
        : !data?.length ? <div className="card"><EmptyState title={t('plan.empty')} /></div>
        : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.map((p) => (
              <div key={p.id} className={`card flex flex-col p-5 ${!p.is_active ? 'opacity-60' : ''}`}>
                <div className="flex items-start justify-between gap-2"><h2 className="text-lg font-bold">{p.name}</h2>{!p.is_active && <Badge value="inactive" />}</div>
                <p className="mt-3 text-3xl font-extrabold">{money(p.price)}</p>
                <p className="text-sm text-muted">{p.duration_days} {t('common.days')}</p>
                {p.description && <p className="mt-3 text-sm text-muted">{p.description}</p>}
                <ul className="mt-4 flex-1 space-y-2 text-sm">{(p.features || []).map((f) => <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{f}</li>)}</ul>
                {write && (
                  <div className="mt-5 flex items-center gap-2 border-t border-line pt-3">
                    <Button size="sm" variant="secondary" onClick={() => setModal(p)}>{t('common.edit')}</Button>
                    <span className="text-xs text-muted">{t('plan.active_subs', { n: p.active_subscriptions })}</span>
                    <Button size="sm" variant="ghost" icon={Trash2} className="ms-auto" onClick={() => setToRemove(p)} aria-label={t('common.delete')} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      <EntityModal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? t('plan.edit') : t('plan.add')} fields={fields}
        initial={modal?.id ? { ...modal, features: (modal.features || []).join('\n') } : { is_active: true, features: '' }} onSubmit={save} />
      <ConfirmDialog open={!!toRemove} onClose={() => setToRemove(null)} onConfirm={remove} title={t('common.delete')} message={t('plan.delete_confirm', { name: toRemove?.name })} confirmLabel={t('common.delete')} />
    </>
  );
}
