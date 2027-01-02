import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  buildCartItemForProduct,
  computeCartDeliveryFee,
  DEFAULT_STORE_CATALOG,
  getProductDeliveryFee,
  mergeProductCatalog,
} from '../data/catalog';
import {
  DEFAULT_STOREFRONT_CONTENT,
  mergeStorefrontContent,
} from '../data/storefrontDefaults';
import { isOrderDeploymentAllowed } from '../lib/deploymentGuard';
import { trackAddToCart, trackPurchase } from '../lib/metaPixel';
import { supabaseClient } from '../lib/supabaseClient';
import type {
  CartItem,
  LiveProductRecord,
  ModalInfoType,
  OrderConfirmation,
  ProductCategory,
  ProductRatingSummary,
  StorefrontContentConfig,
} from '../types/store';

const CART_STORAGE_KEY = 'easefinds_cart_items_v2';
const RATINGS_CACHE_KEY = 'easefinds_ratings_summary_v2';

function loadCachedCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item.title === 'string' &&
        typeof item.unitPricePkr === 'number' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

interface RatingsState {
  overall: number[];
  byProductId: Record<string, ProductRatingSummary>;
}

function loadCachedRatings(): RatingsState {
  if (typeof window === 'undefined') return { overall: [], byProductId: {} };
  try {
    const raw = window.localStorage.getItem(RATINGS_CACHE_KEY);
    if (!raw) return { overall: [], byProductId: {} };
    const parsed = JSON.parse(raw) as Partial<RatingsState>;
    return {
      overall: Array.isArray(parsed.overall) ? parsed.overall : [],
      byProductId: parsed.byProductId && typeof parsed.byProductId === 'object' ? parsed.byProductId : {},
    };
  } catch {
    return { overall: [], byProductId: {} };
  }
}

export type CategorySelection = ProductCategory | 'all' | 'deals' | 'campaign';

