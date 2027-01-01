import type {
  BoxContentItem,
  CartItem,
  CheckoutFormData,
  HowToUseStep,
  KeyFeatureItem,
  ProductFaqItem,
  ProductImage,
  ProductOffer,
  ProductSpecification,
} from '../types/store';

export const BRAND_LOGO_SRC = '/assets/aistudio/EaseFinds_b74ce958.jpg';

export const PRODUCT_DATA = {
  id: 'automatic-water-dispenser-pump',
  breadcrumb: ['Home', 'Home Essentials', 'Water Dispenser Pump'],
  title: 'Automatic Water Dispenser Pump',
  tagline: 'Make Drinking Water Easier Every Day!',
  currencySymbol: 'Rs.',
  deliveryLabel: 'Free Delivery',
  deliveryNote: 'According to selected offer and serviceable locations',
  paymentLabel: 'Cash on Delivery',
  paymentNote: 'Pay cash when your parcel arrives',
};

export const PRODUCT_IMAGES: ProductImage[] = [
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
];

export const PRODUCT_OFFERS: ProductOffer[] = [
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
];

export const PRODUCT_DESCRIPTION = {
  heading: 'Product Description',
  paragraphs: [
    'Make everyday water dispensing easier with this compact automatic rechargeable water bottle pump. Simply attach it to a compatible large water bottle and dispense water conveniently with one-touch operation.',
    'Its compact design and rechargeable battery make it a practical everyday household essential.',
  ],
};

export const KEY_FEATURES: KeyFeatureItem[] = [
  { id: 'one-touch', label: 'One-Touch Automatic Water Dispensing', icon: 'touch' },
  { id: 'battery', label: '1200mAh Rechargeable Battery', icon: 'battery' },
  { id: 'usb', label: 'USB Rechargeable', icon: 'usb' },
  { id: 'compat-19l', label: 'Compatible with 19L Water Bottles', icon: 'bottle19' },
  { id: 'compat-11-15', label: 'Suitable 11L / 15L Bottle Necks', icon: 'bottle11' },
  { id: 'compact', label: 'Compact and Portable Design', icon: 'compact' },
  { id: 'everyday', label: 'Convenient Everyday Use', icon: 'everyday' },
];

export const PRODUCT_SPECIFICATIONS: ProductSpecification[] = [
  { label: 'Product Type', value: 'Automatic Water Dispenser Pump' },
  { label: 'Operation', value: 'One-Touch Electric Pump' },
  { label: 'Battery Capacity', value: '1200mAh' },
  { label: 'Charging', value: 'USB Rechargeable' },
  { label: 'Main Compatibility', value: '19L Water Bottles' },
  { label: 'Additional Compatibility', value: 'Suitable 11L / 15L Bottle Necks' },
  { label: 'Cooling', value: 'Not Available' },
  { label: 'Filtration', value: 'Not Available' },
];

export const WHATS_IN_THE_BOX: BoxContentItem[] = [
  {
    id: 'pump',
    name: 'Automatic Water Pump',
    quantityLabel: '1 Piece',
    icon: 'pump',
  },
  {
    id: 'pipe',
    name: 'Water Pipe',
    quantityLabel: '1 Piece',
    icon: 'pipe',
  },
  {
    id: 'cable',
    name: 'USB Charging Cable',
    quantityLabel: '1 Piece',
    icon: 'cable',
  },
  {
    id: 'spout',
    name: 'Stainless Steel Water Outlet / Spout',
    quantityLabel: '1 Piece',
    icon: 'spout',
  },
];

export const HOW_TO_USE_STEPS: HowToUseStep[] = [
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
];

export const COMPATIBILITY_INFO = {
  heading: 'Designed for Everyday Water Bottles',
  description:
    'Designed for compatible large water bottles, with main compatibility for 19L bottles. Suitable 11L and 15L bottle necks may also fit depending on neck size.',
  note: 'Please check your bottle neck compatibility before ordering.',
};

export const CUSTOMER_FAQS: ProductFaqItem[] = [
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
    answer:
      'Yes. It has a built-in 1200mAh rechargeable battery and charges via USB.',
  },
  {
    id: 'compat-19l',
    question: 'Is it compatible with 19L bottles?',
    answer:
      'Yes. 19L water bottles are its primary compatibility.',
  },
  {
    id: 'compat-11-15',
    question: 'Can it fit 11L and 15L bottles?',
    answer:
      'Suitable 11L and 15L bottle necks may also fit depending on the neck size. Please check your bottle neck before ordering.',
  },
  {
    id: 'whats-in-box',
    question: 'What comes inside the box?',
    answer:
      'Each single pack includes 1 Automatic Water Pump, 1 Water Pipe, 1 USB Charging Cable, and 1 Stainless Steel Water Outlet / Spout.',
  },
  {
    id: 'cod',
    question: 'Is Cash on Delivery available?',
    answer:
      'Yes. Cash on Delivery is available, and Free Delivery applies according to the selected offer and serviceable locations.',
  },
];

export const STORE_CONTACT = {
  whatsappNumberDisplay: '+92 312 3009968',
  whatsappDigits: '923123009968',
  whatsappUrl: 'https://wa.me/923123009968',
  facebookUrl: 'https://www.facebook.com/easefinds.pk',
  instagramUrl: 'https://www.instagram.com/ease.findspk/',
  deliveryCoverageNote: 'Serviceable cities across Pakistan',
};

