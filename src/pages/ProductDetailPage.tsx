import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronRight, Minus, Plus, ShoppingBag, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { trackMetaViewContent } from '../lib/metaPixel';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    products,
    loading,
    settings,
    addToCart,
    recordProductView,
    recentlyViewedIds,
  } = useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug) || null,
    [products, slug]
  );

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const availableColors = useMemo(() => {
    if (!product) return [];
    return Array.from(new Set(product.variants.map((v) => v.color).filter(Boolean))) as string[];
  }, [product]);

  const availableSizes = useMemo(() => {
    if (!product) return [];
    return Array.from(new Set(product.variants.map((v) => v.size).filter(Boolean))) as string[];
  }, [product]);

  useEffect(() => {
    if (!product) return;
    recordProductView(product.id);
    trackMetaViewContent(product);
    setSelectedImageIdx(0);
    setQuantity(1);
    const firstInStock = product.variants.find((v) => v.inStock) || product.variants[0];
    setSelectedColor(firstInStock?.color ?? availableColors[0] ?? null);
    setSelectedSize(firstInStock?.size ?? availableSizes[0] ?? null);
  }, [product?.id]);

  // Check if current color/size variant is in stock
  const isSelectedVariantInStock = useMemo(() => {
    if (!product) return false;
    if (!product.inStock) return false;
    if (product.variants.length === 0) return product.inStock;
    const match = product.variants.find(
      (v) =>
        (v.color === selectedColor || (!v.color && !selectedColor)) &&
        (v.size === selectedSize || (!v.size && !selectedSize))
    );
    return match ? match.inStock : product.inStock;
  }, [product, selectedColor, selectedSize]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.id !== product.id && p.category === product.category)
      .slice(0, 3);
  }, [products, product]);

  const youMayAlsoLike = useMemo(() => {
    if (!product) return [];
    const relatedIds = new Set(relatedProducts.map((r) => r.id));
    return products
      .filter((p) => p.id !== product.id && !relatedIds.has(p.id))
      .slice(0, 3);
  }, [products, product, relatedProducts]);

  const recentlyViewedProducts = useMemo(() => {
    if (!product) return [];
    return recentlyViewedIds
      .filter((id) => id !== product.id)
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, 3);
  }, [recentlyViewedIds, products, product]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 aspect-[4/3] rounded-xl bg-[#F8F9F8] animate-pulse" />
          <div className="lg:col-span-5 h-80 rounded-xl bg-[#F8F9F8] animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#0B0D0C]">Product Not Found</h1>
        <p className="mt-2 text-sm text-[#525855]">
          This product may have been unpublished or moved.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex rounded-lg bg-[#0B0D0C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00875A]"
        >
          Return to Shop
        </Link>
      </div>
    );
  }

  const handleAddToCart = () => {
    if (!isSelectedVariantInStock) return;
    addToCart(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image: product.images[0] || '',
        unitPrice: product.sellingPrice,
        selectedColor,
        selectedSize,
        quantity,
      },
      true
    );
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleBuyNow = () => {
    if (!isSelectedVariantInStock) return;
    addToCart(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image: product.images[0] || '',
        unitPrice: product.sellingPrice,
        selectedColor,
        selectedSize,
        quantity,
      },
      false
    );
    navigate('/checkout');
  };

  return (
    <>
      <SeoHead
        title={`${product.name} – Niventa Mart`}
        description={product.description.slice(0, 155)}
        canonicalPath={`/product/${product.slug}`}
        image={product.images[0]}
        product={product}
      />

      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#525855] mb-8">
          <Link to="/" className="hover:text-[#0B0D0C]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link
            to={`/shop?category=${encodeURIComponent(product.category)}`}
            className="hover:text-[#0B0D0C]"
          >
            {product.category}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-[#0B0D0C] font-medium truncate">{product.name}</span>
        </nav>

        {/* Contiguous Purchase Module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <div className="aspect-[3/4] w-full overflow-hidden rounded-md border border-[#E4E7E5] bg-[#F4F5F4]">
              <SafeImage
                src={product.images[selectedImageIdx] || product.images[0]}
                alt={product.name}
                loading="eager"
                className="h-full w-full object-cover object-center"
              />
            </div>

            {product.images.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                {product.images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`aspect-[3/4] overflow-hidden rounded-md border transition-all cursor-pointer ${
                      idx === selectedImageIdx
                        ? 'border-[#00875A] ring-1 ring-[#00875A]'
                        : 'border-[#E4E7E5] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={img}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      className="h-full w-full object-cover object-center"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Purchase Details */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 rounded-md border border-[#E4E7E5] bg-white p-6 sm:p-8 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#525855]">
                <span className="font-semibold uppercase tracking-wider text-[#00875A]">
                  {product.category}
                </span>
                <span className={isSelectedVariantInStock ? 'text-[#00875A] font-medium' : 'text-red-600 font-medium'}>
                  {isSelectedVariantInStock ? 'In Stock · Ready to Ship' : 'Out of Stock'}
                </span>
              </div>

              <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0D0C] leading-tight">
                {product.name}
              </h1>

              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-mono text-2xl font-bold tabular-nums text-[#0B0D0C]">
                  ৳{product.sellingPrice.toLocaleString()}
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.sellingPrice && (
                  <span className="font-mono text-sm tabular-nums text-[#525855] line-through">
                    ৳{product.compareAtPrice.toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-[#525855] leading-relaxed border-t border-[#E4E7E5] pt-5">
              {product.description}
            </p>

            {/* Color Selector */}
            {availableColors.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span className="font-semibold text-[#0B0D0C]">Color</span>
                  <span className="text-[#525855]">{selectedColor}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {availableColors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        selectedColor === color
                          ? 'border-[#0B0D0C] bg-[#0B0D0C] text-white'
                          : 'border-[#E4E7E5] bg-white text-[#0B0D0C] hover:border-[#0B0D0C]'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {availableSizes.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span className="font-semibold text-[#0B0D0C]">Size</span>
                  <span className="text-[#525855]">{selectedSize}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {availableSizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-[44px] px-3.5 py-2 text-xs font-mono font-medium rounded-lg border transition-colors cursor-pointer ${
                        selectedSize === size
                          ? 'border-[#0B0D0C] bg-[#0B0D0C] text-white'
                          : 'border-[#E4E7E5] bg-white text-[#0B0D0C] hover:border-[#0B0D0C]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & CTAs */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0B0D0C]">Quantity</span>
                <div className="inline-flex items-center rounded-lg border border-[#E4E7E5] bg-[#F8F9F8]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2.5 text-[#0B0D0C] hover:bg-white rounded-l-lg cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="px-4 font-mono text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    aria-label="Increase quantity"
                    className="p-2.5 text-[#0B0D0C] hover:bg-white rounded-r-lg cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={!isSelectedVariantInStock}
                  onClick={handleAddToCart}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#0B0D0C] bg-white px-5 py-3 text-sm font-semibold text-[#0B0D0C] transition-colors hover:bg-[#F8F9F8] disabled:opacity-40 cursor-pointer"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="h-4 w-4 text-[#00875A]" />
                      Added to Bag
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      Add to Cart
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!isSelectedVariantInStock}
                  onClick={handleBuyNow}
                  className="inline-flex items-center justify-center rounded-lg bg-[#00875A] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#006B47] disabled:opacity-40 cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>

            <div className="border-t border-[#E4E7E5] pt-4 flex items-center gap-2.5 text-xs text-[#525855]">
              <Truck className="h-4 w-4 text-[#00875A] shrink-0" />
              <span>
                Cash on Delivery · Inside Dhaka ৳{settings.deliveryInsideDhaka} · Outside Dhaka ৳
                {settings.deliveryOutsideDhaka}
              </span>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#E4E7E5]">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0B0D0C] mb-6">
              Related Products
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {relatedProducts.map((rp) => (
                <ProductCard key={rp.id} product={rp} />
              ))}
            </div>
          </section>
        )}

        {/* You May Also Like */}
        {youMayAlsoLike.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#E4E7E5]">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0B0D0C] mb-6">
              You May Also Like
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {youMayAlsoLike.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed Products */}
        {recentlyViewedProducts.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#E4E7E5]">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0B0D0C] mb-6">
              Recently Viewed
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {recentlyViewedProducts.map((rv) => (
                <ProductCard key={rv.id} product={rv} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
};
