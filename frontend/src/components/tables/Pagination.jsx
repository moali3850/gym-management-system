import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext.jsx';

export default function Pagination({ meta, onPage }) {
  const { t, number, isRtl } = useI18n();
  if (!meta || meta.totalPages <= 1) return meta ? <p className="px-4 py-3 text-xs text-muted">{t('common.total', { n: number(meta.total) })}</p> : null;
  const Prev = isRtl ? ChevronRight : ChevronLeft; const Next = isRtl ? ChevronLeft : ChevronRight;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
      <p className="text-xs text-muted">{t('common.page_of', { page: number(meta.page), pages: number(meta.totalPages), n: number(meta.total) })}</p>
      <div className="flex gap-1">
        <button className="btn btn-secondary !p-2" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} aria-label={t('common.previous')}><Prev className="h-4 w-4" /></button>
        <button className="btn btn-secondary !p-2" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)} aria-label={t('common.next')}><Next className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
