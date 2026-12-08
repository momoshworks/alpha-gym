import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  Dumbbell,
  Gift,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { GYM_CONFIG, GOAL_OPTIONS, MEMBERSHIPS } from '../data/alphaData';
import {
  fetchPublicOffers,
  fetchPublicPlans,
  fetchPublicSettings,
  logWhatsAppClickIfSubmitted,
  submitRegistration,
  trackEvent,
} from '../utils/cloudDb';
import { buildGeneralWhatsAppUrl } from '../utils/subscriptionUtils';

const FAQ_ITEMS = [
  {
    qAr: 'ما هي أسعار الاشتراكات في نادي ألفا؟',
    qEn: 'What are the membership prices at Alpha Club?',
    aAr: 'تبدأ الاشتراكات من 200 جنيه شهريًا، وتوجد باقات 3 شهور وسنوية بتكلفة شهرية أقل وتجميد مرن.',
    aEn: 'Plans start from 200 EGP/month, with 3-month and yearly options offering lower monthly rates and flexible freeze days.',
  },
  {
    qAr: 'هل يمكنني تجربة الجيم ليوم واحد مجانًا قبل الاشتراك؟',
    qEn: 'Can I try the gym for free before subscribing?',
    aAr: 'نعم، عندما يكون خيار اليوم التجريبي مفعلًا يمكنك حجز حصة تجريبية مجانية من هذه الصفحة والتواصل معنا لتأكيد الموعد.',
    aEn: 'Yes, when the free trial pass is enabled you can book a free day pass directly from this page.',
  },
  {
    qAr: 'هل يمكن تجميد الاشتراك في حالة السفر أو الظروف؟',
    qEn: 'Can I freeze my subscription if I travel?',
    aAr: 'باقة الـ 3 شهور تتيح تجميدًا حتى 10 أيام، والباقة السنوية تتيح تجميدًا حتى 30 يومًا عبر الاستقبال.',
    aEn: 'The 3-month plan includes up to 10 freeze days, and the yearly plan includes up to 30 freeze days via reception.',
  },
  {
    qAr: 'ما هي طرق الدفع المتاحة؟',
    qEn: 'What payment methods are accepted?',
    aAr: 'يمكنك الدفع كاش في الجيم عند أول تمرينة، أو التحويل عبر فودافون كاش أو إنستا باي حسب الموضح بعد التسجيل.',
    aEn: 'You can pay cash at reception on your first visit, or via Vodafone Cash / InstaPay as shown after registration.',
  },
  {
    qAr: 'ما هي مواعيد عمل النادي؟',
    qEn: 'What are the gym opening hours?',
    aAr: 'نفتح يوميًا من الساعة 6 صباحًا حتى 12 منتصف الليل.',
    aEn: 'Open daily from 6:00 AM until 12:00 AM.',
  },
  {
    qAr: 'ماذا أحضر معي في أول تمرينة؟',
    qEn: 'What should I bring for my first workout?',
    aAr: 'حذاء رياضي نظيف مخصص للصالة، منشفة شخصية، وزجاجة مياه. اللوكر متاح لحفظ متعلقاتك.',
    aEn: 'Clean indoor training shoes, a personal towel, and a water bottle. Lockers are available for your belongings.',
  },
];

function computeOfferPrice(plan, offers) {
  if (!plan || !Array.isArray(offers) || offers.length === 0) {
    return { finalPrice: plan?.price || 0, appliedOffer: null };
  }
  const matching = offers.find(
    (o) => o.active && o.discountValue > 0 && (!o.planId || o.planId === plan.id)
  );
  if (!matching) {
    return { finalPrice: plan.price, appliedOffer: null };
  }
  let finalPrice = plan.price;
  if (matching.discountType === 'fixed') {
    finalPrice = Math.max(0, Math.round(plan.price - matching.discountValue));
  } else {
    finalPrice = Math.max(0, Math.round(plan.price * (1 - matching.discountValue / 100)));
  }
  return { finalPrice, appliedOffer: matching };
}

