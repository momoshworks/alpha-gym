import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { GYM_CONFIG, TRANSLATIONS } from '../data/alphaData';
import { saveSignupRecord } from '../utils/cloudDb';
import { buildGeneralWhatsAppUrl } from '../utils/subscriptionUtils';
import { LocationSection, TrainingGrid } from './HomeSections';
import MembershipsConversionPage from './MembershipsConversionPage';

export function MembershipsPage({ lang = 'ar' }) {
  return <MembershipsConversionPage lang={lang} />;
}

export function ClassesPage({ lang = 'ar' }) {
  return <TrainingGrid lang={lang} />;
}

export function ContactPage({ lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await saveSignupRecord({
      name: form.name,
      phone: form.phone,
      email: form.email,
      branch: GYM_CONFIG.addressAr,
    });
    setSent(true);
  };

  return (
    <>
      <section className="section-block">
        <div className="container">
          <div className="section-header">
            <h1 className="section-title">{t.contactTitle}</h1>
            <p className="section-sub">{t.contactSub}</p>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>{t.brand}</h2>
              <p className="prose-text">
                {lang === 'ar' ? GYM_CONFIG.addressAr : GYM_CONFIG.addressEn}
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: 15 }}>
                {lang === 'ar' ? GYM_CONFIG.hoursAr : GYM_CONFIG.hoursEn}
              </p>
              <a
                href={buildGeneralWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                <MessageCircle size={17} />
                <span>
                  {t.heroCta} ({GYM_CONFIG.phoneDisplay})
                </span>
              </a>
            </div>

            <div className="card">
              {sent ? (
                <p style={{ color: 'var(--success)', fontWeight: 600 }}>{t.formSent}</p>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="form-field">
                    <label className="form-label" htmlFor="contact-name">
                      {t.formName}
                    </label>
                    <input
                      id="contact-name"
                      required
                      className="form-input"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="contact-phone">
                      {t.formPhone}
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      required
                      className="form-input"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="contact-email">
                      {t.formEmail}
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      className="form-input"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="contact-msg">
                      {t.formMessage}
                    </label>
                    <textarea
                      id="contact-msg"
                      rows={3}
                      className="form-textarea"
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                    {t.formSubmit}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      <LocationSection lang={lang} />
    </>
  );
}
