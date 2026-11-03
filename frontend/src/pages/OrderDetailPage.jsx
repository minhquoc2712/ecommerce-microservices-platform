import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { cancelOrder, getOrder } from '../api/shop';
import { dateText, money } from '../lib/format';
import StatusPill from '../components/StatusPill';

// UC6 – chi tiết đơn + hủy khi còn PENDING (trả hàng về kho phía server)
export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    getOrder(id).then((r) => setOrder(r.order ?? r)).catch((e) => setError(e.message));
  }, [id]);

  const doCancel = async () => {
    try {
      const res = await cancelOrder(id, reason);
      setOrder((o) => ({ ...o, ...(res.order ?? res), status: 'CANCELLED' }));
      setNote('Order cancelled');
    } catch (e) {
      setNote(e.code === 'ORDER_NOT_CANCELLABLE' ? 'This order can no longer be cancelled.' : e.message);
    } finally {
      setConfirming(false);
    }
  };

  if (error) return <p role="alert" className="p-8 text-rose-700">{error}</p>;
  if (!order) return <p className="p-8 text-slate-500">Loading…</p>;

  const d = order.deliveryInfo ?? order.delivery ?? {};
  return (
    <section className="mx-auto max-w-4xl px-4 py-6">
      <Link to="/orders" className="text-sm text-indigo-600 underline">Back to my orders</Link>
      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold text-slate-900">Order {order.orderNumber ?? `#${String(order.id ?? order._id).slice(-6)}`}</h1>
          <StatusPill status={order.status} />
        </div>
        {order.status === 'PENDING' && !confirming && (
          <button onClick={() => setConfirming(true)} className="rounded-lg border border-rose-300 px-3 py-1.5 text-sm text-rose-700 hover:bg-rose-50">Cancel order</button>
        )}
      </div>
      {note && <p role="status" className="mt-2 text-sm text-slate-700">{note}</p>}

      {confirming && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-sm font-medium text-slate-900">Cancel this order?</p>
          <p className="text-xs text-slate-600">Items will be returned to stock. This cannot be undone.</p>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" className="mt-2 w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
          <div className="mt-3 flex gap-2">
            <button onClick={doCancel} className="rounded bg-rose-600 px-3 py-1.5 text-sm text-white">Cancel order</button>
            <button onClick={() => setConfirming(false)} className="rounded border px-3 py-1.5 text-sm">Keep order</button>
          </div>
        </div>
      )}

      <div className="mt-5 grid gap-5 md:grid-cols-[1fr_260px]">
        <div className="space-y-5">
          <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="text-sm font-semibold">Delivery information</h2>
            <p className="mt-2 text-sm text-slate-700">{d.name}</p>
            <p className="text-sm text-slate-700">{d.phone}</p>
            <p className="text-sm text-slate-700">{d.address}</p>
            <p className="mt-2 text-xs text-slate-500">Placed {dateText(order.createdAt)}</p>
          </div>
          {order.cancelReason && <p className="text-sm text-slate-600">Cancel reason: {order.cancelReason}</p>}
        </div>

        <aside className="h-fit rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-sm font-semibold">Order summary</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {(order.items ?? []).map((i, k) => (
              <li key={k} className="flex justify-between gap-2">
                <span className="text-slate-700">{i.productName ?? i.sku} × {i.quantity}</span>
                <span>{money(Number(i.priceAtPurchase ?? i.price) * i.quantity)}</span>
              </li>
            ))}
          </ul>
          {order.shippingFee != null && <div className="mt-3 flex justify-between text-sm"><span className="text-slate-600">Shipping</span><span>{money(order.shippingFee)}</span></div>}
          <div className="mt-3 flex justify-between border-t pt-3 text-sm font-semibold"><span>Total</span><span>{money(order.totalAmount)}</span></div>
        </aside>
      </div>
    </section>
  );
}
