import {
  AlertCircle,
  Check,
  CheckCircle2,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabaseClient } from '../../lib/supabaseClient';
import type { CustomerReviewItem } from '../../types/store';
import { adminFetch } from '../api';

type ReviewStatusFilter = 'all' | 'pending' | 'approved' | 'rejected';

interface ReviewDbRow {
  id: string;
  product_id: string | null;
  customer_name: string;
  city?: string | null;
  comment: string;
  status: CustomerReviewItem['status'];
  created_at: string;
}

function mapSupabaseReviewRow(row: ReviewDbRow): CustomerReviewItem {
  return {
    id: row.id,
    name: row.customer_name,
    city: row.city?.trim() || undefined,
    rating: 0,
    comment: row.comment,
    status: row.status,
    createdAtIso: row.created_at,
  };
}

async function fetchReviewsDirectFromSupabase(): Promise<CustomerReviewItem[]> {
  if (!supabaseClient) {
    throw new Error('Supabase client is not configured.');
  }

  const { data, error } = await supabaseClient
    .from('reviews')
    .select('id, product_id, customer_name, city, comment, status, created_at')
    .order('created_at', { ascending: false })
    .limit(300);

  if (error) {
    throw new Error(error.message || 'Failed to load reviews.');
  }

  return ((data || []) as ReviewDbRow[]).map(mapSupabaseReviewRow);
}

function ReviewStatusBadge({ status }: { status: CustomerReviewItem['status'] }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#008B8B]/10 text-[#007474]">
        Approved
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-[#B91C1C]">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F47D15]/10 text-[#C25E00]">
      Pending
    </span>
  );
}

