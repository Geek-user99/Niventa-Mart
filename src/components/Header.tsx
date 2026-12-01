import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { resolveAssetUrl } from '../lib/assets';
import { trackMetaSearch } from '../lib/metaPixel';

export const Header: React.FC = () => {
  const { cartCount, setIsCartOpen, isSearchOpen, setIsSearchOpen, products } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Shop', to: '/shop' },
    { label: 'Categories', to: '/categories' },
    { label: 'Track Order', to: '/track-order' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) {
      trackMetaSearch(q);
    }
    setIsSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const quickMatches =
    searchQuery.trim().length > 0
      ? products
          .filter(
            (p) =>
              p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.category.toLowerCase().includes(searchQuery.toLowerCase())
          )
          .slice(0, 4)
      : [];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E4E7E5]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 h-18 sm:h-20 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Mark */}
        <Link
          to="/"
          className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A] rounded"
          aria-label="Niventa Mart Home"
        >
          <img
            src={resolveAssetUrl('/assets/aistudio/Niventa_Mart_Corporate_Logo_4961a905.png')}
            alt="Niventa Mart"
            className="h-11 sm:h-14 w-auto object-contain"
          />
        </Link>

        {/* Zone 2: Desktop Single-Line Navigation */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const active =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 ${
                  active
                    ? 'text-[#0B0D0C] border-[#00875A]'
                    : 'text-[#525855] border-transparent hover:text-[#0B0D0C]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Search, Cart & Mobile Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            aria-label="Search products"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#0B0D0C] transition-colors hover:bg-[#F8F9F8] cursor-pointer"
          >
            {isSearchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open shopping bag"
            className="relative inline-flex h-10 items-center gap-2 rounded-lg border border-[#E4E7E5] bg-white px-3.5 text-sm font-medium text-[#0B0D0C] transition-colors hover:border-[#0B0D0C] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-4 w-4 text-[#00875A]" />
            <span className="hidden sm:inline">Bag</span>
            <span className="tabular-nums font-mono text-xs font-semibold text-[#0B0D0C]">
              ({cartCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#0B0D0C] hover:bg-[#F8F9F8] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Expandable Live Search Drawer */}
      {isSearchOpen && (
        <div className="border-t border-[#E4E7E5] bg-white px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#525855]" />
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search hoodies, paisley combo, t-shirts..."
                  className="w-full rounded-lg border border-[#E4E7E5] bg-[#F8F9F8] py-2.5 pl-10 pr-4 text-sm text-[#0B0D0C] placeholder:text-[#525855] focus:border-[#00875A] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#0B0D0C] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#00875A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Search
              </button>
            </form>

            {quickMatches.length > 0 && (
              <div className="mt-3 divide-y divide-[#E4E7E5] rounded-lg border border-[#E4E7E5] bg-white">
                {quickMatches.map((item) => (
                  <Link
                    key={item.id}
                    to={`/product/${item.slug}`}
                    onClick={() => setIsSearchOpen(false)}
                    className="flex items-center justify-between px-3.5 py-2.5 hover:bg-[#F8F9F8] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={resolveAssetUrl(item.images[0])}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 rounded object-cover bg-[#F8F9F8] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B0D0C] truncate">{item.name}</p>
                        <p className="text-xs text-[#525855]">{item.category}</p>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#0B0D0C] pl-3">
                      ৳{item.sellingPrice.toLocaleString()}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <nav
          className="md:hidden border-t border-[#E4E7E5] bg-white px-4 py-3 space-y-1"
          aria-label="Mobile Navigation"
        >
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#0B0D0C] hover:bg-[#F8F9F8]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
};
