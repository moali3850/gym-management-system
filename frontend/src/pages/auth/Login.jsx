import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import AuthShell from './AuthShell.jsx';
import Button from '../../components/common/Button.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import { errorMessage } from '../../services/api.js';

export default function Login() {
  const { t } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await login(form.email.trim(), form.password); navigate(location.state?.from || '/', { replace: true }); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };

  return (
    <AuthShell title={t('auth.sign_in')} subtitle={t('auth.sign_in_hint')}
      footer={<>{t('auth.no_account')} <Link to="/register" className="font-semibold text-brand hover:underline">{t('auth.register')}</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        {error && <div role="alert" className="rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-[#ff9aae]">{error}</div>}
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium">{t('field.email')}</label>
          <input id="email" type="email" required autoComplete="username" className="field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-medium">{t('field.password')}</label>
            <Link to="/forgot-password" className="text-xs text-muted hover:text-brand">{t('auth.forgot')}</Link>
          </div>
          <div className="relative">
            <input id="password" type={show ? 'text' : 'password'} required autoComplete="current-password" className="field !pe-10" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 end-3 text-muted hover:text-white" aria-label={show ? t('auth.hide') : t('auth.show')}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
          </div>
        </div>
        <Button type="submit" loading={busy} className="w-full">{t('auth.sign_in')}</Button>
      </form>
    </AuthShell>
  );
}