export function formatPkr(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-PK')}`;
}

export function buildWhatsAppChatUrl(productTitle?: string): string {
  const text = productTitle
    ? `Assalam-o-Alaikum EaseFinds.pk! I have a question about the ${productTitle}.`
    : 'Assalam-o-Alaikum EaseFinds.pk! I would like to inquire about your product.';
  return `${STORE_CONTACT.whatsappUrl}?text=${encodeURIComponent(text)}`;
}

export function buildWhatsAppOrderUrl(
  items: Pick<CartItem, 'title' | 'offerLabel' | 'unitPricePkr' | 'quantity'>[],
  customer?: Partial<CheckoutFormData>,
  deliveryFeePkr = 0
): string {
  const safeItems = items.length > 0 ? items : [];
  const subtotalPkr = safeItems.reduce(
    (sum, item) => sum + item.unitPricePkr * item.quantity,
    0
  );
  const safeFee = Math.max(0, Math.round(deliveryFeePkr || 0));
  const totalPkr = subtotalPkr + safeFee;

  const lines: string[] = [
    'Assalam-o-Alaikum EaseFinds.pk! I would like to place an order:',
    '',
  ];

  safeItems.forEach((item, idx) => {
    const lineTotal = item.unitPricePkr * item.quantity;
    const prefix = safeItems.length > 1 ? `${idx + 1}. ` : '• ';
    lines.push(
      `${prefix}${item.title} — ${item.offerLabel} x ${item.quantity} (${formatPkr(lineTotal)})`
    );
  });

  if (subtotalPkr > 0) {
    lines.push(
      `• Delivery Fee: ${safeFee > 0 ? formatPkr(safeFee) : 'Free Delivery'}`
    );
    lines.push(`• Total Amount: ${formatPkr(totalPkr)}`);
  }

  const customerLines: string[] = [];
  if (customer?.fullName?.trim()) {
    customerLines.push(`Name: ${customer.fullName.trim()}`);
  }
  if (customer?.phone?.trim()) {
    customerLines.push(`Phone: ${customer.phone.trim()}`);
  }
  if (customer?.city?.trim()) {
    customerLines.push(`City: ${customer.city.trim()}`);
  }
  if (customer?.address?.trim()) {
    customerLines.push(`Address: ${customer.address.trim()}`);
  }

  if (customerLines.length > 0) {
    lines.push('', ...customerLines);
  } else {
    lines.push('', 'Please confirm my order and delivery details.');
  }

  return `${STORE_CONTACT.whatsappUrl}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export const STOREFRONT_FAQS: ProductFaqItem[] = [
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
];

export function buildWhatsAppOrderConfirmationMessage(params: {
  orderReference: string;
  items: Pick<CartItem, 'title' | 'offerLabel' | 'unitPricePkr' | 'quantity'>[];
  deliveryFeePkr?: number;
  totalPkr: number;
  customer?: Partial<CheckoutFormData>;
}): string {
  const safeItems = params.items.length > 0 ? params.items : [];
  const safeFee = Math.max(0, Math.round(params.deliveryFeePkr || 0));
  const lines: string[] = [
    '*EaseFinds.pk — Order Confirmation*',
    `Order ID: ${params.orderReference}`,
    'Status: Confirmed (Cash on Delivery)',
    '',
    '*Items Ordered:*',
  ];

  safeItems.forEach((item, idx) => {
    const lineTotal = item.unitPricePkr * item.quantity;
    const prefix = safeItems.length > 1 ? `${idx + 1}. ` : '• ';
    lines.push(
      `${prefix}${item.title} (${item.offerLabel} x ${item.quantity}) — ${formatPkr(lineTotal)}`
    );
  });

  lines.push('');
  const deliveryText =
    safeFee > 0 ? `Includes ${formatPkr(safeFee)} Delivery` : 'Free Delivery';
  lines.push(
    `*Total Payable on Delivery:* ${formatPkr(params.totalPkr)} (${deliveryText})`
  );

  if (
    params.customer?.fullName ||
    params.customer?.phone ||
    params.customer?.city ||
    params.customer?.address
  ) {
    lines.push('', '*Delivery Details:*');
    if (params.customer.fullName) lines.push(`Name: ${params.customer.fullName}`);
    if (params.customer.phone) lines.push(`Phone: ${params.customer.phone}`);
    if (params.customer.city) lines.push(`City: ${params.customer.city}`);
    if (params.customer.address) lines.push(`Address: ${params.customer.address}`);
  }

  lines.push(
    '',
    'Parcel Policy: Allow to Open before paying.',
    `EaseFinds.pk Support: ${STORE_CONTACT.whatsappNumberDisplay}`
  );

  return lines.join('\n');
}

export function buildWhatsAppOrderConfirmationUrl(params: {
  orderReference: string;
  items: Pick<CartItem, 'title' | 'offerLabel' | 'unitPricePkr' | 'quantity'>[];
  deliveryFeePkr?: number;
  totalPkr: number;
  customer?: Partial<CheckoutFormData>;
}): string {
  const message = buildWhatsAppOrderConfirmationMessage(params);
  return `${STORE_CONTACT.whatsappUrl}?text=${encodeURIComponent(message)}`;
}
