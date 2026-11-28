import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { cancelOrder, getOrder } from '../api/shop';
import StatusPill from '../components/StatusPill';
import { amountOf, dateText, money, shortOrderCode } from '../lib/format';

const PROGRESS_STEPS = [
  { key: 'PENDING', label: 'Order Placed', desc: 'Waiting for dispatch' },
  { key: 'SHIPPED', label: 'Shipped', desc: 'Handed over to carrier' },
  { key: 'DELIVERED', label: 'Delivered', desc: 'Completed' },
];

function stepIndexFor(status) {
  if (status === 'DELIVERED') return 2;
  if (status === 'SHIPPED') return 1;
  return 0;
}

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
  const shipment = order.shipment ?? null;
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const currentStep = stepIndexFor(order.status);
  const isCancelled = order.status === 'CANCELLED';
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
          <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
            <div className="flex flex-wrap items-center justify-between gap-4">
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

            {/* Order Fulfillment Stepper */}
            {!isCancelled ? (
              <ol className="mt-6 grid grid-cols-3 gap-2 border-t border-slate-100 pt-5">
                {PROGRESS_STEPS.map((step, idx) => {
                  const completed = idx <= currentStep;
                  const active = idx === currentStep;
                  return (
                    <li key={step.key} className="flex flex-col items-start">
                      <div className="flex w-full items-center gap-2">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            completed
                              ? 'bg-[#5532f0] text-white'
                              : 'bg-slate-100 text-slate-400 ring-1 ring-slate-200'
                          }`}
                        >
                          {idx < currentStep || (idx === 2 && order.status === 'DELIVERED') ? '✓' : idx + 1}
                        </span>
                        {idx < PROGRESS_STEPS.length - 1 && (
                          <div
                            className={`h-0.5 flex-1 rounded-full ${
                              idx < currentStep ? 'bg-[#5532f0]' : 'bg-slate-200'
                            }`}
                          />
                        )}
                      </div>
                      <p
                        className={`mt-2 text-xs font-bold ${
                          active || completed ? 'text-slate-950' : 'text-slate-400'
                        }`}
                      >
                        {step.label}
                      </p>
                      <p className="text-[11px] text-slate-500">{step.desc}</p>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs text-rose-700">
                <p className="font-semibold">This order was cancelled.</p>
                {order.cancelReason && <p className="mt-0.5">Reason: {order.cancelReason}</p>}
              </div>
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

          {shipment && (
            <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
              <h2 className="text-base font-bold text-slate-950">Shipping &amp; Tracking</h2>
              <div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
                <p>
                  <span className="font-medium text-slate-900">Carrier:</span>{' '}
                  {shipment.carrier || 'Standard Carrier'}
                </p>
                <p>
                  <span className="font-medium text-slate-900">Tracking Code:</span>{' '}
                  {shipment.trackingCode ? (
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-[#281b78]">
                      {shipment.trackingCode}
                    </span>
                  ) : (
                    '—'
                  )}
                </p>
                {shipment.shippedAt && (
                  <p className="text-xs text-slate-600">
                    <span className="font-medium text-slate-800">Dispatched:</span> {dateText(shipment.shippedAt)}
                  </p>
                )}
                {shipment.deliveredAt && (
                  <p className="text-xs text-emerald-700">
                    <span className="font-medium">Delivered:</span> {dateText(shipment.deliveredAt)}
                  </p>
                )}
              </div>
              {shipment.note && (
                <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  Carrier note: {shipment.note}
                </p>
              )}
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
          </div>

          {history.length > 0 && (
            <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
              <h2 className="text-base font-bold text-slate-950">Order Timeline</h2>
              <ol className="mt-4 space-y-3 border-l-2 border-slate-200 pl-4">
                {history.map((entry, idx) => (
                  <li key={idx} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#5532f0] ring-4 ring-white" />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={entry.status} />
                      <span className="text-xs text-slate-500">{dateText(entry.at)}</span>
                    </div>
                    {entry.note && <p className="mt-1 text-xs text-slate-700">{entry.note}</p>}
                  </li>
                ))}
              </ol>
            </div>
          )}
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

          <div className="mt-4 flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-slate-950">
            <span>Total</span>
            <span className="text-[#5532f0]">{money(order.totalAmount)}</span>
          </div>
        </aside>
      </div>
    </section>
  );
}
