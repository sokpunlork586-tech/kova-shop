import { useEffect, useState } from 'react';
import type { ProductDyeSpec } from '../types/product';
import { getRecoloredStudioImage } from '../utils/studioRecolor';

interface StudioProductImageProps {
  src: string;
  alt: string;
  dyeSpec?: ProductDyeSpec;
  colorHex?: string;
  className?: string;
  /** Framing variant for Product Details secondary gallery views */
  framing?: 'full' | 'detail-collar' | 'detail-texture';
}

export function StudioProductImage({
  src,
  alt,
  dyeSpec,
  colorHex = '#D9D5CE',
  className = '',
  framing = 'full',
}: StudioProductImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string>(dyeSpec ? '' : src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let active = true;
    setHasError(false);

    if (!dyeSpec) {
      setResolvedSrc(src);
      return;
    }

    getRecoloredStudioImage(src, dyeSpec).then((result) => {
      if (active) {
        setResolvedSrc(result);
      }
    });

    return () => {
      active = false;
    };
  }, [src, dyeSpec?.targetHex, dyeSpec?.toneMode]);

  const framingTransform =
    framing === 'detail-collar'
      ? 'scale-[1.65] origin-[50%_24%]'
      : framing === 'detail-texture'
        ? 'scale-[1.9] origin-[58%_60%]'
        : '';

  if (hasError) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-[#F5F5F5] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div
          className="mb-3 h-12 w-12 rounded-full border border-black/10"
          style={{ backgroundColor: colorHex }}
        />
        <span className="text-xs font-medium text-[#888888]">{alt}</span>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F5F5F5]">
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setHasError(true)}
          className={`h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${framingTransform} ${className}`}
        />
      ) : (
        <div className="h-full w-full animate-pulse bg-[#EFEFEF]" aria-hidden="true" />
      )}
    </div>
  );
}
