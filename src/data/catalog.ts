import type {
  CartItem,
  LiveProductRecord,
  ProductCategory,
  ProductOffer,
} from '../types/store';
import {
  COMPATIBILITY_INFO,
  CUSTOMER_FAQS,
  HOW_TO_USE_STEPS,
  KEY_FEATURES,
  PRODUCT_DESCRIPTION,
  PRODUCT_IMAGES,
  PRODUCT_OFFERS,
  PRODUCT_SPECIFICATIONS,
  WHATS_IN_THE_BOX,
  formatPkr,
} from './product';

export interface CategoryMeta {
  id: ProductCategory;
  label: string;
  subtitle: string;
  promoTag: string;
  accentColor: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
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
];

export interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  badgeText: string;
  targetSlug?: string;
  targetCategory?: ProductCategory | 'all' | 'deals' | 'spotlight';
  imageSrc: string;
  themeBg: string;
  isBannerImage?: boolean;
}

export const HERO_SLIDES: HeroSlide[] = [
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
];

export const DEFAULT_STORE_CATALOG: LiveProductRecord[] = [
  {
    id: 'automatic-water-dispenser-pump',
    slug: 'automatic-water-dispenser-pump',
    title: 'Automatic Water Dispenser Pump',
    tagline: 'Make Drinking Water Easier Every Day!',
    category: 'Daily Essentials',
    description: PRODUCT_DESCRIPTION.paragraphs.join('\n'),
    features: KEY_FEATURES.map((f) => f.label),
    specifications: PRODUCT_SPECIFICATIONS,
    box_contents: WHATS_IN_THE_BOX,
    how_to_use: HOW_TO_USE_STEPS,
    compatibility: COMPATIBILITY_INFO,
    faq_items: CUSTOMER_FAQS,
    images: PRODUCT_IMAGES,
    offers: PRODUCT_OFFERS,
    price_single_pkr: 1500,
    price_bundle_pkr: 2800,
    bundle_savings_pkr: 200,
    compare_at_single_pkr: 1950,
    is_featured: true,
    is_flash_deal: true,
    in_stock: true,
    is_active: true,
  },
  {
    id: 'silicone-sleeping-panda-night-lamp',
    slug: 'silicone-sleeping-panda-night-lamp',
    title: 'Panda Lamp',
    tagline: 'Soft Tap-to-Dim Warm Glow for Peaceful Nights!',
    category: 'Tech & Gadgets',
    description:
      'Add a cozy, calming warm glow to any bedroom, study desk, or kids room with the Panda Silicone Night Lamp.\nCrafted from skin-friendly soft BPA-free silicone, it stays cool to the touch, adjusts across 3 warm brightness levels with a gentle tap, and includes a 30-minute auto sleep timer and Type-C rechargeable battery.',
    features: [
      'Tap Control with 3 Warm Brightness Levels',
      'BPA-Free Skin-Friendly Soft Silicone Body',
      '30-Minute Auto Sleep Timer Mode',
      '1200mAh Built-In Rechargeable Battery',
      'USB Type-C Convenient Charging Port',
      'Eye-Comfort Anti-Glare Night Glow',
      'Cordless & Safe for Kids, Desks & Bedside',
    ],
    specifications: [
      { label: 'Product Type', value: 'Panda Silicone Night Lamp' },
      { label: 'Brightness Control', value: 'Touch / Tap Sensor (3 Levels)' },
      { label: 'Timer Mode', value: '30-Minute Auto Shut-Off Switch' },
      { label: 'Body Material', value: 'BPA-Free Soft Washable Silicone + ABS' },
      { label: 'Battery Capacity', value: '1200mAh Rechargeable' },
      { label: 'Charging Port', value: 'USB Type-C' },
      { label: 'Light Tone', value: 'Soft Warm Eye-Comfort Glow' },
      { label: 'Corded Power', value: 'Cordless Portable Use' },
    ],
    box_contents: [
      { id: 'lamp', name: 'Panda Silicone Night Lamp', quantityLabel: '1 Piece', icon: 'pump' },
      { id: 'cable', name: 'USB Type-C Charging Cable', quantityLabel: '1 Piece', icon: 'cable' },
      { id: 'box', name: 'Printed Gift Packaging Box', quantityLabel: '1 Piece', icon: 'spout' },
    ],
    how_to_use: [
      {
        stepNumber: 'Step 1',
        title: 'Charge via USB Type-C',
        description:
          'Connect the included Type-C cable to charge the built-in 1200mAh battery before wireless use.',
        icon: 'charge',
      },
      {
        stepNumber: 'Step 2',
        title: 'Choose ON or 30m Timer',
        description:
          'Toggle the base switch to steady ON mode or set the 30-minute automatic sleep timer.',
        icon: 'attach',
      },
      {
        stepNumber: 'Step 3',
        title: 'Tap to Adjust Brightness',
        description:
          'Pat the soft silicone panda body gently to cycle through low, medium, and warm bright glow.',
        icon: 'press',
      },
    ],
    compatibility: {
      heading: 'Designed for Bedside Tables, Nurseries & Study Desks',
      description:
        'Cool-to-touch soft silicone stays comfortable in children rooms, bedrooms, and workspaces without harsh blue glare.',
      note: 'Charges conveniently with any standard 5V USB adapter, laptop port, or power bank.',
    },
    faq_items: [
      {
        id: 'panda-heat',
        question: 'Does the Panda Lamp get hot when left on?',
        answer:
          'No. It uses a low-heat warm LED inside a soft silicone shell so it remains cool to the touch.',
      },
      {
        id: 'panda-timer',
        question: 'How does the 30-minute sleep timer work?',
        answer:
          'Flip the switch on the bottom base to the 30m timer setting and the lamp automatically switches off after 30 minutes.',
      },
      {
        id: 'panda-brightness',
        question: 'How do I change the brightness?',
        answer:
          'Simply tap or gently pat the silicone panda to switch between 3 warm brightness levels.',
      },
      {
        id: 'panda-rechargeable',
        question: 'Does it require disposable batteries?',
        answer:
          'No. It includes a built-in rechargeable battery with a rear USB Type-C charging port and cable.',
      },
      {
        id: 'panda-box',
        question: 'What comes inside the box?',
        answer:
          'Each pack includes 1 Panda Silicone Night Lamp, 1 USB Type-C charging cable, and retail box packaging.',
      },
      {
        id: 'panda-cod',
        question: 'Is Cash on Delivery available?',
        answer:
          'Yes. Cash on Delivery and Allow to Open parcel inspection are available across serviceable cities in Pakistan.',
      },
    ],
    images: [
      {
        id: 'panda-img-1',
        src: '/assets/aistudio/S1f16297636704ae89c7a80b07b9b85aeT_bea724d0.jpg',
        alt: 'Panda Lamp glowing warmly on a bedside table',
        caption: 'Warm Cozy Night Glow',
        mediaType: 'image',
      },
      {
        id: 'panda-img-2',
        src: '/assets/aistudio/S3480aae2a5b5476db078b0e496784a78O.jpg_720x720q80_44f4463f.jpg',
        alt: 'Panda Silicone Lamp with box and warm illumination comparison',
        caption: 'Lamp & Retail Box',
        mediaType: 'image',
      },
      {
        id: 'panda-vid-1',
        src: '/assets/aistudio/WhatsApp_Video_2026-11-06_at_5.59.15_AM_7f37995f.mp4',
        alt: 'Unboxing and live tap brightness demonstration video of the Panda Lamp',
        caption: 'Unboxing & Tap Demo Video',
        mediaType: 'video',
      },
      {
        id: 'panda-img-3',
        src: '/assets/aistudio/3d5f2e6591f91f1a6c46db6b912c624f_f6a2d6e7.jpeg',
        alt: 'Panda Lamp 30-minute timer, soft silicone material, and eye-comfort light overview',
        caption: 'Timer & Silicone Features',
        mediaType: 'image',
      },
    ],
    offers: [
      { id: 'single', label: '1 Piece', shortLabel: '1 Piece', pieces: 1, pricePkr: 1850 },
      {
        id: 'bundle-2',
        label: '2 Pieces',
        shortLabel: '2 Pieces',
        pieces: 2,
        pricePkr: 3450,
        savingsNote: 'Save Rs. 250',
      },
    ],
    price_single_pkr: 1850,
    price_bundle_pkr: 3450,
    bundle_savings_pkr: 250,
    compare_at_single_pkr: 2400,
    is_featured: true,
    is_flash_deal: true,
    in_stock: true,
    is_active: true,
  },
  {
    id: 'wool-knee-warmer',
    slug: 'wool-knee-warmer',
    title: 'Wool Knee Warmer',
    tagline: 'Cozy Thick Fleece-Lined Warmth & Adjustable Knee Comfort',
    category: 'Health & Wellness',
    description:
      'Keep your knees comfortably warm through chilly mornings, cold nights, and outdoor commutes with the Thick Wool Knee Warmer.\nKnitted from a soft, stretchy ribbed exterior with an ultra-plush fleece wool pad lined directly over the knee joint and an adjustable stay-put strap, it wraps securely without slipping or feeling bulky under trousers or shalwar kameez.',
    features: [
      'Thick Plush Fleece-Lined Thermal Knee Pad',
      'Soft Ribbed Stretch Knit for All-Day Comfort',
      'Adjustable Top Fastener Strap Prevents Slipping',
      'Protects Knees Against Cold Drafts & Winter Chill',
      'Breathable Cozy Wear Indoors, Sleeping & Commuting',
      'Fits Comfortably Over Skin or Everyday Trousers',
      'Includes Full Pair (2 Knee Warmer Sleeves)',
    ],
    specifications: [
      { label: 'Product Type', value: 'Thermal Wool Knee Warmer Sleeves' },
      { label: 'Pack Quantity', value: '1 Pair (2 Sleeves — Left & Right)' },
      { label: 'Inner Lining', value: 'Thick Plush Fleece Wool Pad' },
      { label: 'Outer Material', value: 'Soft Stretch Ribbed Knit Blend' },
      { label: 'Fit & Closure', value: 'Elastic Stretch + Adjustable Top Strap' },
      { label: 'Color', value: 'Charcoal Grey' },
      { label: 'Size', value: 'Universal Adult Stretch Fit' },
      { label: 'Care Instructions', value: 'Hand Wash Cold · Air Dry Flat' },
    ],
    box_contents: [
      {
        id: 'sleeves',
        name: 'Wool Knee Warmer Sleeves (Left & Right)',
        quantityLabel: '1 Pair (2 Pcs)',
        icon: 'pump',
      },
      {
        id: 'straps',
        name: 'Integrated Adjustable Non-Slip Top Straps',
        quantityLabel: 'Built-In Pair',
        icon: 'spout',
      },
    ],
    how_to_use: [
      {
        stepNumber: 'Step 1',
        title: 'Slide Over Knee',
        description:
          'Pull each sleeve smoothly over your knee with the plush fleece wool pad centered directly over the kneecap.',
        icon: 'attach',
      },
      {
        stepNumber: 'Step 2',
        title: 'Adjust the Top Strap',
        description:
          'Fasten the elastic top hook-and-loop strap gently for a snug, non-slip fit that stays comfortable while walking or sitting.',
        icon: 'press',
      },
      {
        stepNumber: 'Step 3',
        title: 'Enjoy Warm Cozy Support',
        description:
          'Wear comfortably at home, during winter prayers, while sleeping, or under loose outerwear on bike rides and commutes.',
        icon: 'charge',
      },
    ],
    compatibility: {
      heading: 'Universal Adult Fit & Everyday Care',
      description:
        'High-elasticity ribbed knit stretches comfortably to suit most men and women, while the adjustable top strap lets you customize tension around the upper thigh without pinching.',
      note: 'Designed for everyday warmth and cozy knee protection — not intended as a medical device. Hand wash gently in cool water and lay flat to dry.',
    },
    faq_items: [
      {
        id: 'wool-pair',
        question: 'Does one order include a pair (both knees)?',
        answer:
          'Yes. Each 1 Pair unit includes 2 matching Wool Knee Warmer sleeves (for both left and right knees).',
      },
      {
        id: 'wool-slip',
        question: 'Will it slide down while walking?',
        answer:
          'No. The ribbed elastic cuff and adjustable top fastener strap keep the warmer securely in place during walking, sitting, or sleeping.',
      },
      {
        id: 'wool-itch',
        question: 'Is the wool lining scratchy on bare skin?',
        answer:
          'No. The inner knee panel uses ultra-soft plush fleece wool designed to feel smooth and cozy directly over skin or leggings.',
      },
      {
        id: 'wool-size',
        question: 'What sizes does it fit?',
        answer:
          'It features a stretchable ribbed knit sleeve with an adjustable strap engineered to fit most adult leg sizes comfortably.',
      },
      {
        id: 'wool-wash',
        question: 'Can I wash the Wool Knee Warmer?',
        answer:
          'Yes. Hand wash gently in cold water with mild detergent and dry flat away from direct heat to keep the plush fleece soft.',
      },
      {
        id: 'wool-cod',
        question: 'Is Cash on Delivery available?',
        answer:
          'Yes. Cash on Delivery and Allow to Open parcel inspection are available across serviceable cities in Pakistan.',
      },
    ],
    images: [
      {
        id: 'wool-img-1',
        src: '/assets/aistudio/imgi_273_1001729172_41766f95.jpeg',
        alt: 'Wool Knee Warmer thick wool inside, protective fit, and adjustable strap overview',
        caption: 'Warm Wool Knee Warmer Overview',
        mediaType: 'image',
      },
      {
        id: 'wool-img-2',
        src: '/assets/aistudio/imgi_17_167856601359030667_700x_0b8eadd3.jpg',
        alt: 'Wool Knee Warmer pair worn on knees alongside thick plush fleece lining flat-lay',
        caption: 'Worn View & Plush Wool Lining',
        mediaType: 'image',
      },
      {
        id: 'wool-img-3',
        src: '/assets/aistudio/imgi_242_ChatGPTImageOct10_2025_12_23_11PM_d2b3c1fd.jpeg',
        alt: 'Wool Knee Warmer adjustable strap fastening and thick interior wool fleece close-ups',
        caption: 'Adjustable Strap & Fleece Details',
        mediaType: 'image',
      },
    ],
    offers: [
      { id: 'single', label: '1 Pair', shortLabel: '1 Pair', pieces: 1, pricePkr: 1350 },
      {
        id: 'bundle-2',
        label: '2 Pairs',
        shortLabel: '2 Pairs',
        pieces: 2,
        pricePkr: 2500,
        savingsNote: 'Save Rs. 200',
      },
    ],
    price_single_pkr: 1350,
    price_bundle_pkr: 2500,
    bundle_savings_pkr: 200,
    compare_at_single_pkr: 1750,
    is_featured: true,
    is_flash_deal: true,
    in_stock: true,
    is_active: true,
  },
];

