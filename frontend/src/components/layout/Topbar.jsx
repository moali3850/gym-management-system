import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Languages, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useI18n } from '../../contexts/I18nContext.jsx';
import { AuthAPI, NotificationsAPI } from '../../services/api.js';
import { Avatar } from '../common/Misc.jsx';
import Badge from '../common/Badge.jsx';

function Bell_() {
  const { t } = useI18n();
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => NotificationsAPI.unread().then((r) => alive && setN(r.data.unread)).catch(() => {});
    load();
    const id = setInterval(load, 60000);
    window.addEventListener('notifications:changed', load);
    return () => { alive = false; clearInterval(id); window.removeEventListener('notifications:changed', load); };
  }, []);
  return (
    <Link to="/notifications" className="btn btn-ghost relative !p-2.5" aria-label={`${t('nav.notifications')}${n ? ` (${n})` : ''}`}>
      <Bell className="h-5 w-5" />
      {n > 0 && <span className="absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold">{n > 99 ? '99+' : n}</span>}
    </Link>
  );
}

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
  const { t, lang, toggleLang } = useI18n();

  const switchLang = () => {
    const next = lang === 'ar' ? 'en' : 'ar';
    toggleLang();
    AuthAPI.updateProfile({ language: next }).catch(() => {}); // remember the choice on the account
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-ink/85 px-4 backdrop-blur lg:px-8">
      <button className="btn btn-ghost !p-2.5 lg:hidden" onClick={onMenu} aria-label="Menu"><Menu className="h-5 w-5" /></button>
      <div className="hidden lg:block" />
      <div className="flex items-center gap-1.5">
        <button className="btn btn-ghost !px-3" onClick={switchLang} aria-label={t('common.language')}><Languages className="h-4 w-4" />{lang === 'ar' ? 'English' : 'العربية'}</button>
        <Bell_ />
        <div className="mx-1 hidden h-8 w-px bg-line sm:block" />
        <Link to="/profile" className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-white/5">
          <Avatar src={user.photo_path} name={user.full_name} size="h-9 w-9" />
          <div className="hidden text-start sm:block">
            <p className="text-sm font-semibold leading-tight">{user.full_name}</p>
            <div className="mt-0.5"><Badge value={user.role} /></div>
          </div>
        </Link>
        <button className="btn btn-ghost !p-2.5" onClick={logout} aria-label={t('auth.logout')} title={t('auth.logout')}><LogOut className="h-5 w-5" /></button>
      </div>
    </header>
  );
}
