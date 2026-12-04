import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import Header from './components/Header';
import Footer from './components/Footer';
import { buildGeneralWhatsAppUrl } from './utils/subscriptionUtils';
import { hasCompletedSignup } from './utils/cloudDb';
import {
  ClubGallery,
  GlobalLegacy,
  HeroCarousel,
  LegendsVideoSection,
  LocalStory,
  TestimonialsSlider,
  TrainingSlideshow,
  WhatMakesUsDifferent,
} from './components/HomeSections';
import {
  ClassesPage,
  ContactPage,
  FranchisePage,
  LocationsPage,
  MembershipsPage,
} from './components/SubPages';
import AdminDashboard from './components/AdminDashboard';
import { AccountModal, CartDrawer, SearchModal, SignUpModal } from './components/Modals';
import { DEFAULT_OFFERS } from './data/alphaData';

const STORAGE_OFFERS_KEY = 'alpha_gym_offers_v1';

export default function App() {
  const [route, setRoute] = useState('home');
  const [lang, setLang] = useState('en');
  const [offers, setOffers] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_OFFERS_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_OFFERS;
    } catch {
      return DEFAULT_OFFERS;
    }
  });
  const [showSignUp, setShowSignUp] = useState(() => !hasCompletedSignup());
  const [showSearch, setShowSearch] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [cart, setCart] = useState([]);
  const [loadingVisible, setLoadingVisible] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setLoadingVisible(false), 1200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(STORAGE_OFFERS_KEY, JSON.stringify(offers));
  }, [offers]);

  const handleAddToCart = (plan) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === plan.id);
      if (existing) {
        return prev.map((item) =>
          item.id === plan.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { id: plan.id, name: plan.name, price: plan.price, qty: 1 }];
    });
    setShowCart(true);
  };

  const handleRemoveFromCart = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#000' }}>
      {loadingVisible && (
        <div className="transition-cover" aria-hidden="true">
          <div className="loading-bar" />
        </div>
      )}

      <Header
        activeRoute={route}
        onNavigate={setRoute}
        onOpenSearch={() => setShowSearch(true)}
        onOpenAccount={() => setShowAccount(true)}
        onOpenCart={() => setShowCart(true)}
        cartCount={cartCount}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
      />

      <main style={{ flex: 1 }}>
        {route === 'home' && (
          <>
            <HeroCarousel onNavigate={setRoute} lang={lang} />
            <GlobalLegacy lang={lang} />
            <LocalStory onNavigate={setRoute} lang={lang} />
            <WhatMakesUsDifferent onNavigate={setRoute} lang={lang} />
            <div className="section-divider" />
            <TrainingSlideshow />
            <LegendsVideoSection lang={lang} />
            <ClubGallery lang={lang} />
            <TestimonialsSlider lang={lang} />
          </>
        )}

        {route === 'memberships' && <MembershipsPage onAddToCart={handleAddToCart} />}
        {route === 'classes' && <ClassesPage onOpenSignUp={() => setShowSignUp(true)} />}
        {route === 'locations' && <LocationsPage onOpenSignUp={() => setShowSignUp(true)} />}
        {route === 'franchise' && <FranchisePage />}
        {route === 'contact' && <ContactPage />}
        {route === 'admin' && <AdminDashboard offers={offers} onUpdateOffers={setOffers} />}
      </main>

      <Footer onNavigate={setRoute} lang={lang} />

      <SignUpModal isOpen={showSignUp} onClose={() => setShowSignUp(false)} />
      <SearchModal
        isOpen={showSearch}
        onClose={() => setShowSearch(false)}
        onNavigate={setRoute}
      />
      <AccountModal isOpen={showAccount} onClose={() => setShowAccount(false)} />
      <CartDrawer
        isOpen={showCart}
        onClose={() => setShowCart(false)}
        items={cart}
        onRemoveItem={handleRemoveFromCart}
        onClearCart={() => setCart([])}
      />

      <a
        href={buildGeneralWhatsAppUrl()}
        target="_blank"
        rel="noopener noreferrer"
        className="wa-floating-btn"
        aria-label="Subscribe via WhatsApp"
      >
        <MessageCircle size={18} />
        <span>{lang === 'ar' ? 'اشترك عبر واتساب' : 'SUBSCRIBE ON WHATSAPP'}</span>
      </a>
    </div>
  );
}
