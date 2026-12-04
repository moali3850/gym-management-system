import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Plus, UserX } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { MembersAPI, errorMessage } from '../../services/api.js';
import { PageHeader, SearchInput, FilterSelect, Avatar } from '../../components/common/Misc.jsx';
import Button from '../../components/common/Button.jsx';
import Badge from '../../components/common/Badge.jsx';
import { ConfirmDialog } from '../../components/common/Modal.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';
import { memberFields } from './memberFields.js';

export default function MembersPage() {
  const { t, e, date } = useI18n();
  const { can } = useAuth();
  const navigate = useNavigate();
  const q = useListQuery();
  const { data, meta, loading, error, reload } = useFetch(() => MembersAPI.list(q.params), [q.key]);
  const [modal, setModal] = useState(null); // null | {} (create) | member (edit)
  const [toDeactivate, setToDeactivate] = useState(null);
  const fields = memberFields(t, e, !modal?.id);

  const save = async (v) => {
    const body = Object.fromEntries(fields.map((f) => f.name).filter((n) => v[n] !== undefined).map((n) => [n, v[n]]));
    if (!body.password) delete body.password;
    if (!(body.photo instanceof File)) delete body.photo;
    if (modal.id) await MembersAPI.update(modal.id, body); else await MembersAPI.create(body);
    reload();
  };
  const deactivate = async () => {
    try { await MembersAPI.remove(toDeactivate.id); toast.success(t('member.deactivated')); setToDeactivate(null); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  const columns = [
    { key: 'name', label: t('field.member'), sortable: true, render: (m) => (
      <div className="flex items-center gap-3"><Avatar src={m.photo_path} name={m.full_name} /><div><Link to={`/members/${m.id}`} onClick={(ev) => ev.stopPropagation()} className="font-semibold hover:text-brand">{m.full_name}</Link><p className="text-xs text-muted">{m.member_code}</p></div></div>) },
    { key: 'phone', label: t('field.phone'), render: (m) => <span dir="ltr">{m.phone || '—'}</span> },
    { key: 'membership_status', label: t('member.membership'), render: (m) => <Badge value={m.membership_status} /> },
    { key: 'membership_end', label: t('member.valid_until'), render: (m) => date(m.membership_end) },
    { key: 'status', label: t('field.status'), sortable: true, render: (m) => <Badge value={m.status} /> },
    { key: 'joined', label: t('field.join_date'), sortable: true, render: (m) => date(m.join_date) },
    ...(can('members:write') ? [{ key: 'actions', label: '', render: (m) => (
      <div className="flex justify-end gap-1" onClick={(ev) => ev.stopPropagation()}>
        <Button variant="ghost" size="sm" onClick={() => setModal(m)}>{t('common.edit')}</Button>
        {can('members:delete') && m.status === 'active' && <Button variant="ghost" size="sm" icon={UserX} onClick={() => setToDeactivate(m)} aria-label={t('member.deactivate')} />}
      </div>) }] : []),
  ];

  return (
    <>
      <PageHeader title={t('nav.members')} subtitle={t('member.subtitle')} actions={can('members:write') && <Button icon={Plus} onClick={() => setModal({})}>{t('member.add')}</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q.search} onChange={q.setSearch} placeholder={t('member.search')} />
        <FilterSelect value={q.filters.status} onChange={(v) => q.setFilter('status', v)} placeholder={t('field.status')} options={['active', 'inactive', 'suspended'].map((s) => ({ value: s, label: e(s) }))} />
        <FilterSelect value={q.filters.membership} onChange={(v) => q.setFilter('membership', v)} placeholder={t('member.membership')} options={['active', 'frozen', 'expired', 'none'].map((s) => ({ value: s, label: e(s) }))} />
      </div>
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} sort={q.sort} onSort={q.setSort}
        onRowClick={(m) => navigate(`/members/${m.id}`)} empty={{ title: t('member.empty'), hint: t('member.empty_hint') }} />
      <EntityModal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? t('member.edit') : t('member.add')} size="lg" fields={fields}
        initial={modal?.id ? { ...modal, date_of_birth: modal.date_of_birth?.slice?.(0, 10) || '', photo: modal.photo_path } : { gender: '', status: 'active' }} onSubmit={save} />
      <ConfirmDialog open={!!toDeactivate} onClose={() => setToDeactivate(null)} onConfirm={deactivate} title={t('member.deactivate')} message={t('member.deactivate_confirm', { name: toDeactivate?.full_name })} confirmLabel={t('member.deactivate')} />
    </>
  );
}
