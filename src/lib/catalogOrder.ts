import type { Product } from '../types/store';

const FASHION_KEYWORDS_RE =
  /\b(fashion|apparel|clothing|hoodie|hoodies|t-shirt|tshirt|t-shirts|tee|tees|shirt|shirts|polo|jacket|jackets|panjabi|punjabi|pant|pants|trouser|trousers|jogger|joggers|jeans|denim|jersey|sweater|sweatshirt|kurti|saree|kamiz|three[- ]piece|combo|combos|wear|garment|outfit|dropshoulder|drop\s*shoulder|oversized|fleece|gsm)\b/i;

export function isFashionProduct(product: Pick<Product, 'category' | 'name'>): boolean {
  const haystack = `${product.category || ''} ${product.name || ''}`;
  return FASHION_KEYWORDS_RE.test(haystack);
}

export function sortStorefrontProducts<T extends Product>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const orderDiff = (a.displayOrder ?? 100) - (b.displayOrder ?? 100);
    if (orderDiff !== 0) return orderDiff;

    const aFashion = isFashionProduct(a) ? 0 : 1;
    const bFashion = isFashionProduct(b) ? 0 : 1;
    if (aFashion !== bFashion) return aFashion - bFashion;

    if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}
