import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Plus, Users, CalendarDays, UserX } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { TrainersAPI, errorMessage } from '../../services/api.js';
import { PageHeader, SearchInput, FilterSelect, Avatar } from '../../components/common/Misc.jsx';
import { EmptyState, ErrorState, Skeleton } from '../../components/common/Feedback.jsx';
import Pagination from '../../components/tables/Pagination.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import { ConfirmDialog } from '../../components/common/Modal.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';

export const trainerFields = (t, e, { creating, canSalary }) => [
  { name: 'photo', label: t('field.upload_photo'), type: 'image' },
  { name: 'full_name', label: t('field.full_name'), required: true },
  { name: 'specialization', label: t('trainer.specialization') },
  { name: 'email', label: t('field.email'), type: 'email', required: true },
  { name: 'phone', label: t('field.phone'), type: 'tel' },
  ...(canSalary ? [{ name: 'salary', label: t('trainer.salary'), type: 'number', min: 0, step: '0.01', hint: t('trainer.salary_hint') }] : []),
  { name: 'hire_date', label: t('trainer.hire_date'), type: 'date' },
  { name: 'status', label: t('field.status'), type: 'select', required: true, options: ['active', 'inactive'].map((s) => ({ value: s, label: e(s) })) },
  { name: 'password', label: creating ? t('trainer.login_password') : t('member.reset_password'), type: 'password', required: creating, span: 2, hint: creating ? t('auth.password_rules') : t('member.reset_hint') },
  { name: 'bio', label: t('trainer.bio'), type: 'textarea' },
];
export const trainerPayload = (fields, v) => {
  const body = Object.fromEntries(fields.map((f) => f.name).filter((n) => v[n] !== undefined).map((n) => [n, v[n]]));
  if (!body.password) delete body.password;
  if (!(body.photo instanceof File)) delete body.photo;
  return body;
};

export default function TrainersPage() {
  const { t, e, money, number } = useI18n();
  const { can } = useAuth();
  const q = useListQuery();
  const { data, meta, loading, error, reload } = useFetch(() => TrainersAPI.list(q.params), [q.key]);
  const [modal, setModal] = useState(null);
  const [toRemove, setToRemove] = useState(null);
  const fields = trainerFields(t, e, { creating: !modal?.id, canSalary: can('trainers:salary') });
  const write = can('trainers:write');

  const save = async (v) => {
    const body = trainerPayload(fields, v);
    if (modal.id) await TrainersAPI.update(modal.id, body); else await TrainersAPI.create(body);
    reload();
  };
  const remove = async () => {
    try { await TrainersAPI.remove(toRemove.id); toast.success(t('trainer.deactivated')); setToRemove(null); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader title={t('nav.trainers')} subtitle={t('trainer.subtitle')} actions={write && <Button icon={Plus} onClick={() => setModal({})}>{t('trainer.add')}</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q.search} onChange={q.setSearch} />
        <FilterSelect value={q.filters.status} onChange={(v) => q.setFilter('status', v)} placeholder={t('field.status')} options={['active', 'inactive'].map((s) => ({ value: s, label: e(s) }))} />
      </div>
      {error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div>
        : loading && !data ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-44" />)}</div>
        : !data?.length ? <div className="card"><EmptyState title={t('trainer.empty')} /></div>
        : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data.map((tr) => (
                <div key={tr.id} className="card flex flex-col p-5">
                  <div className="flex items-start gap-4">
                    <Avatar src={tr.photo_path} name={tr.full_name} size="h-14 w-14" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/trainers/${tr.id}`} className="block truncate text-lg font-bold hover:text-brand">{tr.full_name}</Link>
                      <p className="truncate text-sm text-muted">{tr.specialization || '—'}</p>
                    </div>
                    <Badge value={tr.status} />
                  </div>
                  <div className="mt-4 flex gap-4 text-sm text-muted">
                    <span className="flex items-center gap-1.5"><Users className="h-4 w-4 text-brand" />{number(tr.members_count)} {t('trainer.members')}</span>
                    <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-brand" />{number(tr.classes_count)} {t('nav.classes')}</span>
                  </div>
                  {tr.salary != null && <p className="mt-3 text-sm"><span className="text-muted">{t('trainer.salary')}: </span><span className="font-semibold">{money(tr.salary)}</span></p>}
                  <div className="mt-4 flex gap-2 border-t border-line pt-3">
                    <Link to={`/trainers/${tr.id}`} className="btn btn-secondary !py-1.5 text-xs">{t('common.view')}</Link>
                    {write && <Button size="sm" variant="ghost" onClick={() => setModal(tr)}>{t('common.edit')}</Button>}
                    {write && tr.status === 'active' && <Button size="sm" variant="ghost" icon={UserX} className="ms-auto" onClick={() => setToRemove(tr)} aria-label={t('trainer.deactivate')} />}
                  </div>
                </div>
              ))}
            </div>
            <div className="card mt-4"><Pagination meta={meta} onPage={q.setPage} /></div>
          </>
        )}
      <EntityModal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? t('trainer.edit') : t('trainer.add')} size="lg" fields={fields}
        initial={modal?.id ? { ...modal, hire_date: modal.hire_date?.slice?.(0, 10) || '', photo: modal.photo_path } : { status: 'active' }} onSubmit={save} />
      <ConfirmDialog open={!!toRemove} onClose={() => setToRemove(null)} onConfirm={remove} title={t('trainer.deactivate')} message={t('trainer.deactivate_confirm', { name: toRemove?.full_name })} confirmLabel={t('trainer.deactivate')} />
    </>
  );
}
