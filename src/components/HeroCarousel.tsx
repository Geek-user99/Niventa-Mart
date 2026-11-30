import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SafeImage } from './SafeImage';
import { resolveAssetUrl } from '../lib/assets';

export const HeroCarousel: React.FC = () => {
  const { banners } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = banners.length;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  useEffect(() => {
    if (activeIndex >= count && count > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, count]);

  if (count === 0) {
    return (
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-6">
        <Link
          to="/shop"
          className="aspect-video w-full rounded-md border border-[#E4E7E5] bg-[#F8F9F8] flex items-center justify-center p-8"
        >
          <img
            src={resolveAssetUrl('/assets/niventa-stacked-logo.png')}
            alt="Niventa Mart"
            className="w-40 sm:w-56 h-auto object-contain"
          />
        </Link>
      </section>
    );
  }

  const current = banners[activeIndex] || banners[0];

  return (
    <section
      className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6"
      aria-label="Featured Collections Carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative aspect-video w-full overflow-hidden rounded-md border border-[#E4E7E5] bg-[#F8F9F8]">
        {banners.map((banner, idx) => {
          const isActive = idx === activeIndex;
          return (
            <div
              key={banner.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              <Link
                to={banner.targetUrl}
                className="relative block h-full w-full"
                aria-label={banner.title}
              >
                <SafeImage
                  src={banner.imageUrl}
                  alt={banner.title}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  className="h-full w-full object-cover object-center"
                />

                {/* Place the user's background-removed stacked Niventa Mart logo on banners with open right negative space */}
                {banner.showOverlayText && (
                  <div className="pointer-events-none absolute right-[5.5%] top-1/2 -translate-y-1/2 w-[21%] select-none">
                    <img
                      src={resolveAssetUrl('/assets/niventa-stacked-logo.png')}
                      alt=""
                      aria-hidden="true"
                      className="w-full h-auto object-contain"
                    />
                  </div>
                )}
              </Link>
            </div>
          );
        })}

        {/* Slide Arrows */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev - 1 + count) % count)}
              aria-label="Previous banner"
              className="absolute left-3 top-1/2 z-20 -translate-y-1/2 hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E7E5] bg-white/90 text-[#0B0D0C] transition-colors hover:bg-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % count)}
              aria-label="Next banner"
              className="absolute right-3 top-1/2 z-20 -translate-y-1/2 hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E7E5] bg-white/90 text-[#0B0D0C] transition-colors hover:bg-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {/* Minimal Slide Indicators */}
        {count > 1 && (
          <div className="absolute bottom-2.5 sm:bottom-3.5 left-1/2 z-20 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1.5 border border-[#E4E7E5]">
            {banners.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Show banner ${idx + 1}: ${b.title}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeIndex
                    ? 'w-6 bg-[#00875A]'
                    : 'w-1.5 bg-[#0B0D0C]/25 hover:bg-[#0B0D0C]/50'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <span className="sr-only">{current.title}</span>
    </section>
  );
};
