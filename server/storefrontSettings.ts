export interface ServerStorefrontHeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  badgeText: string;
  targetSlug?: string;
  targetCategory?: 'Daily Essentials' | 'Tech & Gadgets' | 'Health & Wellness' | 'all' | 'deals' | 'spotlight';
  imageSrc: string;
  themeBg: string;
  isBannerImage?: boolean;
}

export interface ServerStorefrontCategoryMeta {
  id: 'Daily Essentials' | 'Tech & Gadgets' | 'Health & Wellness';
  label: string;
  subtitle: string;
  promoTag: string;
  accentColor: string;
}

export interface ServerStorefrontAssuranceItem {
  id: string;
  title: string;
  subtitle: string;
}

export interface ServerStorefrontFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ServerStorefrontSpotlightSlot {
  id: string;
  enabled: boolean;
  badge: string;
  heading: string;
  subtitle: string;
  ctaLabel: string;
  productIds: string[];
}

export interface ServerStorefrontSpotlightConfig {
  enabled: boolean;
  badge: string;
  heading: string;
  subtitle: string;
  ctaLabel: string;
  productIds: string[];
  extraSlots?: ServerStorefrontSpotlightSlot[];
}

export interface ServerStorefrontContent {
  heroBannerAlt?: string;
  bannerStripHeadline: string;
  bannerStripSubtext: string;
  bannerPrimaryCtaLabel: string;
  bannerSecondaryProductSlug: string;
  bannerSecondaryCtaLabel: string;
  heroSlides: ServerStorefrontHeroSlide[];
  spotlight: ServerStorefrontSpotlightConfig;
  categories: ServerStorefrontCategoryMeta[];
  reviewsHeading: string;
  assurances: ServerStorefrontAssuranceItem[];
  faqs: ServerStorefrontFaqItem[];
  updatedAt?: string;
}

