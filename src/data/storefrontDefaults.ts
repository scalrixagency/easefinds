import type { StorefrontContentConfig } from '../types/store';
import { CATEGORY_LIST, HERO_SLIDES } from './catalog';
import { STOREFRONT_FAQS } from './product';

export const DEFAULT_STOREFRONT_CONTENT: StorefrontContentConfig = {
  heroBannerAlt: 'EaseFinds.pk — Useful Finds. Everyday Convenience. Discover More. Live Easier.',
  bannerStripHeadline: 'Useful Finds. Everyday Convenience.',
  bannerStripSubtext: 'Cash on Delivery · Allow to Open Across Pakistan',
  bannerPrimaryCtaLabel: 'Shop All Finds',
  bannerSecondaryProductSlug: 'automatic-water-dispenser-pump',
  bannerSecondaryCtaLabel: '#1 Water Pump',
  heroSlides: HERO_SLIDES.map((slide) => ({ ...slide })),
  spotlight: {
    enabled: true,
    badge: 'Value Bundles & Top Picks',
    heading: 'Shop Flash & Bundle Deals',
    subtitle: 'Handpicked everyday finds with bundle savings & Cash on Delivery.',
    ctaLabel: 'View All Deals',
    productIds: [],
    extraSlots: [],
  },
  categories: CATEGORY_LIST.map((cat) => ({ ...cat })),
  reviewsHeading: 'Our customers love us',
  assurances: [
    {
      id: 'free-delivery',
      title: 'Nationwide Delivery',
      subtitle: 'Free delivery on eligible finds; exact fee shown clearly at checkout.',
    },
    {
      id: 'cod',
      title: 'Cash on Delivery',
      subtitle: 'Pay cash comfortably when your parcel arrives at your doorstep.',
    },
    {
      id: 'allow-open',
      title: 'Allow to Open',
      subtitle: 'Inspect and verify your parcel contents before paying the rider.',
    },
  ],
  faqs: STOREFRONT_FAQS.map((faq) => ({ ...faq })),
};

export function mergeStorefrontContent(
  raw: Partial<StorefrontContentConfig> | null | undefined
): StorefrontContentConfig {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_STOREFRONT_CONTENT;
  }

  const slides =
    Array.isArray(raw.heroSlides) && raw.heroSlides.length > 0
      ? raw.heroSlides
      : DEFAULT_STOREFRONT_CONTENT.heroSlides;

  const categories =
    Array.isArray(raw.categories) && raw.categories.length > 0
      ? raw.categories
      : DEFAULT_STOREFRONT_CONTENT.categories;

  const assurances =
    Array.isArray(raw.assurances) && raw.assurances.length > 0
      ? raw.assurances
      : DEFAULT_STOREFRONT_CONTENT.assurances;

  const faqs =
    Array.isArray(raw.faqs) && raw.faqs.length > 0
      ? raw.faqs
      : DEFAULT_STOREFRONT_CONTENT.faqs;

  const rawSpotlight = raw.spotlight;
  const extraSlots = Array.isArray(rawSpotlight?.extraSlots)
    ? rawSpotlight.extraSlots
        .filter((slot): slot is NonNullable<typeof slot> => Boolean(slot && typeof slot === 'object'))
        .map((slot, idx) => ({
          id:
            typeof slot.id === 'string' && slot.id.trim()
              ? slot.id.trim()
              : `spotlight-slot-${idx + 2}`,
          enabled: typeof slot.enabled === 'boolean' ? slot.enabled : true,
          badge: typeof slot.badge === 'string' ? slot.badge.trim() : '',
          heading:
            typeof slot.heading === 'string' && slot.heading.trim()
              ? slot.heading.trim()
              : `Spotlight Campaign ${idx + 2}`,
          subtitle: typeof slot.subtitle === 'string' ? slot.subtitle.trim() : '',
          ctaLabel: typeof slot.ctaLabel === 'string' ? slot.ctaLabel.trim() : '',
          productIds: Array.isArray(slot.productIds)
            ? slot.productIds.filter(
                (id): id is string => typeof id === 'string' && id.trim().length > 0
              )
            : [],
        }))
    : [];

  const spotlight = {
    enabled:
      typeof rawSpotlight?.enabled === 'boolean'
        ? rawSpotlight.enabled
        : DEFAULT_STOREFRONT_CONTENT.spotlight.enabled,
    badge:
      typeof rawSpotlight?.badge === 'string' && rawSpotlight.badge.trim()
        ? rawSpotlight.badge.trim()
        : DEFAULT_STOREFRONT_CONTENT.spotlight.badge,
    heading:
      typeof rawSpotlight?.heading === 'string' && rawSpotlight.heading.trim()
        ? rawSpotlight.heading.trim()
        : DEFAULT_STOREFRONT_CONTENT.spotlight.heading,
    subtitle:
      typeof rawSpotlight?.subtitle === 'string'
        ? rawSpotlight.subtitle.trim()
        : DEFAULT_STOREFRONT_CONTENT.spotlight.subtitle,
    ctaLabel:
      typeof rawSpotlight?.ctaLabel === 'string'
        ? rawSpotlight.ctaLabel.trim()
        : DEFAULT_STOREFRONT_CONTENT.spotlight.ctaLabel,
    productIds: Array.isArray(rawSpotlight?.productIds)
      ? rawSpotlight.productIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : DEFAULT_STOREFRONT_CONTENT.spotlight.productIds,
    extraSlots,
  };

  return {
    heroBannerAlt:
      typeof raw.heroBannerAlt === 'string' && raw.heroBannerAlt.trim()
        ? raw.heroBannerAlt
        : DEFAULT_STOREFRONT_CONTENT.heroBannerAlt,
    bannerStripHeadline:
      typeof raw.bannerStripHeadline === 'string' && raw.bannerStripHeadline.trim()
        ? raw.bannerStripHeadline
        : DEFAULT_STOREFRONT_CONTENT.bannerStripHeadline,
    bannerStripSubtext:
      typeof raw.bannerStripSubtext === 'string' && raw.bannerStripSubtext.trim()
        ? raw.bannerStripSubtext
        : DEFAULT_STOREFRONT_CONTENT.bannerStripSubtext,
    bannerPrimaryCtaLabel:
      typeof raw.bannerPrimaryCtaLabel === 'string' && raw.bannerPrimaryCtaLabel.trim()
        ? raw.bannerPrimaryCtaLabel
        : DEFAULT_STOREFRONT_CONTENT.bannerPrimaryCtaLabel,
    bannerSecondaryProductSlug:
      typeof raw.bannerSecondaryProductSlug === 'string'
        ? raw.bannerSecondaryProductSlug
        : DEFAULT_STOREFRONT_CONTENT.bannerSecondaryProductSlug,
    bannerSecondaryCtaLabel:
      typeof raw.bannerSecondaryCtaLabel === 'string' && raw.bannerSecondaryCtaLabel.trim()
        ? raw.bannerSecondaryCtaLabel
        : DEFAULT_STOREFRONT_CONTENT.bannerSecondaryCtaLabel,
    heroSlides: slides,
    spotlight,
    categories,
    reviewsHeading:
      typeof raw.reviewsHeading === 'string' && raw.reviewsHeading.trim()
        ? raw.reviewsHeading
        : DEFAULT_STOREFRONT_CONTENT.reviewsHeading,
    assurances,
    faqs,
    updatedAt: raw.updatedAt,
  };
}
