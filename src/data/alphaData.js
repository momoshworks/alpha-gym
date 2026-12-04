export const NAV_ITEMS = [
  { id: 'home', label: 'Home', labelAr: 'الرئيسية' },
  { id: 'memberships', label: 'Memberships', labelAr: 'الاشتراكات' },
  { id: 'classes', label: 'Classes', labelAr: 'الحصص' },
  { id: 'locations', label: 'Locations', labelAr: 'الموقع' },
  { id: 'franchise', label: 'Own A Franchise', labelAr: 'الامتياز التجاري' },
  { id: 'contact', label: 'Contact', labelAr: 'تواصل معنا' },
  { id: 'admin', label: 'Admin Portal', labelAr: 'لوحة الأدمن' },
];

export const DEFAULT_OFFERS = [
  {
    id: 'offer-1',
    badge: '🔥 عرض الافتتاح',
    text: 'خصم خاص على باقة Alpha Pro VIP — اشترك الآن بـ 400 جنيه فقط مع جلستين تدريب شخصي',
    active: true,
  },
  {
    id: 'offer-2',
    badge: '⚡ جيم رجالي',
    text: 'اشتراكات شهرية تبدأ من 200 جنيه — محلة زياد، مركز سمنود، الغربية',
    active: true,
  },
  {
    id: 'offer-3',
    badge: '🥊 تدريب مجاني',
    text: 'حصة ملاكمة وتقوية بدنية مجانية كل جمعة للأعضاء الجدد',
    active: true,
  },
];

export const HERO_SLIDES = [
  {
    id: 'strength-studio',
    type: 'image',
    eyebrow: 'ALPHA MEN’S CLUB · MAHALLAT AL-ZIYAD',
    title: 'HEAVY IRON & CHEST POWER',
    highlight: null,
    subtitle:
      'Train like the legends. Heavy dumbbells, Olympic racks, and raw men’s strength at Alpha Club — Mahallat Al-Ziyad, Samannoud.',
    meta: ['MAHALLAT AL-ZIYAD', 'SAMANNOUD, GHARBIA'],
    ctaLabel: 'SUBSCRIBE VIA WHATSAPP',
    ctaRoute: 'memberships',
    image: './hero-chest-legend.jpg',
  },
  {
    id: 'masterclass',
    type: 'image',
    eyebrow: 'SPECIAL EVENT · MEN’S CAMP',
    title: 'BOXING & CONDITIONING CAMP',
    highlight: 'FREE FOR MEMBERS AND NON-MEMBERS',
    subtitle:
      'Build explosive power, endurance, and ring conditioning in an exclusive evening session led by Alpha Head Coaches.',
    meta: ['TUESDAY 8 DECEMBER 2026 - 8:00 PM', 'ALPHA CLUB, MAHALLAT AL-ZIYAD'],
    ctaLabel: 'RESERVE YOUR SPOT',
    ctaRoute: 'contact',
    image:
      'https://images.unsplash.com/photo-1539156171122-7fb21d1535eb?auto=format&fit=crop&w=1800&q=80',
  },
  {
    id: 'video-legacy',
    type: 'video',
    eyebrow: 'ALPHA GHARBIA · DISCOVER THE LEGACY',
    title: 'UNLEASH THE ALPHA WITHIN',
    highlight: null,
    subtitle:
      'Premier men’s strength floor, Olympic lifting platforms, recovery zone, and elite coaching in Mahallat Al-Ziyad, Samannoud Center, Gharbia.',
    meta: ['MAHALLAT AL-ZIYAD, SAMANNOUD', 'OPEN 6 AM – 12 AM DAILY'],
    ctaLabel: 'VIEW MEMBERSHIPS',
    ctaRoute: 'memberships',
    image: './gym-deadlift.jpg',
  },
];

export const LEGACY_PHOTOS = [
  {
    src: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=800&q=80',
    alt: 'Classic iron barbell training',
  },
  {
    src: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80',
    alt: 'Barbell plates and squat rack',
  },
  {
    src: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=800&q=80',
    alt: 'Heavy dumbbell bodybuilding roots',
  },
  {
    src: 'https://images.unsplash.com/photo-1535202666646-1a0a3884bc34?auto=format&fit=crop&w=800&q=80',
    alt: 'Men weightlifting heritage',
  },
];

export const DIFFERENT_IMAGE =
  'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=1800&q=80';

