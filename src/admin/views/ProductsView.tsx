import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Save,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { formatPkr } from '../../data/product';
import { supabaseClient } from '../../lib/supabaseClient';
import type { LiveProductRecord, ProductImage } from '../../types/store';
import { AdminApiError, adminFetch } from '../api';

function shouldFallbackToDirectSupabase(apiErr: unknown): boolean {
  const msg = apiErr instanceof Error ? apiErr.message : '';
  return (
    msg.startsWith('Unexpected server response') ||
    msg.includes('Failed to fetch') ||
    (apiErr instanceof AdminApiError && apiErr.status >= 500)
  );
}

async function fetchProductsDirect(): Promise<LiveProductRecord[]> {
  if (!supabaseClient) {
    throw new Error('Supabase client is not configured.');
  }
  const { data, error } = await supabaseClient
    .from('products')
    .select(
      'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active'
    )
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data || []) as LiveProductRecord[];
}

export function ProductsView() {
  const [products, setProducts] = useState<LiveProductRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [priceSingle, setPriceSingle] = useState(1500);
  const [priceBundle, setPriceBundle] = useState(2800);
  const [isActive, setIsActive] = useState(true);
  const [images, setImages] = useState<ProductImage[]>([]);

  const [newMediaSrc, setNewMediaSrc] = useState('');
  const [newMediaCaption, setNewMediaCaption] = useState('');
  const [newMediaType, setNewMediaType] = useState<'image' | 'video'>('image');

  const populateForm = useCallback((p: LiveProductRecord) => {
    setSelectedId(p.id);
    setTitle(p.title || '');
    setTagline(p.tagline || '');
    setDescription(p.description || '');
    setPriceSingle(Number(p.price_single_pkr || 1500));
    setPriceBundle(Number(p.price_bundle_pkr || 2800));
    setIsActive(Boolean(p.is_active));
    setImages(Array.isArray(p.images) ? p.images : []);
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let list: LiveProductRecord[] = [];
      try {
        const res = await adminFetch<{ products: LiveProductRecord[] }>(
          '/api/admin/products'
        );
        list = res.products || [];
      } catch (apiErr) {
        if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
          list = await fetchProductsDirect();
        } else {
          throw apiErr;
        }
      }

      setProducts(list);
      if (list.length > 0) {
        populateForm(list[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [populateForm]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const bundleSavings = Math.max(0, priceSingle * 2 - priceBundle);

  const handleMoveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setImages(next);
  };

  const handleRemoveImage = (index: number) => {
    if (images.length <= 1) {
      setError('At least one product image is required.');
      return;
    }
    setImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateImageField = (
    index: number,
    field: keyof ProductImage,
    value: string
  ) => {
    setImages((prev) =>
      prev.map((img, idx) => (idx === index ? { ...img, [field]: value } : img))
    );
  };

  const handleAddMedia = () => {
    const src = newMediaSrc.trim();
    if (!src) return;
    if (!src.startsWith('/') && !src.startsWith('https://') && !src.startsWith('http://')) {
      setError('Image URL must start with /, https://, or http://.');
      return;
    }
    setError(null);
    const caption = newMediaCaption.trim() || title || 'Product Media';
    setImages((prev) => [
      ...prev,
      {
        id: `media-${Date.now()}`,
        src,
        alt: caption,
        caption,
        mediaType: newMediaType,
      },
    ]);
    setNewMediaSrc('');
    setNewMediaCaption('');
    setNewMediaType('image');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;

    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const payload = {
        title: title.trim(),
        tagline: tagline.trim(),
        description: description.trim(),
        price_single_pkr: Math.max(1, Math.round(Number(priceSingle))),
        price_bundle_pkr: Math.max(1, Math.round(Number(priceBundle))),
        is_active: isActive,
        images,
      };

      let updated: LiveProductRecord | null = null;
      try {
        const res = await adminFetch<{ product: LiveProductRecord }>(
          `/api/admin/products/${selectedId}`,
          {
            method: 'PATCH',
            body: JSON.stringify(payload),
          }
        );
        updated = res.product;
      } catch (apiErr) {
        if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
          const updatedOffers = [
            {
              id: 'single',
              label: '1 Piece',
              shortLabel: '1 Piece',
              pieces: 1,
              pricePkr: payload.price_single_pkr,
            },
            {
              id: 'bundle-2',
              label: '2 Pieces',
              shortLabel: '2 Pieces',
              pieces: 2,
              pricePkr: payload.price_bundle_pkr,
              ...(bundleSavings > 0 ? { savingsNote: `Save Rs. ${bundleSavings}` } : {}),
            },
          ];
          const { data, error: sbErr } = await supabaseClient
            .from('products')
            .update({
              ...payload,
              bundle_savings_pkr: bundleSavings,
              offers: updatedOffers,
              updated_at: new Date().toISOString(),
            })
            .eq('id', selectedId)
            .select(
              'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active'
            )
            .single();
          if (sbErr) throw new Error(sbErr.message);
          updated = data as LiveProductRecord;
        } else {
          throw apiErr;
        }
      }

      if (updated) {
        setProducts((prev) => prev.map((p) => (p.id === updated!.id ? updated! : p)));
        populateForm(updated);
        setSuccessMessage('Product updated and synced with the storefront.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center text-sm text-[#64748B]">
        Loading product...
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center text-sm text-[#64748B]">
        No products found in the database. Please run the seed SQL in Supabase SQL Editor.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            Products
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Edit product details, pricing, images, and active/inactive visibility.
          </p>
        </div>

        <span
          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border self-start sm:self-auto ${
            isActive
              ? 'bg-[#ECFDF5] text-[#15803D] border-[#BBF7D0]'
              : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]'
          }`}
        >
          {isActive ? 'Active on Storefront' : 'Inactive'}
        </span>
      </div>

      {successMessage && (
        <div className="p-3.5 rounded-md border border-[#008B8B]/30 bg-[#008B8B]/5 text-xs text-[#07234B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#008B8B] shrink-0" />
          <span>{successMessage}</span>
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

      <form onSubmit={handleSave} className="space-y-6">
        {/* Basic Details & Status */}
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
            <h2 className="text-sm font-semibold text-[#07234B]">
              Product Details & Status
            </h2>
            <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[#07234B] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#008B8B] rounded cursor-pointer"
              />
              <span>Product Active (Live)</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prod-title"
                className="block text-xs font-medium text-[#07234B] mb-1.5"
              >
                Product Title
              </label>
              <input
                id="prod-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
              />
            </div>

            <div>
              <label
                htmlFor="prod-tagline"
                className="block text-xs font-medium text-[#07234B] mb-1.5"
              >
                Tagline
              </label>
              <input
                id="prod-tagline"
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="prod-desc"
              className="block text-xs font-medium text-[#07234B] mb-1.5"
            >
              Product Description
            </label>
            <textarea
              id="prod-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
            />
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#07234B] pb-3 border-b border-[#E5E7EB]">
            Pricing (PKR)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="price-single"
                className="block text-xs font-medium text-[#07234B] mb-1.5"
              >
                1 Piece Price (Rs.)
              </label>
              <input
                id="price-single"
                type="number"
                min={1}
                required
                value={priceSingle}
                onChange={(e) => setPriceSingle(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] tabular-nums focus:outline-none focus:border-[#07234B]"
              />
            </div>

            <div>
              <label
                htmlFor="price-bundle"
                className="block text-xs font-medium text-[#07234B] mb-1.5"
              >
                2 Pieces Price (Rs.)
              </label>
              <input
                id="price-bundle"
                type="number"
                min={1}
                required
                value={priceBundle}
                onChange={(e) => setPriceBundle(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] tabular-nums focus:outline-none focus:border-[#07234B]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#64748B] mb-1.5">
                2-Piece Savings
              </span>
              <div className="h-10 px-3 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] flex items-center text-sm font-semibold text-[#F47D15] tabular-nums">
                {bundleSavings > 0 ? `Save ${formatPkr(bundleSavings)}` : 'No discount'}
              </div>
            </div>
          </div>
        </div>

        {/* Product Images & Video */}
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[#E5E7EB]">
            <h2 className="text-sm font-semibold text-[#07234B]">
              Product Images & Media
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Reorder, update URLs/captions, or add new product images.
            </p>
          </div>

          <div className="space-y-3">
            {images.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className="p-3 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] flex flex-col sm:flex-row gap-3 sm:items-center"
              >
                <div className="w-16 h-16 rounded border border-[#E5E7EB] bg-white overflow-hidden shrink-0 flex items-center justify-center">
                  {item.mediaType === 'video' ? (
                    <video
                      src={item.src}
                      muted
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={item.src}
                      alt={item.alt || item.caption}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>

                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
                  <input
                    type="text"
                    aria-label="Media URL"
                    value={item.src}
                    onChange={(e) => handleUpdateImageField(idx, 'src', e.target.value)}
                    placeholder="Image or video URL"
                    className="sm:col-span-2 h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                  />
                  <select
                    aria-label="Media type"
                    value={item.mediaType || 'image'}
                    onChange={(e) =>
                      handleUpdateImageField(idx, 'mediaType', e.target.value)
                    }
                    className="h-9 px-2 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                  >
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                  </select>
                  <input
                    type="text"
                    aria-label="Caption"
                    value={item.caption}
                    onChange={(e) =>
                      handleUpdateImageField(idx, 'caption', e.target.value)
                    }
                    placeholder="Caption"
                    className="sm:col-span-3 h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                  />
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveImage(idx, -1)}
                    aria-label="Move up"
                    className="w-8 h-8 rounded border border-[#D1D5DB] bg-white flex items-center justify-center text-[#475569] hover:text-[#07234B] disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === images.length - 1}
                    onClick={() => handleMoveImage(idx, 1)}
                    aria-label="Move down"
                    className="w-8 h-8 rounded border border-[#D1D5DB] bg-white flex items-center justify-center text-[#475569] hover:text-[#07234B] disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    aria-label="Remove media"
                    className="w-8 h-8 rounded border border-[#D1D5DB] bg-white flex items-center justify-center text-[#B91C1C] hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add New Image/Media */}
          <div className="pt-3 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <input
              type="text"
              value={newMediaSrc}
              onChange={(e) => setNewMediaSrc(e.target.value)}
              placeholder="New image URL (e.g. /assets/... or https://...)"
              className="sm:col-span-5 h-9 px-3 rounded border border-[#D1D5DB] text-xs text-[#07234B]"
            />
            <input
              type="text"
              value={newMediaCaption}
              onChange={(e) => setNewMediaCaption(e.target.value)}
              placeholder="Caption (optional)"
              className="sm:col-span-3 h-9 px-3 rounded border border-[#D1D5DB] text-xs text-[#07234B]"
            />
            <select
              value={newMediaType}
              onChange={(e) =>
                setNewMediaType(e.target.value === 'video' ? 'video' : 'image')
              }
              className="sm:col-span-2 h-9 px-2 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
            >
              <option value="image">Image</option>
              <option value="video">Video</option>
            </select>
            <button
              type="button"
              onClick={handleAddMedia}
              className="sm:col-span-2 h-9 px-3 rounded border border-[#008B8B] text-xs font-semibold text-[#007474] hover:bg-[#008B8B]/5 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-11 px-6 rounded-md bg-[#07234B] hover:bg-[#051A38] disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Saving Changes...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Save Product Changes</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
