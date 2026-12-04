const escapeLike = (s) => String(s).replace(/[\\%_]/g, (c) => `\\${c}`);

function parsePagination(q = {}, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || defaultLimit, 1), maxLimit);
  return { page, limit, offset: (page - 1) * limit };
}

/** ORDER BY built only from a whitelist -> no SQL injection through sort params. */
function sortClause(q, allowed, fallback) {
  const col = allowed[q.sort];
  if (!col) return fallback;
  const dir = String(q.order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  return `${col} ${dir}, ${fallback}`;
}

/** Tiny WHERE builder: w.add('m.status = ?', 'active') */
class Where {
  constructor() { this.parts = []; this.params = []; }
  add(sql, ...params) { this.parts.push(sql); this.params.push(...params); return this; }
  get sql() { return this.parts.length ? `WHERE ${this.parts.join(' AND ')}` : ''; }
}

const pageMeta = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) });

module.exports = { escapeLike, parsePagination, sortClause, Where, pageMeta };
