import { mediaUrl } from '../lib/media'
import { PurchaseFeedback } from '../components/Reviews';
import { useTranslation } from '../lib/preferences';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { cancelOrder, getOrder, refuseDelivery } from '../api/shop';
import StatusPill from '../components/StatusPill';
import { locale } from '../lib/preferences';
import { amountOf, dateText, money, shortOrderCode } from '../lib/format';

const PROGRESS_STEPS = [
  { key: 'PENDING', label: 'Placed', desc: 'Waiting for the store' },
  { key: 'CONFIRMED', label: 'Preparing', desc: 'Accepted for packing' },
  { key: 'SHIPPED', label: 'In transit', desc: 'With the carrier' },
  { key: 'DELIVERED', label: 'Delivered', desc: 'At your address' },
  { key: 'COMPLETED', label: 'Completed', desc: 'Receipt confirmed' },
];

// A delivery-failed order stays on the Delivered step of the stepper
function findCurrentStepIndex(status) {
  const stepKey = status === 'DELIVERY_FAILED' ? 'DELIVERED' : status;
  for (let index = 0; index < PROGRESS_STEPS.length; index += 1) {
    if (PROGRESS_STEPS[index].key === stepKey) return index;
  }
  return -1;
}

export default function OrderDetailPage() {
  const { id } = useParams();
  return <OrderDetail key={id} id={id} />;
}

