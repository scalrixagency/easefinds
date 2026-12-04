import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import {
  type AuthenticatedAdminRequest,
  requireAuthorizedAdmin,
} from './server/authMiddleware.ts';
import {
  getServerConfigStatus,
  getServerSupabaseClients,
} from './server/supabase.ts';
import {
  sendMetaCapiOrderDeliveredEvent,
  sendMetaCapiPurchaseEvent,
} from './server/metaCapi.ts';
import {
  isVercelDeploymentRequest,
  requireVercelDeployment,
} from './server/deploymentGuard.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // =========================================================================
  // Health & Config Status
  // =========================================================================
  app.get('/api/health', async (req: Request, res: Response) => {
    const config = getServerConfigStatus();
    const { admin, pub } = getServerSupabaseClients();
    const client = admin || pub;
    const deploymentCheck = isVercelDeploymentRequest(req);

    let supabaseReachable = false;
    let schemaReady = false;
    let schemaError: string | null = null;

    if (client && deploymentCheck.allowed) {
      try {
        const { error: prodErr } = await client
          .from('products')
          .select('id')
          .limit(1);
        supabaseReachable = true;
        if (!prodErr) {
          schemaReady = true;
        } else {
          schemaError = prodErr.message;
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
    const client = admin || pub;
    if (!client) {
      res.json({ configured: false, product: null });
      return;
    }

    try {
      const { data, error } = await client
        .from('products')
        .select(
          'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active'
        )
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (error) {
        res.json({ configured: true, product: null, schemaReady: false });
        return;
      }

      res.json({ configured: true, product: data || null, schemaReady: true });
    } catch {
      res.json({ configured: true, product: null });
    }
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
          'Order service is not configured yet. Please check your Supabase environment variables.',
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
        res.status(503).json({
          error: 'Database schema is not ready yet. Please apply supabase/schema.sql in Supabase.',
        });
        return;
      }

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

      if (insertError || !insertedOrders || insertedOrders.length === 0) {
        res.status(500).json({
          error: 'Unable to save your order right now. Please try again.',
        });
        return;
      }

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

    // Path B: Validated Postgres RPC using the anon/publishable key when service role is not set
    const orderReferences: string[] = [];
    let grandTotalPkr = 0;
    let totalPiecesOrdered = 0;
    let placedAtIso = new Date().toISOString();

    for (const item of cleanItems) {
      const { data: rpcData, error: rpcError } = await activePublicClient!.rpc(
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
              'Order placement setup is incomplete: either run the updated SQL (place_cod_order function) in Supabase SQL Editor or set SUPABASE_SERVICE_ROLE_KEY in server Secrets.',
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

  // List & Search Orders + Total Count
  adminRouter.get('/orders', async (req: AuthenticatedAdminRequest, res: Response) => {
    const db = req.adminSupabase;
    if (!db) {
      res.status(503).json({ error: 'Database not configured.' });
      return;
    }

    const rawQ = String(req.query.q || '').trim();
    const safeQ = rawQ.replace(/[,().*%\\]/g, '').trim().slice(0, 60);
    const statusParam = String(req.query.status || '').trim();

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

    if (countError || ordersResult.error) {
      res.status(500).json({ error: 'Failed to load orders from database.' });
      return;
    }

    res.json({
      orders: ordersResult.data || [],
      totalCount: totalCount ?? 0,
    });
  });

  // Update Order Status
  adminRouter.patch(
    '/orders/:id/status',
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const db = req.adminSupabase;
      if (!db) {
        res.status(503).json({ error: 'Database not configured.' });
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
        res.status(500).json({ error: 'Failed to update order status.' });
        return;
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
    }
  );

  // Admin Overview Metrics + Recent Orders
  adminRouter.get('/overview', async (req: AuthenticatedAdminRequest, res: Response) => {
    const db = req.adminSupabase;
    if (!db) {
      res.status(503).json({ error: 'Database not configured.' });
      return;
    }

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

    if (totalRes.error || newRes.error || deliveredRes.error || recentRes.error) {
      res.status(500).json({ error: 'Failed to load admin overview.' });
      return;
    }

    res.json({
      totalOrders: totalRes.count ?? 0,
      newOrders: newRes.count ?? 0,
      deliveredOrders: deliveredRes.count ?? 0,
      recentOrders: recentRes.data || [],
    });
  });

  // List Products
  adminRouter.get('/products', async (req: AuthenticatedAdminRequest, res: Response) => {
    const db = req.adminSupabase;
    if (!db) {
      res.status(503).json({ error: 'Database not configured.' });
      return;
    }

    const { data, error } = await db
      .from('products')
      .select(
        'id, slug, title, tagline, description, features, specifications, box_contents, how_to_use, compatibility, images, offers, price_single_pkr, price_bundle_pkr, bundle_savings_pkr, is_active, created_at, updated_at'
      )
      .order('created_at', { ascending: true });

    if (error) {
      res.status(500).json({ error: 'Failed to load products.' });
      return;
    }

    res.json({ products: data || [] });
  });

  // Update Product Details, Images, Pricing, and Active Status
  adminRouter.patch(
    '/products/:id',
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const db = req.adminSupabase;
      if (!db) {
        res.status(503).json({ error: 'Database not configured.' });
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
        res.status(500).json({ error: 'Failed to update product.' });
        return;
      }

      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      res.json({ product: updated });
    }
  );

  app.use('/api/admin', adminRouter);

  // Ensure unmatched API routes return JSON 404 instead of SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // =========================================================================
  // Vite Dev Middleware or Production Static Serving
  // =========================================================================
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EaseFinds.pk server listening on http://localhost:${PORT}`);
  });
}

startServer();
