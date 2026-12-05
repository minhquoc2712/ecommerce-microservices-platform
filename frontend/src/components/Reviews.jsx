import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { dateText, idOf } from '../lib/format';
import { useTranslation } from '../lib/preferences';
import { preparePhoto } from '../lib/photo';

const apiBase = import.meta.env.VITE_API_URL ?? '/api/v1';
const card = 'rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200 sm:p-6';
const button = 'rounded-xl bg-[#5532f0] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const secondaryButton = 'rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:border-rose-400 hover:text-rose-700';
const control = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';

function FeedbackForm({ orderId, item, onSaved, onReportClick, reportSent }) {
  const t = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [file, setFile] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const photo = await preparePhoto(file);
      const body = item ? { productId: item.id, stars, comment, photo } : { deliveryRating: stars || null, photo };
      await api('/orders/' + orderId + (item ? '/reviews' : '/confirm-received'), { method: 'POST', body });
      onSaved();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const showNotReceivedButton = !item && !reportSent && Boolean(onReportClick);
  return <form onSubmit={submit} className="mt-3 space-y-4">
    <fieldset>
      <legend className="text-sm font-semibold">{t(item ? 'Product rating' : 'Rate the delivery (optional)')}</legend>
      <div className="mt-1 flex flex-wrap gap-1">{[1, 2, 3, 4, 5].map(n =>
        <label key={n} className="relative cursor-pointer">
          <input type="radio" className="peer sr-only" name="stars" value={n} checked={stars === n} required={Boolean(item)}
            onChange={() => setStars(n)} aria-label={t('{n} out of 5 stars', { n })} />
          <span className={'block rounded-md px-1 text-3xl peer-focus-visible:outline ' + (n <= stars ? 'text-amber-600' : 'text-slate-400')} aria-hidden="true">{n <= stars ? '★' : '☆'}</span>
        </label>)}</div>
    </fieldset>
    {item && <label className="block text-sm font-semibold">{t('Your review (optional)')}
      <textarea rows={3} maxLength={1500} value={comment} onChange={e => setComment(e.target.value)} className={control + ' mt-1 block w-full'} /></label>}
    <label className="block text-sm font-semibold">{t(item ? 'Public review photo (optional)' : 'Private receipt photo (optional)')}
      <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block max-w-full text-xs" onChange={e => setFile(e.target.files?.[0])} />
    </label>
    {error && <p role="alert" className="text-sm text-rose-700">{t(error)}</p>}
    <div className="flex flex-wrap gap-3">
      <button disabled={busy || (item && !stars)} className={button}>{t(busy ? 'Saving…' : item ? 'Publish review' : 'Confirm receipt')}</button>
      {showNotReceivedButton && <button type="button" onClick={onReportClick} className={secondaryButton}>{t('Not received yet')}</button>}
    </div>
  </form>;
}

// Form for telling the store the parcel has not arrived
function NotReceivedForm({ orderId, onSaved, onClose }) {
  const t = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/orders/' + orderId + '/report-not-received', { method: 'POST', body: { note } });
      onSaved();
    } catch (caughtError) {
      setError(caughtError.message);
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="mt-4 space-y-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4">
    <label className="block text-sm font-semibold">{t('Tell the store what happened (optional)')}
      <textarea rows={3} maxLength={500} value={note} onChange={event => setNote(event.target.value)} className={control + ' mt-1 block w-full font-normal'} />
    </label>
    {error && <p role="alert" className="text-sm text-rose-700">{t(error)}</p>}
    <div className="flex flex-wrap gap-3">
      <button disabled={busy} className={button}>{t(busy ? 'Sending…' : 'Send report')}</button>
      <button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>{t('Cancel')}</button>
    </div>
  </form>;
}

