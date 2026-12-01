import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { fetchStorefrontBootstrap } from '../lib/api';
import { trackMetaAddToCart } from '../lib/metaPixel';
import type { Banner, CartItem, CustomerReview, Product, SiteSettings } from '../types/store';

interface StoreContextValue {
  loading: boolean;
  error: string | null;
  settings: SiteSettings;
  banners: Banner[];
  products: Product[];
  reviews: CustomerReview[];
  vapidPublicKey: string;
  cart: CartItem[];
  recentlyViewedIds: string[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  refreshStorefront: () => Promise<void>;
  addToCart: (item: CartItem, openDrawer?: boolean) => void;
  updateCartQty: (productId: string, color: string | null, size: string | null, qty: number) => void;
  removeFromCart: (productId: string, color: string | null, size: string | null) => void;
  clearCart: () => void;
  recordProductView: (productId: string) => void;
  cartCount: number;
  cartSubtotal: number;
}

const DEFAULT_SETTINGS: SiteSettings = {
  storeName: 'Niventa Mart',
  supportEmail: 'support@niventamart.xyz',
  announcementEnabled: true,
  announcementText: 'Cash on Delivery across Bangladesh · Inside Dhaka ৳70 · Outside Dhaka ৳130',
  announcementMarquee: true,
  announcementSpeedSeconds: 26,
  deliveryInsideDhaka: 70,
  deliveryOutsideDhaka: 130,
  deliveryChargeEnabled: true,
  deliveryChargePaidByCustomer: true,
  socialLinks: {
    facebook: '',
    instagram: '',
    tiktok: '',
    youtube: '',
  },
  orderBumpEnabled: false,
  orderBumpTitle: 'Add one of these items together to unlock a special offer!',
  orderBumpOfferType: 'fixed_discount',
  orderBumpDiscountValue: 100,
  orderBumpProductIds: [],
  showSampleReviews: true,
  autoDispatchSupplier: false,
};

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'niventa_cart_v1';
const RECENT_STORAGE_KEY = 'niventa_recent_v1';

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [vapidPublicKey, setVapidPublicKey] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const refreshStorefront = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchStorefrontBootstrap();
      setSettings(data.settings);
      setBanners(data.banners);
      setProducts(data.products);
      setReviews(data.reviews);
      setVapidPublicKey(data.vapidPublicKey || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load storefront.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStorefront();
  }, [refreshStorefront]);

  const cartRef = useRef<CartItem[]>(cart);

  useEffect(() => {
    cartRef.current = cart;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // ignore
    }
  }, [recentlyViewedIds]);

  const addToCart = useCallback((item: CartItem, openDrawer = true) => {
    trackMetaAddToCart(item);
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) =>
          c.productId === item.productId &&
          c.selectedColor === item.selectedColor &&
          c.selectedSize === item.selectedSize
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(10, next[idx].quantity + item.quantity) };
        return next;
      }
      return [...prev, item];
    });
    if (openDrawer) setIsCartOpen(true);
  }, []);

  const updateCartQty = useCallback(
    (productId: string, color: string | null, size: string | null, qty: number) => {
      const existing = cartRef.current.find(
        (c) => c.productId === productId && c.selectedColor === color && c.selectedSize === size
      );
      const clampedQty = Math.min(10, qty);
      if (existing && clampedQty > existing.quantity) {
        trackMetaAddToCart({
          productId: existing.productId,
          name: existing.name,
          unitPrice: existing.unitPrice,
          quantity: clampedQty - existing.quantity,
        });
      }

      if (qty <= 0) {
        setCart((prev) =>
          prev.filter(
            (c) =>
              !(c.productId === productId && c.selectedColor === color && c.selectedSize === size)
          )
        );
        return;
      }
      setCart((prev) =>
        prev.map((c) =>
          c.productId === productId && c.selectedColor === color && c.selectedSize === size
            ? { ...c, quantity: clampedQty }
            : c
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: string, color: string | null, size: string | null) => {
    setCart((prev) =>
      prev.filter(
        (c) => !(c.productId === productId && c.selectedColor === color && c.selectedSize === size)
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const recordProductView = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 8));
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        loading,
        error,
        settings,
        banners,
        products,
        reviews,
        vapidPublicKey,
        cart,
        recentlyViewedIds,
        isCartOpen,
        setIsCartOpen,
        isSearchOpen,
        setIsSearchOpen,
        refreshStorefront,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        recordProductView,
        cartCount,
        cartSubtotal,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
