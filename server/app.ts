import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import {
  type AuthenticatedAdminRequest,
  requireAuthorizedAdmin,
} from './authMiddleware.ts';
import {
  isVercelDeploymentRequest,
  requireVercelDeployment,
} from './deploymentGuard.ts';
import {
  sendMetaCapiOrderDeliveredEvent,
  sendMetaCapiPurchaseEvent,
} from './metaCapi.ts';
import {
  getMissingServerSupabaseConfigMessage,
  getServerConfigStatus,
  getServerSupabaseClients,
} from './supabase.ts';

import {
  DEFAULT_CATALOG_PRODUCTS,
  type SeedCatalogProduct,
} from './defaultCatalog.ts';
import {
  DEFAULT_SERVER_STOREFRONT_CONTENT,
  sanitizeStorefrontContent,
} from './storefrontSettings.ts';

dotenv.config();

const VALID_ORDER_STATUSES = [
  'New',
  'Confirmed',
  'Dispatched',
  'Delivered',
  'Returned',
  'Cancelled',
] as const;

type OrderStatus = (typeof VALID_ORDER_STATUSES)[number];

const VALID_PRODUCT_CATEGORIES = [
  'Daily Essentials',
  'Tech & Gadgets',
  'Health & Wellness',
] as const;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PRODUCT_EXTENDED_COLUMNS =
  'id, slug, title, tagline, category, description, features, specifications, box_contents, how_to_use, compatibility, faq_items, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, compare_at_single_pkr, free_delivery, delivery_fee_pkr, is_featured, is_flash_deal, in_stock, is_active, created_at, updated_at';

const PRODUCT_BASE_COLUMNS =
  'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active, created_at, updated_at';

const PRODUCT_MID_COLUMNS =
  'id, slug, title, tagline, category, description, features, specifications, box_contents, how_to_use, compatibility, faq_items, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, compare_at_single_pkr, is_featured, is_flash_deal, in_stock, is_active, created_at, updated_at';

const ORDER_EXTENDED_COLUMNS =
  'id, order_number, product_id, product_slug, product_title, offer_id, offer_label, pieces_per_offer, quantity, total_pieces, unit_price_pkr, subtotal_pkr, delivery_fee_pkr, total_pkr, line_items, customer_name, customer_phone, city, delivery_address, payment_method, status, created_at, updated_at';

const ORDER_MID_COLUMNS =
  'id, order_number, product_id, product_slug, product_title, offer_id, offer_label, pieces_per_offer, quantity, total_pieces, unit_price_pkr, total_pkr, line_items, customer_name, customer_phone, city, delivery_address, payment_method, status, created_at, updated_at';

const ORDER_LEGACY_COLUMNS =
  'id, order_number, product_id, product_title, offer_id, offer_label, pieces_per_offer, quantity, total_pieces, unit_price_pkr, total_pkr, customer_name, customer_phone, city, delivery_address, payment_method, status, created_at, updated_at';

const OVERVIEW_ORDER_EXTENDED_COLUMNS =
  'id, order_number, product_id, product_slug, product_title, offer_label, quantity, total_pieces, subtotal_pkr, delivery_fee_pkr, total_pkr, line_items, customer_name, customer_phone, city, status, created_at';

const OVERVIEW_ORDER_MID_COLUMNS =
  'id, order_number, product_id, product_slug, product_title, offer_label, quantity, total_pieces, total_pkr, line_items, customer_name, customer_phone, city, status, created_at';

const OVERVIEW_ORDER_LEGACY_COLUMNS =
  'id, order_number, product_title, offer_label, quantity, total_pieces, total_pkr, customer_name, customer_phone, city, status, created_at';

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomPart = crypto.randomInt(1000, 9999);
  return `EF-${datePart}-${randomPart}`;
}

function slugifyProductTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || `product-${Date.now()}`;
}

interface OrderOfferInfo {
  id: string;
  label: string;
  pieces: number;
  pricePkr: number;
}

interface ProductDbRow {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  category?: string;
  description: string;
  features: unknown;
  specifications: unknown;
  box_contents: unknown;
  how_to_use: unknown;
  compatibility: unknown;
  faq_items?: unknown;
  images: unknown;
  offers: unknown;
  price_single_pkr: number;
  price_bundle_pkr: number;
  bundle_savings_pkr: number;
  compare_at_single_pkr?: number | null;
  free_delivery?: boolean;
  delivery_fee_pkr?: number;
  is_featured?: boolean;
  is_flash_deal?: boolean;
  in_stock?: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

const FALLBACK_BY_SLUG = new Map<string, SeedCatalogProduct>(
  DEFAULT_CATALOG_PRODUCTS.map((p) => [p.slug, p])
);

function enrichProductRow(row: ProductDbRow) {
  const seed = FALLBACK_BY_SLUG.get(row.slug);
  const hasOnlyPlaceholderArt =
    Array.isArray(row.images) &&
    (row.images.length === 0 ||
      row.images.every((img) => {
        const src =
          img && typeof img === 'object' ? String((img as Record<string, unknown>).src || '') : '';
        return src.startsWith('art:');
      }));

  return {
    ...row,
    images:
      hasOnlyPlaceholderArt && seed?.images && seed.images.length > 0
        ? seed.images
        : row.images,
    category: row.category || seed?.category || 'Daily Essentials',
    compare_at_single_pkr:
      row.compare_at_single_pkr !== undefined
        ? row.compare_at_single_pkr
        : seed?.compare_at_single_pkr ?? null,
    free_delivery: typeof row.free_delivery === 'boolean' ? row.free_delivery : true,
    delivery_fee_pkr:
      row.free_delivery === false &&
      typeof row.delivery_fee_pkr === 'number' &&
      Number.isFinite(row.delivery_fee_pkr)
        ? Math.max(0, Math.round(row.delivery_fee_pkr))
        : 0,
    is_featured:
      typeof row.is_featured === 'boolean' ? row.is_featured : seed?.is_featured ?? false,
    is_flash_deal:
      typeof row.is_flash_deal === 'boolean'
        ? row.is_flash_deal
        : seed?.is_flash_deal ?? false,
    in_stock: typeof row.in_stock === 'boolean' ? row.in_stock : seed?.in_stock ?? true,
    specifications:
      Array.isArray(row.specifications) && row.specifications.length > 0
        ? row.specifications
        : seed?.specifications || [],
    box_contents:
      Array.isArray(row.box_contents) && row.box_contents.length > 0
        ? row.box_contents
        : seed?.box_contents || [],
    how_to_use:
      Array.isArray(row.how_to_use) && row.how_to_use.length > 0
        ? row.how_to_use
        : seed?.how_to_use || [],
    compatibility:
      row.compatibility &&
      typeof row.compatibility === 'object' &&
      Object.keys(row.compatibility as Record<string, unknown>).length > 0
        ? row.compatibility
        : seed?.compatibility || {},
    faq_items:
      Array.isArray(row.faq_items) && row.faq_items.length > 0
        ? row.faq_items
        : seed?.faq_items || [],
  };
}

function isUndefinedColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === '42703' || err.code === 'PGRST204') return true;
  const msg = (err.message || '').toLowerCase();
  return msg.includes('column') && msg.includes('does not exist');
}

function resolveProductOffers(product: ProductDbRow): OrderOfferInfo[] {
  const defaultOffers: OrderOfferInfo[] = [
    {
      id: 'single',
      label: '1 Piece',
      pieces: 1,
      pricePkr: Number(product.price_single_pkr || 1500),
    },
    {
      id: 'bundle-2',
      label: '2 Pieces',
      pieces: 2,
      pricePkr: Number(product.price_bundle_pkr || 2800),
    },
  ];

  if (!Array.isArray(product.offers) || product.offers.length === 0) {
    return defaultOffers;
  }

  const parsed: OrderOfferInfo[] = [];
  for (const raw of product.offers) {
    if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      const id = String(obj.id || '').trim();
      const label = String(obj.label || '').trim();
      const pieces = Math.max(1, Math.round(Number(obj.pieces || 1)));
      const pricePkr = Math.max(0, Math.round(Number(obj.pricePkr || 0)));
      if (id && label && pricePkr > 0) {
        parsed.push({ id, label, pieces, pricePkr });
      }
    }
  }

  return parsed.length > 0 ? parsed : defaultOffers;
}

