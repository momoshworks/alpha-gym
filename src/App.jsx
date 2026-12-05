import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import Header from './components/Header';
import Footer from './components/Footer';
import { buildGeneralWhatsAppUrl } from './utils/subscriptionUtils';
import { hasCompletedSignup } from './utils/cloudDb';
import {
  ClubGallery,
  ExploreSections,
  HeroCarousel,
  LegendsVideoSection,
  TestimonialsSlider,
  TrainingSlideshow,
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

const ROUTE_SEO = {
  home: {
    title: "Alpha Club | Men's Gym in Mahallat Al-Ziyad, Samannoud",
    titleAr: 'نادي ألفا | جيم رجالي في محلة زياد، مركز سمنود',
    description:
      "Premium men's gym in Mahallat Al-Ziyad, Samannoud, Gharbia. Heavy iron, Olympic lifting, boxing and group classes. Memberships from 200 EGP.",
    descriptionAr:
      'نادي ألفا رجالي في محلة زياد، مركز سمنود، الغربية. حديد تقيل، رفع أولمبي، ملاكمة وحصص جماعية. اشتراكات تبدأ من 200 جنيه.',
  },
  memberships: {
    title: 'Memberships & Prices | Alpha Club Gharbia',
    titleAr: 'الاشتراكات والأسعار | نادي ألفا الغربية',
    description:
      'Choose an Alpha monthly plan — Basic 200, Plus 300 or Pro VIP 400 EGP. Subscribe instantly via WhatsApp.',
    descriptionAr:
      'اختر باقتك الشهرية في ألفا — بيسك 200، بلس 300، أو برو في آي بي 400 جنيه. اشترك فورًا عبر واتساب.',
  },
  classes: {
    title: "Group Classes & Training | Alpha Club Mahallat Al-Ziyad",
    titleAr: 'الحصص الجماعية والتدريب | نادي ألفا محلة زياد',
    description:
      'Strength, boxing, HIIT, cycling and mobility classes for men in Samannoud, Gharbia. Book a free trial.',
    descriptionAr:
      'حصص قوة وملاكمة وهايت ودراجات ومرونة للرجال في سمنود، الغربية. احجز حصة تجريبية مجانية.',
  },
  locations: {
    title: 'Location & Opening Hours | Alpha Club Samannoud',
    titleAr: 'الموقع والمواعيد | نادي ألفا سمنود',
    description:
      'Find Alpha Club in Mahallat Al-Ziyad, Samannoud Center, Gharbia. Open daily 6 AM – 12 AM with smart QR entry.',
    descriptionAr:
      'عنوان نادي ألفا في محلة زياد، مركز سمنود، محافظة الغربية. مفتوح يوميًا من 6 صباحًا حتى 12 منتصف الليل.',
  },
  franchise: {
    title: 'Own an Alpha Franchise | Alpha Gym Egypt',
    titleAr: 'امتياز نادي ألفا | ألفا جيم مصر',
    description:
      'Partner with Alpha Gym Egypt: turnkey club design, equipment sourcing, coach certification and marketing support.',
    descriptionAr:
      'كن شريكًا مع ألفا جيم مصر: تصميم متكامل للنادي، توريد أجهزة، تدريب مدربين ودعم تسويقي.',
  },
  contact: {
    title: 'Contact Alpha Club | WhatsApp, Phone & Address',
    titleAr: 'تواصل مع نادي ألفا | واتساب وهاتف وعنوان',
    description:
      'Contact Alpha Club Mahallat Al-Ziyad via WhatsApp +20 15 50580437 or visit us in Samannoud, Gharbia.',
    descriptionAr:
      'تواصل مع نادي ألفا محلة زياد عبر واتساب +20 15 50580437 أو تفضل بزيارتنا في سمنود، الغربية.',
  },
  admin: {
    title: 'Admin Portal | Alpha Club',
    titleAr: 'لوحة الأدمن | نادي ألفا',
    description: 'Alpha Club administration portal for members, subscriptions and offers.',
    descriptionAr: 'لوحة إدارة نادي ألفا للأعضاء والاشتراكات والعروض.',
  },
};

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
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setLoadingVisible(false), 1200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setScrollProgress(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(STORAGE_OFFERS_KEY, JSON.stringify(offers));
  }, [offers]);

  useEffect(() => {
    const seo = ROUTE_SEO[route] || ROUTE_SEO.home;
    const title = lang === 'ar' ? seo.titleAr : seo.title;
    const description = lang === 'ar' ? seo.descriptionAr : seo.description;

    document.title = title;
    const setMeta = (selector, value) => {
      const tag = document.querySelector(selector);
      if (tag) tag.setAttribute('content', value);
    };
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);
  }, [route, lang]);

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
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--color-bg)' }}>
      <div
        className="scroll-progress-bar"
        style={{ width: `${scrollProgress}%` }}
        aria-hidden="true"
      />
      <a className="skip-link" href="#main-content">
        {lang === 'ar' ? 'تخطَّ إلى المحتوى' : 'Skip to content'}
      </a>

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

      <main id="main-content" style={{ flex: 1 }}>
        {route === 'home' && (
          <>
            <HeroCarousel onNavigate={setRoute} lang={lang} />
            <ExploreSections onNavigate={setRoute} lang={lang} />
            <div className="section-divider" />
            <div className="performance-grid">
              <TrainingSlideshow />
              <LegendsVideoSection lang={lang} />
            </div>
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
      >
        <MessageCircle size={18} />
        <span>{lang === 'ar' ? 'اشترك عبر واتساب' : 'SUBSCRIBE ON WHATSAPP'}</span>
      </a>
    </div>
  );
}
