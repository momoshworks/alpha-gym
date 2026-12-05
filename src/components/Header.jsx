import { useEffect, useState } from 'react';
import { Globe, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import AlphaLogo from './AlphaLogo';
import { NAV_ITEMS } from '../data/alphaData';

export default function Header({
  activeRoute,
  onNavigate,
  onOpenSearch,
  onOpenAccount,
  onOpenCart,
  cartCount,
  lang,
  onToggleLang,
}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNav = (id) => {
    onNavigate(id);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className={`site-header ${scrolled ? 'site-header--scrolled' : ''}`}>
        <div className="header-inner">
          {/* Mobile Menu Trigger */}
          <div className="header-mobile-left">
            <button
              type="button"
              className="header-icon-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
          </div>

          {/* Centered Crest Logo */}
          <div className="header-logo-wrap">
            <button
              type="button"
              onClick={() => handleNav('home')}
              aria-label="Alpha Egypt Home"
              style={{ display: 'flex', alignItems: 'center', gap: 10 }}
            >
              <AlphaLogo size={50} />
            </button>
          </div>

          {/* Right Utility Controls */}
          <div className="header-actions">
            <button
              type="button"
              className="header-icon-btn"
              onClick={onToggleLang}
              aria-label={
                lang === 'ar' ? 'EN — Switch to English' : 'عربي — التبديل إلى العربية'
              }
              style={{
                border: '1px solid rgba(45, 212, 191, 0.5)',
                padding: '4px 10px',
                fontSize: 12,
                fontWeight: 700,
                color: '#38BDF8',
              }}
            >
              <Globe size={14} />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
            <button
              type="button"
              className="header-icon-btn"
              onClick={onOpenSearch}
              aria-label="Search our site"
              title="Search our site"
            >
              <Search size={19} />
            </button>
            <button
              type="button"
              className="header-icon-btn"
              onClick={onOpenAccount}
              aria-label="Member account"
              title="Account"
            >
              <User size={19} />
            </button>
            <button
              type="button"
              className="header-icon-btn"
              onClick={onOpenCart}
              aria-label="Shopping bag"
              title="Cart"
            >
              <ShoppingBag size={19} />
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </button>
          </div>

          {/* Desktop Centered Inline Menu */}
          <nav className="header-nav" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`header-nav-link ${
                  activeRoute === item.id ? 'header-nav-link--active' : ''
                }`}
              >
                {lang === 'ar' ? item.labelAr : item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="mobile-drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="mobile-drawer"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Mobile Navigation"
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                paddingBottom: 16,
              }}
            >
              <AlphaLogo size={42} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                <X size={22} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`header-nav-link ${
                    activeRoute === item.id ? 'header-nav-link--active' : ''
                  }`}
                  style={{ textAlign: 'left', fontSize: 16 }}
                >
                  {lang === 'ar' ? item.labelAr : item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
