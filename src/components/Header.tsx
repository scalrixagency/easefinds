import {
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { type CategorySelection, useStore } from '../context/StoreContext';
import { CATEGORY_LIST } from '../data/catalog';
import { BRAND_LOGO_SRC, formatPkr, STORE_CONTACT } from '../data/product';
import { PRODUCT_CATEGORIES } from '../types/store';

export function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    selectedCategory,
    setSelectedCategory,
    storefrontContent,
    searchQuery,
    setSearchQuery,
    totalCartCount,
    cartSubtotalPkr,
    setIsCartOpen,
    setInfoModal,
  } = useStore();

  const customCategoryConfig = storefrontContent.spotlight;
  const customCategoryLabel = customCategoryConfig.heading?.trim() || 'New Year Sale';
  const showCustomCategory = customCategoryConfig.enabled;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigateAndFilter = (cat: CategorySelection) => {
    setSelectedCategory(cat);
    setMobileMenuOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(() => {
        (document.getElementById('explore-products') || document.getElementById('catalog-section'))?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else if (cat !== 'all') {
      (document.getElementById('explore-products') || document.getElementById('catalog-section'))?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(() => {
        document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const navItems: Array<{ id: CategorySelection; label: string; isCustom?: boolean }> = [
    { id: 'all', label: 'Home' },
    ...CATEGORY_LIST.map((c) => ({ id: c.id as CategorySelection, label: c.label })),
    ...(showCustomCategory
      ? [{ id: 'campaign' as CategorySelection, label: customCategoryLabel, isCustom: true }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 bg-white shadow-2xs">
      {/* Slim Top Utility Strip (Besa-inspired, clean & restrained) */}
      <div className="hidden md:block border-b border-[#E5E7EB] bg-[#F8FAFC] text-[12px] text-[#475569]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5">
            <a
              href={STORE_CONTACT.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#07234B] hover:text-[#008B8B] font-medium tabular-nums transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
              <span>Order Hotline: {STORE_CONTACT.whatsappNumberDisplay}</span>
            </a>
            <span className="inline-flex items-center gap-1.5 text-[#64748B]">
              <Truck className="w-3.5 h-3.5 text-[#008B8B]" aria-hidden="true" />
              <span>Cash on Delivery · Allow to Open Across Pakistan</span>
            </span>
          </div>

          <div className="flex items-center gap-5">
            <span className="inline-flex items-center gap-1 text-[#07234B] font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-[#008B8B]" aria-hidden="true" />
              <span>Allow to Open Parcel</span>
            </span>
            <button
              type="button"
              onClick={() => setInfoModal('about')}
              className="hover:text-[#07234B] transition-colors cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('contact')}
              className="hover:text-[#07234B] transition-colors cursor-pointer"
            >
              Help &amp; Contact
            </button>
            <Link
              to="/admin/login"
              className="text-[#64748B] hover:text-[#07234B] transition-colors"
            >
              Admin
            </Link>
          </div>
        </div>
      </div>

      {/* Main Search & Cart Header */}
      <div className="border-b border-[#E5E7EB] bg-white">
        <div className="max-w-[1240px] mx-auto px-3 sm:px-6 lg:px-8 py-1.5 md:py-3.5 flex items-center justify-between gap-2 md:gap-6">
          {/* Brand Logo */}
          <Link
            to="/"
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
              setMobileMenuOpen(false);
            }}
            className="flex items-center shrink-0 rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#07234B]"
            aria-label="EaseFinds.pk Home"
          >
            <img
              src={BRAND_LOGO_SRC}
              alt="EaseFinds.pk"
              referrerPolicy="no-referrer"
              className="h-7 sm:h-9 md:h-12 w-auto max-w-[116px] sm:max-w-[148px] md:max-w-none object-contain"
            />
          </Link>

          {/* Besa-Style Category + Search Bar (Desktop & Tablet) */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex flex-1 max-w-2xl items-stretch h-11 rounded-md border border-[#CBD5E1] bg-white overflow-hidden focus-within:border-[#07234B] focus-within:ring-1 focus-within:ring-[#07234B]"
          >
            <select
              aria-label="Filter search by category"
              value={
                selectedCategory === 'deals' ||
                (selectedCategory === 'campaign' && !showCustomCategory)
                  ? 'all'
                  : selectedCategory
              }
              onChange={(e) => setSelectedCategory(e.target.value as CategorySelection)}
              className="h-full px-3.5 bg-[#F8FAFC] border-r border-[#E5E7EB] text-xs font-medium text-[#07234B] focus:outline-none cursor-pointer shrink-0"
            >
              <option value="all">All Categories</option>
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              {showCustomCategory && (
                <option value="campaign">{customCategoryLabel}</option>
              )}
            </select>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search water pump, panda lamp, knee warmer..."
              aria-label="Search products"
              className="flex-1 min-w-0 px-3.5 text-sm text-[#07234B] placeholder:text-[#94A3B8] focus:outline-none bg-transparent"
            />

            <button
              type="submit"
              className="px-5 bg-[#F47D15] hover:bg-[#DC6C0B] text-white text-sm font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>Search</span>
            </button>
          </form>

          {/* Contact (Mobile Quick Link) + Cart Button + Mobile Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setInfoModal('contact')}
              className="md:hidden h-8 px-2 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] text-[11px] font-semibold text-[#07234B] transition-colors cursor-pointer whitespace-nowrap"
            >
              Contact
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Open shopping cart with ${totalCartCount} item${totalCartCount === 1 ? '' : 's'}`}
              className="relative inline-flex items-center gap-2 px-2 py-1.5 md:px-3.5 md:py-2 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#07234B] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B]"
            >
              <span className="relative">
                <ShoppingBag className="w-4 h-4 md:w-5 md:h-5 stroke-[1.85]" aria-hidden="true" />
                <span
                  className={`absolute -top-1.5 -right-1.5 md:-top-2 md:-right-2 inline-flex items-center justify-center min-w-[16px] h-[16px] md:min-w-[18px] md:h-[18px] px-1 text-[10px] font-bold rounded-full tabular-nums ${
                    totalCartCount > 0
                      ? 'bg-[#F47D15] text-white'
                      : 'bg-[#07234B] text-white'
                  }`}
                >
                  {totalCartCount}
                </span>
              </span>
              <span className="hidden sm:flex flex-col items-start leading-tight text-left pl-0.5">
                <span className="text-[11px] font-medium text-[#64748B]">My Cart</span>
                <span className="text-xs font-bold text-[#07234B] tabular-nums">
                  {formatPkr(cartSubtotalPkr)}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-md text-[#07234B] hover:bg-[#F5F6F8] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-3 pb-1.5">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-stretch h-8 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] overflow-hidden focus-within:border-[#07234B] focus-within:bg-white"
          >
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search water pump, panda lamp, knee warmer..."
              aria-label="Search products"
              className="flex-1 min-w-0 px-2.5 text-xs text-[#07234B] placeholder:text-[#94A3B8] focus:outline-none bg-transparent"
            />
            <button
              type="submit"
              aria-label="Search"
              className="px-3 bg-[#F47D15] text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>

      {/* Primary Navy Category Navigation Bar (Besa-inspired) */}
      <nav
        aria-label="Primary Categories"
        className="hidden md:block bg-[#07234B] text-white"
      >
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-between gap-4">
          <ul className="flex items-center gap-1 lg:gap-2 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const isActive =
                location.pathname === '/' && selectedCategory === item.id;
              return (
                <li key={item.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => navigateAndFilter(item.id)}
                    className={`px-3.5 py-2 rounded text-xs lg:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      isActive
                        ? 'bg-[#008B8B] text-white'
                        : item.isCustom
                        ? 'text-[#FDBA74] hover:text-white hover:bg-white/10'
                        : 'text-white/90 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
            <li className="shrink-0">
              <button
                type="button"
                onClick={() => setInfoModal('contact')}
                className="px-3.5 py-2 rounded text-xs lg:text-[13px] font-semibold whitespace-nowrap shrink-0 text-white/90 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Contact
              </button>
            </li>
          </ul>

          <span className="text-xs font-medium text-[#99F6E4] whitespace-nowrap shrink-0">
            Free COD Delivery · All Over Pakistan
          </span>
        </div>
      </nav>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[#E5E7EB] bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const isActive =
              location.pathname === '/' && selectedCategory === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateAndFilter(item.id)}
                className={`w-full text-left px-3 min-h-[42px] flex items-center justify-between text-sm font-medium rounded-md ${
                  isActive
                    ? 'bg-[#07234B] text-white'
                    : 'text-[#07234B] hover:bg-[#F5F6F8]'
                }`}
              >
                <span>{item.label}</span>
              </button>
            );
          })}
          <div className="pt-2 mt-2 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setInfoModal('about');
              }}
              className="px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#07234B]"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setInfoModal('contact');
              }}
              className="px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#07234B]"
            >
              Contact
            </button>
            <Link
              to="/admin/login"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#07234B]"
            >
              Admin
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
