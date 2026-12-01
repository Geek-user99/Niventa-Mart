import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Search, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sortStorefrontProducts } from '../lib/catalogOrder';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';

export const ShopPage: React.FC<{ categoriesView?: boolean }> = ({ categoriesView = false }) => {
  const { products, loading } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') || '';
  const initialCategory = searchParams.get('category') || 'All';

  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  useEffect(() => {
    setQuery(searchParams.get('q') || '');
    setSelectedCategory(searchParams.get('category') || 'All');
  }, [searchParams]);

  const orderedProducts = useMemo(() => sortStorefrontProducts(products), [products]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(orderedProducts.map((p) => p.category)));
    return ['All', ...unique];
  }, [orderedProducts]);

  const categoryCards = useMemo(() => {
    const map = new Map<string, { name: string; count: number; image: string | null }>();
    for (const p of orderedProducts) {
      const existing = map.get(p.category);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(p.category, { name: p.category, count: 1, image: p.images[0] || null });
      }
    }
    return Array.from(map.values());
  }, [orderedProducts]);

  const filtered = useMemo(() => {
    let list = [...orderedProducts];
    if (selectedCategory !== 'All') {
      list = list.filter((p) => p.category.toLowerCase() === selectedCategory.toLowerCase());
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }
    if (inStockOnly) {
      list = list.filter((p) => p.inStock);
    }
    if (sortBy === 'price-asc') {
      list.sort((a, b) => a.sellingPrice - b.sellingPrice);
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => b.sellingPrice - a.sellingPrice);
    } else {
      list.sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return 0;
      });
    }
    return list;
  }, [orderedProducts, selectedCategory, query, inStockOnly, sortBy]);

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    const next = new URLSearchParams(searchParams);
    if (cat === 'All') next.delete('category');
    else next.set('category', cat);
    setSearchParams(next);
  };

  return (
    <>
      <SeoHead
        title={
          categoriesView
            ? 'Categories – Niventa Mart'
            : selectedCategory !== 'All'
            ? `${selectedCategory} – Niventa Mart`
            : 'Shop All Products – Niventa Mart'
        }
        description="Browse Niventa Mart hoodies, dropshoulder t-shirt combos, and supplier-synced minimalist essentials."
        canonicalPath={categoriesView ? '/categories' : '/shop'}
      />

      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E4E7E5]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#00875A]">
              {categoriesView ? 'Collections' : 'Catalog'}
            </p>
            <h1 className="mt-1 text-2xl sm:text-4xl font-bold tracking-tight text-[#0B0D0C]">
              {categoriesView ? 'Browse Categories' : 'All Products'}
            </h1>
          </div>
          <p className="text-sm text-[#525855] tabular-nums">
            Showing {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
          </p>
        </div>

        {/* Visual Editorial Category Tiles (Landscape Height < Width) */}
        {categoriesView && categoryCards.length > 0 && (
          <div className="py-8 border-b border-[#E4E7E5] grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {categoryCards.map((cat) => {
              const isSelected = selectedCategory.toLowerCase() === cat.name.toLowerCase();
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => handleCategoryChange(isSelected ? 'All' : cat.name)}
                  className={`group relative aspect-[16/10] overflow-hidden rounded-md border text-left cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#00875A] ring-2 ring-[#00875A]/30'
                      : 'border-[#E4E7E5] hover:border-[#0B0D0C]/40'
                  }`}
                >
                  <SafeImage
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D0C]/85 via-[#0B0D0C]/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-5 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] sm:text-xs font-medium text-white/75 tabular-nums">
                        {cat.count} {cat.count === 1 ? 'Product' : 'Products'}
                      </p>
                      <h2 className="font-display text-sm sm:text-xl font-semibold text-white truncate">
                        {cat.name}
                      </h2>
                    </div>
                    <span
                      className={`inline-flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? 'border-[#00875A] bg-[#00875A] text-white'
                          : 'border-white/30 bg-white/10 text-white group-hover:border-[#00875A] group-hover:bg-[#00875A]'
                      }`}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Search & Filter Toolbar */}
        <div className="py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Interactive Category Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#0B0D0C] text-white'
                    : 'bg-[#F8F9F8] text-[#525855] hover:text-[#0B0D0C] border border-[#E4E7E5]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#525855]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by keyword..."
                className="w-full rounded-lg border border-[#E4E7E5] bg-white py-2 pl-9 pr-3 text-xs text-[#0B0D0C] focus:border-[#00875A] focus:outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#525855] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded border-[#E4E7E5] text-[#00875A] focus:ring-[#00875A]"
              />
              In Stock Only
            </label>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7E5] bg-white px-2.5 py-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#525855]" />
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')
                }
                aria-label="Sort products"
                className="bg-transparent text-xs font-medium text-[#0B0D0C] focus:outline-none cursor-pointer"
              >
                <option value="featured">Featured Order</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6 pt-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="aspect-[3/4] rounded-md border border-[#E4E7E5] bg-[#F8F9F8] animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="my-12 rounded-xl border border-[#E4E7E5] bg-[#F8F9F8] p-12 text-center">
            <p className="text-base font-semibold text-[#0B0D0C]">No products match your filter</p>
            <p className="mt-1 text-sm text-[#525855]">
              Try clearing your search term or switching back to all categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setInStockOnly(false);
                handleCategoryChange('All');
              }}
              className="mt-5 rounded-lg bg-[#0B0D0C] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#00875A] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6 pt-2">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </>
  );
};
