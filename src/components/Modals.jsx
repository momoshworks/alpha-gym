import { useState } from 'react';
import { X } from 'lucide-react';
import { GYM_CONFIG, TRANSLATIONS } from '../data/alphaData';
import { saveSignupRecord } from '../utils/cloudDb';

export function SignUpModal({ isOpen, onClose, lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  const [form, setForm] = useState({ firstName: '', phone: '', email: '' });
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    await saveSignupRecord({
      name: form.firstName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      branch: GYM_CONFIG.addressAr,
    });
    setSubmitted(true);
  };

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

        <h2 id="signup-modal-title" style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: 6 }}>
          {t.signupTitle}
        </h2>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 18 }}>{t.signupSub}</p>

        {submitted ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ color: 'var(--success)', fontWeight: 600 }}>{t.formSent}</p>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              {t.signupClose}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-field">
              <label className="form-label" htmlFor="signup-name">
                {t.formName}
              </label>
              <input
                id="signup-name"
                required
                className="form-input"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="signup-phone">
                {t.formPhone}
              </label>
              <input
                id="signup-phone"
                type="tel"
                required
                className="form-input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="signup-email">
                {t.formEmail}
              </label>
              <input
                id="signup-email"
                type="email"
                className="form-input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              {t.formSubmit}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
