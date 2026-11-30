import React from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '../types/store';
import { SafeImage } from './SafeImage';

export const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const primaryImage = product.images[0] || null;
  const uniqueColors = Array.from(
    new Set(product.variants.map((v) => v.color).filter(Boolean))
  );

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group flex flex-col rounded-md border border-[#E4E7E5] bg-white overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B0D0C]/35"
    >
      {/* Fixed 3:4 vertical portrait frame across all product cards */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F4F5F4]">
        <SafeImage
          src={primaryImage}
          alt={product.name}
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-xs text-[#525855]">
            <span className="font-medium uppercase tracking-wider truncate">
              {product.category}
            </span>
            <span className="hidden sm:inline shrink-0">
              {product.inStock ? 'In Stock' : 'Out of Stock'}
            </span>
          </div>

          <h3 className="mt-1 sm:mt-1.5 text-[13px] sm:text-[15px] font-semibold text-[#0B0D0C] leading-snug line-clamp-2 group-hover:text-[#00875A] transition-colors">
            {product.name}
          </h3>
        </div>

        <div className="mt-2.5 sm:mt-3.5 flex items-baseline justify-between gap-1.5 pt-2 sm:pt-3 border-t border-[#E4E7E5]/70">
          <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
            <span className="font-mono text-sm sm:text-base font-semibold tabular-nums text-[#0B0D0C]">
              ৳{product.sellingPrice.toLocaleString()}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.sellingPrice && (
              <span className="font-mono text-[11px] sm:text-xs tabular-nums text-[#525855] line-through">
                ৳{product.compareAtPrice.toLocaleString()}
              </span>
            )}
          </div>

          {uniqueColors.length > 0 && (
            <span className="hidden sm:inline text-xs text-[#525855] whitespace-nowrap">
              {uniqueColors.length} {uniqueColors.length === 1 ? 'color' : 'colors'}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};
