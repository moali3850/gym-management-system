import { useI18n } from '../../contexts/I18nContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useListQuery from '../../hooks/useListQuery.js';
import { LogsAPI } from '../../services/api.js';
import { PageHeader, SearchInput, FilterSelect } from '../../components/common/Misc.jsx';
import DataTable from '../../components/tables/DataTable.jsx';

const ENTITIES = ['user', 'member', 'trainer', 'plan', 'discount', 'subscription', 'payment', 'attendance', 'class', 'session', 'booking', 'equipment', 'notification'];

export default function ActivityLogPage() {
  const { t, dateTime } = useI18n();
  const q = useListQuery();
  const { data, meta, loading, error, reload } = useFetch(() => LogsAPI.list(q.params), [q.key]);
  const columns = [
    { key: 'when', label: t('field.date'), render: (l) => dateTime(l.created_at) },
    { key: 'user', label: t('log.user'), render: (l) => l.user_name || '—' },
    { key: 'action', label: t('log.action'), render: (l) => <code className="rounded bg-white/5 px-2 py-0.5 text-xs">{l.action}</code> },
    { key: 'entity', label: t('log.entity'), render: (l) => (l.entity ? `${l.entity}${l.entity_id ? ` #${l.entity_id}` : ''}` : '—') },
    { key: 'details', label: t('log.details'), render: (l) => <span className="block max-w-xs truncate text-xs text-muted" title={l.details ? JSON.stringify(l.details) : ''}>{l.details ? JSON.stringify(l.details) : '—'}</span> },
    { key: 'ip', label: 'IP', render: (l) => <span className="text-xs text-muted" dir="ltr">{l.ip_address || '—'}</span> },
  ];
  return (
    <>
      <PageHeader title={t('nav.activity')} subtitle={t('log.subtitle')} />
      <div className="mb-4 flex flex-wrap gap-2"><SearchInput value={q.search} onChange={q.setSearch} placeholder={t('log.search')} /><FilterSelect value={q.filters.entity} onChange={(v) => q.setFilter('entity', v)} placeholder={t('log.entity')} options={ENTITIES.map((x) => ({ value: x, label: x }))} /></div>
      <DataTable columns={columns} rows={data} meta={meta} loading={loading} error={error} onRetry={reload} onPage={q.setPage} empty={{ title: t('log.empty') }} />
    </>
  );
}
