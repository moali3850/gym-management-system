import { Link } from 'react-router-dom';
import { useI18n } from '../contexts/I18nContext.jsx';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <p className="text-7xl font-extrabold text-brand">404</p>
      <p className="text-lg font-semibold">{t('common.not_found')}</p>
      <Link to="/" className="btn btn-primary">{t('nav.dashboard')}</Link>
    </div>
  );
}
