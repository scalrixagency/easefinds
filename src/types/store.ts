export const PRODUCT_CATEGORIES = [
  'Daily Essentials',
  'Tech & Gadgets',
  'Health & Wellness',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface ProductImage {
  id: string;
  src: string;
  alt: string;
  caption: string;
  mediaType?: 'image' | 'video';
}

export interface ProductOffer {
  id: 'single' | 'bundle-2' | string;
  label: string;
  shortLabel: string;
  pieces: number;
  pricePkr: number;
  savingsNote?: string;
}

export interface KeyFeatureItem {
  id: string;
  label: string;
  icon: 'touch' | 'battery' | 'usb' | 'bottle19' | 'bottle11' | 'compact' | 'everyday';
}

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface BoxContentItem {
  id: string;
  name: string;
  quantityLabel: string;
  icon: 'pump' | 'pipe' | 'cable' | 'spout';
}

export interface HowToUseStep {
  stepNumber: string;
  title: string;
  description: string;
  icon: 'attach' | 'charge' | 'press';
}

export interface ProductFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface CustomerReviewItem {
  id: string;
  productId?: string;
  name: string;
  city?: string;
  rating: number;
  comment: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAtIso: string;
}

export interface LiveProductRecord {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  category?: ProductCategory | string;
  description: string;
  features: string[];
  specifications: ProductSpecification[];
  box_contents: BoxContentItem[];
  how_to_use: HowToUseStep[];
  compatibility: {
    heading?: string;
    description?: string;
    note?: string;
  };
  faq_items?: ProductFaqItem[];
  images: ProductImage[];
  offers: ProductOffer[];
  price_single_pkr: number;
  price_bundle_pkr: number;
  bundle_savings_pkr: number;
  compare_at_single_pkr?: number | null;
  free_delivery?: boolean;
  delivery_fee_pkr?: number;
  is_featured?: boolean;
  is_flash_deal?: boolean;
  in_stock?: boolean;
  is_active: boolean;
}

export interface ProductRatingSummary {
  average: number;
  count: number;
}

export interface CartItem {
  productId?: string;
  slug?: string;
  category?: string;
  offerId: ProductOffer['id'];
  title: string;
  offerLabel: string;
  unitPricePkr: number;
  priceSinglePkr?: number;
  priceBundlePkr?: number;
  quantity: number;
  imageSrc: string;
  freeDelivery?: boolean;
  deliveryFeePkr?: number;
}

export interface CheckoutFormData {
  fullName: string;
  phone: string;
  city: string;
  address: string;
}

export interface OrderConfirmation {
  orderReference: string;
  orderReferences: string[];
  metaEventId?: string;
  metaCurrency?: 'PKR';
  placedAtIso: string;
  subtotalPkr?: number;
  deliveryFeePkr?: number;
  totalPkr: number;
  customer: CheckoutFormData;
}

export type ModalInfoType =
  | 'about'
  | 'contact'
  | 'privacy'
  | 'returns'
  | 'terms'
  | null;

// Admin Types
export type OrderStatus =
  | 'New'
  | 'Confirmed'
  | 'Dispatched'
  | 'Delivered'
  | 'Returned'
  | 'Cancelled';

export interface OrderLineItemSnapshot {
  product_id: string;
  product_slug?: string | null;
  product_title: string;
  offer_id: string;
  offer_label: string;
  pieces_per_offer: number;
  quantity: number;
  total_pieces: number;
  unit_price_pkr: number;
  line_total_pkr: number;
}

export interface OrderRecord {
  id: string;
  order_number: string;
  product_id: string;
  product_slug?: string | null;
  product_title: string;
  offer_id: string;
  offer_label: string;
  pieces_per_offer: number;
  quantity: number;
  total_pieces: number;
  unit_price_pkr: number;
  subtotal_pkr?: number | null;
  delivery_fee_pkr?: number | null;
  total_pkr: number;
  line_items?: OrderLineItemSnapshot[] | null;
  customer_name: string;
  customer_phone: string;
  city: string;
  delivery_address: string;
  payment_method: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
}

export interface ServerConfigStatus {
  supabaseUrlConfigured?: boolean;
  supabaseConfigured: boolean;
  supabaseBrowserConfigured: boolean;
  adminEmailConfigured: boolean;
}

export interface StorefrontHeroSlide {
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

export interface StorefrontCategoryMeta {
  id: ProductCategory;
  label: string;
  subtitle: string;
  promoTag: string;
  accentColor: string;
}

export interface StorefrontAssuranceItem {
  id: string;
  title: string;
  subtitle: string;
}

export interface StorefrontSpotlightSlot {
  id: string;
  enabled: boolean;
  badge: string;
  heading: string;
  subtitle: string;
  ctaLabel: string;
  productIds: string[];
}

export interface StorefrontSpotlightConfig {
  enabled: boolean;
  badge: string;
  heading: string;
  subtitle: string;
  ctaLabel: string;
  productIds: string[];
  extraSlots?: StorefrontSpotlightSlot[];
}

export interface StorefrontContentConfig {
  heroBannerAlt?: string;
  bannerStripHeadline: string;
  bannerStripSubtext: string;
  bannerPrimaryCtaLabel: string;
  bannerSecondaryProductSlug: string;
  bannerSecondaryCtaLabel: string;
  heroSlides: StorefrontHeroSlide[];
  spotlight: StorefrontSpotlightConfig;
  categories: StorefrontCategoryMeta[];
  reviewsHeading: string;
  assurances: StorefrontAssuranceItem[];
  faqs: ProductFaqItem[];
  updatedAt?: string;
}

