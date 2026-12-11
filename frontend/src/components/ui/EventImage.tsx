import { useEffect, useState } from 'react';

interface EventImageProps {
  src: string | null | undefined;
  category: string;
  alt: string;
  className?: string;
}

const categoryFallbackMap: Record<string, string> = {
  music: '/images/fallbacks/music.svg',
  technology: '/images/fallbacks/technology.svg',
  sports: '/images/fallbacks/sports.svg',
  theatre: '/images/fallbacks/theatre.svg',
  comedy: '/images/fallbacks/comedy.svg',
  workshops: '/images/fallbacks/workshops.svg',
  conferences: '/images/fallbacks/conferences.svg'
};

export function getCategoryFallbackImage(category: string): string {
  return categoryFallbackMap[category.trim().toLowerCase()] ?? '/images/fallbacks/default.svg';
}

export function EventImage({ src, category, alt, className = '' }: EventImageProps) {
  const fallback = getCategoryFallbackImage(category);
  const [imgSrc, setImgSrc] = useState<string>(src || fallback);

  useEffect(() => {
    setImgSrc(src || fallback);
  }, [src, fallback]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (imgSrc !== fallback) {
          setImgSrc(fallback);
        }
      }}
      className={`object-cover ${className}`}
    />
  );
}
