import { X } from 'lucide-react';
import { TRANSLATIONS } from '../data/alphaData';
import RegistrationForm from './RegistrationForm';

export function SignUpModal({ isOpen, onClose, lang = 'ar', source = 'hero_form' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="signup-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="icon-toggle-btn"
          onClick={onClose}
          aria-label={t.signupClose}
          style={{ position: 'absolute', top: 14, insetInlineEnd: 14, minWidth: 40, minHeight: 40 }}
        >
          <X size={18} />
        </button>

        <h2 id="signup-modal-title" style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: 6 }}>
          {t.signupTitle}
        </h2>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 16 }}>{t.signupSub}</p>

        <RegistrationForm source={source} lang={lang} />
      </div>
    </div>
  );
}