function OrderDetail({ id }) {
  const t = useTranslation();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState(null);

  const [deliveryPhoto, setDeliveryPhoto] = useState('');
  const [addressDraft, setAddressDraft] = useState(null);
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    let alive = true;
    let sequence = 0;
    let watching = true;
    async function load() {
      const ticket = ++sequence;
      setRefreshing(true);
      try {
        const latest = await getOrder(id);
        if (alive && ticket === sequence) {
          watching = !['COMPLETED', 'RETURNED', 'CANCELLED'].includes(latest.status);
          setOrder(latest);
          setError('');
        }
      } catch (e) {
        if (alive && ticket === sequence) setError(e?.message || 'Unable to load tracking.');
      } finally {
        if (alive && ticket === sequence) setRefreshing(false);
      }
    }
    void load();
    const timer = window.setInterval(() => {
      if (watching && document.visibilityState === 'visible') void load();
    }, 12000);
    window.addEventListener('focus', load);
    return () => { alive = false; window.clearInterval(timer); window.removeEventListener('focus', load); };
  }, [id, revision]);

  const refusing = confirming === 'refuse';
  async function submitAction(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const updated = refusing ? await refuseDelivery(id, reason.trim()) : await cancelOrder(id, reason.trim());
      setOrder(updated);
      setNote({ type: 'ok', text: refusing ? 'Your refusal was sent to the store.' : 'Your order has been cancelled.' });
    } catch (e) {
      setNote({ type: 'err', text: e?.message || 'The order could not be updated.' });
    } finally {
      setSaving(false);
      setConfirming(false);
      setReason('');
      setRevision((v) => v + 1);
    }
  }

  if (error && !order) {
    return (
      <div role="alert" className="mx-auto max-w-4xl px-4 py-10">
        <p className="text-sm text-rose-700">{t(error)}</p>
        <button className="mr-4 underline" onClick={() => setRevision(v => v + 1)}>{t("Try again")}</button>
        <Link to="/orders" className="mt-3 inline-block text-sm font-semibold text-[#5532f0] underline">
          {t("← Back to My Orders")}
        </Link>
      </div>
    );
  }

  if (!order) {
    return <p className="mx-auto max-w-5xl px-4 py-10 text-sm text-slate-500">{t("Loading order details…")}</p>;
  }

  const d = order.deliveryInfo ?? order.delivery ?? {};
  const shipment = order.shipment ?? null;
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const currentStep = findCurrentStepIndex(order.status);
  const returning = ['RETURN_REQUESTED', 'RETURNED'].includes(order.status);
  const isCancelled = order.status === 'CANCELLED';
  const totalQty = (order.items ?? []).reduce((s, i) => s + Number(i.quantity ?? 1), 0);
  const paymentLabel =
    order.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : 'Online payment (Mock payment)';

  return (
    <section className="mx-auto max-w-5xl px-4 py-7">
      <Link to="/orders" className="text-sm font-semibold text-[#281b78] underline hover:text-[#5532f0]">
        {t("← Back to My Orders")}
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
          {t(note.text)}
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left Status + Delivery Cards */}
        <div className="min-w-0 space-y-5 [overflow-wrap:anywhere]">
          <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-950">{t("Order ID:")} {shortOrderCode(order)}</h1>
                <div className="mt-2.5 flex items-center gap-2 text-sm text-slate-700">
                  <span>{t("Status:")}</span>
                  <StatusPill status={order.status} />
                </div>
              </div>

              <button type="button" disabled={refreshing} onClick={() => setRevision(v => v + 1)}
                className="text-sm font-semibold text-indigo-700 hover:underline">
                {refreshing ? t('Checking…') : t('Refresh tracking')}
              </button>
              {['PENDING', 'SHIPPED', 'DELIVERED'].includes(order.status) && !confirming && (
                <button
                  type="button"
                  onClick={() => setConfirming(order.status === 'PENDING' ? 'cancel' : 'refuse')}
                  className="cursor-pointer rounded-xl border border-[#5532f0]/45 px-4 py-2 text-sm font-semibold text-[#281b78] transition hover:border-rose-400 hover:bg-rose-50 hover:text-rose-700"
                >
                  {order.status === 'DELIVERED' ? t('Request a return') : order.status === 'SHIPPED' ? t('Refuse delivery') : t('Cancel order')}
                </button>
              )}
            </div>

            {order.status === 'DELIVERY_FAILED' && (
              <p role="status" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {t('You reported that this parcel has not arrived. The store is arranging a new delivery.')}
              </p>
            )}

            {/* Order Fulfillment Stepper */}
            {error && <p role="alert" className="mt-2 text-sm text-rose-700">{t(error)}</p>}
            {returning ? (
              <p className="mt-5 rounded-xl bg-orange-50 p-4 text-sm text-orange-900">
                {order.status === 'RETURNED' ? t('The store has received the returned parcel.')
                  : t('Your refusal is recorded. The store will confirm when the parcel arrives back.')}
              </p>
            ) : !isCancelled ? (
              <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5 border-t border-slate-100 pt-5">
                {PROGRESS_STEPS.map((step, idx) => {
                  const completed = idx <= currentStep;
                  const active = idx === currentStep;
                  return (
                    <li key={step.key} aria-current={active ? 'step' : undefined} className="flex flex-col items-start">
                      <div className="flex w-full items-center gap-2">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            completed
                              ? 'bg-[#5532f0] text-white'
                              : 'bg-slate-100 text-slate-400 ring-1 ring-slate-200'
                          }`}
                        >
                          {idx < currentStep || order.status === 'COMPLETED' ? '✓' : idx + 1}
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
                        {t(step.label)}
                      </p>
                      <p className="text-[11px] text-slate-500">{t(step.desc)}</p>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs text-rose-700">
                <p className="font-semibold">{t("This order was cancelled.")}</p>
                {order.cancelReason && <p className="mt-0.5">{t("Reason:")} {order.cancelReason}</p>}
              </div>
            )}
          </div>

          {['DELIVERED', 'COMPLETED'].includes(order.status) && <PurchaseFeedback key={order.status} order={order} onChange={() => setRevision(v => v + 1)} />}
          {confirming && (
            <form onSubmit={submitAction} className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5">
              <h2 className="text-sm font-bold text-slate-950">{refusing ? t(order.status === 'DELIVERED' ? 'Request a return' : 'Refuse this delivery?') : t('Cancel this order?')}</h2>
              <p className="mt-1 text-sm text-slate-700">{refusing
                ? t('The store will arrange the return. Tell the team why you cannot accept the parcel.')
                : t('The store will release the items reserved for you.')}</p>
              <label className="mt-3 block text-sm">
                {refusing ? t('Reason for refusal') : t('Cancellation reason (optional)')}
                <input required={refusing} maxLength={255} value={reason} onChange={e => setReason(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2" />
              </label>
              <div className="mt-3 flex gap-3 text-sm font-semibold">
                <button disabled={saving || (refusing && !reason.trim())} className="rounded-xl bg-rose-700 px-4 py-2 text-white disabled:opacity-50">
                  {saving ? t('Saving…') : refusing ? t(order.status === 'DELIVERED' ? 'Request a return' : 'Confirm refusal') : t('Confirm cancellation')}
                </button>
                <button type="button" disabled={saving} onClick={() => setConfirming(false)}>{t("Keep order")}</button>
              </div>
            </form>
          )}

          {shipment && (
            <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
              <h2 className="text-base font-bold text-slate-950">{t("Shipping & Tracking")}</h2>
              <div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
                <p>
                  <span className="font-medium text-slate-900">{t("Carrier:")}</span>{' '}
                  {t(shipment.carrier || 'Not provided')}
                </p>
                <p>
                  <span className="font-medium text-slate-900">{t("Tracking Code:")}</span>{' '}
                  {shipment.trackingCode ? (
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-[#281b78]">
                      {shipment.trackingCode}
                    </span>
                  ) : (
                    '—'
                  )}
                </p>
                {shipment.shipperName && <p>{t('Courier name')} · {shipment.shipperName}</p>}
                {shipment.shipperPhone && <p>{t('Courier phone')} · <a className="underline" href={'tel:' + shipment.shipperPhone}>{shipment.shipperPhone}</a></p>}
                {shipment.estimatedDate && <p>{t('Estimated delivery')} · {dateText(shipment.estimatedDate + 'T12:00:00')}</p>}
                {shipment.shippedAt && (
                  <p className="text-xs text-slate-600">
                    <span className="font-medium text-slate-800">{t("Dispatched:")}</span> {dateText(shipment.shippedAt)}
                  </p>
                )}
                {shipment.deliveredAt && (
                  <p className="text-xs text-emerald-700">
                    <span className="font-medium">{t("Delivered:")}</span> {dateText(shipment.deliveredAt)}
                  </p>
                )}
              </div>
              {order.hasDeliveryPhoto && <div className="mt-3">
                <button className="text-sm underline" onClick={async () => {
                  try { setDeliveryPhoto(deliveryPhoto ? '' : (await api('/orders/' + id + '/receipt-photo?source=store')).photo); }
                  catch (err) { setNote({type:'err',text:err.message}); }
                }}>{t(deliveryPhoto ? 'Hide delivery photo' : 'View delivery photo')}</button>
                {deliveryPhoto && <img className="mt-2 max-h-64 rounded" src={deliveryPhoto} alt={t('Delivery photo')} />}
              </div>}
              {shipment.note && (
                <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  {t("Carrier note:")} {shipment.note}
                </p>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
            <h2 className="text-base font-bold text-slate-950">{t("Delivery Information")}</h2>
            <div className="mt-3 space-y-1.5 text-sm text-slate-700">
              <p>
                <span className="font-medium text-slate-900">{t("Name:")}</span> {d.name}
              </p>
              <p>
                <span className="font-medium text-slate-900">{t("Phone Number:")}</span> {d.phone}
              </p>
              <p>
                <span className="font-medium text-slate-900">{t("Delivery Address:")}</span> {d.address}
              </p>
              {order.status === 'PENDING' && (addressDraft === null ?
                <button className="text-indigo-700 underline" onClick={() => setAddressDraft(d.address)}>{t('Edit delivery address')}</button> :
                <form className="flex flex-wrap gap-2" onSubmit={async e => {
                  e.preventDefault(); setSaving(true);
                  try {
                    await api('/orders/' + id + '/address', { method: 'PATCH', body: { address: addressDraft } });
                    setAddressDraft(null); setRevision(v => v + 1);
                  } catch (err) { setNote({type:'err',text:err.message}); }
                  finally { setSaving(false); }
                }}>
                  <input required maxLength={300} className="w-full rounded border px-2 py-1" aria-label={t('Delivery address')} value={addressDraft} onChange={e => setAddressDraft(e.target.value)} />
                  <button className="underline" disabled={saving || !addressDraft.trim()}>{t('Save')}</button>
                  <button type="button" onClick={() => setAddressDraft(null)}>{t('Close')}</button>
                </form>)}
              <p>
                <span className="font-medium text-slate-900">{t("Payment method:")}</span> {t(paymentLabel)}
              </p>
              {order.refundStatus && <p><strong>{t('Refund')}</strong> · {t(order.refundStatus)}</p>}
              <p className="pt-1 text-xs text-slate-500">{t("Placed on")} {dateText(order.createdAt)}</p>
            </div>
          </div>

          {history.length > 0 && (
            <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
              <h2 className="text-base font-bold text-slate-950">{t("Order Timeline")}</h2>
              <ol className="mt-4 space-y-3 border-l-2 border-slate-200 pl-4">
                {history.map((entry, idx) => (
                  <li key={idx} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#5532f0] ring-4 ring-white" />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={entry.status} />
                      <span className="text-xs text-slate-500">{new Date(entry.at).toLocaleString(locale())}</span>
                    </div>
                    {entry.note && <p className="mt-1 text-xs text-slate-700">{entry.note.startsWith('Handed over to ') ? t('Handed over to {carrier}.', { carrier: entry.note.slice(15).replace(/\.$/, '') }) : t(entry.note)}</p>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {/* Right Order Summary Card with Product Thumbnails */}
        <aside className="min-w-0 h-fit rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex items-baseline gap-2">
            <h2 className="text-base font-bold text-slate-950">{t("Order Summary")}</h2>
            <span className="text-xs text-slate-500">
              {totalQty} {totalQty === 1 ? t('item') : t('items')}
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
                        src={mediaUrl(i.imageUrl)}
                        alt={i.productName || i.sku}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[9px] font-bold text-indigo-400">
                        {t("gear")}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">
                      {i.productName ?? i.sku}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {attrText ? `${attrText} · ` : ''}{t("Qty:")} {i.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-slate-900">{money(line)}</span>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex justify-between border-t pt-3 text-sm"><span>{t('Subtotal')}</span><span>{money(order.items.reduce((sum, item) => sum + amountOf(item.subtotal), 0))}</span></div>
          <div className="mt-2 flex justify-between text-sm"><span>{t('Shipping fee')}</span><span>{money(0)}</span></div>
          {order.couponCode && (
            <div className="mt-4 flex justify-between border-t border-slate-200 pt-3 text-sm text-slate-700">
              <span>{t("Coupon")} {order.couponCode}</span>
              <span className="font-semibold text-emerald-700">-{money(order.discountAmount)}</span>
            </div>
          )}

          <div className="mt-4 flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-slate-950">
            <span>{t("Total")}</span>
            <span className="text-[#5532f0]">{money(order.totalAmount)}</span>
          </div>
        </aside>
      </div>
    </section>
  );
}
