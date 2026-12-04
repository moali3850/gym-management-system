import { useState } from 'react';
import { toast } from 'react-toastify';
import { Avatar, DetailRow, PageHeader } from '../../components/common/Misc.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import { AuthAPI, TOKEN_KEY, errorMessage } from '../../services/api.js';

export default function ProfilePage() {
  const { t, dateTime, setLang } = useI18n();
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ full_name: user.full_name, phone: user.phone || '', language: user.language });
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [busy, setBusy] = useState(null);
  const [pwError, setPwError] = useState('');

  const saveProfile = async (ev) => {
    ev.preventDefault(); setBusy('profile');
    try { const r = await AuthAPI.updateProfile({ full_name: form.full_name, phone: form.phone, language: form.language }); setUser(r.data); setLang(r.data.language); toast.success(t('common.saved')); }
    catch (err) { toast.error(errorMessage(err)); } finally { setBusy(null); }
  };
  const savePassword = async (ev) => {
    ev.preventDefault(); setPwError('');
    if (pw.new_password !== pw.confirm) { setPwError(t('auth.passwords_differ')); return; }
    setBusy('pw');
    try {
      const r = await AuthAPI.changePassword({ current_password: pw.current_password, new_password: pw.new_password });
      localStorage.setItem(TOKEN_KEY, r.data.token); // other devices are signed out; this one continues with a fresh token
      setPw({ current_password: '', new_password: '', confirm: '' }); toast.success(t('profile.password_changed'));
    } catch (err) { setPwError(errorMessage(err)); } finally { setBusy(null); }
  };

  return (
    <>
      <PageHeader title={t('nav.profile')} subtitle={t('profile.subtitle')} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card h-fit p-5 text-center">
          <Avatar src={user.photo_path} name={user.full_name} size="mx-auto h-24 w-24" className="!text-2xl" />
          <h2 className="mt-3 text-lg font-bold">{user.full_name}</h2>
          <div className="mt-1"><Badge value={user.role} /></div>
          <div className="mt-4 text-start">
            <DetailRow label={t('field.email')}><span dir="ltr">{user.email}</span></DetailRow>
            {user.member_code && <DetailRow label={t('field.code')}>{user.member_code}</DetailRow>}
            <DetailRow label={t('profile.last_login')}>{user.last_login_at ? dateTime(user.last_login_at) : null}</DetailRow>
          </div>
        </div>
        <div className="space-y-6 lg:col-span-2">
          <form onSubmit={saveProfile} className="card space-y-4 p-5">
            <h2 className="font-bold">{t('profile.details')}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="pn" className="mb-1.5 block text-sm font-medium">{t('field.full_name')}</label><input id="pn" required minLength={2} className="field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
              <div><label htmlFor="pp" className="mb-1.5 block text-sm font-medium">{t('field.phone')}</label><input id="pp" type="tel" className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label htmlFor="pl" className="mb-1.5 block text-sm font-medium">{t('common.language')}</label><select id="pl" className="field" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}><option value="en">English</option><option value="ar">العربية</option></select></div>
            </div>
            <Button type="submit" loading={busy === 'profile'}>{t('common.save')}</Button>
          </form>
          <form onSubmit={savePassword} className="card space-y-4 p-5">
            <h2 className="font-bold">{t('profile.change_password')}</h2>
            {pwError && <div role="alert" className="rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-[#ff9aae]">{pwError}</div>}
            <div className="grid gap-4 sm:grid-cols-3">
              {[['current_password', 'profile.current_password', 'current-password'], ['new_password', 'auth.new_password', 'new-password'], ['confirm', 'auth.confirm_password', 'new-password']].map(([k, label, ac]) => (
                <div key={k}><label htmlFor={k} className="mb-1.5 block text-sm font-medium">{t(label)}</label><input id={k} type="password" required autoComplete={ac} className="field" value={pw[k]} onChange={(e) => setPw({ ...pw, [k]: e.target.value })} /></div>
              ))}
            </div>
            <p className="text-xs text-muted">{t('auth.password_rules')} {t('profile.signs_out_others')}</p>
            <Button type="submit" loading={busy === 'pw'}>{t('profile.change_password')}</Button>
          </form>
        </div>
      </div>
    </>
  );
}
