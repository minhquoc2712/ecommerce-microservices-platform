import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getProduct } from '../api/shop';
import { getToken } from '../api/client';
import { useCart } from '../context/CartContext';
import { idOf, money } from '../lib/format';

// UC3 – S2 (còn hàng) / S3 (hết hàng); chọn variant thì giá và stock đổi theo
export default function ProductDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { add } = useCart();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [variantId, setVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    getProduct(id)
      .then((p) => {
        const prod = p.product ?? p;
        setProduct(prod);
        const first = (prod.variants ?? []).find((v) => v.stock > 0) ?? prod.variants?.[0];
        setVariantId(idOf(first) ?? null);
      })
      .catch((e) => setError(e.status === 404 ? 'This product is no longer available.' : e.message));
  }, [id]);

  const variant = useMemo(
    () => (product?.variants ?? []).find((v) => idOf(v) === variantId),
    [product, variantId]
  );
  const stock = Number(variant?.stock ?? 0);

  useEffect(() => { setQty(1); setMsg(''); }, [variantId]);

  const label = (v) => (v.attributes ? Object.values(v.attributes).join(' / ') : v.sku);

  const onAdd = async () => {
    if (!getToken()) return nav('/login', { state: { from: `/products/${id}` } });
    try {
      await add(variantId, qty);
      setMsg('Added to cart');
    } catch (e) {
      setMsg(e.code === 'INSUFFICIENT_STOCK' ? `Stock limit reached. Max available: ${stock}` : e.message);
    }
  };

  if (error) return <p role="alert" className="p-8 text-center text-rose-700">{error} <Link to="/" className="underline">Back to catalog</Link></p>;
  if (!product) return <p className="p-8 text-slate-500">Loading…</p>;

  return (
    <section className="mx-auto max-w-5xl px-4 py-6">
      <nav className="text-sm text-slate-500"><Link to="/" className="hover:underline">Home</Link> / {product.category} / {product.name}</nav>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-xl bg-slate-100">
          {product.images?.[0] && <img src={product.images[0]} alt={product.name} className="h-full w-full object-cover" />}
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{product.name}</h1>
          <p className="mt-2 text-xl font-semibold text-indigo-600">{variant ? money(variant.price) : '—'}</p>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">{product.description}</p>

          <fieldset className="mt-6">
            <legend className="text-sm font-medium text-slate-900">Options</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {(product.variants ?? []).map((v) => (
                <button
                  key={idOf(v)}
                  onClick={() => setVariantId(idOf(v))}
                  aria-pressed={idOf(v) === variantId}
                  className={`rounded-lg border px-3 py-1.5 text-sm ${idOf(v) === variantId ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-400'}`}
                >
                  {label(v)}
                </button>
              ))}
            </div>
          </fieldset>

          {stock > 0 ? (
            <>
              <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">In stock: {stock} available</p>
              <div className="mt-4 flex items-center gap-3">
                <span className="text-sm text-slate-700">Quantity</span>
                <button aria-label="Decrease" onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-8 w-8 rounded border">−</button>
                <span className="w-6 text-center text-sm">{qty}</span>
                <button aria-label="Increase" onClick={() => setQty((q) => Math.min(stock, q + 1))} className="h-8 w-8 rounded border">+</button>
              </div>
              <button onClick={onAdd} className="mt-5 w-full rounded-lg bg-indigo-600 py-2.5 font-medium text-white hover:bg-indigo-700">Add to cart</button>
            </>
          ) : (
            <>
              <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">Out of stock</p>
              <button disabled className="mt-5 w-full rounded-lg bg-slate-200 py-2.5 font-medium text-slate-500">Out of stock</button>
            </>
          )}
          {msg && <p role="status" className="mt-3 text-sm text-slate-700">{msg}</p>}
        </div>
      </div>
    </section>
  );
}