export function resolveOffersForProduct(product: LiveProductRecord): ProductOffer[] {
  if (product.offers && product.offers.length > 0) {
    return product.offers;
  }
  const savings = Math.max(
    0,
    product.bundle_savings_pkr ?? product.price_single_pkr * 2 - product.price_bundle_pkr
  );
  return [
    {
      id: 'single',
      label: '1 Piece',
      shortLabel: '1 Piece',
      pieces: 1,
      pricePkr: product.price_single_pkr,
    },
    {
      id: 'bundle-2',
      label: '2 Pieces',
      shortLabel: '2 Pieces',
      pieces: 2,
      pricePkr: product.price_bundle_pkr,
      ...(savings > 0 ? { savingsNote: `Save Rs. ${savings}` } : {}),
    },
  ];
}

export function getPerPieceBundlePrice(product: LiveProductRecord): number {
  const offers = resolveOffersForProduct(product);
  const singleOffer = offers.find((o) => o.id === 'single') || offers[0];
  const bundleOffer = offers.find((o) => o.id === 'bundle-2') || offers[1] || singleOffer;
  return bundleOffer.pieces > 1
    ? Math.round(bundleOffer.pricePkr / bundleOffer.pieces)
    : singleOffer.pricePkr;
}

export function getProductDeliveryFee(
  product: Pick<LiveProductRecord, 'free_delivery' | 'delivery_fee_pkr'> | null | undefined
): number {
  if (!product) return 0;
  if (product.free_delivery === false) {
    const fee = Math.round(Number(product.delivery_fee_pkr || 0));
    return Number.isFinite(fee) && fee > 0 ? fee : 0;
  }
  return 0;
}

