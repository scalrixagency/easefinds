import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ProductMediaImage } from '../../components/ProductMediaImage';
import { formatPkr } from '../../data/product';
import { supabaseClient } from '../../lib/supabaseClient';
import {
  PRODUCT_CATEGORIES,
  type BoxContentItem,
  type HowToUseStep,
  type LiveProductRecord,
  type ProductCategory,
  type ProductFaqItem,
  type ProductImage,
  type ProductSpecification,
} from '../../types/store';
import { AdminApiError, adminFetch } from '../api';
import { uploadProductMediaFile } from '../mediaUpload';

const BASE_COLUMNS =
  'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active';
const MID_COLUMNS = `${BASE_COLUMNS}, category, compare_at_single_pkr, is_featured, is_flash_deal, in_stock, faq_items`;
const EXTENDED_COLUMNS = `${MID_COLUMNS}, free_delivery, delivery_fee_pkr`;

type OfferUnit = 'Piece' | 'Pair' | 'Set';

function shouldFallbackToDirectSupabase(apiErr: unknown): boolean {
  const msg = apiErr instanceof Error ? apiErr.message : '';
  return (
    msg.startsWith('Unexpected server response') ||
    msg.includes('Failed to fetch') ||
    (apiErr instanceof AdminApiError && apiErr.status >= 500)
  );
}

function isUndefinedColumnMessage(msg: string): boolean {
  const m = msg.toLowerCase();
  return (
    (m.includes('column') && (m.includes('does not exist') || m.includes('schema cache'))) ||
    m.includes('could not find the')
  );
}

async function fetchProductsDirect(): Promise<LiveProductRecord[]> {
  if (!supabaseClient) {
    throw new Error('Supabase client is not configured.');
  }
  let res: { data: unknown; error: { message: string } | null } = await supabaseClient
    .from('products')
    .select(EXTENDED_COLUMNS)
    .order('created_at', { ascending: true });

  if (res.error && isUndefinedColumnMessage(res.error.message)) {
    res = await supabaseClient
      .from('products')
      .select(MID_COLUMNS)
      .order('created_at', { ascending: true });
  }

  if (res.error && isUndefinedColumnMessage(res.error.message)) {
    res = await supabaseClient
      .from('products')
      .select(BASE_COLUMNS)
      .order('created_at', { ascending: true });
  }

  if (res.error) throw new Error(res.error.message);
  return ((res.data || []) as LiveProductRecord[]).map((p) => ({
    ...p,
    category: p.category || 'Daily Essentials',
    free_delivery: typeof p.free_delivery === 'boolean' ? p.free_delivery : true,
    delivery_fee_pkr:
      p.free_delivery === false &&
      typeof p.delivery_fee_pkr === 'number' &&
      Number.isFinite(p.delivery_fee_pkr)
        ? Math.max(0, Math.round(p.delivery_fee_pkr))
        : 0,
    in_stock: typeof p.in_stock === 'boolean' ? p.in_stock : true,
    is_featured: Boolean(p.is_featured),
    is_flash_deal: Boolean(p.is_flash_deal),
    faq_items: Array.isArray(p.faq_items) ? p.faq_items : [],
  }));
}

function slugifyTitle(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `product-${Date.now()}`
  );
}

function detectOfferUnit(offers?: LiveProductRecord['offers']): OfferUnit {
  const firstLabel = Array.isArray(offers) ? String(offers[0]?.label || '').toLowerCase() : '';
  if (firstLabel.includes('pair')) return 'Pair';
  if (firstLabel.includes('set')) return 'Set';
  return 'Piece';
}

