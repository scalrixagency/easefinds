import { Check, ShoppingBag, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { getPerPieceBundlePrice, getProductDeliveryFee } from '../data/catalog';
import { formatPkr } from '../data/product';
import type { LiveProductRecord } from '../types/store';
import { ProductMediaImage } from './ProductMediaImage';

interface ProductCardProps {
  product: LiveProductRecord;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addProductToCart, getProductRating } = useStore();
  const [justAdded, setJustAdded] = useState(false);

  const rating = getProductRating(product.id);
  const firstImage =
    product.images.find((m) => m.mediaType !== 'video') || product.images[0];
  const compareAt =
    product.compare_at_single_pkr && product.compare_at_single_pkr > product.price_single_pkr
      ? product.compare_at_single_pkr
      : null;
  const discountPct = compareAt
    ? Math.round(((compareAt - product.price_single_pkr) / compareAt) * 100)
    : 0;
  const bundlePerPiece = getPerPieceBundlePrice(product);
  const deliveryFeePkr = getProductDeliveryFee(product);
  const isOutOfStock = product.in_stock === false;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    addProductToCart(product, 1, true);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  // Single subtle merchandising label (no badge spam)
  const tagText = isOutOfStock
    ? 'Out of Stock'
    : discountPct >= 5
    ? `-${discountPct}%`
    : product.is_featured
    ? 'Featured'
    : null;

  return (
    <article className="group flex flex-col rounded-lg border border-[#E5E7EB] bg-white overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Product Visual Stage (~68% of card focus, neutral clean backdrop) */}
      <Link
        to={`/product/${product.slug}`}
        className="relative aspect-[4/3] w-full bg-[#F8FAFC] border-b border-[#F1F5F9] overflow-hidden flex items-center justify-center p-3"
      >
        <ProductMediaImage
          src={firstImage?.src || `art:${product.slug}`}
          alt={firstImage?.alt || product.title}
          slug={product.slug}
          className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {tagText && (
          <span
            className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded text-[11px] font-semibold tracking-tight tabular-nums ${
              isOutOfStock
                ? 'bg-[#334155] text-white'
                : discountPct >= 5
                ? 'bg-[#F47D15] text-white'
                : 'bg-[#07234B] text-white'
            }`}
          >
            {tagText}
          </span>
        )}
      </Link>

      {/* Clean Uniform Metadata */}
      <div className="flex-1 flex flex-col p-3.5 sm:p-4">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#008B8B]">
          {product.category || 'Daily Essentials'}
        </span>

        <Link
          to={`/product/${product.slug}`}
          className="mt-1 text-sm sm:text-[15px] font-semibold text-[#07234B] leading-snug line-clamp-2 hover:text-[#008B8B] transition-colors min-h-[40px]"
        >
          {product.title}
        </Link>

        {/* Star Rating Row */}
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`w-3.5 h-3.5 ${
                  rating.count > 0 && star <= Math.round(rating.average)
                    ? 'fill-[#F47D15] text-[#F47D15]'
                    : 'text-[#CBD5E1]'
                }`}
              />
            ))}
          </span>
          <span className="tabular-nums font-medium text-[#475569]">
            {rating.count > 0 ? rating.average.toFixed(1) : 'New'}
          </span>
        </div>

        {/* PKR Pricing + Bundle Cue */}
        <div className="mt-2.5 pt-2.5 border-t border-[#F1F5F9] flex flex-col gap-0.5">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-base sm:text-[17px] font-bold text-[#07234B] tabular-nums">
              {formatPkr(product.price_single_pkr)}
            </span>
            {compareAt && (
              <span className="text-xs text-[#94A3B8] line-through tabular-nums">
                {formatPkr(compareAt)}
              </span>
            )}
          </div>
          {bundlePerPiece < product.price_single_pkr && (
            <span className="text-[11px] font-medium text-[#008B8B] tabular-nums">
              2+ Pcs: {formatPkr(bundlePerPiece)}/pc
            </span>
          )}
          <span
            className={`text-[11px] font-medium tabular-nums ${
              deliveryFeePkr > 0 ? 'text-[#64748B]' : 'text-[#008B8B]'
            }`}
          >
            {deliveryFeePkr > 0
              ? `Delivery: ${formatPkr(deliveryFeePkr)}`
              : 'Free Delivery'}
          </span>
        </div>

        {/* Actions */}
        <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleQuickAdd}
            className="w-full sm:flex-1 min-h-[42px] sm:min-h-[38px] px-3 rounded-md bg-[#07234B] hover:bg-[#051A38] disabled:bg-[#CBD5E1] disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isOutOfStock ? 'Unavailable' : 'Add to Cart'}</span>
              </>
            )}
          </button>

          <Link
            to={`/product/${product.slug}`}
            className="w-full sm:w-auto min-h-[38px] px-3 rounded-md border border-[#D1D5DB] hover:border-[#07234B] text-[#07234B] text-xs font-semibold inline-flex items-center justify-center transition-colors shrink-0"
          >
            View
          </Link>
        </div>
      </div>
    </article>
  );
}