export const TESTIMONIALS = [
  {
    name: 'مروان عصر',
    initials: 'مع',
    quote:
      'ألفا غيرت طريقة تمريني تمامًا. صالة الحديد والأجهزة الاحترافية والكباتن ساعدوني أكسر أوزان كنت واقف عندها بقالي سنين.',
  },
  {
    name: 'نجيب شحاتة',
    initials: 'نش',
    quote:
      'أول ما بتدخل نادي ألفا في محلة زياد بتحس إنك في مكان احترافي بجد. نظافة ونظام وطاقة حماسية تشجعك تتمرن كل يوم.',
  },
  {
    name: 'مصطفى السيد',
    initials: 'مس',
    quote:
      'حصص القوة والملاكمة ملهاش مثيل في سمنود والغربية كلها. كل كابتن بيركز معاك في الأداء وبيحمسك توصل لأعلى مستوى.',
  },
  {
    name: 'طارق منصور',
    initials: 'طم',
    quote:
      'حديد تقيل، جو رجالي محترم، ومفيش أي تشتيت. أفضل جيم رجالي في مركز سمنود ومحافظة الغربية بلا منازع.',
  },
  {
    name: 'خالد الجمل',
    initials: 'خج',
    quote:
      'اتمرنت في جيمات كتير في القاهرة والمنصورة، ونادي ألفا في محلة زياد ينافس أكبر الأندية من حيث التجهيز والمتابعة.',
  },
  {
    name: 'محمد مشير',
    initials: 'مم',
    quote:
      'خسيت 18 كيلو في 6 شهور مع الكابتن الشخصي في ألفا. المكان مش مجرد جيم، ده عيلة وصحبة بتشدك لقدام.',
  },
];

export const TRAINING_SLIDES = [
  {
    eyebrow: 'TRAINING AT ALPHA',
    title: 'PERSONAL TRAINING',
    description:
      'Achieve your fitness goals with expertly curated workout plans, designed by our personal trainers who offer expert guidance to help you reach peak performance and track progress.',
    image:
      'https://images.unsplash.com/photo-1737381508529-a110d717d5a7?auto=format&fit=crop&w=1400&q=80',
  },
  {
    eyebrow: 'TRAINING AT ALPHA',
    title: 'STRENGTH & CONDITIONING',
    description:
      'Whether you’re into heavy lifting, boxing, or metabolic conditioning, our men’s group sessions cater to every fitness level to keep you strong and motivated.',
    image:
      'https://images.unsplash.com/photo-1788003759210-ba0f61bc74ac?auto=format&fit=crop&w=1400&q=80',
  },
  {
    eyebrow: 'TRAINING AT ALPHA',
    title: 'ACHIEVE YOUR FITNESS GOALS',
    description:
      'Alpha offers training for everyone, from beginners to pros. Whether using free weights to build strength or our cutting-edge equipment for precision, we have the tools to help you reach your fitness goals.',
    image:
      'https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?auto=format&fit=crop&w=1400&q=80',
  },
];

export const MEMBERSHIPS = [
  {
    id: 'alpha-basic',
    name: 'ALPHA BASIC',
    price: 200,
    period: 'Per Month (30 Days)',
    badge: 'STARTER',
    features: [
      'Full access to strength & cardio floors',
      'Digital QR Club Pass (1 Month)',
      'Locker room & shower access',
    ],
  },
  {
    id: 'alpha-plus',
    name: 'ALPHA PLUS',
    price: 300,
    period: 'Per Month (30 Days)',
    badge: 'POPULAR',
    features: [
      'Unlimited gym floor & group fitness classes',
      '1 InBody composition assessment',
      'Subscription freeze option (up to 7 days)',
    ],
  },
  {
    id: 'alpha-pro',
    name: 'ALPHA PRO VIP',
    price: 400,
    period: 'Per Month (30 Days)',
    badge: 'BEST VALUE',
    features: [
      'Full gym, group classes & recovery zone access',
      '2 Personal Training strategy sessions',
      'Priority QR pass + 2 guest passes per month',
    ],
  },
];

