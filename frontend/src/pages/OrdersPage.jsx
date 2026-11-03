import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listOrders } from '../api/shop';
import { dateText, idOf, listOf, money } from '../lib/format';
import StatusPill from '../components/StatusPill';

// UC6 – lịch sử đơn hàng
export default function OrdersPage() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    listOrders().then((r) => setOrders(listOf(r))).catch((e) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="p-8 text-rose-700">{error}</p>;
  if (!orders) return <p className="p-8 text-slate-500">Loading orders…</p>;

  return (
    <section className="mx-auto max-w-3xl px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900">My orders</h1>
        <Link to="/" className="text-sm text-indigo-600 underline">Continue shopping</Link>
      </div>
      {orders.length === 0 ? (
        <p className="mt-8 text-center text-sm text-slate-600">You haven't placed any orders yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {orders.map((o) => (
            <li key={idOf(o)} className="flex items-center justify-between rounded-xl bg-white p-4 ring-1 ring-slate-200">
              <div>
                <p className="text-sm font-medium text-slate-900">Order {o.orderNumber ?? `#${String(idOf(o)).slice(-6)}`}</p>
                <p className="text-xs text-slate-500">{dateText(o.createdAt)} · {o.itemsCount ?? o.items?.length ?? 0} items</p>
                <div className="mt-1"><StatusPill status={o.status} /></div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{money(o.totalAmount)}</p>
                <Link to={`/orders/${idOf(o)}`} className="text-sm text-indigo-600 underline">View details</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
