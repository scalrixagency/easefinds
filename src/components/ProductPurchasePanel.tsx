import {
  Banknote,
  Check,
  MessageCircle,
  Minus,
  PackageOpen,
  Plus,
  Star,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { buildWhatsAppOrderUrl, formatPkr, PRODUCT_DATA } from '../data/product';
import type { CartItem, ProductOffer } from '../types/store';

interface ProductPurchasePanelProps {
  title: string;
  tagline: string;
  category?: string;
  inStock?: boolean;
  keyHighlights?: string[];
  offers: ProductOffer[];
  selectedOffer: ProductOffer;
  pieceQuantity: number;
  perPieceBundlePrice: number;
  effectiveItems: CartItem[];
  effectiveLineTotal: number;
  effectiveSavingsPkr: number;
  compareAtSinglePkr?: number | null;
  deliveryFeePkr?: number;
  averageRating: number;
  hasRatings: boolean;
  justAdded: boolean;
  onSelectOffer: (offer: ProductOffer) => void;
  onChangeQuantity: (nextQuantity: number) => void;
  onAddToCart: () => void;
  onBuyNow: () => void;
}

export function ProductPurchasePanel({
  title,
  tagline,
  category,
  inStock = true,
  keyHighlights,
  offers,
  selectedOffer,
  pieceQuantity,
  perPieceBundlePrice,
  effectiveItems,
  effectiveLineTotal,
  effectiveSavingsPkr,
  compareAtSinglePkr,
  deliveryFeePkr = 0,
  averageRating,
  hasRatings,
  justAdded,
  onSelectOffer,
  onChangeQuantity,
  onAddToCart,
  onBuyNow,
}: ProductPurchasePanelProps) {
  const safeDeliveryFee = Math.max(0, Math.round(deliveryFeePkr || 0));
  const whatsappOrderUrl = buildWhatsAppOrderUrl(effectiveItems, undefined, safeDeliveryFee);
  const singleOffer = offers.find((o) => o.id === 'single') || offers[0];
  const bundleOffer = offers.find((o) => o.id === 'bundle-2' || o.pieces === 2);
  const bundleTwoSavings =
    singleOffer && bundleOffer
      ? Math.max(0, singleOffer.pricePkr * 2 - bundleOffer.pricePkr)
      : 200;
  const isPairUnit = Boolean(singleOffer?.label.toLowerCase().includes('pair'));
  const totalPieces = pieceQuantity;
  const unbundledTotal = singleOffer ? singleOffer.pricePkr * totalPieces : effectiveLineTotal;
  const hasValidCompareAt =
    typeof compareAtSinglePkr === 'number' &&
    Number.isFinite(compareAtSinglePkr) &&
    compareAtSinglePkr > 0 &&
    compareAtSinglePkr * totalPieces > effectiveLineTotal;
  const strikeThroughTotal = hasValidCompareAt
    ? compareAtSinglePkr * totalPieces
    : effectiveSavingsPkr > 0 && unbundledTotal > effectiveLineTotal
    ? unbundledTotal
    : null;
  const highlightsToRender =
    keyHighlights && keyHighlights.length > 0 ? keyHighlights.slice(0, 3) : [];

  return (
    <div className="flex flex-col min-w-0 w-full">
      {/* Breadcrumb (desktop >= 768px) */}
      <nav aria-label="Breadcrumb" className="hidden md:block mb-3">
        <ol className="flex items-center flex-wrap gap-1.5 text-xs text-[#64748B]">
          <li className="inline-flex items-center gap-1.5">
            <Link to="/" className="hover:text-[#07234B] transition-colors">
              Home
            </Link>
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="text-[#CBD5E1]">
              /
            </span>
            <Link to="/" className="hover:text-[#07234B] transition-colors">
              {category || 'Daily Essentials'}
            </Link>
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="text-[#CBD5E1]">
              /
            </span>
            <span className="text-[#07234B] font-medium">{title}</span>
          </li>
        </ol>
      </nav>

      {/* Product Title */}
      <h1 className="text-[21px] sm:text-2xl md:text-[32px] leading-[1.18] font-semibold tracking-tight text-[#07234B] text-balance break-words">
        {title}
      </h1>

      {/* Top Rating Indicator (Overall average rating only, no count; scrolls smoothly to #reviews) */}
      <a
        href="#reviews"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('reviews')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }}
        aria-label={`Overall product rating ${hasRatings ? averageRating.toFixed(1) : '0.0'} out of 5. Jump to rating section.`}
        className="mt-1.5 md:mt-2 inline-flex items-center gap-1.5 w-fit rounded-sm text-xs md:text-sm text-[#475569] hover:text-[#07234B] transition-all duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B]"
      >
        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((starIndex) => {
            const fillPercent = hasRatings
              ? Math.max(0, Math.min(100, (averageRating - (starIndex - 1)) * 100))
              : 0;
            return (
              <span key={starIndex} className="relative inline-flex w-3.5 h-3.5 md:w-4 md:h-4">
                <Star className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#CBD5E1]" />
                {fillPercent > 0 && (
                  <span
                    className="absolute inset-0 overflow-hidden"
                    style={{ width: `${fillPercent}%` }}
                  >
                    <Star className="w-3.5 h-3.5 md:w-4 md:h-4 fill-[#F47D15] text-[#F47D15]" />
                  </span>
                )}
              </span>
            );
          })}
        </span>
        <span className="font-semibold text-[#07234B] tabular-nums">
          {hasRatings ? averageRating.toFixed(1) : '0.0'}
        </span>
      </a>

      {/* Short Tagline */}
      <p className="mt-1.5 md:mt-2.5 text-[13px] sm:text-sm md:text-[15px] text-[#475569] leading-snug md:leading-relaxed break-words">
        {tagline}
      </p>

      {/* Price Display (single clear price area) */}
      <div className="mt-2.5 md:mt-4 flex flex-wrap items-baseline gap-2.5 min-w-0">
        <span className="text-[24px] md:text-[30px] font-semibold text-[#07234B] tabular-nums tracking-tight">
          {formatPkr(effectiveLineTotal)}
        </span>
        {strikeThroughTotal !== null && (
          <span className="text-sm md:text-base text-[#94A3B8] line-through tabular-nums">
            {formatPkr(strikeThroughTotal)}
          </span>
        )}
        {effectiveSavingsPkr > 0 && (
          <span className="text-xs font-semibold text-[#F47D15] tabular-nums">
            Save Rs. {effectiveSavingsPkr.toLocaleString('en-PK')}
          </span>
        )}
      </div>

      {/* 3 Concise Key Benefits / Details visible immediately above the fold */}
      {highlightsToRender.length > 0 && (
        <ul
          aria-label="Key product highlights"
          className="mt-2.5 md:mt-4 flex flex-col gap-1 text-xs md:text-[13px] text-[#334155] min-w-0"
        >
          {highlightsToRender.map((highlight, idx) => (
            <li key={`${highlight}-${idx}`} className="flex items-start gap-1.5 min-w-0">
              <Check className="w-3.5 h-3.5 text-[#008B8B] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="min-w-0 break-words">{highlight}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="my-3 md:my-5 border-t border-[#E5E7EB]" />

      {/* Offer Selector */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 mb-2">
          <span className="text-xs md:text-sm font-medium text-[#07234B]">
            Select Package
          </span>
          {offers.some((o) => Boolean(o.savingsNote)) && bundleTwoSavings > 0 && (
            <span className="text-[11px] md:text-xs font-medium text-[#F47D15] break-words">
              Bundle &amp; Save {formatPkr(bundleTwoSavings)} on 2 Pcs
            </span>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="Select product offer"
          className="grid grid-cols-2 gap-2 md:gap-3"
        >
          {offers.map((offer) => {
            const isSelected = offer.id === selectedOffer.id;
            const isBundle = offer.id === 'bundle-2' || offer.pieces === 2;

            return (
              <button
                key={offer.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectOffer(offer)}
                className={`min-w-0 flex items-center justify-between px-2.5 sm:px-3.5 md:px-4 py-2.5 md:py-3 min-h-[56px] rounded-md border text-left transition-all duration-150 active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B] ${
                  isSelected
                    ? 'border-[#07234B] bg-[#F8FAFC] ring-1 ring-[#07234B] shadow-xs'
                    : 'border-[#E5E7EB] bg-white hover:border-[#008B8B] hover:shadow-2xs'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <span className="block text-xs md:text-sm font-semibold text-[#07234B] tabular-nums leading-snug break-words">
                    {isBundle
                      ? `${isPairUnit ? 'Buy 2 Pairs' : 'Buy 2 Pcs'} — ${formatPkr(offer.pricePkr)}`
                      : `${offer.label} — ${formatPkr(offer.pricePkr)}`}
                  </span>
                  {offer.savingsNote ? (
                    <span className="block mt-0.5 text-[11px] md:text-xs font-semibold text-[#F47D15] break-words">
                      {offer.savingsNote}
                    </span>
                  ) : (
                    <span className="block mt-0.5 text-[11px] md:text-xs text-[#64748B] break-words">
                      Standard unit
                    </span>
                  )}
                </div>

                <span
                  aria-hidden="true"
                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ml-1.5 md:ml-2 transition-colors ${
                    isSelected
                      ? 'border-[#008B8B] bg-[#008B8B]'
                      : 'border-[#CBD5E1] bg-white'
                  }`}
                >
                  {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quantity & Prominent Order Actions */}
      <div className="mt-3.5 md:mt-6 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-1.5 md:mb-2">
          <label
            htmlFor="product-quantity-input"
            className="text-xs md:text-sm font-medium text-[#07234B]"
          >
            Quantity
          </label>
          <span className="text-xs text-[#64748B] tabular-nums">
            {totalPieces === 1
              ? isPairUnit
                ? '1 pair'
                : '1 piece'
              : `${totalPieces} ${isPairUnit ? 'pairs' : 'pieces'} (${formatPkr(perPieceBundlePrice)}/${isPairUnit ? 'pair' : 'pc'})`}
          </span>
        </div>

        {/* Primary Row: Per-Piece Quantity Stepper + Prominent Order Now Button */}
        <div className="flex items-stretch gap-2 md:gap-3 min-w-0">
          {/* Quantity Stepper */}
          <div className="inline-flex items-center justify-between border border-[#D1D5DB] rounded-md bg-white h-11 md:h-12 px-0.5 md:px-1 w-[104px] md:w-[128px] shrink-0 transition-colors focus-within:border-[#07234B]">
            <button
              type="button"
              onClick={() => onChangeQuantity(Math.max(1, pieceQuantity - 1))}
              disabled={pieceQuantity <= 1}
              aria-label="Decrease quantity"
              className="w-9 md:w-10 h-10 md:h-11 flex items-center justify-center text-[#07234B] rounded hover:bg-[#F5F6F8] active:scale-95 disabled:opacity-40 disabled:pointer-events-none transition-all duration-150 cursor-pointer"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              id="product-quantity-input"
              type="number"
              min={1}
              max={20}
              value={pieceQuantity}
              onChange={(e) => {
                const parsed = parseInt(e.target.value, 10);
                if (!Number.isNaN(parsed)) {
                  onChangeQuantity(Math.max(1, Math.min(20, parsed)));
                }
              }}
              aria-label="Quantity in pieces"
              className="w-7 md:w-9 text-center text-base md:text-sm font-semibold text-[#07234B] tabular-nums bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button
              type="button"
              onClick={() => onChangeQuantity(Math.min(20, pieceQuantity + 1))}
              disabled={pieceQuantity >= 20}
              aria-label="Increase quantity"
              className="w-9 md:w-10 h-10 md:h-11 flex items-center justify-center text-[#07234B] rounded hover:bg-[#F5F6F8] active:scale-95 disabled:opacity-40 disabled:pointer-events-none transition-all duration-150 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Prominent Order Now Button */}
          <button
            type="button"
            disabled={!inStock}
            onClick={onBuyNow}
            aria-label={`Order Now for ${formatPkr(effectiveLineTotal)}`}
            className="min-w-0 flex-1 min-h-[44px] md:min-h-[48px] px-3 md:px-6 rounded-md bg-[#07234B] hover:bg-[#051A38] disabled:bg-[#CBD5E1] disabled:cursor-not-allowed active:scale-[0.985] shadow-xs hover:shadow-sm text-white text-sm md:text-[15px] font-semibold transition-all duration-150 inline-flex items-center justify-center gap-1.5 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B]"
          >
            <span>{inStock ? 'Order Now' : 'Out of Stock'}</span>
            {inStock && (
              <span className="hidden min-[380px]:inline text-white/90 font-medium tabular-nums">
                · {formatPkr(effectiveLineTotal)}
              </span>
            )}
          </button>
        </div>

        {/* Secondary Row: Add to Cart + WhatsApp Button */}
        <div className="mt-2.5 flex flex-col sm:flex-row items-stretch gap-2 md:gap-3 min-w-0">
          <button
            type="button"
            disabled={!inStock}
            onClick={onAddToCart}
            className="inline-flex min-w-0 flex-1 min-h-[44px] px-4 rounded-md border border-[#008B8B] bg-white text-[#007474] hover:bg-[#008B8B]/5 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.985] text-sm font-semibold transition-all duration-150 items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008B8B]"
          >
            {justAdded ? (
              <>
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Added to Cart</span>
              </>
            ) : (
              <span>{inStock ? 'Add to Cart' : 'Currently Unavailable'}</span>
            )}
          </button>

          <a
            href={whatsappOrderUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Order ${totalPieces} ${totalPieces === 1 ? 'piece' : 'pieces'} on WhatsApp`}
            className="w-full sm:w-auto sm:shrink-0 min-h-[44px] px-3 md:px-4 rounded-md border border-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] active:scale-[0.985] text-[#166534] text-xs md:text-sm font-semibold transition-all duration-150 inline-flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Order on WhatsApp</span>
          </a>
        </div>
      </div>

      {/* Consolidated Delivery & Trust Details */}
      <ul
        aria-label="Delivery and payment benefits"
        className="mt-4 md:mt-5 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 flex flex-col gap-2.5 text-xs md:text-[13px] text-[#475569] min-w-0 shadow-2xs"
      >
        <li className="flex items-start gap-2.5 min-w-0">
          <Truck className="w-4 h-4 text-[#008B8B] shrink-0 mt-0.5" aria-hidden="true" />
          <span className="min-w-0 flex-1 leading-snug break-words">
            <strong className="font-semibold text-[#07234B]">
              {safeDeliveryFee > 0
                ? `Delivery: ${formatPkr(safeDeliveryFee)}`
                : 'Free Delivery'}
            </strong>
            {' — '}
            <span className="text-[#64748B]">
              {safeDeliveryFee > 0
                ? 'Flat shipping charge added once per order at checkout'
                : 'Free shipping across serviceable cities in Pakistan'}
            </span>
          </span>
        </li>
        <li className="flex items-start gap-2.5 min-w-0">
          <Banknote className="w-4 h-4 text-[#008B8B] shrink-0 mt-0.5" aria-hidden="true" />
          <span className="min-w-0 flex-1 leading-snug break-words">
            <strong className="font-semibold text-[#07234B]">
              {PRODUCT_DATA.paymentLabel}
            </strong>
            {' — '}
            <span className="text-[#64748B]">{PRODUCT_DATA.paymentNote}</span>
          </span>
        </li>
        <li className="flex items-start gap-2.5 min-w-0">
          <PackageOpen className="w-4 h-4 text-[#008B8B] shrink-0 mt-0.5" aria-hidden="true" />
          <span className="min-w-0 flex-1 leading-snug break-words">
            <strong className="font-semibold text-[#07234B]">Allow to Open</strong>
            {' — '}
            <span className="text-[#64748B]">
              Open and check your parcel before paying
            </span>
          </span>
        </li>
      </ul>
    </div>
  );
}
