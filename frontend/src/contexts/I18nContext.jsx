import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from '../locales/en.js';
import ar from '../locales/ar.js';
import * as fmt from '../utils/format.js';

const dictionaries = { en, ar };
const I18nContext = createContext(null);

const humanize = (key) => key.split('.').pop().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => (localStorage.getItem('gym_lang') === 'ar' ? 'ar' : 'en'));

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('gym_lang', lang);
  }, [lang]);

  const t = useCallback((key, params) => {
    let s = dictionaries[lang][key] ?? dictionaries.en[key] ?? humanize(key);
    if (params) Object.entries(params).forEach(([k, v]) => { s = s.replaceAll(`{${k}}`, String(v)); });
    return s;
  }, [lang]);

  const value = useMemo(() => ({
    lang, dir: lang === 'ar' ? 'rtl' : 'ltr', isRtl: lang === 'ar', t,
    has: (k) => k in dictionaries[lang] || k in dictionaries.en,
    setLang: (l) => setLangState(l === 'ar' ? 'ar' : 'en'),
    toggleLang: () => setLangState((l) => (l === 'ar' ? 'en' : 'ar')),
    money: (v) => fmt.money(v, lang), number: (v) => fmt.number(v, lang),
    date: (v) => fmt.date(v, lang), dateTime: (v) => fmt.dateTime(v, lang), time: (v) => fmt.time(v, lang),
    /** Translate an enum value (status, method, role...) */
    e: (v) => (v == null || v === '' ? '—' : (dictionaries[lang][`enum.${v}`] ?? dictionaries.en[`enum.${v}`] ?? humanize(String(v)))),
  }), [lang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
