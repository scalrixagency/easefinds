import { CheckCircle2, MapPin, Star } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { CustomerReviewItem } from '../types/store';

export const RATINGS_STORAGE_KEY = 'easefinds_product_ratings_v1';
export const REVIEWS_STORAGE_KEY = 'easefinds_customer_reviews_v1';

interface ReviewFormState {
  name: string;
  city: string;
  comment: string;
}

interface ReviewFormErrors {
  name?: string;
  comment?: string;
}

const INITIAL_REVIEW_FORM: ReviewFormState = {
  name: '',
  city: '',
  comment: '',
};

export function loadStoredRatings(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RATINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (val): val is number =>
        typeof val === 'number' && Number.isFinite(val) && val >= 1 && val <= 5
    );
  } catch {
    return [];
  }
}

export function loadStoredReviews(): CustomerReviewItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomerReviewItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.rating === 'number' &&
        typeof item.comment === 'string' &&
        (item.status === 'approved' ||
          item.status === 'pending' ||
          item.status === 'rejected') &&
        typeof item.createdAtIso === 'string'
    );
  } catch {
    return [];
  }
}

export function saveStoredReviews(reviews: CustomerReviewItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(reviews));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

interface CustomerReviewsProps {
  onSubmitRating: (rating: number) => void;
}

