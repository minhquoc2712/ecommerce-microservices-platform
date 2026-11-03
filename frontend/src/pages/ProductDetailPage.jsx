import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getProduct } from '../api/shop';
import { useAuth } from '../context/useAuth';
import { useCart } from '../context/useCart';
import { idOf, money } from '../lib/format';

export default function ProductDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { isAuthenticated } = useAuth();
  const { add } = useCart();

  const [fetched, setFetched] = useState({ id: null, product: null, error: '' });
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let alive = true;
    getProduct(id)
      .then((p) => {
        if (!alive) return;
        const prod = p?.product ?? p;
        const firstAvailable = (prod?.variants ?? []).find((v) => v.stock > 0) ?? prod?.variants?.[0];
        setSelectedVariantId(idOf(firstAvailable) ?? null);
        setQty(1);
        setMsg(null);
        setFetched({ id, product: prod, error: '' });
      })
      .catch((e) => {
        if (!alive) return;
        setFetched({
          id,
          product: null,
          error: e?.status === 404 ? 'This product is no longer available.' : e?.message || 'Error loading product.',
        });
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const loading = fetched.id !== id;
  const product = loading ? null : fetched.product;
  const error = loading ? '' : fetched.error;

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

  const optionGroupLabel = useMemo(() => {
    const firstAttrs = product?.variants?.[0]?.attributes;
    if (firstAttrs && Object.keys(firstAttrs).length === 1) {
      const key = Object.keys(firstAttrs)[0];
      return key.charAt(0).toUpperCase() + key.slice(1);
    }
    return 'Options';
  }, [product]);

  const labelOf = (v) => {
    const vals = v?.attributes ? Object.values(v.attributes).filter(Boolean) : [];
    return vals.length > 0 ? vals.join(' / ') : v.sku;
  };

  const onAdd = async () => {
    if (!isAuthenticated) {
      nav('/login', { state: { from: `/products/${id}` } });
      return;
    }
    if (!activeVariantId) return;
    setAdding(true);
    setMsg(null);
    try {
      await add(activeVariantId, qty);
      setMsg({ type: 'ok', text: `Added ${qty} item${qty > 1 ? 's' : ''} to your cart.` });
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
    return <p className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-500">Loading product details…</p>;
  }

  if (error || !product) {
    return (
      <div role="alert" className="mx-auto max-w-2xl px-4 py-12 text-center">
        <p className="text-base font-medium text-rose-700">{error || 'Product not found.'}</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-[#5532f0] underline">
          ← Back to catalog
        </Link>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-7">
      {/* Breadcrumb (Mockup Pages 5 & 6) */}
      <nav className="text-sm text-slate-500">
        <Link to="/" className="hover:text-[#5532f0] hover:underline">
          Home
        </Link>{' '}
        &gt;{' '}
        <Link to={`/?category=${encodeURIComponent(product.category)}`} className="hover:text-[#5532f0] hover:underline">
          {product.category}
        </Link>{' '}
        &gt; <span className="text-slate-700">{product.name}</span>
      </nav>

      <div className="mt-5 grid gap-10 md:grid-cols-2">
        <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80">
          {product.images?.[0] ? (
            <img src={product.images[0]} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-indigo-50 text-indigo-400">
              ecomut
            </div>
          )}
        </div>

        <div>
          <h1 className="text-3xl font-bold text-slate-950">{product.name}</h1>
          <p className="mt-2.5 text-2xl font-bold text-[#5532f0]">
            {variant ? money(variant.price) : '—'}
          </p>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">{product.description}</p>

          <fieldset className="mt-6">
            <legend className="text-sm font-semibold text-slate-900">{optionGroupLabel}</legend>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {(product.variants ?? []).map((v) => {
                const vid = idOf(v);
                const active = vid === activeVariantId;
                return (
                  <button
                    key={vid}
                    type="button"
                    onClick={() => selectVariant(vid)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-xl border px-4 py-2 text-sm font-medium transition ${
                      active
                        ? 'border-[#5532f0] bg-[#5532f0] text-white shadow-xs'
                        : 'border-[#5532f0]/40 bg-white text-[#281b78] hover:border-[#5532f0]'
                    }`}
                  >
                    {labelOf(v)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {stock > 0 ? (
            <>
              <div className="mt-5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800">
                In stock: {stock} available
              </div>

              <div className="mt-5 flex items-center gap-3">
                <span className="text-sm font-medium text-slate-800">Quantity</span>
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="h-9 w-9 cursor-pointer rounded-xl border border-[#5532f0]/40 bg-white text-base font-medium text-[#281b78] hover:border-[#5532f0]"
                >
                  −
                </button>
                <span className="w-7 text-center text-sm font-semibold text-slate-950">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => Math.min(stock, q + 1))}
                  className="h-9 w-9 cursor-pointer rounded-xl border border-[#5532f0]/40 bg-white text-base font-medium text-[#281b78] hover:border-[#5532f0]"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={adding}
                onClick={onAdd}
                className="mt-5 w-full cursor-pointer rounded-xl bg-[#5532f0] py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4624e0] disabled:opacity-60"
              >
                {adding ? 'Adding…' : 'Add to Cart'}
              </button>

              <p className="mt-2.5 text-xs text-slate-500">
                Max {stock} (available stock). {!isAuthenticated && 'Guests are redirected to Log in.'}
              </p>
            </>
          ) : (
            <>
              <div className="mt-5 rounded-xl border border-rose-300 bg-white px-4 py-3 text-sm font-medium text-rose-700">
                Out of stock
              </div>
              <button
                type="button"
                disabled
                className="mt-4 w-full cursor-not-allowed rounded-xl bg-slate-200 py-3 text-sm font-semibold text-slate-500"
              >
                Out of Stock
              </button>
              <p className="mt-2.5 text-xs text-slate-500">
                Selected option is unavailable: stock status is shown and Add to Cart is disabled.
              </p>
            </>
          )}

          {msg && (
            <div
              role="status"
              className={`mt-4 flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium ${
                msg.type === 'ok'
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <span>{msg.text}</span>
              {msg.type === 'ok' && (
                <Link to="/cart" className="ml-3 font-semibold text-[#5532f0] underline">
                  View Cart →
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
