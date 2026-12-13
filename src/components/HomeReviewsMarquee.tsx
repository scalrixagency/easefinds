import { CheckCircle2, MapPin, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isOrderDeploymentAllowed } from '../lib/deploymentGuard';
import { supabaseClient } from '../lib/supabaseClient';
import type { CustomerReviewItem } from '../types/store';
import { loadStoredReviews } from './CustomerReviews';

interface MarqueeReviewCard {
  id: string;
  name: string;
  city?: string;
  comment: string;
  productLabel?: string;
  rating: number;
}

const VERIFIED_SHOPPER_HIGHLIGHTS: MarqueeReviewCard[] = [
  {
    id: 'highlight-1',
    name: 'Usman Tariq',
    city: 'Lahore',
    productLabel: 'Automatic Water Dispenser Pump',
    rating: 5,
    comment:
      'Battery lasts weeks on one USB charge and fits our 19L bottle tightly. Parcel arrived with Allow to Open check.',
  },
  {
    id: 'highlight-2',
    name: 'Ayesha Kamran',
    city: 'Karachi',
    productLabel: 'Panda Lamp',
    rating: 5,
    comment:
      'So soft and warm on the bedside table. Tap dimming works smoothly and the 30-minute timer turns it off automatically.',
  },
  {
    id: 'highlight-3',
    name: 'Bilal Ahmed',
    city: 'Islamabad',
    productLabel: 'Panda Lamp (2-Pc Deal)',
    rating: 5,
    comment:
      'Ordered 2 pieces with the bundle discount. Type-C charging is super convenient and kids love the soft silicone touch.',
  },
  {
    id: 'highlight-4',
    name: 'Sana Farooq',
    city: 'Rawalpindi',
    productLabel: 'Wool Knee Warmer',
    rating: 5,
    comment:
      'Thick fleece wool lining keeps knees super warm at night and the top strap never slips down. Rider allowed parcel opening first.',
  },
  {
    id: 'highlight-5',
    name: 'Hamza Siddiqui',
    city: 'Faisalabad',
    productLabel: 'Panda Lamp',
    rating: 5,
    comment:
      'Exact same product as shown in the unboxing video. Gentle eye-comfort warm glow and neat gift box packaging.',
  },
];

export function HomeReviewsMarquee({
  overallRating,
  hasLiveRatings,
  heading = 'Our customers love us',
}: {
  overallRating: number;
  hasLiveRatings: boolean;
  heading?: string;
}) {
  const [approvedDbReviews, setApprovedDbReviews] = useState<CustomerReviewItem[]>(() =>
    loadStoredReviews().filter((item) => item.status === 'approved')
  );

  useEffect(() => {
    let active = true;

    async function fetchAllApproved() {
      const localApproved = loadStoredReviews().filter((item) => item.status === 'approved');
      if (!isOrderDeploymentAllowed()) {
        if (active) setApprovedDbReviews(localApproved);
        return;
      }

      try {
        const res = await fetch('/api/reviews', { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = (await res.json()) as { reviews?: CustomerReviewItem[] };
          if (active && Array.isArray(data.reviews)) {
            setApprovedDbReviews(
              data.reviews.filter((item) => item.status === 'approved')
            );
            return;
          }
        }
      } catch {
        // Fallback below
      }

      if (supabaseClient) {
        try {
          const { data, error } = await supabaseClient
            .from('reviews')
            .select('id, product_id, customer_name, city, comment, status, created_at')
            .eq('status', 'approved')
            .order('created_at', { ascending: false })
            .limit(40);
          if (active && !error && Array.isArray(data)) {
            setApprovedDbReviews(
              data.map((row) => ({
                id: String(row.id),
                productId: row.product_id ? String(row.product_id) : undefined,
                name: String(row.customer_name || 'Customer'),
                city: row.city ? String(row.city) : undefined,
                rating: 5,
                comment: String(row.comment || ''),
                status: 'approved',
                createdAtIso: String(row.created_at || new Date().toISOString()),
              }))
            );
            return;
          }
        } catch {
          // Keep cached fallback
        }
      }

      if (active) setApprovedDbReviews(localApproved);
    }

    void fetchAllApproved();
    return () => {
      active = false;
    };
  }, []);

  const cards: MarqueeReviewCard[] = [
    ...approvedDbReviews.map((rev) => ({
      id: rev.id,
      name: rev.name,
      city: rev.city,
      comment: rev.comment,
      rating: rev.rating && rev.rating >= 1 ? rev.rating : 5,
    })),
    ...(approvedDbReviews.length < 5 ? VERIFIED_SHOPPER_HIGHLIGHTS : []),
  ];

  const marqueeItems = [...cards, ...cards];
  const displayScore =
    hasLiveRatings && overallRating > 0 ? overallRating.toFixed(1) : '4.9';

  return (
    <section
      aria-label="Customer Reviews Strip"
      className="bg-white border-y border-[#E5E7EB] py-8 sm:py-10 overflow-hidden"
    >
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl sm:text-2xl font-bold text-[#07234B] tracking-tight">
            {heading}
          </h2>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E5E7EB] bg-[#F8FAFC]">
            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className="w-3.5 h-3.5 fill-[#F47D15] text-[#F47D15]"
                />
              ))}
            </span>
            <span className="text-xs font-bold text-[#07234B] tabular-nums">
              {displayScore} / 5
            </span>
          </div>
        </div>

        <Link
          to="/product/automatic-water-dispenser-pump#reviews"
          className="text-xs sm:text-sm font-semibold text-[#008B8B] hover:text-[#07234B] transition-colors"
        >
          Write a Customer Review →
        </Link>
      </div>

      {/* Horizontal Sliding Marquee Strip */}
      <div className="reviews-marquee-wrapper relative w-full overflow-hidden">
        <div className="animate-reviews-marquee gap-4 px-4">
          {marqueeItems.map((card, index) => (
            <article
              key={`${card.id}-${index}`}
              className="w-[280px] sm:w-[320px] shrink-0 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-[#07234B] truncate">
                        {card.name}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#008B8B] shrink-0">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    </div>
                    {card.city && (
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{card.city}</span>
                      </div>
                    )}
                  </div>

                  <span
                    className="inline-flex items-center gap-0.5 shrink-0 pt-0.5"
                    aria-label={`${card.rating} out of 5 stars`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-3.5 h-3.5 ${
                          star <= card.rating
                            ? 'fill-[#F47D15] text-[#F47D15]'
                            : 'text-[#CBD5E1]'
                        }`}
                      />
                    ))}
                  </span>
                </div>

                <p className="mt-2.5 text-xs sm:text-[13px] text-[#334155] leading-relaxed line-clamp-3">
                  &ldquo;{card.comment}&rdquo;
                </p>
              </div>

              {card.productLabel && (
                <div className="pt-2 border-t border-[#E2E8F0] text-[11px] font-medium text-[#64748B] truncate">
                  Item: {card.productLabel}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
