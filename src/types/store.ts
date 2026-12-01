export interface ProductVariant {
  color: string | null;
  size: string | null;
  inStock: boolean;
}

export interface Product {
  id: string;
  supplierProductId: string | null;
  slug: string;
  name: string;
  category: string;
  description: string;
  images: string[];
  sellingPrice: number;
  compareAtPrice?: number | null;
  inStock: boolean;
  variants: ProductVariant[];
  isPublished: boolean;
  isFeatured: boolean;
  displayOrder: number;
  lastSyncedAt?: string | null;
}

export interface AdminProduct extends Product {
  costPrice: number;
  packagingCost: number;
  suggestedPrice: number;
  minPriceCustomerPaysDelivery: number;
  minPriceResellerInsideDhaka: number;
  minPriceResellerOutsideDhaka: number;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  targetUrl: string;
  sortOrder: number;
  isActive: boolean;
  showOverlayText: boolean;
}

export interface SocialLinks {
  facebook: string;
  instagram: string;
  tiktok: string;
  youtube: string;
}

export type OrderBumpOfferType = 'fixed_discount' | 'percent_discount' | 'free_delivery';

export type CouponDiscountType = 'fixed' | 'percent' | 'free_delivery';

export interface Coupon {
  id: string;
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderAmount: number;
  isActive: boolean;
  expiresAt?: string | null;
  createdAt?: string;
}

export interface SiteSettings {
  storeName: string;
  supportEmail: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementMarquee: boolean;
  announcementSpeedSeconds: number;
  deliveryInsideDhaka: number;
  deliveryOutsideDhaka: number;
  deliveryChargeEnabled: boolean;
  deliveryChargePaidByCustomer: boolean;
  socialLinks: SocialLinks;
  orderBumpEnabled: boolean;
  orderBumpTitle: string;
  orderBumpOfferType: OrderBumpOfferType;
  orderBumpDiscountValue: number;
  orderBumpProductIds: string[];
  showSampleReviews: boolean;
  autoDispatchSupplier: boolean;
}

export interface CustomerReview {
  id: string;
  authorName: string;
  location: string;
  productTitle: string;
  rating: number;
  reviewText: string;
  isSample: boolean;
  isPublished: boolean;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  unitPrice: number;
  selectedColor: string | null;
  selectedSize: string | null;
  quantity: number;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItemRecord {
  productId: string | null;
  supplierProductId?: string | null;
  productName: string;
  selectedColor: string | null;
  selectedSize: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerDivision: string;
  customerDistrict: string;
  customerArea: string;
  customerAddress: string;
  customerNote: string;
  deliveryZone: 'inside_dhaka' | 'outside_dhaka';
  subtotal: number;
  deliveryCharge: number;
  couponCode?: string | null;
  couponDiscount?: number;
  orderBumpApplied?: boolean;
  orderBumpDiscount?: number;
  discountTotal?: number;
  totalAmount: number;
  status: OrderStatus;
  supplierSyncStatus: string;
  supplierOrderIds: string[];
  supplierLastResponse?: unknown;
  pushNotifiedAt?: string | null;
  createdAt: string;
  items: OrderItemRecord[];
}
