import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const languages = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'gu', label: 'ગુજરાતી' }
];

export function LanguageSelector() {
  const { i18n, t } = useTranslation();

  const changeLanguage = (event) => {
    const language = event.target.value;
    i18n.changeLanguage(language);
    localStorage.setItem('gauamrut_language', language);
    document.documentElement.lang = language;
  };

  return (
    <label className="relative flex h-11 items-center rounded-xl border border-slate-200 bg-white pl-9 shadow-sm">
      <Languages size={17} className="pointer-events-none absolute left-3 text-slate-500" aria-hidden />
      <span className="sr-only">{t('header.language')}</span>
      <select value={i18n.resolvedLanguage || 'en'} onChange={changeLanguage}
        className="h-full appearance-none rounded-xl bg-transparent py-2 pl-1 pr-7 text-sm font-medium text-slate-700 outline-none"
        aria-label={t('header.language')}>
        {languages.map((language) => (
          <option key={language.code} value={language.code}>{language.label}</option>
        ))}
      </select>
    </label>
  );
}

export default LanguageSelector;
