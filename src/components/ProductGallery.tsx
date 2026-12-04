import { Droplets, Play } from 'lucide-react';
import { useState } from 'react';
import type { ProductImage } from '../types/store';

interface ProductGalleryProps {
  images: ProductImage[];
  activeIndex: number;
  onSelectImage: (index: number) => void;
}

export function ProductGallery({
  images,
  activeIndex,
  onSelectImage,
}: ProductGalleryProps) {
  const [failedMedia, setFailedMedia] = useState<Record<string, boolean>>({});
  const activeItem = images[activeIndex] ?? images[0];

  const handleMediaError = (id: string) => {
    setFailedMedia((prev) => ({ ...prev, [id]: true }));
  };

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
          const isFailed = failedMedia[item.id];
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
              {isFailed ? (
                <div className="w-full h-full flex items-center justify-center bg-[#F5F6F8] text-[#64748B]">
                  <Droplets className="w-5 h-5" aria-hidden="true" />
                </div>
              ) : isVideo ? (
                <>
                  <video
                    src={item.src}
                    muted
                    playsInline
                    preload="metadata"
                    onError={() => handleMediaError(item.id)}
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
                <img
                  src={item.src}
                  alt={item.alt}
                  referrerPolicy="no-referrer"
                  onError={() => handleMediaError(item.id)}
                  className="w-full h-full object-contain bg-white"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Main large product viewer (compact above-the-fold height on mobile, square on desktop) */}
      <div className="min-w-0 w-full flex-1 h-[175px] sm:h-[260px] md:h-[340px] lg:h-auto lg:aspect-square rounded-lg border border-[#E5E7EB] shadow-2xs overflow-hidden bg-[#F5F6F8] flex items-center justify-center">
        {failedMedia[activeItem.id] ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-center bg-[#F5F6F8] text-[#475569]">
            <Droplets className="w-10 h-10 text-[#008B8B]" aria-hidden="true" />
            <p className="text-sm font-medium text-[#07234B]">{activeItem.caption}</p>
          </div>
        ) : activeItem.mediaType === 'video' ? (
          <video
            key={activeItem.id}
            src={activeItem.src}
            controls
            autoPlay
            playsInline
            onError={() => handleMediaError(activeItem.id)}
            aria-label={activeItem.alt}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <img
            key={activeItem.id}
            src={activeItem.src}
            alt={activeItem.alt}
            referrerPolicy="no-referrer"
            onError={() => handleMediaError(activeItem.id)}
            className="w-full h-full object-contain bg-white transition-opacity duration-200"
          />
        )}
      </div>
    </div>
  );
}
