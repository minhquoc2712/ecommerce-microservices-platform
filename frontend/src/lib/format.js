export const money = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(n ?? 0));

export const dateText = (d) =>
  d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '';

export const idOf = (o) => o?.id ?? o?._id;

// API có thể trả items hoặc data (báo cáo ghi data/pagination, YAML ghi items)
export const listOf = (res) => res?.items ?? res?.data ?? [];

export const minPrice = (p) => {
  if (p.minPrice != null) return p.minPrice;
  if (p.priceFrom != null) return p.priceFrom;
  const prices = (p.variants ?? []).map((v) => Number(v.price)).filter((x) => !Number.isNaN(x));
  return prices.length ? Math.min(...prices) : null;
};

export const totalStock = (p) =>
  p.totalStock ?? p.stock ?? (p.variants ?? []).reduce((s, v) => s + Number(v.stock ?? 0), 0);

export const thumb = (p) => p.thumbnail ?? p.images?.[0] ?? p.imageUrl ?? '';
