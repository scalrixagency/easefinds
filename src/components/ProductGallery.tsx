import { Play } from 'lucide-react';
import type { ProductImage } from '../types/store';
import { ProductMediaImage } from './ProductMediaImage';

interface ProductGalleryProps {
  images: ProductImage[];
  productSlug?: string;
  activeIndex: number;
  onSelectImage: (index: number) => void;
}

export function ProductGallery({
  images,
  productSlug,
  activeIndex,
  onSelectImage,
}: ProductGalleryProps) {
  const activeItem = images[activeIndex] ?? images[0];

  return (
    <div className="min-w-0 w-full flex flex-col-reverse md:flex-row gap-2 md:gap-3.5 lg:gap-4 items-start">
      {/* Vertical thumbnail strip on desktop/tablet, horizontal row on mobile */}
      <div
        role="tablist"
        aria-label="Product gallery thumbnails"
        className="flex md:flex-col gap-2 md:gap-2.5 w-full max-w-full min-w-0 md:w-[72px] lg:w-[78px] shrink-0 overflow-x-auto md:overflow-visible pb-0.5 md:pb-0"
      >
        {images.map((item, idx) => {
          const isSelected = idx === activeIndex;
          const isVideo = item.mediaType === 'video';

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={`View ${item.caption}`}
              onClick={() => onSelectImage(idx)}
              className={`relative aspect-square w-11 sm:w-12 md:w-full shrink-0 rounded-md overflow-hidden bg-[#F5F6F8] border transition-all duration-150 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07234B] ${
                isSelected
                  ? 'border-[#008B8B] ring-2 ring-[#008B8B]/30 shadow-2xs'
                  : 'border-[#E5E7EB] opacity-80 hover:opacity-100 hover:border-[#CBD5E1]'
              }`}
            >
              {isVideo ? (
                <>
                  <video
                    src={item.src}
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center bg-[#07234B]/30"
                  >
                    <span className="w-7 h-7 rounded-full bg-white/95 flex items-center justify-center text-[#07234B]">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </span>
                  </span>
                </>
              ) : (
                <ProductMediaImage
                  src={item.src}
                  alt={item.alt}
                  slug={productSlug}
                  className="w-full h-full object-contain bg-white"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Main large product viewer */}
      <div className="min-w-0 w-full flex-1 h-[210px] sm:h-[280px] md:h-[360px] lg:h-auto lg:aspect-square rounded-lg border border-[#E5E7EB] shadow-2xs overflow-hidden bg-[#F8FAFC] flex items-center justify-center">
        {activeItem?.mediaType === 'video' ? (
          <video
            key={activeItem.id}
            src={activeItem.src}
            controls
            autoPlay
            playsInline
            aria-label={activeItem.alt}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <ProductMediaImage
            key={activeItem?.id || 'main'}
            src={activeItem?.src || `art:${productSlug || 'product'}`}
            alt={activeItem?.alt || 'Product image'}
            slug={productSlug}
            className="w-full h-full object-contain bg-white transition-opacity duration-200"
          />
        )}
      </div>
    </div>
  );
}
