import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { CheckCircle2, ClipboardList, Plus, Trash2, Wrench } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { EquipmentAPI, assetUrl, errorMessage } from '../../services/api.js';
import { FilterSelect, PageHeader, SearchInput, Tabs } from '../../components/common/Misc.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import Modal, { ConfirmDialog } from '../../components/common/Modal.jsx';
import { EmptyState } from '../../components/common/Feedback.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';
import { toInputDay } from '../../utils/format.js';

const STATUSES = ['operational', 'maintenance', 'out_of_order', 'retired'];
const CONDITIONS = ['excellent', 'good', 'fair', 'poor'];

function MaintenanceModal({ item, onClose, onChange }) {
  const { t, e, date, money } = useI18n();
  const { can } = useAuth();
  const write = can('equipment:write');
  const { data, loading, error, reload } = useFetch(() => EquipmentAPI.maintenance(item.id, { limit: 50 }), [item.id]);
  const [form, setForm] = useState(null); // 'add' | {complete: record}
  const refresh = () => { reload(); onChange(); };
  const cancel = async (m) => { try { await EquipmentAPI.cancelMaintenance(m.id); refresh(); } catch (err) { toast.error(errorMessage(err)); } };

  return (
    <Modal open onClose={onClose} title={`${t('equip.maintenance')} · ${item.name}`} size="lg">
      {write && <div className="mb-4 flex justify-end"><Button icon={Plus} onClick={() => setForm('add')}>{t('equip.log_maintenance')}</Button></div>}
      <DataTable rows={data} loading={loading} error={error} onRetry={reload} empty={{ title: t('equip.no_maintenance') }}
        columns={[
          { key: 'type', label: t('field.type'), render: (m) => e(m.type) },
          { key: 'when', label: t('field.date'), render: (m) => date(m.performed_at || m.scheduled_for) },
          { key: 'desc', label: t('field.description'), render: (m) => m.description || '—' },
          { key: 'cost', label: t('equip.cost'), render: (m) => (m.cost != null ? money(m.cost) : '—') },
          { key: 'status', label: t('field.status'), render: (m) => <Badge value={m.status} /> },
          ...(write ? [{ key: 'a', label: '', render: (m) => m.status === 'scheduled' && (
            <div className="flex gap-1"><Button size="sm" variant="ghost" icon={CheckCircle2} onClick={() => setForm({ complete: m })}>{t('equip.complete')}</Button><Button size="sm" variant="ghost" icon={Trash2} onClick={() => cancel(m)} aria-label={t('common.cancel')} /></div>) }] : []),
        ]} />
      <EntityModal open={form === 'add'} onClose={() => setForm(null)} title={t('equip.log_maintenance')} size="md"
        fields={[
          { name: 'type', label: t('field.type'), type: 'select', required: true, options: ['scheduled', 'repair', 'inspection'].map((x) => ({ value: x, label: e(x) })) },
          { name: 'status', label: t('field.status'), type: 'select', required: true, options: [{ value: 'scheduled', label: t('equip.plan_future') }, { value: 'completed', label: t('equip.already_done') }] },
          { name: 'scheduled_for', label: t('equip.scheduled_for'), type: 'date', show: (v) => v.status === 'scheduled', required: true },
          { name: 'performed_at', label: t('equip.performed_at'), type: 'date', show: (v) => v.status === 'completed' },
          { name: 'cost', label: t('equip.cost'), type: 'number', min: 0, step: '0.01' },
          { name: 'performed_by', label: t('equip.performed_by') },
          { name: 'next_due_date', label: t('equip.next_due'), type: 'date', hint: t('equip.next_due_hint') },
          { name: 'description', label: t('field.description'), span: 2 },
        ]}
        initial={{ type: 'scheduled', status: 'scheduled', performed_at: toInputDay() }}
        onSubmit={async (v) => { await EquipmentAPI.addMaintenance(item.id, { type: v.type, status: v.status, scheduled_for: v.scheduled_for || undefined, performed_at: v.status === 'completed' ? (v.performed_at || undefined) : undefined, cost: v.cost === '' ? undefined : Number(v.cost), performed_by: v.performed_by || undefined, next_due_date: v.next_due_date || undefined, description: v.description || undefined }); refresh(); }} />
      <EntityModal open={!!form?.complete} onClose={() => setForm(null)} title={t('equip.complete')} size="sm"
        fields={[
          { name: 'performed_at', label: t('equip.performed_at'), type: 'date', required: true },
          { name: 'cost', label: t('equip.cost'), type: 'number', min: 0, step: '0.01' },
          { name: 'performed_by', label: t('equip.performed_by') },
          { name: 'next_due_date', label: t('equip.next_due'), type: 'date', hint: t('equip.next_due_hint') },
        ]}
        initial={{ performed_at: toInputDay() }}
        onSubmit={async (v) => { await EquipmentAPI.completeMaintenance(form.complete.id, { performed_at: v.performed_at, cost: v.cost === '' ? undefined : Number(v.cost), performed_by: v.performed_by || undefined, next_due_date: v.next_due_date || undefined }); refresh(); }} />
    </Modal>
  );
}

