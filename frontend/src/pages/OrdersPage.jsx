import { mediaUrl } from '../lib/media'
import { useTranslation } from '../lib/preferences';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listOrders } from '../api/shop';
import StatusPill from '../components/StatusPill';
import { useAuth } from '../context/useAuth';
import { dateText, idOf, listOf, money, shortOrderCode } from '../lib/format';

export default function OrdersPage() {
  const t = useTranslation();
  const { isAuthenticated, user } = useAuth();
  const [params, setParams] = useSearchParams();
  const lookup = params.get('lookup') || '';
  const page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  const [input, setInput] = useState(lookup);
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const requestKey = JSON.stringify([user?.id, user?.email, lookup, page, revision]);
  useEffect(() => {
    if (!isAuthenticated) return;
    let alive = true;
    listOrders({ lookup, page, limit: 10 })
      .then(data => { if (alive) setResult({ key: requestKey, data }); })
      .catch(e => { if (alive) setResult({ key: requestKey, error: e?.message || 'Unable to load orders.' }); });
    return () => { alive = false; };
  }, [isAuthenticated, lookup, page, requestKey]);
  const current = result?.key === requestKey ? result : null;
  const orders = current?.data ? listOf(current.data) : [];
  const pages = current?.data?.pagination?.totalPages || 0;
  function search(value, nextPage = 1) {
    setParams({ ...(value ? { lookup: value } : {}), ...(nextPage > 1 ? { page: String(nextPage) } : {}) });
  }

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 text-center">
        <h1 className="text-2xl font-bold text-slate-950">{t("My Orders")}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {t("Please log in to view your order history and track fulfillment status.")}
        </p>
        <Link
          to="/login"
          state={{ from: '/orders' }}
          className="mt-5 inline-block rounded-xl bg-[#5532f0] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
        >
          {t("Log in")}
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-7">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-slate-950">{t("My Orders")}</h1>
        <Link to="/" className="text-sm font-semibold text-[#281b78] underline hover:text-[#5532f0]">
          {t("← Continue Shopping")}
        </Link>
      </div>

      <form className="mt-5 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200" onSubmit={event => {
        event.preventDefault();
        search(input.trim());
        setRevision(v => v + 1);
      }}>
        <label htmlFor="tracking-lookup" className="block font-semibold text-slate-900">{t("Track an order")}</label>
        <div className="mt-2 flex flex-wrap gap-2">
          <input id="tracking-lookup" type="search" maxLength={100} placeholder={t("Order number or carrier tracking code")}
            value={input} onChange={event => setInput(event.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <button className="rounded-xl bg-[#5532f0] px-5 py-2 text-sm font-semibold text-white">{t("Search")}</button>
          {(lookup || input) && <button type="button" className="px-2 text-sm text-indigo-700"
            onClick={() => { setInput(''); search(''); }}>{t("Clear")}</button>}
        </div>
      </form>
      {!current ? <p role="status" className="mt-6 text-sm">{t("Loading orders…")}</p> : current.error ? (
        <p role="alert" className="mt-6 text-rose-700">{t(current.error)} <button className="underline" onClick={() => setRevision(v => v + 1)}>{t("Try again")}</button></p>
      ) : orders.length === 0 && (lookup || page > 1) ? (
        <p role="status" className="mt-6 text-sm">{t("No matching orders.")} <button className="font-semibold text-indigo-700" onClick={() => { setInput(''); search(''); }}>{t("Show all orders")}</button></p>
      ) : orders.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-12 text-center shadow-xs ring-1 ring-slate-200/80">
          <p className="text-base font-semibold text-slate-900">{t("You haven’t placed any orders yet.")}</p>
          <p className="mt-1 text-sm text-slate-600">
            {t("Completed orders will appear here with their latest delivery status.")}
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl bg-[#5532f0] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
          >
            {t("Start Shopping")}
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
                              src={mediaUrl(item.imageUrl)}
                              alt={item.productName}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-indigo-50 text-[9px] font-bold text-indigo-400">
                              {t("gear")}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <p className="text-base font-bold text-slate-950">
                      {t("Order ID:")} {shortOrderCode(o)}
                    </p>
                    <div className="mt-1.5">
                      <StatusPill status={o.status} />
                    </div>
                  </div>
                </div>

                <div className="text-sm text-slate-600 sm:text-center">
                  <p>{t("Date:")} {dateText(o.createdAt)}</p>
                  <p className="mt-1 font-medium text-slate-700">
                    {count} {count === 1 ? t('item') : t('items')}
                  </p>
                </div>

                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <p className="text-base font-extrabold text-slate-950">
                    {t("Total:")} {money(o.totalAmount)}
                  </p>
                  <Link
                    to={`/orders/${idOf(o)}`}
                    className="rounded-xl border border-[#5532f0]/45 px-4 py-2 text-sm font-semibold text-[#281b78] transition hover:border-[#5532f0] hover:bg-indigo-50/50"
                  >
                    {t("Track order")}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && <nav aria-label={t("Order pages")} className="mt-5 flex items-center justify-center gap-4 text-sm">
        <button disabled={page <= 1} onClick={() => search(lookup, page - 1)} className="font-semibold disabled:opacity-40">{t("Previous")}</button>
        <span>{t("Page")} {page} {t("of")} {pages}</span>
        <button disabled={page >= pages} onClick={() => search(lookup, page + 1)} className="font-semibold disabled:opacity-40">{t("Next")}</button>
      </nav>}
    </section>
  );
}
