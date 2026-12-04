import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { BRAND_LOGO_SRC } from '../data/product';
import type { ModalInfoType } from '../types/store';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  onOpenInfoModal: (type: Exclude<ModalInfoType, null>) => void;
}

export function Header({
  cartCount,
  onOpenCart,
  onOpenInfoModal,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleAnchorClick = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#E5E7EB]">
      <div className="max-w-[1140px] mx-auto px-3 sm:px-6 lg:px-8 h-14 md:h-[70px] flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
        {/* Zone 1: Brand Logo */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            setMobileMenuOpen(false);
          }}
          className="flex items-center min-w-0 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#07234B] rounded"
          aria-label="EaseFinds.pk Home"
        >
          <img
            src={BRAND_LOGO_SRC}
            alt="EaseFinds.pk"
            referrerPolicy="no-referrer"
            className="h-9 sm:h-11 md:h-12 w-auto max-w-[150px] sm:max-w-none object-contain"
          />
        </a>

        {/* Zone 2: Minimal Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#475569]"
        >
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="hover:text-[#07234B] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleAnchorClick('product-section')}
            className="hover:text-[#07234B] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Shop
          </button>
          <button
            type="button"
            onClick={() => onOpenInfoModal('about')}
            className="hover:text-[#07234B] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            About
          </button>
          <button
            type="button"
            onClick={() => onOpenInfoModal('contact')}
            className="hover:text-[#07234B] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Contact
          </button>
        </nav>

        {/* Zone 3: Cart Action (+ Mobile Menu Toggle) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping cart with ${cartCount} item${cartCount === 1 ? '' : 's'}`}
            className="relative inline-flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium text-[#07234B] hover:bg-[#F5F6F8] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B]"
          >
            <ShoppingBag className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
            <span className="hidden sm:inline">Cart</span>
            <span
              className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-semibold rounded-full tabular-nums ${
                cartCount > 0
                  ? 'bg-[#008B8B] text-white'
                  : 'bg-[#F1F5F9] text-[#475569]'
              }`}
            >
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#07234B] hover:bg-[#F5F6F8] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Clean mobile dropdown menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5E7EB] bg-white px-4 py-3">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-left px-3 min-h-[44px] flex items-center text-sm font-medium text-[#07234B] hover:bg-[#F5F6F8] rounded-md"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleAnchorClick('product-section')}
              className="text-left px-3 min-h-[44px] flex items-center text-sm font-medium text-[#07234B] hover:bg-[#F5F6F8] rounded-md"
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenInfoModal('about');
              }}
              className="text-left px-3 min-h-[44px] flex items-center text-sm font-medium text-[#07234B] hover:bg-[#F5F6F8] rounded-md"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenInfoModal('contact');
              }}
              className="text-left px-3 min-h-[44px] flex items-center text-sm font-medium text-[#07234B] hover:bg-[#F5F6F8] rounded-md"
            >
              Contact
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
