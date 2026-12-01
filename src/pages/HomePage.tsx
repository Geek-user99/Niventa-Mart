import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sortStorefrontProducts } from '../lib/catalogOrder';
import { HeroCarousel } from '../components/HeroCarousel';
import { ProductCard } from '../components/ProductCard';
import { ReviewsMarquee } from '../components/ReviewsMarquee';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';

export const HomePage: React.FC = () => {
  const { products, loading } = useStore();

  const orderedProducts = useMemo(() => sortStorefrontProducts(products), [products]);

  // Featured products curated in Admin (ordered by displayOrder), or top fashion/ordered products
  const featuredProducts = useMemo(
    () => orderedProducts.filter((p) => p.isFeatured),
    [orderedProducts]
  );
  const displayFeatured = useMemo(
    () => (featuredProducts.length > 0 ? featuredProducts.slice(0, 6) : orderedProducts.slice(0, 6)),
    [featuredProducts, orderedProducts]
  );

  // Extract dynamic categories in priority order (fashion categories appear first)
  const categories = useMemo(() => {
    const categoryMap = new Map<string, { name: string; count: number; image: string | null }>();
    for (const p of orderedProducts) {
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
    return Array.from(categoryMap.values());
  }, [orderedProducts]);

  // Remaining products not already shown in Featured Collection
  const moreProducts = useMemo(() => {
    const featuredIds = new Set(displayFeatured.map((p) => p.id));
    const remaining = orderedProducts.filter((p) => !featuredIds.has(p.id));
    return remaining.length > 0 ? remaining.slice(0, 9) : orderedProducts.slice(0, 9);
  }, [orderedProducts, displayFeatured]);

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

      {/* 5. Product Categories (Wide Landscape Cards: Height < Width) */}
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
                  className="group relative aspect-[16/10] overflow-hidden rounded-md border border-[#E4E7E5] bg-[#161918] block"
                >
                  <SafeImage
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D0C]/85 via-[#0B0D0C]/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-5 flex items-end justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="text-[10px] sm:text-xs font-medium text-white/75 tabular-nums">
                        {cat.count} {cat.count === 1 ? 'Product' : 'Products'}
                      </p>
                      <h3 className="mt-0.5 font-display text-sm sm:text-xl font-semibold tracking-tight text-white truncate">
                        {cat.name}
                      </h3>
                    </div>
                    <span className="inline-flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white transition-colors group-hover:border-[#00875A] group-hover:bg-[#00875A]">
                      <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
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
