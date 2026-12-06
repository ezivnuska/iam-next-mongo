'use client';

import { useState, useEffect } from 'react';
import clsx from 'clsx';
import { getBestVariant, IMAGE_SIZES } from '@/app/lib/utils/images';
import type { Image as ImageType } from '@/app/lib/definitions/image';

interface ContentImageProps {
  image?: ImageType | null;
  alt?: string;
  className?: string;
  onClick?: () => void;
  size?: number;
}

type LoadState = 'loading' | 'loaded' | 'error';

export default function ContentImage({
  image,
  alt = 'Image',
  className = 'rounded my-2 object-cover',
  onClick,
  size = IMAGE_SIZES.CONTENT,
}: ContentImageProps) {
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const imageVariant = getBestVariant(image, size);

  useEffect(() => {
    if (!imageVariant?.url) return;
    setLoadState('loading');
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => { if (!cancelled) setLoadState('loaded'); };
    img.onerror = () => { if (!cancelled) setLoadState('error'); };
    img.src = imageVariant.url;
    return () => { cancelled = true; };
  }, [imageVariant?.url]);

  if (!imageVariant) return null;

  return (
    <div
      className={clsx('relative overflow-hidden', className)}
      style={{ aspectRatio: `${imageVariant.width}/${imageVariant.height}` }}
    >
      {loadState === 'loading' && (
        <div className='absolute inset-0 animate-pulse bg-gray-700' />
      )}
      {loadState === 'error' && (
        <div className='absolute inset-0 bg-gray-800 flex items-center justify-center'>
          <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' strokeLinejoin='round' className='w-5 h-5 text-gray-600'>
            <rect x='3' y='3' width='18' height='18' rx='2' />
            <circle cx='8.5' cy='8.5' r='1.5' />
            <polyline points='21 15 16 10 5 21' />
          </svg>
        </div>
      )}
      <img
        src={imageVariant.url}
        alt={alt}
        className={clsx('w-full h-full object-cover', onClick && 'cursor-pointer', loadState !== 'loaded' && 'invisible')}
        onClick={onClick}
      />
    </div>
  );
}
