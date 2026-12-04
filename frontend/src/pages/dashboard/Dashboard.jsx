import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, CalendarClock, CreditCard, DoorOpen, TrendingUp, UserPlus, Users, UserCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import { DashboardAPI } from '../../services/api.js';
import { PageHeader, StatCard, Avatar, DetailRow } from '../../components/common/Misc.jsx';
import { ErrorState, EmptyState, Skeleton } from '../../components/common/Feedback.jsx';
import Badge from '../../components/common/Badge.jsx';
import { RevenueChart, AttendanceChart, PlanPie } from '../../components/charts/Charts.jsx';

const Panel = ({ title, action, children, className = '' }) => (
  <section className={`card p-5 ${className}`}>
    <div className="mb-4 flex items-center justify-between gap-2"><h2 className="font-bold">{title}</h2>{action}</div>
    {children}
  </section>
);

function StaffDashboard() {
  const { t, money, number, date } = useI18n();
  const { data: d, loading, error, reload } = useFetch(() => DashboardAPI.stats());
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const L = loading || !d;
  return (
    <>
      <PageHeader title={t('nav.dashboard')} subtitle={t('dash.subtitle')} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard loading={L} label={t('dash.monthly_revenue')} value={d && money(d.monthlyRevenue)} icon={TrendingUp} accent />
        <StatCard loading={L} label={t('dash.inside_now')} value={d && number(d.currentlyInside)} icon={DoorOpen} hint={d && t('dash.visits_today', { n: number(d.todayAttendance) })} accent />
        <StatCard loading={L} label={t('dash.total_members')} value={d && number(d.totalMembers)} icon={Users} />
        <StatCard loading={L} label={t('dash.active_members')} value={d && number(d.activeMembers)} icon={UserCheck} />
        <StatCard loading={L} label={t('dash.expired')} value={d && number(d.expiredMembers)} icon={AlertTriangle} />
        <StatCard loading={L} label={t('dash.new_members')} value={d && number(d.newMembers)} icon={UserPlus} hint={t('dash.last_30')} />
        <StatCard loading={L} label={t('dash.total_revenue')} value={d && money(d.totalRevenue)} icon={CreditCard} />
        <StatCard loading={L} label={t('dash.expiring_soon')} value={d && number(d.upcomingExpirationsCount)} icon={CalendarClock} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title={t('dash.revenue_chart')} className="lg:col-span-2">{L ? <Skeleton className="h-64" /> : <RevenueChart data={d.revenueChart} />}</Panel>
        <Panel title={t('dash.membership_stats')}>
          {L ? <Skeleton className="h-64" /> : d.membershipStats.length ? <PlanPie data={d.membershipStats} /> : <EmptyState title={t('dash.no_active')} />}
        </Panel>
        <Panel title={t('dash.attendance_chart')} className="lg:col-span-3">{L ? <Skeleton className="h-64" /> : <AttendanceChart data={d.attendanceChart} />}</Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title={t('dash.expirations')} action={<Link to="/subscriptions" className="text-xs font-semibold text-brand hover:underline">{t('common.view_all')}</Link>}>
          {L ? <Skeleton className="h-32" /> : !d.upcomingExpirations.length ? <EmptyState title={t('dash.no_expirations')} /> : (
            <ul className="divide-y divide-line/60">
              {d.upcomingExpirations.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0"><Link to={`/members/${s.member_id}`} className="block truncate text-sm font-semibold hover:text-brand">{s.member_name}</Link><p className="text-xs text-muted">{s.plan_name}</p></div>
                  <div className="text-end"><p className="text-sm font-semibold">{date(s.end_date)}</p><p className="text-xs text-[#ff6b86]">{t('dash.days_left', { n: s.days_left })}</p></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={t('dash.recent_payments')} action={<Link to="/payments" className="text-xs font-semibold text-brand hover:underline">{t('common.view_all')}</Link>}>
          {L ? <Skeleton className="h-32" /> : !d.recentPayments.length ? <EmptyState title={t('dash.no_payments')} /> : (
            <ul className="divide-y divide-line/60">
              {d.recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{p.member_name}</p><p className="text-xs text-muted">{date(p.paid_at)} · {t(`enum.${p.method}`)}</p></div>
                  <div className="text-end"><p className={`text-sm font-bold tabular-nums ${p.type === 'refund' ? 'text-[#ff6b86]' : ''}`}>{p.type === 'refund' ? '−' : ''}{money(p.amount)}</p><Badge value={p.status} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={t('dash.recent_members')} action={<Link to="/members" className="text-xs font-semibold text-brand hover:underline">{t('common.view_all')}</Link>}>
          {L ? <Skeleton className="h-32" /> : (
            <ul className="divide-y divide-line/60">
              {d.recentRegistrations.map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-2.5">
                  <Avatar src={m.photo_path} name={m.full_name} size="h-9 w-9" />
                  <div className="min-w-0 flex-1"><Link to={`/members/${m.id}`} className="block truncate text-sm font-semibold hover:text-brand">{m.full_name}</Link><p className="text-xs text-muted">{m.member_code}</p></div>
                  <span className="text-xs text-muted">{date(m.join_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function MyOverview() {
  const { t, date, dateTime, money } = useI18n();
  const { user } = useAuth();
  const { data: d, loading, error, reload } = useFetch(() => DashboardAPI.my());
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  if (loading || !d) return <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>;

  if (d.kind === 'trainer') {
    return (
      <>
        <PageHeader title={t('dash.welcome', { name: user.full_name.split(' ')[0] })} subtitle={t('dash.trainer_subtitle')} />
        <div className="grid gap-4 sm:grid-cols-2"><StatCard label={t('dash.assigned_members')} value={d.assignedCount} icon={Users} accent /><StatCard label={t('dash.my_classes')} value={d.classesCount} icon={CalendarClock} /></div>
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <Panel title={t('dash.upcoming_sessions')} action={<Link to="/classes" className="text-xs font-semibold text-brand hover:underline">{t('common.view_all')}</Link>}>
            {!d.upcomingSessions.length ? <EmptyState title={t('dash.no_sessions')} /> : <ul className="divide-y divide-line/60">{d.upcomingSessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2.5"><div><p className="text-sm font-semibold">{s.class_name}</p><p className="text-xs text-muted">{dateTime(s.start_at)}</p></div><span className="text-sm tabular-nums">{s.booked}/{s.capacity}</span></li>))}</ul>}
          </Panel>
          <Panel title={t('dash.assigned_members')}>
            {!d.assignedMembers.length ? <EmptyState title={t('dash.no_assigned')} /> : <ul className="divide-y divide-line/60">{d.assignedMembers.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2.5"><Avatar src={m.photo_path} name={m.full_name} size="h-9 w-9" /><Link to={`/members/${m.id}`} className="text-sm font-semibold hover:text-brand">{m.full_name}</Link><span className="ms-auto text-xs text-muted">{m.member_code}</span></li>))}</ul>}
          </Panel>
        </div>
      </>
    );
  }
  if (d.kind === 'member') {
    const s = d.currentSubscription;
    return (
      <>
        <PageHeader title={t('dash.welcome', { name: user.full_name.split(' ')[0] })} subtitle={t('dash.member_subtitle')} />
        <div className="grid gap-4 md:grid-cols-3">
          <div className={`card p-5 md:col-span-2 ${s ? 'border-brand/50 shadow-glow' : ''}`}>
            <p className="text-sm text-muted">{t('dash.my_membership')}</p>
            {s ? (<>
              <div className="mt-1 flex flex-wrap items-center gap-3"><p className="text-3xl font-extrabold">{s.plan_name}</p><Badge value={s.status} /></div>
              <p className="mt-2 text-sm text-muted">{t('dash.valid_until', { date: date(s.end_date) })} · {t('dash.days_left', { n: Math.max(s.days_left, 0) })}</p>
            </>) : <p className="mt-2 text-lg font-semibold">{t('dash.no_membership')}</p>}
          </div>
          <StatCard label={t('dash.visits_30')} value={d.visitsLast30Days} icon={Activity} />
        </div>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <Panel title={t('dash.upcoming_bookings')} action={<Link to="/classes" className="text-xs font-semibold text-brand hover:underline">{t('dash.book_class')}</Link>}>
            {!d.upcomingBookings.length ? <EmptyState title={t('dash.no_bookings')} /> : <ul className="divide-y divide-line/60">{d.upcomingBookings.map((b) => <li key={b.id} className="py-2.5"><p className="text-sm font-semibold">{b.class_name}</p><p className="text-xs text-muted">{dateTime(b.start_at)}</p></li>)}</ul>}
          </Panel>
          <Panel title={t('dash.recent_visits')}>
            {!d.recentAttendance.length ? <EmptyState title={t('dash.no_visits')} /> : <ul className="divide-y divide-line/60">{d.recentAttendance.map((a) => <li key={a.id} className="py-2.5 text-sm">{dateTime(a.check_in_at)}</li>)}</ul>}
          </Panel>
          <Panel title={t('dash.recent_payments')}>
            {!d.recentPayments.length ? <EmptyState title={t('dash.no_payments')} /> : <ul className="divide-y divide-line/60">{d.recentPayments.map((p) => <li key={p.id} className="flex items-center justify-between py-2.5"><span className="text-sm">{date(p.paid_at)}</span><span className="text-sm font-bold tabular-nums">{p.type === 'refund' ? '−' : ''}{money(p.amount)}</span></li>)}</ul>}
          </Panel>
        </div>
      </>
    );
  }
  return <EmptyState title={t('common.nothing_here')} />;
}

export default function Dashboard() {
  const { can } = useAuth();
  return can('dashboard:view') ? <StaffDashboard /> : <MyOverview />;
}
