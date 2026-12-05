import { setLanguage, toggleTheme, useLanguage, useTheme, useTranslation } from '../lib/preferences'

export default function Preferences() {
  const language = useLanguage()
  const theme = useTheme()
  const t = useTranslation()
  const nextTheme = t(theme === 'dark' ? 'Use light theme' : 'Use dark theme')
  return <div className="preferences">
    <div className="languages" role="group" aria-label={t('Language')}>
      <button type="button" lang="vi" aria-label="Tiếng Việt" aria-pressed={language === 'vi'} onClick={() => setLanguage('vi')}>VN</button>
      <span aria-hidden="true">|</span>
      <button type="button" lang="en" aria-label="English" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
    </div>
    <button type="button" className="theme-toggle" title={nextTheme} aria-label={nextTheme} onClick={toggleTheme}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        {theme === 'dark' ? <><circle cx="12" cy="12" r="3.8"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></> : <path d="M20.5 14a8.6 8.6 0 0 1-10.6-10.6A8.8 8.8 0 1 0 20.5 14Z"/>}
      </svg>
    </button>
  </div>
}