interface StoreContextValue {
  products: LiveProductRecord[];
  storefrontContent: StorefrontContentConfig;
  catalogLoading: boolean;
  selectedCategory: CategorySelection;
  setSelectedCategory: (cat: CategorySelection) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  cartItems: CartItem[];
  totalCartCount: number;
  cartSubtotalPkr: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  checkoutItems: CartItem[] | null;
  setCheckoutItems: (items: CartItem[] | null) => void;
  infoModal: ModalInfoType;
  setInfoModal: (modal: ModalInfoType) => void;
  addProductToCart: (product: LiveProductRecord, pieces?: number, openDrawer?: boolean) => void;
  buyProductNow: (product: LiveProductRecord, pieces?: number) => void;
  updateCartItemQuantity: (itemKey: string, nextQuantity: number) => void;
  removeCartItem: (itemKey: string) => void;
  proceedFromCart: () => void;
  handleOrderSuccess: (confirmation: OrderConfirmation) => void;
  getProductRating: (productId: string) => ProductRatingSummary;
  submitProductRating: (product: LiveProductRecord, ratingValue: number) => Promise<void>;
  refreshCatalog: () => Promise<void>;
  refreshStorefrontContent: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function getCartItemKey(item: Pick<CartItem, 'productId' | 'slug' | 'offerId'>): string {
  return item.slug || item.productId || item.offerId;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<LiveProductRecord[]>(DEFAULT_STORE_CATALOG);
  const [storefrontContent, setStorefrontContent] = useState<StorefrontContentConfig>(
    DEFAULT_STOREFRONT_CONTENT
  );
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<CategorySelection>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [cartItems, setCartItems] = useState<CartItem[]>(() => loadCachedCart());
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [checkoutItems, setCheckoutItems] = useState<CartItem[] | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<'cart' | 'express'>('cart');
  const [infoModal, setInfoModal] = useState<ModalInfoType>(null);

  const [ratingsState, setRatingsState] = useState<RatingsState>(() => loadCachedRatings());

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RATINGS_CACHE_KEY, JSON.stringify(ratingsState));
    } catch {
      // Ignore storage quota errors
    }
  }, [ratingsState]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as {
          configured?: boolean;
          schemaReady?: boolean;
          products?: LiveProductRecord[];
        };
        if (Array.isArray(data.products)) {
          const serverAuthoritative = Boolean(data.configured && data.schemaReady);
          setProducts(
            mergeProductCatalog(data.products, !serverAuthoritative)
          );
          setCatalogLoading(false);
          return;
        }
      }
    } catch {
      // Fall back to direct Supabase or defaults cleanly
    }

    if (supabaseClient) {
      try {
        const EXTENDED_SELECT =
          'id, slug, title, tagline, category, description, features, specifications, box_contents, how_to_use, compatibility, faq_items, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, compare_at_single_pkr, free_delivery, delivery_fee_pkr, is_featured, is_flash_deal, in_stock, is_active';
        const MID_SELECT =
          'id, slug, title, tagline, category, description, features, specifications, box_contents, how_to_use, compatibility, faq_items, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, compare_at_single_pkr, is_featured, is_flash_deal, in_stock, is_active';
        const BASE_SELECT =
          'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active';

        let sbRes: { data: unknown; error: { message?: string } | null } =
          await supabaseClient
            .from('products')
            .select(EXTENDED_SELECT)
            .eq('is_active', true)
            .order('created_at', { ascending: true });

        if (sbRes.error) {
          sbRes = await supabaseClient
            .from('products')
            .select(MID_SELECT)
            .eq('is_active', true)
            .order('created_at', { ascending: true });
        }

        if (sbRes.error) {
          sbRes = await supabaseClient
            .from('products')
            .select(BASE_SELECT)
            .eq('is_active', true)
            .order('created_at', { ascending: true });
        }

        if (!sbRes.error && Array.isArray(sbRes.data)) {
          setProducts(
            mergeProductCatalog(sbRes.data as LiveProductRecord[], false)
          );
        }
      } catch {
        // Keep curated catalog
      }
    }
    setCatalogLoading(false);
  }, []);

  const refreshStorefrontContent = useCallback(async () => {
    try {
      const res = await fetch('/api/storefront-content', { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as {
          content?: Partial<StorefrontContentConfig>;
        };
        if (data.content) {
          setStorefrontContent(mergeStorefrontContent(data.content));
          return;
        }
      }
    } catch {
      // Fall back to direct Supabase or defaults cleanly
    }

    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient
          .from('storefront_settings')
          .select('content, updated_at')
          .eq('id', 'default')
          .maybeSingle();
        if (!error && data?.content) {
          setStorefrontContent(
            mergeStorefrontContent({
              ...(data.content as Partial<StorefrontContentConfig>),
              updatedAt: data.updated_at ? String(data.updated_at) : undefined,
            })
          );
        }
      } catch {
        // Keep default storefront content
      }
    }
  }, []);

  const refreshRatings = useCallback(async () => {
    if (!isOrderDeploymentAllowed()) return;
    try {
      const res = await fetch('/api/ratings', { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as {
          ratings?: number[];
          byProductId?: Record<string, ProductRatingSummary>;
        };
        setRatingsState({
          overall: Array.isArray(data.ratings) ? data.ratings : [],
          byProductId: data.byProductId || {},
        });
        return;
      }
    } catch {
      // Fallback below
    }

    if (supabaseClient) {
      try {
        const { data } = await supabaseClient
          .from('ratings')
          .select('product_id, rating')
          .order('created_at', { ascending: false })
          .limit(1000);
        if (Array.isArray(data)) {
          const overall: number[] = [];
          const buckets: Record<string, number[]> = {};
          for (const row of data) {
            const val = Number(row.rating);
            if (!Number.isFinite(val) || val < 1 || val > 5) continue;
            overall.push(val);
            const pid = row.product_id ? String(row.product_id) : 'default';
            if (!buckets[pid]) buckets[pid] = [];
            buckets[pid].push(val);
          }
          const byProductId: Record<string, ProductRatingSummary> = {};
          for (const [pid, vals] of Object.entries(buckets)) {
            byProductId[pid] = {
              average: vals.reduce((a, b) => a + b, 0) / vals.length,
              count: vals.length,
            };
          }
          setRatingsState({ overall, byProductId });
        }
      } catch {
        // Keep cached ratings
      }
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
    void refreshStorefrontContent();
    void refreshRatings();
  }, [refreshCatalog, refreshStorefrontContent, refreshRatings]);

  // Keep cached cart items synced with latest live product delivery fees
  useEffect(() => {
    if (catalogLoading || products.length === 0) return;
    setCartItems((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const matched = products.find(
          (p) => p.slug === item.slug || p.id === item.productId
        );
        if (!matched) return item;
        const fee = getProductDeliveryFee(matched);
        const free = fee === 0;
        if (item.freeDelivery !== free || (item.deliveryFeePkr || 0) !== fee) {
          changed = true;
          return { ...item, freeDelivery: free, deliveryFeePkr: fee };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, [catalogLoading, products]);

  const addProductToCart = useCallback(
    (product: LiveProductRecord, pieces = 1, openDrawer = true) => {
      if (product.in_stock === false) return;
      const incoming = buildCartItemForProduct(product, pieces);

      trackAddToCart({
        contentId: product.id,
        contentName: product.title,
        quantity: incoming.quantity,
        unitPricePkr: incoming.unitPricePkr,
        totalPkr: incoming.unitPricePkr * incoming.quantity,
      });

      setCartItems((prev) => {
        const targetKey = product.slug || product.id;
        const existingIdx = prev.findIndex((i) => getCartItemKey(i) === targetKey);
        if (existingIdx === -1) {
          return [...prev, incoming];
        }
        const combinedPieces = prev[existingIdx].quantity + incoming.quantity;
        const rebuilt = buildCartItemForProduct(product, combinedPieces);
        return prev.map((item, idx) => (idx === existingIdx ? rebuilt : item));
      });

      if (openDrawer) {
        setIsCartOpen(true);
      }
    },
    []
  );

  const buyProductNow = useCallback((product: LiveProductRecord, pieces = 1) => {
    if (product.in_stock === false) return;
    const item = buildCartItemForProduct(product, pieces);
    trackAddToCart({
      contentId: product.id,
      contentName: product.title,
      quantity: item.quantity,
      unitPricePkr: item.unitPricePkr,
      totalPkr: item.unitPricePkr * item.quantity,
    });
    setCheckoutMode('express');
    setCheckoutItems([item]);
  }, []);

  const updateCartItemQuantity = useCallback(
    (itemKey: string, nextQuantity: number) => {
      if (nextQuantity <= 0) {
        setCartItems((prev) => prev.filter((item) => getCartItemKey(item) !== itemKey));
        return;
      }

      setCartItems((prev) =>
        prev.map((item) => {
          if (getCartItemKey(item) !== itemKey) return item;
          const matchedProduct =
            products.find((p) => p.slug === item.slug || p.id === item.productId) || null;
          if (matchedProduct) {
            return buildCartItemForProduct(matchedProduct, nextQuantity);
          }
          const safeQty = Math.max(1, Math.min(20, Math.round(nextQuantity)));
          return { ...item, quantity: safeQty };
        })
      );
    },
    [products]
  );

  const removeCartItem = useCallback((itemKey: string) => {
    setCartItems((prev) => prev.filter((item) => getCartItemKey(item) !== itemKey));
  }, []);

  const proceedFromCart = useCallback(() => {
    setIsCartOpen(false);
    setCheckoutMode('cart');
    setCheckoutItems(cartItems);
  }, [cartItems]);

  const handleOrderSuccess = useCallback(
    (confirmation: OrderConfirmation) => {
      const orderedItems =
        checkoutItems && checkoutItems.length > 0 ? checkoutItems : cartItems;
      const totalPiecesOrdered = orderedItems.reduce(
        (sum, item) => sum + item.quantity,
        0
      );
      const computedOrderSubtotal = orderedItems.reduce(
        (sum, item) => sum + item.unitPricePkr * item.quantity,
        0
      );
      const computedDeliveryFee = computeCartDeliveryFee(orderedItems);
      const computedOrderTotal = computedOrderSubtotal + computedDeliveryFee;
      const toMetaAmount = (val: unknown): number => {
        const numeric = Number(val);
        return Number.isFinite(numeric) && numeric > 0 ? Number(numeric.toFixed(2)) : 0;
      };
      const hasConfirmedTotal =
        confirmation.totalPkr !== null &&
        confirmation.totalPkr !== undefined &&
        Number.isFinite(Number(confirmation.totalPkr)) &&
        Number(confirmation.totalPkr) >= 0;
      const purchaseTotalPkr = toMetaAmount(
        hasConfirmedTotal ? confirmation.totalPkr : computedOrderTotal
      );
      const avgUnitPrice =
        totalPiecesOrdered > 0
          ? toMetaAmount(purchaseTotalPkr / totalPiecesOrdered)
          : 0;

      const contentIds = Array.from(
        new Set(orderedItems.map((i) => i.productId || i.slug || 'easefinds-order'))
      );
      const contents = orderedItems.map((i) => ({
        id: i.productId || i.slug || 'easefinds-order',
        quantity: i.quantity,
        item_price: toMetaAmount(i.unitPricePkr),
      }));

      const fallbackEventId =
        confirmation.orderReferences && confirmation.orderReferences.length > 0
          ? `purchase_${confirmation.orderReferences.join('_')}`
          : `purchase_${confirmation.orderReference}`;

      trackPurchase({
        eventId: confirmation.metaEventId || fallbackEventId,
        orderId: confirmation.orderReference,
        contentId: contentIds[0] || 'easefinds-order',
        contentIds,
        contentName: orderedItems.map((i) => i.title).join(', ') || 'EaseFinds.pk Order',
        quantity: Math.max(1, totalPiecesOrdered),
        unitPricePkr: avgUnitPrice,
        totalPkr: purchaseTotalPkr,
        currency: confirmation.metaCurrency === 'PKR' ? 'PKR' : 'PKR',
        contents,
      });

      if (checkoutMode === 'cart') {
        setCartItems([]);
      }
    },
    [checkoutItems, cartItems, checkoutMode]
  );

  const getProductRating = useCallback(
    (productId: string): ProductRatingSummary => {
      const exact = ratingsState.byProductId[productId];
      if (exact && exact.count > 0) return exact;
      // Legacy single-product ratings apply to the Water Dispenser Pump if unlinked
      if (
        (productId === 'automatic-water-dispenser-pump' ||
          products[0]?.id === productId) &&
        ratingsState.overall.length > 0
      ) {
        const avg =
          ratingsState.overall.reduce((a, b) => a + b, 0) / ratingsState.overall.length;
        return { average: avg, count: ratingsState.overall.length };
      }
      return { average: 0, count: 0 };
    },
    [ratingsState, products]
  );

  const submitProductRating = useCallback(
    async (product: LiveProductRecord, ratingValue: number) => {
      setRatingsState((prev) => {
        const existing = prev.byProductId[product.id] || { average: 0, count: 0 };
        const nextCount = existing.count + 1;
        const nextAvg = (existing.average * existing.count + ratingValue) / nextCount;
        return {
          overall: [ratingValue, ...prev.overall],
          byProductId: {
            ...prev.byProductId,
            [product.id]: { average: nextAvg, count: nextCount },
          },
        };
      });

      if (!isOrderDeploymentAllowed()) return;

      try {
        const res = await fetch('/api/ratings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rating: ratingValue,
            productId: product.id,
            slug: product.slug,
          }),
        });
        if (res.ok) {
          void refreshRatings();
          return;
        }
      } catch {
        // Direct Supabase insert fallback
      }

      if (supabaseClient) {
        await supabaseClient
          .from('ratings')
          .insert({
            product_id: product.id.includes('-') && product.id.length === 36 ? product.id : null,
            rating: ratingValue,
          })
          .then(() => undefined, () => undefined);
      }
    },
    [refreshRatings]
  );

  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotalPkr = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.unitPricePkr * item.quantity, 0),
    [cartItems]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      storefrontContent,
      catalogLoading,
      selectedCategory,
      setSelectedCategory,
      searchQuery,
      setSearchQuery,
      cartItems,
      totalCartCount,
      cartSubtotalPkr,
      isCartOpen,
      setIsCartOpen,
      checkoutItems,
      setCheckoutItems,
      infoModal,
      setInfoModal,
      addProductToCart,
      buyProductNow,
      updateCartItemQuantity,
      removeCartItem,
      proceedFromCart,
      handleOrderSuccess,
      getProductRating,
      submitProductRating,
      refreshCatalog,
      refreshStorefrontContent,
    }),
    [
      products,
      storefrontContent,
      catalogLoading,
      selectedCategory,
      searchQuery,
      cartItems,
      totalCartCount,
      cartSubtotalPkr,
      isCartOpen,
      checkoutItems,
      infoModal,
      addProductToCart,
      buyProductNow,
      updateCartItemQuantity,
      removeCartItem,
      proceedFromCart,
      handleOrderSuccess,
      getProductRating,
      submitProductRating,
      refreshCatalog,
      refreshStorefrontContent,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside a StoreProvider');
  }
  return ctx;
}