export const DEFAULT_SERVER_STOREFRONT_CONTENT: ServerStorefrontContent = {
  heroBannerAlt: 'EaseFinds.pk — Useful Finds. Everyday Convenience. Discover More. Live Easier.',
  bannerStripHeadline: 'Useful Finds. Everyday Convenience.',
  bannerStripSubtext: 'Cash on Delivery · Allow to Open Across Pakistan',
  bannerPrimaryCtaLabel: 'Shop All Finds',
  bannerSecondaryProductSlug: 'automatic-water-dispenser-pump',
  bannerSecondaryCtaLabel: '#1 Water Pump',
  heroSlides: [
    {
      id: 'hero-everyday-banner',
      eyebrow: 'EaseFinds.pk Storefront',
      title: 'Useful Finds. Everyday Convenience.',
      subtitle:
        'Discover practical daily essentials, smart gadgets, and cozy wellness finds — Cash on Delivery & Allow to Open across Pakistan.',
      ctaLabel: 'Shop All Finds',
      badgeText: 'Cash on Delivery · Allow to Open',
      targetCategory: 'all',
      imageSrc: '/assets/aistudio/Everyday_Kitchen_Finds_Banner_9db53114.png',
      themeBg: 'from-[#07234B] via-[#0B2E5E] to-[#007474]',
      isBannerImage: true,
    },
    {
      id: 'hero-new-year-sale',
      eyebrow: 'Limited Time · New Year Sale',
      title: 'New Year Sale — Up to 30% Off',
      subtitle:
        'Apni favorite everyday finds par payein up to 30% off — Cash on Delivery & Allow to Open across Pakistan.',
      ctaLabel: 'Shop New Year Sale',
      badgeText: 'Up to 30% Off',
      targetCategory: 'spotlight',
      imageSrc: '/assets/aistudio/1_cf8410bc.jpg',
      themeBg: 'from-[#07234B] via-[#0B3166] to-[#006D6D]',
    },
    {
      id: 'hero-water-pump',
      eyebrow: 'Bestseller · Daily Essentials',
      title: 'Automatic Water Dispenser Pump',
      subtitle:
        'Effortless one-touch drinking water from 19L & compatible bottles with a 1200mAh USB rechargeable battery.',
      ctaLabel: 'Shop Dispenser — Rs. 1,500',
      badgeText: 'Save Rs. 200 on 2 Pcs',
      targetSlug: 'automatic-water-dispenser-pump',
      imageSrc: '/assets/aistudio/1_cf8410bc.jpg',
      themeBg: 'from-[#07234B] via-[#0B2E5E] to-[#007474]',
    },
    {
      id: 'hero-tech-gadgets',
      eyebrow: 'Featured · Tech & Gadgets',
      title: 'Panda Silicone Night Lamp',
      subtitle:
        'Soft BPA-free touch lamp with 3 warm brightness levels, 30-minute auto sleep timer, and Type-C USB rechargeable battery.',
      ctaLabel: 'Shop Panda Lamp — Rs. 1,850',
      badgeText: 'Save Rs. 250 on 2 Pcs',
      targetSlug: 'silicone-sleeping-panda-night-lamp',
      imageSrc: '/assets/aistudio/S1f16297636704ae89c7a80b07b9b85aeT_bea724d0.jpg',
      themeBg: 'from-[#062E3A] via-[#0A4D5C] to-[#008B8B]',
    },
    {
      id: 'hero-wool-knee-warmer',
      eyebrow: 'Winter Comfort · Health & Wellness',
      title: 'Warm Wool Knee Warmer',
      subtitle:
        'Thick plush fleece-lined ribbed knit sleeves with an adjustable stay-put strap for cozy winter & everyday joint warmth.',
      ctaLabel: 'Shop Knee Warmer — Rs. 1,350',
      badgeText: 'Save Rs. 200 on 2 Pairs',
      targetSlug: 'wool-knee-warmer',
      imageSrc: '/assets/aistudio/imgi_273_1001729172_41766f95.jpeg',
      themeBg: 'from-[#07234B] via-[#133B6B] to-[#007474]',
    },
  ],
  spotlight: {
    enabled: true,
    badge: 'Value Bundles & Top Picks',
    heading: 'Shop Flash & Bundle Deals',
    subtitle: 'Handpicked everyday finds with bundle savings & Cash on Delivery.',
    ctaLabel: 'View All Deals',
    productIds: [],
    extraSlots: [],
  },
  categories: [
    {
      id: 'Daily Essentials',
      label: 'Daily Essentials',
      subtitle: 'Automatic water dispensing & practical everyday home utility',
      promoTag: 'Everyday Home Utility',
      accentColor: '#008B8B',
    },
    {
      id: 'Tech & Gadgets',
      label: 'Tech & Gadgets',
      subtitle: 'Soft touch Panda Silicone Lamp with Type-C USB & sleep timer',
      promoTag: 'Smart Tech Finds',
      accentColor: '#07234B',
    },
    {
      id: 'Health & Wellness',
      label: 'Health & Wellness',
      subtitle: 'Cozy thick fleece-lined Wool Knee Warmers for winter & joint comfort',
      promoTag: 'Self-Care & Comfort',
      accentColor: '#F47D15',
    },
  ],
  reviewsHeading: 'Our customers love us',
  assurances: [
    {
      id: 'free-delivery',
      title: 'Nationwide Delivery',
      subtitle: 'Free delivery on eligible finds; exact fee shown clearly at checkout.',
    },
    {
      id: 'cod',
      title: 'Cash on Delivery',
      subtitle: 'Pay cash comfortably when your parcel arrives at your doorstep.',
    },
    {
      id: 'allow-open',
      title: 'Allow to Open',
      subtitle: 'Inspect and verify your parcel contents before paying the rider.',
    },
  ],
  faqs: [
    {
      id: 'store-cod',
      question: 'Is Cash on Delivery available across Pakistan?',
      answer:
        'Yes. You can order online with Cash on Delivery and pay comfortably in cash when your parcel arrives at your doorstep across serviceable cities in Pakistan.',
    },
    {
      id: 'store-allow-open',
      question: 'Can I open and inspect my parcel before paying the rider?',
      answer:
        'Yes. Every EaseFinds.pk order includes an Allow to Open check so you can inspect your parcel contents and condition before making payment.',
    },
    {
      id: 'store-delivery-time',
      question: 'How much are the delivery charges and how long does shipping take?',
      answer:
        'Free Delivery applies on eligible products; if a delivery fee applies to an item, the exact charge and grand total are clearly shown on the product page, cart, and checkout summary before you place your order. Most orders arrive within 2 to 4 working days depending on your city.',
    },
    {
      id: 'store-bundles-returns',
      question: 'How do 2+ piece bundle discounts and returns work?',
      answer:
        'Ordering 2 or more pieces of any product automatically unlocks our discounted per-piece bundle rate at checkout. If anything arrives damaged or defective, reach out on WhatsApp (+92 312 3009968) within 7 days with your Order ID for a fast replacement or refund.',
    },
  ],
};

function isSafeImageSrc(src: string): boolean {
  return (
    src.startsWith('/') ||
    src.startsWith('https://') ||
    src.startsWith('http://') ||
    src.startsWith('art:')
  );
}

const VALID_CATEGORY_IDS = new Set([
  'Daily Essentials',
  'Tech & Gadgets',
  'Health & Wellness',
]);