export function computeCartDeliveryFee(
  items: Pick<CartItem, 'freeDelivery' | 'deliveryFeePkr'>[]
): number {
  let maxFee = 0;
  for (const item of items) {
    if (item.freeDelivery === false) {
      const fee = Math.round(Number(item.deliveryFeePkr || 0));
      if (Number.isFinite(fee) && fee > maxFee) {
        maxFee = fee;
      }
    }
  }
  return maxFee;
}

export function buildCartItemForProduct(
  product: LiveProductRecord,
  pieces: number
): CartItem {
  const safePieces = Math.max(1, Math.min(20, Math.round(pieces)));
  const offers = resolveOffersForProduct(product);
  const singleOffer = offers.find((o) => o.id === 'single') || offers[0];
  const bundlePricePerPiece = getPerPieceBundlePrice(product);
  const unitPricePkr = safePieces > 1 ? bundlePricePerPiece : singleOffer.pricePkr;
  const isPairUnit = Boolean(singleOffer?.label?.toLowerCase().includes('pair'));
  const deliveryFeePkr = getProductDeliveryFee(product);
  const freeDelivery = deliveryFeePkr === 0;

  return {
    productId: product.id,
    slug: product.slug,
    category: product.category || 'Daily Essentials',
    offerId: safePieces >= 2 ? 'bundle-2' : 'single',
    title: product.title,
    offerLabel:
      safePieces === 1
        ? singleOffer.label || '1 Piece'
        : isPairUnit
        ? `Per-Pair Bundle (${formatPkr(unitPricePkr)}/pair)`
        : `Per-Piece Bundle (${formatPkr(unitPricePkr)}/pc)`,
    unitPricePkr,
    priceSinglePkr: product.price_single_pkr,
    priceBundlePkr: product.price_bundle_pkr,
    quantity: safePieces,
    imageSrc: product.images[0]?.src || `art:${product.slug}`,
    freeDelivery,
    deliveryFeePkr,
  };
}

