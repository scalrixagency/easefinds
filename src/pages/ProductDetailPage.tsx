import { ArrowLeft, Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { CheckoutModal } from '../components/CheckoutModal';
import { CustomerReviews } from '../components/CustomerReviews';
import { FaqAccordion } from '../components/FaqAccordion';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { InfoModal } from '../components/InfoModal';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailsSections } from '../components/ProductDetailsSections';
import { ProductGallery } from '../components/ProductGallery';
import { ProductPurchasePanel } from '../components/ProductPurchasePanel';
import { WhatsAppFloatingWidget } from '../components/WhatsAppFloatingWidget';
import { useStore } from '../context/StoreContext';
import {
  buildCartItemForProduct,
  getPerPieceBundlePrice,
  getProductDeliveryFee,
  resolveOffersForProduct,
} from '../data/catalog';
import { CUSTOMER_FAQS, formatPkr } from '../data/product';
import { trackViewContent } from '../lib/metaPixel';
import type { ProductOffer } from '../types/store';

function ProductDetailSkeleton() {
  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-white text-[#07234B] overflow-x-clip"
    >
      <Header />
      <main
        aria-busy="true"
        aria-label="Loading product details"
        className="flex-1 min-w-0 w-full"
      >
        <section className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-10 md:py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-8 lg:gap-12 items-start animate-pulse">
            <div className="min-w-0 lg:col-span-6 flex flex-col-reverse md:flex-row gap-3">
              <div className="flex md:flex-col gap-2 md:w-[76px] shrink-0">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="w-12 h-12 md:w-full md:h-auto md:aspect-square rounded-md bg-[#F1F5F9] border border-[#E5E7EB]"
                  />
                ))}
              </div>
              <div className="flex-1 h-[240px] sm:h-[300px] md:h-[380px] lg:h-auto lg:aspect-square rounded-lg bg-[#F1F5F9] border border-[#E5E7EB]" />
            </div>

            <div className="min-w-0 lg:col-span-6 space-y-4">
              <div className="hidden md:block h-3 w-44 rounded bg-[#F1F5F9]" />
              <div className="h-8 w-4/5 rounded bg-[#E2E8F0]" />
              <div className="h-4 w-24 rounded bg-[#F1F5F9]" />
              <div className="h-4 w-3/4 rounded bg-[#F1F5F9]" />
              <div className="h-9 w-36 rounded bg-[#E2E8F0]" />
              <div className="space-y-2 pt-2">
                <div className="h-3.5 w-2/3 rounded bg-[#F1F5F9]" />
                <div className="h-3.5 w-1/2 rounded bg-[#F1F5F9]" />
                <div className="h-3.5 w-3/5 rounded bg-[#F1F5F9]" />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-4">
                <div className="h-14 rounded-md bg-[#F1F5F9] border border-[#E5E7EB]" />
                <div className="h-14 rounded-md bg-[#F1F5F9] border border-[#E5E7EB]" />
              </div>
              <div className="h-12 w-full rounded-md bg-[#E2E8F0]" />
              <div className="h-11 w-full rounded-md bg-[#F1F5F9]" />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  return <ProductDetailContent key={slug || '__missing__'} slug={slug} />;
}

