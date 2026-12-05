import { mediaUrl } from '../lib/media'
import { useTranslation } from '../lib/preferences';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useCart } from '../context/useCart';
import { amountOf, money } from '../lib/format';

export default function CartPage() {
  const t = useTranslation();
  const { isAuthenticated, isAdmin } = useAuth();
  const { cart, loading, setQty, remove } = useCart();
  const nav = useNavigate();
  const [warn, setWarn] = useState('');
  const items = cart?.items ?? [];

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 text-center">
        <h1 className="text-2xl font-bold text-slate-950">{t("Your Cart")}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {t("Please log in to view and manage items in your shopping cart.")}
        </p>
        <Link
          to="/login"
          state={{ from: '/cart' }}
          className="mt-5 inline-block rounded-xl bg-[#5532f0] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
        >
          {t("Log in")}
        </Link>
      </section>
    );
  }

  if (isAdmin) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 text-center">
        <h1 className="text-2xl font-bold text-slate-950">{t("Your Cart")}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {t("Admin accounts manage the store and cannot place customer orders. Switch to a Customer account to shop.")}
        </p>
        <a
          href="/#/admin"
          className="mt-5 inline-block rounded-xl bg-[#5532f0] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
        >
          {t("Open Admin Portal")}
        </a>
      </section>
    );
  }

  const vid = (i) => i.variantId ?? i.variant?.id ?? i.variant?._id;
  const stockOf = (i) => Number(i.availableStock ?? i.stock ?? Infinity);
  const priceOf = (i) => amountOf(i.unitPrice ?? i.price);
  const nameOf = (i) => i.productName ?? i.name ?? i.sku ?? 'Item';
  const attrsOf = (i) => {
    const vals = i.attributes ? Object.values(i.attributes).filter(Boolean) : [];
    return vals.join(' · ');
  };

  const change = async (i, next) => {
    setWarn('');
    try {
      await setQty(vid(i), next);
    } catch (e) {
      setWarn(
        e?.code === 'INSUFFICIENT_STOCK'
          ? `Only ${stockOf(i)} left in stock.`
          : e?.message || 'Unable to update quantity.'
      );
    }
  };

  if (loading && items.length === 0) {
    return <p className="mx-auto max-w-6xl px-4 py-10 text-sm text-slate-500">{t("Loading your cart…")}</p>;
  }

  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="rounded-2xl bg-white p-10 shadow-xs ring-1 ring-slate-200/80">
          <h1 className="text-2xl font-bold text-slate-950">{t("Your cart is empty")}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {t("Browse our catalog and add items to your cart to check out.")}
          </p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-xl bg-[#5532f0] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
          >
            {t("Browse products")}
          </Link>
        </div>
      </section>
    );
  }

  const subtotal =
    cart?.totalAmount != null
      ? amountOf(cart.totalAmount)
      : items.reduce((s, i) => s + priceOf(i) * Number(i.quantity ?? 1), 0);
  const hasUnavailable = items.some((i) => stockOf(i) <= 0);

  return (
    <section className="mx-auto max-w-6xl px-4 py-7">
      <h1 className="text-3xl font-bold text-slate-950">{t("Your Cart")}</h1>
      {warn && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-800"
        >
          {t(warn)}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Left Cart Items List (Mockup Page 7) */}
        <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200/80 sm:p-6">
          <ul className="divide-y divide-slate-200/80">
            {items.map((i) => {
              const out = stockOf(i) <= 0;
              const lineTotal = i.subtotal != null ? amountOf(i.subtotal) : priceOf(i) * i.quantity;
              const lowStockText =
                i.stockWarning || (!out && i.quantity >= stockOf(i) ? t('Only {count} left in stock', { count: stockOf(i) }) : '');

              return (
                <li key={vid(i)} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200/60">
                    {i.imageUrl ? (
                      <img src={mediaUrl(i.imageUrl)} alt={nameOf(i)} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-indigo-400">
                        ecomut
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <Link
                      to={i.productId ? `/products/${i.productId}` : '/'}
                      className="truncate text-base font-semibold text-slate-900 hover:text-[#5532f0]"
                    >
                      {nameOf(i)}
                    </Link>
                    {attrsOf(i) && <p className="text-xs text-slate-500">{attrsOf(i)}</p>}
                    <p className="mt-0.5 text-xs text-slate-500">{money(priceOf(i))} {t("each")}</p>
                    {out && (
                      <p className="mt-1 text-xs font-medium text-rose-700">
                        {t("Unavailable — remove this item before checkout")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-center">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={t("Decrease quantity")}
                        disabled={i.quantity <= 1}
                        onClick={() => change(i, i.quantity - 1)}
                        className="h-9 w-9 cursor-pointer rounded-xl border border-[#5532f0]/40 bg-white text-sm font-medium text-[#281b78] hover:border-[#5532f0] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        −
                      </button>
                      <span className="w-7 text-center text-sm font-semibold text-slate-950">
                        {i.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={t("Increase quantity")}
                        disabled={out || i.quantity >= stockOf(i)}
                        onClick={() => change(i, i.quantity + 1)}
                        className="h-9 w-9 cursor-pointer rounded-xl border border-[#5532f0]/40 bg-white text-sm font-medium text-[#281b78] hover:border-[#5532f0] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        +
                      </button>
                    </div>
                    {lowStockText && (
                      <p className="mt-1.5 text-xs font-medium text-amber-700">⚠ {lowStockText}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => remove(vid(i))}
                    className="cursor-pointer text-sm font-medium text-[#281b78] underline hover:text-rose-600"
                  >
                    {t("Remove")}
                  </button>

                  <p className="w-24 text-right text-base font-bold text-slate-950">
                    {money(lineTotal)}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right Order Summary Card */}
        <aside className="h-fit rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
          <h2 className="text-lg font-bold text-slate-950">{t("Order Summary")}</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">{t("Subtotal")}</dt>
              <dd className="font-medium text-slate-900">{money(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">{t("Shipping")}</dt>
              <dd className="text-slate-500">{t("Calculated at next step")}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-950">
              <dt>{t("Total")}</dt>
              <dd>{money(subtotal)}</dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={hasUnavailable}
            onClick={() => nav('/checkout')}
            className="mt-5 w-full cursor-pointer rounded-xl bg-[#5532f0] py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4624e0] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {t("Checkout")}
          </button>
        </aside>
      </div>
    </section>
  );
}
