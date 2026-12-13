import { useState } from 'react';
import { ProductArtSvg } from './ProductArtSvg';

interface ProductMediaImageProps {
  src: string;
  alt: string;
  slug?: string;
  className?: string;
}

export function ProductMediaImage({
  src,
  alt,
  slug,
  className = 'w-full h-full object-contain',
}: ProductMediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || src.startsWith('art:') || failed) {
    return (
      <ProductArtSvg
        artKey={src.startsWith('art:') ? src : `art:${slug || 'product'}`}
        className="w-full h-full"
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
