export interface SeedCatalogProduct {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  category: 'Daily Essentials' | 'Tech & Gadgets' | 'Health & Wellness';
  description: string;
  features: string[];
  specifications: Array<{ label: string; value: string }>;
  box_contents: Array<{
    id: string;
    name: string;
    quantityLabel: string;
    icon: 'pump' | 'pipe' | 'cable' | 'spout';
  }>;
  how_to_use: Array<{
    stepNumber: string;
    title: string;
    description: string;
    icon: 'attach' | 'charge' | 'press';
  }>;
  compatibility: {
    heading: string;
    description: string;
    note: string;
  };
  faq_items: Array<{ id: string; question: string; answer: string }>;
  images: Array<{
    id: string;
    src: string;
    alt: string;
    caption: string;
    mediaType: 'image' | 'video';
  }>;
  offers: Array<{
    id: string;
    label: string;
    shortLabel: string;
    pieces: number;
    pricePkr: number;
    savingsNote?: string;
  }>;
  price_single_pkr: number;
  price_bundle_pkr: number;
  bundle_savings_pkr: number;
  compare_at_single_pkr: number | null;
  is_featured: boolean;
  is_flash_deal: boolean;
  in_stock: boolean;
  is_active: boolean;
}

export const DEFAULT_CATALOG_PRODUCTS: SeedCatalogProduct[] = [
  {
    id: 'automatic-water-dispenser-pump',
    slug: 'automatic-water-dispenser-pump',
    title: 'Automatic Water Dispenser Pump',
    tagline: 'Make Drinking Water Easier Every Day!',
    category: 'Daily Essentials',
    description:
      'Make everyday water dispensing easier with this compact automatic rechargeable water bottle pump. Simply attach it to a compatible large water bottle and dispense water conveniently with one-touch operation.\nIts compact design and rechargeable battery make it a practical everyday household essential.',
    features: [
      'One-Touch Automatic Water Dispensing',
      '1200mAh Rechargeable Battery',
      'USB Rechargeable',
      'Compatible with 19L Water Bottles',
      'Suitable 11L / 15L Bottle Necks',
      'Compact and Portable Design',
      'Convenient Everyday Use',
    ],
    specifications: [
      { label: 'Product Type', value: 'Automatic Water Dispenser Pump' },
      { label: 'Operation', value: 'One-Touch Electric Pump' },
      { label: 'Battery Capacity', value: '1200mAh' },
      { label: 'Charging', value: 'USB Rechargeable' },
      { label: 'Main Compatibility', value: '19L Water Bottles' },
      { label: 'Additional Compatibility', value: 'Suitable 11L / 15L Bottle Necks' },
      { label: 'Cooling', value: 'Not Available' },
      { label: 'Filtration', value: 'Not Available' },
    ],
    box_contents: [
      { id: 'pump', name: 'Automatic Water Pump', quantityLabel: '1 Piece', icon: 'pump' },
      { id: 'pipe', name: 'Water Pipe', quantityLabel: '1 Piece', icon: 'pipe' },
      { id: 'cable', name: 'USB Charging Cable', quantityLabel: '1 Piece', icon: 'cable' },
      {
        id: 'spout',
        name: 'Stainless Steel Water Outlet / Spout',
        quantityLabel: '1 Piece',
        icon: 'spout',
      },
    ],
    how_to_use: [
      {
        stepNumber: 'Step 1',
        title: 'Attach the Pump',
        description: 'Attach the pump securely to a compatible water bottle.',
        icon: 'attach',
      },
      {
        stepNumber: 'Step 2',
        title: 'Recharge if Needed',
        description: 'Make sure the pump is charged and ready to use.',
        icon: 'charge',
      },
      {
        stepNumber: 'Step 3',
        title: 'Press to Dispense',
        description: 'Press the operating button to dispense water.',
        icon: 'press',
      },
    ],
    compatibility: {
      heading: 'Designed for Everyday Water Bottles',
      description:
        'Designed for compatible large water bottles, with main compatibility for 19L bottles. Suitable 11L and 15L bottle necks may also fit depending on neck size.',
      note: 'Please check your bottle neck compatibility before ordering.',
    },
    faq_items: [
      {
        id: 'cool-water',
        question: 'Does this pump cool water?',
        answer:
          'No. Cooling is not available. It dispenses water from your bottle at its existing temperature.',
      },
      {
        id: 'filter-water',
        question: 'Does it filter or purify water?',
        answer:
          'No. Filtration is not available. It is an automatic electric pump built solely for easy water dispensing.',
      },
      {
        id: 'rechargeable',
        question: 'Is it rechargeable?',
        answer: 'Yes. It has a built-in 1200mAh rechargeable battery and charges via USB.',
      },
      {
        id: 'compat-19l',
        question: 'Is it compatible with 19L bottles?',
        answer: 'Yes. 19L water bottles are its primary compatibility.',
      },
      {
        id: 'cod',
        question: 'Is Cash on Delivery available?',
        answer:
          'Yes. Cash on Delivery is available across serviceable Pakistani cities with Free Delivery.',
      },
    ],
    images: [
      {
        id: 'img-1',
        src: '/assets/aistudio/1_cf8410bc.jpg',
        alt: 'Automatic Water Dispenser Pump mounted on a large bottle pouring water into a glass',
        caption: 'Automatic Water Dispenser Pump',
        mediaType: 'image',
      },
      {
        id: 'img-2',
        src: '/assets/aistudio/2_ce60e043.jpg',
        alt: 'EaseFinds.pk Automatic Electric Water Dispenser Pump features and box overview',
        caption: 'Features & Box Overview',
        mediaType: 'image',
      },
      {
        id: 'vid-3',
        src: '/assets/aistudio/3_b62a616a.mp4',
        alt: 'Video demonstration of the Automatic Water Dispenser Pump in action',
        caption: 'Product Demo Video',
        mediaType: 'video',
      },
      {
        id: 'img-4-real',
        src: '/assets/aistudio/4_9a3f7224.jpeg',
        alt: 'Actual product photo showing pump, box, water pipe, USB cable, and stainless steel spout',
        caption: 'Actual Product & Accessories',
        mediaType: 'image',
      },
      {
        id: 'img-4-compare',
        src: '/assets/aistudio/4_03891a5f.jpg',
        alt: 'One-button operation comparison with traditional water dispenser',
        caption: 'One-Button Operation',
        mediaType: 'image',
      },
      {
        id: 'img-5-dims',
        src: '/assets/aistudio/5_48061382.jpg',
        alt: 'Dimensions and key specifications overview of the water dispenser pump',
        caption: 'Size & Specifications',
        mediaType: 'image',
      },
    ],
    offers: [
      {
        id: 'single',
        label: '1 Piece',
        shortLabel: '1 Piece',
        pieces: 1,
        pricePkr: 1500,
      },
      {
        id: 'bundle-2',
        label: '2 Pieces',
        shortLabel: '2 Pieces',
        pieces: 2,
        pricePkr: 2800,
        savingsNote: 'Save Rs. 200',
      },
    ],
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
      {
        id: 'single',
        label: '1 Piece',
        shortLabel: '1 Piece',
        pieces: 1,
        pricePkr: 1850,
      },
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
          'Yes. Free Delivery, Cash on Delivery, and Allow to Open parcel inspection are available across serviceable cities in Pakistan.',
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
      {
        id: 'single',
        label: '1 Pair',
        shortLabel: '1 Pair',
        pieces: 1,
        pricePkr: 1350,
      },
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
