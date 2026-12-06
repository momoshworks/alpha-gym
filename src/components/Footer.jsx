import AlphaLogo from './AlphaLogo';
import { GYM_CONFIG, PUBLIC_NAV_ITEMS, TRANSLATIONS } from '../data/alphaData';
import { buildGeneralWhatsAppUrl } from '../utils/subscriptionUtils';

export default function Footer({ onNavigate, lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;

  const goTo = (id) => {
    onNavigate(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <AlphaLogo size={40} alt={t.brand} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{t.brand}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {lang === 'ar' ? GYM_CONFIG.addressAr : GYM_CONFIG.addressEn}
            </div>
          </div>
        </div>

        <div className="footer-links">
          {PUBLIC_NAV_ITEMS.map((item) => (
            <button key={item.id} type="button" onClick={() => goTo(item.id)}>
              {lang === 'ar' ? item.labelAr : item.labelEn}
            </button>
          ))}
          <a href={buildGeneralWhatsAppUrl()} target="_blank" rel="noopener noreferrer">
            {GYM_CONFIG.phoneDisplay}
          </a>
        </div>

        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{t.footerRights}</div>
      </div>
    </footer>
  );
}
