import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Flame,
  LayoutTemplate,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductMediaImage } from '../../components/ProductMediaImage';
import {
  DEFAULT_STOREFRONT_CONTENT,
  mergeStorefrontContent,
} from '../../data/storefrontDefaults';
import { supabaseClient } from '../../lib/supabaseClient';
import {
  PRODUCT_CATEGORIES,
  type LiveProductRecord,
  type StorefrontContentConfig,
} from '../../types/store';
import { AdminApiError, adminFetch } from '../api';
import { uploadProductMediaFile } from '../mediaUpload';

function shouldFallbackToDirectSupabase(apiErr: unknown): boolean {
  const msg = apiErr instanceof Error ? apiErr.message : '';
  return (
    msg.startsWith('Unexpected server response') ||
    msg.includes('Failed to fetch') ||
    (apiErr instanceof AdminApiError && apiErr.status >= 500)
  );
}

export function StorefrontView() {
  const [content, setContent] = useState<StorefrontContentConfig>(DEFAULT_STOREFRONT_CONTENT);
  const [products, setProducts] = useState<LiveProductRecord[]>([]);
  const [featuredIds, setFeaturedIds] = useState<string[]>([]);
  const [flashDealIds, setFlashDealIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [schemaNotice, setSchemaNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSchemaNotice(null);

    try {
      let loadedContent: StorefrontContentConfig = DEFAULT_STOREFRONT_CONTENT;
      let loadedProducts: LiveProductRecord[] = [];
      let isSchemaReady = true;

      try {
        const [contentRes, productsRes] = await Promise.all([
          adminFetch<{ schemaReady?: boolean; content: StorefrontContentConfig }>(
            '/api/admin/storefront-content'
          ),
          adminFetch<{ products: LiveProductRecord[] }>('/api/admin/products'),
        ]);
        loadedContent = mergeStorefrontContent(contentRes.content);
        loadedProducts = productsRes.products || [];
        isSchemaReady = contentRes.schemaReady !== false;
      } catch (apiErr) {
        if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
          const [settingsRes, prodsRes] = await Promise.all([
            supabaseClient
              .from('storefront_settings')
              .select('content, updated_at')
              .eq('id', 'default')
              .maybeSingle(),
            supabaseClient
              .from('products')
              .select('id, slug, title, category, is_featured, is_flash_deal, is_active')
              .order('created_at', { ascending: true }),
          ]);
          if (settingsRes.error) {
            isSchemaReady = false;
          } else if (settingsRes.data?.content) {
            loadedContent = mergeStorefrontContent(
              settingsRes.data.content as Partial<StorefrontContentConfig>
            );
          }
          if (!prodsRes.error && Array.isArray(prodsRes.data)) {
            loadedProducts = prodsRes.data as LiveProductRecord[];
          }
        } else {
          throw apiErr;
        }
      }

      setContent(loadedContent);
      setProducts(loadedProducts);
      setFeaturedIds(loadedProducts.filter((p) => p.is_featured).map((p) => p.id));
      setFlashDealIds(loadedProducts.filter((p) => p.is_flash_deal).map((p) => p.id));

      if (!isSchemaReady) {
        setSchemaNotice(
          'Run supabase/migrations/006_admin_cms_and_storage.sql in Supabase SQL Editor to enable saving Homepage CMS settings and device image uploads.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load storefront settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const payload = {
        content,
        featuredIds,
        flashDealIds,
      };

      try {
        const res = await adminFetch<{ content: StorefrontContentConfig }>(
          '/api/admin/storefront-content',
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          }
        );
        setContent(mergeStorefrontContent(res.content));
      } catch (apiErr) {
        if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
          const nowIso = new Date().toISOString();
          const { error: upsertErr } = await supabaseClient
            .from('storefront_settings')
            .upsert(
              {
                id: 'default',
                content: { ...content, updatedAt: nowIso },
                updated_at: nowIso,
              },
              { onConflict: 'id' }
            );
          if (upsertErr) throw new Error(upsertErr.message);

          const featuredSet = new Set(featuredIds);
          const dealSet = new Set(flashDealIds);
          await Promise.all(
            products.map((p) =>
              supabaseClient!
                .from('products')
                .update({
                  is_featured: featuredSet.has(p.id),
                  is_flash_deal: dealSet.has(p.id),
                  updated_at: nowIso,
                })
                .eq('id', p.id)
            )
          );
        } else {
          throw apiErr;
        }
      }

      setSchemaNotice(null);
      setSuccessMessage('Storefront layout & homepage content published live!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish storefront content.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadSlideImage = async (
    slideIdx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingKey(`slide-${slideIdx}`);
    try {
      const { publicUrl } = await uploadProductMediaFile(file, 'banners');
      setContent((prev) => ({
        ...prev,
        heroSlides: prev.heroSlides.map((s, idx) =>
          idx === slideIdx ? { ...s, imageSrc: publicUrl } : s
        ),
      }));
      setSuccessMessage('Banner image uploaded! Click "Publish Storefront" to push live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingKey(null);
      e.target.value = '';
    }
  };

  const toggleProductFlag = (list: string[], setList: (next: string[]) => void, id: string) => {
    if (list.includes(id)) {
      setList(list.filter((item) => item !== id));
    } else {
      setList([...list, id]);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center text-sm text-[#64748B]">
        Loading storefront content settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-[#008B8B]" />
            <span>Storefront &amp; Homepage CMS</span>
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Edit banners, hero slides, category highlights, featured deals, assurances, and homepage FAQs. Changes publish live immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/reviews"
            className="h-10 px-3.5 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#07234B] inline-flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#008B8B]" />
            <span>Moderate Reviews</span>
          </Link>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 px-3.5 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#07234B] inline-flex items-center gap-1.5"
          >
            <span>View Homepage</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {schemaNotice && (
        <div className="p-4 rounded-md border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>{schemaNotice}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-md border border-[#008B8B]/30 bg-[#008B8B]/5 text-xs text-[#07234B] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#008B8B] shrink-0" />
            <span>{successMessage}</span>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#008B8B] hover:underline shrink-0"
          >
            View Live →
          </a>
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

      <form onSubmit={handlePublish} className="space-y-6">
        {/* 1. Top Banner Strip Bar & Primary CTAs */}
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[#E5E7EB]">
            <h2 className="text-sm font-semibold text-[#07234B]">
              Top Banner Strip Copy &amp; Buttons
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Controls the navy callout bar directly below the Everyday Kitchen Finds banner image.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#07234B] mb-1.5">
                Banner Headline
              </label>
              <input
                type="text"
                value={content.bannerStripHeadline}
                onChange={(e) =>
                  setContent((prev) => ({ ...prev, bannerStripHeadline: e.target.value }))
                }
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#07234B] mb-1.5">
                Subtext (Desktop)
              </label>
              <input
                type="text"
                value={content.bannerStripSubtext}
                onChange={(e) =>
                  setContent((prev) => ({ ...prev, bannerStripSubtext: e.target.value }))
                }
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#07234B] mb-1.5">
                Primary Orange Button Text
              </label>
              <input
                type="text"
                value={content.bannerPrimaryCtaLabel}
                onChange={(e) =>
                  setContent((prev) => ({ ...prev, bannerPrimaryCtaLabel: e.target.value }))
                }
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-[#07234B] mb-1.5">
                  Quick Link Button Label
                </label>
                <input
                  type="text"
                  value={content.bannerSecondaryCtaLabel}
                  onChange={(e) =>
                    setContent((prev) => ({
                      ...prev,
                      bannerSecondaryCtaLabel: e.target.value,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#07234B] mb-1.5">
                  Target Product
                </label>
                <select
                  value={content.bannerSecondaryProductSlug}
                  onChange={(e) =>
                    setContent((prev) => ({
                      ...prev,
                      bannerSecondaryProductSlug: e.target.value,
                    }))
                  }
                  className="w-full h-10 px-2.5 rounded-md border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.title}
                    </option>
                  ))}
                  {products.length === 0 && (
                    <option value="automatic-water-dispenser-pump">
                      Automatic Water Dispenser Pump
                    </option>
                  )}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Hero Carousel Slides */}
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
            <div>
              <h2 className="text-sm font-semibold text-[#07234B]">
                Hero Slides &amp; Main Banner ({content.heroSlides.length})
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Slide 1 uses full-width banner artwork by default. Upload a new banner image or add product spotlight slides.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setContent((prev) => ({
                  ...prev,
                  heroSlides: [
                    ...prev.heroSlides,
                    {
                      id: `slide-${Date.now()}`,
                      eyebrow: 'EaseFinds.pk Highlight',
                      title: 'New Everyday Essential',
                      subtitle: 'Cash on Delivery & Allow to Open across Pakistan.',
                      ctaLabel: 'Shop Now',
                      badgeText: 'Allow to Open',
                      targetCategory: 'all',
                      imageSrc: '/assets/aistudio/Everyday_Kitchen_Finds_Banner_9db53114.png',
                      themeBg: 'from-[#07234B] via-[#0B2E5E] to-[#007474]',
                      isBannerImage: false,
                    },
                  ],
                }))
              }
              className="h-9 px-3 rounded-md border border-[#008B8B] text-xs font-semibold text-[#007474] hover:bg-[#008B8B]/5 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Slide</span>
            </button>
          </div>

          <div className="space-y-4">
            {content.heroSlides.map((slide, idx) => (
              <div
                key={slide.id}
                className="p-4 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-[#07234B]">
                      Slide {idx + 1}
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(slide.isBannerImage)}
                        onChange={(e) =>
                          setContent((prev) => ({
                            ...prev,
                            heroSlides: prev.heroSlides.map((s, i) =>
                              i === idx ? { ...s, isBannerImage: e.target.checked } : s
                            ),
                          }))
                        }
                        className="w-3.5 h-3.5 accent-[#008B8B]"
                      />
                      <span>Full-Width Artwork Banner Mode</span>
                    </label>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setContent((prev) => {
                          const next = [...prev.heroSlides];
                          const [m] = next.splice(idx, 1);
                          next.splice(idx - 1, 0, m);
                          return { ...prev, heroSlides: next };
                        })
                      }
                      aria-label="Move slide up"
                      className="w-8 h-8 rounded border border-[#D1D5DB] bg-white flex items-center justify-center text-[#475569] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === content.heroSlides.length - 1}
                      onClick={() =>
                        setContent((prev) => {
                          const next = [...prev.heroSlides];
                          const [m] = next.splice(idx, 1);
                          next.splice(idx + 1, 0, m);
                          return { ...prev, heroSlides: next };
                        })
                      }
                      aria-label="Move slide down"
                      className="w-8 h-8 rounded border border-[#D1D5DB] bg-white flex items-center justify-center text-[#475569] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={content.heroSlides.length <= 1}
                      onClick={() =>
                        setContent((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label="Remove slide"
                      className="w-8 h-8 rounded border border-[#D1D5DB] bg-white flex items-center justify-center text-[#B91C1C] disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Slide Image Row */}
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <div className="w-28 h-16 rounded border border-[#D1D5DB] bg-white overflow-hidden shrink-0 flex items-center justify-center p-1">
                    <ProductMediaImage
                      src={slide.imageSrc}
                      alt={slide.title}
                      slug={slide.targetSlug || 'banner'}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 w-full flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={slide.imageSrc}
                      onChange={(e) =>
                        setContent((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s, i) =>
                            i === idx ? { ...s, imageSrc: e.target.value } : s
                          ),
                        }))
                      }
                      placeholder="Image URL"
                      className="flex-1 h-9 px-3 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                    />
                    <label
                      className={`h-9 px-3.5 rounded bg-[#008B8B] hover:bg-[#007474] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer ${
                        uploadingKey === `slide-${idx}` ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      {uploadingKey === `slide-${idx}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleUploadSlideImage(idx, e)}
                      />
                    </label>
                  </div>
                </div>

                {!slide.isBannerImage && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={slide.eyebrow}
                      onChange={(e) =>
                        setContent((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s, i) =>
                            i === idx ? { ...s, eyebrow: e.target.value } : s
                          ),
                        }))
                      }
                      placeholder="Eyebrow"
                      className="h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                    />
                    <input
                      type="text"
                      value={slide.badgeText}
                      onChange={(e) =>
                        setContent((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s, i) =>
                            i === idx ? { ...s, badgeText: e.target.value } : s
                          ),
                        }))
                      }
                      placeholder="Badge highlight"
                      className="h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                    />
                    <input
                      type="text"
                      value={slide.ctaLabel}
                      onChange={(e) =>
                        setContent((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s, i) =>
                            i === idx ? { ...s, ctaLabel: e.target.value } : s
                          ),
                        }))
                      }
                      placeholder="Button CTA Label"
                      className="h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                    />
                    <input
                      type="text"
                      value={slide.title}
                      onChange={(e) =>
                        setContent((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s, i) =>
                            i === idx ? { ...s, title: e.target.value } : s
                          ),
                        }))
                      }
                      placeholder="Slide Headline"
                      className="sm:col-span-2 h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs font-medium text-[#07234B]"
                    />
                    <select
                      value={
                        slide.targetSlug
                          ? `product:${slide.targetSlug}`
                          : `cat:${slide.targetCategory || 'all'}`
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        setContent((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s, i) => {
                            if (i !== idx) return s;
                            if (val.startsWith('product:')) {
                              return {
                                ...s,
                                targetSlug: val.slice('product:'.length),
                                targetCategory: undefined,
                              };
                            }
                            return {
                              ...s,
                              targetSlug: undefined,
                              targetCategory: val.slice('cat:'.length) as
                                | 'all'
                                | 'deals'
                                | 'spotlight'
                                | (typeof PRODUCT_CATEGORIES)[number],
                            };
                          }),
                        }));
                      }}
                      className="h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                    >
                      <option value="cat:spotlight">Action: 4th Custom Category</option>
                      <option value="cat:all">Action: All Categories</option>
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat} value={`cat:${cat}`}>
                          Category: {cat}
                        </option>
                      ))}
                      {products.map((p) => (
                        <option key={p.id} value={`product:${p.slug}`}>
                          Product: {p.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={slide.subtitle}
                      onChange={(e) =>
                        setContent((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s, i) =>
                            i === idx ? { ...s, subtitle: e.target.value } : s
                          ),
                        }))
                      }
                      placeholder="Slide Subtitle"
                      className="sm:col-span-3 h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 3. Customizable 4th Category (Alongside the 3 Fixed Categories) */}
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
            <div>
              <h2 className="text-sm font-semibold text-[#07234B] flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#F47D15]" />
                <span>4th Custom Category (Alongside the 3 Fixed Categories)</span>
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Rename this 4th category anytime (e.g. New Year Sale, New Arrivals, Seasonal Offer) and tick which products belong to it. Appears cleanly in the top nav, hero badge, filter chips, and category cards.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={content.spotlight.enabled}
              onClick={() =>
                setContent((prev) => ({
                  ...prev,
                  spotlight: {
                    ...prev.spotlight,
                    enabled: !prev.spotlight.enabled,
                    extraSlots: [],
                  },
                }))
              }
              className={`h-9 px-3.5 rounded-md border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                content.spotlight.enabled
                  ? 'border-[#008B8B] bg-[#008B8B] text-white'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569] hover:border-[#07234B]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  content.spotlight.enabled ? 'bg-white' : 'bg-[#94A3B8]'
                }`}
              />
              <span>{content.spotlight.enabled ? 'On (Visible)' : 'Off (Hidden)'}</span>
            </button>
          </div>

          {!content.spotlight.enabled ? (
            <div className="rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-5 text-center space-y-1">
              <p className="text-xs font-semibold text-[#07234B]">
                The 4th custom category is currently turned Off.
              </p>
              <p className="text-[11px] text-[#64748B]">
                Only the 3 fixed categories (Daily Essentials, Tech &amp; Gadgets, Health &amp; Wellness) will show in the storefront until you turn this back On.
              </p>
            </div>
          ) : (
            <>
              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-[#64748B] mr-1">
                  Campaign Label:
                </span>
                {[
                  {
                    label: 'New Year Sale',
                    badge: 'Limited Time',
                    heading: 'New Year Sale',
                    subtitle: 'Selected seasonal offers curated by EaseFinds.pk.',
                    ctaLabel: 'Shop New Year Sale',
                  },
                  {
                    label: 'New Arrivals',
                    badge: 'Just Added',
                    heading: 'New Arrivals',
                    subtitle: 'Fresh useful finds newly added across EaseFinds.pk.',
                    ctaLabel: 'Shop New Arrivals',
                  },
                  {
                    label: 'Seasonal Offer',
                    badge: 'Seasonal Offer',
                    heading: 'Seasonal Offer',
                    subtitle: 'Handpicked everyday essentials for this season.',
                    ctaLabel: 'Shop Seasonal Offer',
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setContent((prev) => ({
                        ...prev,
                        spotlight: {
                          ...prev.spotlight,
                          badge: preset.badge,
                          heading: preset.heading,
                          subtitle: preset.subtitle,
                          ctaLabel: preset.ctaLabel,
                        },
                      }))
                    }
                    className={`px-3 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                      content.spotlight.heading === preset.heading
                        ? 'border-[#07234B] bg-[#07234B] text-white'
                        : 'border-[#D1D5DB] bg-[#F8FAFC] text-[#07234B] hover:border-[#008B8B]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Heading / Badge / Subtitle / CTA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="spotlight-badge"
                    className="block text-[11px] font-medium text-[#07234B] mb-1"
                  >
                    Badge / Eyebrow
                  </label>
                  <input
                    id="spotlight-badge"
                    type="text"
                    value={content.spotlight.badge}
                    onChange={(e) =>
                      setContent((prev) => ({
                        ...prev,
                        spotlight: { ...prev.spotlight, badge: e.target.value },
                      }))
                    }
                    placeholder="e.g. Limited Time"
                    className="w-full h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label
                    htmlFor="spotlight-heading"
                    className="block text-[11px] font-medium text-[#07234B] mb-1"
                  >
                    4th Category Name / Label
                  </label>
                  <input
                    id="spotlight-heading"
                    type="text"
                    value={content.spotlight.heading}
                    onChange={(e) =>
                      setContent((prev) => ({
                        ...prev,
                        spotlight: { ...prev.spotlight, heading: e.target.value },
                      }))
                    }
                    placeholder="e.g. New Year Sale / New Arrivals / Seasonal Offer"
                    className="w-full h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs font-semibold text-[#07234B]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="spotlight-cta"
                    className="block text-[11px] font-medium text-[#07234B] mb-1"
                  >
                    Hero CTA Label (auto-updates from name)
                  </label>
                  <input
                    id="spotlight-cta"
                    type="text"
                    value={content.spotlight.ctaLabel}
                    onChange={(e) =>
                      setContent((prev) => ({
                        ...prev,
                        spotlight: { ...prev.spotlight, ctaLabel: e.target.value },
                      }))
                    }
                    placeholder="e.g. Shop New Year Sale"
                    className="w-full h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-4">
                  <label
                    htmlFor="spotlight-subtitle"
                    className="block text-[11px] font-medium text-[#07234B] mb-1"
                  >
                    Short Subtext (optional)
                  </label>
                  <input
                    id="spotlight-subtitle"
                    type="text"
                    value={content.spotlight.subtitle}
                    onChange={(e) =>
                      setContent((prev) => ({
                        ...prev,
                        spotlight: { ...prev.spotlight, subtitle: e.target.value },
                      }))
                    }
                    placeholder="Short description for this 4th category"
                    className="w-full h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                  />
                </div>
              </div>

              {products.length > 0 && (
                <div className="space-y-4 pt-3 border-t border-[#E5E7EB]">
                  <p className="text-[11px] text-[#64748B]">
                    Tick which products belong in <strong className="text-[#07234B]">{content.spotlight.heading || 'this 4th category'}</strong> ({content.spotlight.productIds.length} selected). Only ticked products appear — nothing is auto-filled.
                  </p>

                  {PRODUCT_CATEGORIES.map((categoryName) => {
                    const catProducts = products.filter(
                      (p) => (p.category || 'Daily Essentials') === categoryName
                    );
                    if (catProducts.length === 0) return null;
                    return (
                      <div key={categoryName} className="space-y-2">
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#07234B]">
                          {categoryName}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {catProducts.map((prod) => {
                            const inSpotlight = content.spotlight.productIds.includes(prod.id);
                            return (
                              <label
                                key={prod.id}
                                className={`p-3 rounded-md border flex items-center gap-2.5 cursor-pointer transition-colors ${
                                  inSpotlight
                                    ? 'border-[#008B8B] bg-[#F0FDFA]/60'
                                    : 'border-[#E5E7EB] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={inSpotlight}
                                  onChange={() =>
                                    setContent((prev) => ({
                                      ...prev,
                                      spotlight: {
                                        ...prev.spotlight,
                                        productIds: inSpotlight
                                          ? prev.spotlight.productIds.filter((id) => id !== prod.id)
                                          : [...prev.spotlight.productIds, prod.id],
                                      },
                                    }))
                                  }
                                  className="w-4 h-4 accent-[#008B8B] shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-[#07234B] truncate">
                                    {prod.title}
                                  </p>
                                  {!prod.is_active && (
                                    <p className="text-[10px] text-[#64748B]">Hidden product</p>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

        {/* 4. Three Category Promo Cards */}
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[#E5E7EB]">
            <h2 className="text-sm font-semibold text-[#07234B]">
              Category Cards (3 Storefront Sections)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Customize labels, tags, and descriptions for the 3 category promo cards below the hero banner.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {content.categories.map((cat, idx) => (
              <div
                key={cat.id}
                className="p-4 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] space-y-2.5"
              >
                <div className="text-xs font-bold text-[#07234B]">{cat.id}</div>
                <input
                  type="text"
                  value={cat.promoTag}
                  onChange={(e) =>
                    setContent((prev) => ({
                      ...prev,
                      categories: prev.categories.map((c, i) =>
                        i === idx ? { ...c, promoTag: e.target.value } : c
                      ),
                    }))
                  }
                  placeholder="Promo Tag"
                  className="w-full h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                />
                <input
                  type="text"
                  value={cat.label}
                  onChange={(e) =>
                    setContent((prev) => ({
                      ...prev,
                      categories: prev.categories.map((c, i) =>
                        i === idx ? { ...c, label: e.target.value } : c
                      ),
                    }))
                  }
                  placeholder="Display Heading"
                  className="w-full h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs font-semibold text-[#07234B]"
                />
                <textarea
                  rows={2}
                  value={cat.subtitle}
                  onChange={(e) =>
                    setContent((prev) => ({
                      ...prev,
                      categories: prev.categories.map((c, i) =>
                        i === idx ? { ...c, subtitle: e.target.value } : c
                      ),
                    }))
                  }
                  placeholder="Short description"
                  className="w-full p-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                />
              </div>
            ))}
          </div>
        </section>

        {/* 5. Reviews Heading & Delivery Assurance Cards */}
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
            <div>
              <h2 className="text-sm font-semibold text-[#07234B]">
                Assurance Strip &amp; Reviews Heading
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Customize the 3 delivery trust cards and the customer reviews section heading.
              </p>
            </div>
            <Link
              to="/admin/reviews"
              className="text-xs font-semibold text-[#008B8B] hover:underline"
            >
              Approve / Reject Customer Reviews →
            </Link>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#07234B] mb-1.5">
              Customer Reviews Marquee Heading
            </label>
            <input
              type="text"
              value={content.reviewsHeading}
              onChange={(e) =>
                setContent((prev) => ({ ...prev, reviewsHeading: e.target.value }))
              }
              className="w-full max-w-md h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {content.assurances.map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-3.5 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] space-y-2"
              >
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) =>
                    setContent((prev) => ({
                      ...prev,
                      assurances: prev.assurances.map((a, i) =>
                        i === idx ? { ...a, title: e.target.value } : a
                      ),
                    }))
                  }
                  placeholder="Card Title"
                  className="w-full h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs font-semibold text-[#07234B]"
                />
                <textarea
                  rows={2}
                  value={item.subtitle}
                  onChange={(e) =>
                    setContent((prev) => ({
                      ...prev,
                      assurances: prev.assurances.map((a, i) =>
                        i === idx ? { ...a, subtitle: e.target.value } : a
                      ),
                    }))
                  }
                  placeholder="Card Subtitle"
                  className="w-full p-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                />
              </div>
            ))}
          </div>
        </section>

        {/* 6. Homepage FAQs */}
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
            <div>
              <h2 className="text-sm font-semibold text-[#07234B]">
                Homepage Frequently Asked Questions ({content.faqs.length})
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Shown at the bottom of the storefront homepage.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setContent((prev) => ({
                  ...prev,
                  faqs: [
                    ...prev.faqs,
                    { id: `store-faq-${Date.now()}`, question: '', answer: '' },
                  ],
                }))
              }
              className="h-9 px-3 rounded-md border border-[#008B8B] text-xs font-semibold text-[#007474] hover:bg-[#008B8B]/5 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add FAQ</span>
            </button>
          </div>

          <div className="space-y-3">
            {content.faqs.map((faq, idx) => (
              <div
                key={faq.id || idx}
                className="p-3.5 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={faq.question}
                    onChange={(e) =>
                      setContent((prev) => ({
                        ...prev,
                        faqs: prev.faqs.map((f, i) =>
                          i === idx ? { ...f, question: e.target.value } : f
                        ),
                      }))
                    }
                    placeholder="Question"
                    className="flex-1 h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs font-medium text-[#07234B]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setContent((prev) => ({
                        ...prev,
                        faqs: prev.faqs.filter((_, i) => i !== idx),
                      }))
                    }
                    aria-label="Remove FAQ"
                    className="w-9 h-9 rounded border border-[#D1D5DB] bg-white text-[#B91C1C] hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={faq.answer}
                  onChange={(e) =>
                    setContent((prev) => ({
                      ...prev,
                      faqs: prev.faqs.map((f, i) =>
                        i === idx ? { ...f, answer: e.target.value } : f
                      ),
                    }))
                  }
                  placeholder="Answer"
                  className="w-full p-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Publish Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setContent(DEFAULT_STOREFRONT_CONTENT);
              setSuccessMessage(
                'Defaults loaded into editor. Click "Publish Storefront Live" to apply.'
              );
            }}
            className="h-11 px-4 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#475569] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Defaults</span>
          </button>

          <button
            type="submit"
            disabled={saving || Boolean(uploadingKey)}
            className="h-11 px-6 rounded-md bg-[#07234B] hover:bg-[#051A38] disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Publishing Storefront...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Publish Storefront Live</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
