import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  PackageOpen,
  SearchX,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { CheckoutModal } from '../components/CheckoutModal';
import { FaqAccordion } from '../components/FaqAccordion';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { HomeReviewsMarquee } from '../components/HomeReviewsMarquee';
import { InfoModal } from '../components/InfoModal';
import {
  CategoryIcon,
  MultiCategoryMark,
  MultiCategoryShowcase,
} from '../components/MultiCategoryMark';
import { ProductCard } from '../components/ProductCard';
import { ProductMediaImage } from '../components/ProductMediaImage';
import { WhatsAppFloatingWidget } from '../components/WhatsAppFloatingWidget';
import { type CategorySelection, useStore } from '../context/StoreContext';
import { computeCartDeliveryFee } from '../data/catalog';
import type { StorefrontHeroSlide } from '../types/store';

export function StorefrontPage() {
  const {
    products,
    storefrontContent,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    cartItems,
    cartSubtotalPkr,
    isCartOpen,
    setIsCartOpen,
    checkoutItems,
    setCheckoutItems,
    infoModal,
    setInfoModal,
    updateCartItemQuantity,
    removeCartItem,
    proceedFromCart,
    handleOrderSuccess,
    getProductRating,
  } = useStore();

  const rawHeroSlides = storefrontContent.heroSlides;
  const categoryList = storefrontContent.categories;
  const storefrontFaqs = storefrontContent.faqs;
  const assurances = storefrontContent.assurances;
  const spotlightConfig = storefrontContent.spotlight;
  const customCategoryLabel = spotlightConfig.heading?.trim() || 'New Year Sale';
  const customCategoryEnabled = spotlightConfig.enabled;
  const customCategoryCta = `Shop ${customCategoryLabel}`;

  const leadRating = getProductRating(products[0]?.id || 'automatic-water-dispenser-pump');

  const customCategoryProducts = useMemo(() => {
    if (!customCategoryEnabled) return [];
    if (!spotlightConfig.productIds || spotlightConfig.productIds.length === 0) {
      return [];
    }
    return spotlightConfig.productIds
      .map((id) => products.find((p) => p.id === id || p.slug === id))
      .filter((p): p is (typeof products)[number] => Boolean(p));
  }, [products, spotlightConfig.productIds, customCategoryEnabled]);

  const heroSlides = useMemo(() => {
    const cleaned = rawHeroSlides.filter(
      (s) =>
        s.id !== 'hero-water-pump' &&
        s.targetSlug !== 'automatic-water-dispenser-pump' &&
        !/water\s*dispenser\s*pump/i.test(s.title)
    );

    const newYearPromoSlide: StorefrontHeroSlide = {
      id: 'hero-new-year-sale',
      eyebrow: 'Limited Time',
      title: 'New Year Sale',
      subtitle:
        'Apni favorite everyday finds par payein up to 30% off — Cash on Delivery across Pakistan.',
      ctaLabel: customCategoryCta,
      badgeText: 'Up to 30% Off',
      targetCategory: 'spotlight',
      imageSrc: '/assets/aistudio/Everyday_Kitchen_Finds_Banner_9db53114.png',
      themeBg: 'from-[#07234B] via-[#0B3166] to-[#006D6D]',
    };

    if (cleaned.length === 0) {
      return [newYearPromoSlide];
    }

    const firstSlide = cleaned[0];
    const remainingWithoutNewYear = cleaned
      .slice(1)
      .filter(
        (s) =>
          s.id !== 'hero-new-year-sale' &&
          s.targetCategory !== 'spotlight' &&
          !/new\s*year/i.test(s.title)
      );

    return [firstSlide, newYearPromoSlide, ...remainingWithoutNewYear];
  }, [rawHeroSlides, customCategoryCta]);

  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  useEffect(() => {
    document.title = 'EaseFinds.pk — Useful Finds, Everyday Ease.';
  }, []);

  useEffect(() => {
    if (activeSlideIdx >= heroSlides.length) {
      setActiveSlideIdx(0);
    }
  }, [heroSlides.length, activeSlideIdx]);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  const activeSlide = heroSlides[activeSlideIdx] ?? heroSlides[0];
  const isActiveSlideSpotlight =
    activeSlide.targetCategory === 'spotlight' ||
    activeSlide.id === 'hero-new-year-sale' ||
    /new\s*year/i.test(activeSlide.title);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let pool = products;
    if (selectedCategory === 'campaign') {
      pool = customCategoryProducts;
    } else if (selectedCategory !== 'all' && selectedCategory !== 'deals') {
      pool = products.filter(
        (p) => (p.category || 'Daily Essentials') === selectedCategory
      );
    }
    if (!q) return pool;
    return pool.filter((p) => {
      const hay = `${p.title} ${p.tagline} ${p.category || ''} ${p.description}`.toLowerCase();
      return hay.includes(q);
    });
  }, [products, customCategoryProducts, selectedCategory, searchQuery]);

  const filterTabs: Array<{ id: CategorySelection; label: string }> = [
    { id: 'all', label: 'All Products' },
    ...categoryList.map((cat) => ({
      id: cat.id as CategorySelection,
      label: cat.label,
    })),
    ...(customCategoryEnabled
      ? [{ id: 'campaign' as CategorySelection, label: customCategoryLabel }]
      : []),
  ];

  const handlePromoSelect = (cat: CategorySelection) => {
    const nextCat =
      cat === 'deals'
        ? 'all'
        : cat === 'campaign' && !customCategoryEnabled
        ? 'all'
        : cat;
    setSelectedCategory(nextCat);
    const target =
      document.getElementById('explore-products') ||
      document.getElementById('catalog-section');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleScrollToCustomCategory = () => {
    if (customCategoryEnabled) {
      handlePromoSelect('campaign');
    } else {
      handlePromoSelect('all');
    }
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#07234B] overflow-x-clip">
      <Header />

      <main className="flex-1 min-w-0 w-full">
        {/* SECTION 1 — Besa-Inspired Hero Banner Slider */}
        <section aria-label="Featured Storefront Highlights" className="bg-white border-b border-[#E5E7EB]">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-6 sm:pb-8">
            <div
              className={`relative rounded-xl overflow-hidden bg-gradient-to-br ${activeSlide.themeBg} text-white shadow-sm border border-[#E5E7EB]`}
            >
              {activeSlide.isBannerImage ? (
                <div className="flex flex-col bg-white">
                  <div className="relative w-full bg-white overflow-hidden">
                    <img
                      src={activeSlide.imageSrc}
                      alt={
                        storefrontContent.heroBannerAlt ||
                        'EaseFinds.pk — Useful Finds. Everyday Convenience.'
                      }
                      referrerPolicy="no-referrer"
                      className="w-full h-auto block object-contain"
                    />
                  </div>
                  <div className="bg-[#07234B] text-white px-4 py-2.5 sm:px-6 sm:py-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-medium text-[#99F6E4]">
                      <span>{storefrontContent.bannerStripHeadline}</span>
                      <span aria-hidden="true" className="text-white/40 hidden sm:inline">
                        ·
                      </span>
                      <span className="text-[#FDBA74] hidden sm:inline">
                        {storefrontContent.bannerStripSubtext}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        type="button"
                        onClick={() => handlePromoSelect('all')}
                        className="h-8 sm:h-9 px-3.5 sm:px-4 rounded-md bg-[#F47D15] hover:bg-[#DC6C0B] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <span>Shop All Finds</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {customCategoryEnabled ? (
                        <button
                          type="button"
                          onClick={handleScrollToCustomCategory}
                          className="h-8 sm:h-9 px-3 sm:px-4 rounded-md border border-[#FDBA74]/50 bg-white/10 hover:bg-white/20 text-[#FDBA74] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{customCategoryCta}</span>
                        </button>
                      ) : (
                        storefrontContent.bannerSecondaryProductSlug && (
                          <Link
                            to={`/product/${storefrontContent.bannerSecondaryProductSlug}`}
                            className="hidden sm:inline-flex h-9 px-4 rounded-md border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-medium items-center transition-colors whitespace-nowrap"
                          >
                            {storefrontContent.bannerSecondaryCtaLabel}
                          </Link>
                        )
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  role={isActiveSlideSpotlight ? 'button' : undefined}
                  tabIndex={isActiveSlideSpotlight ? 0 : undefined}
                  onClick={isActiveSlideSpotlight ? handleScrollToCustomCategory : undefined}
                  onKeyDown={
                    isActiveSlideSpotlight
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleScrollToCustomCategory();
                          }
                        }
                      : undefined
                  }
                  aria-label={
                    isActiveSlideSpotlight
                      ? `${activeSlide.title} — jump to ${customCategoryLabel}`
                      : undefined
                  }
                  className={`grid grid-cols-1 lg:grid-cols-12 items-center gap-6 px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 min-h-[290px] md:min-h-[360px] ${
                    isActiveSlideSpotlight ? 'cursor-pointer' : ''
                  }`}
                >
                  {/* Left Copy */}
                  <div className="lg:col-span-7 space-y-4 z-10">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#99F6E4]">
                      <span>{activeSlide.eyebrow}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#FDBA74]">{activeSlide.badgeText}</span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl lg:text-[42px] font-bold leading-[1.12] tracking-tight text-white max-w-xl">
                      {activeSlide.title}
                    </h1>

                    <p className="text-sm sm:text-base text-white/85 max-w-lg leading-relaxed">
                      {activeSlide.subtitle}
                    </p>

                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePromoSelect('all');
                        }}
                        className="h-11 px-6 rounded-md bg-[#F47D15] hover:bg-[#DC6C0B] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 shadow-xs cursor-pointer"
                      >
                        <span>Shop All Finds</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>

                      {customCategoryEnabled ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleScrollToCustomCategory();
                          }}
                          className="h-11 px-5 rounded-md border border-[#FDBA74]/50 bg-white/10 hover:bg-white/20 text-[#FDBA74] text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{customCategoryCta}</span>
                        </button>
                      ) : activeSlide.targetSlug ? (
                        <Link
                          to={`/product/${activeSlide.targetSlug}`}
                          onClick={(e) => e.stopPropagation()}
                          className="h-11 px-5 rounded-md border border-white/25 bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors inline-flex items-center gap-2"
                        >
                          <span>{activeSlide.ctaLabel}</span>
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  {/* Right Visual: Clean Vector 3-Category Emblem Showcase for New Year Sale Promo Slide */}
                  <div className="lg:col-span-5 flex items-center justify-center">
                    {isActiveSlideSpotlight && !activeSlide.targetSlug ? (
                      <MultiCategoryShowcase />
                    ) : (
                      <div className="w-full max-w-[320px] sm:max-w-[360px] aspect-[4/3] rounded-lg bg-white/95 p-3 shadow-lg overflow-hidden flex items-center justify-center">
                        <ProductMediaImage
                          src={activeSlide.imageSrc}
                          alt={activeSlide.title}
                          slug={activeSlide.targetSlug || 'featured'}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Prev / Next Controls */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveSlideIdx(
                    (prev) => (prev - 1 + heroSlides.length) % heroSlides.length
                  );
                }}
                aria-label="Previous slide"
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#07234B] items-center justify-center shadow transition-colors cursor-pointer z-20"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveSlideIdx((prev) => (prev + 1) % heroSlides.length);
                }}
                aria-label="Next slide"
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#07234B] items-center justify-center shadow transition-colors cursor-pointer z-20"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Clean Slide Dots Outside Artwork */}
            <div className="mt-2.5 flex items-center justify-center gap-1.5">
              {heroSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Go to slide ${idx + 1}: ${slide.title}`}
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === activeSlideIdx
                      ? 'w-6 bg-[#F47D15]'
                      : 'w-2 bg-[#CBD5E1] hover:bg-[#94A3B8]'
                  }`}
                />
              ))}
            </div>

            {/* New Year Sale Promotional Banner */}
            <div
              role="button"
              tabIndex={0}
              onClick={handleScrollToCustomCategory}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleScrollToCustomCategory();
                }
              }}
              aria-label={`New Year Sale Is Live — open ${customCategoryEnabled ? customCategoryLabel : 'All Products'}`}
              className="mt-4 sm:mt-5 relative overflow-hidden rounded-xl border border-[#0B356E] bg-gradient-to-r from-[#07234B] via-[#0B3166] to-[#006D6D] text-white shadow-sm cursor-pointer transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F47D15]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#F47D15]/20 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/3 -bottom-14 h-36 w-56 rounded-full bg-[#00A8A8]/20 blur-2xl"
              />

              <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-5 sm:px-8 sm:py-6">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <MultiCategoryMark
                    variant="emblem"
                    tone="dark"
                    size="md"
                    className="hidden sm:block"
                  />
                  <div className="min-w-0 space-y-1.5">
                    <div className="inline-flex flex-wrap items-center gap-2 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.08em] text-[#FDBA74]">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Limited Time Offer</span>
                      <MultiCategoryMark
                        variant="stacked"
                        tone="dark"
                        size="xs"
                        className="sm:hidden"
                      />
                    </div>
                    <h2 className="text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight leading-tight text-white">
                      New Year Sale Is Live
                    </h2>
                    <p className="text-xs sm:text-sm text-white/85 max-w-xl leading-relaxed">
                      Apni favorite finds par payein up to 30% off — Cash on Delivery across Pakistan.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                  <div className="hidden md:flex flex-col items-center justify-center rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-center leading-none backdrop-blur-xs">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#99F6E4]">
                      Up To
                    </span>
                    <span className="mt-0.5 text-2xl font-extrabold text-[#FDBA74] tabular-nums">
                      30% OFF
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleScrollToCustomCategory();
                    }}
                    className="h-10 sm:h-11 px-5 sm:px-6 rounded-md bg-[#F47D15] hover:bg-[#DC6C0B] active:scale-[0.985] text-white text-xs sm:text-sm font-semibold transition-all inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <span>{customCategoryEnabled ? customCategoryCta : 'Shop All Finds'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2 — 4 Category Cards (3 Fixed + 1 Customizable) & Full Catalog */}
        <section
          id="catalog-section"
          aria-label="EaseFinds Storefront Catalog"
          className="scroll-mt-24 max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
        >
          {/* 4 Category Cards */}
          <div
            className={`mb-8 grid grid-cols-2 ${
              customCategoryEnabled ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
            } gap-3 sm:gap-4`}
          >
            {categoryList.map((cat) => {
              const isCardActive = selectedCategory === cat.id;
              const catCount = products.filter(
                (p) => (p.category || 'Daily Essentials') === cat.id
              ).length;
              const badgeBg =
                cat.id === 'Tech & Gadgets'
                  ? 'bg-[#07234B]'
                  : cat.id === 'Health & Wellness'
                  ? 'bg-[#F47D15]'
                  : 'bg-[#008B8B]';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handlePromoSelect(cat.id)}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                    isCardActive
                      ? 'border-[#07234B] bg-[#07234B] text-white shadow-sm'
                      : 'border-[#E5E7EB] bg-white hover:border-[#008B8B] text-[#07234B] shadow-2xs'
                  }`}
                >
                  <span
                    className={`w-10 h-10 rounded-lg inline-flex items-center justify-center shrink-0 ${
                      isCardActive ? 'bg-white/15 text-white' : `${badgeBg} text-white`
                    }`}
                  >
                    <CategoryIcon category={cat.id} className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-xs sm:text-sm font-bold leading-snug ${
                        isCardActive ? 'text-white' : 'text-[#07234B]'
                      }`}
                    >
                      {cat.label}
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] tabular-nums ${
                        isCardActive ? 'text-[#99F6E4]' : 'text-[#64748B]'
                      }`}
                    >
                      {catCount} {catCount === 1 ? 'product' : 'products'}
                    </p>
                  </div>
                </button>
              );
            })}

            {customCategoryEnabled && (
              <button
                type="button"
                onClick={() => handlePromoSelect('campaign')}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  selectedCategory === 'campaign'
                    ? 'border-[#F47D15] bg-[#07234B] text-white shadow-sm'
                    : 'border-[#FDBA74]/60 bg-[#FFF7ED]/70 hover:border-[#F47D15] text-[#07234B] shadow-2xs'
                }`}
              >
                <span
                  className={`w-10 h-10 rounded-lg inline-flex items-center justify-center shrink-0 ${
                    selectedCategory === 'campaign'
                      ? 'bg-[#F47D15] text-white'
                      : 'bg-[#F47D15] text-white'
                  }`}
                >
                  <CategoryIcon category="campaign" className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-xs sm:text-sm font-bold leading-snug ${
                      selectedCategory === 'campaign' ? 'text-white' : 'text-[#07234B]'
                    }`}
                  >
                    {customCategoryLabel}
                  </p>
                  <p
                    className={`mt-0.5 text-[11px] tabular-nums ${
                      selectedCategory === 'campaign' ? 'text-[#FDBA74]' : 'text-[#C2410C]'
                    }`}
                  >
                    {spotlightConfig.badge || 'Featured'} · {customCategoryProducts.length}{' '}
                    {customCategoryProducts.length === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </button>
            )}
          </div>

          <div id="explore-products" className="scroll-mt-24" />
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
            <div className="flex items-start gap-3">
              {selectedCategory === 'all' || selectedCategory === 'deals' ? (
                <MultiCategoryMark
                  variant="emblem"
                  tone="light"
                  size="sm"
                  className="mt-0.5"
                />
              ) : (
                <span
                  className={`mt-0.5 w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 text-white ${
                    selectedCategory === 'Tech & Gadgets'
                      ? 'bg-[#07234B]'
                      : selectedCategory === 'Health & Wellness' ||
                        selectedCategory === 'campaign'
                      ? 'bg-[#F47D15]'
                      : 'bg-[#008B8B]'
                  }`}
                >
                  <CategoryIcon category={selectedCategory} className="w-4 h-4" />
                </span>
              )}
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#07234B] tracking-tight">
                  {selectedCategory === 'all' || selectedCategory === 'deals'
                    ? 'Explore All Everyday Finds'
                    : selectedCategory === 'campaign'
                    ? customCategoryLabel
                    : selectedCategory}
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-[#64748B] tabular-nums">
                  Showing {filteredCatalog.length} practical{' '}
                  {filteredCatalog.length === 1 ? 'product' : 'products'}
                  {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
                </p>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              {filterTabs.map((tab) => {
                const isSelected = selectedCategory === tab.id;
                const iconColorClass = isSelected
                  ? 'text-white'
                  : tab.id === 'Tech & Gadgets'
                  ? 'text-[#07234B]'
                  : tab.id === 'Health & Wellness' || tab.id === 'campaign'
                  ? 'text-[#F47D15]'
                  : 'text-[#008B8B]';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedCategory(tab.id)}
                    className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#07234B] text-white'
                        : 'bg-white border border-[#E5E7EB] text-[#475569] hover:border-[#008B8B] hover:text-[#07234B]'
                    }`}
                  >
                    {tab.id === 'all' ? (
                      <MultiCategoryMark
                        variant="stacked"
                        tone={isSelected ? 'active' : 'light'}
                        size="xs"
                      />
                    ) : (
                      <CategoryIcon
                        category={tab.id}
                        className={`w-3.5 h-3.5 shrink-0 ${iconColorClass}`}
                      />
                    )}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="mt-8 rounded-lg border border-[#E5E7EB] bg-white p-10 text-center space-y-3">
              <SearchX className="w-10 h-10 text-[#94A3B8] mx-auto" aria-hidden="true" />
              <p className="text-base font-semibold text-[#07234B]">
                No matching products found
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto">
                Try clearing your search filter or switching to All Categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="mt-2 h-10 px-5 rounded-md bg-[#07234B] text-white text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {filteredCatalog.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {/* Storefront COD & Delivery Assurance Strip */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
            {assurances.slice(0, 3).map((item, idx) => {
              const Icon =
                idx === 0 ? Truck : idx === 1 ? ShieldCheck : PackageOpen;
              const colorBox =
                idx === 0
                  ? 'bg-[#F0FDFA] text-[#008B8B]'
                  : idx === 1
                  ? 'bg-[#FFF7ED] text-[#F47D15]'
                  : 'bg-[#EFF6FF] text-[#07234B]';
              return (
                <div key={item.id || idx} className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-lg ${colorBox} flex items-center justify-center shrink-0`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#07234B]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">{item.subtitle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 4 — Horizontal Sliding Customer Reviews Strip */}
        <HomeReviewsMarquee
          overallRating={leadRating.average}
          hasLiveRatings={leadRating.count > 0}
          heading={storefrontContent.reviewsHeading}
        />

        {/* SECTION 5 — Concise Storefront FAQs */}
        <div className="bg-white">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
            <FaqAccordion faqs={storefrontFaqs} />
          </div>
        </div>
      </main>

      <Footer onOpenInfoModal={(type) => setInfoModal(type)} />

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
          productTitle="EaseFinds.pk Store"
          items={cartItems}
          totalPkr={
            cartSubtotalPkr > 0
              ? cartSubtotalPkr + computeCartDeliveryFee(cartItems)
              : 1500
          }
        />
      )}
    </div>
  );
}
