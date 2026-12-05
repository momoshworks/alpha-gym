import { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import AlphaLogo from './AlphaLogo';
import { NAV_ITEMS, TRANSLATIONS } from '../data/alphaData';

export default function Footer({ onNavigate, lang = 'en' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [companyOpen, setCompanyOpen] = useState(true);

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
  };

  const handleNav = (id) => {
    onNavigate(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-top-grid">
          {/* Left: Circular Alpha Crest */}
          <div>
            <AlphaLogo size={65} />
            <p
              style={{
                marginTop: 16,
                fontSize: 14,
                color: '#9c9c9c',
                maxWidth: 260,
                lineHeight: 1.6,
              }}
            >
              Strength is more than muscle — it’s a mindset. Train across Egypt’s premier fitness clubs.
            </p>
          </div>

          {/* Center: Our Company */}
          <div>
            <button
              type="button"
              onClick={() => setCompanyOpen((prev) => !prev)}
              className="footer-heading"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                width: '100%',
              }}
            >
              {t.footerCompany}
              <ChevronDown
                size={15}
                style={{
                  transform: companyOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease',
                }}
              />
            </button>
            {companyOpen && (
              <ul className="footer-links">
                {NAV_ITEMS.map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => handleNav(item.id)}>
                      {lang === 'ar' ? item.labelAr : item.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Right: Exclusive Benefits Newsletter + Follow Us */}
          <div>
            <div className="footer-heading">{t.footerBenefits}</div>
            {subscribed ? (
              <p style={{ color: '#F2848E', fontSize: 14, marginBottom: 20 }}>
                Thank you for subscribing to Alpha Egypt exclusive offers and events!
              </p>
            ) : (
              <form className="footer-newsletter-form" onSubmit={handleSubscribe}>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter email here"
                  aria-label="Email address for exclusive offers"
                />
                <button
                  type="submit"
                  aria-label="Subscribe"
                  style={{ color: '#F2848E', display: 'flex', alignItems: 'center', padding: 4 }}
                >
                  <ArrowRight size={18} />
                </button>
              </form>
            )}
            <p style={{ fontSize: 13, color: '#9c9c9c', marginBottom: 28 }}>
              {t.footerBenefitsSub}
            </p>

            <div className="footer-heading" style={{ marginBottom: 10 }}>
              {t.footerFollow}
            </div>
            <div className="footer-socials">
              <a href="#facebook" onClick={(e) => e.preventDefault()} className="social-icon-link" aria-label="Facebook">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </a>
              <a href="#instagram" onClick={(e) => e.preventDefault()} className="social-icon-link" aria-label="Instagram">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <a href="#tiktok" onClick={(e) => e.preventDefault()} className="social-icon-link" aria-label="TikTok">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
                </svg>
              </a>
              <a href="#linkedin" onClick={(e) => e.preventDefault()} className="social-icon-link" aria-label="LinkedIn">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect width="4" height="12" x="2" y="9" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Policies */}
        <div className="footer-bottom">
          <span>{t.footerRights}</span>
          <div className="footer-policy-links">
            <a href="#privacy" onClick={(e) => e.preventDefault()}>
              Privacy policy
            </a>
            <a href="#refund" onClick={(e) => e.preventDefault()}>
              Refund policy
            </a>
            <a href="#terms" onClick={(e) => e.preventDefault()}>
              Terms of service
            </a>
            <button type="button" onClick={() => handleNav('contact')}>
              Contact information
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
