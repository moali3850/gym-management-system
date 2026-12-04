import { Dumbbell, Languages } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext.jsx';

export default function AuthShell({ title, subtitle, children, footer }) {
  const { t, lang, toggleLang } = useI18n();
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute -top-40 start-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-brand/20 blur-[120px]" />
      <button onClick={toggleLang} className="btn btn-ghost absolute end-4 top-4"><Languages className="h-4 w-4" />{lang === 'ar' ? 'English' : 'العربية'}</button>
      <div className="page-enter relative w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="rounded-xl bg-brand p-2.5 shadow-glow"><Dumbbell className="h-6 w-6" /></div>
          <span className="text-2xl font-extrabold tracking-tight">{t('app.name')}</span>
        </div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <p className="mt-5 text-center text-sm text-muted">{footer}</p>}
      </div>
    </div>
  );
}
