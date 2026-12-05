import { mediaUrl } from './media';
import { formatPrice } from './pricing';
import { locale } from './preferences';

/**
 * Safely extract a numeric USD amount from either a number/string or a Money object ({ amount, currency }).
 */
export const amountOf = (v) => {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'object') {
    const raw = v.amount ?? v.$numberDecimal ?? 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  const parsed = Number(v);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const money = (n) =>
  formatPrice(amountOf(n));

export const dateText = (d) =>
  d
    ? new Date(d).toLocaleDateString(locale(), {
        year: 'numeric',
        month: 'long',
        day: '2-digit',
      })
    : '';

export const idOf = (o) => o?.id ?? o?._id;

export const listOf = (res) => res?.items ?? res?.data ?? [];

export const minPrice = (p) => {
  if (!p) return null;
  if (p.minPrice != null) return amountOf(p.minPrice);
  if (p.priceFrom != null) return amountOf(p.priceFrom);
  const prices = (p.variants ?? [])
    .map((v) => amountOf(v.price))
    .filter((x) => Number.isFinite(x) && x > 0);
  return prices.length ? Math.min(...prices) : null;
};

export const maxPrice = (p) => {
  if (!p) return null;
  if (p.maxPrice != null) return amountOf(p.maxPrice);
  const prices = (p.variants ?? [])
    .map((v) => amountOf(v.price))
    .filter((x) => Number.isFinite(x) && x > 0);
  return prices.length ? Math.max(...prices) : null;
};

export const isProductInStock = (p) => {
  if (typeof p?.inStock === 'boolean') return p.inStock;
  return totalStock(p) > 0;
};

export const totalStock = (p) =>
  p?.totalStock ??
  p?.stock ??
  (p?.variants ?? []).reduce((s, v) => s + Number(v.stock ?? 0), 0);

export const thumb = (p) => mediaUrl(p?.thumbnail ?? p?.imageUrl ?? p?.images?.[0]) ?? '';

export const shortOrderCode = (order) => {
  if (order?.orderNumber) return order.orderNumber;
  const raw = String(idOf(order) ?? '');
  return raw ? `#${raw.slice(-6).toUpperCase()}` : '#ORDER';
};
