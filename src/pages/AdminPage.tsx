import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUp,
  Bell,
  BellOff,
  Check,
  Download,
  ExternalLink,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  RefreshCw,
  Search,
  Send,
  Settings,
  Share2,
  Shield,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  adminBootstrapLocal,
  adminCreateCoupon,
  adminDeleteCoupon,
  adminDispatchOrder,
  adminFetchDashboard,
  adminLogin,
  adminSavePushSubscription,
  adminSendTestPush,
  adminSyncSupplier,
  adminToggleCoupon,
  adminTogglePushPreference,
  adminUpdateOrderStatus,
  adminUpdateProduct,
  adminUpdateSettings,
  getAdminAuthMode,
} from '../lib/api';
import { isFashionProduct, sortStorefrontProducts } from '../lib/catalogOrder';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AdminProduct,
  Coupon,
  CouponDiscountType,
  OrderBumpOfferType,
  OrderRecord,
  OrderStatus,
  SiteSettings,
} from '../types/store';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { resolveAssetUrl } from '../lib/assets';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'coupons'
  | 'settings'
  | 'notifications'
  | 'deployment';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

export const AdminPage: React.FC = () => {
  const { refreshStorefront } = useStore();

  // Token held strictly in JS memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState('admin@niventamart.xyz');
  const [authMode, setAuthMode] = useState<{
    mode: 'supabase' | 'local';
    configuredViaEnv: boolean;
    claimed: boolean;
  } | null>(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingDash, setLoadingDash] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Dashboard data
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [vapidPublicKey, setVapidPublicKey] = useState('');
  const [supplierKeyConfigured, setSupplierKeyConfigured] = useState(false);
  const [pushCount, setPushCount] = useState(0);

  // Filters & interactive states
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderQuery, setOrderQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [dispatchingOrderId, setDispatchingOrderId] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const [productFilter, setProductFilter] = useState<'all' | 'featured' | 'fashion'>('all');
  const [reorderingFashion, setReorderingFashion] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // New Coupon form
  const [newCoupon, setNewCoupon] = useState<{
    code: string;
    discountType: CouponDiscountType;
    discountValue: number;
    minOrderAmount: number;
  }>({
    code: '',
    discountType: 'fixed',
    discountValue: 100,
    minOrderAmount: 0,
  });
  const [creatingCoupon, setCreatingCoupon] = useState(false);

  // Push states
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [pushSubscribedThisDevice, setPushSubscribedThisDevice] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  const showToast = useCallback((type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    getAdminAuthMode().then(setAuthMode).catch(() => null);
    // Check existing Supabase session if configured
    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) {
          setToken(data.session.access_token);
          setAdminEmail(data.session.user.email || 'admin@niventamart.xyz');
        }
      });
    }
  }, []);

  const loadDashboard = useCallback(
    async (authToken: string) => {
      setLoadingDash(true);
      try {
        const data = await adminFetchDashboard(authToken);
        setSettings(data.settings);
        setProducts(data.products);
        setOrders(data.orders);
        setCoupons(data.coupons || []);
        setVapidPublicKey(data.vapidPublicKey || '');
        setSupplierKeyConfigured(data.supplierKeyConfigured);
        setPushCount(data.pushSubscriptionCount);

        // Check local service worker push subscription
        if ('serviceWorker' in navigator && 'PushManager' in window) {
          const reg = await navigator.serviceWorker.getRegistration();
          const sub = await reg?.pushManager.getSubscription();
          setPushSubscribedThisDevice(Boolean(sub));
        }
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : 'Unable to load dashboard.');
      } finally {
        setLoadingDash(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (token) {
      loadDashboard(token);
    }
  }, [token, loadDashboard]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const emailToUse = loginEmail.trim() || 'admin@niventamart.xyz';
      const isBootstrap = authMode?.mode === 'local' && !authMode.claimed && !authMode.configuredViaEnv;
      const res = isBootstrap
        ? await adminBootstrapLocal(emailToUse, loginPassword)
        : await adminLogin(emailToUse, loginPassword);
      setToken(res.token);
      setAdminEmail(res.email);
      setLoginPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setToken(null);
    setOrders([]);
  };

  const handleSyncSupplier = async () => {
    if (!token) return;
    setSyncing(true);
    try {
      const res = await adminSyncSupplier(token);
      await loadDashboard(token);
      await refreshStorefront();
      if (!res.syncedCount) {
        showToast('err', 'Business Koro returned 0 products.');
      } else if (res.failedCount > 0) {
        showToast(
          'err',
          `Synced ${res.created} new, ${res.updated} updated, but ${res.failedCount} failed: ${
            res.errors?.[0] || 'Check database permissions'
          }`
        );
      } else {
        showToast(
          'ok',
          `Synced ${res.syncedCount} supplier products (${res.created} new, ${res.updated} updated).`
        );
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Supplier sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveProduct = async (product: AdminProduct, patch: Partial<AdminProduct>) => {
    if (!token) return;
    try {
      await adminUpdateProduct(token, product.id, patch);
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, ...patch } : p))
      );
      await refreshStorefront();
      showToast('ok', `Updated ${product.name}`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !settings) return;
    setSavingSettings(true);
    try {
      const updated = await adminUpdateSettings(token, settings);
      setSettings(updated);
      await refreshStorefront();
      showToast('ok', 'Storefront settings saved.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    if (!token) return;
    try {
      await adminUpdateOrderStatus(token, orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      if (selectedOrder?.id === orderId) {
        setSelectedOrder((prev) => (prev ? { ...prev, status } : null));
      }
      showToast('ok', `Order updated to ${status}`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleDispatchOrder = async (orderId: string) => {
    if (!token) return;
    setDispatchingOrderId(orderId);
    try {
      const res = await adminDispatchOrder(token, orderId);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: res.status || o.status,
                supplierSyncStatus: res.supplierSyncStatus,
                supplierOrderIds: res.supplierOrderIds,
              }
            : o
        )
      );
      if (selectedOrder?.id === orderId) {
        setSelectedOrder((prev) =>
          prev
            ? {
                ...prev,
                status: res.status || prev.status,
                supplierSyncStatus: res.supplierSyncStatus,
                supplierOrderIds: res.supplierOrderIds,
              }
            : null
        );
      }
      if (res.success) {
        showToast(
          'ok',
          `Confirmed & sent to Business Koro (${res.supplierOrderIds.join(', ') || 'OK'}).`
        );
      } else {
        showToast('err', res.error || 'Partially dispatched to Business Koro.');
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to send order to Business Koro.');
    } finally {
      setDispatchingOrderId(null);
    }
  };

  const handlePrioritizeFashionFirst = async () => {
    if (!token || products.length === 0) return;
    setReorderingFashion(true);
    try {
      const fashionList = products.filter((p) => !p.isFeatured && isFashionProduct(p));
      const nonFashionList = products.filter((p) => !p.isFeatured && !isFashionProduct(p));
      const updates: Array<{ id: string; displayOrder: number }> = [];

      fashionList.forEach((p, idx) => {
        const nextOrder = 10 + idx;
        if (p.displayOrder !== nextOrder) updates.push({ id: p.id, displayOrder: nextOrder });
      });
      nonFashionList.forEach((p, idx) => {
        const nextOrder = 200 + idx;
        if (p.displayOrder !== nextOrder) updates.push({ id: p.id, displayOrder: nextOrder });
      });

      for (const u of updates) {
        await adminUpdateProduct(token, u.id, { displayOrder: u.displayOrder });
      }
      await loadDashboard(token);
      await refreshStorefront();
      showToast('ok', `Fashion items prioritized first (${fashionList.length} fashion items).`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to reorder catalog.');
    } finally {
      setReorderingFashion(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newCoupon.code.trim()) return;
    setCreatingCoupon(true);
    try {
      const created = await adminCreateCoupon(token, {
        code: newCoupon.code.trim().toUpperCase(),
        discountType: newCoupon.discountType,
        discountValue: newCoupon.discountType === 'free_delivery' ? 0 : newCoupon.discountValue,
        minOrderAmount: newCoupon.minOrderAmount,
        isActive: true,
      });
      setCoupons((prev) => [created, ...prev]);
      setNewCoupon({ code: '', discountType: 'fixed', discountValue: 100, minOrderAmount: 0 });
      showToast('ok', `Coupon ${created.code} created.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to create coupon.');
    } finally {
      setCreatingCoupon(false);
    }
  };

  const handleToggleCoupon = async (coupon: Coupon) => {
    if (!token) return;
    try {
      await adminToggleCoupon(token, coupon.id, !coupon.isActive);
      setCoupons((prev) =>
        prev.map((c) => (c.id === coupon.id ? { ...c, isActive: !coupon.isActive } : c))
      );
      showToast('ok', `Coupon ${coupon.code} ${!coupon.isActive ? 'activated' : 'paused'}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update coupon.');
    }
  };

  const handleDeleteCoupon = async (coupon: Coupon) => {
    if (!token) return;
    try {
      await adminDeleteCoupon(token, coupon.id);
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
      showToast('ok', `Coupon ${coupon.code} deleted.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to delete coupon.');
    }
  };

  const handleToggleBumpProduct = (productId: string) => {
    if (!settings) return;
    const current = settings.orderBumpProductIds || [];
    if (current.includes(productId)) {
      setSettings({
        ...settings,
        orderBumpProductIds: current.filter((id) => id !== productId),
      });
      return;
    }
    if (current.length >= 3) {
      showToast('err', 'You can select up to 3 Order Bump products at a time.');
      return;
    }
    setSettings({
      ...settings,
      orderBumpProductIds: [...current, productId],
    });
  };

  const handleEnablePush = async () => {
    if (!token) return;
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      showToast('err', 'Web Push is not supported in this browser.');
      return;
    }
    setPushBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm !== 'granted') {
        showToast('err', 'Notification permission was denied. Enable notifications in browser site settings.');
        return;
      }
      if (!vapidPublicKey) {
        showToast('err', 'VAPID public key is not configured yet.');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
        }));
      await adminSavePushSubscription(token, sub.toJSON(), true);
      setPushSubscribedThisDevice(true);
      await loadDashboard(token);
      showToast('ok', 'Order push notifications enabled on this device.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not enable push notifications.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    if (!token) return;
    setPushBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      await adminTogglePushPreference(token, false, sub?.endpoint);
      if (sub) await sub.unsubscribe();
      setPushSubscribedThisDevice(false);
      await loadDashboard(token);
      showToast('ok', 'Push notifications turned OFF for this device.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not disable push.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    if (!token) return;
    try {
      const res = await adminSendTestPush(token);
      showToast('ok', `Test notification sent to ${res.sent ?? 1} active device(s).`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to send test notification.');
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (orderQuery.trim()) {
        const q = orderQuery.trim().toLowerCase();
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.includes(q)
        );
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderQuery]);

  const filteredProducts = useMemo(() => {
    let list = sortStorefrontProducts(products);
    if (productFilter === 'featured') {
      list = list.filter((p) => p.isFeatured);
    } else if (productFilter === 'fashion') {
      list = list.filter((p) => isFashionProduct(p));
    }
    if (productQuery.trim()) {
      const q = productQuery.trim().toLowerCase();
      list = list.filter(
        (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, productFilter, productQuery]);

  const metrics = useMemo(() => {
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
    const totalRevenue = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.subtotal, 0);
    const publishedCount = products.filter((p) => p.isPublished).length;
    return { pendingCount, totalRevenue, publishedCount };
  }, [orders, products]);

  // -------------------------------------------------------
  // ADMIN LOGIN / FIRST-RUN SETUP SCREEN
  // -------------------------------------------------------
  if (!token) {
    const isBootstrap =
      authMode?.mode === 'local' && !authMode.claimed && !authMode.configuredViaEnv;

    return (
      <>
        <SeoHead
          title="Admin Sign In – Niventa Mart"
          description="Niventa Mart store administration console."
          canonicalPath="/admin"
        />
        <div className="min-h-screen bg-[#F8F9F8] flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-[#E4E7E5] bg-white p-7 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-6">
              <img
                src={resolveAssetUrl('/assets/aistudio/Niventa_Mart_Corporate_Logo_4961a905.png')}
                alt="Niventa Mart"
                className="h-8 w-auto object-contain"
              />
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00875A]">
              <Lock className="h-3.5 w-3.5" />
              {isBootstrap ? 'First-Run Admin Setup' : 'Admin Console'}
            </div>

            <h1 className="mt-1.5 text-2xl font-bold text-[#0B0D0C]">
              {isBootstrap ? 'Claim Admin Access' : 'Sign in to Niventa Mart'}
            </h1>
            <p className="mt-1.5 text-sm text-[#525855]">
              {isSupabaseConfigured
                ? 'Authenticate with your Supabase Admin user credentials.'
                : isBootstrap
                ? 'Set an initial admin password for this preview console (or configure ADMIN_PASSWORD in Secrets).'
                : 'Enter your administrator credentials to manage orders and catalog.'}
            </p>

            <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
              {authError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {authError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                  Admin Email
                </label>
                <input
                  type="email"
                  required={isSupabaseConfigured}
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@niventamart.xyz"
                  className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm focus:border-[#00875A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={isBootstrap ? 8 : 1}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder={isBootstrap ? 'Minimum 8 characters' : 'Enter password'}
                  className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm focus:border-[#00875A] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full rounded-lg bg-[#0B0D0C] py-3 px-4 text-sm font-semibold text-white hover:bg-[#00875A] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {authSubmitting
                  ? 'Verifying...'
                  : isBootstrap
                  ? 'Create Admin Access'
                  : 'Sign In'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#E4E7E5] flex items-center justify-between text-xs text-[#525855]">
              <Link to="/" className="hover:text-[#0B0D0C] underline underline-offset-4">
                Back to Storefront
              </Link>
              <span>{isSupabaseConfigured ? 'Supabase Auth' : 'Preview Server Auth'}</span>
            </div>
          </div>
        </div>
      </>
    );
  }

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'orders', label: `Orders (${orders.length})`, icon: <ShoppingCart className="h-4 w-4" /> },
    { id: 'products', label: `Products (${products.length})`, icon: <Package className="h-4 w-4" /> },
    { id: 'coupons', label: `Coupons (${coupons.length})`, icon: <Tag className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
    { id: 'notifications', label: 'Push Alerts', icon: <Bell className="h-4 w-4" /> },
    { id: 'deployment', label: 'Deploy & Keys', icon: <Shield className="h-4 w-4" /> },
  ];

  return (
    <>
      <SeoHead
        title="Admin Console – Niventa Mart"
        description="Niventa Mart PWA admin console."
        canonicalPath="/admin"
      />

      <div className="min-h-screen bg-[#F8F9F8] flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#E4E7E5] bg-white px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="shrink-0">
              <img
                src={resolveAssetUrl('/assets/aistudio/Niventa_Mart_Corporate_Logo_4961a905.png')}
                alt="Niventa Mart"
                className="h-7 w-auto object-contain"
              />
            </Link>
            <span className="hidden sm:inline text-[#E4E7E5]">/</span>
            <span className="hidden sm:inline text-sm font-semibold text-[#0B0D0C] truncate">
              Admin Console
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7E5] px-3 py-1.5 text-xs font-medium text-[#0B0D0C] hover:bg-[#F8F9F8] whitespace-nowrap"
            >
              Storefront
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7E5] px-3 py-1.5 text-xs font-medium text-[#0B0D0C] hover:bg-[#F8F9F8] cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {/* Mobile Horizontal Nav */}
        <nav className="lg:hidden flex items-center gap-1.5 overflow-x-auto border-b border-[#E4E7E5] bg-white px-4 py-2.5">
          {navTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#0B0D0C] text-white'
                  : 'bg-[#F8F9F8] text-[#525855]'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>

        {/* Main Workspace */}
        <div className="flex-1 flex">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex w-60 shrink-0 flex-col justify-between border-r border-[#E4E7E5] bg-white p-4">
            <nav className="space-y-1">
              {navTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    activeTab === t.id
                      ? 'bg-[#0B0D0C] text-white'
                      : 'text-[#525855] hover:bg-[#F8F9F8] hover:text-[#0B0D0C]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </nav>

            <div className="rounded-lg border border-[#E4E7E5] bg-[#F8F9F8] p-3.5 text-xs space-y-1">
              <p className="font-semibold text-[#0B0D0C] truncate">{adminEmail}</p>
              <p className="text-[#525855]">
                {isSupabaseConfigured ? 'Connected: Supabase' : 'Connected: Preview API'}
              </p>
            </div>
          </aside>

          {/* Content Area */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl">
            {toast && (
              <div
                role="status"
                className={`mb-5 rounded-lg border px-4 py-3 text-sm font-medium ${
                  toast.type === 'ok'
                    ? 'border-[#00875A]/30 bg-emerald-50 text-[#006B47]'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {toast.msg}
              </div>
            )}

            {loadingDash && !settings ? (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-28 rounded-xl border border-[#E4E7E5] bg-white animate-pulse" />
                ))}
              </div>
            ) : (
              <>
                {/* TAB 1: OVERVIEW */}
                {activeTab === 'overview' && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <h1 className="text-xl sm:text-2xl font-bold text-[#0B0D0C]">
                        Store Overview
                      </h1>
                      <button
                        type="button"
                        onClick={handleSyncSupplier}
                        disabled={syncing}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#00875A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#006B47] disabled:opacity-50 cursor-pointer whitespace-nowrap self-start"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                        {syncing ? 'Syncing Catalog...' : 'Sync Business Koro Catalog'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="rounded-xl border border-[#E4E7E5] bg-white p-5">
                        <p className="text-xs font-medium text-[#525855]">Total Orders</p>
                        <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B0D0C]">
                          {orders.length}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E4E7E5] bg-white p-5">
                        <p className="text-xs font-medium text-[#525855]">Pending Dispatch</p>
                        <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#00875A]">
                          {metrics.pendingCount}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E4E7E5] bg-white p-5">
                        <p className="text-xs font-medium text-[#525855]">Product Sales</p>
                        <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B0D0C]">
                          ৳{metrics.totalRevenue.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E4E7E5] bg-white p-5">
                        <p className="text-xs font-medium text-[#525855]">Published Products</p>
                        <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B0D0C]">
                          {metrics.publishedCount} / {products.length}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-5 sm:p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h2 className="text-base font-semibold text-[#0B0D0C]">Recent Orders</h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('orders')}
                          className="text-xs font-semibold text-[#00875A] hover:underline cursor-pointer"
                        >
                          Manage All Orders
                        </button>
                      </div>
                      {orders.length === 0 ? (
                        <p className="text-sm text-[#525855] py-6 text-center">
                          No customer orders yet. Completed checkouts will appear here immediately.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#E4E7E5]">
                          {orders.slice(0, 5).map((o) => (
                            <div
                              key={o.id}
                              className="py-3 flex items-center justify-between gap-4 text-sm"
                            >
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-semibold text-[#0B0D0C]">
                                  {o.orderNumber}
                                </p>
                                <p className="text-xs text-[#525855] truncate">
                                  {o.customerName} · {o.customerPhone} · {o.customerDistrict}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-mono font-semibold tabular-nums text-[#0B0D0C]">
                                  ৳{o.totalAmount.toLocaleString()}
                                </p>
                                <p className="text-xs uppercase text-[#00875A] font-medium">
                                  {o.status}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: ORDERS */}
                {activeTab === 'orders' && (
                  <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h1 className="text-xl sm:text-2xl font-bold text-[#0B0D0C]">Orders</h1>
                        <p className="text-xs text-[#525855] mt-0.5">
                          {settings?.autoDispatchSupplier
                            ? 'Auto-dispatch ON: New orders forward automatically to Business Koro.'
                            : 'Review-Before-Dispatch Active: Verify customer first, then click Confirm & Send to BK.'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="search"
                          value={orderQuery}
                          onChange={(e) => setOrderQuery(e.target.value)}
                          placeholder="Search order # or phone..."
                          className="rounded-lg border border-[#E4E7E5] bg-white px-3 py-2 text-xs focus:border-[#00875A] focus:outline-none"
                        />
                        <select
                          value={orderStatusFilter}
                          onChange={(e) => setOrderStatusFilter(e.target.value)}
                          className="rounded-lg border border-[#E4E7E5] bg-white px-3 py-2 text-xs font-medium cursor-pointer"
                        >
                          <option value="all">All Statuses</option>
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.charAt(0).toUpperCase() + st.slice(1)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {filteredOrders.length === 0 ? (
                      <div className="rounded-xl border border-[#E4E7E5] bg-white p-10 text-center text-sm text-[#525855]">
                        No orders match the current filter.
                      </div>
                    ) : (
                      <div className="rounded-xl border border-[#E4E7E5] bg-white overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-[#E4E7E5] bg-[#F8F9F8] text-xs font-semibold text-[#525855]">
                            <tr>
                              <th className="px-4 py-3">Order</th>
                              <th className="px-4 py-3">Customer</th>
                              <th className="px-4 py-3">Zone</th>
                              <th className="px-4 py-3 text-right">Total</th>
                              <th className="px-4 py-3">Business Koro</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3 text-right">Dispatch</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E4E7E5]">
                            {filteredOrders.map((order) => {
                              const alreadySent =
                                order.supplierSyncStatus === 'dispatched' &&
                                order.supplierOrderIds.length > 0;
                              const isFailed =
                                order.supplierSyncStatus === 'failed' ||
                                order.supplierSyncStatus === 'partial_or_failed';

                              return (
                                <tr
                                  key={order.id}
                                  onClick={() => setSelectedOrder(order)}
                                  className="hover:bg-[#F8F9F8] cursor-pointer"
                                >
                                  <td className="px-4 py-3">
                                    <p className="font-mono text-xs font-semibold text-[#0B0D0C]">
                                      {order.orderNumber}
                                    </p>
                                    <p className="text-[11px] text-[#525855]">
                                      {new Date(order.createdAt).toLocaleDateString()}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3">
                                    <p className="font-medium text-[#0B0D0C]">{order.customerName}</p>
                                    <p className="font-mono text-xs text-[#525855]">
                                      {order.customerPhone}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 text-xs text-[#525855]">
                                    {order.customerArea}, {order.customerDistrict}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                                    ৳{order.totalAmount.toLocaleString()}
                                  </td>
                                  <td className="px-4 py-3 text-xs">
                                    <span
                                      className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                                        alreadySent
                                          ? 'bg-emerald-50 text-[#006B47]'
                                          : isFailed
                                          ? 'bg-red-50 text-red-700'
                                          : 'bg-amber-50 text-amber-800'
                                      }`}
                                    >
                                      {alreadySent
                                        ? 'Sent to BK'
                                        : isFailed
                                        ? 'Failed'
                                        : 'Waiting Admin'}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                                    <select
                                      value={order.status}
                                      onChange={(e) =>
                                        handleOrderStatusChange(
                                          order.id,
                                          e.target.value as OrderStatus
                                        )
                                      }
                                      className="rounded-md border border-[#E4E7E5] bg-white px-2 py-1 text-xs font-medium cursor-pointer"
                                    >
                                      {ORDER_STATUSES.map((st) => (
                                        <option key={st} value={st}>
                                          {st}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td
                                    className="px-4 py-3 text-right"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {alreadySent ? (
                                      <span className="font-mono text-[11px] text-[#00875A] font-medium">
                                        ✓ Sent
                                      </span>
                                    ) : order.status === 'cancelled' ? (
                                      <span className="text-[11px] text-[#525855]">Cancelled</span>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={dispatchingOrderId === order.id}
                                        onClick={() => handleDispatchOrder(order.id)}
                                        className="inline-flex items-center gap-1 rounded-md bg-[#00875A] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#006B47] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                                      >
                                        <Send className="h-3 w-3" />
                                        {dispatchingOrderId === order.id
                                          ? 'Sending...'
                                          : isFailed
                                          ? 'Retry Send'
                                          : 'Confirm & Send'}
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Order Detail Modal / Panel */}
                    {selectedOrder && (
                      <div className="rounded-xl border border-[#0B0D0C]/20 bg-white p-6 space-y-4">
                        <div className="flex items-start justify-between gap-4 border-b border-[#E4E7E5] pb-4">
                          <div>
                            <p className="font-mono text-xs text-[#00875A] font-semibold">
                              {selectedOrder.orderNumber}
                            </p>
                            <h2 className="text-lg font-bold text-[#0B0D0C]">
                              {selectedOrder.customerName} · {selectedOrder.customerPhone}
                            </h2>
                            <p className="text-xs text-[#525855] mt-1">
                              {selectedOrder.customerAddress}, {selectedOrder.customerArea},{' '}
                              {selectedOrder.customerDistrict}, {selectedOrder.customerDivision}
                            </p>
                            {selectedOrder.customerNote && (
                              <p className="text-xs text-[#0B0D0C] mt-1">
                                Note: {selectedOrder.customerNote}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(null)}
                            className="text-xs font-semibold text-[#525855] hover:text-[#0B0D0C] cursor-pointer"
                          >
                            Close
                          </button>
                        </div>

                        <div className="space-y-2 text-sm">
                          {selectedOrder.items.map((it, idx) => (
                            <div key={idx} className="flex justify-between gap-4">
                              <span>
                                {it.productName}{' '}
                                {(it.selectedColor || it.selectedSize) && (
                                  <span className="text-xs text-[#525855]">
                                    ({[it.selectedColor, it.selectedSize].filter(Boolean).join(' / ')})
                                  </span>
                                )}{' '}
                                × {it.quantity}
                              </span>
                              <span className="font-mono font-semibold tabular-nums">
                                ৳{it.lineTotal.toLocaleString()}
                              </span>
                            </div>
                          ))}
                          {Boolean(selectedOrder.orderBumpDiscount) && (
                            <div className="flex justify-between text-xs text-[#00875A]">
                              <span>Order Bump Discount</span>
                              <span className="font-mono tabular-nums">
                                -৳{Number(selectedOrder.orderBumpDiscount).toLocaleString()}
                              </span>
                            </div>
                          )}
                          {Boolean(selectedOrder.couponDiscount) && (
                            <div className="flex justify-between text-xs text-[#00875A]">
                              <span>Coupon ({selectedOrder.couponCode})</span>
                              <span className="font-mono tabular-nums">
                                -৳{Number(selectedOrder.couponDiscount).toLocaleString()}
                              </span>
                            </div>
                          )}
                          <div className="border-t border-[#E4E7E5] pt-2 flex justify-between text-xs text-[#525855]">
                            <span>Delivery Charge</span>
                            <span className="font-mono tabular-nums">
                              ৳{selectedOrder.deliveryCharge.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between font-bold text-[#0B0D0C]">
                            <span>Total Payable</span>
                            <span className="font-mono tabular-nums text-[#00875A]">
                              ৳{selectedOrder.totalAmount.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="border-t border-[#E4E7E5] pt-4 flex flex-wrap items-center justify-between gap-3">
                          {selectedOrder.supplierOrderIds.length > 0 ? (
                            <p className="text-xs font-mono text-[#006B47]">
                              Business Koro Order IDs: {selectedOrder.supplierOrderIds.join(', ')}
                            </p>
                          ) : (
                            <p className="text-xs text-[#525855]">
                              Not sent to Business Koro yet. Verify customer by phone before sending.
                            </p>
                          )}

                          {!(
                            selectedOrder.supplierSyncStatus === 'dispatched' &&
                            selectedOrder.supplierOrderIds.length > 0
                          ) &&
                            selectedOrder.status !== 'cancelled' && (
                              <button
                                type="button"
                                disabled={dispatchingOrderId === selectedOrder.id}
                                onClick={() => handleDispatchOrder(selectedOrder.id)}
                                className="inline-flex items-center gap-2 rounded-lg bg-[#00875A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006B47] disabled:opacity-50 cursor-pointer"
                              >
                                <Send className="h-3.5 w-3.5" />
                                {dispatchingOrderId === selectedOrder.id
                                  ? 'Sending to Business Koro...'
                                  : 'Confirm & Send to Business Koro'}
                              </button>
                            )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: PRODUCTS & SUPPLIER SYNC */}
                {activeTab === 'products' && (
                  <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h1 className="text-xl sm:text-2xl font-bold text-[#0B0D0C]">
                          Products &amp; Ordering
                        </h1>
                        <p className="text-xs text-[#525855] mt-0.5">
                          Supplier API Status:{' '}
                          {supplierKeyConfigured
                            ? 'BUSINESS_KORO_API_KEY active on server'
                            : 'Waiting for BUSINESS_KORO_API_KEY in server secrets'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handlePrioritizeFashionFirst}
                          disabled={reorderingFashion || products.length === 0}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B0D0C] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0B0D0C] hover:bg-[#F8F9F8] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#00875A]" />
                          {reorderingFashion ? 'Ordering...' : 'Prioritize Fashion First'}
                        </button>
                        <button
                          type="button"
                          onClick={handleSyncSupplier}
                          disabled={syncing}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#00875A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#006B47] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                          {syncing ? 'Syncing...' : 'Sync from Business Koro'}
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative flex-1 sm:max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#525855]" />
                        <input
                          type="search"
                          value={productQuery}
                          onChange={(e) => setProductQuery(e.target.value)}
                          placeholder="Search products or category..."
                          className="w-full rounded-lg border border-[#E4E7E5] py-2 pl-8 pr-3 text-xs focus:border-[#00875A] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(['all', 'featured', 'fashion'] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setProductFilter(f)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              productFilter === f
                                ? 'bg-[#0B0D0C] text-white'
                                : 'bg-[#F8F9F8] text-[#525855] border border-[#E4E7E5]'
                            }`}
                          >
                            {f === 'all'
                              ? `All (${products.length})`
                              : f === 'featured'
                              ? `Featured (${products.filter((p) => p.isFeatured).length})`
                              : 'Fashion Items'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <p className="text-xs text-[#525855]">
                      Tip: Toggle <strong>Feature</strong> to show items in the Homepage Featured Collection. Lower <strong>Order #</strong> (1, 2, 3...) puts products first everywhere.
                    </p>

                    {products.length === 0 ? (
                      <div className="rounded-xl border border-[#E4E7E5] bg-white p-10 text-center space-y-2">
                        <p className="text-sm font-semibold text-[#0B0D0C]">
                          No products synced in database yet
                        </p>
                        <p className="text-xs text-[#525855] max-w-md mx-auto">
                          Click &ldquo;Sync from Business Koro&rdquo; above to import your supplier catalog into Supabase.
                        </p>
                      </div>
                    ) : (
                    <div className="space-y-4">
                      {filteredProducts.map((product) => {
                        const costPlusPack = product.costPrice + product.packagingCost;
                        const profit = product.sellingPrice - costPlusPack;
                        const belowMinimum =
                          product.minPriceCustomerPaysDelivery > 0 &&
                          product.sellingPrice < product.minPriceCustomerPaysDelivery;

                        return (
                          <div
                            key={product.id}
                            className="rounded-xl border border-[#E4E7E5] bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                          >
                            <div className="flex items-start gap-4 min-w-0">
                              <img
                                src={resolveAssetUrl(product.images[0] || '')}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                className="h-16 w-20 rounded-lg object-cover bg-[#F8F9F8] border border-[#E4E7E5] shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#0B0D0C]">
                                  {product.name}
                                </p>
                                <p className="text-xs text-[#525855] mt-0.5">
                                  Category: {product.category} · Cost+Pack:{' '}
                                  <span className="font-mono tabular-nums">
                                    ৳{costPlusPack.toLocaleString()}
                                  </span>{' '}
                                  · Min Selling:{' '}
                                  <span className="font-mono tabular-nums">
                                    ৳{product.minPriceCustomerPaysDelivery.toLocaleString()}
                                  </span>
                                </p>
                                <p
                                  className={`text-xs font-mono font-medium mt-1 ${
                                    belowMinimum ? 'text-red-600' : 'text-[#00875A]'
                                  }`}
                                >
                                  Est. Margin: ৳{profit.toLocaleString()} (
                                  {product.sellingPrice > 0
                                    ? Math.round((profit / product.sellingPrice) * 100)
                                    : 0}
                                  %)
                                  {belowMinimum ? ' · Below supplier minimum price!' : ''}
                                </p>
                                {product.images.length > 1 && (
                                  <div className="mt-2.5">
                                    <p className="text-[11px] font-medium text-[#525855] mb-1.5">
                                      Card Cover Photo (tap to select):
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {product.images.map((imgUrl, idx) => {
                                        const isCover = idx === 0;
                                        return (
                                          <button
                                            key={`${product.id}-img-${idx}`}
                                            type="button"
                                            title={
                                              isCover
                                                ? 'Current Product Card Cover'
                                                : 'Set as Product Card Cover'
                                            }
                                            onClick={() => {
                                              if (isCover) return;
                                              const reordered = [
                                                imgUrl,
                                                ...product.images.filter((u) => u !== imgUrl),
                                              ];
                                              handleSaveProduct(product, { images: reordered });
                                            }}
                                            className={`relative h-10 w-10 rounded-md overflow-hidden border transition-all cursor-pointer ${
                                              isCover
                                                ? 'border-[#00875A] ring-2 ring-[#00875A]/30'
                                                : 'border-[#E4E7E5] opacity-75 hover:opacity-100 hover:border-[#0B0D0C]'
                                            }`}
                                          >
                                            <img
                                              src={resolveAssetUrl(imgUrl)}
                                              alt={`${product.name} ${idx + 1}`}
                                              referrerPolicy="no-referrer"
                                              className="h-full w-full object-cover"
                                            />
                                            {isCover && (
                                              <span className="absolute inset-x-0 bottom-0 bg-[#00875A] text-[8px] font-bold uppercase tracking-wider text-white text-center leading-tight py-0.5">
                                                Cover
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                              <div>
                                <label className="block text-[11px] font-medium text-[#525855] mb-1">
                                  Selling Price (৳)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  defaultValue={product.sellingPrice}
                                  onBlur={(e) => {
                                    const val = Number(e.target.value);
                                    if (Number.isFinite(val) && val !== product.sellingPrice) {
                                      handleSaveProduct(product, { sellingPrice: val });
                                    }
                                  }}
                                  className="w-24 rounded-lg border border-[#E4E7E5] px-2.5 py-1.5 text-xs font-mono tabular-nums focus:border-[#00875A] focus:outline-none"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-[#525855] mb-1">
                                  Order #
                                </label>
                                <input
                                  key={`${product.id}-${product.displayOrder}`}
                                  type="number"
                                  min={1}
                                  defaultValue={product.displayOrder}
                                  onBlur={(e) => {
                                    const val = Number(e.target.value);
                                    if (Number.isFinite(val) && val !== product.displayOrder) {
                                      handleSaveProduct(product, { displayOrder: val });
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      (e.target as HTMLInputElement).blur();
                                    }
                                  }}
                                  className="w-16 rounded-lg border border-[#E4E7E5] px-2.5 py-1.5 text-xs font-mono tabular-nums focus:border-[#00875A] focus:outline-none"
                                />
                              </div>

                              <button
                                type="button"
                                title="Pin to top (#1) and feature on Homepage"
                                onClick={() =>
                                  handleSaveProduct(product, {
                                    displayOrder: 1,
                                    isFeatured: true,
                                  })
                                }
                                className="mt-4 inline-flex items-center gap-1 rounded-lg border border-[#E4E7E5] bg-[#F8F9F8] px-2.5 py-1.5 text-xs font-semibold text-[#0B0D0C] hover:border-[#00875A] cursor-pointer"
                              >
                                <ArrowUp className="h-3 w-3" />
                                Pin #1
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleSaveProduct(product, { isFeatured: !product.isFeatured })
                                }
                                className={`mt-4 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                  product.isFeatured
                                    ? 'border-[#0B0D0C] bg-[#0B0D0C] text-white'
                                    : 'border-[#E4E7E5] bg-white text-[#525855]'
                                }`}
                              >
                                {product.isFeatured ? 'Featured' : 'Feature'}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleSaveProduct(product, { isPublished: !product.isPublished })
                                }
                                className={`mt-4 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                  product.isPublished
                                    ? 'border-[#00875A] bg-[#00875A] text-white'
                                    : 'border-[#E4E7E5] bg-[#F8F9F8] text-[#525855]'
                                }`}
                              >
                                {product.isPublished ? 'Published' : 'Hidden'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    )}
                  </div>
                )}

                {/* TAB 4: COUPONS */}
                {activeTab === 'coupons' && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-xl sm:text-2xl font-bold text-[#0B0D0C]">
                        Promo &amp; Coupon Codes
                      </h1>
                      <p className="text-xs text-[#525855] mt-1">
                        Customers can apply active coupon codes at checkout. All discounts are enforced server-side.
                      </p>
                    </div>

                    <form
                      onSubmit={handleCreateCoupon}
                      className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-4"
                    >
                      <h2 className="text-base font-semibold text-[#0B0D0C]">Create New Coupon</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            Coupon Code *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. NIVENTA100"
                            value={newCoupon.code}
                            onChange={(e) =>
                              setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3 py-2 text-sm font-mono uppercase focus:border-[#00875A] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            Offer Type
                          </label>
                          <select
                            value={newCoupon.discountType}
                            onChange={(e) =>
                              setNewCoupon({
                                ...newCoupon,
                                discountType: e.target.value as CouponDiscountType,
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] bg-white px-3 py-2 text-sm focus:border-[#00875A] focus:outline-none"
                          >
                            <option value="fixed">Fixed Discount (৳)</option>
                            <option value="percent">Percentage Discount (%)</option>
                            <option value="free_delivery">Free Delivery</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            {newCoupon.discountType === 'percent'
                              ? 'Discount (%)'
                              : newCoupon.discountType === 'fixed'
                              ? 'Discount (৳)'
                              : 'Value (Free Delivery)'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={newCoupon.discountType === 'free_delivery'}
                            value={
                              newCoupon.discountType === 'free_delivery'
                                ? 0
                                : newCoupon.discountValue
                            }
                            onChange={(e) =>
                              setNewCoupon({
                                ...newCoupon,
                                discountValue: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3 py-2 text-sm font-mono disabled:bg-[#F8F9F8] focus:border-[#00875A] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            Min Order Subtotal (৳)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={newCoupon.minOrderAmount}
                            onChange={(e) =>
                              setNewCoupon({
                                ...newCoupon,
                                minOrderAmount: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3 py-2 text-sm font-mono focus:border-[#00875A] focus:outline-none"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={creatingCoupon}
                        className="rounded-lg bg-[#0B0D0C] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#00875A] disabled:opacity-50 cursor-pointer"
                      >
                        {creatingCoupon ? 'Creating...' : 'Create Coupon'}
                      </button>
                    </form>

                    {coupons.length === 0 ? (
                      <div className="rounded-xl border border-[#E4E7E5] bg-white p-10 text-center text-sm text-[#525855]">
                        No coupons created yet. Add your first promo code above.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {coupons.map((coupon) => (
                          <div
                            key={coupon.id}
                            className="rounded-xl border border-[#E4E7E5] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div>
                              <p className="font-mono text-sm font-bold text-[#0B0D0C]">
                                {coupon.code}
                              </p>
                              <p className="text-xs text-[#525855] mt-0.5">
                                {coupon.discountType === 'free_delivery'
                                  ? 'Free Delivery'
                                  : coupon.discountType === 'percent'
                                  ? `${coupon.discountValue}% Off`
                                  : `৳${coupon.discountValue.toLocaleString()} Off`}{' '}
                                · Min Order: ৳{coupon.minOrderAmount.toLocaleString()}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToggleCoupon(coupon)}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                  coupon.isActive
                                    ? 'border-[#00875A] bg-[#00875A] text-white'
                                    : 'border-[#E4E7E5] bg-[#F8F9F8] text-[#525855]'
                                }`}
                              >
                                {coupon.isActive ? 'Active' : 'Paused'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCoupon(coupon)}
                                aria-label="Delete coupon"
                                className="rounded-lg border border-[#E4E7E5] p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 5: SETTINGS (TOPBAR, DELIVERY ON/OFF, SOCIAL LINKS, ORDER BUMP, REVIEWS) */}
                {activeTab === 'settings' && settings && (
                  <form onSubmit={handleSaveSettings} className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h1 className="text-xl sm:text-2xl font-bold text-[#0B0D0C]">
                        Storefront Settings
                      </h1>
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#00875A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#006B47] cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {savingSettings ? 'Saving...' : 'Save Settings'}
                      </button>
                    </div>

                    {/* Topbar Announcement */}
                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-4">
                      <h2 className="text-base font-semibold text-[#0B0D0C]">
                        Top Announcement Bar
                      </h2>
                      <label className="flex items-center gap-2.5 text-sm font-medium text-[#0B0D0C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.announcementEnabled}
                          onChange={(e) =>
                            setSettings({ ...settings, announcementEnabled: e.target.checked })
                          }
                          className="rounded border-[#E4E7E5] text-[#00875A]"
                        />
                        Enable Top Announcement Bar
                      </label>

                      <div>
                        <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                          Announcement Text
                        </label>
                        <input
                          type="text"
                          value={settings.announcementText}
                          onChange={(e) =>
                            setSettings({ ...settings, announcementText: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm focus:border-[#00875A] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                        <label className="flex items-center gap-2.5 text-sm font-medium text-[#0B0D0C] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.announcementMarquee}
                            onChange={(e) =>
                              setSettings({ ...settings, announcementMarquee: e.target.checked })
                            }
                            className="rounded border-[#E4E7E5] text-[#00875A]"
                          />
                          Enable Continuous Marquee Scroll
                        </label>

                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1">
                            Marquee Loop Duration: {settings.announcementSpeedSeconds}s (Lower = Faster)
                          </label>
                          <input
                            type="range"
                            min={10}
                            max={60}
                            value={settings.announcementSpeedSeconds}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                announcementSpeedSeconds: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#00875A]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Delivery Charge ON/OFF & Rates */}
                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-4">
                      <h2 className="text-base font-semibold text-[#0B0D0C]">
                        Delivery Charges &amp; Supplier Dispatch
                      </h2>

                      <label className="flex items-center gap-2.5 text-sm font-semibold text-[#0B0D0C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.deliveryChargeEnabled}
                          onChange={(e) =>
                            setSettings({ ...settings, deliveryChargeEnabled: e.target.checked })
                          }
                          className="rounded border-[#E4E7E5] text-[#00875A]"
                        />
                        Charge Delivery Fee at Checkout (turn OFF for Storewide Free Delivery)
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            Inside Dhaka Charge (৳)
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={!settings.deliveryChargeEnabled}
                            value={settings.deliveryInsideDhaka}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                deliveryInsideDhaka: Number(e.target.value),
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm font-mono tabular-nums disabled:bg-[#F8F9F8] disabled:text-[#525855]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            Outside Dhaka Charge (৳)
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={!settings.deliveryChargeEnabled}
                            value={settings.deliveryOutsideDhaka}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                deliveryOutsideDhaka: Number(e.target.value),
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm font-mono tabular-nums disabled:bg-[#F8F9F8] disabled:text-[#525855]"
                          />
                        </div>
                      </div>

                      <label className="flex items-center gap-2.5 text-sm font-medium text-[#0B0D0C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.autoDispatchSupplier}
                          onChange={(e) =>
                            setSettings({ ...settings, autoDispatchSupplier: e.target.checked })
                          }
                          className="rounded border-[#E4E7E5] text-[#00875A]"
                        />
                        Auto-forward new orders immediately to Business Koro API (keep OFF to review orders in Admin first)
                      </label>

                      <label className="flex items-center gap-2.5 text-sm font-medium text-[#0B0D0C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.showSampleReviews}
                          onChange={(e) =>
                            setSettings({ ...settings, showSampleReviews: e.target.checked })
                          }
                          className="rounded border-[#E4E7E5] text-[#00875A]"
                        />
                        Show Sample Preview Reviews on Homepage (turn OFF before production launch)
                      </label>
                    </div>

                    {/* Social Media Links */}
                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-4">
                      <div className="flex items-center gap-2">
                        <Share2 className="h-4 w-4 text-[#00875A]" />
                        <h2 className="text-base font-semibold text-[#0B0D0C]">
                          Social Media Links (Shown in Footer)
                        </h2>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            Facebook Page URL
                          </label>
                          <input
                            type="text"
                            placeholder="https://facebook.com/niventamart"
                            value={settings.socialLinks?.facebook || ''}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                socialLinks: { ...settings.socialLinks, facebook: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm focus:border-[#00875A] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            Instagram URL
                          </label>
                          <input
                            type="text"
                            placeholder="https://instagram.com/niventamart"
                            value={settings.socialLinks?.instagram || ''}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                socialLinks: { ...settings.socialLinks, instagram: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm focus:border-[#00875A] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            TikTok URL
                          </label>
                          <input
                            type="text"
                            placeholder="https://tiktok.com/@niventamart"
                            value={settings.socialLinks?.tiktok || ''}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                socialLinks: { ...settings.socialLinks, tiktok: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm focus:border-[#00875A] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            YouTube URL
                          </label>
                          <input
                            type="text"
                            placeholder="https://youtube.com/@niventamart"
                            value={settings.socialLinks?.youtube || ''}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                socialLinks: { ...settings.socialLinks, youtube: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm focus:border-[#00875A] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Checkout Order Bump Offer */}
                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-4">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[#00875A]" />
                        <h2 className="text-base font-semibold text-[#0B0D0C]">
                          Checkout Order Bump Offer (Bundle Add-On)
                        </h2>
                      </div>
                      <p className="text-xs text-[#525855]">
                        Show up to 3 add-on products during checkout. When a customer adds one together with their order, the selected reward unlocks automatically.
                      </p>

                      <label className="flex items-center gap-2.5 text-sm font-semibold text-[#0B0D0C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.orderBumpEnabled}
                          onChange={(e) =>
                            setSettings({ ...settings, orderBumpEnabled: e.target.checked })
                          }
                          className="rounded border-[#E4E7E5] text-[#00875A]"
                        />
                        Enable Checkout Order Bump Offer
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="sm:col-span-3">
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            Offer Headline Shown at Checkout
                          </label>
                          <input
                            type="text"
                            value={settings.orderBumpTitle}
                            onChange={(e) =>
                              setSettings({ ...settings, orderBumpTitle: e.target.value })
                            }
                            placeholder="Add one of these items together to unlock ৳100 OFF!"
                            className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm focus:border-[#00875A] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            Reward Type
                          </label>
                          <select
                            value={settings.orderBumpOfferType}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                orderBumpOfferType: e.target.value as OrderBumpOfferType,
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] bg-white px-3.5 py-2.5 text-sm focus:border-[#00875A] focus:outline-none"
                          >
                            <option value="fixed_discount">Discount Amount (৳)</option>
                            <option value="percent_discount">Percentage Discount (%)</option>
                            <option value="free_delivery">Free Delivery</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                            {settings.orderBumpOfferType === 'percent_discount'
                              ? 'Discount (%)'
                              : settings.orderBumpOfferType === 'fixed_discount'
                              ? 'Discount (৳)'
                              : 'Reward (Free Delivery)'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={settings.orderBumpOfferType === 'free_delivery'}
                            value={
                              settings.orderBumpOfferType === 'free_delivery'
                                ? 0
                                : settings.orderBumpDiscountValue
                            }
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                orderBumpDiscountValue: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm font-mono disabled:bg-[#F8F9F8]"
                          />
                        </div>

                        <div className="flex items-end pb-2 text-xs text-[#525855]">
                          Selected: <strong className="ml-1 text-[#0B0D0C]">{settings.orderBumpProductIds.length} / 3</strong>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#0B0D0C] mb-2">
                          Select up to 3 Products to Showcase at Checkout:
                        </p>
                        {products.length === 0 ? (
                          <p className="text-xs text-[#525855]">
                            Sync products from Business Koro first to pick Order Bump items.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                            {products.map((p) => {
                              const selected = settings.orderBumpProductIds.includes(p.id);
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => handleToggleBumpProduct(p.id)}
                                  className={`flex items-center gap-3 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                                    selected
                                      ? 'border-[#00875A] bg-emerald-50/60'
                                      : 'border-[#E4E7E5] bg-white hover:bg-[#F8F9F8]'
                                  }`}
                                >
                                  <img
                                    src={resolveAssetUrl(p.images[0] || '')}
                                    alt={p.name}
                                    className="h-11 w-9 rounded object-cover bg-[#F8F9F8] shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold text-[#0B0D0C] truncate">
                                      {p.name}
                                    </p>
                                    <p className="text-[11px] font-mono text-[#525855]">
                                      ৳{p.sellingPrice.toLocaleString()} · {p.isPublished ? 'Live' : 'Hidden'}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </form>
                )}

                {/* TAB 6: PUSH NOTIFICATIONS & PWA */}
                {activeTab === 'notifications' && (
                  <div className="space-y-6">
                    <h1 className="text-xl sm:text-2xl font-bold text-[#0B0D0C]">
                      Order Push Notifications &amp; Mobile App
                    </h1>

                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h2 className="text-base font-semibold text-[#0B0D0C]">
                            Browser Push Alerts
                          </h2>
                          <p className="text-xs text-[#525855] mt-1">
                            Permission: <strong className="uppercase">{notifPermission}</strong> ·
                            Active Subscribed Devices:{' '}
                            <strong className="font-mono">{pushCount}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {pushSubscribedThisDevice ? (
                            <button
                              type="button"
                              disabled={pushBusy}
                              onClick={handleDisablePush}
                              className="inline-flex items-center gap-2 rounded-lg border border-[#E4E7E5] bg-white px-4 py-2 text-xs font-semibold text-[#0B0D0C] hover:bg-[#F8F9F8] cursor-pointer"
                            >
                              <BellOff className="h-3.5 w-3.5 text-red-600" />
                              Turn Off Notifications
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={pushBusy}
                              onClick={handleEnablePush}
                              className="inline-flex items-center gap-2 rounded-lg bg-[#00875A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006B47] cursor-pointer"
                            >
                              <Bell className="h-3.5 w-3.5" />
                              Enable Order Notifications
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={handleTestPush}
                            className="rounded-lg border border-[#0B0D0C] px-4 py-2 text-xs font-semibold text-[#0B0D0C] hover:bg-[#F8F9F8] cursor-pointer"
                          >
                            Send Test Push
                          </button>
                        </div>
                      </div>

                      {notifPermission === 'denied' && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                          Notifications are currently blocked in your browser. Tap the lock/site-settings icon next to the address bar, set Notifications to <strong>Allow</strong>, and refresh this page.
                        </div>
                      )}

                      <div className="border-t border-[#E4E7E5] pt-4">
                        <p className="text-sm font-semibold text-[#0B0D0C]">
                          Home Screen Installation
                        </p>
                        <p className="text-xs text-[#525855] mt-0.5">
                          On Android Chrome or desktop, stay on <code className="font-mono">/admin</code> and tap your browser&rsquo;s 3-dot menu → <strong>Add to Home screen / Install app</strong> whenever you want standalone access.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 7: DEPLOYMENT & SECRETS GUIDE */}
                {activeTab === 'deployment' && (
                  <div className="space-y-6">
                    <h1 className="text-xl sm:text-2xl font-bold text-[#0B0D0C]">
                      Supabase Edge Functions &amp; Custom Domain Setup
                    </h1>

                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-4 text-sm">
                      <h2 className="text-base font-semibold text-[#0B0D0C]">
                        1. Supabase Edge Function Secrets (Dashboard Only)
                      </h2>
                      <p className="text-xs text-[#525855]">
                        Public Supabase connection settings are already configured for <code className="font-mono text-[#0B0D0C]">niventamart.xyz</code>. Add only your private server keys inside <strong>Supabase Dashboard → Edge Functions → Secrets</strong>:
                      </p>
                      <div className="rounded-lg border border-[#E4E7E5] bg-[#F8F9F8] p-4 space-y-2 text-xs">
                        <ul className="space-y-1 font-mono text-[#0B0D0C]">
                          <li>BUSINESS_KORO_API_KEY</li>
                          <li>BUSINESS_KORO_DOMAIN=niventamart.xyz (optional)</li>
                          <li>VAPID_PUBLIC_KEY &amp; VAPID_PRIVATE_KEY (optional for Push Alerts)</li>
                          <li>VAPID_SUBJECT=mailto:admin@niventamart.xyz</li>
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-3 text-xs text-[#525855]">
                      <h2 className="text-base font-semibold text-[#0B0D0C]">
                        2. Custom Domain DNS (niventamart.xyz)
                      </h2>
                      <p>
                        Your repo includes <code className="font-mono text-[#0B0D0C]">public/CNAME</code> and{' '}
                        <code className="font-mono text-[#0B0D0C]">.github/workflows/deploy.yml</code>. In your domain registrar DNS panel, point <code className="font-mono text-[#0B0D0C]">@</code> to GitHub Pages A records:
                      </p>
                      <p className="font-mono text-[#0B0D0C]">
                        185.199.108.153 · 185.199.109.153 · 185.199.110.153 · 185.199.111.153
                      </p>
                      <p>
                        Then add a <code className="font-mono text-[#0B0D0C]">CNAME</code> record for <code className="font-mono text-[#0B0D0C]">www</code> pointing to <code className="font-mono text-[#0B0D0C]">&lt;your-github-username&gt;.github.io</code> and enable <strong>Enforce HTTPS</strong> in GitHub Repository Settings → Pages.
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-3 text-xs text-[#525855]">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base font-semibold text-[#0B0D0C]">
                            3. Live Sitemap for Google Search Console
                          </h2>
                          <p className="mt-1">
                            Your storefront automatically exposes{' '}
                            <a
                              href="/sitemap.xml"
                              target="_blank"
                              rel="noreferrer"
                              className="font-mono text-[#00875A] underline"
                            >
                              https://www.niventamart.xyz/sitemap.xml
                            </a>{' '}
                            and refreshes it on every build. You can also download an up-to-date copy of all currently published products below.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const origin = 'https://www.niventamart.xyz';
                            const today = new Date().toISOString().slice(0, 10);
                            const escapeXml = (s: string) =>
                              s
                                .replace(/&/g, '&amp;')
                                .replace(/</g, '&lt;')
                                .replace(/>/g, '&gt;')
                                .replace(/"/g, '&quot;')
                                .replace(/'/g, '&apos;');
                            const liveProducts = products.filter((p) => p.isPublished && p.slug);
                            const cats = Array.from(
                              new Set(liveProducts.map((p) => p.category.trim()).filter(Boolean))
                            );
                            const urls = [
                              { loc: `${origin}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
                              { loc: `${origin}/shop`, lastmod: today, changefreq: 'daily', priority: '0.9' },
                              { loc: `${origin}/categories`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
                              { loc: `${origin}/track-order`, lastmod: today, changefreq: 'monthly', priority: '0.5' },
                              ...cats.map((c) => ({
                                loc: `${origin}/shop?category=${encodeURIComponent(c)}`,
                                lastmod: today,
                                changefreq: 'weekly',
                                priority: '0.8',
                              })),
                              ...liveProducts.map((p) => ({
                                loc: `${origin}/product/${encodeURIComponent(p.slug)}`,
                                lastmod: today,
                                changefreq: 'weekly',
                                priority: '0.8',
                              })),
                            ];
                            const xml =
                              '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                              urls
                                .map(
                                  (u) =>
                                    `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
                                )
                                .join('\n') +
                              '\n</urlset>\n';
                            const blob = new Blob([xml], { type: 'application/xml' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'sitemap.xml';
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#0B0D0C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00875A] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download sitemap.xml ({products.filter((p) => p.isPublished).length} products)
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </>
  );
};
