import { ArrowDown, ArrowUp } from 'lucide-react';
import { EmptyState, ErrorState } from '../common/Feedback.jsx';
import Pagination from './Pagination.jsx';

/**
 * columns: [{ key, label, render?(row), sortable?, className? }]
 * Handles loading skeletons, empty state, error state, sorting and pagination.
 */
export default function DataTable({ columns, rows, loading, error, onRetry, meta, onPage, sort, onSort, empty, rowKey = 'id', onRowClick }) {
  if (error && !rows?.length) return <div className="card"><ErrorState message={error} onRetry={onRetry} /></div>;
  const showSkeleton = loading && !rows?.length;
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead className="border-b border-line bg-surface/60">
            <tr>
              {columns.map((c) => {
                const active = sort?.sort === c.key;
                return (
                  <th key={c.key} className={`th ${c.className || ''}`} aria-sort={active ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.sortable && onSort ? (
                      <button onClick={() => onSort(c.key)} className="inline-flex items-center gap-1 hover:text-white">
                        {c.label}{active && (sort.order === 'asc' ? <ArrowUp className="h-3 w-3 text-brand" /> : <ArrowDown className="h-3 w-3 text-brand" />)}
                      </button>
                    ) : c.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className={loading && rows?.length ? 'opacity-60' : ''}>
            {showSkeleton && Array.from({ length: 6 }).map((_, i) => (
              <tr key={i} className="border-b border-line/60">{columns.map((c) => <td key={c.key} className="td"><div className="skeleton h-4 w-3/4" /></td>)}</tr>
            ))}
            {rows?.map((row) => (
              <tr key={row[rowKey]} onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`border-b border-line/60 last:border-0 hover:bg-white/[.03] ${onRowClick ? 'cursor-pointer' : ''}`}>
                {columns.map((c) => <td key={c.key} className={`td ${c.className || ''}`}>{c.render ? c.render(row) : (row[c.key] ?? '—')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!loading && !error && !rows?.length && <EmptyState title={empty?.title} hint={empty?.hint} action={empty?.action} />}
      {rows?.length > 0 && <Pagination meta={meta} onPage={onPage} />}
    </div>
  );
}