function isPermissionOrRlsError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === '42501') return true;
  const msg = (err.message || '').toLowerCase();
  return (
    msg.includes('permission denied') ||
    msg.includes('row-level security') ||
    msg.includes('insufficient privilege')
  );
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  const VALID_REVIEW_STATUSES = ['pending', 'approved', 'rejected'] as const;
  type ReviewStatus = (typeof VALID_REVIEW_STATUSES)[number];

  interface ReviewDbRow {
    id: string;
    product_id: string | null;
    customer_name: string;
    city: string;
    comment: string;
    status: ReviewStatus;
    created_at: string;
    updated_at?: string;
  }

  function mapReviewRow(row: ReviewDbRow) {
    return {
      id: row.id,
      name: row.customer_name,
      city: row.city || undefined,
      rating: 0,
      comment: row.comment,
      status: row.status,
      createdAtIso: row.created_at,
    };
  }

  // =========================================================================
  // Health & Config Status
  // =========================================================================
  app.get('/api/health', async (req: Request, res: Response) => {
    const config = getServerConfigStatus();
    const { admin, pub } = getServerSupabaseClients();
    const client = admin || pub;
    const deploymentCheck = isVercelDeploymentRequest(req);
    const missingConfig = getMissingServerSupabaseConfigMessage();

    let supabaseReachable = false;
    let schemaReady = false;
    let schemaError: string | null = missingConfig || null;

    if (client && deploymentCheck.allowed) {
      try {
        const [prodRes, ratingsRes, reviewsRes] = await Promise.all([
          client.from('products').select('id').limit(1),
          client.from('ratings').select('id').limit(1),
          client.from('reviews').select('id').limit(1),
        ]);
        supabaseReachable = true;
        const firstErr = prodRes.error || ratingsRes.error || reviewsRes.error;
        if (!firstErr) {
          schemaReady = true;
        } else {
          schemaError = firstErr.message;
        }
      } catch (err) {
        schemaError = err instanceof Error ? err.message : 'Unable to reach Supabase';
      }
    }

    res.json({
      ok: true,
      deploymentAllowed: deploymentCheck.allowed,
      config,
      supabaseReachable,
      schemaReady,
      schemaError,
    });
  });

  app.get('/api/admin/config-status', (req: Request, res: Response) => {
    res.json({
      config: getServerConfigStatus(),
      deploymentAllowed: isVercelDeploymentRequest(req).allowed,
    });
  });

  // =========================================================================
  // Public Storefront: Multi-Category Catalog, Single Product & CMS Content
  // =========================================================================
  app.get('/api/products', requireVercelDeployment, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const { admin, pub } = getServerSupabaseClients();
    const candidates = [admin, pub].filter(
      (c): c is NonNullable<typeof c> => Boolean(c)
    );

    const categoryFilter = String(req.query.category || '').trim();
    const searchQuery = String(req.query.q || '').trim().toLowerCase();
    const featuredOnly = req.query.featured === 'true';
    const dealOnly = req.query.deal === 'true';

    const applyFilters = (list: ReturnType<typeof enrichProductRow>[]) =>
      list.filter((p) => {
        if (categoryFilter && categoryFilter !== 'all' && p.category !== categoryFilter) {
          return false;
        }
        if (featuredOnly && !p.is_featured) return false;
        if (dealOnly && !p.is_flash_deal) return false;
        if (searchQuery) {
          const hay = `${p.title} ${p.tagline} ${p.category} ${p.description}`.toLowerCase();
          if (!hay.includes(searchQuery)) return false;
        }
        return true;
      });

    if (candidates.length === 0) {
      const enrichedFallback = DEFAULT_CATALOG_PRODUCTS.map((p) =>
        enrichProductRow(p as unknown as ProductDbRow)
      );
      res.json({
        configured: false,
        products: applyFilters(enrichedFallback),
        error: getMissingServerSupabaseConfigMessage(),
      });
      return;
    }

    let dbRows: ProductDbRow[] | null = null;
    let usedClient: NonNullable<typeof admin | typeof pub> | null = null;
    let lastError: { message?: string } | null = null;

    for (const client of candidates) {
      let queryRes: {
        data: unknown;
        error: { code?: string; message?: string } | null;
      } = await client
        .from('products')
        .select(PRODUCT_EXTENDED_COLUMNS)
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      if (queryRes.error && isUndefinedColumnError(queryRes.error)) {
        queryRes = await client
          .from('products')
          .select(PRODUCT_MID_COLUMNS)
          .eq('is_active', true)
          .order('created_at', { ascending: true });
      }

      if (queryRes.error && isUndefinedColumnError(queryRes.error)) {
        queryRes = await client
          .from('products')
          .select(PRODUCT_BASE_COLUMNS)
          .eq('is_active', true)
          .order('created_at', { ascending: true });
      }

      if (!queryRes.error && Array.isArray(queryRes.data)) {
        dbRows = queryRes.data as ProductDbRow[];
        usedClient = client;
        break;
      }
      lastError = queryRes.error;
    }

    if (!dbRows) {
      const enrichedFallback = DEFAULT_CATALOG_PRODUCTS.map((p) =>
        enrichProductRow(p as unknown as ProductDbRow)
      );
      res.json({
        configured: true,
        schemaReady: false,
        products: applyFilters(enrichedFallback),
        error: lastError?.message,
      });
      return;
    }

    const enrichedDb = dbRows.map(enrichProductRow);
    const knownDbSlugs = new Set(enrichedDb.map((p) => p.slug));

    // Check all DB slugs (including hidden is_active = false rows when admin client is available)
    // so intentionally hidden or archived products are not re-injected from fallback defaults.
    if (admin || usedClient) {
      const slugInspector = admin || usedClient!;
      const { data: allSlugs } = await slugInspector.from('products').select('slug');
      if (Array.isArray(allSlugs)) {
        for (const s of allSlugs) {
          if (s && typeof s.slug === 'string') {
            knownDbSlugs.add(s.slug);
          }
        }
      }
    }

    // Only inject curated defaults if genuinely not yet seeded into public.products
    const merged = [
      ...enrichedDb,
      ...DEFAULT_CATALOG_PRODUCTS.filter((seed) => !knownDbSlugs.has(seed.slug)).map((seed) =>
        enrichProductRow(seed as unknown as ProductDbRow)
      ),
    ];

    res.json({
      configured: true,
      schemaReady: true,
      products: applyFilters(merged),
    });
  });

  app.get('/api/product', requireVercelDeployment, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const requestedSlug = String(req.query.slug || '').trim();
    const { admin, pub } = getServerSupabaseClients();
    const candidates = [admin, pub].filter(
      (c): c is NonNullable<typeof c> => Boolean(c)
    );

    if (candidates.length === 0) {
      const seed = requestedSlug
        ? FALLBACK_BY_SLUG.get(requestedSlug) || DEFAULT_CATALOG_PRODUCTS[0]
        : DEFAULT_CATALOG_PRODUCTS[0];
      res.json({
        configured: false,
        product: seed || null,
        error: getMissingServerSupabaseConfigMessage(),
      });
      return;
    }

    try {
      let lastError: { message?: string } | null = null;
      for (const client of candidates) {
        const buildQuery = (columns: string) => {
          let q = client
            .from('products')
            .select(columns)
            .eq('is_active', true);
          if (requestedSlug) {
            q = q.eq('slug', requestedSlug);
          } else {
            q = q.order('created_at', { ascending: true });
          }
          return q.limit(1).maybeSingle();
        };

        let result = await buildQuery(PRODUCT_EXTENDED_COLUMNS);
        if (result.error && isUndefinedColumnError(result.error)) {
          result = await buildQuery(PRODUCT_MID_COLUMNS);
        }
        if (result.error && isUndefinedColumnError(result.error)) {
          result = await buildQuery(PRODUCT_BASE_COLUMNS);
        }

        if (!result.error) {
          if (result.data) {
            res.json({
              configured: true,
              product: enrichProductRow(result.data as unknown as ProductDbRow),
              schemaReady: true,
            });
            return;
          }
          if (requestedSlug && FALLBACK_BY_SLUG.has(requestedSlug)) {
            let isExplicitlyHidden = false;
            if (admin) {
              const { data: hiddenCheck } = await admin
                .from('products')
                .select('id')
                .eq('slug', requestedSlug)
                .limit(1)
                .maybeSingle();
              if (hiddenCheck?.id) {
                isExplicitlyHidden = true;
              }
            }
            if (!isExplicitlyHidden) {
              res.json({
                configured: true,
                product: enrichProductRow(
                  FALLBACK_BY_SLUG.get(requestedSlug)! as unknown as ProductDbRow
                ),
                schemaReady: true,
              });
              return;
            }
          }
          res.json({ configured: true, product: null, schemaReady: true });
          return;
        }
        lastError = result.error;
      }

      res.json({
        configured: true,
        product: null,
        schemaReady: false,
        error: lastError?.message,
      });
    } catch {
      res.json({ configured: true, product: null });
    }
  });

  app.get(
    '/api/storefront-content',
    requireVercelDeployment,
    async (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      const { admin, pub } = getServerSupabaseClients();
      const candidates = [admin, pub].filter(
        (c): c is NonNullable<typeof c> => Boolean(c)
      );

      if (candidates.length === 0) {
        res.json({
          configured: false,
          content: DEFAULT_SERVER_STOREFRONT_CONTENT,
        });
        return;
      }

      for (const client of candidates) {
        try {
          const { data, error } = await client
            .from('storefront_settings')
            .select('content, updated_at')
            .eq('id', 'default')
            .maybeSingle();

          if (!error) {
            const merged = sanitizeStorefrontContent(
              data?.content,
              data?.updated_at ? String(data.updated_at) : undefined
            );
            res.json({
              configured: true,
              schemaReady: true,
              content: merged,
            });
            return;
          }
        } catch {
          // Try next client or default
        }
      }

      res.json({
        configured: true,
        schemaReady: false,
        content: DEFAULT_SERVER_STOREFRONT_CONTENT,
      });
    }
  );

  // =========================================================================
  // Public Storefront: Independent Star Ratings (Overall + Per-Product)
  // =========================================================================
  app.get('/api/ratings', requireVercelDeployment, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const productIdParam = String(req.query.productId || '').trim();
    const { admin, pub } = getServerSupabaseClients();
    const client = admin || pub;
    if (!client) {
      res.json({ ratings: [], average: 0, count: 0, byProductId: {} });
      return;
    }

    try {
      const { data, error } = await client
        .from('ratings')
        .select('product_id, rating')
        .order('created_at', { ascending: false })
        .limit(1500);

      if (error || !Array.isArray(data)) {
        res.json({ ratings: [], average: 0, count: 0, byProductId: {} });
        return;
      }

      const byProductMap: Record<string, number[]> = {};
      const filteredValues: number[] = [];

      for (const row of data) {
        const val = Number(row.rating);
        if (!Number.isFinite(val) || val < 1 || val > 5) continue;
        const pid = row.product_id ? String(row.product_id) : 'default';
        if (!byProductMap[pid]) byProductMap[pid] = [];
        byProductMap[pid].push(val);

        if (!productIdParam || pid === productIdParam) {
          filteredValues.push(val);
        }
      }

      const byProductId: Record<string, { average: number; count: number }> = {};
      for (const [pid, vals] of Object.entries(byProductMap)) {
        const sum = vals.reduce((acc, v) => acc + v, 0);
        byProductId[pid] = {
          average: vals.length > 0 ? sum / vals.length : 0,
          count: vals.length,
        };
      }

      const count = filteredValues.length;
      const average =
        count > 0 ? filteredValues.reduce((sum, val) => sum + val, 0) / count : 0;

      res.json({ ratings: filteredValues, average, count, byProductId });
    } catch {
      res.json({ ratings: [], average: 0, count: 0, byProductId: {} });
    }
  });

  app.post('/api/ratings', requireVercelDeployment, async (req: Request, res: Response) => {
    const { admin, pub } = getServerSupabaseClients();
    const client = admin || pub;
    if (!client) {
      res.status(503).json({
        error:
          getMissingServerSupabaseConfigMessage() ||
          'Missing Supabase configuration on the server.',
      });
      return;
    }

    const body = req.body as { rating?: number; productId?: string; slug?: string };
    const rawRating = Math.round(Number(body?.rating));
    if (!Number.isFinite(rawRating) || rawRating < 1 || rawRating > 5) {
      res.status(400).json({ error: 'Please select a star rating from 1 to 5.' });
      return;
    }

    const clients = [admin, pub].filter((c): c is NonNullable<typeof c> => Boolean(c));
    let productId: string | null =
      body.productId && UUID_REGEX.test(body.productId) ? body.productId : null;

    if (!productId) {
      for (const c of clients) {
        try {
          let q = c.from('products').select('id').eq('is_active', true);
          if (body.slug) {
            q = q.eq('slug', String(body.slug).trim());
          } else {
            q = q.order('created_at', { ascending: true });
          }
          const { data: product, error } = await q.limit(1).maybeSingle();
          if (!error && product?.id) {
            productId = product.id;
            break;
          }
        } catch {
          // Optional foreign key can remain null if product lookup fails
        }
      }
    }

    let activeClient = client;
    let insertErr: { code?: string; message?: string } | null = null;
    for (const c of clients) {
      const resInsert = await c
        .from('ratings')
        .insert({ product_id: productId, rating: rawRating });
      insertErr = resInsert.error;
      if (!insertErr) {
        activeClient = c;
        break;
      }
      if (!isPermissionOrRlsError(insertErr)) {
        break;
      }
    }

    if (insertErr) {
      res.status(500).json({ error: insertErr.message || 'Unable to save rating.' });
      return;
    }

    let allQuery = activeClient
      .from('ratings')
      .select('rating')
      .order('created_at', { ascending: false })
      .limit(1000);
    if (productId) {
      allQuery = allQuery.eq('product_id', productId);
    }

    const { data: allRows } = await allQuery;

    const values = Array.isArray(allRows)
      ? allRows
          .map((row) => Number(row.rating))
          .filter((val) => Number.isFinite(val) && val >= 1 && val <= 5)
      : [rawRating];
    const count = values.length;
    const average =
      count > 0 ? values.reduce((sum, val) => sum + val, 0) / count : rawRating;

    res.status(201).json({ rating: rawRating, ratings: values, average, count });
  });

  // =========================================================================
  // Public Storefront: Approved Written Reviews & Submission (Pending)
  // =========================================================================
  app.get('/api/reviews', requireVercelDeployment, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const productIdParam = String(req.query.productId || '').trim();
    const { admin, pub } = getServerSupabaseClients();
    const client = admin || pub;
    if (!client) {
      res.json({ reviews: [] });
      return;
    }

    try {
      let query = client
        .from('reviews')
        .select('id, product_id, customer_name, city, comment, status, created_at')
        .eq('status', 'approved')
        .order('created_at', { ascending: false })
        .limit(200);

      if (productIdParam && UUID_REGEX.test(productIdParam)) {
        query = query.or(`product_id.eq.${productIdParam},product_id.is.null`);
      }

      const { data, error } = await query;

      if (error || !Array.isArray(data)) {
        res.json({ reviews: [] });
        return;
      }

      res.json({
        reviews: (data as ReviewDbRow[]).map((row) => ({
          ...mapReviewRow(row),
          productId: row.product_id || undefined,
        })),
      });
    } catch {
      res.json({ reviews: [] });
    }
  });

  app.post('/api/reviews', requireVercelDeployment, async (req: Request, res: Response) => {
    const { admin, pub } = getServerSupabaseClients();
    const client = admin || pub;
    if (!client) {
      res.status(503).json({
        error:
          getMissingServerSupabaseConfigMessage() ||
          'Missing Supabase configuration on the server.',
      });
      return;
    }

    const body = req.body as {
      name?: string;
      city?: string;
      comment?: string;
      productId?: string;
      slug?: string;
    };
    const name = String(body.name || '').trim();
    const city = String(body.city || '').trim();
    const comment = String(body.comment || '').trim();

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your name (2–80 characters).' });
      return;
    }
    if (city.length > 60) {
      res.status(400).json({ error: 'City must be under 60 characters.' });
      return;
    }
    if (comment.length < 10 || comment.length > 500) {
      res.status(400).json({ error: 'Please write 10–500 characters in your feedback.' });
      return;
    }

    const clients = [admin, pub].filter((c): c is NonNullable<typeof c> => Boolean(c));
    let productId: string | null =
      body.productId && UUID_REGEX.test(body.productId) ? body.productId : null;

    if (!productId) {
      for (const c of clients) {
        try {
          let q = c.from('products').select('id').eq('is_active', true);
          if (body.slug) {
            q = q.eq('slug', String(body.slug).trim());
          } else {
            q = q.order('created_at', { ascending: true });
          }
          const { data: product, error } = await q.limit(1).maybeSingle();
          if (!error && product?.id) {
            productId = product.id;
            break;
          }
        } catch {
          // Optional product reference
        }
      }
    }

    const newReviewPayload = {
      product_id: productId,
      customer_name: name,
      city,
      comment,
      status: 'pending' as const,
    };

    let insertedRow: ReviewDbRow | null = null;
    let insertErr: { code?: string; message?: string } | null = null;

    if (admin) {
      const { data: inserted, error: adminErr } = await admin
        .from('reviews')
        .insert(newReviewPayload)
        .select('id, product_id, customer_name, city, comment, status, created_at')
        .maybeSingle();

      insertErr = adminErr;
      insertedRow = (inserted as ReviewDbRow | null) || null;
    }

    if ((!admin || (insertErr && isPermissionOrRlsError(insertErr))) && pub) {
      const { error: pubErr } = await pub
        .from('reviews')
        .insert(newReviewPayload);
      insertErr = pubErr;
      insertedRow = null;
    }

    if (insertErr) {
      res.status(500).json({ error: insertErr.message || 'Unable to submit review.' });
      return;
    }

    res.status(201).json({
      review: insertedRow
        ? mapReviewRow(insertedRow)
        : {
            id: crypto.randomUUID(),
            productId: productId || undefined,
            name,
            city: city || undefined,
            rating: 0,
            comment,
            status: 'pending',
            createdAtIso: new Date().toISOString(),
          },
    });
  });

  // =========================================================================
  // Public Checkout: Submit Cash on Delivery Order (Server-Validated)
  // =========================================================================
  app.post('/api/orders', requireVercelDeployment, async (req: Request, res: Response) => {
    const { admin: activeAdminClient, pub: activePublicClient } =
      getServerSupabaseClients();

    if (!activeAdminClient && !activePublicClient) {
      res.status(503).json({
        error:
          getMissingServerSupabaseConfigMessage() ||
          'Missing Supabase configuration on the server.',
      });
      return;
    }

    const body = req.body as {
      customer?: {
        fullName?: string;
        phone?: string;
        city?: string;
        address?: string;
      };
      items?: Array<{
        productId?: string;
        slug?: string;
        offerId?: string;
        quantity?: number;
      }>;
    };

    const customer = body.customer;
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customer || rawItems.length === 0) {
      res.status(400).json({ error: 'Customer details and at least one item are required.' });
      return;
    }

    const fullName = String(customer.fullName || '').trim();
    const phone = String(customer.phone || '').trim();
    const city = String(customer.city || '').trim();
    const address = String(customer.address || '').trim();

    if (fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ error: 'Please enter a valid full name.' });
      return;
    }

    const normalizedPhone = phone.replace(/[\s-]/g, '');
    if (!/^(\+92|0)?3\d{9}$/.test(normalizedPhone)) {
      res
        .status(400)
        .json({ error: 'Please enter a valid Pakistani mobile number (e.g. 03001234567).' });
      return;
    }

    if (city.length < 2 || city.length > 80) {
      res.status(400).json({ error: 'Please enter your delivery city.' });
      return;
    }

    if (address.length < 8 || address.length > 500) {
      res.status(400).json({ error: 'Please enter your complete delivery address.' });
      return;
    }

    if (rawItems.length > 20) {
      res.status(400).json({ error: 'Too many line items in one order.' });
      return;
    }

    // Validate item shapes upfront
    const cleanItems: Array<{
      productId?: string;
      slug?: string;
      offerId: string;
      quantity: number;
    }> = [];
    for (const rawItem of rawItems) {
      const offerId = String(rawItem.offerId || 'single').trim();
      if (offerId !== 'single' && offerId !== 'bundle-2') {
        res.status(400).json({ error: 'Selected product offer is invalid.' });
        return;
      }
      const qty = Math.round(Number(rawItem.quantity || 0));
      if (!Number.isFinite(qty) || qty < 1 || qty > 20) {
        res.status(400).json({ error: 'Quantity must be between 1 and 20.' });
        return;
      }
      cleanItems.push({
        productId: rawItem.productId ? String(rawItem.productId).trim() : undefined,
        slug: rawItem.slug ? String(rawItem.slug).trim() : undefined,
        offerId,
        quantity: qty,
      });
    }

    // Path A: Direct server insert when SUPABASE_SERVICE_ROLE_KEY is configured
    if (activeAdminClient) {
      let shouldFallbackToRpc = false;

      let productsRes: {
        data: unknown;
        error: { code?: string; message?: string } | null;
      } = await activeAdminClient
        .from('products')
        .select(PRODUCT_EXTENDED_COLUMNS)
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      if (productsRes.error && isUndefinedColumnError(productsRes.error)) {
        productsRes = await activeAdminClient
          .from('products')
          .select(PRODUCT_MID_COLUMNS)
          .eq('is_active', true)
          .order('created_at', { ascending: true });
      }

      if (productsRes.error && isUndefinedColumnError(productsRes.error)) {
        productsRes = await activeAdminClient
          .from('products')
          .select(PRODUCT_BASE_COLUMNS)
          .eq('is_active', true)
          .order('created_at', { ascending: true });
      }

      if (productsRes.error) {
        if (isPermissionOrRlsError(productsRes.error)) {
          shouldFallbackToRpc = true;
        } else {
          res.status(503).json({
            error: `Database query failed (${productsRes.error.message}). Please apply supabase/schema.sql in Supabase SQL Editor.`,
          });
          return;
        }
      }

      if (!shouldFallbackToRpc) {
        const dbProducts = (productsRes.data || []) as ProductDbRow[];
        const rowsToInsert: Array<Record<string, unknown>> = [];
        const legacyRowsToInsert: Array<Record<string, unknown>> = [];
        let subtotalPkr = 0;
        let maxDeliveryFeePkr = 0;
        let totalPiecesOrdered = 0;
        const orderedProductIds: string[] = [];
        const orderedTitles: string[] = [];
        const metaContents: Array<{ id: string; quantity: number; item_price: number }> = [];

        for (const item of cleanItems) {
          let product: ProductDbRow | null = null;

          if (item.productId && UUID_REGEX.test(item.productId)) {
            product = dbProducts.find((p) => p.id === item.productId) || null;
          }
          if (!product && item.slug) {
            product = dbProducts.find((p) => p.slug === item.slug) || null;
          }
          if (!product && !item.productId && !item.slug) {
            res.status(400).json({
              error:
                'Selected product could not be identified. Please refresh the page and try again.',
            });
            return;
          }

          // If user hasn't seeded migration 003 yet, ensure fallback catalog item exists cleanly in products
          if (!product) {
            const candidateSlug = item.slug || (!UUID_REGEX.test(item.productId || '') ? item.productId : '');
            const seed = candidateSlug ? FALLBACK_BY_SLUG.get(candidateSlug) : undefined;
            if (seed) {
              const seedPayload = {
                slug: seed.slug,
                title: seed.title,
                tagline: seed.tagline,
                description: seed.description,
                features: seed.features,
                specifications: seed.specifications,
                box_contents: seed.box_contents,
                how_to_use: seed.how_to_use,
                compatibility: seed.compatibility,
                images: seed.images,
                offers: seed.offers,
                price_single_pkr: seed.price_single_pkr,
                price_bundle_pkr: seed.price_bundle_pkr,
                bundle_savings_pkr: seed.bundle_savings_pkr,
                is_active: true,
              };
              const { data: insertedSeed } = await activeAdminClient
                .from('products')
                .upsert(seedPayload, { onConflict: 'slug' })
                .select(PRODUCT_BASE_COLUMNS)
                .maybeSingle();

              if (insertedSeed) {
                product = insertedSeed as ProductDbRow;
                dbProducts.push(product);
              }
            }
          }

          if (!product) {
            res.status(400).json({ error: 'Selected product is currently unavailable.' });
            return;
          }
          if (product.in_stock === false) {
            res
              .status(400)
              .json({ error: `${product.title} is currently out of stock.` });
            return;
          }

          const offers = resolveProductOffers(product);
          const matchedOffer = offers.find((o) => o.id === item.offerId);
          if (!matchedOffer) {
            res.status(400).json({ error: 'Selected product offer is invalid.' });
            return;
          }

          const lineTotal = matchedOffer.pricePkr * item.quantity;
          const linePieces = matchedOffer.pieces * item.quantity;
          const itemDeliveryFee =
            product.free_delivery === false
              ? Math.max(0, Math.round(Number(product.delivery_fee_pkr || 0)))
              : 0;
          if (itemDeliveryFee > maxDeliveryFeePkr) {
            maxDeliveryFeePkr = itemDeliveryFee;
          }
          subtotalPkr += lineTotal;
          totalPiecesOrdered += linePieces;

          if (!orderedProductIds.includes(product.id)) {
            orderedProductIds.push(product.id);
          }
          if (!orderedTitles.includes(product.title)) {
            orderedTitles.push(product.title);
          }
          metaContents.push({
            id: product.id,
            quantity: linePieces,
            item_price: Number(
              Math.max(0, matchedOffer.pricePkr / Math.max(1, matchedOffer.pieces)).toFixed(2)
            ),
          });

          const lineItemSnapshot = {
            product_id: product.id,
            product_slug: product.slug,
            product_title: product.title,
            offer_id: matchedOffer.id,
            offer_label: matchedOffer.label,
            pieces_per_offer: matchedOffer.pieces,
            quantity: item.quantity,
            total_pieces: linePieces,
            unit_price_pkr: matchedOffer.pricePkr,
            line_total_pkr: lineTotal,
          };

          const baseRow = {
            order_number: generateOrderNumber(),
            product_id: product.id,
            product_title: product.title,
            offer_id: matchedOffer.id,
            offer_label: matchedOffer.label,
            pieces_per_offer: matchedOffer.pieces,
            quantity: item.quantity,
            total_pieces: linePieces,
            unit_price_pkr: matchedOffer.pricePkr,
            total_pkr: lineTotal,
            customer_name: fullName,
            customer_phone: phone,
            city,
            delivery_address: address,
            payment_method: 'cash_on_delivery',
            status: 'New',
          };

          legacyRowsToInsert.push(baseRow);
          rowsToInsert.push({
            ...baseRow,
            subtotal_pkr: lineTotal,
            delivery_fee_pkr: 0,
            product_slug: product.slug,
            line_items: [lineItemSnapshot],
          });
        }

        // Apply the single highest applicable delivery charge once per checkout
        const grandTotalPkr = subtotalPkr + maxDeliveryFeePkr;
        if (maxDeliveryFeePkr > 0 && rowsToInsert.length > 0) {
          rowsToInsert[0].delivery_fee_pkr = maxDeliveryFeePkr;
          rowsToInsert[0].total_pkr =
            Number(rowsToInsert[0].subtotal_pkr || rowsToInsert[0].total_pkr || 0) +
            maxDeliveryFeePkr;
        }

        let insertRes = await activeAdminClient
          .from('orders')
          .insert(rowsToInsert)
          .select('id, order_number, total_pkr, created_at');

        if (insertRes.error && isUndefinedColumnError(insertRes.error)) {
          // Fallback if migration 008 columns aren't added yet (keep product_slug & line_items if present)
          const midRows = rowsToInsert.map((row) => {
            const { subtotal_pkr: _s, delivery_fee_pkr: _d, ...rest } = row;
            return rest;
          });
          insertRes = await activeAdminClient
            .from('orders')
            .insert(midRows)
            .select('id, order_number, total_pkr, created_at');
        }

        if (insertRes.error && isUndefinedColumnError(insertRes.error)) {
          insertRes = await activeAdminClient
            .from('orders')
            .insert(legacyRowsToInsert)
            .select('id, order_number, total_pkr, created_at');
        }

        const { data: insertedOrders, error: insertError } = insertRes;

        if (insertError && isPermissionOrRlsError(insertError)) {
          shouldFallbackToRpc = true;
        } else if (insertError || !insertedOrders || insertedOrders.length === 0) {
          res.status(500).json({
            error:
              insertError?.message ||
              'Unable to save your order right now. Please try again.',
          });
          return;
        } else {
          const orderReferences = insertedOrders.map((o) => o.order_number);
          const orderReference = orderReferences.join(', ');
          const metaEventId = `purchase_${orderReferences.join('_')}`;
          const normalizeAmount = (val: unknown): number => {
            const num = Number(val);
            return Number.isFinite(num) && num > 0 ? Number(num.toFixed(2)) : 0;
          };
          const hasPersistedTotals = insertedOrders.every(
            (o) =>
              o.total_pkr !== null &&
              o.total_pkr !== undefined &&
              Number.isFinite(Number(o.total_pkr))
          );
          const persistedTotalPkr = hasPersistedTotals
            ? insertedOrders.reduce((sum, o) => sum + Number(o.total_pkr), 0)
            : grandTotalPkr;
          const finalizedSubtotalPkr = normalizeAmount(subtotalPkr);
          const finalizedTotalPkr = normalizeAmount(persistedTotalPkr);
          const finalizedDeliveryFeePkr = normalizeAmount(
            Math.max(0, finalizedTotalPkr - finalizedSubtotalPkr)
          );

          try {
            await sendMetaCapiPurchaseEvent({
              eventId: metaEventId,
              orderReference,
              productId: orderedProductIds[0] || 'easefinds-order',
              productIds: orderedProductIds,
              productTitle: orderedTitles.join(', ') || 'EaseFinds.pk Order',
              totalPkr: finalizedTotalPkr,
              currency: 'PKR',
              totalPieces: totalPiecesOrdered,
              contents: metaContents,
              customer: { fullName, phone, city },
              req,
            });
          } catch {
            // Meta CAPI errors must never fail order placement
          }

          res.status(201).json({
            orderReference,
            orderReferences,
            metaEventId,
            metaCurrency: 'PKR',
            placedAtIso: insertedOrders[0].created_at,
            subtotalPkr: finalizedSubtotalPkr,
            deliveryFeePkr: finalizedDeliveryFeePkr,
            totalPkr: finalizedTotalPkr,
            customer: { fullName, phone, city, address },
          });
          return;
        }
      }
    }

    // Path B: Validated SECURITY DEFINER Postgres RPC (place_cod_order_item_v3 -> v2 -> place_cod_order_item)
    const rpcClient = activePublicClient || activeAdminClient;
    const orderReferences: string[] = [];
    let rpcSubtotalPkr = 0;
    let rpcDeliveryFeePkr = 0;
    let grandTotalPkr = 0;
    let totalPiecesOrdered = 0;
    let placedAtIso = new Date().toISOString();
    const rpcProductIds: string[] = [];
    const rpcProductTitles: string[] = [];
    const rpcMetaContents: Array<{ id: string; quantity: number; item_price: number }> = [];

    // Resolve UUIDs and delivery fees upfront so we only apply the single highest fee once
    const resolvedRpcItems: Array<{
      item: (typeof cleanItems)[number];
      targetUuid: string | null;
      candidateSlug: string;
      feePkr: number;
    }> = [];

    for (const item of cleanItems) {
      const candidateSlug =
        item.slug?.trim() ||
        (item.productId && !UUID_REGEX.test(item.productId) ? item.productId.trim() : '');
      let targetUuid =
        item.productId && UUID_REGEX.test(item.productId) ? item.productId : null;
      let feePkr = 0;

      if (rpcClient && (targetUuid || candidateSlug)) {
        const lookup = rpcClient
          .from('products')
          .select('id, free_delivery, delivery_fee_pkr')
          .eq('is_active', true);
        const resLookup = await (targetUuid
          ? lookup.eq('id', targetUuid).maybeSingle()
          : lookup.eq('slug', candidateSlug).maybeSingle());
        if (resLookup.data) {
          const rowData = resLookup.data as {
            id?: string;
            free_delivery?: boolean;
            delivery_fee_pkr?: number;
          };
          if (!targetUuid && rowData.id && UUID_REGEX.test(String(rowData.id))) {
            targetUuid = String(rowData.id);
          }
          if (rowData.free_delivery === false) {
            feePkr = Math.max(0, Math.round(Number(rowData.delivery_fee_pkr || 0)));
          }
        } else if (!targetUuid && candidateSlug) {
          const legacyLookup = await rpcClient
            .from('products')
            .select('id')
            .eq('slug', candidateSlug)
            .eq('is_active', true)
            .maybeSingle();
          if (legacyLookup.data?.id && UUID_REGEX.test(String(legacyLookup.data.id))) {
            targetUuid = String(legacyLookup.data.id);
          }
        }
      }

      if (!targetUuid && !candidateSlug) {
        res.status(400).json({
          error:
            'Selected product could not be identified. Please refresh the page and try again.',
        });
        return;
      }

      resolvedRpcItems.push({ item, targetUuid, candidateSlug, feePkr });
    }

    let feeOwnerIndex = 0;
    let highestFee = 0;
    for (let i = 0; i < resolvedRpcItems.length; i++) {
      if (resolvedRpcItems[i].feePkr > highestFee) {
        highestFee = resolvedRpcItems[i].feePkr;
        feeOwnerIndex = i;
      }
    }

    for (let idx = 0; idx < resolvedRpcItems.length; idx++) {
      const { item, targetUuid, candidateSlug } = resolvedRpcItems[idx];
      const applyFee = highestFee > 0 && idx === feeOwnerIndex;

      let rpcRes = await rpcClient!.rpc('place_cod_order_item_v3', {
        p_customer_name: fullName,
        p_customer_phone: phone,
        p_city: city,
        p_delivery_address: address,
        p_product_id: targetUuid,
        p_product_slug: candidateSlug || null,
        p_offer_id: item.offerId,
        p_quantity: item.quantity,
        p_apply_delivery_fee: applyFee,
      });

      if (
        rpcRes.error &&
        (rpcRes.error.code === 'PGRST202' ||
          (rpcRes.error.message || '').includes('place_cod_order_item_v3'))
      ) {
        rpcRes = await rpcClient!.rpc('place_cod_order_item_v2', {
          p_customer_name: fullName,
          p_customer_phone: phone,
          p_city: city,
          p_delivery_address: address,
          p_product_id: targetUuid,
          p_product_slug: candidateSlug || null,
          p_offer_id: item.offerId,
          p_quantity: item.quantity,
        });
      }

      if (
        rpcRes.error &&
        (rpcRes.error.code === 'PGRST202' ||
          (rpcRes.error.message || '').includes('place_cod_order_item_v2'))
      ) {
        if (!targetUuid) {
          res.status(503).json({
            error:
              'Order attribution setup is incomplete: please run supabase/migrations/007_order_snapshots_and_attribution.sql in Supabase SQL Editor.',
          });
          return;
        }
        rpcRes = await rpcClient!.rpc('place_cod_order_item', {
          p_customer_name: fullName,
          p_customer_phone: phone,
          p_city: city,
          p_delivery_address: address,
          p_product_id: targetUuid,
          p_offer_id: item.offerId,
          p_quantity: item.quantity,
        });
      }

      if (rpcRes.error) {
        const msg = rpcRes.error.message || '';
        if (msg.includes('place_cod_order_item') || rpcRes.error.code === 'PGRST202') {
          res.status(503).json({
            error:
              'Order placement setup is incomplete: please run supabase/migrations/008_delivery_fees_and_spotlight.sql in Supabase SQL Editor or check SUPABASE_SERVICE_ROLE_KEY in environment variables.',
          });
          return;
        }
        res.status(400).json({
          error: msg || 'Unable to save your order right now. Please try again.',
        });
        return;
      }

      const record = rpcRes.data as {
        order_number?: string;
        product_id?: string;
        product_title?: string;
        total_pieces?: number;
        subtotal_pkr?: number;
        delivery_fee_pkr?: number;
        total_pkr?: number;
        created_at?: string;
      } | null;

      if (!record?.order_number) {
        res.status(500).json({ error: 'Unexpected response while saving order.' });
        return;
      }

      const lineTotal = Number(record.total_pkr || 0);
      const lineFee = Math.max(0, Number(record.delivery_fee_pkr || 0));
      const lineSubtotal =
        typeof record.subtotal_pkr === 'number'
          ? record.subtotal_pkr
          : Math.max(0, lineTotal - lineFee);
      const linePieces = Math.max(
        1,
        Number(record.total_pieces || (item.offerId === 'bundle-2' ? 2 : 1) * item.quantity)
      );

      orderReferences.push(record.order_number);
      rpcSubtotalPkr += lineSubtotal;
      rpcDeliveryFeePkr += lineFee;
      grandTotalPkr += lineTotal;
      totalPiecesOrdered += linePieces;
      if (record.product_id && !rpcProductIds.includes(record.product_id)) {
        rpcProductIds.push(record.product_id);
      }
      if (record.product_title && !rpcProductTitles.includes(record.product_title)) {
        rpcProductTitles.push(record.product_title);
      }
      rpcMetaContents.push({
        id: record.product_id || targetUuid || candidateSlug || 'easefinds-order',
        quantity: linePieces,
        item_price: Number(Math.max(0, lineSubtotal / Math.max(1, linePieces)).toFixed(2)),
      });
      if (record.created_at) {
        placedAtIso = record.created_at;
      }
    }

    const normalizeAmount = (val: unknown): number => {
      const num = Number(val);
      return Number.isFinite(num) && num > 0 ? Number(num.toFixed(2)) : 0;
    };
    const finalizedSubtotalPkr = normalizeAmount(rpcSubtotalPkr);
    const finalizedDeliveryFeePkr = normalizeAmount(rpcDeliveryFeePkr);
    const finalizedTotalPkr = normalizeAmount(grandTotalPkr);

    const orderReference = orderReferences.join(', ');
    const metaEventId = `purchase_${orderReferences.join('_')}`;

    try {
      await sendMetaCapiPurchaseEvent({
        eventId: metaEventId,
        orderReference,
        productId: rpcProductIds[0] || 'easefinds-order',
        productIds: rpcProductIds.length > 0 ? rpcProductIds : undefined,
        productTitle:
          rpcProductTitles.length > 0
            ? rpcProductTitles.join(', ')
            : 'EaseFinds.pk Order',
        totalPkr: finalizedTotalPkr,
        currency: 'PKR',
        totalPieces: totalPiecesOrdered,
        contents: rpcMetaContents.length > 0 ? rpcMetaContents : undefined,
        customer: { fullName, phone, city },
        req,
      });
    } catch {
      // Meta CAPI errors must never fail order placement
    }

    res.status(201).json({
      orderReference,
      orderReferences,
      metaEventId,
      metaCurrency: 'PKR',
      placedAtIso,
      subtotalPkr: finalizedSubtotalPkr,
      deliveryFeePkr: finalizedDeliveryFeePkr,
      totalPkr: finalizedTotalPkr,
      customer: {
        fullName,
        phone,
        city,
        address,
      },
    });
  });

  // =========================================================================
  // Admin API (Protected by Strict Single-Email Supabase Auth + RLS)
  // =========================================================================
  const adminRouter = express.Router();
  adminRouter.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });
  adminRouter.use(requireVercelDeployment);
  adminRouter.use(requireAuthorizedAdmin);

  adminRouter.get('/me', (req: AuthenticatedAdminRequest, res: Response) => {
    res.json({
      email: req.adminEmail,
      config: getServerConfigStatus(),
    });
  });

  function getAdminClients(req: AuthenticatedAdminRequest) {
    return [req.adminSupabase, req.adminUserSupabase].filter(
      (client, index, arr): client is NonNullable<typeof client> =>
        Boolean(client) && arr.indexOf(client) === index
    );
  }

  // List & Search Orders + Total Count
  adminRouter.get('/orders', async (req: AuthenticatedAdminRequest, res: Response) => {
    const clients = getAdminClients(req);
    if (clients.length === 0) {
      res.status(503).json({
        error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
      });
      return;
    }

    const rawQ = String(req.query.q || '').trim();
    const safeQ = rawQ.replace(/[,().*%\\]/g, '').trim().slice(0, 60);
    const statusParam = String(req.query.status || '').trim();

    let lastErrorMessage = 'Failed to load orders from database.';

    for (const db of clients) {
      try {
        const buildOrdersQuery = (columns: string) => {
          let query = db
            .from('orders')
            .select(columns)
            .order('created_at', { ascending: false })
            .limit(300);

          if (
            statusParam &&
            statusParam !== 'all' &&
            VALID_ORDER_STATUSES.includes(statusParam as OrderStatus)
          ) {
            query = query.eq('status', statusParam);
          }

          if (safeQ) {
            query = query.or(
              `customer_name.ilike.%${safeQ}%,customer_phone.ilike.%${safeQ}%,order_number.ilike.%${safeQ}%`
            );
          }

          return query;
        };

        const [{ count: totalCount, error: countError }, initialOrdersResult] =
          await Promise.all([
            db.from('orders').select('id', { count: 'exact', head: true }),
            buildOrdersQuery(ORDER_EXTENDED_COLUMNS),
          ]);

        let ordersResult = initialOrdersResult;
        if (ordersResult.error && isUndefinedColumnError(ordersResult.error)) {
          ordersResult = await buildOrdersQuery(ORDER_MID_COLUMNS);
        }
        if (ordersResult.error && isUndefinedColumnError(ordersResult.error)) {
          ordersResult = await buildOrdersQuery(ORDER_LEGACY_COLUMNS);
        }

        if (!ordersResult.error) {
          let resolvedTotal = totalCount;
          if (countError || resolvedTotal === null) {
            const { data: idRows } = await db.from('orders').select('id');
            resolvedTotal = Array.isArray(idRows)
              ? idRows.length
              : (ordersResult.data || []).length;
          }
          res.json({
            orders: ordersResult.data || [],
            totalCount: resolvedTotal ?? 0,
          });
          return;
        }

        const firstErr = ordersResult.error || countError;
        if (firstErr?.message) {
          lastErrorMessage = `Failed to load orders from database (${firstErr.message}).`;
        }
      } catch (err) {
        if (err instanceof Error && err.message) {
          lastErrorMessage = `Failed to load orders from database (${err.message}).`;
        }
      }
    }

    res.status(500).json({ error: lastErrorMessage });
  });

  // Update Order Status
  adminRouter.patch(
    '/orders/:id/status',
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const clients = getAdminClients(req);
      if (clients.length === 0) {
        res.status(503).json({
          error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
        });
        return;
      }

      const id = String(req.params.id || '').trim();
      if (!UUID_REGEX.test(id)) {
        res.status(400).json({ error: 'Invalid order ID.' });
        return;
      }

      const nextStatus = String(
        (req.body as { status?: string }).status || ''
      ).trim() as OrderStatus;

      if (!VALID_ORDER_STATUSES.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }

      let lastErrorMessage = 'Failed to update order status.';

      for (const db of clients) {
        try {
          const { data: existingOrder } = await db
            .from('orders')
            .select('id, status')
            .eq('id', id)
            .maybeSingle();

          let updateRes = await db
            .from('orders')
            .update({
              status: nextStatus,
              updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select(ORDER_EXTENDED_COLUMNS)
            .maybeSingle();

          if (updateRes.error && isUndefinedColumnError(updateRes.error)) {
            updateRes = await db
              .from('orders')
              .update({
                status: nextStatus,
                updated_at: new Date().toISOString(),
              })
              .eq('id', id)
              .select(ORDER_MID_COLUMNS)
              .maybeSingle();
          }

          if (updateRes.error && isUndefinedColumnError(updateRes.error)) {
            updateRes = await db
              .from('orders')
              .update({
                status: nextStatus,
                updated_at: new Date().toISOString(),
              })
              .eq('id', id)
              .select(ORDER_LEGACY_COLUMNS)
              .maybeSingle();
          }

          const { data: updated, error } = updateRes;

          if (error) {
            lastErrorMessage = `Failed to update order status (${error.message}).`;
            continue;
          }

          if (!updated) {
            res.status(404).json({ error: 'Order not found.' });
            return;
          }

          if (existingOrder?.status !== 'Delivered' && updated.status === 'Delivered') {
            try {
              await sendMetaCapiOrderDeliveredEvent({
                order: {
                  order_number: updated.order_number,
                  product_id: updated.product_id,
                  product_title: updated.product_title,
                  total_pieces: updated.total_pieces,
                  total_pkr: updated.total_pkr,
                  customer_name: updated.customer_name,
                  customer_phone: updated.customer_phone,
                  city: updated.city,
                },
              });
            } catch {
              // Meta CAPI errors must never break admin order status updates
            }
          }

          res.json({ order: updated });
          return;
        } catch (err) {
          if (err instanceof Error && err.message) {
            lastErrorMessage = `Failed to update order status (${err.message}).`;
          }
        }
      }

      res.status(500).json({ error: lastErrorMessage });
    }
  );

  // Delete Order
  adminRouter.delete(
    '/orders/:id',
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const clients = getAdminClients(req);
      if (clients.length === 0) {
        res.status(503).json({
          error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
        });
        return;
      }

      const id = String(req.params.id || '').trim();
      if (!UUID_REGEX.test(id)) {
        res.status(400).json({ error: 'Invalid order ID.' });
        return;
      }

      let lastErrorMessage = 'Failed to delete order.';

      for (const db of clients) {
        try {
          const { data: deleted, error } = await db
            .from('orders')
            .delete()
            .eq('id', id)
            .select('id, order_number')
            .maybeSingle();

          if (error) {
            lastErrorMessage = `Failed to delete order (${error.message}).`;
            continue;
          }

          if (!deleted) {
            res.status(404).json({ error: 'Order not found.' });
            return;
          }

          res.json({ deleted: true, id: deleted.id, order_number: deleted.order_number });
          return;
        } catch (err) {
          if (err instanceof Error && err.message) {
            lastErrorMessage = `Failed to delete order (${err.message}).`;
          }
        }
      }

      res.status(500).json({ error: lastErrorMessage });
    }
  );

  // List & Moderate Customer Reviews
  adminRouter.get('/reviews', async (req: AuthenticatedAdminRequest, res: Response) => {
    const clients = getAdminClients(req);
    if (clients.length === 0) {
      res.status(503).json({
        error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
      });
      return;
    }

    const rawQ = String(req.query.q || '').trim();
    const safeQ = rawQ.replace(/[,().*%\\]/g, '').trim().slice(0, 60);
    const statusParam = String(req.query.status || '').trim();

    let lastErrorMessage = 'Failed to load reviews.';

    for (const db of clients) {
      try {
        let query = db
          .from('reviews')
          .select('id, product_id, customer_name, city, comment, status, created_at, updated_at')
          .order('created_at', { ascending: false })
          .limit(300);

        if (
          statusParam &&
          statusParam !== 'all' &&
          VALID_REVIEW_STATUSES.includes(statusParam as ReviewStatus)
        ) {
          query = query.eq('status', statusParam);
        }

        if (safeQ) {
          query = query.or(
            `customer_name.ilike.%${safeQ}%,city.ilike.%${safeQ}%,comment.ilike.%${safeQ}%`
          );
        }

        const { data, error } = await query;
        if (!error) {
          res.json({
            reviews: ((data || []) as ReviewDbRow[]).map(mapReviewRow),
          });
          return;
        }
        lastErrorMessage = `Failed to load reviews (${error.message}).`;
      } catch (err) {
        if (err instanceof Error && err.message) {
          lastErrorMessage = `Failed to load reviews (${err.message}).`;
        }
      }
    }

    res.status(500).json({ error: lastErrorMessage });
  });

  adminRouter.patch(
    '/reviews/:id/status',
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const clients = getAdminClients(req);
      if (clients.length === 0) {
        res.status(503).json({
          error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
        });
        return;
      }

      const id = String(req.params.id || '').trim();
      if (!UUID_REGEX.test(id)) {
        res.status(400).json({ error: 'Invalid review ID.' });
        return;
      }

      const nextStatus = String(
        (req.body as { status?: string }).status || ''
      ).trim() as ReviewStatus;

      if (!VALID_REVIEW_STATUSES.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid review status.' });
        return;
      }

      let lastErrorMessage = 'Failed to update review status.';

      for (const db of clients) {
        try {
          const { data: updated, error } = await db
            .from('reviews')
            .update({
              status: nextStatus,
              updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select('id, product_id, customer_name, city, comment, status, created_at, updated_at')
            .maybeSingle();

          if (error) {
            lastErrorMessage = `Failed to update review status (${error.message}).`;
            continue;
          }

          if (!updated) {
            res.status(404).json({ error: 'Review not found.' });
            return;
          }

          res.json({ review: mapReviewRow(updated as ReviewDbRow) });
          return;
        } catch (err) {
          if (err instanceof Error && err.message) {
            lastErrorMessage = `Failed to update review status (${err.message}).`;
          }
        }
      }

      res.status(500).json({ error: lastErrorMessage });
    }
  );

  adminRouter.delete(
    '/reviews/:id',
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const clients = getAdminClients(req);
      if (clients.length === 0) {
        res.status(503).json({
          error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
        });
        return;
      }

      const id = String(req.params.id || '').trim();
      if (!UUID_REGEX.test(id)) {
        res.status(400).json({ error: 'Invalid review ID.' });
        return;
      }

      let lastErrorMessage = 'Failed to delete review.';

      for (const db of clients) {
        try {
          const { data: deleted, error } = await db
            .from('reviews')
            .delete()
            .eq('id', id)
            .select('id')
            .maybeSingle();

          if (error) {
            lastErrorMessage = `Failed to delete review (${error.message}).`;
            continue;
          }

          if (!deleted) {
            res.status(404).json({ error: 'Review not found.' });
            return;
          }

          res.json({ deleted: true, id: deleted.id });
          return;
        } catch (err) {
          if (err instanceof Error && err.message) {
            lastErrorMessage = `Failed to delete review (${err.message}).`;
          }
        }
      }

      res.status(500).json({ error: lastErrorMessage });
    }
  );

  // Admin Overview Metrics + Recent Orders
  adminRouter.get('/overview', async (req: AuthenticatedAdminRequest, res: Response) => {
    const clients = [req.adminSupabase, req.adminUserSupabase].filter(
      (client, index, arr): client is NonNullable<typeof client> =>
        Boolean(client) && arr.indexOf(client) === index
    );

    if (clients.length === 0) {
      res.status(503).json({
        error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
      });
      return;
    }

    let lastErrorMessage = 'Failed to load admin overview.';

    for (const db of clients) {
      try {
        const [totalRes, newRes, deliveredRes, initialRecentRes] = await Promise.all([
          db.from('orders').select('id', { count: 'exact', head: true }),
          db
            .from('orders')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'New'),
          db
            .from('orders')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'Delivered'),
          db
            .from('orders')
            .select(OVERVIEW_ORDER_EXTENDED_COLUMNS)
            .order('created_at', { ascending: false })
            .limit(5),
        ]);

        let recentRes: {
          data: unknown;
          error: { code?: string; message?: string } | null;
        } = initialRecentRes;
        if (recentRes.error && isUndefinedColumnError(recentRes.error)) {
          recentRes = await db
            .from('orders')
            .select(OVERVIEW_ORDER_MID_COLUMNS)
            .order('created_at', { ascending: false })
            .limit(5);
        }
        if (recentRes.error && isUndefinedColumnError(recentRes.error)) {
          recentRes = await db
            .from('orders')
            .select(OVERVIEW_ORDER_LEGACY_COLUMNS)
            .order('created_at', { ascending: false })
            .limit(5);
        }

        if (!totalRes.error && !newRes.error && !deliveredRes.error && !recentRes.error) {
          res.json({
            totalOrders: totalRes.count ?? 0,
            newOrders: newRes.count ?? 0,
            deliveredOrders: deliveredRes.count ?? 0,
            recentOrders: recentRes.data || [],
          });
          return;
        }

        // Fallback when HEAD count queries fail while SELECT on orders works
        const [statusRowsRes, fallbackRecentRes] = await Promise.all([
          db.from('orders').select('status'),
          recentRes.error
            ? db
                .from('orders')
                .select(OVERVIEW_ORDER_LEGACY_COLUMNS)
                .order('created_at', { ascending: false })
                .limit(5)
            : Promise.resolve(recentRes),
        ]);

        if (!statusRowsRes.error && !fallbackRecentRes.error) {
          const rows = (statusRowsRes.data || []) as Array<{ status?: string }>;
          res.json({
            totalOrders: rows.length,
            newOrders: rows.filter((r) => r.status === 'New').length,
            deliveredOrders: rows.filter((r) => r.status === 'Delivered').length,
            recentOrders: fallbackRecentRes.data || [],
          });
          return;
        }

        const firstErr =
          recentRes.error ||
          totalRes.error ||
          newRes.error ||
          deliveredRes.error ||
          statusRowsRes.error ||
          fallbackRecentRes.error;
        if (firstErr?.message) {
          lastErrorMessage = `Failed to load admin overview (${firstErr.message}).`;
        }
      } catch (err) {
        if (err instanceof Error && err.message) {
          lastErrorMessage = `Failed to load admin overview (${err.message}).`;
        }
      }
    }

    res.status(500).json({ error: lastErrorMessage });
  });

  function validateAndNormalizeProductPayload(body: Record<string, unknown>) {
    const title = String(body.title || '').trim();
    const tagline = String(body.tagline || '').trim();
    const description = String(body.description || '').trim();
    const rawCategory = String(body.category || 'Daily Essentials').trim();
    const category = (VALID_PRODUCT_CATEGORIES as readonly string[]).includes(rawCategory)
      ? rawCategory
      : 'Daily Essentials';
    const priceSingle = Math.round(Number(body.price_single_pkr));
    const priceBundle = Math.round(Number(body.price_bundle_pkr));
    const rawCompareAt = body.compare_at_single_pkr;
    const compareAtSingle =
      rawCompareAt === null || rawCompareAt === undefined || rawCompareAt === ''
        ? null
        : Math.max(0, Math.round(Number(rawCompareAt)));
    const isActive = body.is_active !== undefined ? Boolean(body.is_active) : true;
    const isFeatured = Boolean(body.is_featured);
    const isFlashDeal = Boolean(body.is_flash_deal);
    const inStock = body.in_stock !== undefined ? Boolean(body.in_stock) : true;
    const freeDelivery =
      body.free_delivery !== undefined ? Boolean(body.free_delivery) : true;
    const rawDeliveryFee =
      body.delivery_fee_pkr !== undefined && body.delivery_fee_pkr !== ''
        ? Math.round(Number(body.delivery_fee_pkr))
        : 0;
    const deliveryFeePkr = freeDelivery
      ? 0
      : Number.isFinite(rawDeliveryFee) && rawDeliveryFee >= 0
      ? rawDeliveryFee
      : 0;

    const rawSlug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const normalizedSlug = rawSlug ? slugifyProductTitle(rawSlug) : undefined;

    if (title.length < 2 || title.length > 160) {
      return { error: 'Product title must be 2–160 characters.' };
    }
    if (tagline.length > 240) {
      return { error: 'Tagline must be under 240 characters.' };
    }
    if (description.length > 4000) {
      return { error: 'Description must be under 4000 characters.' };
    }
    if (!Number.isFinite(priceSingle) || priceSingle < 1) {
      return { error: 'Single unit price must be at least Rs. 1.' };
    }
    if (!Number.isFinite(priceBundle) || priceBundle < 1) {
      return { error: 'Bundle (2 units) price must be at least Rs. 1.' };
    }

    const rawImages = Array.isArray(body.images) ? body.images : [];
    if (rawImages.length === 0 || rawImages.length > 20) {
      return { error: 'Include between 1 and 20 product media items.' };
    }

    const cleanImages = [];
    for (let idx = 0; idx < rawImages.length; idx++) {
      const item = rawImages[idx] as Record<string, unknown>;
      const src = String(item?.src || '').trim();
      const isSafeUrl =
        src.startsWith('/') ||
        src.startsWith('https://') ||
        src.startsWith('http://') ||
        src.startsWith('art:');
      if (!isSafeUrl) {
        return {
          error: 'Each media URL must start with /, https://, http://, or art:.',
        };
      }
      cleanImages.push({
        id: String(item?.id || `media-${idx + 1}`).trim() || `media-${idx + 1}`,
        src,
        alt: String(item?.alt || title).trim() || title,
        caption: String(item?.caption || title).trim() || title,
        mediaType: item?.mediaType === 'video' ? 'video' : 'image',
      });
    }

    const rawUnit = String(body.offer_unit || body.unit_label || '').trim().toLowerCase();
    const firstExistingOfferLabel =
      Array.isArray(body.offers) &&
      body.offers[0] &&
      typeof body.offers[0] === 'object'
        ? String((body.offers[0] as Record<string, unknown>).label || '').toLowerCase()
        : '';
    const unitKind =
      rawUnit === 'pair' || (!rawUnit && firstExistingOfferLabel.includes('pair'))
        ? 'Pair'
        : rawUnit === 'set' || (!rawUnit && firstExistingOfferLabel.includes('set'))
        ? 'Set'
        : 'Piece';
    const singleOfferLabel = `1 ${unitKind}`;
    const bundleOfferLabel = `2 ${unitKind}s`;

    const bundleSavings = Math.max(0, priceSingle * 2 - priceBundle);
    const updatedOffers = [
      {
        id: 'single',
        label: singleOfferLabel,
        shortLabel: singleOfferLabel,
        pieces: 1,
        pricePkr: priceSingle,
      },
      {
        id: 'bundle-2',
        label: bundleOfferLabel,
        shortLabel: bundleOfferLabel,
        pieces: 2,
        pricePkr: priceBundle,
        ...(bundleSavings > 0 ? { savingsNote: `Save Rs. ${bundleSavings}` } : {}),
      },
    ];

    const features = Array.isArray(body.features)
      ? body.features.map((f) => String(f || '').trim()).filter(Boolean)
      : undefined;

    const specifications = Array.isArray(body.specifications)
      ? body.specifications
          .map((row) => {
            if (!row || typeof row !== 'object') return null;
            const r = row as Record<string, unknown>;
            const label = String(r.label || '').trim();
            const value = String(r.value || '').trim();
            return label && value ? { label, value } : null;
          })
          .filter((x): x is { label: string; value: string } => Boolean(x))
      : undefined;

    const VALID_BOX_ICONS = new Set(['pump', 'pipe', 'cable', 'spout']);
    const boxContents = Array.isArray(body.box_contents)
      ? body.box_contents
          .map((row, idx) => {
            if (!row || typeof row !== 'object') return null;
            const r = row as Record<string, unknown>;
            const name = String(r.name || '').trim();
            if (!name) return null;
            const icon = String(r.icon || 'pump');
            return {
              id: String(r.id || `box-${idx + 1}`).trim() || `box-${idx + 1}`,
              name,
              quantityLabel: String(r.quantityLabel || '1 Piece').trim() || '1 Piece',
              icon: VALID_BOX_ICONS.has(icon) ? icon : 'pump',
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
      : undefined;

    const VALID_STEP_ICONS = new Set(['attach', 'charge', 'press']);
    const howToUse = Array.isArray(body.how_to_use)
      ? body.how_to_use
          .map((row, idx) => {
            if (!row || typeof row !== 'object') return null;
            const r = row as Record<string, unknown>;
            const stepTitle = String(r.title || '').trim();
            const stepDesc = String(r.description || '').trim();
            if (!stepTitle && !stepDesc) return null;
            const icon = String(r.icon || 'attach');
            return {
              stepNumber:
                String(r.stepNumber || `Step ${idx + 1}`).trim() || `Step ${idx + 1}`,
              title: stepTitle || `Step ${idx + 1}`,
              description: stepDesc,
              icon: VALID_STEP_ICONS.has(icon) ? icon : 'attach',
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
      : undefined;

    const compatibility =
      body.compatibility && typeof body.compatibility === 'object'
        ? {
            heading: String(
              (body.compatibility as Record<string, unknown>).heading || ''
            ).trim(),
            description: String(
              (body.compatibility as Record<string, unknown>).description || ''
            ).trim(),
            note: String(
              (body.compatibility as Record<string, unknown>).note || ''
            ).trim(),
          }
        : undefined;

    const faqItems = Array.isArray(body.faq_items)
      ? body.faq_items
          .map((row, idx) => {
            if (!row || typeof row !== 'object') return null;
            const r = row as Record<string, unknown>;
            const question = String(r.question || '').trim();
            const answer = String(r.answer || '').trim();
            if (!question || !answer) return null;
            return {
              id: String(r.id || `faq-${idx + 1}`).trim() || `faq-${idx + 1}`,
              question,
              answer,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
      : undefined;

    return {
      data: {
        ...(normalizedSlug ? { slug: normalizedSlug } : {}),
        title,
        tagline,
        category,
        description,
        price_single_pkr: priceSingle,
        price_bundle_pkr: priceBundle,
        bundle_savings_pkr: bundleSavings,
        compare_at_single_pkr:
          compareAtSingle !== null && Number.isFinite(compareAtSingle)
            ? compareAtSingle
            : null,
        free_delivery: freeDelivery,
        delivery_fee_pkr: deliveryFeePkr,
        offers: updatedOffers,
        images: cleanImages,
        ...(features !== undefined ? { features } : {}),
        ...(specifications !== undefined ? { specifications } : {}),
        ...(boxContents !== undefined ? { box_contents: boxContents } : {}),
        ...(howToUse !== undefined ? { how_to_use: howToUse } : {}),
        ...(compatibility !== undefined ? { compatibility } : {}),
        ...(faqItems !== undefined ? { faq_items: faqItems } : {}),
        is_featured: isFeatured,
        is_flash_deal: isFlashDeal,
        in_stock: inStock,
        is_active: isActive,
      },
    };
  }

  // List Products
  adminRouter.get('/products', async (req: AuthenticatedAdminRequest, res: Response) => {
    const clients = getAdminClients(req);
    if (clients.length === 0) {
      res.status(503).json({
        error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
      });
      return;
    }

    let lastErrorMessage = 'Failed to load products.';

    for (const db of clients) {
      try {
        let queryRes: {
          data: unknown;
          error: { code?: string; message?: string } | null;
        } = await db
          .from('products')
          .select(PRODUCT_EXTENDED_COLUMNS)
          .order('created_at', { ascending: true });

        if (queryRes.error && isUndefinedColumnError(queryRes.error)) {
          queryRes = await db
            .from('products')
            .select(PRODUCT_MID_COLUMNS)
            .order('created_at', { ascending: true });
        }

        if (queryRes.error && isUndefinedColumnError(queryRes.error)) {
          queryRes = await db
            .from('products')
            .select(PRODUCT_BASE_COLUMNS)
            .order('created_at', { ascending: true });
        }

        if (!queryRes.error) {
          const products = ((queryRes.data || []) as ProductDbRow[]).map(enrichProductRow);
          res.json({ products });
          return;
        }
        lastErrorMessage = `Failed to load products (${queryRes.error.message}).`;
      } catch (err) {
        if (err instanceof Error && err.message) {
          lastErrorMessage = `Failed to load products (${err.message}).`;
        }
      }
    }

    res.status(500).json({ error: lastErrorMessage });
  });

  // Create New Product
  adminRouter.post('/products', async (req: AuthenticatedAdminRequest, res: Response) => {
    const clients = getAdminClients(req);
    if (clients.length === 0) {
      res.status(503).json({
        error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const parsed = validateAndNormalizeProductPayload(body);
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const baseSlug =
      parsed.data.slug || slugifyProductTitle(parsed.data.title);
    const uniqueSlug = `${baseSlug}-${crypto.randomInt(100, 999)}`;

    const extendedPayload = {
      ...parsed.data,
      slug: baseSlug,
      features:
        parsed.data.features && parsed.data.features.length > 0
          ? parsed.data.features
          : ['Practical Everyday Essential', 'Cash on Delivery Available'],
      specifications: parsed.data.specifications || [],
      box_contents: parsed.data.box_contents || [],
      how_to_use: parsed.data.how_to_use || [],
      compatibility: parsed.data.compatibility || {},
      faq_items: parsed.data.faq_items || [],
    };

    const baseOnlyPayload = {
      slug: extendedPayload.slug,
      title: parsed.data.title,
      tagline: parsed.data.tagline,
      description: parsed.data.description,
      features: extendedPayload.features,
      specifications: extendedPayload.specifications,
      box_contents: extendedPayload.box_contents,
      how_to_use: extendedPayload.how_to_use,
      compatibility: extendedPayload.compatibility,
      images: parsed.data.images,
      offers: parsed.data.offers,
      price_single_pkr: parsed.data.price_single_pkr,
      price_bundle_pkr: parsed.data.price_bundle_pkr,
      bundle_savings_pkr: parsed.data.bundle_savings_pkr,
      is_active: parsed.data.is_active,
    };

    let lastErrorMessage = 'Failed to create product.';

    for (const db of clients) {
      try {
        let insertRes = await db
          .from('products')
          .insert(extendedPayload)
          .select(PRODUCT_EXTENDED_COLUMNS)
          .maybeSingle();

        if (insertRes.error && isUndefinedColumnError(insertRes.error)) {
          const {
            free_delivery: _fd,
            delivery_fee_pkr: _df,
            ...midPayload
          } = extendedPayload;
          insertRes = await db
            .from('products')
            .insert(midPayload)
            .select(PRODUCT_MID_COLUMNS)
            .maybeSingle();
        }

        if (insertRes.error && isUndefinedColumnError(insertRes.error)) {
          insertRes = await db
            .from('products')
            .insert(baseOnlyPayload)
            .select(PRODUCT_BASE_COLUMNS)
            .maybeSingle();
        }

        if (insertRes.error && insertRes.error.code === '23505') {
          insertRes = await db
            .from('products')
            .insert({ ...extendedPayload, slug: uniqueSlug })
            .select(PRODUCT_EXTENDED_COLUMNS)
            .maybeSingle();
        }

        if (!insertRes.error && insertRes.data) {
          res.status(201).json({
            product: enrichProductRow(insertRes.data as unknown as ProductDbRow),
          });
          return;
        }
        if (insertRes.error) {
          lastErrorMessage = `Failed to create product (${insertRes.error.message}).`;
        }
      } catch (err) {
        if (err instanceof Error && err.message) {
          lastErrorMessage = `Failed to create product (${err.message}).`;
        }
      }
    }

    res.status(500).json({ error: lastErrorMessage });
  });

  // Update Product Details, Category, Merchandising Flags, Rich Sections, Images, Pricing, and Status
  adminRouter.patch(
    '/products/:id',
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const clients = getAdminClients(req);
      if (clients.length === 0) {
        res.status(503).json({
          error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
        });
        return;
      }

      const id = String(req.params.id || '').trim();
      if (!UUID_REGEX.test(id)) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const parsed = validateAndNormalizeProductPayload(body);
      if ('error' in parsed) {
        res.status(400).json({ error: parsed.error });
        return;
      }

      const nowIso = new Date().toISOString();
      const baseUpdatePayload = {
        ...(parsed.data.slug ? { slug: parsed.data.slug } : {}),
        title: parsed.data.title,
        tagline: parsed.data.tagline,
        description: parsed.data.description,
        price_single_pkr: parsed.data.price_single_pkr,
        price_bundle_pkr: parsed.data.price_bundle_pkr,
        bundle_savings_pkr: parsed.data.bundle_savings_pkr,
        offers: parsed.data.offers,
        images: parsed.data.images,
        ...(parsed.data.features !== undefined ? { features: parsed.data.features } : {}),
        ...(parsed.data.specifications !== undefined
          ? { specifications: parsed.data.specifications }
          : {}),
        ...(parsed.data.box_contents !== undefined
          ? { box_contents: parsed.data.box_contents }
          : {}),
        ...(parsed.data.how_to_use !== undefined
          ? { how_to_use: parsed.data.how_to_use }
          : {}),
        ...(parsed.data.compatibility !== undefined
          ? { compatibility: parsed.data.compatibility }
          : {}),
        is_active: parsed.data.is_active,
        updated_at: nowIso,
      };

      let lastErrorMessage = 'Failed to update product.';

      for (const db of clients) {
        try {
          let updateRes = await db
            .from('products')
            .update({
              ...parsed.data,
              updated_at: nowIso,
            })
            .eq('id', id)
            .select(PRODUCT_EXTENDED_COLUMNS)
            .maybeSingle();

          if (updateRes.error && isUndefinedColumnError(updateRes.error)) {
            const {
              free_delivery: _fd,
              delivery_fee_pkr: _df,
              ...midUpdatePayload
            } = parsed.data;
            updateRes = await db
              .from('products')
              .update({
                ...midUpdatePayload,
                updated_at: nowIso,
              })
              .eq('id', id)
              .select(PRODUCT_MID_COLUMNS)
              .maybeSingle();
          }

          if (updateRes.error && isUndefinedColumnError(updateRes.error)) {
            updateRes = await db
              .from('products')
              .update(baseUpdatePayload)
              .eq('id', id)
              .select(PRODUCT_BASE_COLUMNS)
              .maybeSingle();
          }

          if (updateRes.error?.code === '23505') {
            res.status(409).json({
              error: 'Another product already uses this URL slug. Choose a different slug.',
            });
            return;
          }

          if (updateRes.error) {
            lastErrorMessage = `Failed to update product (${updateRes.error.message}).`;
            continue;
          }

          if (!updateRes.data) {
            res.status(404).json({ error: 'Product not found.' });
            return;
          }

          res.json({
            product: enrichProductRow(updateRes.data as unknown as ProductDbRow),
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.message) {
            lastErrorMessage = `Failed to update product (${err.message}).`;
          }
        }
      }

      res.status(500).json({ error: lastErrorMessage });
    }
  );

  // Delete or Safely Archive Product (preserves historical order foreign keys)
  adminRouter.delete(
    '/products/:id',
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const clients = getAdminClients(req);
      if (clients.length === 0) {
        res.status(503).json({
          error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
        });
        return;
      }

      const id = String(req.params.id || '').trim();
      if (!UUID_REGEX.test(id)) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }

      let lastErrorMessage = 'Failed to delete product.';

      for (const db of clients) {
        try {
          const { data: deleted, error } = await db
            .from('products')
            .delete()
            .eq('id', id)
            .select('id, title')
            .maybeSingle();

          if (!error && deleted) {
            res.json({ deleted: true, id: deleted.id });
            return;
          }

          if (
            error &&
            (error.code === '23503' ||
              (error.message || '').toLowerCase().includes('foreign key'))
          ) {
            // Historical orders reference this product — archive instead of breaking order history
            const { data: archived, error: archiveErr } = await db
              .from('products')
              .update({
                is_active: false,
                updated_at: new Date().toISOString(),
              })
              .eq('id', id)
              .select(PRODUCT_BASE_COLUMNS)
              .maybeSingle();

            if (!archiveErr && archived) {
              res.json({
                archived: true,
                product: enrichProductRow(archived as unknown as ProductDbRow),
              });
              return;
            }
          }

          if (error) {
            lastErrorMessage = `Failed to delete product (${error.message}).`;
            continue;
          }

          if (!deleted) {
            res.status(404).json({ error: 'Product not found.' });
            return;
          }
        } catch (err) {
          if (err instanceof Error && err.message) {
            lastErrorMessage = `Failed to delete product (${err.message}).`;
          }
        }
      }

      res.status(500).json({ error: lastErrorMessage });
    }
  );

  // Upload Media (Photo / Video up to 2.5MB JSON payload) -> Supabase Storage ('product-media')
  const MEDIA_BUCKET = 'product-media';

  function buildMediaObjectPath(folderRaw: string, fileNameRaw: string): string {
    const folder = folderRaw.replace(/[^a-z0-9/_-]/gi, '') || 'products';
    const extMatch = fileNameRaw.match(/\.[a-zA-Z0-9]+$/);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.bin';
    const base = fileNameRaw
      .replace(/\.[a-zA-Z0-9]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    return `${folder}/${base || 'media'}-${Date.now()}-${crypto.randomInt(100, 999)}${ext}`;
  }

  async function ensureProductMediaBucket(db: NonNullable<AuthenticatedAdminRequest['adminSupabase']>) {
    try {
      const { data: buckets } = await db.storage.listBuckets();
      if (!buckets?.some((b) => b.name === MEDIA_BUCKET)) {
        await db.storage.createBucket(MEDIA_BUCKET, {
          public: true,
          fileSizeLimit: 26214400,
        });
      }
    } catch {
      // Bucket may already exist or require SQL migration 006 if using anon+JWT client
    }
  }

  adminRouter.post('/upload', async (req: AuthenticatedAdminRequest, res: Response) => {
    const clients = getAdminClients(req);
    if (clients.length === 0) {
      res.status(503).json({
        error: getMissingServerSupabaseConfigMessage() || 'Storage not configured.',
      });
      return;
    }

    const body = (req.body || {}) as {
      fileName?: string;
      contentType?: string;
      folder?: string;
      base64?: string;
    };

    const base64 = String(body.base64 || '').trim();
    if (!base64) {
      res.status(400).json({ error: 'Missing file payload.' });
      return;
    }

    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'Direct upload must be under 2.5 MB.' });
      return;
    }

    const objectPath = buildMediaObjectPath(
      String(body.folder || 'products'),
      String(body.fileName || 'upload.jpg')
    );
    const contentType = String(body.contentType || 'application/octet-stream');

    let lastErr = 'Failed to upload media file.';
    for (const db of clients) {
      try {
        await ensureProductMediaBucket(db);
        const { error: uploadErr } = await db.storage
          .from(MEDIA_BUCKET)
          .upload(objectPath, buffer, {
            contentType,
            cacheControl: '31536000',
            upsert: true,
          });
        if (!uploadErr) {
          const { data: urlData } = db.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
          res.status(201).json({
            path: objectPath,
            publicUrl: urlData.publicUrl,
          });
          return;
        }
        lastErr = uploadErr.message;
      } catch (err) {
        if (err instanceof Error && err.message) {
          lastErr = err.message;
        }
      }
    }

    res.status(500).json({ error: lastErr });
  });

  adminRouter.post('/upload-url', async (req: AuthenticatedAdminRequest, res: Response) => {
    const clients = getAdminClients(req);
    if (clients.length === 0) {
      res.status(503).json({
        error: getMissingServerSupabaseConfigMessage() || 'Storage not configured.',
      });
      return;
    }

    const body = (req.body || {}) as {
      fileName?: string;
      folder?: string;
    };
    const objectPath = buildMediaObjectPath(
      String(body.folder || 'products'),
      String(body.fileName || 'upload.mp4')
    );

    let lastErr = 'Failed to prepare upload URL.';
    for (const db of clients) {
      try {
        await ensureProductMediaBucket(db);
        const { data, error } = await db.storage
          .from(MEDIA_BUCKET)
          .createSignedUploadUrl(objectPath);
        if (!error && data) {
          const { data: urlData } = db.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
          res.json({
            path: data.path,
            token: data.token,
            signedUrl: data.signedUrl,
            publicUrl: urlData.publicUrl,
          });
          return;
        }
        if (error?.message) lastErr = error.message;
      } catch (err) {
        if (err instanceof Error && err.message) lastErr = err.message;
      }
    }

    res.status(500).json({ error: lastErr });
  });

  // Get & Publish Live Storefront Content (Hero Slides, Banner, Categories, Assurances, FAQs)
  adminRouter.get('/storefront-content', async (req: AuthenticatedAdminRequest, res: Response) => {
    const clients = getAdminClients(req);
    if (clients.length === 0) {
      res.status(503).json({
        error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
      });
      return;
    }

    for (const db of clients) {
      try {
        const { data, error } = await db
          .from('storefront_settings')
          .select('content, updated_at')
          .eq('id', 'default')
          .maybeSingle();
        if (!error) {
          res.json({
            schemaReady: true,
            content: sanitizeStorefrontContent(
              data?.content,
              data?.updated_at ? String(data.updated_at) : undefined
            ),
          });
          return;
        }
      } catch {
        // Check fallback
      }
    }

    res.json({
      schemaReady: false,
      content: DEFAULT_SERVER_STOREFRONT_CONTENT,
    });
  });

  adminRouter.put('/storefront-content', async (req: AuthenticatedAdminRequest, res: Response) => {
    const clients = getAdminClients(req);
    if (clients.length === 0) {
      res.status(503).json({
        error: getMissingServerSupabaseConfigMessage() || 'Database not configured.',
      });
      return;
    }

    const body = (req.body || {}) as {
      content?: unknown;
      featuredIds?: string[];
      flashDealIds?: string[];
    };

    const nowIso = new Date().toISOString();
    const sanitized = sanitizeStorefrontContent(body.content, nowIso);
    sanitized.updatedAt = nowIso;

    let lastErr = 'Failed to publish storefront content.';

    for (const db of clients) {
      try {
        const { data, error } = await db
          .from('storefront_settings')
          .upsert(
            {
              id: 'default',
              content: sanitized,
              updated_at: nowIso,
            },
            { onConflict: 'id' }
          )
          .select('content, updated_at')
          .maybeSingle();

        if (!error) {
          if (Array.isArray(body.featuredIds) || Array.isArray(body.flashDealIds)) {
            const { data: prodIds } = await db.from('products').select('id');
            if (Array.isArray(prodIds)) {
              const featuredSet = new Set(body.featuredIds || []);
              const dealSet = new Set(body.flashDealIds || []);
              await Promise.all(
                prodIds.map((p) =>
                  db
                    .from('products')
                    .update({
                      ...(Array.isArray(body.featuredIds)
                        ? { is_featured: featuredSet.has(String(p.id)) }
                        : {}),
                      ...(Array.isArray(body.flashDealIds)
                        ? { is_flash_deal: dealSet.has(String(p.id)) }
                        : {}),
                      updated_at: nowIso,
                    })
                    .eq('id', p.id)
                )
              );
            }
          }

          res.json({
            published: true,
            content: sanitizeStorefrontContent(
              data?.content ?? sanitized,
              data?.updated_at ? String(data.updated_at) : nowIso
            ),
          });
          return;
        }
        lastErr = error.message;
      } catch (err) {
        if (err instanceof Error && err.message) {
          lastErr = err.message;
        }
      }
    }

    res.status(500).json({ error: lastErr });
  });

  app.use('/api/admin', adminRouter);

  // Ensure unmatched API routes return JSON 404 instead of SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  return app;
}
