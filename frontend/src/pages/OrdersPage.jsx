import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listOrders } from '../api/shop';
import StatusPill from '../components/StatusPill';
import { useAuth } from '../context/useAuth';
import { dateText, idOf, listOf, money, shortOrderCode } from '../lib/format';

export default function OrdersPage() {
  const { isAuthenticated } = useAuth();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    listOrders()
      .then((r) => {
        if (alive) setOrders(listOf(r));
      })
      .catch((e) => {
        if (alive) setError(e?.message || 'Unable to load orders.');
      });
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 text-center">
        <h1 className="text-2xl font-bold text-slate-950">My Orders</h1>
        <p className="mt-2 text-sm text-slate-600">
          Please log in to view your order history and track fulfillment status.
        </p>
        <Link
          to="/login"
          state={{ from: '/orders' }}
          className="mt-5 inline-block rounded-xl bg-[#5532f0] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
        >
          Log in
        </Link>
      </section>
    );
  }

  if (error) {
    return (
      <p role="alert" className="mx-auto max-w-4xl px-4 py-10 text-sm text-rose-700">
        {error}
      </p>
    );
  }

  if (!orders) {
    return <p className="mx-auto max-w-5xl px-4 py-10 text-sm text-slate-500">Loading orders…</p>;
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-7">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-slate-950">My Orders</h1>
        <Link to="/" className="text-sm font-semibold text-[#281b78] underline hover:text-[#5532f0]">
          ← Continue Shopping
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-12 text-center shadow-xs ring-1 ring-slate-200/80">
          <p className="text-base font-semibold text-slate-900">You haven’t placed any orders yet.</p>
          <p className="mt-1 text-sm text-slate-600">
            Completed orders will appear here with real-time fulfillment status.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl bg-[#5532f0] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {orders.map((o) => {
            const count = o.itemCount ?? o.itemsCount ?? o.items?.length ?? 0;
            const previews = Array.isArray(o.previewItems) ? o.previewItems : [];
            return (
              <li
                key={idOf(o)}
                className="grid items-center gap-4 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80 sm:grid-cols-[1.3fr_1fr_auto]"
              >
                <div className="flex items-center gap-3.5">
                  {previews.length > 0 && (
                    <div className="flex -space-x-2">
                      {previews.map((item, idx) => (
                        <div
                          key={idx}
                          title={item.productName}
                          className="h-12 w-12 overflow-hidden rounded-xl bg-slate-50 p-1 ring-2 ring-white"
                        >
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.productName}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-indigo-50 text-[9px] font-bold text-indigo-400">
                              gear
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <p className="text-base font-bold text-slate-950">
                      Order ID: {shortOrderCode(o)}
                    </p>
                    <div className="mt-1.5">
                      <StatusPill status={o.status} />
                    </div>
                  </div>
                </div>

                <div className="text-sm text-slate-600 sm:text-center">
                  <p>Date: {dateText(o.createdAt)}</p>
                  <p className="mt-1 font-medium text-slate-700">
                    {count} {count === 1 ? 'item' : 'items'}
                  </p>
                </div>

                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <p className="text-base font-extrabold text-slate-950">
                    Total: {money(o.totalAmount)}
                  </p>
                  <Link
                    to={`/orders/${idOf(o)}`}
                    className="rounded-xl border border-[#5532f0]/45 px-4 py-2 text-sm font-semibold text-[#281b78] transition hover:border-[#5532f0] hover:bg-indigo-50/50"
                  >
                    View Details
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
