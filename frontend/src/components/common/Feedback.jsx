import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext.jsx';
import Button from './Button.jsx';

export const Skeleton = ({ className = 'h-4 w-full' }) => <div className={`skeleton ${className}`} aria-hidden />;

export const Spinner = ({ className = 'h-6 w-6' }) => <Loader2 className={`animate-spin text-brand ${className}`} aria-label="Loading" />;

export function PageSpinner() {
  return <div className="flex min-h-[40vh] items-center justify-center"><Spinner className="h-8 w-8" /></div>;
}

export function EmptyState({ icon: Icon = Inbox, title, hint, action }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="mb-1 rounded-full border border-line bg-surface p-3"><Icon className="h-6 w-6 text-muted" /></div>
      <p className="font-semibold">{title || t('common.nothing_here')}</p>
      {hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="rounded-full border border-brand/40 bg-brand/10 p-3"><AlertTriangle className="h-6 w-6 text-brand" /></div>
      <p className="font-semibold">{t('common.error_title')}</p>
      <p className="max-w-md text-sm text-muted">{message}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  );
}
