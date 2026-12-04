import { useState } from 'react';
import { toast } from 'react-toastify';
import { Plus, UserX } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { UsersAPI, errorMessage } from '../../services/api.js';
import { FilterSelect, PageHeader, SearchInput } from '../../components/common/Misc.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import { ConfirmDialog } from '../../components/common/Modal.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';

const ALL_ROLES = ['super_admin', 'admin', 'receptionist', 'trainer', 'member'];

export default function UsersPage() {
  const { t, e, dateTime } = useI18n();
  const { user: me } = useAuth();
  const q = useListQuery();
  const { data, meta, loading, error, reload } = useFetch(() => UsersAPI.list(q.params), [q.key]);
  const [modal, setModal] = useState(null);
  const [toDisable, setToDisable] = useState(null);

  // Admins may only manage receptionist accounts; Super Admins also manage admins and other super admins.
  const assignable = me.role === 'super_admin' ? ['super_admin', 'admin', 'receptionist'] : ['receptionist'];
  const staffRole = (u) => ['super_admin', 'admin', 'receptionist'].includes(u.role);
  const canManage = (u) => staffRole(u) && (me.role === 'super_admin' || u.role === 'receptionist'); // trainers/members are managed on their own pages

  const creating = !modal?.id;
  const fields = [
    { name: 'full_name', label: t('field.full_name'), required: true },
    { name: 'email', label: t('field.email'), type: 'email', required: true },
    { name: 'phone', label: t('field.phone'), type: 'tel' },
    ...(creating || staffRole(modal) ? [{ name: 'role', label: t('user.role'), type: 'select', required: true, options: assignable.map((r) => ({ value: r, label: e(r) })) }] : []),
    ...(!creating ? [{ name: 'is_active', label: t('field.status'), type: 'checkbox', checkLabel: t('user.account_active'), disabled: modal.id === me.id }] : []),
    { name: 'password', label: creating ? t('field.password') : t('member.reset_password'), type: 'password', required: creating, span: 2, hint: creating ? t('auth.password_rules') : t('member.reset_hint') },
  ];
  const save = async (v) => {
    const body = { full_name: v.full_name, email: v.email, phone: v.phone || '' };
    if (v.role && (creating || staffRole(modal))) body.role = v.role;
    if (v.password) body.password = v.password;
    if (creating) await UsersAPI.create(body); else { body.is_active = !!v.is_active; await UsersAPI.update(modal.id, body); }
    reload();
  };
  const disable = async () => { try { await UsersAPI.remove(toDisable.id); toast.success(t('user.deactivated')); setToDisable(null); reload(); } catch (err) { toast.error(errorMessage(err)); } };

  const columns = [
    { key: 'name', label: t('field.name'), sortable: true, render: (u) => <div><p className="font-semibold">{u.full_name}</p><p className="text-xs text-muted" dir="ltr">{u.email}</p></div> },
    { key: 'role', label: t('user.role'), sortable: true, render: (u) => <Badge value={u.role} /> },
    { key: 'status', label: t('field.status'), render: (u) => <Badge value={u.is_active ? 'active' : 'inactive'} /> },
    { key: 'last', label: t('profile.last_login'), render: (u) => (u.last_login_at ? dateTime(u.last_login_at) : '—') },
    { key: 'actions', label: '', render: (u) => canManage(u) && (
      <div className="flex justify-end gap-1"><Button size="sm" variant="ghost" onClick={() => setModal({ ...u, is_active: !!u.is_active })}>{t('common.edit')}</Button>
        {u.is_active && u.id !== me.id && <Button size="sm" variant="ghost" icon={UserX} onClick={() => setToDisable(u)} aria-label={t('user.deactivate')} />}</div>) },
  ];
  return (
    <>
      <PageHeader title={t('nav.users')} subtitle={t('user.subtitle')} actions={<Button icon={Plus} onClick={() => setModal({})}>{t('user.add')}</Button>} />
      <p className="mb-4 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-muted">{t('user.note')}</p>
      <div className="mb-4 flex flex-wrap gap-2"><SearchInput value={q.search} onChange={q.setSearch} /><FilterSelect value={q.filters.role} onChange={(v) => q.setFilter('role', v)} placeholder={t('user.role')} options={ALL_ROLES.map((r) => ({ value: r, label: e(r) }))} /></div>
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} sort={q.sort} onSort={q.setSort} empty={{ title: t('user.empty') }} />
      <EntityModal open={!!modal} onClose={() => setModal(null)} title={creating ? t('user.add') : t('user.edit')} fields={fields} initial={creating ? { role: assignable[assignable.length - 1] } : modal} onSubmit={save} />
      <ConfirmDialog open={!!toDisable} onClose={() => setToDisable(null)} onConfirm={disable} title={t('user.deactivate')} message={t('user.deactivate_confirm', { name: toDisable?.full_name })} confirmLabel={t('user.deactivate')} />
    </>
  );
}
