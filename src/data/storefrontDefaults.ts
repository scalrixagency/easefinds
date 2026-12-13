import type { StorefrontContentConfig } from '../types/store';
import { CATEGORY_LIST, HERO_SLIDES } from './catalog';
import { STOREFRONT_FAQS } from './product';

export const DEFAULT_STOREFRONT_CONTENT: StorefrontContentConfig = {
  heroBannerAlt: 'EaseFinds.pk — Useful Finds. Everyday Convenience. Discover More. Live Easier.',
  bannerStripHeadline: 'Useful Finds. Everyday Convenience.',
  bannerStripSubtext: 'Free COD · Allow to Open Across Pakistan',
  bannerPrimaryCtaLabel: 'Shop All Finds',
  bannerSecondaryProductSlug: 'automatic-water-dispenser-pump',
  bannerSecondaryCtaLabel: '#1 Water Pump',
  heroSlides: HERO_SLIDES.map((slide) => ({ ...slide })),
  categories: CATEGORY_LIST.map((cat) => ({ ...cat })),
  reviewsHeading: 'Our customers love us',
  assurances: [
    {
      id: 'free-delivery',
      title: 'Free Delivery Across Pakistan',
      subtitle: 'Reliable nationwide doorstep shipping across serviceable cities.',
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
