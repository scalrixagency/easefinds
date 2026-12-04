import { Check, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CartDrawer } from '../components/CartDrawer';
import { CheckoutModal } from '../components/CheckoutModal';
import {
  CustomerReviews,
  loadStoredRatings,
  RATINGS_STORAGE_KEY,
} from '../components/CustomerReviews';
import { FaqAccordion } from '../components/FaqAccordion';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { InfoModal } from '../components/InfoModal';
import { ProductDetailsSections } from '../components/ProductDetailsSections';
import { ProductGallery } from '../components/ProductGallery';
import { ProductPurchasePanel } from '../components/ProductPurchasePanel';
import { WhatsAppFloatingWidget } from '../components/WhatsAppFloatingWidget';
import {
  CUSTOMER_FAQS,
  formatPkr,
  PRODUCT_DATA,
  PRODUCT_IMAGES,
  PRODUCT_OFFERS,
} from '../data/product';
import { isOrderDeploymentAllowed } from '../lib/deploymentGuard';
import {
  trackAddToCart,
  trackPurchase,
  trackViewContent,
} from '../lib/metaPixel';
import { supabaseClient } from '../lib/supabaseClient';
import type {
  CartItem,
  LiveProductRecord,
  ModalInfoType,
  OrderConfirmation,
  ProductOffer,
} from '../types/store';

