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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomPart = crypto.randomInt(1000, 9999);
  return `EF-${datePart}-${randomPart}`;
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
  description: string;
  features: unknown;
  specifications: unknown;
  box_contents: unknown;
  how_to_use: unknown;
  compatibility: unknown;
  images: unknown;
  offers: unknown;
  price_single_pkr: number;
  price_bundle_pkr: number;
  bundle_savings_pkr: number;
  is_active: boolean;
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
  app.use(express.json({ limit: '1mb' }));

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
  // Public Storefront: Read Active Product
  // =========================================================================
  app.get('/api/product', requireVercelDeployment, async (_req: Request, res: Response) => {
    const { admin, pub } = getServerSupabaseClients();
    const candidates = [admin, pub].filter(
      (c): c is NonNullable<typeof c> => Boolean(c)
    );
    if (candidates.length === 0) {
      res.json({
        configured: false,
        product: null,
        error: getMissingServerSupabaseConfigMessage(),
      });
      return;
    }

    try {
      let lastError: { message?: string } | null = null;
      for (const client of candidates) {
        const { data, error } = await client
          .from('products')
          .select(
            'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active'
          )
          .eq('is_active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();

        if (!error) {
          res.json({ configured: true, product: data || null, schemaReady: true });
          return;
        }
        lastError = error;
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

  // =========================================================================
  // Public Storefront: Independent Star Ratings
  // =========================================================================
  app.get('/api/ratings', requireVercelDeployment, async (_req: Request, res: Response) => {
    const { admin, pub } = getServerSupabaseClients();
    const client = admin || pub;
    if (!client) {
      res.json({ ratings: [], average: 0, count: 0 });
      return;
    }

    try {
      const { data, error } = await client
        .from('ratings')
        .select('rating')
        .order('created_at', { ascending: false })
        .limit(1000);

      if (error || !Array.isArray(data)) {
        res.json({ ratings: [], average: 0, count: 0 });
        return;
      }

      const values = data
        .map((row) => Number(row.rating))
        .filter((val) => Number.isFinite(val) && val >= 1 && val <= 5);
      const count = values.length;
      const average =
        count > 0 ? values.reduce((sum, val) => sum + val, 0) / count : 0;

      res.json({ ratings: values, average, count });
    } catch {
      res.json({ ratings: [], average: 0, count: 0 });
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

    const rawRating = Math.round(Number((req.body as { rating?: number })?.rating));
    if (!Number.isFinite(rawRating) || rawRating < 1 || rawRating > 5) {
      res.status(400).json({ error: 'Please select a star rating from 1 to 5.' });
      return;
    }

    const clients = [admin, pub].filter((c): c is NonNullable<typeof c> => Boolean(c));
    let productId: string | null = null;
    for (const c of clients) {
      try {
        const { data: product, error } = await c
          .from('products')
          .select('id')
          .eq('is_active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (!error && product?.id) {
          productId = product.id;
          break;
        }
      } catch {
        // Optional foreign key can remain null if product lookup fails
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

    const { data: allRows } = await activeClient
      .from('ratings')
      .select('rating')
      .order('created_at', { ascending: false })
      .limit(1000);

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
  app.get('/api/reviews', requireVercelDeployment, async (_req: Request, res: Response) => {
    const { admin, pub } = getServerSupabaseClients();
    const client = admin || pub;
    if (!client) {
      res.json({ reviews: [] });
      return;
    }

    try {
      const { data, error } = await client
        .from('reviews')
        .select('id, product_id, customer_name, city, comment, status, created_at')
        .eq('status', 'approved')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error || !Array.isArray(data)) {
        res.json({ reviews: [] });
        return;
      }

      res.json({ reviews: (data as ReviewDbRow[]).map(mapReviewRow) });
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

    const body = req.body as { name?: string; city?: string; comment?: string };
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
    let productId: string | null = null;
    for (const c of clients) {
      try {
        const { data: product, error } = await c
          .from('products')
          .select('id')
          .eq('is_active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (!error && product?.id) {
          productId = product.id;
          break;
        }
      } catch {
        // Optional product reference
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

    if (rawItems.length > 10) {
      res.status(400).json({ error: 'Too many line items in one order.' });
      return;
    }

    // Validate item shapes upfront
    const cleanItems: Array<{ offerId: string; quantity: number }> = [];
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
      cleanItems.push({ offerId, quantity: qty });
    }

    // Path A: Direct server insert when SUPABASE_SERVICE_ROLE_KEY is configured
    if (activeAdminClient) {
      let shouldFallbackToRpc = false;

      const { data: product, error: productError } = await activeAdminClient
        .from('products')
        .select(
          'id, slug, title, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active'
        )
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (productError) {
        if (isPermissionOrRlsError(productError)) {
          // Table grant error on direct products query -> fall through to SECURITY DEFINER RPC
          shouldFallbackToRpc = true;
        } else {
          res.status(503).json({
            error: `Database query failed (${productError.message}). Please apply supabase/schema.sql in Supabase SQL Editor.`,
          });
          return;
        }
      }

      if (!shouldFallbackToRpc) {
        if (!product) {
          res.status(400).json({ error: 'This product is currently unavailable.' });
          return;
        }

        const offers = resolveProductOffers(product as ProductDbRow);
        const rowsToInsert = [];
        let grandTotalPkr = 0;
        let totalPiecesOrdered = 0;

        for (const item of cleanItems) {
          const matchedOffer = offers.find((o) => o.id === item.offerId);
          if (!matchedOffer) {
            res.status(400).json({ error: 'Selected product offer is invalid.' });
            return;
          }
          const lineTotal = matchedOffer.pricePkr * item.quantity;
          const linePieces = matchedOffer.pieces * item.quantity;
          grandTotalPkr += lineTotal;
          totalPiecesOrdered += linePieces;
          rowsToInsert.push({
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
          });
        }

        const { data: insertedOrders, error: insertError } = await activeAdminClient
          .from('orders')
          .insert(rowsToInsert)
          .select('id, order_number, total_pkr, created_at');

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

          try {
            await sendMetaCapiPurchaseEvent({
              eventId: metaEventId,
              orderReference,
              productId: product.id,
              productTitle: product.title,
              totalPkr: grandTotalPkr,
              totalPieces: totalPiecesOrdered,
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
            placedAtIso: insertedOrders[0].created_at,
            totalPkr: grandTotalPkr,
            customer: { fullName, phone, city, address },
          });
          return;
        }
      }
    }

    // Path B: Validated SECURITY DEFINER Postgres RPC (place_cod_order)
    const rpcClient = activePublicClient || activeAdminClient;
    const orderReferences: string[] = [];
    let grandTotalPkr = 0;
    let totalPiecesOrdered = 0;
    let placedAtIso = new Date().toISOString();

    for (const item of cleanItems) {
      const { data: rpcData, error: rpcError } = await rpcClient!.rpc(
        'place_cod_order',
        {
          p_customer_name: fullName,
          p_customer_phone: phone,
          p_city: city,
          p_delivery_address: address,
          p_offer_id: item.offerId,
          p_quantity: item.quantity,
        }
      );

      if (rpcError) {
        const msg = rpcError.message || '';
        if (msg.includes('place_cod_order') || rpcError.code === 'PGRST202') {
          res.status(503).json({
            error:
              'Order placement setup is incomplete: either run supabase/schema.sql (place_cod_order function) in Supabase SQL Editor or check SUPABASE_SERVICE_ROLE_KEY in environment variables.',
          });
          return;
        }
        res.status(400).json({
          error: msg || 'Unable to save your order right now. Please try again.',
        });
        return;
      }

      const record = rpcData as {
        order_number?: string;
        total_pkr?: number;
        created_at?: string;
      } | null;

      if (!record?.order_number) {
        res.status(500).json({ error: 'Unexpected response while saving order.' });
        return;
      }

      orderReferences.push(record.order_number);
      grandTotalPkr += Number(record.total_pkr || 0);
      totalPiecesOrdered += (item.offerId === 'bundle-2' ? 2 : 1) * item.quantity;
      if (record.created_at) {
        placedAtIso = record.created_at;
      }
    }

    const orderReference = orderReferences.join(', ');
    const metaEventId = `purchase_${orderReferences.join('_')}`;

    try {
      await sendMetaCapiPurchaseEvent({
        eventId: metaEventId,
        orderReference,
        productId: 'automatic-water-dispenser-pump',
        productTitle: 'Automatic Water Dispenser Pump',
        totalPkr: grandTotalPkr,
        totalPieces: totalPiecesOrdered,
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
      placedAtIso,
      totalPkr: grandTotalPkr,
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
        const [{ count: totalCount, error: countError }, ordersResult] = await Promise.all([
          db.from('orders').select('id', { count: 'exact', head: true }),
          (() => {
            let query = db
              .from('orders')
              .select(
                'id, order_number, product_id, product_title, offer_id, offer_label, pieces_per_offer, quantity, total_pieces, unit_price_pkr, total_pkr, customer_name, customer_phone, city, delivery_address, payment_method, status, created_at, updated_at'
              )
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
          })(),
        ]);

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

          const { data: updated, error } = await db
            .from('orders')
            .update({
              status: nextStatus,
              updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select(
              'id, order_number, product_id, product_title, offer_id, offer_label, pieces_per_offer, quantity, total_pieces, unit_price_pkr, total_pkr, customer_name, customer_phone, city, delivery_address, payment_method, status, created_at, updated_at'
            )
            .maybeSingle();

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
        const [totalRes, newRes, deliveredRes, recentRes] = await Promise.all([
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
            .select(
              'id, order_number, product_title, offer_label, quantity, total_pieces, total_pkr, customer_name, customer_phone, city, status, created_at'
            )
            .order('created_at', { ascending: false })
            .limit(5),
        ]);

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
                .select(
                  'id, order_number, product_title, offer_label, quantity, total_pieces, total_pkr, customer_name, customer_phone, city, status, created_at'
                )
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
        const { data, error } = await db
          .from('products')
          .select(
            'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active, created_at, updated_at'
          )
          .order('created_at', { ascending: true });

        if (!error) {
          res.json({ products: data || [] });
          return;
        }
        lastErrorMessage = `Failed to load products (${error.message}).`;
      } catch (err) {
        if (err instanceof Error && err.message) {
          lastErrorMessage = `Failed to load products (${err.message}).`;
        }
      }
    }

    res.status(500).json({ error: lastErrorMessage });
  });

  // Update Product Details, Images, Pricing, and Active Status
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

      const body = req.body as {
        title?: string;
        tagline?: string;
        description?: string;
        price_single_pkr?: number;
        price_bundle_pkr?: number;
        is_active?: boolean;
        images?: Array<{
          id?: string;
          src?: string;
          alt?: string;
          caption?: string;
          mediaType?: 'image' | 'video';
        }>;
      };

      const title = String(body.title || '').trim();
      const tagline = String(body.tagline || '').trim();
      const description = String(body.description || '').trim();
      const priceSingle = Math.round(Number(body.price_single_pkr));
      const priceBundle = Math.round(Number(body.price_bundle_pkr));
      const isActive = Boolean(body.is_active);

      if (title.length < 2 || title.length > 160) {
        res.status(400).json({ error: 'Product title must be 2–160 characters.' });
        return;
      }
      if (tagline.length > 240) {
        res.status(400).json({ error: 'Tagline must be under 240 characters.' });
        return;
      }
      if (description.length > 4000) {
        res.status(400).json({ error: 'Description must be under 4000 characters.' });
        return;
      }
      if (!Number.isFinite(priceSingle) || priceSingle < 1) {
        res.status(400).json({ error: 'Single piece price must be at least Rs. 1.' });
        return;
      }
      if (!Number.isFinite(priceBundle) || priceBundle < 1) {
        res.status(400).json({ error: '2 pieces bundle price must be at least Rs. 1.' });
        return;
      }

      const rawImages = Array.isArray(body.images) ? body.images : [];
      if (rawImages.length === 0 || rawImages.length > 15) {
        res.status(400).json({ error: 'Include between 1 and 15 product media items.' });
        return;
      }

      const cleanImages = [];
      for (let idx = 0; idx < rawImages.length; idx++) {
        const item = rawImages[idx];
        const src = String(item?.src || '').trim();
        const isSafeUrl =
          src.startsWith('/') ||
          src.startsWith('https://') ||
          src.startsWith('http://');
        if (!isSafeUrl) {
          res.status(400).json({
            error: 'Each media URL must start with /, https://, or http://.',
          });
          return;
        }
        cleanImages.push({
          id: String(item?.id || `media-${idx + 1}`).trim() || `media-${idx + 1}`,
          src,
          alt: String(item?.alt || title).trim() || title,
          caption: String(item?.caption || title).trim() || title,
          mediaType: item?.mediaType === 'video' ? 'video' : 'image',
        });
      }

      const bundleSavings = Math.max(0, priceSingle * 2 - priceBundle);
      const updatedOffers = [
        {
          id: 'single',
          label: '1 Piece',
          shortLabel: '1 Piece',
          pieces: 1,
          pricePkr: priceSingle,
        },
        {
          id: 'bundle-2',
          label: '2 Pieces',
          shortLabel: '2 Pieces',
          pieces: 2,
          pricePkr: priceBundle,
          ...(bundleSavings > 0 ? { savingsNote: `Save Rs. ${bundleSavings}` } : {}),
        },
      ];

      let lastErrorMessage = 'Failed to update product.';

      for (const db of clients) {
        try {
          const { data: updated, error } = await db
            .from('products')
            .update({
              title,
              tagline,
              description,
              price_single_pkr: priceSingle,
              price_bundle_pkr: priceBundle,
              bundle_savings_pkr: bundleSavings,
              offers: updatedOffers,
              images: cleanImages,
              is_active: isActive,
              updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select(
              'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active, created_at, updated_at'
            )
            .maybeSingle();

          if (error) {
            lastErrorMessage = `Failed to update product (${error.message}).`;
            continue;
          }

          if (!updated) {
            res.status(404).json({ error: 'Product not found.' });
            return;
          }

          res.json({ product: updated });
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

  app.use('/api/admin', adminRouter);

  // Ensure unmatched API routes return JSON 404 instead of SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  return app;
}
