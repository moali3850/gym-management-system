import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { AuthAPI, TOKEN_KEY } from '../services/api.js';
import { useI18n } from './I18nContext.jsx';

const AuthContext = createContext(null);

function tokenExpiry(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.exp * 1000;
  } catch { return 0; }
}

export function AuthProvider({ children }) {
  const { t, setLang } = useI18n();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));
  const lastActivity = useRef(Date.now());

  const clearSession = useCallback(() => { localStorage.removeItem(TOKEN_KEY); setUser(null); }, []);

  const applySession = useCallback((token, profile) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(profile);
    if (profile?.language) setLang(profile.language);
  }, [setLang]);

  // Restore the session on page load
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    AuthAPI.me().then((r) => { setUser(r.data); if (r.data.language) setLang(r.data.language); }).catch(clearSession).finally(() => setLoading(false));
  }, [clearSession, setLang]);

  // Token expired / revoked on any request -> sign out with an explanation
  useEffect(() => {
    const onExpired = (e) => { clearSession(); toast.warn(t(e.detail?.code === 'TOKEN_EXPIRED' ? 'auth.session_expired' : 'auth.session_invalid')); };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [clearSession, t]);

  // Sliding session: while the user is active, renew the token when less than 30 minutes remain.
  useEffect(() => {
    const bump = () => { lastActivity.current = Date.now(); };
    ['click', 'keydown', 'mousemove'].forEach((ev) => window.addEventListener(ev, bump, { passive: true }));
    const timer = setInterval(async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return;
      const left = tokenExpiry(token) - Date.now();
      if (left <= 0) { window.dispatchEvent(new CustomEvent('auth:expired', { detail: { code: 'TOKEN_EXPIRED' } })); return; }
      if (left < 30 * 60 * 1000 && Date.now() - lastActivity.current < 10 * 60 * 1000) {
        try { const r = await AuthAPI.refresh(); localStorage.setItem(TOKEN_KEY, r.data.token); } catch { /* the 401 handler deals with it */ }
      }
    }, 60 * 1000);
    return () => { clearInterval(timer); ['click', 'keydown', 'mousemove'].forEach((ev) => window.removeEventListener(ev, bump)); };
  }, []);

  const login = useCallback(async (email, password) => {
    const r = await AuthAPI.login({ email, password });
    applySession(r.data.token, r.data.user);
    return r.data.user;
  }, [applySession]);

  const logout = useCallback(async () => {
    try { await AuthAPI.logout(); } catch { /* ignore */ }
    clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => { const r = await AuthAPI.me(); setUser(r.data); return r.data; }, []);

  const value = useMemo(() => ({
    user, loading, login, logout, refreshUser, applySession, setUser,
    can: (...perms) => !!user && perms.some((p) => user.permissions?.includes(p)),
    isRole: (...roles) => !!user && roles.includes(user.role),
  }), [user, loading, login, logout, refreshUser, applySession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
