import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { HeroCarousel } from '../components/HeroCarousel';
import { ProductCard } from '../components/ProductCard';
import { ReviewsMarquee } from '../components/ReviewsMarquee';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';

export const HomePage: React.FC = () => {
  const { products, loading } = useStore();

  // Keep primary two featured products first, followed by remaining featured items
  const featuredProducts = products.filter((p) => p.isFeatured);
  const displayFeatured =
    featuredProducts.length > 0 ? featuredProducts.slice(0, 6) : products.slice(0, 6);

  // Extract dynamic categories from published catalog
  const categoryMap = new Map<string, { name: string; count: number; image: string | null }>();
  for (const p of products) {
    const existing = categoryMap.get(p.category);
    if (existing) {
      existing.count += 1;
    } else {
      categoryMap.set(p.category, {
        name: p.category,
        count: 1,
        image: p.images[0] || null,
      });
    }
  }
  const categories = Array.from(categoryMap.values());

  // New Arrivals / More Products (include non-featured or full catalog beyond first two)
  const moreProducts =
    products.length > 2 ? products.slice(2, 10) : products;

  return (
    <>
      <SeoHead
        title="Niventa Mart – Minimalist Fashion & Heavyweight Apparel"
        description="Shop premium 350 GSM pullover hoodies, paisley dropshoulder t-shirt combos, and minimalist apparel with fast cash on delivery across Bangladesh."
        canonicalPath="/"
      />

      {/* 3. Hero Banner Carousel */}
      <HeroCarousel />

      {/* 4. Featured Products */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#00875A]">
              Signature Pieces
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0D0C]">
              Featured Collection
            </h1>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B0D0C] hover:text-[#00875A] transition-colors whitespace-nowrap shrink-0"
          >
            View All Products
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="aspect-[3/4] rounded-md border border-[#E4E7E5] bg-[#F8F9F8] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {displayFeatured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* 5. Product Categories */}
      {categories.length > 0 && (
        <section className="border-t border-[#E4E7E5] bg-[#F8F9F8] py-14 sm:py-16">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#00875A]">
                  Browse By Category
                </p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0D0C]">
                  Shop Categories
                </h2>
              </div>
              <Link
                to="/categories"
                className="text-sm font-semibold text-[#0B0D0C] hover:text-[#00875A] transition-colors whitespace-nowrap"
              >
                All Categories
              </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {categories.map((cat) => (
                <Link
                  key={cat.name}
                  to={`/shop?category=${encodeURIComponent(cat.name)}`}
                  className="group relative aspect-[3/4] overflow-hidden rounded-md border border-[#E4E7E5] bg-[#161918] block"
                >
                  <SafeImage
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D0C]/85 via-[#0B0D0C]/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] sm:text-xs font-medium text-white/75 tabular-nums">
                        {cat.count} {cat.count === 1 ? 'Product' : 'Products'}
                      </p>
                      <h3 className="mt-0.5 font-display text-lg sm:text-2xl font-semibold tracking-tight text-white truncate">
                        {cat.name}
                      </h3>
                    </div>
                    <span className="inline-flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white transition-colors group-hover:border-[#00875A] group-hover:bg-[#00875A]">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. New Arrivals / More Products */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#00875A]">
              Catalog
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0D0C]">
              New Arrivals &amp; Essentials
            </h2>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B0D0C] hover:text-[#00875A] transition-colors whitespace-nowrap shrink-0"
          >
            Explore Full Catalog
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {moreProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 7. Customer Reviews Marquee */}
      <ReviewsMarquee />
    </>
  );
};
