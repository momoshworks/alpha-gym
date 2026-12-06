import { useState } from 'react';
import { Globe, Menu, Moon, Sun, X } from 'lucide-react';
import AlphaLogo from './AlphaLogo';
import { PUBLIC_NAV_ITEMS, TRANSLATIONS } from '../data/alphaData';

export default function Header({
  activeRoute,
  onNavigate,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;

  const goTo = (id) => {
    onNavigate(id);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="icon-toggle-btn mobile-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label={t.menuOpen}
            >
              <Menu size={20} />
            </button>
            <button
              type="button"
              className="header-brand"
              onClick={() => goTo('home')}
              aria-label={t.brand}
            >
              <AlphaLogo size={44} alt={t.brand} />
              <span>{t.brand}</span>
            </button>
          </div>

          <nav className="header-nav" aria-label="Main navigation">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => goTo(item.id)}
                className={`header-nav-link ${
                  activeRoute === item.id ? 'header-nav-link--active' : ''
                }`}
              >
                {lang === 'ar' ? item.labelAr : item.labelEn}
              </button>
            ))}
          </nav>

          <div className="header-controls">
            <button
              type="button"
              className="icon-toggle-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.themeToLight : t.themeToDark}
              title={theme === 'dark' ? t.themeToLight : t.themeToDark}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              type="button"
              className="icon-toggle-btn"
              onClick={onToggleLang}
              aria-label="Toggle language"
            >
              <Globe size={16} />
              <span>{t.langSwitch}</span>
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div className="mobile-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <div
            className="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t.brand}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: 12,
                borderBottom: '1px solid var(--border)',
              }}
            >
              <span style={{ fontWeight: 700 }}>{t.brand}</span>
              <button
                type="button"
                className="icon-toggle-btn"
                onClick={() => setDrawerOpen(false)}
                aria-label={t.menuClose}
              >
                <X size={18} />
              </button>
            </div>
            {PUBLIC_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => goTo(item.id)}
                className={`header-nav-link ${
                  activeRoute === item.id ? 'header-nav-link--active' : ''
                }`}
                style={{ justifyContent: 'flex-start' }}
              >
                {lang === 'ar' ? item.labelAr : item.labelEn}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
