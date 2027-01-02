import crypto from 'node:crypto';
import type { Request } from 'express';
import { cleanEnvValue } from './supabase.ts';

export const META_PIXEL_ID = '29292866367072918';
const META_GRAPH_API_VERSION = 'v21.0';
const CAPI_TIMEOUT_MS = 4000;

interface MetaCapiUserData {
  ph?: string[];
  fn?: string[];
  ln?: string[];
  ct?: string[];
  country?: string[];
  external_id?: string[];
  client_ip_address?: string;
  client_user_agent?: string;
  fbp?: string;
  fbc?: string;
}

interface MetaCapiContentItem {
  id: string;
  quantity: number;
  item_price: number;
}

interface MetaCapiCustomData {
  currency: 'PKR';
  value: number;
  order_id: string;
  content_type: 'product';
  content_ids: string[];
  content_name: string;
  num_items: number;
  contents?: MetaCapiContentItem[];
}

export interface MetaCapiResult {
  sent: boolean;
  skipped?: boolean;
  status?: number;
  error?: string;
}

function sha256LowerHex(value: string): string {
  return crypto.createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

function normalizePakistaniPhoneForMeta(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `92${digits.slice(1)}`;
  if (digits.startsWith('3') && digits.length === 10) return `92${digits}`;
  return digits;
}

function parseCookieValue(cookieHeader: string | undefined, name: string): string {
  if (!cookieHeader) return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
}

function extractClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff || req.ip || '';
  const firstIp = raw.split(',')[0]?.trim() || '';
  return firstIp;
}

function resolveEventSourceUrl(req: Request): string {
  const candidate = String(req.headers.referer || req.headers.origin || '').trim();
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      // Fallback below
    }
  }
  return 'https://easefinds.pk/';
}

function buildUserData(params: {
  fullName?: string;
  phone?: string;
  city?: string;
  externalId?: string;
  req?: Request;
}): MetaCapiUserData {
  const userData: MetaCapiUserData = {
    country: [sha256LowerHex('pk')],
  };

  const normalizedPhone = normalizePakistaniPhoneForMeta(params.phone || '');
  if (normalizedPhone) {
    userData.ph = [sha256LowerHex(normalizedPhone)];
  }

  const nameTokens = String(params.fullName || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (nameTokens.length > 0) {
    userData.fn = [sha256LowerHex(nameTokens[0])];
  }
  if (nameTokens.length > 1) {
    userData.ln = [sha256LowerHex(nameTokens[nameTokens.length - 1])];
  }

  const cleanCity = String(params.city || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (cleanCity) {
    userData.ct = [sha256LowerHex(cleanCity)];
  }

  if (params.externalId) {
    userData.external_id = [sha256LowerHex(params.externalId)];
  }

  if (params.req) {
    const ip = extractClientIp(params.req);
    if (ip) userData.client_ip_address = ip;

    const ua = String(params.req.headers['user-agent'] || '').trim();
    if (ua) userData.client_user_agent = ua;

    const cookieHeader = params.req.headers.cookie;
    const fbp = parseCookieValue(cookieHeader, '_fbp');
    const fbc = parseCookieValue(cookieHeader, '_fbc');
    if (fbp) userData.fbp = fbp;
    if (fbc) userData.fbc = fbc;
  }

  return userData;
}

async function sendMetaCapiPayload(payload: {
  event_name: string;
  event_time: number;
  event_id: string;
  action_source: 'website' | 'system_generated';
  event_source_url?: string;
  user_data: MetaCapiUserData;
  custom_data: MetaCapiCustomData;
}): Promise<MetaCapiResult> {
  const accessToken = cleanEnvValue(process.env.META_CAPI_ACCESS_TOKEN);
  if (!accessToken) {
    return { sent: false, skipped: true };
  }

  const endpoint = `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${META_PIXEL_ID}/events`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        data: [payload],
        access_token: accessToken,
      }),
      signal: AbortSignal.timeout(CAPI_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        sent: false,
        status: response.status,
        error: `Meta CAPI responded with HTTP ${response.status}`,
      };
    }

    return { sent: true, status: response.status };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : 'Meta CAPI request failed',
    };
  }
}

