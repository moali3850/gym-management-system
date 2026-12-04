import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import AuthShell from './AuthShell.jsx';
import Button from '../../components/common/Button.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import { AuthAPI, errorMessage } from '../../services/api.js';

export default function Register() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await AuthAPI.register({ ...form, phone: form.phone || undefined }); toast.success(t('auth.registered')); navigate('/login'); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };
  return (
    <AuthShell title={t('auth.register')} subtitle={t('auth.register_hint')} footer={<Link to="/login" className="font-semibold text-brand hover:underline">{t('auth.back_to_login')}</Link>}>
      <form onSubmit={submit} className="space-y-4">
        {error && <div role="alert" className="rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-[#ff9aae]">{error}</div>}
        {[['full_name', 'text', 'field.full_name'], ['email', 'email', 'field.email'], ['phone', 'tel', 'field.phone'], ['password', 'password', 'field.password']].map(([k, type, label]) => (
          <div key={k}>
            <label htmlFor={k} className="mb-1.5 block text-sm font-medium">{t(label)}</label>
            <input id={k} type={type} required={k !== 'phone'} className="field" value={form[k]} onChange={set(k)} autoComplete={k === 'password' ? 'new-password' : undefined} />
            {k === 'password' && <p className="mt-1 text-xs text-muted">{t('auth.password_rules')}</p>}
          </div>
        ))}
        <Button type="submit" loading={busy} className="w-full">{t('auth.register')}</Button>
      </form>
    </AuthShell>
  );
}
