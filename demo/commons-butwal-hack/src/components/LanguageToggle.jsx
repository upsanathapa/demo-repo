export default function LanguageToggle({ lang, onChange }) {
  return (
    <div className="language-toggle" aria-label="Language">
      <button
        type="button"
        className={lang === 'en' ? 'language-toggle-active' : ''}
        onClick={() => onChange('en')}
      >
        EN
      </button>
      <button
        type="button"
        className={lang === 'ne' ? 'language-toggle-active' : ''}
        onClick={() => onChange('ne')}
      >
        नेपाली
      </button>
    </div>
  )
}