export function ProductsView() {
  const [products, setProducts] = useState<LiveProductRecord[]>([]);
  const [mode, setMode] = useState<'edit' | 'create'>('edit');
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Core Form Fields
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Daily Essentials');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [offerUnit, setOfferUnit] = useState<OfferUnit>('Piece');
  const [priceSingle, setPriceSingle] = useState(1500);
  const [priceBundle, setPriceBundle] = useState(2800);
  const [compareAtPrice, setCompareAtPrice] = useState<string>('');
  const [freeDelivery, setFreeDelivery] = useState(true);
  const [deliveryFeePkr, setDeliveryFeePkr] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [inStock, setInStock] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isFlashDeal, setIsFlashDeal] = useState(false);
  const [images, setImages] = useState<ProductImage[]>([]);

  // Rich Product Sections
  const [specifications, setSpecifications] = useState<ProductSpecification[]>([]);
  const [boxContents, setBoxContents] = useState<BoxContentItem[]>([]);
  const [howToUse, setHowToUse] = useState<HowToUseStep[]>([]);
  const [compatHeading, setCompatHeading] = useState('');
  const [compatDescription, setCompatDescription] = useState('');
  const [compatNote, setCompatNote] = useState('');
  const [faqItems, setFaqItems] = useState<ProductFaqItem[]>([]);

  // Accordion UI state for rich sections
  const [openSection, setOpenSection] = useState<
    'specs' | 'box' | 'howto' | 'compat' | 'faqs' | null
  >(null);

  // Add New Media state
  const [newMediaSrc, setNewMediaSrc] = useState('');
  const [newMediaCaption, setNewMediaCaption] = useState('');
  const [newMediaType, setNewMediaType] = useState<'image' | 'video'>('image');

  const populateForm = useCallback((p: LiveProductRecord) => {
    setMode('edit');
    setSelectedId(p.id);
    setConfirmDelete(false);
    setTitle(p.title || '');
    setSlug(p.slug || '');
    setCategory(
      PRODUCT_CATEGORIES.includes(p.category as ProductCategory)
        ? (p.category as ProductCategory)
        : 'Daily Essentials'
    );
    setTagline(p.tagline || '');
    setDescription(p.description || '');
    setFeaturesText(Array.isArray(p.features) ? p.features.join('\n') : '');
    setOfferUnit(detectOfferUnit(p.offers));
    setPriceSingle(Number(p.price_single_pkr || 1500));
    setPriceBundle(Number(p.price_bundle_pkr || 2800));
    setCompareAtPrice(
      p.compare_at_single_pkr && p.compare_at_single_pkr > 0
        ? String(p.compare_at_single_pkr)
        : ''
    );
    const isFree = p.free_delivery !== false;
    setFreeDelivery(isFree);
    setDeliveryFeePkr(
      isFree
        ? 0
        : Math.max(0, Math.round(Number(p.delivery_fee_pkr || 0)))
    );
    setIsActive(Boolean(p.is_active));
    setInStock(p.in_stock !== false);
    setIsFeatured(Boolean(p.is_featured));
    setIsFlashDeal(Boolean(p.is_flash_deal));
    setImages(Array.isArray(p.images) ? p.images : []);

    setSpecifications(
      Array.isArray(p.specifications)
        ? p.specifications.map((s) => ({
            label: s?.label || '',
            value: s?.value || '',
          }))
        : []
    );
    setBoxContents(
      Array.isArray(p.box_contents)
        ? p.box_contents.map((b, idx) => ({
            id: b?.id || `box-${idx + 1}`,
            name: b?.name || '',
            quantityLabel: b?.quantityLabel || '1 Piece',
            icon: b?.icon || 'pump',
          }))
        : []
    );
    setHowToUse(
      Array.isArray(p.how_to_use)
        ? p.how_to_use.map((step, idx) => ({
            stepNumber: step?.stepNumber || `Step ${idx + 1}`,
            title: step?.title || '',
            description: step?.description || '',
            icon: step?.icon || 'attach',
          }))
        : []
    );
    setCompatHeading(p.compatibility?.heading || '');
    setCompatDescription(p.compatibility?.description || '');
    setCompatNote(p.compatibility?.note || '');
    setFaqItems(
      Array.isArray(p.faq_items)
        ? p.faq_items.map((f, idx) => ({
            id: f?.id || `faq-${idx + 1}`,
            question: f?.question || '',
            answer: f?.answer || '',
          }))
        : []
    );
  }, []);

  const startCreateMode = () => {
    setMode('create');
    setSelectedId('');
    setConfirmDelete(false);
    setError(null);
    setSuccessMessage(null);
    setTitle('');
    setSlug('');
    setCategory('Daily Essentials');
    setTagline('');
    setDescription('');
    setFeaturesText(
      'Practical Everyday Essential\nCash on Delivery Available\nAllow to Open Parcel'
    );
    setOfferUnit('Piece');
    setPriceSingle(1500);
    setPriceBundle(2800);
    setCompareAtPrice('');
    setFreeDelivery(true);
    setDeliveryFeePkr(0);
    setIsActive(true);
    setInStock(true);
    setIsFeatured(true);
    setIsFlashDeal(false);
    setImages([
      {
        id: `media-${Date.now()}`,
        src: 'art:daily-essentials',
        alt: 'New EaseFinds Product',
        caption: 'Product Preview',
        mediaType: 'image',
      },
    ]);
    setSpecifications([
      { label: 'Product Type', value: 'Everyday Home Essential' },
      { label: 'Delivery', value: 'Cash on Delivery Across Pakistan' },
    ]);
    setBoxContents([
      { id: 'item-1', name: 'Main Product Unit', quantityLabel: '1 Piece', icon: 'pump' },
    ]);
    setHowToUse([
      {
        stepNumber: 'Step 1',
        title: 'Unpack & Inspect',
        description: 'Open your parcel and check the product quality upon delivery.',
        icon: 'attach',
      },
    ]);
    setCompatHeading('Everyday Use & Care');
    setCompatDescription('Designed for reliable everyday use across homes in Pakistan.');
    setCompatNote('');
    setFaqItems([
      {
        id: `faq-${Date.now()}`,
        question: 'Is Cash on Delivery available?',
        answer:
          'Yes. Cash on Delivery and Allow to Open parcel inspection are available across serviceable cities in Pakistan. Any applicable delivery fee is clearly shown at checkout.',
      },
    ]);
  };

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
    if (
      !src.startsWith('/') &&
      !src.startsWith('https://') &&
      !src.startsWith('http://') &&
      !src.startsWith('art:')
    ) {
      setError('Image URL must start with /, https://, http://, or art:.');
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

  const handleUploadNewMediaFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError(null);
    setUploadingKey('new');
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const { publicUrl, mediaType } = await uploadProductMediaFile(
          file,
          slug || 'products'
        );
        const caption =
          newMediaCaption.trim() ||
          title ||
          file.name.replace(/\.[a-z0-9]+$/i, '') ||
          'Product Media';
        setImages((prev) => [
          ...prev,
          {
            id: `media-${Date.now()}-${i}`,
            src: publicUrl,
            alt: caption,
            caption,
            mediaType,
          },
        ]);
      }
      setNewMediaCaption('');
      setSuccessMessage('Media uploaded! Click "Save & Publish" to update the live store.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingKey(null);
      e.target.value = '';
    }
  };

  const handleReplaceMediaFile = async (
    index: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingKey(`replace-${index}`);
    try {
      const { publicUrl, mediaType } = await uploadProductMediaFile(
        file,
        slug || 'products'
      );
      setImages((prev) =>
        prev.map((img, idx) =>
          idx === index ? { ...img, src: publicUrl, mediaType } : img
        )
      );
      setSuccessMessage('Photo/Video replaced! Click "Save & Publish" to push live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingKey(null);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'edit' && !selectedId) return;

    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    const parsedFeatures = featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const parsedCompareAt = compareAtPrice.trim()
      ? Math.max(0, Math.round(Number(compareAtPrice)))
      : null;

    const cleanSpecs = specifications
      .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
      .filter((s) => s.label && s.value);

    const cleanBox = boxContents
      .map((b, idx) => ({
        id: b.id || `box-${idx + 1}`,
        name: b.name.trim(),
        quantityLabel: b.quantityLabel.trim() || `1 ${offerUnit}`,
        icon: b.icon || 'pump',
      }))
      .filter((b) => b.name);

    const cleanSteps = howToUse
      .map((s, idx) => ({
        stepNumber: s.stepNumber.trim() || `Step ${idx + 1}`,
        title: s.title.trim(),
        description: s.description.trim(),
        icon: s.icon || 'attach',
      }))
      .filter((s) => s.title || s.description);

    const cleanFaqs = faqItems
      .map((f, idx) => ({
        id: f.id || `faq-${idx + 1}`,
        question: f.question.trim(),
        answer: f.answer.trim(),
      }))
      .filter((f) => f.question && f.answer);

    const singleOfferLabel = `1 ${offerUnit}`;
    const bundleOfferLabel = `2 ${offerUnit}s`;
    const builtOffers = [
      {
        id: 'single',
        label: singleOfferLabel,
        shortLabel: singleOfferLabel,
        pieces: 1,
        pricePkr: Math.max(1, Math.round(Number(priceSingle))),
      },
      {
        id: 'bundle-2',
        label: bundleOfferLabel,
        shortLabel: bundleOfferLabel,
        pieces: 2,
        pricePkr: Math.max(1, Math.round(Number(priceBundle))),
        ...(bundleSavings > 0 ? { savingsNote: `Save Rs. ${bundleSavings}` } : {}),
      },
    ];

    const normalizedSlug = slug.trim() ? slugifyTitle(slug) : slugifyTitle(title);

    const payload = {
      title: title.trim(),
      slug: normalizedSlug,
      category,
      tagline: tagline.trim(),
      description: description.trim(),
      features: parsedFeatures,
      specifications: cleanSpecs,
      box_contents: cleanBox,
      how_to_use: cleanSteps,
      compatibility: {
        heading: compatHeading.trim(),
        description: compatDescription.trim(),
        note: compatNote.trim(),
      },
      faq_items: cleanFaqs,
      offer_unit: offerUnit,
      offers: builtOffers,
      price_single_pkr: Math.max(1, Math.round(Number(priceSingle))),
      price_bundle_pkr: Math.max(1, Math.round(Number(priceBundle))),
      compare_at_single_pkr: parsedCompareAt,
      free_delivery: freeDelivery,
      delivery_fee_pkr: freeDelivery
        ? 0
        : Math.max(0, Math.round(Number(deliveryFeePkr || 0))),
      is_active: isActive,
      in_stock: inStock,
      is_featured: isFeatured,
      is_flash_deal: isFlashDeal,
      images,
    };

    try {
      let savedProduct: LiveProductRecord | null = null;

      if (mode === 'create') {
        try {
          const res = await adminFetch<{ product: LiveProductRecord }>(
            '/api/admin/products',
            {
              method: 'POST',
              body: JSON.stringify(payload),
            }
          );
          savedProduct = res.product;
        } catch (apiErr) {
          if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
            const { offer_unit: _unusedUnit, ...dbPayload } = payload;
            let sbRes = await supabaseClient
              .from('products')
              .insert({
                ...dbPayload,
                bundle_savings_pkr: bundleSavings,
              })
              .select(EXTENDED_COLUMNS)
              .single();

            if (sbRes.error && isUndefinedColumnMessage(sbRes.error.message)) {
              const { free_delivery: _fd, delivery_fee_pkr: _df, ...midDbPayload } = dbPayload;
              sbRes = await supabaseClient
                .from('products')
                .insert({
                  ...midDbPayload,
                  bundle_savings_pkr: bundleSavings,
                })
                .select(MID_COLUMNS)
                .single();
            }

            if (sbRes.error && isUndefinedColumnMessage(sbRes.error.message)) {
              sbRes = await supabaseClient
                .from('products')
                .insert({
                  slug: dbPayload.slug,
                  title: dbPayload.title,
                  tagline: dbPayload.tagline,
                  description: dbPayload.description,
                  features: dbPayload.features,
                  specifications: dbPayload.specifications,
                  box_contents: dbPayload.box_contents,
                  how_to_use: dbPayload.how_to_use,
                  compatibility: dbPayload.compatibility,
                  images: dbPayload.images,
                  offers: dbPayload.offers,
                  price_single_pkr: dbPayload.price_single_pkr,
                  price_bundle_pkr: dbPayload.price_bundle_pkr,
                  bundle_savings_pkr: bundleSavings,
                  is_active: dbPayload.is_active,
                })
                .select(BASE_COLUMNS)
                .single();
            }
            if (sbRes.error) throw new Error(sbRes.error.message);
            savedProduct = sbRes.data as LiveProductRecord;
          } else {
            throw apiErr;
          }
        }

        if (savedProduct) {
          setProducts((prev) => [...prev, savedProduct!]);
          populateForm(savedProduct);
          setSuccessMessage('Product created and published directly to the live storefront.');
        }
      } else {
        try {
          const res = await adminFetch<{ product: LiveProductRecord }>(
            `/api/admin/products/${selectedId}`,
            {
              method: 'PATCH',
              body: JSON.stringify(payload),
            }
          );
          savedProduct = res.product;
        } catch (apiErr) {
          if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
            const { offer_unit: _unusedUnit, ...dbPayload } = payload;
            let sbRes = await supabaseClient
              .from('products')
              .update({
                ...dbPayload,
                bundle_savings_pkr: bundleSavings,
                updated_at: new Date().toISOString(),
              })
              .eq('id', selectedId)
              .select(EXTENDED_COLUMNS)
              .single();

            if (sbRes.error && isUndefinedColumnMessage(sbRes.error.message)) {
              const { free_delivery: _fd, delivery_fee_pkr: _df, ...midDbPayload } = dbPayload;
              sbRes = await supabaseClient
                .from('products')
                .update({
                  ...midDbPayload,
                  bundle_savings_pkr: bundleSavings,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', selectedId)
                .select(MID_COLUMNS)
                .single();
            }

            if (sbRes.error && isUndefinedColumnMessage(sbRes.error.message)) {
              sbRes = await supabaseClient
                .from('products')
                .update({
                  slug: dbPayload.slug,
                  title: dbPayload.title,
                  tagline: dbPayload.tagline,
                  description: dbPayload.description,
                  features: dbPayload.features,
                  specifications: dbPayload.specifications,
                  box_contents: dbPayload.box_contents,
                  how_to_use: dbPayload.how_to_use,
                  compatibility: dbPayload.compatibility,
                  price_single_pkr: dbPayload.price_single_pkr,
                  price_bundle_pkr: dbPayload.price_bundle_pkr,
                  bundle_savings_pkr: bundleSavings,
                  offers: dbPayload.offers,
                  is_active: dbPayload.is_active,
                  images: dbPayload.images,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', selectedId)
                .select(BASE_COLUMNS)
                .single();
            }

            if (sbRes.error) throw new Error(sbRes.error.message);
            savedProduct = sbRes.data as LiveProductRecord;
          } else {
            throw apiErr;
          }
        }

        if (savedProduct) {
          setProducts((prev) =>
            prev.map((p) => (p.id === savedProduct!.id ? savedProduct! : p))
          );
          populateForm(savedProduct);
          setSuccessMessage('Saved and published directly to the live storefront.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrArchive = async () => {
    if (mode !== 'edit' || !selectedId) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      let deleted = false;
      let archivedProduct: LiveProductRecord | undefined;

      try {
        const res = await adminFetch<{
          deleted?: boolean;
          archived?: boolean;
          product?: LiveProductRecord;
        }>(`/api/admin/products/${selectedId}`, { method: 'DELETE' });
        deleted = Boolean(res.deleted);
        archivedProduct = res.product;
      } catch (apiErr) {
        if (shouldFallbackToDirectSupabase(apiErr) && supabaseClient) {
          const delRes = await supabaseClient
            .from('products')
            .delete()
            .eq('id', selectedId);
          if (!delRes.error) {
            deleted = true;
          } else {
            const archRes = await supabaseClient
              .from('products')
              .update({ is_active: false, updated_at: new Date().toISOString() })
              .eq('id', selectedId)
              .select(BASE_COLUMNS)
              .single();
            if (archRes.error) throw new Error(archRes.error.message);
            archivedProduct = archRes.data as LiveProductRecord;
          }
        } else {
          throw apiErr;
        }
      }

      if (deleted) {
        const remaining = products.filter((p) => p.id !== selectedId);
        setProducts(remaining);
        if (remaining.length > 0) {
          populateForm(remaining[0]);
        } else {
          startCreateMode();
        }
        setSuccessMessage('Product deleted from catalog.');
      } else if (archivedProduct) {
        setProducts((prev) =>
          prev.map((p) => (p.id === archivedProduct!.id ? archivedProduct! : p))
        );
        populateForm(archivedProduct);
        setSuccessMessage(
          'Historical orders exist for this product, so it was hidden from the storefront to protect order history.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product.');
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center text-sm text-[#64748B]">
        Loading catalog products...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#07234B] tracking-tight">
            Products Catalog ({products.length})
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Add new items, upload photos/videos, and publish product details directly to the live store.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={startCreateMode}
            className="h-10 px-4 rounded-md bg-[#F47D15] hover:bg-[#DC6C0B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add New Product</span>
          </button>

          {mode === 'edit' && slug && (
            <a
              href={`/product/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-3.5 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#07234B] inline-flex items-center gap-1.5"
            >
              <span>View Live</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {/* Product Selector Strip */}
      {products.length > 0 && (
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-3">
          <div className="text-xs font-semibold text-[#64748B] mb-2.5 px-1">
            Select a product to edit
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
            {products.map((item) => {
              const isSelected = mode === 'edit' && selectedId === item.id;
              const thumb = item.images?.[0]?.src || `art:${item.slug}`;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSuccessMessage(null);
                    populateForm(item);
                  }}
                  className={`flex items-center gap-3 p-2.5 rounded-md border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#07234B] bg-[#F8FAFC] ring-1 ring-[#07234B]'
                      : 'border-[#E5E7EB] bg-white hover:border-[#008B8B]'
                  }`}
                >
                  <div className="w-11 h-11 rounded border border-[#E5E7EB] bg-[#F8FAFC] p-1 shrink-0 overflow-hidden flex items-center justify-center">
                    <ProductMediaImage
                      src={thumb}
                      alt={item.title}
                      slug={item.slug}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#07234B] truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate tabular-nums">
                      {item.category || 'Daily Essentials'} ·{' '}
                      {formatPkr(item.price_single_pkr)}
                    </p>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                      !item.is_active
                        ? 'bg-slate-100 text-slate-600'
                        : item.in_stock === false
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {!item.is_active
                      ? 'Hidden'
                      : item.in_stock === false
                      ? 'OOS'
                      : 'Live'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-md border border-[#008B8B]/30 bg-[#008B8B]/5 text-xs text-[#07234B] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#008B8B] shrink-0" />
            <span>{successMessage}</span>
          </div>
          {slug && (
            <a
              href={`/product/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#008B8B] hover:underline shrink-0"
            >
              Open Live →
            </a>
          )}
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
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
            <div>
              <h2 className="text-sm font-semibold text-[#07234B]">
                {mode === 'create' ? 'Create New Product' : 'Edit Product Details'}
              </h2>
              {slug && (
                <p className="text-xs text-[#64748B] mt-0.5">Live path: /product/{slug}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#07234B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-[#008B8B] rounded cursor-pointer"
                />
                <span>Active (Visible)</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#07234B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                  className="w-4 h-4 accent-[#008B8B] rounded cursor-pointer"
                />
                <span>In Stock</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#07234B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 accent-[#07234B] rounded cursor-pointer"
                />
                <span>Featured</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#07234B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFlashDeal}
                  onChange={(e) => setIsFlashDeal(e.target.checked)}
                  className="w-4 h-4 accent-[#F47D15] rounded cursor-pointer"
                />
                <span>Flash Deal</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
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
                placeholder="e.g. Automatic Water Dispenser Pump"
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
              />
            </div>

            <div>
              <label
                htmlFor="prod-category"
                className="block text-xs font-medium text-[#07234B] mb-1.5"
              >
                Category
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] bg-white text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                placeholder="Short one-line product benefit"
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
              />
            </div>

            <div>
              <label
                htmlFor="prod-slug"
                className="block text-xs font-medium text-[#07234B] mb-1.5"
              >
                URL Slug (/product/...)
              </label>
              <input
                id="prod-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto-generated-from-title"
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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

            <div>
              <label
                htmlFor="prod-features"
                className="block text-xs font-medium text-[#07234B] mb-1.5"
              >
                Key Features &amp; Highlights (one per line)
              </label>
              <textarea
                id="prod-features"
                rows={4}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                placeholder="One-touch automatic operation&#10;USB rechargeable battery"
                className="w-full p-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B]"
              />
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
            <h2 className="text-sm font-semibold text-[#07234B]">
              Pricing &amp; Bundle Offer (PKR)
            </h2>
            <div className="flex items-center gap-2">
              <label
                htmlFor="offer-unit"
                className="text-xs font-medium text-[#64748B]"
              >
                Package Unit:
              </label>
              <select
                id="offer-unit"
                value={offerUnit}
                onChange={(e) => setOfferUnit(e.target.value as OfferUnit)}
                className="h-8 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs font-semibold text-[#07234B]"
              >
                <option value="Piece">Piece (1 Piece / 2 Pieces)</option>
                <option value="Pair">Pair (1 Pair / 2 Pairs)</option>
                <option value="Set">Set (1 Set / 2 Sets)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="price-single"
                className="block text-xs font-medium text-[#07234B] mb-1.5"
              >
                1 {offerUnit} Price (Rs.)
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
                2 {offerUnit}s Bundle Price (Rs.)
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
              <label
                htmlFor="price-compare"
                className="block text-xs font-medium text-[#07234B] mb-1.5"
              >
                Compare-At Price (optional)
              </label>
              <input
                id="price-compare"
                type="number"
                min={0}
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                placeholder="e.g. 1950"
                className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] tabular-nums focus:outline-none focus:border-[#07234B]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#64748B] mb-1.5">
                2-{offerUnit} Savings
              </span>
              <div className="h-10 px-3 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] flex items-center text-sm font-semibold text-[#F47D15] tabular-nums">
                {bundleSavings > 0 ? `Save ${formatPkr(bundleSavings)}` : 'No discount'}
              </div>
            </div>
          </div>

          {/* Per-Product Delivery Charge Controls */}
          <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-[#07234B]">
                  Delivery Charge for This Product
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Choose Free Delivery or set a custom PKR delivery fee shown at checkout.
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded text-[11px] font-semibold tabular-nums ${
                  freeDelivery || deliveryFeePkr <= 0
                    ? 'bg-[#F0FDFA] text-[#008B8B] border border-[#008B8B]/20'
                    : 'bg-[#FFF7ED] text-[#C2410C] border border-[#F47D15]/30'
                }`}
              >
                {freeDelivery || deliveryFeePkr <= 0
                  ? 'Free Delivery'
                  : `Delivery: ${formatPkr(deliveryFeePkr)}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFreeDelivery(true);
                    setDeliveryFeePkr(0);
                  }}
                  className={`h-10 px-3 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                    freeDelivery
                      ? 'border-[#008B8B] bg-[#F0FDFA] text-[#007474]'
                      : 'border-[#D1D5DB] bg-white text-[#475569] hover:border-[#07234B]'
                  }`}
                >
                  Free Delivery
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFreeDelivery(false);
                    setDeliveryFeePkr((prev) => (prev > 0 ? prev : 200));
                  }}
                  className={`h-10 px-3 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                    !freeDelivery
                      ? 'border-[#F47D15] bg-[#FFF7ED] text-[#C2410C]'
                      : 'border-[#D1D5DB] bg-white text-[#475569] hover:border-[#07234B]'
                  }`}
                >
                  Paid Delivery (Custom Fee)
                </button>
              </div>

              <div>
                <label
                  htmlFor="delivery-fee-pkr"
                  className="block text-xs font-medium text-[#07234B] mb-1.5"
                >
                  Delivery Fee (Rs.)
                </label>
                <input
                  id="delivery-fee-pkr"
                  type="number"
                  min={0}
                  step={10}
                  disabled={freeDelivery}
                  value={freeDelivery ? 0 : deliveryFeePkr}
                  onChange={(e) => {
                    const val = Math.max(0, Math.round(Number(e.target.value || 0)));
                    setDeliveryFeePkr(Number.isFinite(val) ? val : 0);
                  }}
                  placeholder="e.g. 200"
                  className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] text-sm text-[#07234B] tabular-nums focus:outline-none focus:border-[#07234B]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Product Images & Video */}
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[#E5E7EB]">
            <h2 className="text-sm font-semibold text-[#07234B]">
              Product Photos &amp; Video Gallery ({images.length})
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Upload photos/videos directly from your device or paste any URL. Reorder items to pick the main card photo.
            </p>
          </div>

          <div className="space-y-3">
            {images.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className="p-3 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] flex flex-col sm:flex-row gap-3 sm:items-center"
              >
                <div className="w-16 h-16 rounded border border-[#E5E7EB] bg-white overflow-hidden shrink-0 flex items-center justify-center p-1">
                  {item.mediaType === 'video' ? (
                    <video
                      src={item.src}
                      muted
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ProductMediaImage
                      src={item.src}
                      alt={item.alt || item.caption}
                      slug={slug || 'product'}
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
                    placeholder="Caption / Alt label"
                    className="sm:col-span-3 h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                  />
                </div>

                <div className="flex items-center gap-1 shrink-0 flex-wrap">
                  <label
                    className={`h-8 px-2.5 rounded border border-[#008B8B] bg-white text-[11px] font-semibold text-[#007474] hover:bg-[#008B8B]/5 inline-flex items-center gap-1 cursor-pointer ${
                      uploadingKey === `replace-${idx}` ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    {uploadingKey === `replace-${idx}` ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Upload className="w-3 h-3" />
                    )}
                    <span>Replace</span>
                    <input
                      type="file"
                      accept="image/*,video/mp4,video/webm,video/quicktime"
                      className="hidden"
                      onChange={(e) => void handleReplaceMediaFile(idx, e)}
                    />
                  </label>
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

          {/* Add New Image/Media via Upload OR URL */}
          <div className="pt-3 border-t border-[#E5E7EB] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label
                className={`h-9 px-4 rounded-md bg-[#008B8B] hover:bg-[#007474] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  uploadingKey === 'new' ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                {uploadingKey === 'new' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading Media...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photos / Video from Device</span>
                  </>
                )}
                <input
                  type="file"
                  multiple
                  accept="image/*,video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => void handleUploadNewMediaFile(e)}
                />
              </label>

              <span className="text-[11px] text-[#64748B]">
                Supports JPG, PNG, WebP, MP4, WebM (up to 25 MB)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <input
                type="text"
                value={newMediaSrc}
                onChange={(e) => setNewMediaSrc(e.target.value)}
                placeholder="Or paste media URL (/assets/... or https://...)"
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
                <span>Add URL</span>
              </button>
            </div>
          </div>
        </div>

        {/* Rich Product Sections (Specs, Box Contents, How to Use, Compatibility, FAQs) */}
        <div className="bg-white border border-[#E5E7EB] rounded-lg divide-y divide-[#E5E7EB]">
          <div className="px-5 py-4">
            <h2 className="text-sm font-semibold text-[#07234B]">
              Product Page Details (Specifications, Box Contents, Steps, Compatibility &amp; FAQs)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Expand any section below to customize what shoppers see on this product&apos;s page.
            </p>
          </div>

          {/* 1. Specifications */}
          <div>
            <button
              type="button"
              onClick={() => setOpenSection(openSection === 'specs' ? null : 'specs')}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F8FAFC] cursor-pointer"
            >
              <span className="text-xs font-semibold text-[#07234B]">
                Product Specifications ({specifications.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#64748B] transition-transform ${
                  openSection === 'specs' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSection === 'specs' && (
              <div className="px-5 pb-5 space-y-2.5">
                {specifications.map((spec, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={spec.label}
                      onChange={(e) =>
                        setSpecifications((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, label: e.target.value } : row
                          )
                        )
                      }
                      placeholder="Label (e.g. Material)"
                      className="sm:col-span-5 h-9 px-2.5 rounded border border-[#D1D5DB] text-xs text-[#07234B]"
                    />
                    <input
                      type="text"
                      value={spec.value}
                      onChange={(e) =>
                        setSpecifications((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, value: e.target.value } : row
                          )
                        )
                      }
                      placeholder="Value (e.g. Soft Silicone)"
                      className="sm:col-span-6 h-9 px-2.5 rounded border border-[#D1D5DB] text-xs text-[#07234B]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSpecifications((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Delete specification"
                      className="sm:col-span-1 h-9 rounded border border-[#D1D5DB] text-[#B91C1C] hover:bg-red-50 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setSpecifications((prev) => [...prev, { label: '', value: '' }])
                  }
                  className="h-8 px-3 rounded border border-[#008B8B] text-xs font-semibold text-[#007474] hover:bg-[#008B8B]/5 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Specification</span>
                </button>
              </div>
            )}
          </div>

          {/* 2. What's in the Box */}
          <div>
            <button
              type="button"
              onClick={() => setOpenSection(openSection === 'box' ? null : 'box')}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F8FAFC] cursor-pointer"
            >
              <span className="text-xs font-semibold text-[#07234B]">
                What&apos;s in the Box ({boxContents.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#64748B] transition-transform ${
                  openSection === 'box' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSection === 'box' && (
              <div className="px-5 pb-5 space-y-2.5">
                {boxContents.map((box, idx) => (
                  <div key={box.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={box.name}
                      onChange={(e) =>
                        setBoxContents((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, name: e.target.value } : row
                          )
                        )
                      }
                      placeholder="Included item name"
                      className="sm:col-span-6 h-9 px-2.5 rounded border border-[#D1D5DB] text-xs text-[#07234B]"
                    />
                    <input
                      type="text"
                      value={box.quantityLabel}
                      onChange={(e) =>
                        setBoxContents((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, quantityLabel: e.target.value } : row
                          )
                        )
                      }
                      placeholder="1 Piece"
                      className="sm:col-span-3 h-9 px-2.5 rounded border border-[#D1D5DB] text-xs text-[#07234B]"
                    />
                    <select
                      value={box.icon || 'pump'}
                      onChange={(e) =>
                        setBoxContents((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, icon: e.target.value as BoxContentItem['icon'] }
                              : row
                          )
                        )
                      }
                      className="sm:col-span-2 h-9 px-2 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                    >
                      <option value="pump">Unit Icon</option>
                      <option value="pipe">Tube Icon</option>
                      <option value="cable">Cable Icon</option>
                      <option value="spout">Part Icon</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setBoxContents((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove box item"
                      className="sm:col-span-1 h-9 rounded border border-[#D1D5DB] text-[#B91C1C] hover:bg-red-50 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setBoxContents((prev) => [
                      ...prev,
                      {
                        id: `box-${Date.now()}`,
                        name: '',
                        quantityLabel: `1 ${offerUnit}`,
                        icon: 'pump',
                      },
                    ])
                  }
                  className="h-8 px-3 rounded border border-[#008B8B] text-xs font-semibold text-[#007474] hover:bg-[#008B8B]/5 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Box Item</span>
                </button>
              </div>
            )}
          </div>

          {/* 3. How to Use */}
          <div>
            <button
              type="button"
              onClick={() => setOpenSection(openSection === 'howto' ? null : 'howto')}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F8FAFC] cursor-pointer"
            >
              <span className="text-xs font-semibold text-[#07234B]">
                How to Use Steps ({howToUse.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#64748B] transition-transform ${
                  openSection === 'howto' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSection === 'howto' && (
              <div className="px-5 pb-5 space-y-3">
                {howToUse.map((step, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded border border-[#E5E7EB] bg-[#F8FAFC] space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={step.stepNumber}
                        onChange={(e) =>
                          setHowToUse((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, stepNumber: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Step 1"
                        className="sm:col-span-3 h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                      />
                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) =>
                          setHowToUse((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, title: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Step title"
                        className="sm:col-span-8 h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setHowToUse((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Delete step"
                        className="sm:col-span-1 h-9 rounded border border-[#D1D5DB] bg-white text-[#B91C1C] hover:bg-red-50 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={step.description}
                      onChange={(e) =>
                        setHowToUse((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, description: e.target.value } : row
                          )
                        )
                      }
                      placeholder="Step instructions"
                      className="w-full p-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setHowToUse((prev) => [
                      ...prev,
                      {
                        stepNumber: `Step ${prev.length + 1}`,
                        title: '',
                        description: '',
                        icon: 'attach',
                      },
                    ])
                  }
                  className="h-8 px-3 rounded border border-[#008B8B] text-xs font-semibold text-[#007474] hover:bg-[#008B8B]/5 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Usage Step</span>
                </button>
              </div>
            )}
          </div>

          {/* 4. Compatibility / Fit Info */}
          <div>
            <button
              type="button"
              onClick={() => setOpenSection(openSection === 'compat' ? null : 'compat')}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F8FAFC] cursor-pointer"
            >
              <span className="text-xs font-semibold text-[#07234B]">
                Compatibility &amp; Care Notes
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#64748B] transition-transform ${
                  openSection === 'compat' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSection === 'compat' && (
              <div className="px-5 pb-5 space-y-3">
                <input
                  type="text"
                  value={compatHeading}
                  onChange={(e) => setCompatHeading(e.target.value)}
                  placeholder="Section Heading"
                  className="w-full h-9 px-3 rounded border border-[#D1D5DB] text-xs text-[#07234B]"
                />
                <textarea
                  rows={3}
                  value={compatDescription}
                  onChange={(e) => setCompatDescription(e.target.value)}
                  placeholder="Compatibility / sizing description"
                  className="w-full p-2.5 rounded border border-[#D1D5DB] text-xs text-[#07234B]"
                />
                <input
                  type="text"
                  value={compatNote}
                  onChange={(e) => setCompatNote(e.target.value)}
                  placeholder="Optional care or disclaimer note"
                  className="w-full h-9 px-3 rounded border border-[#D1D5DB] text-xs text-[#07234B]"
                />
              </div>
            )}
          </div>

          {/* 5. Product FAQs */}
          <div>
            <button
              type="button"
              onClick={() => setOpenSection(openSection === 'faqs' ? null : 'faqs')}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F8FAFC] cursor-pointer"
            >
              <span className="text-xs font-semibold text-[#07234B]">
                Product FAQs ({faqItems.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#64748B] transition-transform ${
                  openSection === 'faqs' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSection === 'faqs' && (
              <div className="px-5 pb-5 space-y-3">
                {faqItems.map((faq, idx) => (
                  <div
                    key={faq.id || idx}
                    className="p-3 rounded border border-[#E5E7EB] bg-[#F8FAFC] space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) =>
                          setFaqItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, question: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Question"
                        className="flex-1 h-9 px-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setFaqItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Delete FAQ"
                        className="w-9 h-9 rounded border border-[#D1D5DB] bg-white text-[#B91C1C] hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) =>
                        setFaqItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, answer: e.target.value } : row
                          )
                        )
                      }
                      placeholder="Answer"
                      className="w-full p-2.5 rounded border border-[#D1D5DB] bg-white text-xs text-[#07234B]"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setFaqItems((prev) => [
                      ...prev,
                      { id: `faq-${Date.now()}`, question: '', answer: '' },
                    ])
                  }
                  className="h-8 px-3 rounded border border-[#008B8B] text-xs font-semibold text-[#007474] hover:bg-[#008B8B]/5 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add FAQ</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {mode === 'edit' && selectedId ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteOrArchive}
                className={`h-11 px-4 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  confirmDelete
                    ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                    : 'border-red-200 bg-white text-[#B91C1C] hover:bg-red-50'
                }`}
              >
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {confirmDelete ? 'Click Again to Confirm Delete' : 'Delete Product'}
                </span>
              </button>
              {confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-11 px-3 text-xs text-[#64748B] hover:text-[#07234B] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={saving || Boolean(uploadingKey)}
            className="h-11 px-6 rounded-md bg-[#07234B] hover:bg-[#051A38] disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>
                  {mode === 'create' ? 'Publishing Product...' : 'Publishing Changes...'}
                </span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>
                  {mode === 'create' ? 'Create & Publish Product' : 'Save & Publish Live'}
                </span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