export function mergeProductCatalog(
  dbProducts: LiveProductRecord[] | null | undefined,
  includeMissingSeeds = true
): LiveProductRecord[] {
  const cleanDb = Array.isArray(dbProducts) ? dbProducts : [];
  if (cleanDb.length === 0) {
    return includeMissingSeeds ? DEFAULT_STORE_CATALOG : [];
  }

  const fallbackBySlug = new Map(DEFAULT_STORE_CATALOG.map((p) => [p.slug, p]));
  const enrichedDb = cleanDb.map((p) => {
    const seed = fallbackBySlug.get(p.slug);
    const hasOnlyPlaceholderArt =
      Array.isArray(p.images) &&
      (p.images.length === 0 ||
        p.images.every((img) => String(img?.src || '').startsWith('art:')));

    return {
      ...seed,
      ...p,
      images:
        hasOnlyPlaceholderArt && seed?.images && seed.images.length > 0
          ? seed.images
          : p.images,
      category: p.category || seed?.category || 'Daily Essentials',
      compare_at_single_pkr:
        p.compare_at_single_pkr !== undefined
          ? p.compare_at_single_pkr
          : seed?.compare_at_single_pkr ?? null,
      free_delivery:
        typeof p.free_delivery === 'boolean'
          ? p.free_delivery
          : seed?.free_delivery ?? true,
      delivery_fee_pkr:
        typeof p.delivery_fee_pkr === 'number' && Number.isFinite(p.delivery_fee_pkr)
          ? Math.max(0, Math.round(p.delivery_fee_pkr))
          : seed?.delivery_fee_pkr ?? 0,
      is_featured:
        typeof p.is_featured === 'boolean' ? p.is_featured : seed?.is_featured ?? false,
      is_flash_deal:
        typeof p.is_flash_deal === 'boolean' ? p.is_flash_deal : seed?.is_flash_deal ?? false,
      in_stock: typeof p.in_stock === 'boolean' ? p.in_stock : seed?.in_stock ?? true,
      faq_items:
        p.faq_items && p.faq_items.length > 0 ? p.faq_items : seed?.faq_items || CUSTOMER_FAQS,
    };
  });

  if (!includeMissingSeeds) {
    return enrichedDb;
  }

  const dbSlugs = new Set(enrichedDb.map((p) => p.slug));
  return [
    ...enrichedDb,
    ...DEFAULT_STORE_CATALOG.filter((seed) => !dbSlugs.has(seed.slug)),
  ];
}
