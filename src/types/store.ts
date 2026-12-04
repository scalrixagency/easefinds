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
  images: ProductImage[];
  offers: ProductOffer[];
  price_single_pkr: number;
  price_bundle_pkr: number;
  bundle_savings_pkr: number;
  is_active: boolean;
}

export interface CartItem {
  productId?: string;
  offerId: ProductOffer['id'];
  title: string;
  offerLabel: string;
  unitPricePkr: number;
  quantity: number;
  imageSrc: string;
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
  placedAtIso: string;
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

export interface OrderRecord {
  id: string;
  order_number: string;
  product_id: string;
  product_title: string;
  offer_id: string;
  offer_label: string;
  pieces_per_offer: number;
  quantity: number;
  total_pieces: number;
  unit_price_pkr: number;
  total_pkr: number;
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