export function StorefrontPage() {
  const [liveProduct, setLiveProduct] = useState<LiveProductRecord | null>(null);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [pieceQuantity, setPieceQuantity] = useState(1);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const [checkoutItems, setCheckoutItems] = useState<CartItem[] | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<'cart' | 'express'>('cart');
  const [infoModal, setInfoModal] = useState<ModalInfoType>(null);
  const [ratings, setRatings] = useState<number[]>(() => loadStoredRatings());
  const hasTrackedViewContentRef = useRef(false);

  useEffect(() => {
    if (hasTrackedViewContentRef.current) return;
    hasTrackedViewContentRef.current = true;
    const baseSingleOffer =
      PRODUCT_OFFERS.find((o) => o.id === 'single') || PRODUCT_OFFERS[0];
    trackViewContent({
      contentId: PRODUCT_DATA.id,
      contentName: PRODUCT_DATA.title,
      valuePkr: baseSingleOffer?.pricePkr ?? 1500,
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(RATINGS_STORAGE_KEY, JSON.stringify(ratings));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [ratings]);

  const hasRatings = ratings.length > 0;
  const averageRating = hasRatings
    ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length
    : 0;

  useEffect(() => {
    let active = true;

    fetch('/api/product')
      .then((res) => res.json())
      .then(
        (data: {
          configured?: boolean;
          product?: LiveProductRecord | null;
        }) => {
          if (!active) return;
          if (data.product) {
            setLiveProduct(data.product);
          }
        }
      )
      .catch(() => {
        // Keep clean fallback storefront values if backend is unreachable
      });

    if (isOrderDeploymentAllowed()) {
      fetch('/api/ratings')
        .then(async (res) => {
          const ct = res.headers.get('content-type') || '';
          if (!res.ok || !ct.includes('application/json')) {
            throw new Error('non-json');
          }
          return (await res.json()) as { ratings?: number[] };
        })
        .then((data) => {
          if (!active) return;
          if (Array.isArray(data.ratings) && data.ratings.length > 0) {
            setRatings(data.ratings);
          }
        })
        .catch(async () => {
          if (!active || !supabaseClient) return;
          const { data } = await supabaseClient
            .from('ratings')
            .select('rating')
            .order('created_at', { ascending: false })
            .limit(1000);
          if (!active || !Array.isArray(data)) return;
          const values = data
            .map((row) => Number(row.rating))
            .filter((val) => Number.isFinite(val) && val >= 1 && val <= 5);
          if (values.length > 0) {
            setRatings(values);
          }
        });
    }

    return () => {
      active = false;
    };
  }, []);

  const activeTitle = liveProduct?.title || PRODUCT_DATA.title;
  const activeTagline = liveProduct?.tagline || PRODUCT_DATA.tagline;
  const activeImages =
    liveProduct?.images && liveProduct.images.length > 0
      ? liveProduct.images
      : PRODUCT_IMAGES;

  const activeOffers = useMemo<ProductOffer[]>(() => {
    if (liveProduct?.offers && liveProduct.offers.length > 0) {
      return liveProduct.offers;
    }
    if (liveProduct) {
      return [
        {
          id: 'single',
          label: '1 Piece',
          shortLabel: '1 Piece',
          pieces: 1,
          pricePkr: liveProduct.price_single_pkr,
        },
        {
          id: 'bundle-2',
          label: '2 Pieces',
          shortLabel: '2 Pieces',
          pieces: 2,
          pricePkr: liveProduct.price_bundle_pkr,
          savingsNote:
            liveProduct.bundle_savings_pkr > 0
              ? `Save Rs. ${liveProduct.bundle_savings_pkr}`
              : undefined,
        },
      ];
    }
    return PRODUCT_OFFERS;
  }, [liveProduct]);

  const singleOffer =
    activeOffers.find((o) => o.id === 'single') || activeOffers[0];
  const bundleOffer =
    activeOffers.find((o) => o.id === 'bundle-2') || activeOffers[1] || singleOffer;
  const selectedOffer = pieceQuantity >= 2 ? bundleOffer : singleOffer;
  const perPieceBundlePrice =
    bundleOffer.pieces > 1
      ? Math.round(bundleOffer.pricePkr / bundleOffer.pieces)
      : singleOffer.pricePkr;

  useEffect(() => {
    if (!justAdded) return;
    const timer = window.setTimeout(() => setJustAdded(false), 1800);
    return () => window.clearTimeout(timer);
  }, [justAdded]);

  // Unified per-piece CartItem builder: 1 piece = Rs. 1,500; > 1 piece = Rs. 1,400/piece (e.g. 2 pcs = Rs. 2,800, 3 pcs = Rs. 4,200)
  const makePerPieceCartItem = (pieces: number): CartItem => {
    const safePieces = Math.max(1, Math.min(20, Math.round(pieces)));
    const unitPricePkr =
      safePieces > 1 ? perPieceBundlePrice : singleOffer.pricePkr;

    return {
      productId: liveProduct?.id,
      offerId: safePieces >= 2 ? 'bundle-2' : 'single',
      title: activeTitle,
      offerLabel:
        safePieces === 1
          ? '1 Piece'
          : `Per-Piece Bundle (${formatPkr(unitPricePkr)}/pc)`,
      unitPricePkr,
      quantity: safePieces,
      imageSrc: activeImages[0]?.src || PRODUCT_IMAGES[0].src,
    };
  };

  const normalizeCartByPieces = (rawItems: CartItem[]): CartItem[] => {
    const totalPieces = rawItems.reduce((sum, item) => sum + item.quantity, 0);
    if (totalPieces <= 0) return [];
    return [makePerPieceCartItem(totalPieces)];
  };

  const effectiveItems = useMemo<CartItem[]>(
    () => [makePerPieceCartItem(pieceQuantity)],
    [pieceQuantity, perPieceBundlePrice, singleOffer.pricePkr, liveProduct?.id, activeTitle, activeImages]
  );

  const effectiveLineTotal = effectiveItems.reduce(
    (sum, item) => sum + item.unitPricePkr * item.quantity,
    0
  );
  const effectivePieces = pieceQuantity;
  const unbundledTotal = singleOffer.pricePkr * effectivePieces;
  const effectiveSavingsPkr = Math.max(0, unbundledTotal - effectiveLineTotal);

  const handleSelectOffer = (offer: ProductOffer) => {
    setPieceQuantity(offer.id === 'bundle-2' || offer.pieces >= 2 ? 2 : 1);
  };

  const handleChangeQuantity = (nextQuantity: number) => {
    setPieceQuantity(Math.max(1, Math.min(20, Math.round(nextQuantity))));
  };

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = () => {
    const unitPrice = effectiveItems[0]?.unitPricePkr ?? singleOffer.pricePkr;
    trackAddToCart({
      contentId: liveProduct?.id || PRODUCT_DATA.id,
      contentName: activeTitle,
      quantity: effectivePieces,
      unitPricePkr: unitPrice,
      totalPkr: effectiveLineTotal,
    });
    setCartItems((prev) => normalizeCartByPieces([...prev, ...effectiveItems]));
    setJustAdded(true);
    setIsCartOpen(true);
  };

  const handleBuyNow = () => {
    const unitPrice = effectiveItems[0]?.unitPricePkr ?? singleOffer.pricePkr;
    trackAddToCart({
      contentId: liveProduct?.id || PRODUCT_DATA.id,
      contentName: activeTitle,
      quantity: effectivePieces,
      unitPricePkr: unitPrice,
      totalPkr: effectiveLineTotal,
    });
    setCheckoutMode('express');
    setCheckoutItems(effectiveItems);
  };

  const handleUpdateCartQuantity = (
    _offerId: CartItem['offerId'],
    nextQuantity: number
  ) => {
    if (nextQuantity <= 0) {
      setCartItems([]);
      return;
    }
    setCartItems([makePerPieceCartItem(nextQuantity)]);
  };

  const handleRemoveCartItem = (offerId: CartItem['offerId']) => {
    setCartItems((prev) => prev.filter((item) => item.offerId !== offerId));
  };

  const handleProceedFromCart = () => {
    setIsCartOpen(false);
    setCheckoutMode('cart');
    setCheckoutItems(cartItems);
  };

  const handleOrderSuccess = (confirmation: OrderConfirmation) => {
    const orderedItems =
      checkoutItems && checkoutItems.length > 0 ? checkoutItems : effectiveItems;
    const totalPiecesOrdered = orderedItems.reduce(
      (sum, item) => sum + item.quantity,
      0
    );
    const computedOrderTotal = orderedItems.reduce(
      (sum, item) => sum + item.unitPricePkr * item.quantity,
      0
    );
    const purchaseTotalPkr =
      confirmation.totalPkr > 0 ? confirmation.totalPkr : computedOrderTotal;
    const avgUnitPrice =
      totalPiecesOrdered > 0
        ? Math.round(purchaseTotalPkr / totalPiecesOrdered)
        : singleOffer.pricePkr;

    const fallbackEventId =
      confirmation.orderReferences && confirmation.orderReferences.length > 0
        ? `purchase_${confirmation.orderReferences.join('_')}`
        : `purchase_${confirmation.orderReference}`;

    trackPurchase({
      eventId: confirmation.metaEventId || fallbackEventId,
      orderId: confirmation.orderReference,
      contentId: liveProduct?.id || PRODUCT_DATA.id,
      contentName: activeTitle,
      quantity: Math.max(1, totalPiecesOrdered),
      unitPricePkr: avgUnitPrice,
      totalPkr: purchaseTotalPkr,
    });

    if (checkoutMode === 'cart') {
      setCartItems([]);
    }
  };

  const descriptionParagraphs = liveProduct?.description
    ? liveProduct.description.split(/\n+/).filter(Boolean)
    : undefined;

  const isOverlayOpen = isCartOpen || checkoutItems !== null || infoModal !== null;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-white text-[#07234B] overflow-x-clip">
      <Header
        cartCount={totalCartCount}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenInfoModal={(type) => setInfoModal(type)}
      />

      <main className="flex-1 min-w-0 w-full">
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-6 md:pt-10 lg:pt-12 pb-6 sm:pb-10">
          {/* Main Product Gallery and Buying Section */}
          <section
            id="product-section"
            aria-label={activeTitle}
            className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-6 md:gap-8 lg:gap-12 items-start pb-8 md:pb-12"
          >
            <div className="min-w-0 w-full lg:col-span-7 lg:sticky lg:top-[88px]">
              <ProductGallery
                images={activeImages}
                activeIndex={activeImageIndex}
                onSelectImage={setActiveImageIndex}
              />
            </div>

            <div className="min-w-0 w-full lg:col-span-5">
              <ProductPurchasePanel
                title={activeTitle}
                tagline={activeTagline}
                offers={activeOffers}
                selectedOffer={selectedOffer}
                pieceQuantity={pieceQuantity}
                perPieceBundlePrice={perPieceBundlePrice}
                effectiveItems={effectiveItems}
                effectiveLineTotal={effectiveLineTotal}
                effectiveSavingsPkr={effectiveSavingsPkr}
                averageRating={averageRating}
                hasRatings={hasRatings}
                justAdded={justAdded}
                onSelectOffer={handleSelectOffer}
                onChangeQuantity={handleChangeQuantity}
                onAddToCart={handleAddToCart}
                onBuyNow={handleBuyNow}
              />
            </div>
          </section>

          {/* Sections 1–6: Single-Column Vertical Details */}
          <ProductDetailsSections
            descriptionParagraphs={descriptionParagraphs}
            features={liveProduct?.features}
            specifications={liveProduct?.specifications}
            boxContents={liveProduct?.box_contents}
            howToUseSteps={liveProduct?.how_to_use}
            compatibility={liveProduct?.compatibility}
          />

          {/* Section 7: Independent Star Rating & Written Review Forms */}
          <CustomerReviews
            onSubmitRating={async (ratingValue) => {
              setRatings((prev) => [...prev, ratingValue]);
              if (!isOrderDeploymentAllowed()) return;
              try {
                const res = await fetch('/api/ratings', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ rating: ratingValue }),
                });
                const ct = res.headers.get('content-type') || '';
                if (res.ok && ct.includes('application/json')) {
                  const data = (await res.json()) as { ratings?: number[] };
                  if (Array.isArray(data.ratings) && data.ratings.length > 0) {
                    setRatings(data.ratings);
                  }
                  return;
                }
                if (!ct.includes('application/json') && supabaseClient) {
                  await supabaseClient.from('ratings').insert({
                    product_id: liveProduct?.id || null,
                    rating: ratingValue,
                  });
                }
              } catch {
                if (supabaseClient) {
                  await supabaseClient
                    .from('ratings')
                    .insert({
                      product_id: liveProduct?.id || null,
                      rating: ratingValue,
                    })
                    .then(() => undefined, () => undefined);
                }
              }
            }}
          />

          {/* Section 8: FAQs */}
          <FaqAccordion faqs={CUSTOMER_FAQS} />
        </div>
      </main>

      <Footer onOpenInfoModal={(type) => setInfoModal(type)} />

      <CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onProceedToCheckout={handleProceedFromCart}
      />

      <CheckoutModal
        isOpen={checkoutItems !== null}
        items={checkoutItems ?? []}
        onClose={() => setCheckoutItems(null)}
        onOrderSuccess={handleOrderSuccess}
      />

      <InfoModal modalType={infoModal} onClose={() => setInfoModal(null)} />

      {!isOverlayOpen && (
        <>
          {/* Sticky Mobile Bottom Add to Cart Bar (< 768px) */}
          <div
            role="region"
            aria-label="Quick add to cart"
            className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(7,35,75,0.08)]"
          >
            <div className="max-w-[1140px] mx-auto flex items-center gap-3">
              <div className="shrink-0 min-w-0">
                <p className="text-[11px] font-medium text-[#64748B] leading-tight">
                  {effectivePieces} {effectivePieces === 1 ? 'Piece' : 'Pieces'}
                </p>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-base font-bold text-[#07234B] tabular-nums leading-none">
                    {formatPkr(effectiveLineTotal)}
                  </span>
                  {effectiveSavingsPkr > 0 && (
                    <span className="text-[11px] font-semibold text-[#F47D15] tabular-nums leading-none">
                      Save Rs. {effectiveSavingsPkr.toLocaleString('en-PK')}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                aria-label={`Add ${effectivePieces} ${effectivePieces === 1 ? 'piece' : 'pieces'} to cart for ${formatPkr(effectiveLineTotal)}`}
                className="flex-1 min-w-0 min-h-[46px] px-5 rounded-lg bg-[#081A33] hover:bg-[#051226] active:scale-[0.985] text-white text-[15px] font-semibold tracking-[-0.01em] shadow-sm hover:shadow transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#081A33]"
              >
                {justAdded ? (
                  <>
                    <Check className="w-[18px] h-[18px] text-white shrink-0" aria-hidden="true" />
                    <span>Added to Cart</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-[18px] h-[18px] text-white shrink-0" aria-hidden="true" />
                    <span>Add to Cart</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <WhatsAppFloatingWidget
            productTitle={activeTitle}
            items={effectiveItems}
            totalPkr={effectiveLineTotal}
          />
        </>
      )}
    </div>
  );
}