export function PurchaseFeedback({ order, onChange }) {
  const t = useTranslation();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState('');
  const [rev, setRev] = useState(0);
  const [edit, setEdit] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const reportSent = Boolean(order.notReceivedReport);
  useEffect(() => {
    if (order.status !== 'COMPLETED') return;
    let active = true;
    api('/orders/' + order.id + '/review-items').then(r => { if (active) { setItems(r.items); setError(''); } })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [order.id, order.status, rev]);
  function openReport() {
    setReportOpen(true);
  }
  function closeReport() {
    setReportOpen(false);
  }
  async function showProof() {
    try { setPhoto((await api('/orders/' + order.id + '/receipt-photo')).photo); }
    catch (e) { setError(e.message); }
  }
  return <section className={card}>
    <h2 className="text-lg font-bold">{t(order.status === 'DELIVERED' ? 'Did your parcel arrive?' : 'Your purchase reviews')}</h2>
    {order.status === 'DELIVERED' ? <>
      {reportSent && <p role="status" className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{t('You told the store this parcel has not arrived. The store will contact you.')}</p>}
      <FeedbackForm orderId={order.id} onSaved={onChange} onReportClick={openReport} reportSent={reportSent} />
      {reportOpen && !reportSent && <NotReceivedForm orderId={order.id} onSaved={onChange} onClose={closeReport} />}
    </> : <>
      {order.receipt?.deliveryRating && <p className="mt-2 text-sm">{t('Delivery rating')} · {order.receipt.deliveryRating} / 5</p>}
      {order.receipt?.hasPhoto && <button type="button" className="mt-2 text-sm underline" onClick={photo ? () => setPhoto('') : showProof}>{t(photo ? 'Hide receipt photo' : 'View receipt photo')}</button>}
      {photo && <img src={photo} alt={t('Receipt photo')} className="mt-2 max-h-64 rounded-xl object-contain" />}
      {items?.map(item => <div key={item.id} className="mt-3 border-t border-slate-200 pt-3">
        <Link className="font-semibold hover:underline" to={'/products/' + item.id}>{item.name}</Link>
        {item.stars ? <p role="status" className="mt-1 text-sm">{t('Your rating')} · {item.stars} / 5</p> :
          edit === item.id ? <FeedbackForm orderId={order.id} item={item} onSaved={() => { setEdit(''); setRev(v => v + 1); }} /> :
          <button className="ml-3 text-sm font-semibold text-indigo-700 underline" onClick={() => setEdit(item.id)}>{t('Write a review')}</button>}
      </div>)}
    </>}
    {error && <p role="alert">{t(error)} <button onClick={() => setRev(v => v + 1)}>{t('Try again')}</button></p>}
  </section>;
}

export function ProductReviews({ product }) {
  const t = useTranslation();
  const [stars, setStars] = useState('');
  const [withPhoto, setWithPhoto] = useState(false);
  const [page, setPage] = useState(1);
  const [response, setResponse] = useState(null);
  const [retry, setRetry] = useState(0);
  const id = idOf(product);
  const key = JSON.stringify([id, stars, withPhoto, page, retry]);
  const result = response?.key === key ? response.result : null;
  const error = response?.key === key ? response.error : null;
  useEffect(() => {
    let active = true;
    api('/products/' + id + '/reviews', { params: { stars, photo: withPhoto, page } }).then(r => { if (active) setResponse({ key, result: r }); })
      .catch(e => { if (active) setResponse({ key, error: e.message }); });
    return () => { active = false; };
  }, [id, stars, withPhoto, page, key]);
  const articles = product.externalReviews || [];
  return <section id="reviews" className={card + ' mt-6 scroll-mt-24'}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-bold">{t('Customer reviews')} <span className="text-base font-normal">({product.reviewCount ?? 0})</span></h2>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <select className={control} aria-label={t('Product rating')} value={stars} onChange={e => { setPage(1); setStars(e.target.value); }}>
          <option value="">{t('All ratings')}</option>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} ★</option>)}
        </select>
        <label><input type="checkbox" checked={withPhoto} onChange={e => { setPage(1); setWithPhoto(e.target.checked); }} /> {t('With photos')}</label>
      </div>
    </div>
    {error ? <p role="alert">{t(error)} <button onClick={() => setRetry(v => v + 1)}>{t('Try again')}</button></p> : !result ? <p>{t('Loading…')}</p> :
      result.items.length === 0 ? <p className="my-4 text-sm text-slate-600">{t(stars || withPhoto ? 'No matching reviews.' : 'No reviews yet. Buyers can review from their completed order.')}</p> :
      result.items.map(r => <article key={r._id} className="mt-4 border-t border-slate-200 pt-4">
        <span className="font-bold text-amber-700">{r.stars} / 5 ★</span> <span className="text-sm text-slate-600"> · {t('Verified purchase')} · {dateText(r.createdAt)}</span>
        {r.comment && <p className="mt-1 whitespace-pre-line break-words">{r.comment}</p>}
        {r.hasPhoto && <a href={apiBase + '/cdn/reviews/' + r._id} target="_blank" rel="noreferrer"><img className="mt-2 h-28 rounded-lg" src={apiBase + '/cdn/reviews/' + r._id} alt={t('Buyer photo')} loading="lazy" /></a>}
        {r.reply && <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm"><strong>{t('Store reply')}</strong> · {r.reply}</p>}
      </article>)}
    {result?.total > 10 && <div className="mt-3 flex gap-4"><button disabled={page === 1} onClick={() => setPage(p => p - 1)}>{t('Previous')}</button><span>{page} / {Math.ceil(result.total / 10)}</span><button disabled={page * 10 >= result.total} onClick={() => setPage(p => p + 1)}>{t('Next')}</button></div>}
    <div className="mt-5 border-t border-slate-200 pt-4"><h3 className="font-bold">{t('Independent reviews')}</h3>
      {articles.map(article => <a key={article.url} href={article.url} target="_blank" rel="noreferrer" className="mr-4 inline-block py-2 text-sm text-indigo-700 underline">{article.title} ↗</a>)}
      <a className="inline-block py-2 text-sm text-indigo-700 underline" target="_blank" rel="noreferrer" href={'https://www.youtube.com/results?search_query=' + encodeURIComponent(product.name + ' review')}>{t('Find video reviews on YouTube')} ↗</a>
    </div>
  </section>;
}

