import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { money } from '../lib/format';

// UC4 – S4 (giỏ hàng) / S5 (giỏ trống); số lượng bị chặn bởi stock
export default function CartPage() {
  const { cart, loading, setQty, remove } = useCart();
  const nav = useNavigate();
  const [warn, setWarn] = useState('');
  const items = cart.items ?? [];

  const vid = (i) => i.variantId ?? i.variant?.id ?? i.variant?._id;
  const stockOf = (i) => Number(i.stock ?? i.availableStock ?? Infinity);
  const priceOf = (i) => Number(i.price ?? i.unitPrice ?? 0);
  const nameOf = (i) => i.productName ?? i.name ?? i.variant?.sku ?? 'Item';

  const change = async (i, next) => {
    setWarn('');
    try {
      await setQty(vid(i), next);
    } catch (e) {
      setWarn(e.code === 'INSUFFICIENT_STOCK' ? `Only ${stockOf(i)} left in stock.` : e.message);
    }
  };

  if (loading && items.length === 0) return <p className="p-8 text-slate-500">Loading cart…</p>;

  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Your cart is empty</h1>
        <p className="mt-2 text-sm text-slate-600">Add products to your cart to check out.</p>
        <Link to="/" className="mt-5 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white">Browse products</Link>
      </section>
    );
  }

  const subtotal = cart.totalAmount ?? cart.subtotal ?? items.reduce((s, i) => s + priceOf(i) * i.quantity, 0);
  const hasUnavailable = items.some((i) => stockOf(i) <= 0);

  return (
    <section className="mx-auto grid max-w-5xl gap-6 px-4 py-6 md:grid-cols-[1fr_280px]">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Your cart</h1>
        {warn && <p role="alert" className="mt-2 text-sm text-amber-700">{warn}</p>}
        <ul className="mt-4 divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">
          {items.map((i) => {
            const out = stockOf(i) <= 0;
            return (
              <li key={vid(i)} className="flex items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{nameOf(i)}</p>
                  <p className="text-xs text-slate-500">{money(priceOf(i))} each</p>
                  {out && <p className="text-xs text-rose-700">Unavailable — remove it before checkout</p>}
                  {!out && i.quantity >= stockOf(i) && <p className="text-xs text-amber-700">Only {stockOf(i)} left in stock</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button aria-label="Decrease" disabled={i.quantity <= 1} onClick={() => change(i, i.quantity - 1)} className="h-8 w-8 rounded border disabled:opacity-40">−</button>
                  <span className="w-6 text-center text-sm">{i.quantity}</span>
                  <button aria-label="Increase" disabled={out || i.quantity >= stockOf(i)} onClick={() => change(i, i.quantity + 1)} className="h-8 w-8 rounded border disabled:opacity-40">+</button>
                </div>
                <p className="w-20 text-right text-sm font-medium">{money(priceOf(i) * i.quantity)}</p>
                <button onClick={() => remove(vid(i))} className="text-sm text-indigo-600 underline">Remove</button>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="h-fit rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="text-sm font-semibold text-slate-900">Order summary</h2>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd>{money(subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-600">Shipping</dt><dd className="text-slate-500">Calculated at checkout</dd></div>
        </dl>
        <button disabled={hasUnavailable} onClick={() => nav('/checkout')} className="mt-4 w-full rounded-lg bg-indigo-600 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:bg-slate-300">
          Checkout
        </button>
      </aside>
    </section>
  );
}