export default function EquipmentPage() {
  const { t, e, date, money } = useI18n();
  const { can } = useAuth();
  const write = can('equipment:write');
  const q = useListQuery();
  const cats = useFetch(() => EquipmentAPI.categories());
  const { data, meta, loading, error, reload } = useFetch(() => EquipmentAPI.list(q.params), [q.key]);
  const [modal, setModal] = useState(null);
  const [maint, setMaint] = useState(null);
  const [toRemove, setToRemove] = useState(null);
  const [catModal, setCatModal] = useState(false);
  const today = toInputDay();

  const catOptions = (cats.data || []).map((c) => ({ value: c.id, label: c.name }));
  const fields = [
    { name: 'image', label: t('equip.upload_image'), type: 'image' },
    { name: 'name', label: t('field.name'), required: true },
    { name: 'category_id', label: t('equip.category'), type: 'select', emptyLabel: '—', options: catOptions },
    { name: 'serial_number', label: t('equip.serial') },
    { name: 'location', label: t('class.location') },
    { name: 'purchase_date', label: t('equip.purchase_date'), type: 'date' },
    { name: 'purchase_price', label: t('equip.purchase_price'), type: 'number', min: 0, step: '0.01' },
    { name: 'condition', label: t('equip.condition'), type: 'select', required: true, options: CONDITIONS.map((c) => ({ value: c, label: e(c) })) },
    { name: 'status', label: t('field.status'), type: 'select', required: true, options: STATUSES.map((s) => ({ value: s, label: e(s) })) },
    { name: 'next_maintenance_date', label: t('equip.next_maintenance'), type: 'date' },
    { name: 'notes', label: t('field.notes'), type: 'textarea' },
  ];
  const save = async (v) => {
    const body = Object.fromEntries(fields.map((f) => f.name).filter((n) => v[n] !== undefined).map((n) => [n, v[n]]));
    if (!(body.image instanceof File)) delete body.image;
    if (modal.id) await EquipmentAPI.update(modal.id, body); else await EquipmentAPI.create(body);
    reload();
  };
  const remove = async () => { try { await EquipmentAPI.remove(toRemove.id); toast.success(t('common.deleted')); setToRemove(null); reload(); } catch (err) { toast.error(errorMessage(err)); } };

  const columns = [
    { key: 'name', label: t('field.name'), sortable: true, render: (x) => (
      <div className="flex items-center gap-3">
        {x.image_path ? <img src={assetUrl(x.image_path)} alt="" loading="lazy" className="h-10 w-10 rounded-lg border border-line object-cover" /> : <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface"><Wrench className="h-4 w-4 text-muted" /></div>}
        <div><p className="font-semibold">{x.name}</p><p className="text-xs text-muted">{[x.category_name, x.serial_number].filter(Boolean).join(' · ') || '—'}</p></div>
      </div>) },
    { key: 'status', label: t('field.status'), sortable: true, render: (x) => <Badge value={x.status} /> },
    { key: 'condition', label: t('equip.condition'), render: (x) => <Badge value={x.condition} /> },
    { key: 'purchased', label: t('equip.purchase_date'), sortable: true, render: (x) => (x.purchase_date ? <div><p>{date(x.purchase_date)}</p>{x.purchase_price != null && <p className="text-xs text-muted">{money(x.purchase_price)}</p>}</div> : '—') },
    { key: 'next', label: t('equip.next_maintenance'), sortable: true, render: (x) => (x.next_maintenance_date ? <span className={x.next_maintenance_date <= today ? 'font-semibold text-[#ff6b86]' : ''}>{date(x.next_maintenance_date)}</span> : '—') },
    { key: 'actions', label: '', render: (x) => (
      <div className="flex justify-end gap-1"><Button size="sm" variant="ghost" icon={ClipboardList} onClick={() => setMaint(x)}>{t('equip.maintenance')}</Button>
        {write && <><Button size="sm" variant="ghost" onClick={() => setModal({ ...x, image: x.image_path, purchase_date: x.purchase_date?.slice?.(0, 10) || '', next_maintenance_date: x.next_maintenance_date?.slice?.(0, 10) || '', category_id: x.category_id || '' })}>{t('common.edit')}</Button><Button size="sm" variant="ghost" icon={Trash2} onClick={() => setToRemove(x)} aria-label={t('common.delete')} /></>}</div>) },
  ];

  return (
    <>
      <PageHeader title={t('nav.equipment')} subtitle={t('equip.subtitle')} actions={write && <><Button variant="secondary" onClick={() => setCatModal(true)}>{t('equip.add_category')}</Button><Button icon={Plus} onClick={() => setModal({})}>{t('equip.add')}</Button></>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q.search} onChange={q.setSearch} />
        <FilterSelect value={q.filters.status} onChange={(v) => q.setFilter('status', v)} placeholder={t('field.status')} options={STATUSES.map((s) => ({ value: s, label: e(s) }))} />
        <FilterSelect value={q.filters.category_id} onChange={(v) => q.setFilter('category_id', v)} placeholder={t('equip.category')} options={catOptions} />
        <FilterSelect value={q.filters.condition} onChange={(v) => q.setFilter('condition', v)} placeholder={t('equip.condition')} options={CONDITIONS.map((s) => ({ value: s, label: e(s) }))} />
      </div>
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} sort={q.sort} onSort={q.setSort} empty={{ title: t('equip.empty') }} />
      <EntityModal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? t('equip.edit') : t('equip.add')} size="lg" fields={fields} initial={modal?.id ? modal : { condition: 'good', status: 'operational' }} onSubmit={save} />
      <EntityModal open={catModal} onClose={() => setCatModal(false)} title={t('equip.add_category')} size="sm" fields={[{ name: 'name', label: t('field.name'), required: true, span: 2 }]} initial={{ name: '' }} onSubmit={async (v) => { await EquipmentAPI.createCategory(v.name); cats.reload(); }} />
      {maint && <MaintenanceModal item={maint} onClose={() => setMaint(null)} onChange={reload} />}
      <ConfirmDialog open={!!toRemove} onClose={() => setToRemove(null)} onConfirm={remove} title={t('common.delete')} message={t('equip.delete_confirm', { name: toRemove?.name })} confirmLabel={t('common.delete')} />
    </>
  );
}
