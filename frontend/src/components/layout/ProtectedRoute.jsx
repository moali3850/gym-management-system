import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import { PageSpinner, EmptyState } from '../common/Feedback.jsx';

/** `perm`: any of these permissions. The API enforces the same rules: this only decides what to render. */
export default function ProtectedRoute({ children, perm }) {
  const { user, loading, can } = useAuth();
  const { t } = useI18n();
  const location = useLocation();
  if (loading) return <PageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (perm && !can(...perm)) return <EmptyState icon={ShieldAlert} title={t('common.forbidden_title')} hint={t('common.forbidden_hint')} />;
  return children;
}
