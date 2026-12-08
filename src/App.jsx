import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import Header from './components/Header';
import Footer from './components/Footer';
import {
  BottomRegistrationSection,
  ClubGallery,
  HeroSection,
  InfoStrip,
  LocationSection,
  MembershipsSection,
  TestimonialsSection,
  TrainersSection,
  TrainingGrid,
} from './components/HomeSections';
import { VideoGallerySection } from './components/VideoSection';
import { ClassesPage, ContactPage, MembershipsPage } from './components/SubPages';
import { SignUpModal } from './components/Modals';
import { TRANSLATIONS } from './data/alphaData';
import {
  fetchPublicMedia,
  fetchPublicOffers,
  hasCompletedSignup,
  logWhatsAppClickIfSubmitted,
} from './utils/cloudDb';
import { buildGeneralWhatsAppUrl } from './utils/subscriptionUtils';
import { applyTheme, getInitialTheme } from './utils/theme';
import { GridVignetteBackground } from './components/ui/GridVignetteBackground';

const ROUTE_SEO = {
  home: {
    titleAr: 'نادي ألفا | Alpha Club — جيم رجالي في محلة زياد، سمنود',
    titleEn: "Alpha Club | Men's Gym in Mahallat Al-Ziyad, Samannoud",
    descAr:
      'نادي ألفا رجالي في محلة زياد، مركز سمنود، الغربية. حديد تقيل، رفع أولمبي، بوكسينج، وكلاسات جماعية. اشتراك من 200 جنيه.',
    descEn:
      "Men's gym in Mahallat Al-Ziyad, Samannoud, Gharbia. Heavy iron, Olympic lifting, boxing and classes from 200 EGP.",
  },
  memberships: {
    titleAr: 'الاشتراكات والأسعار | نادي ألفا',
    titleEn: 'Memberships & Prices | Alpha Club',
    descAr: 'باقات الاشتراك في نادي ألفا: شهري 200، 3 شهور 550، سنوي 1900 جنيه.',
    descEn: 'Alpha Club plans: Monthly 200 EGP, 3 Months 550 EGP, Yearly 1900 EGP.',
  },
  classes: {
    titleAr: 'الكلاسات والتدريب | نادي ألفا',
    titleEn: 'Classes & Training | Alpha Club',
    descAr: 'حديد تقيل، رفع أولمبي، بوكسينج وكلاسات جماعية للرجال في محلة زياد.',
    descEn: 'Heavy iron, Olympic lifting, boxing, and group classes in Mahallat Al-Ziyad.',
  },
  contact: {
    titleAr: 'تواصل معنا | نادي ألفا',
    titleEn: 'Contact Us | Alpha Club',
    descAr: 'تواصل مع نادي ألفا محلة زياد عبر واتساب +20 15 50580437.',
    descEn: 'Contact Alpha Club Mahallat Al-Ziyad via WhatsApp +20 15 50580437.',
  },
};

export default function App() {
  const [route, setRoute] = useState(() => {
    if (typeof window === 'undefined') return 'home';
    const hash = window.location.hash.replace('#', '');
    const pageParam = new URLSearchParams(window.location.search).get('page');
    if (hash === 'memberships' || pageParam === 'memberships' || /\/memberships\/?$/.test(window.location.pathname)) {
      return 'memberships';
    }
    if (hash === 'classes' || pageParam === 'classes') return 'classes';
    if (hash === 'contact' || pageParam === 'contact') return 'contact';
    return 'home';
  });
  const [lang, setLang] = useState('ar');
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [showSignUp, setShowSignUp] = useState(() => !hasCompletedSignup());
  const [signupSource, setSignupSource] = useState('hero_form');
  const [media, setMedia] = useState([]);
  const [offers, setOffers] = useState([]);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    async function loadPublicData() {
      const [remoteMedia, remoteOffers] = await Promise.all([
        fetchPublicMedia(),
        fetchPublicOffers(),
      ]);
      if (cancelled) return;
      setMedia(remoteMedia);
      setOffers(remoteOffers);
    }
    loadPublicData();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const seo = ROUTE_SEO[route] || ROUTE_SEO.home;
    const title = lang === 'ar' ? seo.titleAr : seo.titleEn;
    const desc = lang === 'ar' ? seo.descAr : seo.descEn;
    document.title = title;
    const setMeta = (sel, val) => {
      const el = document.querySelector(sel);
      if (el) el.setAttribute('content', val);
    };
    setMeta('meta[name="description"]', desc);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', desc);
  }, [route, lang]);

  const heroMedia = media.find((m) => m.type === 'hero') || null;
  const galleryClips = media.filter((m) => m.type === 'gallery');
  const activeOffer = offers[0] || null;

  const openTrialModal = (source) => {
    setSignupSource(source);
    setShowSignUp(true);
  };

  return (
    <>
      <GridVignetteBackground size={48} x={50} y={35} horizontalVignetteSize={85} verticalVignetteSize={70} intensity={80} />
      <div className="public-shell">
      <a className="skip-link" href="#main-content">
        {t.skip}
      </a>

      <Header
        activeRoute={route}
        onNavigate={setRoute}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      <main id="main-content">
        {route === 'home' && (
          <>
            <HeroSection
              lang={lang}
              heroMedia={heroMedia}
              onOpenTrial={() => openTrialModal('hero_form')}
            />
            <InfoStrip lang={lang} />
            {activeOffer && (
              <div
                style={{
                  background: 'var(--surface-2)',
                  borderBottom: '1px solid var(--border)',
                  paddingBlock: 10,
                }}
              >
                <div
                  className="container"
                  style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, flexWrap: 'wrap' }}
                >
                  <span className="badge-accent">{activeOffer.badge}</span>
                  <span>{activeOffer.text}</span>
                </div>
              </div>
            )}
            <TrainingGrid lang={lang} />
            <VideoGallerySection
              clips={galleryClips}
              lang={lang}
              onVideoCta={() => openTrialModal('video_cta')}
            />
            <MembershipsSection lang={lang} />
            <TrainersSection lang={lang} />
            <ClubGallery lang={lang} />
            <TestimonialsSection lang={lang} />
            <LocationSection lang={lang} />
            <BottomRegistrationSection lang={lang} />
          </>
        )}

        {route === 'memberships' && <MembershipsPage lang={lang} />}
        {route === 'classes' && <ClassesPage lang={lang} />}
        {route === 'contact' && <ContactPage lang={lang} />}
      </main>

      <Footer onNavigate={setRoute} lang={lang} />

      <SignUpModal
        isOpen={showSignUp}
        onClose={() => setShowSignUp(false)}
        lang={lang}
        source={signupSource}
      />

      <a
        href={buildGeneralWhatsAppUrl()}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => logWhatsAppClickIfSubmitted()}
        className={`wa-floating ${route === 'memberships' ? 'hide-on-mobile' : ''}`.trim()}
        aria-label={t.waFloating}
      >
        <MessageCircle size={18} />
        <span>{t.waFloating}</span>
      </a>
      </div>
    </>
  );
}