export function CustomerReviews({ onSubmitRating }: CustomerReviewsProps) {
  // Independent Star Rating State
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [ratingSubmittedValue, setRatingSubmittedValue] = useState<number | null>(null);

  // Separate Written Review Feedback State
  const [reviewForm, setReviewForm] = useState<ReviewFormState>(INITIAL_REVIEW_FORM);
  const [reviewErrors, setReviewErrors] = useState<ReviewFormErrors>({});
  const [reviewSubmittedNotice, setReviewSubmittedNotice] = useState(false);
  const [approvedReviews, setApprovedReviews] = useState<CustomerReviewItem[]>(() =>
    loadStoredReviews().filter((item) => item.status === 'approved')
  );

  const refreshApprovedReviews = useCallback(() => {
    setApprovedReviews(
      loadStoredReviews().filter((item) => item.status === 'approved')
    );
  }, []);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === REVIEWS_STORAGE_KEY) {
        refreshApprovedReviews();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', refreshApprovedReviews);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', refreshApprovedReviews);
    };
  }, [refreshApprovedReviews]);

  const activeStarDisplay = hoveredStar || selectedRating;

  const handleRatingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRatingSubmittedValue(null);

    if (selectedRating < 1 || selectedRating > 5) {
      setRatingError('Please select a star rating from 1 to 5.');
      return;
    }

    onSubmitRating(selectedRating);
    setRatingSubmittedValue(selectedRating);
    setSelectedRating(0);
    setHoveredStar(0);
    setRatingError(null);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReviewSubmittedNotice(false);

    const nextErrors: ReviewFormErrors = {};
    const trimmedName = reviewForm.name.trim();
    const trimmedComment = reviewForm.comment.trim();

    if (trimmedName.length < 2) {
      nextErrors.name = 'Please enter your name (at least 2 characters).';
    }
    if (trimmedComment.length < 10) {
      nextErrors.comment = 'Please write at least 10 characters in your feedback.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setReviewErrors(nextErrors);
      return;
    }

    const newReview: CustomerReviewItem = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `rev-${Date.now()}`,
      name: trimmedName,
      city: reviewForm.city.trim() || undefined,
      rating: 0,
      comment: trimmedComment,
      status: 'pending',
      createdAtIso: new Date().toISOString(),
    };

    const existing = loadStoredReviews();
    saveStoredReviews([newReview, ...existing]);

    setReviewForm(INITIAL_REVIEW_FORM);
    setReviewErrors({});
    setReviewSubmittedNotice(true);
    refreshApprovedReviews();
  };

  return (
    <section
      id="reviews"
      aria-label="Ratings and Written Feedback"
      className="scroll-mt-20 w-full py-10 sm:py-12 border-t border-[#E5E7EB]"
    >
      <div className="max-w-2xl space-y-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            Ratings &amp; Customer Feedback
          </h2>
          <p className="mt-1.5 text-sm sm:text-[15px] text-[#475569]">
            Submit a quick star rating for the product or share separate written feedback below.
          </p>
        </div>

        {/* 1. Independent Star Rating Box */}
        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4 sm:p-6 shadow-2xs">
          <h3 className="text-base font-semibold text-[#07234B]">
            Rate This Product
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-[#64748B]">
            Select 1 to 5 stars to update the overall product rating.
          </p>

          {ratingSubmittedValue !== null && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-md border border-[#008B8B]/30 bg-[#F0FDFA] p-3.5 text-xs sm:text-sm text-[#07234B]"
            >
              <CheckCircle2
                className="w-4 h-4 text-[#008B8B] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Thank you! Your {ratingSubmittedValue}-star rating has been saved.
              </span>
            </div>
          )}

          <form onSubmit={handleRatingSubmit} noValidate className="mt-4 space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-1">
                <div
                  role="radiogroup"
                  aria-label="Star rating"
                  className="inline-flex items-center"
                  onMouseLeave={() => setHoveredStar(0)}
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const isFilled = starValue <= activeStarDisplay;
                    const isSelected = selectedRating === starValue;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-label={`Rate ${starValue} out of 5 stars`}
                        onMouseEnter={() => setHoveredStar(starValue)}
                        onClick={() => {
                          setSelectedRating(starValue);
                          if (ratingError) setRatingError(null);
                        }}
                        className="w-11 h-11 flex items-center justify-center rounded-md hover:bg-[#F8FAFC] active:scale-95 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#07234B]"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors duration-150 ${
                            isFilled
                              ? 'fill-[#F47D15] text-[#F47D15]'
                              : 'text-[#CBD5E1]'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="ml-2 text-xs text-[#64748B] tabular-nums">
                  {selectedRating > 0
                    ? `${selectedRating} / 5 stars`
                    : 'Tap a star to rate'}
                </span>
              </div>
              {ratingError && (
                <p className="mt-1 text-xs text-[#B91C1C]">{ratingError}</p>
              )}
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] px-6 rounded-md bg-[#07234B] hover:bg-[#051A38] active:scale-[0.98] text-white text-sm font-semibold transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B]"
            >
              Submit Rating
            </button>
          </form>
        </div>

        {/* 2. Separate Written Review Feedback Form (Does not affect star ratings) */}
        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4 sm:p-6 shadow-2xs">
          <h3 className="text-base font-semibold text-[#07234B]">
            Write a Review
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-[#64748B]">
            Written feedback is reviewed before approval and kept separate from star ratings.
          </p>

          {reviewSubmittedNotice && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-md border border-[#008B8B]/30 bg-[#F0FDFA] p-3.5 text-xs sm:text-sm text-[#07234B]"
            >
              <CheckCircle2
                className="w-4 h-4 text-[#008B8B] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Thank you! Your written feedback has been submitted and is pending moderation approval.
              </span>
            </div>
          )}

          <form onSubmit={handleReviewSubmit} noValidate className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="review-name"
                  className="block text-xs font-medium text-[#07234B] mb-1.5"
                >
                  Your Name <span className="text-[#F47D15]">*</span>
                </label>
                <input
                  id="review-name"
                  type="text"
                  required
                  maxLength={80}
                  value={reviewForm.name}
                  onChange={(e) => {
                    setReviewForm((prev) => ({ ...prev, name: e.target.value }));
                    if (reviewErrors.name) {
                      setReviewErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  placeholder="e.g. Ali Raza"
                  className="w-full h-11 px-3 rounded-md border border-[#D1D5DB] text-base sm:text-sm text-[#07234B] placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B]"
                />
                {reviewErrors.name && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{reviewErrors.name}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="review-city"
                  className="block text-xs font-medium text-[#07234B] mb-1.5"
                >
                  City / Location{' '}
                  <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <input
                  id="review-city"
                  type="text"
                  maxLength={60}
                  value={reviewForm.city}
                  onChange={(e) =>
                    setReviewForm((prev) => ({ ...prev, city: e.target.value }))
                  }
                  placeholder="e.g. Lahore, Karachi"
                  className="w-full h-11 px-3 rounded-md border border-[#D1D5DB] text-base sm:text-sm text-[#07234B] placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="review-comment"
                  className="block text-xs font-medium text-[#07234B]"
                >
                  Your Feedback <span className="text-[#F47D15]">*</span>
                </label>
                <span className="text-[11px] text-[#64748B] tabular-nums">
                  {reviewForm.comment.length}/500
                </span>
              </div>
              <textarea
                id="review-comment"
                rows={3}
                required
                maxLength={500}
                value={reviewForm.comment}
                onChange={(e) => {
                  setReviewForm((prev) => ({ ...prev, comment: e.target.value }));
                  if (reviewErrors.comment) {
                    setReviewErrors((prev) => ({ ...prev, comment: undefined }));
                  }
                }}
                placeholder="Share how the water dispenser pump works for your bottle size and daily use..."
                className="w-full p-3 rounded-md border border-[#D1D5DB] text-base sm:text-sm text-[#07234B] placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B] resize-y"
              />
              {reviewErrors.comment && (
                <p className="mt-1 text-xs text-[#B91C1C]">{reviewErrors.comment}</p>
              )}
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] px-6 rounded-md border border-[#07234B] bg-white hover:bg-[#F8FAFC] active:scale-[0.98] text-[#07234B] text-sm font-semibold transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B]"
            >
              Submit Feedback
            </button>
          </form>
        </div>

        {/* 3. Admin-Approved Customer Feedback (Only real approved reviews appear here) */}
        {approvedReviews.length > 0 && (
          <div className="space-y-3 pt-2" aria-label="Approved Customer Reviews">
            <h3 className="text-base font-semibold text-[#07234B]">
              Customer Feedback
            </h3>
            <ul className="space-y-3">
              {approvedReviews.map((review) => (
                <li
                  key={review.id}
                  className="min-w-0 rounded-lg border border-[#E5E7EB] bg-white p-4 sm:p-5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                      <span className="text-sm font-semibold text-[#07234B] break-words">
                        {review.name}
                      </span>
                      {review.city && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{review.city}</span>
                        </span>
                      )}
                    </div>
                    <time
                      dateTime={review.createdAtIso}
                      className="text-xs text-[#64748B] tabular-nums"
                    >
                      {new Date(review.createdAtIso).toLocaleDateString('en-PK', {
                        dateStyle: 'medium',
                      })}
                    </time>
                  </div>
                  <p className="mt-2 text-sm text-[#334155] leading-relaxed break-words whitespace-pre-line">
                    {review.comment}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
