import {
  BLOCKED_DEPLOYMENT_MESSAGE,
  isOrderDeploymentAllowed,
} from '../lib/deploymentGuard';
import {
  getMissingSupabaseClientConfigMessage,
  supabaseClient,
} from '../lib/supabaseClient';
import type {
  CartItem,
  CheckoutFormData,
  OrderConfirmation,
} from '../types/store';

export interface CheckoutValidationErrors {
  fullName?: string;
  phone?: string;
  city?: string;
  address?: string;
}

export function validateCheckoutForm(data: CheckoutFormData): CheckoutValidationErrors {
  const errors: CheckoutValidationErrors = {};

  if (!data.fullName.trim() || data.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name.';
  }

  const normalizedPhone = data.phone.replace(/[\s-]/g, '');
  if (!/^(\+92|0)?3\d{9}$/.test(normalizedPhone)) {
    errors.phone = 'Enter a valid Pakistani mobile number (e.g. 03001234567).';
  }

  if (!data.city.trim() || data.city.trim().length < 2) {
    errors.city = 'Please enter your delivery city.';
  }

  if (!data.address.trim() || data.address.trim().length < 8) {
    errors.address = 'Please enter your complete delivery address.';
  }

  return errors;
}

async function submitOrderViaSupabaseRpc(
  cleanCustomer: CheckoutFormData,
  items: CartItem[]
): Promise<OrderConfirmation> {
  if (!isOrderDeploymentAllowed()) {
    throw new Error(BLOCKED_DEPLOYMENT_MESSAGE);
  }
  if (!supabaseClient) {
    throw new Error(
      getMissingSupabaseClientConfigMessage() ||
        'Missing Supabase URL or Anon/Publishable Key configuration.'
    );
  }

  const orderReferences: string[] = [];
  let grandTotalPkr = 0;
  let placedAtIso = new Date().toISOString();

  const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  for (const item of items) {
    const candidateSlug =
      item.slug?.trim() ||
      (item.productId && !UUID_REGEX.test(item.productId) ? item.productId.trim() : '');
    let targetProductUuid =
      item.productId && UUID_REGEX.test(item.productId) ? item.productId : null;

    if (!targetProductUuid && candidateSlug) {
      const { data: matchedProduct } = await supabaseClient
        .from('products')
        .select('id')
        .eq('slug', candidateSlug)
        .eq('is_active', true)
        .maybeSingle();
      if (matchedProduct?.id && UUID_REGEX.test(String(matchedProduct.id))) {
        targetProductUuid = String(matchedProduct.id);
      }
    }

    if (!targetProductUuid && !candidateSlug) {
      throw new Error(
        `Unable to identify product "${item.title}". Please refresh the page and try again.`
      );
    }

    let rpcRes = await supabaseClient.rpc('place_cod_order_item_v2', {
      p_customer_name: cleanCustomer.fullName,
      p_customer_phone: cleanCustomer.phone,
      p_city: cleanCustomer.city,
      p_delivery_address: cleanCustomer.address,
      p_product_id: targetProductUuid,
      p_product_slug: candidateSlug || null,
      p_offer_id: item.offerId,
      p_quantity: item.quantity,
    });

    if (
      rpcRes.error &&
      (rpcRes.error.code === 'PGRST202' ||
        rpcRes.error.message.includes('place_cod_order_item_v2'))
    ) {
      if (!targetProductUuid) {
        throw new Error(
          `Could not resolve product "${item.title}" in the database. Please run supabase/migrations/007_order_snapshots_and_attribution.sql in Supabase SQL Editor and try again.`
        );
      }

      rpcRes = await supabaseClient.rpc('place_cod_order_item', {
        p_customer_name: cleanCustomer.fullName,
        p_customer_phone: cleanCustomer.phone,
        p_city: cleanCustomer.city,
        p_delivery_address: cleanCustomer.address,
        p_product_id: targetProductUuid,
        p_offer_id: item.offerId,
        p_quantity: item.quantity,
      });
    }

    if (
      rpcRes.error &&
      (rpcRes.error.code === 'PGRST202' ||
        rpcRes.error.message.includes('place_cod_order_item'))
    ) {
      throw new Error(
        'Database order function (place_cod_order_item) is not installed yet. Please run supabase/migrations/007_order_snapshots_and_attribution.sql in Supabase SQL Editor.'
      );
    }

    if (rpcRes.error) {
      throw new Error(
        rpcRes.error.message || 'Unable to place your order. Please try again.'
      );
    }

    const row = rpcRes.data as {
      order_number?: string;
      total_pkr?: number;
      created_at?: string;
    } | null;

    if (!row?.order_number) {
      throw new Error('Unexpected response while saving your order.');
    }

    orderReferences.push(row.order_number);
    grandTotalPkr += Number(row.total_pkr || 0);
    if (row.created_at) placedAtIso = row.created_at;
  }

  const orderReference = orderReferences.join(', ');
  return {
    orderReference,
    orderReferences,
    metaEventId: `purchase_${orderReferences.join('_')}`,
    placedAtIso,
    totalPkr: grandTotalPkr,
    customer: cleanCustomer,
  };
}

export async function submitOrder(
  customer: CheckoutFormData,
  items: CartItem[]
): Promise<OrderConfirmation> {
  if (!isOrderDeploymentAllowed()) {
    throw new Error(BLOCKED_DEPLOYMENT_MESSAGE);
  }

  const cleanCustomer: CheckoutFormData = {
    fullName: customer.fullName.trim(),
    phone: customer.phone.trim(),
    city: customer.city.trim(),
    address: customer.address.trim(),
  };

  let response: Response | null = null;
  try {
    response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: cleanCustomer,
        items: items.map((item) => ({
          productId: item.productId,
          slug: item.slug,
          offerId: item.offerId,
          quantity: item.quantity,
        })),
      }),
    });
  } catch {
    // Network error reaching /api/orders -> try direct Supabase RPC fallback
    return submitOrderViaSupabaseRpc(cleanCustomer, items);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    // Static-only host or proxy returned HTML instead of API JSON -> fallback to Supabase RPC
    return submitOrderViaSupabaseRpc(cleanCustomer, items);
  }

  const data = (await response.json()) as Partial<OrderConfirmation> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || 'Unable to place your order. Please try again.');
  }

  if (!data.orderReference) {
    throw new Error('Order response was incomplete. Please try again.');
  }

  const fallbackTotal = items.reduce(
    (sum, item) => sum + item.unitPricePkr * item.quantity,
    0
  );
  const resolvedReferences = Array.isArray(data.orderReferences)
    ? data.orderReferences
    : [data.orderReference];

  return {
    orderReference: data.orderReference,
    orderReferences: resolvedReferences,
    metaEventId: data.metaEventId || `purchase_${resolvedReferences.join('_')}`,
    placedAtIso: data.placedAtIso || new Date().toISOString(),
    totalPkr: typeof data.totalPkr === 'number' ? data.totalPkr : fallbackTotal,
    customer: {
      fullName: data.customer?.fullName || cleanCustomer.fullName,
      phone: data.customer?.phone || cleanCustomer.phone,
      city: data.customer?.city || cleanCustomer.city,
      address: data.customer?.address || cleanCustomer.address,
    },
  };
}
