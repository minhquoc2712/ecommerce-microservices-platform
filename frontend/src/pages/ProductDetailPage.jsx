import { mediaUrl } from '../lib/media'
import { ProductReviews } from '../components/Reviews';
import { useTranslation } from '../lib/preferences';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getProduct, listProducts } from '../api/shop';
import ProductCard from '../components/ProductCard';
import { useAuth } from '../context/useAuth';
import { useCart } from '../context/useCart';
import { idOf, listOf, money } from '../lib/format';

const SPEC_LABELS = {
  connection: 'Connectivity',
  sensorOrSwitch: 'Sensor / Switch / Hardware',
  pollingRate: 'Polling Rate / Panel',
  weightOrSize: 'Weight & Dimensions',
  warranty: 'Official Warranty',
};

export default function ProductDetailPage() {
  const t = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const { isAuthenticated, isAdmin } = useAuth();
  const { add } = useCart();

  const [fetched, setFetched] = useState({ id: null, product: null, related: [], error: '' });
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [imgSelection, setImgSelection] = useState({ productId: null, index: 0 });
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let alive = true;
    getProduct(id)
      .then((p) => {
        if (!alive) return;
        const prod = p?.product ?? p;
        const firstAvailable =
          (prod?.variants ?? []).find((v) => v.stock > 0) ?? prod?.variants?.[0];
        setSelectedVariantId(idOf(firstAvailable) ?? null);
        setQty(1);
        setMsg(null);
        setFetched({ id, product: prod, related: [], error: '' });

        if (prod?.category) {
          listProducts({ category: prod.category, sort: 'featured', page: 1, limit: 5 })
            .then((relRes) => {
              if (!alive) return;
              const others = listOf(relRes)
                .filter((item) => idOf(item) !== idOf(prod))
                .slice(0, 4);
              setFetched((prev) => (prev.id === id ? { ...prev, related: others } : prev));
            })
            .catch(() => {});
        }
      })
      .catch((e) => {
        if (!alive) return;
        setFetched({
          id,
          product: null,
          related: [],
          error:
            e?.status === 404
              ? 'This product is no longer available.'
              : e?.message || 'Error loading product.',
        });
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const loading = fetched.id !== id;
  const product = loading ? null : fetched.product;
  const error = loading ? '' : fetched.error;
  const activeImgIndex = imgSelection.productId === id ? imgSelection.index : 0;

  const variant = useMemo(() => {
    const list = product?.variants ?? [];
    return list.find((v) => idOf(v) === selectedVariantId) ?? list[0] ?? null;
  }, [product, selectedVariantId]);

  const activeVariantId = idOf(variant);
  const stock = Number(variant?.stock ?? 0);

  const selectVariant = (nextId) => {
    setSelectedVariantId(nextId);
    setQty(1);
    setMsg(null);
  };

  const labelOf = (v) => {
    const vals = v?.attributes ? Object.values(v.attributes).filter(Boolean) : [];
    return vals.length > 0 ? vals.join(' · ') : v.sku;
  };

  const onAdd = async () => {
    if (!isAuthenticated) {
      nav('/login', { state: { from: `/products/${id}` } });
      return;
    }
    if (isAdmin) {
      setMsg({ type: 'err', text: 'Admin accounts cannot place customer orders. Please switch to a Customer account.' });
      return;
    }
    if (!activeVariantId) return;
    setAdding(true);
    setMsg(null);
    try {
      await add(activeVariantId, qty);
      setMsg({ type: 'ok', text: qty > 1 ? 'Added {count} items to your cart.' : 'Added {count} item to your cart.', count: qty });
    } catch (e) {
      setMsg({
        type: 'err',
        text:
          e?.code === 'INSUFFICIENT_STOCK'
            ? `Stock limit reached. Maximum available: ${stock}.`
            : e?.message || 'Could not add item to cart.',
      });
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <p className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
        {t("Loading product specifications…")}
      </p>
    );
  }

  if (error || !product) {
    return (
      <div role="alert" className="mx-auto max-w-2xl px-4 py-12 text-center">
        <p className="text-base font-medium text-rose-700">{t(error || 'Product not found.')}</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-[#5532f0] underline">
          {t("← Back to catalog")}
        </Link>
      </div>
    );
  }

  const images = Array.isArray(product.images) ? product.images : [];
  const mainImage = images[activeImgIndex] || images[0] || '';
  const specEntries = Object.entries(product.specs || {}).filter(([, val]) => Boolean(val));
  const rating = typeof product.rating === 'number' ? product.rating.toFixed(1) : null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-7">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500">
        <Link to="/" className="hover:text-[#5532f0] hover:underline">
          {t("Home")}
        </Link>
        <span>/</span>
        <Link
          to={`/?category=${encodeURIComponent(product.category)}`}
          className="hover:text-[#5532f0] hover:underline"
        >
          {t(product.category)}
        </Link>
        {product.brand && (
          <>
            <span>/</span>
            <Link
              to={`/?brand=${encodeURIComponent(product.brand)}`}
              className="hover:text-[#5532f0] hover:underline"
            >
              {product.brand}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="font-semibold text-slate-800">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.05fr_1fr]">
        {/* Left: Multi-Angle Studio Gallery */}
        <div>
          <div className="relative aspect-square overflow-hidden rounded-3xl bg-white p-6 shadow-2xs ring-1 ring-slate-200/80">
            {mainImage ? (
              <img
                src={mediaUrl(mainImage)}
                alt={product.name}
                className="h-full w-full object-contain transition duration-300"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-indigo-50 text-indigo-400">
                {t("ecomut gear")}
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3.5 grid grid-cols-4 gap-3 sm:grid-cols-5">
              {images.map((url, idx) => {
                const selected = idx === activeImgIndex;
                return (
                  <button
                    key={url + idx}
                    type="button"
                    onClick={() => setImgSelection({ productId: id, index: idx })}
                    aria-label={t('View angle {count}', { count: idx + 1 })}
                    className={`aspect-square cursor-pointer overflow-hidden rounded-2xl bg-white p-2 transition ${
                      selected
                        ? 'ring-2 ring-[#5532f0] shadow-xs'
                        : 'ring-1 ring-slate-200/80 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={mediaUrl(url)} alt="" className="h-full w-full object-contain" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Product Info, Variant Picker, Stock Status & Specs */}
        <div className="rounded-3xl bg-white p-6 shadow-2xs ring-1 ring-slate-200/80 sm:p-8">
          <div className="flex flex-wrap items-center gap-2.5">
            {product.brand && (
              <Link
                to={`/?brand=${encodeURIComponent(product.brand)}`}
                className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold tracking-wide text-[#5532f0] uppercase hover:bg-indigo-100"
              >
                {product.brand}
              </Link>
            )}

            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
              <a href="#reviews">{rating ? `${rating} ★ (${product.reviewCount})` : t('No reviews yet')}</a>
            </span>

            {variant?.sku && (
              <span className="ml-auto font-mono text-xs text-slate-400">{t("SKU:")} {variant.sku}</span>
            )}
          </div>

          <h1 className="mt-3 text-2xl font-extrabold text-slate-950 sm:text-3xl">
            {product.name}
          </h1>

          {product.subtitle && (
            <p className="mt-1.5 text-sm font-medium text-slate-500">{t(product.subtitle)}</p>
          )}

          <div className="mt-4 flex items-baseline gap-3 border-y border-slate-100 py-4">
            <span className="text-3xl font-extrabold text-[#5532f0]">
              {variant ? money(variant.price) : '—'}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                stock > 0
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                  : 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/70'
              }`}
            >
              {stock > 0 ? t('In Stock ({count} ready to ship)', { count: stock }) : t('Out of Stock')}
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">{t(product.description)}</p>

          {/* Variant Selector Pills */}
          <fieldset className="mt-6">
            <legend className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              {t("Select Edition / Option")}
            </legend>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {(product.variants ?? []).map((v) => {
                const vid = idOf(v);
                const active = vid === activeVariantId;
                const vInStock = Number(v.stock ?? 0) > 0;
                return (
                  <button
                    key={vid}
                    type="button"
                    onClick={() => selectVariant(vid)}
                    aria-pressed={active}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                      active
                        ? 'border-[#5532f0] bg-[#5532f0] text-white shadow-xs'
                        : vInStock
                          ? 'border-slate-200 bg-white text-slate-800 hover:border-[#5532f0]'
                          : 'border-dashed border-slate-300 bg-slate-50 text-slate-400 hover:border-rose-300'
                    }`}
                  >
                    <span>{labelOf(v)}</span>
                    {!vInStock && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-600'
                        }`}
                      >
                        {t("Sold out")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {stock > 0 ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-slate-800">{t("Quantity")}</span>
                <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
                  <button
                    type="button"
                    aria-label={t("Decrease quantity")}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="h-8 w-8 cursor-pointer rounded-lg bg-white text-base font-bold text-slate-800 shadow-2xs hover:text-[#5532f0]"
                  >
                    −
                  </button>
                  <span className="w-10 text-center text-sm font-extrabold text-slate-950">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label={t("Increase quantity")}
                    onClick={() => setQty((q) => Math.min(stock, q + 1))}
                    className="h-8 w-8 cursor-pointer rounded-lg bg-white text-base font-bold text-slate-800 shadow-2xs hover:text-[#5532f0]"
                  >
                    +
                  </button>
                </div>
                <span className="text-xs text-slate-400">{t("Max")} {stock} {t("units")}</span>
              </div>

              <button
                type="button"
                disabled={adding}
                onClick={onAdd}
                className="w-full cursor-pointer rounded-2xl bg-[#5532f0] py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#4624e0] disabled:opacity-60"
              >
                {adding ? t('Adding to Cart…') : t('Add to Cart · {amount}', { amount: money(variant.price) })}
              </button>

              {!isAuthenticated && (
                <p className="text-xs text-slate-500">
                  {t("Sign in required to reserve cart items — clicking Add to Cart redirects to Log in.")}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs font-semibold text-rose-700">
                {t("This edition is currently out of stock. Select another available colorway above or check back soon.")}
              </div>
              <button
                type="button"
                disabled
                className="w-full cursor-not-allowed rounded-2xl bg-slate-200 py-3.5 text-sm font-bold text-slate-500"
              >
                {t("Out of Stock")}
              </button>
            </div>
          )}

          {msg && (
            <div
              role="status"
              className={`mt-4 flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold ${
                msg.type === 'ok'
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <span>{t(msg.text, { count: msg.count })}</span>
              {msg.type === 'ok' && (
                <Link to="/cart" className="ml-3 font-bold text-[#5532f0] underline">
                  {t("View Cart →")}
                </Link>
              )}
            </div>
          )}

          {/* Technical Specifications Table */}
          {specEntries.length > 0 && (
            <div className="mt-7 border-t border-slate-100 pt-6">
              <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                {t("Technical Specifications")}
              </h2>
              <dl className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-slate-50/60 text-xs">
                {product.brand && (
                  <div className="grid grid-cols-[140px_1fr] gap-3 px-4 py-2.5">
                    <dt className="font-semibold text-slate-500">{t("Brand")}</dt>
                    <dd className="font-bold text-slate-900">{product.brand}</dd>
                  </div>
                )}
                {specEntries.map(([k, val]) => (
                  <div key={k} className="grid grid-cols-[140px_1fr] gap-3 px-4 py-2.5">
                    <dt className="font-semibold text-slate-500">{t(SPEC_LABELS[k] || k)}</dt>
                    <dd className="font-medium text-slate-800">{String(val)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Related Products in Same Category */}
      <ProductReviews key={id} product={product} />
      {fetched.related.length > 0 && (
        <div className="mt-12">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              {t("More in")} {t(product.category)}
            </h2>
            <Link
              to={`/?category=${encodeURIComponent(product.category)}`}
              className="text-xs font-bold text-[#5532f0] hover:underline"
            >
              {t("See all")} {t(product.category)} →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
            {fetched.related.map((item) => (
              <ProductCard key={idOf(item)} product={item} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