function normalizeMetaPurchaseValue(value: number): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Number(numeric.toFixed(2));
}

export async function sendMetaCapiPurchaseEvent(params: {
  eventId: string;
  orderReference: string;
  productId: string;
  productIds?: string[];
  productTitle: string;
  totalPkr: number;
  totalPieces: number;
  currency?: 'PKR';
  contents?: MetaCapiContentItem[];
  customer: {
    fullName: string;
    phone: string;
    city: string;
  };
  req?: Request;
}): Promise<MetaCapiResult> {
  const safePieces = Math.max(1, Math.round(Number(params.totalPieces || 1)));
  const safeTotalPkr = normalizeMetaPurchaseValue(params.totalPkr);
  const unitPrice = normalizeMetaPurchaseValue(safeTotalPkr / safePieces);
  const resolvedCurrency = params.currency === 'PKR' ? 'PKR' : 'PKR';
  const resolvedContentIds =
    params.productIds && params.productIds.length > 0
      ? params.productIds
      : [params.productId || 'easefinds-order'];
  const resolvedContents =
    params.contents && params.contents.length > 0
      ? params.contents.map((item) => ({
          id: item.id,
          quantity: Math.max(1, Math.round(Number(item.quantity || 1))),
          item_price: normalizeMetaPurchaseValue(item.item_price),
        }))
      : [
          {
            id: params.productId || 'easefinds-order',
            quantity: safePieces,
            item_price: unitPrice,
          },
        ];

  return sendMetaCapiPayload({
    event_name: 'Purchase',
    event_time: Math.floor(Date.now() / 1000),
    event_id: params.eventId,
    action_source: 'website',
    event_source_url: params.req ? resolveEventSourceUrl(params.req) : 'https://easefinds.pk/',
    user_data: buildUserData({
      fullName: params.customer.fullName,
      phone: params.customer.phone,
      city: params.customer.city,
      externalId: params.orderReference,
      req: params.req,
    }),
    custom_data: {
      currency: resolvedCurrency,
      value: safeTotalPkr,
      order_id: params.orderReference,
      content_type: 'product',
      content_ids: resolvedContentIds,
      content_name: params.productTitle || 'EaseFinds.pk Order',
      num_items: safePieces,
      contents: resolvedContents,
    },
  });
}

export async function sendMetaCapiOrderDeliveredEvent(params: {
  order: {
    order_number: string;
    product_id: string;
    product_title: string;
    total_pieces: number;
    total_pkr: number;
    customer_name: string;
    customer_phone: string;
    city: string;
  };
}): Promise<MetaCapiResult> {
  const safePieces = Math.max(1, Math.round(Number(params.order.total_pieces || 1)));
  const safeTotalPkr = Math.max(0, Math.round(Number(params.order.total_pkr || 0)));
  const unitPrice = Math.round(safeTotalPkr / safePieces);

  return sendMetaCapiPayload({
    event_name: 'OrderDelivered',
    event_time: Math.floor(Date.now() / 1000),
    event_id: `delivered_${params.order.order_number}`,
    action_source: 'system_generated',
    user_data: buildUserData({
      fullName: params.order.customer_name,
      phone: params.order.customer_phone,
      city: params.order.city,
      externalId: params.order.order_number,
    }),
    custom_data: {
      currency: 'PKR',
      value: safeTotalPkr,
      order_id: params.order.order_number,
      content_type: 'product',
      content_ids: [params.order.product_id || 'easefinds-order'],
      content_name: params.order.product_title || 'EaseFinds.pk Order',
      num_items: safePieces,
      contents: [
        {
          id: params.order.product_id || 'easefinds-order',
          quantity: safePieces,
          item_price: unitPrice,
        },
      ],
    },
  });
}