function ProductDetailContent({ slug }: { slug?: string }) {
  const {
    products,
    catalogLoading,
    cartItems,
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
  } = useStore();

  const product = useMemo(() => {
    if (!slug) return null;
    return products.find((p) => p.slug === slug) ?? null;
  }, [products, slug]);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedOfferId, setSelectedOfferId] = useState<'single' | 'bundle-2'>('single');
  const [pieceQuantity, setPieceQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const trackedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const offers = useMemo(() => {
    if (!product) return [];
    return resolveOffersForProduct(product);
  }, [product]);

  const singleOffer = offers.find((o) => o.id === 'single') || offers[0];
  const selectedOffer =
    offers.find((o) => o.id === selectedOfferId) || singleOffer;

  useEffect(() => {
    if (catalogLoading || !product || !singleOffer) return;
    document.title = `${product.title} | EaseFinds.pk`;
    if (trackedSlugRef.current !== product.slug) {
      trackedSlugRef.current = product.slug;
      trackViewContent({
        contentId: product.id,
        contentName: product.title,
        contentCategory: product.category || 'Daily Essentials',
        valuePkr: singleOffer.pricePkr,
      });
    }
  }, [catalogLoading, product, singleOffer]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCategory = products.filter(
      (p) =>
        p.slug !== product.slug &&
        (p.category || 'Daily Essentials') === (product.category || 'Daily Essentials')
    );
    const others = products.filter(
      (p) =>
        p.slug !== product.slug &&
        (p.category || 'Daily Essentials') !== (product.category || 'Daily Essentials')
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [products, product]);

  // Never flash a different/default product (e.g. Water Dispenser) while resolving the slug
  if (catalogLoading) {
    return <ProductDetailSkeleton />;
  }

  if (!product || !singleOffer || !selectedOffer) {
    return (
      <div className="min-h-screen flex flex-col bg-white text-[#07234B]">
        <Header />
        <main className="flex-1 max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
          <h1 className="text-2xl font-bold text-[#07234B]">Product Not Found</h1>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            This item may no longer be available or the link may have changed.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 h-11 px-6 rounded-md bg-[#07234B] text-white text-sm font-semibold hover:bg-[#051A38] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to EaseFinds.pk Store</span>
          </Link>
        </main>
        <Footer onOpenInfoModal={(type) => setInfoModal(type)} />
        <InfoModal modalType={infoModal} onClose={() => setInfoModal(null)} />
      </div>
    );
  }

  const activeProduct = product;
  const perPieceBundlePrice = getPerPieceBundlePrice(activeProduct);
  const effectiveUnitPrice =
    pieceQuantity > 1 ? perPieceBundlePrice : singleOffer.pricePkr;
  const effectiveLineTotal = effectiveUnitPrice * pieceQuantity;
  const effectiveDeliveryFeePkr = getProductDeliveryFee(activeProduct);
  const effectiveSavingsPkr = Math.max(
    0,
    singleOffer.pricePkr * pieceQuantity - effectiveLineTotal
  );
  const effectiveCartItem = buildCartItemForProduct(activeProduct, pieceQuantity);
  const effectiveItems = [effectiveCartItem];

  const ratingSummary = getProductRating(activeProduct.id);
  const isWaterDispenser =
    activeProduct.slug === 'automatic-water-dispenser-pump';
  const galleryImages =
    activeProduct.images && activeProduct.images.length > 0
      ? activeProduct.images
      : [];

  const descriptionParagraphs = activeProduct.description
    ? activeProduct.description
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const handleSelectOffer = (offer: ProductOffer) => {
    setSelectedOfferId(offer.id === 'bundle-2' ? 'bundle-2' : 'single');
    if (offer.id === 'bundle-2' || offer.pieces === 2) {
      setPieceQuantity((prev) => (prev < 2 ? 2 : prev));
    } else {
      setPieceQuantity(1);
    }
  };

  const handleChangeQuantity = (nextQty: number) => {
    const safeQty = Math.max(1, Math.min(20, Math.round(nextQty)));
    setPieceQuantity(safeQty);
    setSelectedOfferId(safeQty >= 2 ? 'bundle-2' : 'single');
  };

  const handleAddToCart = () => {
    if (activeProduct.in_stock === false) return;
    addProductToCart(activeProduct, pieceQuantity, true);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  const handleBuyNow = () => {
    if (activeProduct.in_stock === false) return;
    buyProductNow(activeProduct, pieceQuantity);
  };

  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-white text-[#07234B] overflow-x-clip"
    >
      <Header />

      <main className="flex-1 min-w-0 w-full">
        {/* Back to Storefront Link (Mobile & Compact Screens) */}
        <div className="md:hidden max-w-[1140px] mx-auto px-4 pt-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#07234B]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to {activeProduct.category || 'Catalog'}</span>
          </Link>
        </div>

        {/* Hero Section: Gallery + Purchase Panel */}
        <section
          aria-label="Product overview"
          className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-2.5 pb-6 md:py-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-8 lg:gap-12 items-start">
            <div className="min-w-0 lg:col-span-6 lg:sticky lg:top-24">
              <ProductGallery
                images={galleryImages}
                productSlug={activeProduct.slug}
                activeIndex={activeImageIndex}
                onSelectImage={setActiveImageIndex}
              />
            </div>

            <div className="min-w-0 lg:col-span-6">
              <ProductPurchasePanel
                title={activeProduct.title}
                tagline={activeProduct.tagline}
                category={activeProduct.category}
                inStock={activeProduct.in_stock !== false}
                keyHighlights={activeProduct.features}
                offers={offers}
                selectedOffer={selectedOffer}
                pieceQuantity={pieceQuantity}
                perPieceBundlePrice={perPieceBundlePrice}
                effectiveItems={effectiveItems}
                effectiveLineTotal={effectiveLineTotal}
                effectiveSavingsPkr={effectiveSavingsPkr}
                compareAtSinglePkr={activeProduct.compare_at_single_pkr}
                deliveryFeePkr={effectiveDeliveryFeePkr}
                averageRating={ratingSummary.average}
                hasRatings={ratingSummary.count > 0}
                justAdded={justAdded}
                onSelectOffer={handleSelectOffer}
                onChangeQuantity={handleChangeQuantity}
                onAddToCart={handleAddToCart}
                onBuyNow={handleBuyNow}
              />
            </div>
          </div>
        </section>

        {/* Detailed Product Sections + Reviews + FAQs */}
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pb-8">
          <ProductDetailsSections
            isWaterDispenser={isWaterDispenser}
            descriptionParagraphs={descriptionParagraphs}
            features={activeProduct.features}
            specifications={activeProduct.specifications}
            boxContents={activeProduct.box_contents}
            howToUseSteps={activeProduct.how_to_use}
            compatibility={activeProduct.compatibility}
          />

          <CustomerReviews
            productId={activeProduct.id}
            productSlug={activeProduct.slug}
            onSubmitRating={(value) => submitProductRating(activeProduct, value)}
          />

          <FaqAccordion
            faqs={
              activeProduct.faq_items && activeProduct.faq_items.length > 0
                ? activeProduct.faq_items
                : CUSTOMER_FAQS
            }
          />

          {/* Related Products */}
          {relatedProducts.length > 0 && (
            <section
              aria-label="More Everyday Finds"
              className="w-full py-10 sm:py-12 border-t border-[#E5E7EB]"
            >
              <div className="flex items-center justify-between gap-4 pb-5">
                <h2 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
                  You May Also Like
                </h2>
                <Link
                  to="/"
                  className="text-xs sm:text-sm font-semibold text-[#008B8B] hover:text-[#07234B] transition-colors"
                >
                  Browse Full Store
                </Link>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                {relatedProducts.map((item) => (
                  <ProductCard key={item.id} product={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer onOpenInfoModal={(type) => setInfoModal(type)} />

      {/* Mobile Sticky Bottom Add to Cart Bar */}
      {!isCartOpen && checkoutItems === null && infoModal === null && (
        <div className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white border-t border-[#E5E7EB] px-3 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_-4px_16px_rgba(7,35,75,0.06)]">
          <div className="min-w-0">
            <span className="block text-[11px] text-[#64748B] truncate tabular-nums">
              {(() => {
                const lower = (singleOffer?.label || '').toLowerCase();
                const unit = lower.includes('pair') ? 'Pair' : lower.includes('set') ? 'Set' : 'Piece';
                return pieceQuantity === 1 ? `1 ${unit}` : `${pieceQuantity} ${unit}s`;
              })()}{' '}
              · {effectiveDeliveryFeePkr > 0 ? `+${formatPkr(effectiveDeliveryFeePkr)} Delivery` : 'Free Delivery'}
            </span>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-sm font-bold text-[#07234B] tabular-nums">
                {formatPkr(effectiveLineTotal)}
              </span>
              {typeof activeProduct.compare_at_single_pkr === 'number' &&
                Number.isFinite(activeProduct.compare_at_single_pkr) &&
                activeProduct.compare_at_single_pkr > 0 &&
                activeProduct.compare_at_single_pkr * pieceQuantity > effectiveLineTotal && (
                  <span className="text-[11px] text-[#94A3B8] line-through tabular-nums">
                    {formatPkr(activeProduct.compare_at_single_pkr * pieceQuantity)}
                  </span>
                )}
            </div>
          </div>

          <button
            type="button"
            disabled={activeProduct.in_stock === false}
            onClick={handleAddToCart}
            className="h-11 px-5 rounded-md bg-[#F47D15] hover:bg-[#DC6C0B] disabled:bg-[#CBD5E1] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            {justAdded ? (
              <>
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Added</span>
              </>
            ) : (
              <span>
                {activeProduct.in_stock === false ? 'Out of Stock' : 'Add to Cart'}
              </span>
            )}
          </button>
        </div>
      )}

      <CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={updateCartItemQuantity}
        onRemoveItem={removeCartItem}
        onProceedToCheckout={proceedFromCart}
      />

      <CheckoutModal
        isOpen={checkoutItems !== null}
        items={checkoutItems ?? []}
        onClose={() => setCheckoutItems(null)}
        onOrderSuccess={handleOrderSuccess}
      />

      <InfoModal modalType={infoModal} onClose={() => setInfoModal(null)} />

      {!isCartOpen && checkoutItems === null && infoModal === null && (
        <WhatsAppFloatingWidget
          productTitle={activeProduct.title}
          items={effectiveItems}
          totalPkr={effectiveLineTotal + effectiveDeliveryFeePkr}
        />
      )}
    </div>
  );
}
