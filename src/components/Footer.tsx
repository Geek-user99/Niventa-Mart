import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { resolveAssetUrl } from '../lib/assets';

function normalizeSocialUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export const Footer: React.FC = () => {
  const { settings } = useStore();
  const year = new Date().getFullYear();

  const socialItems = [
    { key: 'facebook', label: 'Facebook', href: normalizeSocialUrl(settings.socialLinks?.facebook || '') },
    { key: 'instagram', label: 'Instagram', href: normalizeSocialUrl(settings.socialLinks?.instagram || '') },
    { key: 'tiktok', label: 'TikTok', href: normalizeSocialUrl(settings.socialLinks?.tiktok || '') },
    { key: 'youtube', label: 'YouTube', href: normalizeSocialUrl(settings.socialLinks?.youtube || '') },
  ].filter((item) => Boolean(item.href));

  return (
    <footer className="bg-[#0B0D0C] text-white border-t border-white/10 overflow-hidden">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6 lg:px-8 pt-12 sm:pt-14 pb-6 sm:pb-8">
        {/* Top Section: N Monogram & Descriptor (Left) | Vertical Menu Stack (Right) */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-10 pb-10 border-b border-white/15">
          <div className="space-y-4 max-w-sm">
            <Link
              to="/"
              className="inline-flex items-center gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A] rounded"
              aria-label="Niventa Mart Home"
            >
              <img
                src={resolveAssetUrl('/assets/niventa-n-monogram.png')}
                alt="Niventa Mart Emblem"
                className="h-10 sm:h-11 w-auto object-contain shrink-0"
              />
            </Link>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-neutral-300">
              Minimalist Heavyweight Apparel
            </p>

            {socialItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5 pt-1" aria-label="Social Media">
                {socialItems.map((item) => (
                  <a
                    key={item.key}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-[#00A870] hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="sm:min-w-[160px]">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-neutral-400 mb-3.5">
              Explore
            </p>
            <nav aria-label="Footer Navigation" className="flex flex-col items-start gap-2.5">
              <Link
                to="/"
                className="text-sm font-medium text-white hover:text-[#00A870] transition-colors"
              >
                Home
              </Link>
              <Link
                to="/shop"
                className="text-sm font-medium text-neutral-200 hover:text-white transition-colors"
              >
                Shop
              </Link>
              <Link
                to="/categories"
                className="text-sm font-medium text-neutral-200 hover:text-white transition-colors"
              >
                Categories
              </Link>
              <Link
                to="/track-order"
                className="text-sm font-medium text-neutral-200 hover:text-white transition-colors"
              >
                Track Order
              </Link>
            </nav>
          </div>
        </div>

        {/* Middle Row: Copyright & Delivery Details */}
        <div className="pt-6 pb-8 sm:pb-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-neutral-300">
          <p>
            © {year} {settings.storeName}. All rights reserved.
          </p>
          <p className="text-neutral-400">
            {settings.deliveryChargeEnabled ? (
              <>
                Inside Dhaka ৳{settings.deliveryInsideDhaka} · Outside Dhaka ৳
                {settings.deliveryOutsideDhaka} · Made in Bangladesh
              </>
            ) : (
              <>Free Delivery Across Bangladesh · Made in Bangladesh</>
            )}
          </p>
        </div>

        {/* Bottom Architectural Brand Display */}
        <div className="select-none pt-1">
          <p
            aria-hidden="true"
            className="font-display font-bold tracking-tight text-[#1E2220] leading-[0.88] text-[clamp(2.5rem,12.5vw,9.5rem)]"
          >
            Niventa Mart
          </p>
        </div>
      </div>
    </footer>
  );
};