export const CLASSES_LIST = [
  {
    id: 'alpha-form',
    category: 'Sculpt & Core',
    name: 'ALPHA FORM MEGAFORMER',
    duration: '50 MIN',
    intensity: 'High Burn · Low Impact',
    schedule: 'Daily · 8:00 AM, 11:00 AM, 6:00 PM',
    description:
      'Slow, controlled resistance training on custom Megaformer carriages to target deep stabilizing muscles.',
  },
  {
    id: 'alpha-combat',
    category: 'Combat',
    name: 'ALPHA BOXING & COMBAT',
    duration: '60 MIN',
    intensity: 'High Intensity',
    schedule: 'Sun, Tue, Thu · 7:30 PM',
    description:
      'Heavy bag combinations, footwork drills, and metabolic conditioning built for power and endurance.',
  },
  {
    id: 'hiit-burn',
    category: 'Cardio & HIIT',
    name: 'ALPHA METCON HIIT',
    duration: '45 MIN',
    intensity: 'Max Effort',
    schedule: 'Daily · 9:00 AM, 5:30 PM, 8:00 PM',
    description:
      'Explosive intervals combining SkiErgs, Concept2 rowers, kettlebells, and sled pushes.',
  },
  {
    id: 'olympic-strength',
    category: 'Strength',
    name: 'BARBELL & STRENGTH LAB',
    duration: '60 MIN',
    intensity: 'Progressive Overload',
    schedule: 'Mon, Wed, Sat · 6:30 PM',
    description:
      'Coach-led squat, bench, deadlift, and Olympic lifting technique for serious strength gains.',
  },
  {
    id: 'spin-ride',
    category: 'Cardio & HIIT',
    name: 'ALPHA CYCLE',
    duration: '45 MIN',
    intensity: 'Endurance',
    schedule: 'Daily · 10:00 AM, 7:00 PM',
    description:
      'Rhythm-driven indoor cycling with hill climbs, sprints, and immersive studio lighting.',
  },
  {
    id: 'mobility-flow',
    category: 'Recovery',
    name: 'TAI CHI & MOBILITY FLOW',
    duration: '55 MIN',
    intensity: 'Restorative',
    schedule: 'Tue, Fri · 8:00 PM',
    description:
      'Joint decompression, controlled breathing, and dynamic stretching to accelerate recovery.',
  },
];

export const BRANCHES = [
  {
    id: 'mahallat-al-ziyad',
    name: 'ALPHA — محلة زياد (مركز سمنود)',
    city: 'Samannoud, Gharbia',
    address: 'محلة زياد، مركز سمنود، محافظة الغربية (Mahallat Al-Ziyad, Samannoud, Gharbia)',
    hours: '6:00 AM – 12:00 AM Daily',
    phone: '+20 100 000 1940',
    highlights: ['Strength & Olympic Zone', 'Group Fitness Studio', 'QR Smart Gate Access'],
  },
];

