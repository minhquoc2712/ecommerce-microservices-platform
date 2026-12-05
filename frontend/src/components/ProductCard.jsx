import { mediaUrl } from '../lib/media'
import { useTranslation } from '../lib/preferences';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { idOf, isProductInStock, maxPrice, minPrice, money, thumb } from '../lib/format';

const COLOR_DOT_MAP = {
  black: '#18181b',
  white: '#f8fafc',
  red: '#ef4444',
  crimson: '#dc2626',
  wine: '#991b1b',
  pink: '#f472b6',
  sakura: '#f9a8d4',
  blue: '#2563eb',
  sky: '#38bdf8',
  silver: '#cbd5e1',
  gray: '#64748b',
  grey: '#64748b',
  ash: '#94a3b8',
  gold: '#eab308',
  orange: '#f97316',
  daidai: '#ea580c',
  green: '#16a34a',
  matcha: '#4d7c0f',
  brown: '#78350f',
  noctua: '#92400e',
  lilac: '#c084fc',
  purple: '#9333ea',
  carbon: '#27272a',
  zinc: '#a1a1aa',
};

function resolveDotColor(label = '') {
  const lower = String(label).toLowerCase();
  for (const [key, hex] of Object.entries(COLOR_DOT_MAP)) {
    if (lower.includes(key)) return hex;
  }
  return '#6366f1';
}

export default function ProductCard({ product }) {
  const t = useTranslation();
  const [imgFailed, setImgFailed] = useState(false);
  const [hovered, setHovered] = useState(false);

  const out = !isProductInStock(product);
  const lowPrice = minPrice(product);
  const highPrice = maxPrice(product);
  const hasPriceSpread =
    lowPrice != null && highPrice != null && Math.abs(highPrice - lowPrice) >= 0.01;

  const images = Array.isArray(product?.images) ? product.images : [];
  const primaryImg = thumb(product);
  const secondaryImg = images.length > 1 ? images[1] : primaryImg;
  const activeImg = hovered && secondaryImg ? secondaryImg : primaryImg;

  const rating = typeof product?.rating === 'number' ? product.rating.toFixed(1) : null;
  const variantSummaries = Array.isArray(product?.variantSummaries)
    ? product.variantSummaries
    : [];
  const colors = new Map();
  for (const variant of variantSummaries) {
    const key = variant.label.trim().toLowerCase();
    if (!colors.has(key) || variant.inStock) colors.set(key, variant);
  }
  const outOfStockCount = Number(product?.outOfStockVariantsCount ?? 0);

  return (
    <Link
      to={`/products/${idOf(product)}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group flex h-full flex-col rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-slate-200/80 transition duration-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-[#5532f0]/40 focus-visible:outline-2 focus-visible:outline-[#5532f0]"
    >
      {/* Studio Square Image Box (Phong Cach Xanh clean white pad) */}
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-50/70 p-3">
        {out && (
          <span className="absolute top-2 right-2 z-10 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-semibold text-white">
            {t("Sold Out")}
          </span>
        )}

        {activeImg && !imgFailed ? (
          <img
            src={mediaUrl(activeImg)}
            alt={product.name}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded-lg bg-gradient-to-br from-indigo-50 to-purple-100 text-xs font-semibold text-indigo-400">
            {t("ecomut gear")}
          </div>
        )}
      </div>

      {/* Brand + Name + 2-Line Spec Subtitle */}
      <div className="mt-3 flex flex-1 flex-col">
        {product?.brand && (
          <span className="text-[11px] font-semibold tracking-wider text-[#5532f0] uppercase">
            {product.brand}
          </span>
        )}

        <h3 className="mt-0.5 line-clamp-1 text-[15px] font-bold text-slate-900 transition group-hover:text-[#5532f0]">
          {product.name}
        </h3>

        <p className="mt-1 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-slate-500">
          {t(product.subtitle || product.category)}
        </p>

        {/* Price + Star Rating Row */}
        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <span className="text-[15px] font-extrabold text-slate-900">
            {lowPrice != null ? (
              <>
                {hasPriceSpread && (
                  <span className="mr-1 text-xs font-medium text-slate-500">{t("From")}</span>
                )}
                {money(lowPrice)}
              </>
            ) : (
              '—'
            )}
          </span>

          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-700">
            <span>{rating ?? t('No reviews yet')}</span>
            <span className="text-amber-400" aria-hidden="true">
              {rating ? '★' : ''}
            </span>
          </span>
        </div>

        {/* Variant Swatch Chips + Out-of-Stock Indicator (Phong Cach Xanh signature row) */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-1">
          {Array.from(colors.values()).slice(0, 3).map((v, idx) => {
            const dotHex = resolveDotColor(v.color || v.label);
            const isWhite = dotHex === '#f8fafc';
            return (
              <span
                key={v.id || idx}
                title={`${v.label}${v.inStock ? '' : ' (Out of stock)'}`}
                className={`inline-flex max-w-[110px] items-center gap-1.5 truncate rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                  idx === 0
                    ? 'border-[#5532f0]/60 bg-indigo-50/40 text-slate-800'
                    : 'border-slate-200 bg-white text-slate-600'
                } ${!v.inStock ? 'opacity-55 line-through' : ''}`}
              >
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    isWhite ? 'ring-1 ring-slate-300' : ''
                  }`}
                  style={{ backgroundColor: dotHex }}
                />
                <span className="truncate">{v.label}</span>
              </span>
            );
          })}

          {out ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 ring-1 ring-rose-200/70">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              {t("Out of stock")}
            </span>
          ) : (
            outOfStockCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                {outOfStockCount} {outOfStockCount === 1 ? t('option') : t('options')} {t("out")}
              </span>
            )
          )}
        </div>
      </div>
    </Link>
  );
}
