import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { DiscountsAPI, PlansAPI, errorMessage } from '../../services/api.js';
import { PageHeader, SearchInput, FilterSelect } from '../../components/common/Misc.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import { ConfirmDialog } from '../../components/common/Modal.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';

export default function DiscountsPage() {
  const { t, e, date, money, number } = useI18n();
  const { can } = useAuth();
  const write = can('discounts:write');
  const q = useListQuery();
  const { data, meta, loading, error, reload } = useFetch(() => DiscountsAPI.list(q.params), [q.key]);
  const [plans, setPlans] = useState([]);
  const [modal, setModal] = useState(null);
  const [toRemove, setToRemove] = useState(null);
  useEffect(() => { PlansAPI.list({ limit: 100 }).then((r) => setPlans(r.data)).catch(() => {}); }, []);

  const fields = [
    { name: 'code', label: t('disc.code'), required: true, hint: t('disc.code_hint') },
    { name: 'name', label: t('field.name'), required: true },
    { name: 'type', label: t('field.type'), type: 'select', required: true, options: [{ value: 'percentage', label: t('disc.percentage') }, { value: 'fixed', label: t('disc.fixed') }] },
    { name: 'value', label: t('disc.value'), type: 'number', required: true, min: 0.01, step: '0.01' },
    { name: 'plan_id', label: t('disc.plan'), type: 'select', emptyLabel: t('disc.all_plans'), options: plans.map((p) => ({ value: p.id, label: p.name })) },
    { name: 'max_uses', label: t('disc.max_uses'), type: 'number', min: 1, step: '1', hint: t('disc.unlimited_hint') },
    { name: 'start_date', label: t('field.start_date'), type: 'date' },
    { name: 'end_date', label: t('field.end_date'), type: 'date' },
    { name: 'is_active', label: t('field.status'), type: 'checkbox', checkLabel: t('disc.active') },
  ];
  const save = async (v) => {
    const body = { code: v.code.toUpperCase(), name: v.name, type: v.type, value: Number(v.value), plan_id: v.plan_id ? Number(v.plan_id) : null, max_uses: v.max_uses ? Number(v.max_uses) : null, start_date: v.start_date || null, end_date: v.end_date || null, is_active: !!v.is_active };
    if (modal.id) await DiscountsAPI.update(modal.id, body); else await DiscountsAPI.create(body);
    reload();
  };
  const remove = async () => {
    try { const r = await DiscountsAPI.remove(toRemove.id); toast.success(r.data.deactivated ? t('disc.deactivated') : t('common.deleted')); setToRemove(null); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };
  const toggle = async (d) => { try { await DiscountsAPI.update(d.id, { is_active: !d.is_active }); reload(); } catch (err) { toast.error(errorMessage(err)); } };

  const columns = [
    { key: 'code', label: t('disc.code'), render: (d) => <span className="rounded bg-white/5 px-2 py-1 font-mono text-xs font-bold tracking-wider">{d.code}</span> },
    { key: 'name', label: t('field.name'), render: (d) => <div><p className="font-semibold">{d.name}</p><p className="text-xs text-muted">{d.plan_name || t('disc.all_plans')}</p></div> },
    { key: 'value', label: t('disc.value'), render: (d) => <span className="font-bold">{d.type === 'percentage' ? `${number(d.value)}%` : money(d.value)}</span> },
    { key: 'valid', label: t('disc.validity'), render: (d) => (d.start_date || d.end_date ? `${d.start_date ? date(d.start_date) : '…'} → ${d.end_date ? date(d.end_date) : '…'}` : t('disc.always')) },
    { key: 'uses', label: t('disc.uses'), render: (d) => `${d.used_count}${d.max_uses ? ` / ${d.max_uses}` : ''}` },
    { key: 'status', label: t('field.status'), render: (d) => <Badge value={d.is_active ? 'active' : 'inactive'} /> },
    ...(write ? [{ key: 'actions', label: '', render: (d) => (
      <div className="flex justify-end gap-1"><Button size="sm" variant="ghost" onClick={() => toggle(d)}>{d.is_active ? t('disc.deactivate') : t('disc.activate')}</Button><Button size="sm" variant="ghost" onClick={() => setModal({ ...d, start_date: d.start_date?.slice?.(0, 10) || '', end_date: d.end_date?.slice?.(0, 10) || '', plan_id: d.plan_id || '', max_uses: d.max_uses || '', is_active: !!d.is_active })}>{t('common.edit')}</Button><Button size="sm" variant="ghost" icon={Trash2} onClick={() => setToRemove(d)} aria-label={t('common.delete')} /></div>) }] : []),
  ];

  return (
    <>
      <PageHeader title={t('nav.discounts')} subtitle={t('disc.subtitle')} actions={write && <Button icon={Plus} onClick={() => setModal({})}>{t('disc.add')}</Button>} />
      <div className="mb-4 flex flex-wrap gap-2"><SearchInput value={q.search} onChange={q.setSearch} /><FilterSelect value={q.filters.active} onChange={(v) => q.setFilter('active', v)} placeholder={t('field.status')} options={[{ value: 'true', label: e('active') }, { value: 'false', label: e('inactive') }]} /></div>
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} empty={{ title: t('disc.empty') }} />
      <EntityModal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? t('disc.edit') : t('disc.add')} fields={fields} initial={modal?.id ? modal : { type: 'percentage', is_active: true }} onSubmit={save} />
      <ConfirmDialog open={!!toRemove} onClose={() => setToRemove(null)} onConfirm={remove} title={t('common.delete')} message={t('disc.delete_confirm', { code: toRemove?.code })} confirmLabel={t('common.delete')} />
    </>
  );
}
