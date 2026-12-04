import { useState } from 'react';
import useDebounce from './useDebounce.js';

/** Shared state for list pages: page, search (debounced), filters, sort. */
export default function useListQuery(initial = {}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filters, setFiltersState] = useState(initial);
  const [sort, setSortState] = useState({ sort: undefined, order: undefined });
  const debounced = useDebounce(search);

  const params = { page, limit: 15, search: debounced || undefined, ...filters, ...sort };
  return {
    params, page, search, filters, sort,
    setPage,
    setSearch: (v) => { setSearch(v); setPage(1); },
    setFilter: (k, v) => { setFiltersState((f) => ({ ...f, [k]: v })); setPage(1); },
    setSort: (key) => setSortState((s) => (s.sort === key ? { sort: key, order: s.order === 'asc' ? 'desc' : 'asc' } : { sort: key, order: 'asc' })),
    key: JSON.stringify(params),
  };
}