export function sanitizeStorefrontContent(
  raw: unknown,
  updatedAt?: string
): ServerStorefrontContent {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SERVER_STOREFRONT_CONTENT, updatedAt };
  }
  const obj = raw as Record<string, unknown>;

  const rawSlides = Array.isArray(obj.heroSlides) ? obj.heroSlides : [];
  const cleanSlides: ServerStorefrontHeroSlide[] = [];
  for (let i = 0; i < rawSlides.length && i < 10; i++) {
    const item = rawSlides[i] as Record<string, unknown>;
    if (!item || typeof item !== 'object') continue;
    const imageSrc = String(item.imageSrc || '').trim();
    if (!imageSrc || !isSafeImageSrc(imageSrc)) continue;
    cleanSlides.push({
      id: String(item.id || `slide-${i + 1}`).trim() || `slide-${i + 1}`,
      eyebrow: String(item.eyebrow || 'EaseFinds.pk').trim().slice(0, 120),
      title: String(item.title || 'EaseFinds.pk Storefront').trim().slice(0, 180),
      subtitle: String(item.subtitle || '').trim().slice(0, 400),
      ctaLabel: String(item.ctaLabel || 'Shop Now').trim().slice(0, 80) || 'Shop Now',
      badgeText: String(item.badgeText || '').trim().slice(0, 80),
      targetSlug: item.targetSlug ? String(item.targetSlug).trim().slice(0, 100) : undefined,
      targetCategory:
        item.targetCategory === 'all' ||
        item.targetCategory === 'deals' ||
        item.targetCategory === 'spotlight' ||
        VALID_CATEGORY_IDS.has(String(item.targetCategory))
          ? (item.targetCategory as ServerStorefrontHeroSlide['targetCategory'])
          : undefined,
      imageSrc,
      themeBg:
        String(item.themeBg || 'from-[#07234B] via-[#0B2E5E] to-[#007474]').trim() ||
        'from-[#07234B] via-[#0B2E5E] to-[#007474]',
      isBannerImage: Boolean(item.isBannerImage),
    });
  }

  const rawCategories = Array.isArray(obj.categories) ? obj.categories : [];
  const cleanCategories: ServerStorefrontCategoryMeta[] = [];
  for (const item of rawCategories) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = String(rec.id || '').trim();
    if (!VALID_CATEGORY_IDS.has(id)) continue;
    const defaultMatch = DEFAULT_SERVER_STOREFRONT_CONTENT.categories.find((c) => c.id === id);
    cleanCategories.push({
      id: id as ServerStorefrontCategoryMeta['id'],
      label: String(rec.label || defaultMatch?.label || id).trim().slice(0, 60),
      subtitle: String(rec.subtitle || defaultMatch?.subtitle || '').trim().slice(0, 200),
      promoTag: String(rec.promoTag || defaultMatch?.promoTag || '').trim().slice(0, 60),
      accentColor:
        String(rec.accentColor || defaultMatch?.accentColor || '#008B8B').trim().slice(0, 30),
    });
  }

  const rawAssurances = Array.isArray(obj.assurances) ? obj.assurances : [];
  const cleanAssurances: ServerStorefrontAssuranceItem[] = [];
  for (let i = 0; i < rawAssurances.length && i < 6; i++) {
    const rec = rawAssurances[i] as Record<string, unknown>;
    if (!rec || typeof rec !== 'object') continue;
    const title = String(rec.title || '').trim();
    const subtitle = String(rec.subtitle || '').trim();
    if (!title) continue;
    cleanAssurances.push({
      id: String(rec.id || `assurance-${i + 1}`).trim(),
      title: title.slice(0, 120),
      subtitle: subtitle.slice(0, 240),
    });
  }

  const rawFaqs = Array.isArray(obj.faqs) ? obj.faqs : [];
  const cleanFaqs: ServerStorefrontFaqItem[] = [];
  for (let i = 0; i < rawFaqs.length && i < 20; i++) {
    const rec = rawFaqs[i] as Record<string, unknown>;
    if (!rec || typeof rec !== 'object') continue;
    const question = String(rec.question || '').trim();
    const answer = String(rec.answer || '').trim();
    if (!question || !answer) continue;
    cleanFaqs.push({
      id: String(rec.id || `store-faq-${i + 1}`).trim(),
      question: question.slice(0, 240),
      answer: answer.slice(0, 1000),
    });
  }

  const strOrDefault = (val: unknown, fallback: string, maxLen = 200) =>
    typeof val === 'string' && val.trim() ? val.trim().slice(0, maxLen) : fallback;

  const rawSpotlight =
    obj.spotlight && typeof obj.spotlight === 'object'
      ? (obj.spotlight as Record<string, unknown>)
      : null;
  const rawExtraSlots = Array.isArray(rawSpotlight?.extraSlots)
    ? rawSpotlight.extraSlots
    : [];
  const cleanExtraSlots: ServerStorefrontSpotlightSlot[] = [];
  for (let i = 0; i < rawExtraSlots.length && i < 4; i++) {
    const slot = rawExtraSlots[i] as Record<string, unknown>;
    if (!slot || typeof slot !== 'object') continue;
    cleanExtraSlots.push({
      id:
        String(slot.id || `spotlight-slot-${i + 2}`).trim().slice(0, 60) ||
        `spotlight-slot-${i + 2}`,
      enabled: typeof slot.enabled === 'boolean' ? slot.enabled : true,
      badge: typeof slot.badge === 'string' ? slot.badge.trim().slice(0, 80) : '',
      heading: strOrDefault(slot.heading, `Spotlight Campaign ${i + 2}`, 120),
      subtitle:
        typeof slot.subtitle === 'string' ? slot.subtitle.trim().slice(0, 240) : '',
      ctaLabel:
        typeof slot.ctaLabel === 'string' ? slot.ctaLabel.trim().slice(0, 60) : '',
      productIds: Array.isArray(slot.productIds)
        ? slot.productIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim())
            .slice(0, 20)
        : [],
    });
  }

  const cleanSpotlight: ServerStorefrontSpotlightConfig = {
    enabled:
      typeof rawSpotlight?.enabled === 'boolean'
        ? rawSpotlight.enabled
        : DEFAULT_SERVER_STOREFRONT_CONTENT.spotlight.enabled,
    badge: strOrDefault(
      rawSpotlight?.badge,
      DEFAULT_SERVER_STOREFRONT_CONTENT.spotlight.badge,
      80
    ),
    heading: strOrDefault(
      rawSpotlight?.heading,
      DEFAULT_SERVER_STOREFRONT_CONTENT.spotlight.heading,
      120
    ),
    subtitle:
      typeof rawSpotlight?.subtitle === 'string'
        ? rawSpotlight.subtitle.trim().slice(0, 240)
        : DEFAULT_SERVER_STOREFRONT_CONTENT.spotlight.subtitle,
    ctaLabel:
      typeof rawSpotlight?.ctaLabel === 'string'
        ? rawSpotlight.ctaLabel.trim().slice(0, 60)
        : DEFAULT_SERVER_STOREFRONT_CONTENT.spotlight.ctaLabel,
    productIds: Array.isArray(rawSpotlight?.productIds)
      ? rawSpotlight.productIds
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id) => id.trim())
          .slice(0, 20)
      : DEFAULT_SERVER_STOREFRONT_CONTENT.spotlight.productIds,
    extraSlots: cleanExtraSlots,
  };

  return {
    heroBannerAlt: strOrDefault(
      obj.heroBannerAlt,
      DEFAULT_SERVER_STOREFRONT_CONTENT.heroBannerAlt || '',
      240
    ),
    bannerStripHeadline: strOrDefault(
      obj.bannerStripHeadline,
      DEFAULT_SERVER_STOREFRONT_CONTENT.bannerStripHeadline,
      160
    ),
    bannerStripSubtext: strOrDefault(
      obj.bannerStripSubtext,
      DEFAULT_SERVER_STOREFRONT_CONTENT.bannerStripSubtext,
      160
    ),
    bannerPrimaryCtaLabel: strOrDefault(
      obj.bannerPrimaryCtaLabel,
      DEFAULT_SERVER_STOREFRONT_CONTENT.bannerPrimaryCtaLabel,
      60
    ),
    bannerSecondaryProductSlug:
      typeof obj.bannerSecondaryProductSlug === 'string'
        ? obj.bannerSecondaryProductSlug.trim().slice(0, 100)
        : DEFAULT_SERVER_STOREFRONT_CONTENT.bannerSecondaryProductSlug,
    bannerSecondaryCtaLabel: strOrDefault(
      obj.bannerSecondaryCtaLabel,
      DEFAULT_SERVER_STOREFRONT_CONTENT.bannerSecondaryCtaLabel,
      60
    ),
    heroSlides:
      cleanSlides.length > 0
        ? cleanSlides
        : DEFAULT_SERVER_STOREFRONT_CONTENT.heroSlides,
    spotlight: cleanSpotlight,
    categories:
      cleanCategories.length === 3
        ? cleanCategories
        : DEFAULT_SERVER_STOREFRONT_CONTENT.categories,
    reviewsHeading: strOrDefault(
      obj.reviewsHeading,
      DEFAULT_SERVER_STOREFRONT_CONTENT.reviewsHeading,
      120
    ),
    assurances:
      cleanAssurances.length > 0
        ? cleanAssurances
        : DEFAULT_SERVER_STOREFRONT_CONTENT.assurances,
    faqs:
      cleanFaqs.length > 0
        ? cleanFaqs
        : DEFAULT_SERVER_STOREFRONT_CONTENT.faqs,
    updatedAt:
      typeof obj.updatedAt === 'string' ? obj.updatedAt : updatedAt,
  };
}
