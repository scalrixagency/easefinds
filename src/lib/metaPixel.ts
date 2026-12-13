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

export function trackPurchase(params: {
  eventId?: string;
  orderId: string;
  contentId: string;
  contentIds?: string[];
  contentName: string;
  quantity: number;
  unitPricePkr: number;
  totalPkr: number;
  contents?: Array<{ id: string; quantity: number; item_price: number }>;
}): void {
  const dedupEventId = params.eventId || `purchase_${params.orderId}`;
  const resolvedContentIds =
    params.contentIds && params.contentIds.length > 0
      ? params.contentIds
      : [params.contentId];
  const resolvedContents =
    params.contents && params.contents.length > 0
      ? params.contents
      : [
          {
            id: params.contentId,
            quantity: params.quantity,
            item_price: params.unitPricePkr,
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
      num_items: params.quantity,
      contents: resolvedContents,
      value: params.totalPkr,
      currency: 'PKR',
    },
    { eventID: dedupEventId }
  );
}
