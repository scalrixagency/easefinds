import { Heart, Home, Smartphone, Sparkles } from 'lucide-react';
import type { ProductCategory } from '../types/store';

export type CategoryIconTone = 'light' | 'dark' | 'active';

interface CategoryIconProps {
  category: ProductCategory | 'campaign' | string;
  className?: string;
}

export function CategoryIcon({ category, className = 'w-3.5 h-3.5' }: CategoryIconProps) {
  if (category === 'campaign') {
    return <Sparkles className={className} strokeWidth={2} aria-hidden="true" />;
  }
  if (category === 'Tech & Gadgets') {
    return <Smartphone className={className} strokeWidth={2} aria-hidden="true" />;
  }
  if (category === 'Health & Wellness') {
    return <Heart className={className} strokeWidth={2} aria-hidden="true" />;
  }
  return <Home className={className} strokeWidth={2} aria-hidden="true" />;
}

interface MultiCategoryMarkProps {
  variant?: 'stacked' | 'emblem';
  tone?: CategoryIconTone;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export function MultiCategoryMark({
  variant = 'stacked',
  tone = 'light',
  size = 'sm',
  className = '',
}: MultiCategoryMarkProps) {
  if (variant === 'emblem') {
    const dim =
      size === 'xs'
        ? 'w-6 h-6'
        : size === 'sm'
        ? 'w-8 h-8'
        : size === 'md'
        ? 'w-10 h-10'
        : 'w-12 h-12';

    const bgRect =
      tone === 'dark'
        ? 'rgba(255,255,255,0.12)'
        : tone === 'active'
        ? 'rgba(255,255,255,0.16)'
        : '#FFFFFF';

    const borderStroke =
      tone === 'dark'
        ? 'rgba(255,255,255,0.28)'
        : tone === 'active'
        ? 'rgba(255,255,255,0.32)'
        : '#E2E8F0';

    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Daily Essentials, Tech & Gadgets, and Health & Wellness"
        className={`${dim} shrink-0 ${className}`}
      >
        <rect
          x="1.5"
          y="1.5"
          width="45"
          height="45"
          rx="12"
          fill={bgRect}
          stroke={borderStroke}
          strokeWidth="1.5"
        />
        {/* Daily Essentials — Home / Utility (Top Center, Teal) */}
        <circle cx="24" cy="15.5" r="8" fill="#008B8B" />
        <path
          d="M19.5 16.2L24 12.2L28.5 16.2M20.8 15.6V19.6H27.2V15.6"
          stroke="#FFFFFF"
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Tech & Gadgets — Smart Device (Bottom Left, Navy) */}
        <circle cx="15.5" cy="30.5" r="8" fill={tone === 'active' ? '#00B4B4' : '#07234B'} />
        <rect
          x="12.7"
          y="25.9"
          width="5.6"
          height="9.2"
          rx="1.2"
          stroke="#FFFFFF"
          strokeWidth="1.45"
        />
        <circle cx="15.5" cy="33.1" r="0.65" fill="#FFFFFF" />
        {/* Health & Wellness — Care / Comfort (Bottom Right, Orange) */}
        <circle cx="32.5" cy="30.5" r="8" fill="#F47D15" />
        <path
          d="M32.5 34.4C32.5 34.4 28.4 31.8 28.4 29.1C28.4 27.8 29.4 26.8 30.6 26.8C31.4 26.8 32.1 27.2 32.5 27.9C32.9 27.2 33.6 26.8 34.4 26.8C35.6 26.8 36.6 27.8 36.6 29.1C36.6 31.8 32.5 34.4 32.5 34.4Z"
          stroke="#FFFFFF"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  const circleSize =
    size === 'xs'
      ? 'w-4 h-4'
      : size === 'sm'
      ? 'w-5 h-5'
      : size === 'md'
      ? 'w-7 h-7'
      : 'w-8 h-8';

  const iconSize =
    size === 'xs'
      ? 'w-2.5 h-2.5'
      : size === 'sm'
      ? 'w-3 h-3'
      : size === 'md'
      ? 'w-3.5 h-3.5'
      : 'w-4 h-4';

  const overlap = size === 'xs' || size === 'sm' ? '-ml-1.5' : '-ml-2';

  const ringClass =
    tone === 'dark' || tone === 'active'
      ? 'ring-2 ring-[#07234B]/90'
      : 'ring-2 ring-white';

  return (
    <span
      role="img"
      aria-label="Daily Essentials, Tech & Gadgets, and Health & Wellness"
      className={`inline-flex items-center shrink-0 ${className}`}
    >
      <span
        className={`${circleSize} rounded-full bg-[#008B8B] text-white inline-flex items-center justify-center ${ringClass} z-30`}
        title="Daily Essentials"
      >
        <Home className={iconSize} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span
        className={`${circleSize} ${overlap} rounded-full ${
          tone === 'active' ? 'bg-[#0E7490]' : 'bg-[#07234B]'
        } text-white inline-flex items-center justify-center ${ringClass} z-20`}
        title="Tech & Gadgets"
      >
        <Smartphone className={iconSize} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span
        className={`${circleSize} ${overlap} rounded-full bg-[#F47D15] text-white inline-flex items-center justify-center ${ringClass} z-10`}
        title="Health & Wellness"
      >
        <Heart className={iconSize} strokeWidth={2.2} aria-hidden="true" />
      </span>
    </span>
  );
}

export function MultiCategoryShowcase() {
  const items: Array<{
    id: ProductCategory;
    label: string;
    subtitle: string;
    badgeBg: string;
  }> = [
    {
      id: 'Daily Essentials',
      label: 'Daily Essentials',
      subtitle: 'Home & Utility',
      badgeBg: 'bg-[#008B8B]',
    },
    {
      id: 'Tech & Gadgets',
      label: 'Tech & Gadgets',
      subtitle: 'Smart Devices',
      badgeBg: 'bg-[#0E3A70]',
    },
    {
      id: 'Health & Wellness',
      label: 'Health & Wellness',
      subtitle: 'Care & Comfort',
      badgeBg: 'bg-[#F47D15]',
    },
  ];

  return (
    <div className="w-full max-w-[390px] rounded-xl border border-white/20 bg-white/10 p-4 sm:p-5 backdrop-blur-xs shadow-lg space-y-4">
      <div className="flex items-center justify-center gap-3">
        <MultiCategoryMark variant="emblem" tone="dark" size="lg" />
        <div className="text-left leading-tight">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FDBA74]">
            Limited Time
          </p>
          <p className="text-sm font-bold text-white">EaseFinds.pk Store</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-lg bg-white/95 px-2 py-3 text-center flex flex-col items-center gap-1.5 shadow-sm"
          >
            <span
              className={`w-9 h-9 rounded-full ${item.badgeBg} text-white inline-flex items-center justify-center`}
            >
              <CategoryIcon category={item.id} className="w-4 h-4" />
            </span>
            <span className="text-[10px] sm:text-[11px] font-bold text-[#07234B] leading-tight">
              {item.label}
            </span>
            <span className="text-[9px] font-medium text-[#64748B] leading-none">
              {item.subtitle}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
