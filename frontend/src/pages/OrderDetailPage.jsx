import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { cancelOrder, getOrder } from '../api/shop';
import StatusPill from '../components/StatusPill';
import { amountOf, dateText, money, shortOrderCode } from '../lib/format';

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState(null);

  useEffect(() => {
    let alive = true;
    getOrder(id)
      .then((r) => {
        if (alive) setOrder(r?.order ?? r);
      })
      .catch((e) => {
        if (alive) setError(e?.message || 'Unable to load order details.');
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const doCancel = async () => {
    try {
      const res = await cancelOrder(id, reason);
      setOrder((o) => ({ ...o, ...(res?.order ?? res), status: 'CANCELLED' }));
      setNote({ type: 'ok', text: 'Order cancelled and reserved stock restored.' });
    } catch (e) {
      setNote({
        type: 'err',
        text:
          e?.code === 'ORDER_NOT_CANCELLABLE'
            ? 'This order can no longer be cancelled.'
            : e?.message || 'Cancellation failed.',
      });
    } finally {
      setConfirming(false);
    }
  };

  if (error) {
    return (
      <div role="alert" className="mx-auto max-w-4xl px-4 py-10">
        <p className="text-sm text-rose-700">{error}</p>
        <Link to="/orders" className="mt-3 inline-block text-sm font-semibold text-[#5532f0] underline">
          ← Back to My Orders
        </Link>
      </div>
    );
  }

  if (!order) {
    return <p className="mx-auto max-w-5xl px-4 py-10 text-sm text-slate-500">Loading order details…</p>;
  }

  const d = order.deliveryInfo ?? order.delivery ?? {};
  const totalQty = (order.items ?? []).reduce((s, i) => s + Number(i.quantity ?? 1), 0);
  const paymentLabel =
    order.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : 'Online payment (Mock payment)';

  return (
    <section className="mx-auto max-w-5xl px-4 py-7">
      <Link to="/orders" className="text-sm font-semibold text-[#281b78] underline hover:text-[#5532f0]">
        ← Back to My Orders
      </Link>

      {note && (
        <p
          role="status"
          className={`mt-4 rounded-xl px-4 py-3 text-sm font-medium ${
            note.type === 'ok'
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {note.text}
        </p>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Left Status + Delivery Cards */}
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
            <div>
              <h1 className="text-xl font-bold text-slate-950">Order ID: {shortOrderCode(order)}</h1>
              <div className="mt-2.5 flex items-center gap-2 text-sm text-slate-700">
                <span>Status:</span>
                <StatusPill status={order.status} />
              </div>
            </div>

            {order.status === 'PENDING' && !confirming && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="cursor-pointer rounded-xl border border-[#5532f0]/45 px-4 py-2 text-sm font-semibold text-[#281b78] transition hover:border-rose-400 hover:bg-rose-50 hover:text-rose-700"
              >
                Cancel order
              </button>
            )}
          </div>

          {confirming && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5">
              <p className="text-sm font-bold text-slate-950">Cancel this pending order?</p>
              <p className="mt-1 text-xs text-slate-600">
                Reserved items will be atomically returned to catalog stock. This action cannot be undone.
              </p>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Cancellation reason (optional)"
                className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-rose-500"
              />
              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={doCancel}
                  className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                >
                  Confirm Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Keep Order
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
            <h2 className="text-base font-bold text-slate-950">Delivery Information</h2>
            <div className="mt-3 space-y-1.5 text-sm text-slate-700">
              <p>
                <span className="font-medium text-slate-900">Name:</span> {d.name}
              </p>
              <p>
                <span className="font-medium text-slate-900">Phone Number:</span> {d.phone}
              </p>
              <p>
                <span className="font-medium text-slate-900">Delivery Address:</span> {d.address}
              </p>
              <p>
                <span className="font-medium text-slate-900">Payment method:</span> {paymentLabel}
              </p>
              <p className="pt-1 text-xs text-slate-500">Placed on {dateText(order.createdAt)}</p>
            </div>
            {order.cancelReason && (
              <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                Cancel reason: {order.cancelReason}
              </p>
            )}
          </div>
        </div>

        {/* Right Order Summary Card with Product Thumbnails */}
        <aside className="h-fit rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex items-baseline gap-2">
            <h2 className="text-base font-bold text-slate-950">Order Summary</h2>
            <span className="text-xs text-slate-500">
              {totalQty} {totalQty === 1 ? 'item' : 'items'}
            </span>
          </div>

          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {(order.items ?? []).map((i, k) => {
              const line =
                i.subtotal != null
                  ? amountOf(i.subtotal)
                  : amountOf(i.priceAtPurchase ?? i.price) * Number(i.quantity ?? 1);
              const attrText = i.attributes
                ? Object.values(i.attributes).filter(Boolean).join(' · ')
                : '';

              return (
                <li key={k} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200/70">
                    {i.imageUrl ? (
                      <img
                        src={i.imageUrl}
                        alt={i.productName || i.sku}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[9px] font-bold text-indigo-400">
                        gear
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">
                      {i.productName ?? i.sku}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {attrText ? `${attrText} · ` : ''}Qty: {i.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-slate-900">{money(line)}</span>
                </li>
              );
            })}
          </ul>

          {order.couponCode && (
            <div className="mt-4 flex justify-between border-t border-slate-200 pt-3 text-sm text-slate-700">
              <span>Coupon {order.couponCode}</span>
              <span className="font-semibold text-emerald-700">-{money(order.discountAmount)}</span>
            </div>
          )}

          <div className="mt-4 flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-slate-950">
            <span>Total</span>
            <span className="text-[#5532f0]">{money(order.totalAmount)}</span>
          </div>
        </aside>
      </div>
    </section>
  );
}
