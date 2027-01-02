declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

export const META_PIXEL_ID = '29292866367072918';

function safeFbq(...args: unknown[]): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') {
    return;
  }
  try {
    window.fbq(...args);
  } catch {
    // Never let analytics errors interrupt storefront checkout or UX
  }
}

export function trackPageView(): void {
  safeFbq('track', 'PageView');
}

export function trackViewContent(params: {
  contentId: string;
  contentName: string;
  contentCategory?: string;
  valuePkr: number;
}): void {
  safeFbq('track', 'ViewContent', {
    content_ids: [params.contentId],
    content_name: params.contentName,
    ...(params.contentCategory ? { content_category: params.contentCategory } : {}),
    content_type: 'product',
    value: params.valuePkr,
    currency: 'PKR',
  });
}

export function trackAddToCart(params: {
  contentId: string;
  contentName: string;
  quantity: number;
  unitPricePkr: number;
  totalPkr: number;
}): void {
  safeFbq('track', 'AddToCart', {
    content_ids: [params.contentId],
    content_name: params.contentName,
    content_type: 'product',
    num_items: params.quantity,
    contents: [
      {
        id: params.contentId,
        quantity: params.quantity,
        item_price: params.unitPricePkr,
      },
    ],
    value: params.totalPkr,
    currency: 'PKR',
  });
}

export const META_PIXEL_CURRENCY = 'PKR' as const;

export function normalizeMetaPurchaseValue(value: number): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Number(numeric.toFixed(2));
}

export function trackPurchase(params: {
  eventId?: string;
  orderId: string;
  contentId: string;
  contentIds?: string[];
  contentName: string;
  quantity: number;
  unitPricePkr: number;
  totalPkr: number;
  currency?: 'PKR';
  contents?: Array<{ id: string; quantity: number; item_price: number }>;
}): void {
  const dedupEventId = params.eventId || `purchase_${params.orderId}`;
  const safeQuantity = Math.max(1, Math.round(Number(params.quantity || 1)));
  const safeTotalPkr = normalizeMetaPurchaseValue(params.totalPkr);
  const safeUnitPricePkr = normalizeMetaPurchaseValue(params.unitPricePkr);
  const resolvedCurrency = params.currency === 'PKR' ? 'PKR' : META_PIXEL_CURRENCY;
  const resolvedContentIds =
    params.contentIds && params.contentIds.length > 0
      ? params.contentIds
      : [params.contentId];
  const resolvedContents =
    params.contents && params.contents.length > 0
      ? params.contents.map((item) => ({
          id: item.id,
          quantity: Math.max(1, Math.round(Number(item.quantity || 1))),
          item_price: normalizeMetaPurchaseValue(item.item_price),
        }))
      : [
          {
            id: params.contentId,
            quantity: safeQuantity,
            item_price: safeUnitPricePkr,
          },
        ];

  safeFbq(
    'track',
    'Purchase',
    {
      order_id: params.orderId,
      content_ids: resolvedContentIds,
      content_name: params.contentName,
      content_type: 'product',
      num_items: safeQuantity,
      contents: resolvedContents,
      value: safeTotalPkr,
      currency: resolvedCurrency,
    },
    { eventID: dedupEventId }
  );
}
