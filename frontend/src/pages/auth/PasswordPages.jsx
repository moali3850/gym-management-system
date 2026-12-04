import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import AuthShell from './AuthShell.jsx';
import Button from '../../components/common/Button.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import { AuthAPI, errorMessage } from '../../services/api.js';

const back = (t) => <Link to="/login" className="font-semibold text-brand hover:underline">{t('auth.back_to_login')}</Link>;
const Err = ({ children }) => children ? <div role="alert" className="rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-[#ff9aae]">{children}</div> : null;

export function ForgotPassword() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await AuthAPI.forgot({ email: email.trim() }); setSent(true); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };
  return (
    <AuthShell title={t('auth.forgot_title')} subtitle={t('auth.forgot_hint')} footer={back(t)}>
      {sent ? <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-3 text-sm text-emerald-300">{t('auth.reset_sent')}</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Err>{error}</Err>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">{t('field.email')}</label>
            <input id="email" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button type="submit" loading={busy} className="w-full">{t('auth.send_link')}</Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) { setError(t('auth.passwords_differ')); return; }
    setBusy(true); setError('');
    try { await AuthAPI.reset({ token, password }); toast.success(t('auth.password_updated')); navigate('/login'); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };
  return (
    <AuthShell title={t('auth.reset_title')} footer={back(t)}>
      <form onSubmit={submit} className="space-y-4">
        <Err>{!token ? t('auth.reset_missing_token') : error}</Err>
        {[['password', password, setPassword, 'auth.new_password'], ['confirm', confirm, setConfirm, 'auth.confirm_password']].map(([id, v, set, label]) => (
          <div key={id}>
            <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{t(label)}</label>
            <input id={id} type="password" required autoComplete="new-password" className="field" value={v} onChange={(e) => set(e.target.value)} />
          </div>
        ))}
        <p className="text-xs text-muted">{t('auth.password_rules')}</p>
        <Button type="submit" loading={busy} disabled={!token} className="w-full">{t('auth.reset_title')}</Button>
      </form>
    </AuthShell>
  );
}
