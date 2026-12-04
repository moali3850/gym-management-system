import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowLeft, ArrowRight, Pencil, Plus, Trash2, UserMinus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import { MembersAPI, TrainersAPI, errorMessage } from '../../services/api.js';
import { Avatar, DetailRow, Tabs } from '../../components/common/Misc.jsx';
import { EmptyState, ErrorState, PageSpinner } from '../../components/common/Feedback.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';
import { trainerFields, trainerPayload } from './TrainersPage.jsx';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

function Availability({ id, canEdit }) {
  const { t } = useI18n();
  const { data, loading, error, reload } = useFetch(() => TrainersAPI.availability(id), [id]);
  const [slots, setSlots] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setSlots(data.map((s) => ({ day_of_week: s.day_of_week, start_time: s.start_time.slice(0, 5), end_time: s.end_time.slice(0, 5) }))); }, [data]);
  const dayName = (d) => new Intl.DateTimeFormat(document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'long' }).format(new Date(2024, 0, 7 + d)); // 2024-01-07 is a Sunday
  const update = (i, k, v) => setSlots((s) => s.map((x, j) => (j === i ? { ...x, [k]: k === 'day_of_week' ? Number(v) : v } : x)));
  const save = async () => {
    setBusy(true);
    try { await TrainersAPI.setAvailability(id, slots); toast.success(t('common.saved')); reload(); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  return (
    <div className="card p-5">
      {!loading && !slots.length && <EmptyState title={t('trainer.no_availability')} />}
      <ul className="space-y-2">
        {slots.map((s, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            <select disabled={!canEdit} value={s.day_of_week} onChange={(e) => update(i, 'day_of_week', e.target.value)} className="field !w-40" aria-label={t('trainer.day')}>{DAYS.map((d) => <option key={d} value={d}>{dayName(d)}</option>)}</select>
            <input disabled={!canEdit} type="time" value={s.start_time} onChange={(e) => update(i, 'start_time', e.target.value)} className="field !w-32" aria-label={t('trainer.from')} />
            <span className="text-muted">→</span>
            <input disabled={!canEdit} type="time" value={s.end_time} onChange={(e) => update(i, 'end_time', e.target.value)} className="field !w-32" aria-label={t('trainer.to')} />
            {canEdit && <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setSlots((x) => x.filter((_, j) => j !== i))} aria-label={t('common.delete')} />}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" icon={Plus} onClick={() => setSlots((s) => [...s, { day_of_week: 0, start_time: '09:00', end_time: '17:00' }])}>{t('trainer.add_slot')}</Button>
          <Button loading={busy} onClick={save}>{t('common.save')}</Button>
        </div>
      )}
    </div>
  );
}

export default function TrainerDetail() {
  const { id } = useParams();
  const { t, e, date, dateTime, money, number, isRtl } = useI18n();
  const { can, user } = useAuth();
  const { data: tr, loading, error, reload } = useFetch(() => TrainersAPI.get(id), [id]);
  const members = useFetch(() => TrainersAPI.members(id), [id]);
  const schedule = useFetch(() => TrainersAPI.schedule(id), [id]);
  const [tab, setTab] = useState('members');
  const [modal, setModal] = useState(null);
  const [pool, setPool] = useState([]);
  const write = can('trainers:write');
  const Back = isRtl ? ArrowRight : ArrowLeft;

  useEffect(() => { if (modal === 'assign') MembersAPI.list({ status: 'active', limit: 100 }).then((r) => setPool(r.data)).catch(() => {}); }, [modal]);

  if (loading && !tr) return <PageSpinner />;
  if (error || !tr) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const assignedIds = new Set((members.data || []).map((m) => m.id));
  const editFields = trainerFields(t, e, { creating: false, canSalary: can('trainers:salary') });

  const unassign = async (m) => { try { await TrainersAPI.unassign(id, m.id); toast.success(t('common.saved')); members.reload(); } catch (err) { toast.error(errorMessage(err)); } };

  return (
    <>
      {user.role !== 'trainer' && <Link to="/trainers" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-white"><Back className="h-4 w-4" />{t('nav.trainers')}</Link>}
      <div className="card mb-6 flex flex-wrap items-center gap-5 p-5">
        <Avatar src={tr.photo_path} name={tr.full_name} size="h-20 w-20" className="!text-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-extrabold">{tr.full_name}</h1><Badge value={tr.status} /></div>
          <p className="mt-1 text-sm text-muted">{tr.specialization || '—'}</p>
          <p className="mt-1 text-sm" dir="ltr">{[tr.email, tr.phone].filter(Boolean).join(' · ')}</p>
        </div>
        {write && <Button variant="secondary" icon={Pencil} onClick={() => setModal('edit')}>{t('common.edit')}</Button>}
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2"><h2 className="mb-1 font-bold">{t('trainer.bio')}</h2><p className="text-sm text-muted">{tr.bio || '—'}</p></div>
        <div className="card p-5">
          <DetailRow label={t('trainer.hire_date')}>{tr.hire_date ? date(tr.hire_date) : null}</DetailRow>
          <DetailRow label={t('trainer.members')}>{number(members.data?.length || 0)}</DetailRow>
          {'salary' in tr && <DetailRow label={t('trainer.salary')}>{tr.salary != null ? money(tr.salary) : null}</DetailRow>}
        </div>
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'members', label: t('trainer.assigned') }, { value: 'availability', label: t('trainer.availability') }, { value: 'schedule', label: t('trainer.schedule') }]} />
      {tab === 'members' && (
        <>
          {write && <div className="mb-3 flex justify-end"><Button icon={Plus} onClick={() => setModal('assign')}>{t('trainer.assign')}</Button></div>}
          <DataTable rows={members.data} loading={members.loading} error={members.error} onRetry={members.reload} empty={{ title: t('dash.no_assigned') }}
            columns={[
              { key: 'm', label: t('field.member'), render: (m) => <div className="flex items-center gap-3"><Avatar src={m.photo_path} name={m.full_name} size="h-9 w-9" /><Link to={`/members/${m.id}`} className="font-semibold hover:text-brand">{m.full_name}</Link></div> },
              { key: 'c', label: t('field.code'), render: (m) => m.member_code },
              { key: 's', label: t('field.status'), render: (m) => <Badge value={m.status} /> },
              { key: 'a', label: t('trainer.assigned_on'), render: (m) => date(m.assigned_at) },
              ...(write ? [{ key: 'x', label: '', render: (m) => <Button variant="ghost" size="sm" icon={UserMinus} onClick={() => unassign(m)} aria-label={t('trainer.unassign')} /> }] : []),
            ]} />
        </>
      )}
      {tab === 'availability' && <Availability id={id} canEdit={write} />}
      {tab === 'schedule' && (
        <DataTable rows={schedule.data} loading={schedule.loading} error={schedule.error} onRetry={schedule.reload} empty={{ title: t('dash.no_sessions') }}
          columns={[
            { key: 'c', label: t('nav.classes'), render: (s) => <span className="font-semibold">{s.class_name}</span> },
            { key: 'd', label: t('field.date'), render: (s) => dateTime(s.start_at) },
            { key: 'b', label: t('class.booked'), render: (s) => `${s.booked}/${s.capacity}` },
            { key: 's', label: t('field.status'), render: (s) => <Badge value={s.status} /> },
          ]} />
      )}

      <EntityModal open={modal === 'edit'} onClose={() => setModal(null)} title={t('trainer.edit')} size="lg" fields={editFields}
        initial={{ ...tr, hire_date: tr.hire_date?.slice?.(0, 10) || '', photo: tr.photo_path }}
        onSubmit={async (v) => { await TrainersAPI.update(id, trainerPayload(editFields, v)); reload(); }} />
      <EntityModal open={modal === 'assign'} onClose={() => setModal(null)} title={t('trainer.assign')} size="sm"
        fields={[{ name: 'member_id', label: t('field.member'), type: 'select', required: true, span: 2, emptyLabel: t('common.select'), options: pool.filter((m) => !assignedIds.has(m.id)).map((m) => ({ value: m.id, label: `${m.full_name} (${m.member_code})` })) }]}
        initial={{ member_id: '' }} onSubmit={async (v) => { await TrainersAPI.assign(id, [Number(v.member_id)]); members.reload(); }} />
    </>
  );
}