export const TRANSLATIONS = {
  en: {
    newBadge: 'NEW at Alpha',
    legacyTitle: 'GLOBAL LEGACY',
    legacyBody:
      'Built on the timeless principles of iron, discipline, and transformation, Alpha stands as a modern symbol of strength. From old-school bodybuilding roots to cutting-edge performance campuses, our mission remains the same: to help you become stronger, inside and out.',
    storyTitle: 'LOCAL STORY',
    storyBody:
      'Alpha Mahallat Al-Ziyad brings this global standard home to Samannoud, Gharbia. With state-of-the-art facilities, dedicated men’s strength zones, and a community that motivates, we’ve built more than a gym — we’ve built a brotherhood.',
    findClubBtn: 'FIND YOUR NEAREST CLUB',
    diffTitle: 'WHAT MAKES US DIFFERENT',
    diffBody:
      'Our club is designed for every fitness level — from first-timers to athletes. We combine science-backed training, premium equipment, and a culture of motivation that keeps you coming back. Because here, strength is more than muscle — it’s a mindset.',
    testimonialsTitle: 'آراء أعضائنا',
    testimonialsSub: 'قصص نجاح وتحولات حقيقية من أبطال نادي ألفا',
    footerCompany: 'OUR COMPANY',
    footerBenefits: 'EXCLUSIVE BENEFITS',
    footerBenefitsSub: 'Sign up for exclusive offers, news and events.',
    footerFollow: 'FOLLOW US',
    footerRights: '© 2026, Alpha Club Mahallat Al-Ziyad. All rights reserved.',
    membershipsTitle: 'MEMBERSHIPS',
    membershipsSub:
      'Choose the Alpha monthly plan that fits your training rhythm—from 200 to 400 EGP.',
    classesTitle: 'MEN’S CLASSES',
    classesSub:
      'High-energy strength, boxing, and conditioning sessions built for power and endurance.',
    locationTitle: 'OUR LOCATION',
    locationSub:
      'Our flagship men’s club in Mahallat Al-Ziyad, Samannoud Center, Gharbia—built with Olympic lifting platforms and smart QR entry.',
    franchiseTitle: 'OWN AN ALPHA FRANCHISE',
    contactTitle: 'CONTACT ALPHA',
  },
  ar: {
    newBadge: 'جديد في ألفا',
    legacyTitle: 'إرث القوة والاحتراف',
    legacyBody:
      'تأسس نادي ألفا على مبادئ الحديد والانضباط والتحول البدني الحقيقي. من جذور كمال الأجسام الكلاسيكية إلى أحدث أجهزة القوة والأداء الرياضي، رسالتنا واحدة: مساعدتك لتصبح أقوى جسديًا وذهنيًا.',
    storyTitle: 'قصتنا في محلة زياد',
    storyBody:
      'نادي ألفا محلة زياد – مركز سمنود – الغربية يجلب لك أحدث المعايير العالمية في تدريب الرجال. بصالات حديد متكاملة، مدربين محترفين، وأجواء تحفيزية، بنينا أكثر من مجرد جيم — بنينا مجتمع أبطال.',
    findClubBtn: 'عنوان النادي والمواعيد',
    diffTitle: 'ما يميز نادي ألفا',
    diffBody:
      'نادينا مصمم لكل المستويات — من المبتدئين حتى المحترفين. نجمع بين التدريب العلمي، الأجهزة الحديثة، وثقافة الالتزام التي تجعلك تتطور كل يوم. القوة هنا ليست عضلات فقط، بل أسلوب حياة.',
    testimonialsTitle: 'آراء أعضائنا',
    testimonialsSub: 'قصص نجاح وتحولات حقيقية من أبطال نادي ألفا',
    footerCompany: 'عن النادي',
    footerBenefits: 'عروض حصرية',
    footerBenefitsSub: 'اشترك ليصلك أحدث العروض والأخبار والبطولات.',
    footerFollow: 'تابعنا',
    footerRights: '© 2026 نادي ألفا — محلة زياد، مركز سمنود، الغربية. جميع الحقوق محفوظة.',
    membershipsTitle: 'الاشتراكات الشهرية',
    membershipsSub: 'اختر الباقة الشهرية المناسبة لك — أسعار تبدأ من 200 إلى 400 جنيه فقط.',
    classesTitle: 'حصص التدريب الرجالي',
    classesSub: 'حصص قوة بدنية وملاكمة ولياقة عالية الكثافة لبناء القوة والتحمل.',
    locationTitle: 'موقع النادي',
    locationSub:
      'فرعنا الرئيسي للرجال في محلة زياد، مركز سمنود، محافظة الغربية — مجهز بأحدث الأجهزة وبوابة دخول ذكية بالـ QR.',
    franchiseTitle: 'امتياز نادي ألفا',
    contactTitle: 'تواصل معنا',
  },
};

export const GALLERY_PHOTOS = [
  {
    src: './gym-deadlift.jpg',
    caption: 'POWERLIFTING & DEADLIFT PLATFORM',
    captionAr: 'منصة الرفعة الميتة والقوة البدنية',
  },
  {
    src: 'https://images.unsplash.com/photo-1539156171122-7fb21d1535eb?auto=format&fit=crop&w=900&q=80',
    caption: 'BOXING & RING CONDITIONING',
    captionAr: 'صالة الملاكمة واللياقة القتالية',
  },
  {
    src: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=900&q=80',
    caption: 'STRENGTH & EZ-BAR ZONE',
    captionAr: 'منطقة الأوزان الحرة والبار',
  },
  {
    src: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=900&q=80',
    caption: 'HEAVY DUMBBELL ARENA',
    captionAr: 'صالة الدمبل والأوزان الثقيلة',
  },
  {
    src: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80',
    caption: 'OLYMPIC BARBELL PLATFORMS',
    captionAr: 'منصات الرفع الأولمبي والاسكوات',
  },
  {
    src: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=900&q=80',
    caption: 'PRO CARDIO & MACHINE FLOOR',
    captionAr: 'صالة الأجهزة الاحترافية والكارديو',
  },
];
