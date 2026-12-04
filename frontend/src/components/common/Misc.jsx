import { Search } from 'lucide-react';
import { assetUrl } from '../../services/api.js';
import { initials } from '../../utils/format.js';
import { useI18n } from '../../contexts/I18nContext.jsx';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, hint, accent = false, loading }) {
  return (
    <div className={`card relative overflow-hidden p-5 ${accent ? 'border-brand/50 shadow-glow' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">{label}</p>
          {loading ? <div className="skeleton mt-2 h-8 w-24" /> : <p className="mt-1 truncate text-3xl font-extrabold tabular-nums">{value}</p>}
          {hint && !loading && <p className="mt-1 text-xs text-muted">{hint}</p>}
        </div>
        {Icon && <div className={`rounded-lg p-2.5 ${accent ? 'bg-brand text-white' : 'bg-white/5 text-brand'}`}><Icon className="h-5 w-5" /></div>}
      </div>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }) {
  const { t } = useI18n();
  return (
    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-muted" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || t('common.search')} aria-label={placeholder || t('common.search')} className="field !ps-9" />
    </div>
  );
}

export function FilterSelect({ value, onChange, options, placeholder, label }) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-label={label || placeholder} className="field !w-auto min-w-[140px]">
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function Avatar({ src, name, size = 'h-10 w-10', className = '' }) {
  const url = assetUrl(src);
  return url
    ? <img src={url} alt={name || ''} loading="lazy" className={`${size} shrink-0 rounded-full border border-line object-cover ${className}`} />
    : <div aria-hidden className={`${size} flex shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xs font-bold text-brand ${className}`}>{initials(name)}</div>;
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tb) => (
        <button key={tb.value} role="tab" aria-selected={value === tb.value} onClick={() => onChange(tb.value)}
          className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${value === tb.value ? 'border-brand text-white' : 'border-transparent text-muted hover:text-white'}`}>
          {tb.label}
        </button>
      ))}
    </div>
  );
}

export const DateRange = ({ from, to, onFrom, onTo }) => {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2">
      <input type="date" value={from || ''} onChange={(e) => onFrom(e.target.value)} className="field !w-auto" aria-label={t('common.from')} />
      <span className="text-muted">→</span>
      <input type="date" value={to || ''} onChange={(e) => onTo(e.target.value)} className="field !w-auto" aria-label={t('common.to')} />
    </div>
  );
};

export function DetailRow({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/60 py-2.5 text-sm last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-end font-medium">{children ?? '—'}</span>
    </div>
  );
}
