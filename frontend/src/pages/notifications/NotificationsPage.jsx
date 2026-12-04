import { useState } from 'react';
import { toast } from 'react-toastify';
import { Bell, CheckCheck, Megaphone, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import { NotificationsAPI, errorMessage } from '../../services/api.js';
import { PageHeader } from '../../components/common/Misc.jsx';
import { EmptyState, ErrorState, Skeleton } from '../../components/common/Feedback.jsx';
import Button from '../../components/common/Button.jsx';
import Pagination from '../../components/tables/Pagination.jsx';
import EntityModal from '../../components/forms/EntityModal.jsx';

const ROLES = ['member', 'trainer', 'receptionist', 'admin', 'super_admin'];
const changed = () => window.dispatchEvent(new Event('notifications:changed'));

export default function NotificationsPage() {
  const { t, e, has, money, date, dateTime } = useI18n();
  const { can } = useAuth();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { data, meta, loading, error, reload } = useFetch(() => NotificationsAPI.list({ page, limit: 20, unread: unreadOnly || undefined }), [page, unreadOnly]);
  const [broadcast, setBroadcast] = useState(false);
  const [roles, setRoles] = useState(['member']);

  // Messages are localised on the client from {type, data}; the stored English text is the fallback.
  const text = (n) => {
    const d = n.data || {};
    const p = { ...d };
    if (d.amount !== undefined) p.amount = money(d.amount);
    if (d.end_date) p.end_date = date(d.end_date);
    if (d.date) p.date = date(d.date);
    if (d.start_at) p.start_at = dateTime(d.start_at);
    if (n.type === 'system') return { title: d.title || n.title, message: d.message || n.message };
    return has(`notif.${n.type}.title`) ? { title: t(`notif.${n.type}.title`, p), message: t(`notif.${n.type}.message`, p) } : { title: n.title, message: n.message };
  };
  const act = async (fn, msg) => { try { await fn(); if (msg) toast.success(msg); changed(); reload(); } catch (err) { toast.error(errorMessage(err)); } };

  return (
    <>
      <PageHeader title={t('nav.notifications')} subtitle={t('notif.subtitle')}
        actions={<>
          {can('notifications:broadcast') && <Button variant="secondary" icon={Megaphone} onClick={() => setBroadcast(true)}>{t('notif.broadcast')}</Button>}
          <Button variant="secondary" icon={CheckCheck} onClick={() => act(() => NotificationsAPI.readAll())} disabled={!meta?.unread}>{t('notif.mark_all')}</Button>
        </>} />
      <label className="mb-4 flex w-fit cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#FF1744]" checked={unreadOnly} onChange={(ev) => { setUnreadOnly(ev.target.checked); setPage(1); }} />{t('notif.unread_only')}{meta?.unread ? ` (${meta.unread})` : ''}</label>
      {error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : loading && !data ? <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        : !data?.length ? <div className="card"><EmptyState icon={Bell} title={t('notif.empty')} /></div> : (
          <div className="card overflow-hidden">
            <ul className="divide-y divide-line/60">
              {data.map((n) => { const x = text(n); return (
                <li key={n.id} className={`flex items-start gap-3 px-4 py-3.5 ${n.is_read ? '' : 'bg-brand/[.06]'}`}>
                  <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.is_read ? 'bg-transparent' : 'bg-brand shadow-glow-sm'}`} aria-label={n.is_read ? undefined : t('notif.unread')} />
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{x.title}</p><p className="text-sm text-muted">{x.message}</p><p className="mt-1 text-xs text-zinc-600">{dateTime(n.created_at)}</p></div>
                  {!n.is_read && <Button size="sm" variant="ghost" onClick={() => act(() => NotificationsAPI.read(n.id))}>{t('notif.mark_read')}</Button>}
                  <Button size="sm" variant="ghost" icon={Trash2} onClick={() => act(() => NotificationsAPI.remove(n.id))} aria-label={t('common.delete')} />
                </li>); })}
            </ul>
            <Pagination meta={meta} onPage={setPage} />
          </div>
        )}
      <EntityModal open={broadcast} onClose={() => setBroadcast(false)} title={t('notif.broadcast')} size="md"
        fields={[{ name: 'title', label: t('notif.title'), required: true, span: 2 }, { name: 'message', label: t('notif.message'), type: 'textarea', required: true }]}
        initial={{ title: '', message: '' }}
        onSubmit={async (v) => { const r = await NotificationsAPI.broadcast({ title: v.title, message: v.message, roles }); toast.info(t('notif.sent_to', { n: r.data.recipients })); }} successMessage={false}>
        {() => (
          <fieldset><legend className="mb-1.5 text-sm font-medium">{t('notif.audience')}</legend>
            <div className="flex flex-wrap gap-3">{ROLES.map((r) => (
              <label key={r} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#FF1744]" checked={roles.includes(r)} onChange={(ev) => setRoles((cur) => (ev.target.checked ? [...cur, r] : cur.filter((x) => x !== r)))} />{e(r)}</label>))}</div>
          </fieldset>
        )}
      </EntityModal>
    </>
  );
}
