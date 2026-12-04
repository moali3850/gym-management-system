import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { CalendarPlus, Plus, Trash2, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { ClassesAPI, MembersAPI, TrainersAPI, errorMessage } from '../../services/api.js';
import { Avatar, PageHeader, Tabs } from '../../components/common/Misc.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import Modal, { ConfirmDialog } from '../../components/common/Modal.jsx';
import { EmptyState, Spinner } from '../../components/common/Feedback.jsx';
import DataTable from '../../components/tables/DataTable.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';
import { localToIso, parseUtc } from '../../utils/format.js';

function SeatBar({ booked, capacity }) {
  const pct = Math.min(100, (booked / capacity) * 100);
  return <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10" aria-hidden><div className={`h-full ${pct >= 100 ? 'bg-brand' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} /></div>;
}

function BookingsModal({ session, onClose, onChange }) {
  const { t, dateTime } = useI18n();
  const { can, user } = useAuth();
  const { data, loading, reload } = useFetch(() => ClassesAPI.bookings(session.id), [session.id]);
  const [pool, setPool] = useState([]);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const started = parseUtc(session.start_at) <= new Date();
  const staffBook = can('bookings:write') && user.role !== 'member';
  useEffect(() => { if (staffBook) MembersAPI.list({ status: 'active', limit: 100 }).then((r) => setPool(r.data)).catch(() => {}); }, [staffBook]);

  const run = async (fn, msg) => { setBusy(true); try { await fn(); toast.success(msg); reload(); onChange(); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); } };
  const booked = new Set((data || []).filter((b) => ['booked', 'attended', 'no_show'].includes(b.status)).map((b) => b.member_id));

  return (
    <Modal open onClose={onClose} title={`${session.class_name} · ${dateTime(session.start_at)}`} size="lg">
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <Badge value={session.status} />
        <span className="text-muted">{t('class.seats', { booked: session.booked, capacity: session.capacity })}</span>
        <SeatBar booked={session.booked} capacity={session.capacity} />
      </div>
      {staffBook && session.status === 'scheduled' && !started && (
        <div className="mb-4 flex gap-2">
          <select value={pick} onChange={(e) => setPick(e.target.value)} className="field" aria-label={t('field.member')}>
            <option value="">{t('class.pick_member')}</option>
            {pool.filter((m) => !booked.has(m.id)).map((m) => <option key={m.id} value={m.id}>{m.full_name} ({m.member_code})</option>)}
          </select>
          <Button disabled={!pick} loading={busy} onClick={() => run(async () => { await ClassesAPI.book(session.id, { member_id: Number(pick) }); setPick(''); }, t('class.booked_ok'))}>{t('class.book')}</Button>
        </div>
      )}
      {loading && !data ? <div className="flex justify-center py-8"><Spinner /></div> : !data?.length ? <EmptyState title={t('class.no_bookings')} /> : (
        <ul className="divide-y divide-line/60">
          {data.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <Avatar src={b.photo_path} name={b.member_name} size="h-9 w-9" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{b.member_name}</p><p className="text-xs text-muted">{b.member_code}</p></div>
              <Badge value={b.status} />
              {can('bookings:mark') && started && ['booked', 'attended', 'no_show'].includes(b.status) && (
                <><Button size="sm" variant="ghost" onClick={() => run(() => ClassesAPI.markBooking(b.id, 'attended'), t('common.saved'))}>{t('class.attended')}</Button><Button size="sm" variant="ghost" onClick={() => run(() => ClassesAPI.markBooking(b.id, 'no_show'), t('common.saved'))}>{t('class.no_show')}</Button></>
              )}
              {can('bookings:write') && b.status === 'booked' && !started && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => run(() => ClassesAPI.cancelBooking(b.id), t('class.booking_cancelled'))} aria-label={t('class.cancel_booking')} />}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function Schedule() {
  const { t, dateTime } = useI18n();
  const { user, can } = useAuth();
  const [scope, setScope] = useState('upcoming');
  const q = useListQuery();
  const params = { ...q.params, upcoming: scope === 'upcoming' ? true : undefined, status: scope === 'upcoming' ? 'scheduled' : undefined };
  const { data, meta, loading, error, reload } = useFetch(() => ClassesAPI.sessions(params), [JSON.stringify(params)]);
  const [open, setOpen] = useState(null);
  const [toCancel, setToCancel] = useState(null);
  const [busy, setBusy] = useState(false);

  const book = async (s) => { try { await ClassesAPI.book(s.id); toast.success(t('class.booked_ok')); reload(); } catch (err) { toast.error(errorMessage(err)); } };
  const cancelMine = async (s) => { try { await ClassesAPI.cancelBooking(s.my_booking_id); toast.success(t('class.booking_cancelled')); reload(); } catch (err) { toast.error(errorMessage(err)); } };
  const cancelSession = async () => {
    setBusy(true);
    try { await ClassesAPI.cancelSession(toCancel.id); toast.success(t('class.session_cancelled')); setToCancel(null); reload(); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };

  const columns = [
    { key: 'class', label: t('field.class'), render: (s) => <div><p className="font-semibold">{s.class_name}</p><p className="text-xs text-muted">{[s.trainer_name, s.location].filter(Boolean).join(' · ')}</p></div> },
    { key: 'when', label: t('field.date'), render: (s) => dateTime(s.start_at) },
    { key: 'seats', label: t('class.seats_col'), render: (s) => <div className="space-y-1"><p className="text-sm tabular-nums">{s.booked}/{s.capacity} <span className="text-xs text-muted">· {t('class.left', { n: s.seats_left })}</span></p><SeatBar booked={s.booked} capacity={s.capacity} /></div> },
    { key: 'status', label: t('field.status'), render: (s) => <Badge value={s.status} /> },
    { key: 'actions', label: '', render: (s) => {
      const upcoming = s.status === 'scheduled' && parseUtc(s.start_at) > new Date();
      return (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {user.role === 'member' && upcoming && (s.my_booking_id
            ? <Button size="sm" variant="secondary" onClick={() => cancelMine(s)}>{t('class.cancel_booking')}</Button>
            : <Button size="sm" disabled={s.seats_left <= 0} onClick={() => book(s)}>{s.seats_left <= 0 ? t('class.full') : t('class.book')}</Button>)}
          {user.role !== 'member' && <Button size="sm" variant="ghost" icon={Users} onClick={() => setOpen(s)}>{t('class.roster')}</Button>}
          {can('classes:write') && upcoming && <Button size="sm" variant="ghost" onClick={() => setToCancel(s)}>{t('class.cancel_session')}</Button>}
        </div>
      );
    } },
  ];
  return (
    <>
      <div className="mb-4 flex gap-2">
        {['upcoming', 'all'].map((s) => <button key={s} onClick={() => { setScope(s); q.setPage(1); }} className={`btn !py-1.5 text-xs ${scope === s ? 'btn-primary' : 'btn-secondary'}`}>{t(`class.scope_${s}`)}</button>)}
      </div>
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} empty={{ title: t('class.no_sessions') }} />
      {open && <BookingsModal session={open} onClose={() => setOpen(null)} onChange={reload} />}
      <ConfirmDialog open={!!toCancel} onClose={() => setToCancel(null)} loading={busy} onConfirm={cancelSession} title={t('class.cancel_session')} message={t('class.cancel_session_confirm')} confirmLabel={t('class.cancel_session')} />
    </>
  );
}

function ClassesList() {
  const { t, e } = useI18n();
  const { can } = useAuth();
  const write = can('classes:write');
  const q = useListQuery();
  const { data, meta, loading, error, reload } = useFetch(() => ClassesAPI.list(q.params), [q.key]);
  const [trainers, setTrainers] = useState([]);
  const [modal, setModal] = useState(null);
  const [sessionFor, setSessionFor] = useState(null);
  const [toRemove, setToRemove] = useState(null);
  useEffect(() => { if (write) TrainersAPI.list({ status: 'active', limit: 100 }).then((r) => setTrainers(r.data)).catch(() => {}); }, [write]);

  const fields = [
    { name: 'name', label: t('field.name'), required: true },
    { name: 'trainer_id', label: t('class.trainer'), type: 'select', emptyLabel: t('class.no_trainer'), options: trainers.map((x) => ({ value: x.id, label: x.full_name })) },
    { name: 'capacity', label: t('class.capacity'), type: 'number', required: true, min: 1, step: '1' },
    { name: 'duration_minutes', label: t('class.duration'), type: 'number', min: 5, step: '5' },
    { name: 'location', label: t('class.location') },
    { name: 'is_active', label: t('field.status'), type: 'checkbox', checkLabel: t('class.active') },
    { name: 'description', label: t('field.description'), type: 'textarea' },
  ];
  const save = async (v) => {
    const body = { name: v.name, trainer_id: v.trainer_id ? Number(v.trainer_id) : null, capacity: Number(v.capacity), duration_minutes: Number(v.duration_minutes) || 60, location: v.location || '', description: v.description || '', is_active: !!v.is_active };
    if (modal.id) await ClassesAPI.update(modal.id, body); else await ClassesAPI.create(body);
    reload();
  };
  const remove = async () => { try { const r = await ClassesAPI.remove(toRemove.id); toast.success(r.data.deactivated ? t('class.deactivated') : t('common.deleted')); setToRemove(null); reload(); } catch (err) { toast.error(errorMessage(err)); } };

  const columns = [
    { key: 'name', label: t('field.name'), render: (c) => <div><p className="font-semibold">{c.name}</p><p className="text-xs text-muted">{c.location || '—'}</p></div> },
    { key: 'trainer', label: t('class.trainer'), render: (c) => c.trainer_name || '—' },
    { key: 'capacity', label: t('class.capacity'), render: (c) => c.capacity },
    { key: 'duration', label: t('class.duration'), render: (c) => `${c.duration_minutes} ${t('common.min')}` },
    { key: 'status', label: t('field.status'), render: (c) => <Badge value={c.is_active ? 'active' : 'inactive'} /> },
    ...(write ? [{ key: 'actions', label: '', render: (c) => (
      <div className="flex justify-end gap-1"><Button size="sm" variant="ghost" icon={CalendarPlus} onClick={() => setSessionFor(c)}>{t('class.schedule_sessions')}</Button><Button size="sm" variant="ghost" onClick={() => setModal({ ...c, is_active: !!c.is_active, trainer_id: c.trainer_id || '' })}>{t('common.edit')}</Button><Button size="sm" variant="ghost" icon={Trash2} onClick={() => setToRemove(c)} aria-label={t('common.delete')} /></div>) }] : []),
  ];
  return (
    <>
      {write && <div className="mb-4 flex justify-end"><Button icon={Plus} onClick={() => setModal({})}>{t('class.add')}</Button></div>}
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} empty={{ title: t('class.empty') }} />
      <EntityModal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? t('class.edit') : t('class.add')} fields={fields} initial={modal?.id ? modal : { capacity: 15, duration_minutes: 60, is_active: true }} onSubmit={save} />
      <EntityModal open={!!sessionFor} onClose={() => setSessionFor(null)} title={`${t('class.schedule_sessions')} · ${sessionFor?.name || ''}`} size="sm"
        fields={[
          { name: 'start_at', label: t('class.first_session'), type: 'datetime-local', required: true, span: 2 },
          { name: 'repeat_weeks', label: t('class.repeat_weeks'), type: 'number', min: 0, max: 26, step: '1', hint: t('class.repeat_hint'), span: 2 },
        ]}
        initial={{ start_at: '', repeat_weeks: 0 }}
        onSubmit={async (v) => { await ClassesAPI.createSessions(sessionFor.id, { start_at: localToIso(v.start_at), repeat_weeks: Number(v.repeat_weeks) || 0 }); }} successMessage={t('class.sessions_created')} />
      <ConfirmDialog open={!!toRemove} onClose={() => setToRemove(null)} onConfirm={remove} title={t('common.delete')} message={t('class.delete_confirm', { name: toRemove?.name })} confirmLabel={t('common.delete')} />
    </>
  );
}

export default function ClassesPage() {
  const { t } = useI18n();
  const { can } = useAuth();
  const [tab, setTab] = useState('schedule');
  return (
    <>
      <PageHeader title={t('nav.classes')} subtitle={t('class.subtitle')} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'schedule', label: t('class.schedule') }, ...(can('classes:write') || can('classes:read') ? [{ value: 'classes', label: t('class.catalog') }] : [])]} />
      {tab === 'schedule' ? <Schedule /> : <ClassesList />}
    </>
  );
}
