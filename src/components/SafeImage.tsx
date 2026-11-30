import React, { useState } from 'react';
import { Shirt } from 'lucide-react';
import { resolveAssetUrl } from '../lib/assets';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveAssetUrl(src);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F1F3F2] text-[#525855] px-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shirt className="h-8 w-8 text-[#00875A]/60 mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium text-[#525855] line-clamp-2 max-w-[180px]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
