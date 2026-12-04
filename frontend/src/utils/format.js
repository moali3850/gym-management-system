const CURRENCY = import.meta.env.VITE_CURRENCY || 'EGP';
const locale = (lang) => (lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US');

export const money = (v, lang = 'en') => new Intl.NumberFormat(locale(lang), { style: 'currency', currency: CURRENCY, maximumFractionDigits: 2 }).format(Number(v) || 0);
export const number = (v, lang = 'en') => new Intl.NumberFormat(locale(lang)).format(Number(v) || 0);

/** 'YYYY-MM-DD' business dates are calendar days: never shift them through a time zone. */
export function date(s, lang = 'en') {
  if (!s) return '—';
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat(locale(lang), { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(y, m - 1, d));
}
/** Server timestamps are UTC strings 'YYYY-MM-DD HH:mm:ss'. */
export const parseUtc = (s) => (s ? new Date(`${String(s).replace(' ', 'T')}Z`) : null);
export function dateTime(s, lang = 'en') {
  const d = parseUtc(s);
  return d ? new Intl.DateTimeFormat(locale(lang), { dateStyle: 'medium', timeStyle: 'short' }).format(d) : '—';
}
export function time(s, lang = 'en') {
  const d = parseUtc(s);
  return d ? new Intl.DateTimeFormat(locale(lang), { timeStyle: 'short' }).format(d) : '—';
}
export const toInputDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return toInputDay(new Date(y, m - 1, d + n)); };
/** <input type="datetime-local"> value -> ISO string (interpreted in the browser's time zone) */
export const localToIso = (v) => (v ? new Date(v).toISOString() : v);
export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
export const minutes = (n) => (n == null ? '—' : n >= 60 ? `${Math.floor(n / 60)}h ${n % 60}m` : `${n}m`);