export function ReviewsView() {
  const [reviews, setReviews] = useState<CustomerReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>('all');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const reloadReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      try {
        const res = await adminFetch<{ reviews: CustomerReviewItem[] }>('/api/admin/reviews');
        setReviews(res.reviews || []);
      } catch (apiErr) {
        const msg = apiErr instanceof Error ? apiErr.message : '';
        if (msg.startsWith('Unexpected server response') || msg.includes('Failed to fetch')) {
          const direct = await fetchReviewsDirectFromSupabase();
          setReviews(direct);
        } else {
          throw apiErr;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadReviews();
  }, [reloadReviews]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const rev of reviews) {
      if (rev.status === 'approved') approved += 1;
      else if (rev.status === 'rejected') rejected += 1;
      else pending += 1;
    }
    return {
      total: reviews.length,
      pending,
      approved,
      rejected,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return reviews.filter((rev) => {
      if (statusFilter !== 'all' && rev.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rev.name.toLowerCase().includes(q) ||
        (rev.city || '').toLowerCase().includes(q) ||
        rev.comment.toLowerCase().includes(q)
      );
    });
  }, [reviews, searchQ, statusFilter]);

  const handleUpdateStatus = async (
    id: string,
    nextStatus: CustomerReviewItem['status']
  ) => {
    setUpdatingId(id);
    setError(null);
    setStatusMessage(null);
    try {
      let updatedReview: CustomerReviewItem | null = null;
      try {
        const res = await adminFetch<{ review: CustomerReviewItem }>(
          `/api/admin/reviews/${id}/status`,
          {
            method: 'PATCH',
            body: JSON.stringify({ status: nextStatus }),
          }
        );
        updatedReview = res.review;
      } catch (apiErr) {
        const msg = apiErr instanceof Error ? apiErr.message : '';
        if (
          (msg.startsWith('Unexpected server response') || msg.includes('Failed to fetch')) &&
          supabaseClient
        ) {
          const { data, error: sbErr } = await supabaseClient
            .from('reviews')
            .update({ status: nextStatus, updated_at: new Date().toISOString() })
            .eq('id', id)
            .select('id, product_id, customer_name, city, comment, status, created_at')
            .single();
          if (sbErr) throw new Error(sbErr.message);
          updatedReview = mapSupabaseReviewRow(data as ReviewDbRow);
        } else {
          throw apiErr;
        }
      }

      if (updatedReview) {
        setReviews((prev) =>
          prev.map((rev) => (rev.id === id ? updatedReview! : rev))
        );
        setConfirmDeleteId(null);

        if (nextStatus === 'approved') {
          setStatusMessage(
            `Review by ${updatedReview.name || 'customer'} approved and published on the storefront.`
          );
        } else if (nextStatus === 'rejected') {
          setStatusMessage(
            `Review by ${updatedReview.name || 'customer'} marked as rejected and hidden from the storefront.`
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update review status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const target = reviews.find((r) => r.id === id);
    setUpdatingId(id);
    setError(null);
    setStatusMessage(null);

    try {
      try {
        await adminFetch<{ deleted: boolean }>(`/api/admin/reviews/${id}`, {
          method: 'DELETE',
        });
      } catch (apiErr) {
        const msg = apiErr instanceof Error ? apiErr.message : '';
        if (
          (msg.startsWith('Unexpected server response') || msg.includes('Failed to fetch')) &&
          supabaseClient
        ) {
          const { error: sbErr } = await supabaseClient
            .from('reviews')
            .delete()
            .eq('id', id);
          if (sbErr) throw new Error(sbErr.message);
        } else {
          throw apiErr;
        }
      }

      setReviews((prev) => prev.filter((rev) => rev.id !== id));
      setConfirmDeleteId(null);
      setStatusMessage(`Deleted review by ${target?.name || 'customer'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete review.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Summary Metrics */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            Customer Reviews
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Review submitted customer feedback, approve entries for the storefront, or reject and delete unwanted ones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-white border border-[#E5E7EB] rounded-lg px-3.5 py-2 flex items-baseline gap-2">
            <span className="text-xs font-medium text-[#64748B]">Pending</span>
            <span className="text-lg font-semibold text-[#F47D15] tabular-nums">
              {counts.pending}
            </span>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-lg px-3.5 py-2 flex items-baseline gap-2">
            <span className="text-xs font-medium text-[#64748B]">Approved</span>
            <span className="text-lg font-semibold text-[#008B8B] tabular-nums">
              {counts.approved}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void reloadReviews()}
            disabled={loading}
            aria-label="Refresh reviews"
            className="h-10 px-3 rounded-lg bg-white border border-[#E5E7EB] text-xs font-medium text-[#07234B] hover:bg-[#F5F6F8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="bg-white border border-[#E5E7EB] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search by customer name, city, or feedback..."
            className="w-full h-10 pl-9 pr-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
          />
        </div>

        <select
          aria-label="Filter by review status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ReviewStatusFilter)}
          className="h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] bg-white focus:outline-none focus:border-[#07234B]"
        >
          <option value="all">All Reviews ({counts.total})</option>
          <option value="pending">Pending ({counts.pending})</option>
          <option value="approved">Approved ({counts.approved})</option>
          <option value="rejected">Rejected ({counts.rejected})</option>
        </select>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-md border border-[#008B8B]/30 bg-[#008B8B]/5 text-xs text-[#07234B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#008B8B] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-md border border-red-200 bg-red-50 text-sm text-[#B91C1C] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Reviews List */}
      {loading && reviews.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center text-sm text-[#64748B]">
          Loading reviews...
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center">
          <MessageSquare
            className="w-8 h-8 text-[#CBD5E1] mx-auto mb-2.5"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-[#07234B]">
            {reviews.length === 0
              ? 'No customer reviews submitted yet'
              : 'No reviews match the current filter'}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {reviews.length === 0
              ? 'Customer feedback submitted on the storefront appears here for approval.'
              : 'Try clearing the search query or switching the status filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReviews.map((review) => (
            <article
              key={review.id}
              className="bg-white border border-[#E5E7EB] rounded-lg p-4 sm:p-5 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-[#07234B] break-words">
                      {review.name}
                    </h2>
                    <ReviewStatusBadge status={review.status} />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                    {review.city && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{review.city}</span>
                      </span>
                    )}
                    <span className="tabular-nums">
                      {new Date(review.createdAtIso).toLocaleString('en-PK', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {review.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={updatingId === review.id}
                      onClick={() => void handleUpdateStatus(review.id, 'approved')}
                      className="h-9 px-3 rounded-md bg-[#008B8B] hover:bg-[#007474] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Approve</span>
                    </button>
                  )}

                  {review.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={updatingId === review.id}
                      onClick={() => void handleUpdateStatus(review.id, 'rejected')}
                      className="h-9 px-3 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] disabled:opacity-50 text-[#475569] hover:text-[#07234B] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  )}

                  {confirmDeleteId === review.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={updatingId === review.id}
                        onClick={() => void handleDelete(review.id)}
                        className="h-9 px-3 rounded-md bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-9 px-2.5 rounded-md border border-[#E5E7EB] text-xs text-[#64748B] hover:text-[#07234B] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={updatingId === review.id}
                      onClick={() => setConfirmDeleteId(review.id)}
                      aria-label={`Delete review by ${review.name}`}
                      className="h-9 px-3 rounded-md border border-red-200 bg-red-50/50 hover:bg-red-50 disabled:opacity-50 text-[#B91C1C] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="text-sm text-[#334155] leading-relaxed break-words whitespace-pre-line">
                {review.comment}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