export default function MembershipsConversionPage({ lang = 'ar' }) {
  const isAr = lang === 'ar';
  const [plans, setPlans] = useState(() =>
    MEMBERSHIPS.map((m) => ({
      id: m.id === 'monthly' ? 'plan-monthly' : m.id === 'quarterly' ? 'plan-quarterly' : 'plan-yearly',
      nameAr: m.nameAr,
      nameEn: m.nameEn,
      durationDays: m.id === 'monthly' ? 30 : m.id === 'quarterly' ? 90 : 365,
      price: m.price,
      featuresAr: m.featuresAr,
      featuresEn: m.featuresEn,
      isFeatured: m.featured,
      isActive: true,
    }))
  );
  const [offers, setOffers] = useState([]);
  const [settings, setSettings] = useState({
    gymNameAr: GYM_CONFIG.brandAr,
    gymNameEn: GYM_CONFIG.brandEn,
    whatsappNumber: GYM_CONFIG.phoneRaw,
    phoneDisplay: GYM_CONFIG.phoneDisplay,
    hoursAr: GYM_CONFIG.hoursAr,
    hoursEn: GYM_CONFIG.hoursEn,
    addressAr: GYM_CONFIG.addressAr,
    addressEn: GYM_CONFIG.addressEn,
    trialEnabled: true,
    trialDays: 1,
    referralBonusDays: 7,
    paymentMethods: [
      {
        id: 'cash',
        labelAr: 'الدفع في الجيم (كاش)',
        labelEn: 'Pay at the gym (Cash)',
        detailsAr: 'ادفع في الاستقبال عند أول تمرينة',
        detailsEn: 'Pay at reception on your first visit',
      },
    ],
  });

  const [selectedPlanId, setSelectedPlanId] = useState('plan-quarterly');
  const [isTrial, setIsTrial] = useState(false);
  const [step, setStep] = useState(1);
  const [openFaq, setOpenFaq] = useState(0);

  const [form, setForm] = useState(() => {
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    return {
      full_name: '',
      phone: '',
      goal: 'muscle',
      preferred_time: isAr ? 'مساءً (6 م – 10 م)' : 'Evening (6 PM – 10 PM)',
      referralCode: params?.get('ref')?.toUpperCase() || '',
      paymentMethod: 'cash',
      consent: true,
      website: '',
    };
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedData, setSubmittedData] = useState(null);
  const formStartedRef = useRef(false);
  const nameInputRef = useRef(null);
  const formSectionRef = useRef(null);

  useEffect(() => {
    trackEvent('memberships_view', '/memberships');
    let active = true;
    Promise.all([fetchPublicPlans(), fetchPublicOffers(), fetchPublicSettings()]).then(
      ([cloudPlans, cloudOffers, cloudSettings]) => {
        if (!active) return;
        if (cloudPlans.length > 0) {
          setPlans(cloudPlans);
          const feat = cloudPlans.find((p) => p.isFeatured) || cloudPlans[0];
          if (feat) setSelectedPlanId(feat.id);
        }
        if (cloudOffers.length > 0) setOffers(cloudOffers);
        if (cloudSettings) setSettings((prev) => ({ ...prev, ...cloudSettings }));
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const lowestPrice = useMemo(() => {
    if (!plans.length) return 200;
    return Math.min(...plans.map((p) => computeOfferPrice(p, offers).finalPrice));
  }, [plans, offers]);

  const activeBannerOffer = useMemo(
    () => offers.find((o) => o.active) || null,
    [offers]
  );

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || plans[0],
    [plans, selectedPlanId]
  );

  const selectedPricing = useMemo(
    () => computeOfferPrice(selectedPlan, offers),
    [selectedPlan, offers]
  );

  const scrollToForm = (nextStep = 2) => {
    setStep(nextStep);
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => nameInputRef.current?.focus(), 350);
  };

  const handleChoosePlan = (planId) => {
    setIsTrial(false);
    setSelectedPlanId(planId);
    trackEvent('plan_clicked', '/memberships', planId);
    scrollToForm(2);
  };

  const handleChooseTrial = () => {
    setIsTrial(true);
    trackEvent('trial_clicked', '/memberships', 'trial');
    scrollToForm(2);
  };

  const markFormStarted = () => {
    if (!formStartedRef.current) {
      formStartedRef.current = true;
      trackEvent('form_started', '/memberships', isTrial ? 'trial' : selectedPlan?.id || '');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.full_name.trim()) {
      setError(isAr ? 'يرجى كتابة الاسم بالكامل.' : 'Please enter your full name.');
      return;
    }
    const digits = form.phone.replace(/[^\d]/g, '');
    if (!/^(01[0125]\d{8}|201[0125]\d{8})$/.test(digits)) {
      setError(
        isAr
          ? 'يرجى إدخال رقم موبايل مصري صحيح (11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015).'
          : 'Please enter a valid 11-digit Egyptian mobile number.'
      );
      return;
    }
    if (!form.consent) {
      setError(isAr ? 'يرجى الموافقة على سياسة الخصوصية.' : 'Please accept the privacy notice.');
      return;
    }

    setSubmitting(true);
    const res = await submitRegistration({
      ...form,
      source: isTrial ? 'trial_pass' : 'memberships_page',
      planId: isTrial ? null : selectedPlan?.id,
      offerId: isTrial ? null : selectedPricing.appliedOffer?.id || null,
      isTrial,
      notes: isTrial
        ? `حجز يوم تجريبي مجاني (${settings.trialDays} يوم)`
        : `الباقة المختارة: ${selectedPlan?.nameAr} (${selectedPricing.finalPrice} EGP) — طريقة الدفع المفضلة: ${form.paymentMethod}`,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || (isAr ? 'حدث خطأ، حاول مرة أخرى.' : 'Submission failed.'));
      return;
    }

    trackEvent('form_submitted', '/memberships', isTrial ? 'trial' : selectedPlan?.id || '');
    setSubmittedData(res);
    setStep(3);
  };

  const whatsappConfirmMsg = isTrial
    ? isAr
      ? `أهلاً ${settings.gymNameAr}، أنا ${form.full_name} (${form.phone}) وسجلت للحصول على يوم تجريبي مجاني.`
      : `Hello ${settings.gymNameEn}, I am ${form.full_name} (${form.phone}) and booked a free trial pass.`
    : isAr
    ? `أهلاً ${settings.gymNameAr}، أنا ${form.full_name} (${form.phone}) واخترت باقة "${selectedPlan?.nameAr}" بسعر ${selectedPricing.finalPrice} جنيه.`
    : `Hello ${settings.gymNameEn}, I am ${form.full_name} (${form.phone}) and selected "${selectedPlan?.nameEn}" (${selectedPricing.finalPrice} EGP).`;

  const whatsappDirectHref = `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(
    isAr
      ? `أهلاً ${settings.gymNameAr}، أريد الاشتراك في النادي.`
      : `Hello ${settings.gymNameEn}, I would like to subscribe.`
  )}`;

  return (
    <div className="memberships-conv-page">
      {/* 1. Above the fold */}
      <section className="section-block" style={{ paddingTop: 36, paddingBottom: 32 }}>
        <div className="container">
          {activeBannerOffer && (
            <div className="offer-highlight-banner">
              <span className="badge-accent">{activeBannerOffer.badge}</span>
              <span>{activeBannerOffer.text}</span>
              {activeBannerOffer.discountValue > 0 && (
                <strong style={{ color: 'var(--accent-text)' }}>
                  {activeBannerOffer.discountType === 'fixed'
                    ? isAr
                      ? `خصم ${activeBannerOffer.discountValue} جنيه`
                      : `${activeBannerOffer.discountValue} EGP OFF`
                    : isAr
                    ? `خصم ${activeBannerOffer.discountValue}%`
                    : `${activeBannerOffer.discountValue}% OFF`}
                </strong>
              )}
              {activeBannerOffer.endsAt && (
                <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  {isAr ? `ساري حتى ${activeBannerOffer.endsAt}` : `Valid until ${activeBannerOffer.endsAt}`}
                </span>
              )}
            </div>
          )}

          <div className="memberships-hero-card">
            <div style={{ maxWidth: '62ch' }}>
              <span className="chip" style={{ marginBottom: 12 }}>
                <Dumbbell size={15} />
                <span>
                  {isAr ? `اشتراكات تبدأ من ${lowestPrice} جنيه` : `Memberships starting from ${lowestPrice} EGP`}
                </span>
              </span>
              <h1 style={{ fontSize: 'clamp(1.75rem, 4vw, 2.6rem)', fontWeight: 700, lineHeight: 1.25 }}>
                {isAr ? 'اختار اشتراكك وابدأ النهارده' : 'Choose Your Plan & Start Today'}
              </h1>
              <p className="prose-text" style={{ marginTop: 12 }}>
                {isAr
                  ? `${settings.gymNameAr} — ${settings.addressAr}. صالة حديد متكاملة، رفع أولمبي، وبوكسينج بدون أي تعقيد أو التزامات خفية.`
                  : `${settings.gymNameEn} — ${settings.addressEn}. Full weights floor, Olympic lifting, and boxing with transparent pricing.`}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 20 }}>
                <button type="button" className="btn btn-primary" onClick={() => scrollToForm(2)}>
                  {isAr ? 'سجّل واختار باقتك' : 'Register & Choose Plan'}
                </button>
                {settings.trialEnabled && (
                  <button type="button" className="btn btn-outline" onClick={handleChooseTrial}>
                    <Sparkles size={16} />
                    <span>
                      {isAr
                        ? `جرّب ${settings.trialDays === 1 ? 'يوم' : `${settings.trialDays} أيام`} مجانًا`
                        : `Try ${settings.trialDays} Day Free`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Pricing Cards (from D1 plans + active offer) */}
      <section className="section-block" style={{ paddingTop: 16 }}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">{isAr ? 'باقات الاشتراك' : 'Membership Plans'}</h2>
            <p className="section-sub">
              {isAr
                ? 'اختار الباقة المناسبة لهدفك — السعر واضح وشامل كل التجهيزات.'
                : 'Pick the plan that fits your routine — transparent pricing with full access.'}
            </p>
          </div>

          <div className="grid-3">
            {plans.map((plan) => {
              const { finalPrice, appliedOffer } = computeOfferPrice(plan, offers);
              const months = Math.max(1, Math.round(plan.durationDays / 30));
              const perMonth = months > 1 ? Math.round(finalPrice / months) : null;
              const isSelected = !isTrial && selectedPlanId === plan.id;

              return (
                <article
                  key={plan.id}
                  className={`card pricing-card ${plan.isFeatured ? 'is-featured' : ''}`}
                  style={isSelected ? { boxShadow: '0 0 0 2px var(--accent)' } : undefined}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="badge-accent">
                      {plan.isFeatured
                        ? isAr
                          ? 'الأكثر اختيارًا'
                          : 'Most Popular'
                        : isAr
                        ? `${plan.durationDays} يوم`
                        : `${plan.durationDays} Days`}
                    </span>
                    {appliedOffer && (
                      <span style={{ fontSize: 12, color: 'var(--success)', fontWeight: 700 }}>
                        {appliedOffer.badge}
                      </span>
                    )}
                  </div>

                  <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 12 }}>
                    {isAr ? plan.nameAr : plan.nameEn}
                  </h3>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    <span className="price-num">{finalPrice}</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: 15 }}>
                      {isAr ? 'جنيه مصري' : 'EGP'}
                    </span>
                    {appliedOffer && finalPrice < plan.price && (
                      <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)', fontSize: 15 }}>
                        {plan.price}
                      </span>
                    )}
                  </div>

                  {perMonth && (
                    <p style={{ color: 'var(--accent-text)', fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                      {isAr ? `يعادل ${perMonth} جنيه / شهر` : `Equals ${perMonth} EGP / month`}
                    </p>
                  )}

                  <ul style={{ listStyle: 'none', display: 'grid', gap: 9, marginTop: 16, marginBottom: 20 }}>
                    {(isAr ? plan.featuresAr : plan.featuresEn).map((feat) => (
                      <li key={feat} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 14.5 }}>
                        <Check size={16} style={{ color: 'var(--success)', marginTop: 4, flexShrink: 0 }} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className={`btn ${plan.isFeatured ? 'btn-primary' : 'btn-outline'}`}
                    style={{ width: '100%', marginTop: 'auto' }}
                    onClick={() => handleChoosePlan(plan.id)}
                  >
                    {isAr ? 'اختار الباقة وسجّل' : 'Select Plan & Register'}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Low-Friction 3-Step Registration Flow */}
      <section className="section-block" id="signup-flow" ref={formSectionRef}>
        <div className="container">
          <div className="card" style={{ maxWidth: 720, marginInline: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
              <div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                  {isAr ? 'التسجيل السريع في 3 خطوات' : 'Quick 3-Step Sign Up'}
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                  {isAr
                    ? 'اختار الباقة ← اكتب اسمك ورقمك ← شوف خطوات الدفع وأكّد الموعد.'
                    : 'Choose plan → Name & phone → Payment options & confirmation.'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[1, 2, 3].map((n) => (
                  <span
                    key={n}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 13,
                      fontWeight: 700,
                      background: step >= n ? 'var(--accent)' : 'var(--surface-2)',
                      color: step >= n ? 'var(--on-accent)' : 'var(--text-muted)',
                    }}
                  >
                    {n}
                  </span>
                ))}
              </div>
            </div>

            {step === 3 && submittedData ? (
              <div style={{ display: 'grid', gap: 16 }}>
                <div
                  style={{
                    padding: 16,
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface-2)',
                    border: '1px solid var(--success)',
                  }}
                >
                  <p style={{ color: 'var(--success)', fontWeight: 700, fontSize: 17 }}>
                    {isTrial
                      ? isAr
                        ? 'تم حجز يومك التجريبي المجاني بنجاح!'
                        : 'Your free trial pass is booked!'
                      : submittedData.duplicate
                      ? isAr
                        ? 'تم تحديث بيانات اشتراكك بنجاح!'
                        : 'Your registration was updated!'
                      : isAr
                      ? 'تم تسجيل طلب اشتراكك بنجاح!'
                      : 'Your subscription request is saved!'}
                  </p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 6 }}>
                    {isTrial
                      ? isAr
                        ? `أهلاً يا ${form.full_name}، يمكنك الحضور في أي وقت من ${settings.hoursAr}.`
                        : `Welcome ${form.full_name}, visit us anytime during ${settings.hoursEn}.`
                      : isAr
                      ? `الباقة: ${selectedPlan?.nameAr} (${selectedPricing.finalPrice} جنيه).`
                      : `Plan: ${selectedPlan?.nameEn} (${selectedPricing.finalPrice} EGP).`}
                  </p>
                  {submittedData.referralMatched && (
                    <p style={{ color: 'var(--accent-text)', fontSize: 13.5, marginTop: 6 }}>
                      {isAr
                        ? `تم ربط كود الدعوة (${form.referralCode})! سيتم إضافة ${settings.referralBonusDays} أيام إضافية لصاحبك عند تفعيل اشتراكك.`
                        : `Referral code (${form.referralCode}) matched!`}
                    </p>
                  )}
                </div>

                {!isTrial && settings.paymentMethods?.length > 0 && (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <CreditCard size={17} />
                      <span>{isAr ? 'طرق الدفع والخطوة التالية' : 'Payment Options & Next Step'}</span>
                    </h3>
                    {settings.paymentMethods.map((pm) => (
                      <div
                        key={pm.id}
                        style={{
                          padding: 12,
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--surface-2)',
                          border:
                            form.paymentMethod === pm.id
                              ? '1px solid var(--accent)'
                              : '1px solid var(--border)',
                        }}
                      >
                        <strong>{isAr ? pm.labelAr : pm.labelEn}</strong>
                        <p style={{ color: 'var(--text-muted)', fontSize: 13.5, marginTop: 3 }}>
                          {isAr ? pm.detailsAr : pm.detailsEn}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <a
                    href={`https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(whatsappConfirmMsg)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      trackEvent('whatsapp_clicked', '/memberships', isTrial ? 'trial' : selectedPlan?.id || '');
                      logWhatsAppClickIfSubmitted();
                    }}
                    className="btn btn-primary"
                  >
                    <MessageCircle size={17} />
                    <span>{isAr ? 'أكّد عبر واتساب الآن' : 'Confirm via WhatsApp'}</span>
                  </a>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setSubmittedData(null);
                      setStep(1);
                    }}
                  >
                    {isAr ? 'تسجيل شخص آخر' : 'Register Another'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
                {/* Step 1 selector */}
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <span className="form-label">
                    {isAr ? '1. اختر الباقة أو اليوم التجريبي' : '1. Choose Plan or Free Trial'}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {plans.map((p) => {
                      const { finalPrice } = computeOfferPrice(p, offers);
                      const active = !isTrial && selectedPlanId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setIsTrial(false);
                            setSelectedPlanId(p.id);
                            setStep(2);
                            trackEvent('plan_clicked', '/memberships', p.id);
                          }}
                          className={`btn ${active ? 'btn-primary' : 'btn-outline'}`}
                          style={{ paddingBlock: 8, paddingInline: 14, fontSize: 14 }}
                        >
                          {isAr ? p.nameAr : p.nameEn} — {finalPrice} {isAr ? 'ج' : 'EGP'}
                        </button>
                      );
                    })}
                    {settings.trialEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsTrial(true);
                          setStep(2);
                          trackEvent('trial_clicked', '/memberships', 'trial');
                        }}
                        className={`btn ${isTrial ? 'btn-primary' : 'btn-outline'}`}
                        style={{ paddingBlock: 8, paddingInline: 14, fontSize: 14 }}
                      >
                        <Gift size={15} />
                        <span>{isAr ? 'جرّب يوم مجانًا' : 'Free Day Trial'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Step 2 inputs */}
                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="m-full-name">
                      {isAr ? '2. الاسم بالكامل' : '2. Full Name'}
                    </label>
                    <input
                      ref={nameInputRef}
                      id="m-full-name"
                      required
                      className="form-input"
                      placeholder={isAr ? 'مثال: أحمد محمد' : 'e.g. Ahmed Mohamed'}
                      value={form.full_name}
                      onFocus={markFormStarted}
                      onChange={(e) => {
                        markFormStarted();
                        setForm({ ...form, full_name: e.target.value });
                      }}
                    />
                  </div>

                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="m-phone">
                      {isAr ? 'رقم الموبايل المصري' : 'Egyptian Mobile'}
                    </label>
                    <input
                      id="m-phone"
                      type="tel"
                      inputMode="numeric"
                      dir="ltr"
                      required
                      className="form-input"
                      placeholder="010xxxxxxxx"
                      value={form.phone}
                      onFocus={markFormStarted}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="m-goal">
                      {isAr ? 'الهدف التدريبي (اختياري)' : 'Goal (optional)'}
                    </label>
                    <select
                      id="m-goal"
                      className="form-select"
                      value={form.goal}
                      onChange={(e) => setForm({ ...form, goal: e.target.value })}
                    >
                      {GOAL_OPTIONS.map((g) => (
                        <option key={g.id} value={g.id}>
                          {isAr ? g.labelAr : g.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="m-ref">
                      {isAr ? 'كود دعوة صاحبك — هات صاحبك (اختياري)' : 'Friend Referral Code (optional)'}
                    </label>
                    <input
                      id="m-ref"
                      dir="ltr"
                      className="form-input"
                      placeholder="REF-1042"
                      value={form.referralCode}
                      onChange={(e) => setForm({ ...form, referralCode: e.target.value.toUpperCase() })}
                    />
                  </div>
                </div>

                {!isTrial && settings.paymentMethods?.length > 0 && (
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="m-pay-method">
                      {isAr ? 'طريقة الدفع المفضلة' : 'Preferred Payment Method'}
                    </label>
                    <select
                      id="m-pay-method"
                      className="form-select"
                      value={form.paymentMethod}
                      onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                    >
                      {settings.paymentMethods.map((pm) => (
                        <option key={pm.id} value={pm.id}>
                          {isAr ? pm.labelAr : pm.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: 'var(--text-muted)' }}>
                  <input
                    type="checkbox"
                    checked={form.consent}
                    onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                  />
                  <span>
                    {isAr
                      ? 'أوافق على حفظ بياناتي للتواصل وتفعيل الاشتراك في نادي ألفا.'
                      : 'I agree to save my details so Alpha Club can contact me.'}
                  </span>
                </label>

                {error && <p style={{ color: 'var(--danger)', fontSize: 14, fontWeight: 600 }}>{error}</p>}

                <button type="submit" disabled={submitting} className="btn btn-primary" style={{ width: '100%' }}>
                  {submitting
                    ? isAr
                      ? 'جاري التسجيل...'
                      : 'Submitting...'
                    : isTrial
                    ? isAr
                      ? 'احجز يومك التجريبي المجاني'
                      : 'Book Free Trial Pass'
                    : isAr
                    ? `تأكيد التسجيل (${selectedPricing.finalPrice} جنيه)`
                    : `Complete Registration (${selectedPricing.finalPrice} EGP)`}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* 4. Trust & Transparency Section */}
      <section className="section-block" style={{ paddingTop: 12 }}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">{isAr ? 'لماذا تتمرن في نادي ألفا؟' : 'Why Train at Alpha Club?'}</h2>
            <p className="section-sub">
              {isAr
                ? 'نادي مخصص للرجال في محلة زياد — نظافة، التزام، ومعدات حديد وأجهزة متكاملة.'
                : "Dedicated men's gym in Mahallat Al-Ziyad — clean, structured, and equipped for strength."}
            </p>
          </div>

          <div className="grid-3">
            <div className="card">
              <ShieldCheck size={22} style={{ color: 'var(--accent-text)', marginBottom: 10 }} />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{isAr ? 'نادي للرجال ونظافة يومية' : "Men's Gym & Daily Hygiene"}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 6 }}>
                {isAr
                  ? 'بيئة تمرين محترمة للرجال فقط مع تعقيم مستمر للأجهزة وتهوية جيدة ولوكرز نظيفة.'
                  : 'Focused men-only training environment with regular equipment sanitizing, ventilation, and lockers.'}
              </p>
            </div>
            <div className="card">
              <UserCheck size={22} style={{ color: 'var(--accent-text)', marginBottom: 10 }} />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{isAr ? 'أجهزة حديد وبار أولمبي وبوكسينج' : 'Heavy Iron, Olympic & Boxing'}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 6 }}>
                {isAr
                  ? 'بار أولمبي، دمبلز متنوعة، أجهزة عزل كاملة، ومنطقة بوكسينج ولياقة قتالية.'
                  : 'Olympic barbells, full dumbbell racks, isolation machines, and boxing conditioning area.'}
              </p>
            </div>
            <div className="card">
              <Clock size={22} style={{ color: 'var(--accent-text)', marginBottom: 10 }} />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{isAr ? 'مواعيد مرنة طوال اليوم' : 'Flexible Daily Hours'}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 6 }}>
                {isAr ? settings.hoursAr : settings.hoursEn} —{' '}
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <MapPin size={13} />
                  {isAr ? settings.addressAr : settings.addressEn}
                </span>
              </p>
            </div>
          </div>

          <div className="grid-2" style={{ marginTop: 18 }}>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <img
                src={`${typeof window !== 'undefined' && /\/memberships\/?$/.test(window.location.pathname) ? '../' : './'}hero-chest-legend.webp`}
                alt={isAr ? 'صالة الحديد في نادي ألفا' : 'Alpha Club weights floor'}
                loading="lazy"
                style={{ width: '100%', height: 220, objectFit: 'cover' }}
              />
            </div>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <img
                src={`${typeof window !== 'undefined' && /\/memberships\/?$/.test(window.location.pathname) ? '../' : './'}gym-deadlift.webp`}
                alt={isAr ? 'الرفع الأولمبي والقوة في نادي ألفا' : 'Olympic lifting at Alpha Club'}
                loading="lazy"
                style={{ width: '100%', height: 220, objectFit: 'cover' }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. FAQ Accordion */}
      <section className="section-block" style={{ paddingTop: 12 }}>
        <div className="container" style={{ maxWidth: 820 }}>
          <div className="section-header">
            <h2 className="section-title">{isAr ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}</h2>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {FAQ_ITEMS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.qAr} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaq(open ? -1 : idx)}
                    style={{
                      width: '100%',
                      padding: '16px 18px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      textAlign: 'start',
                      fontWeight: 700,
                      fontSize: 15.5,
                    }}
                  >
                    <span>{isAr ? item.qAr : item.qEn}</span>
                    <ChevronDown
                      size={18}
                      style={{
                        transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s',
                        flexShrink: 0,
                      }}
                    />
                  </button>
                  {open && (
                    <div style={{ padding: '0 18px 16px', color: 'var(--text-muted)', fontSize: 14.5 }}>
                      {isAr ? item.aAr : item.aEn}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Mobile Sticky Bottom Bar */}
      <div className="mobile-sticky-cta">
        <a
          href={buildGeneralWhatsAppUrl() || whatsappDirectHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            trackEvent('whatsapp_clicked', '/memberships', 'sticky_bar');
            logWhatsAppClickIfSubmitted();
          }}
          className="btn btn-outline"
          style={{ flex: 1 }}
        >
          <MessageCircle size={17} />
          <span>{isAr ? 'اشترك عبر واتساب' : 'WhatsApp'}</span>
        </a>
        <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => scrollToForm(2)}>
          {isAr ? 'سجّل الآن' : 'Register Now'}
        </button>
      </div>
    </div>
  );
}
