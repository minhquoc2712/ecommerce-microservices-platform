import { useState } from 'react'
import { formatPrice } from '../src/lib/pricing'
import { useTranslation } from '../src/lib/preferences'
import { getErrorMessage, sendRequest } from './api'
import { useFetch } from './useFetch'
import type { ShowMessage } from './types'

type Overview = { pending: number, returns: number, lowStock: number, total: number, trend: {day: string, amount: number}[] }
type Review = { _id: string, topic?:string, message?:string, productId?: {name:string}, stars:number, comment:string, hasPhoto:boolean, reply:string, hidden?:boolean }

export function OverviewPage({ openReturns }: {openReturns: () => void}) {
  const t = useTranslation()
  const [days, setDays] = useState(7)
  const {data, error, reload} = useFetch(() => sendRequest<Overview>('GET', '/admin/overview?days=' + days), [days])
  return <section className="adm-card"><h2>{t('Overview')}</h2>
    <select aria-label={t('Period')} value={days} onChange={e => setDays(Number(e.target.value))}><option value="7">{t('7 days')}</option><option value="30">{t('30 days')}</option></select>
    {error && <p role="alert">{t(error.message)} <button onClick={reload}>{t('Try again')}</button></p>}
    {data && <>
      <div className="adm-row wrap">{[[t('Delivered order value'), formatPrice(data.total)], [t('Awaiting confirmation'), data.pending], [t('Returns awaiting processing'), data.returns], [t('Variants below 5 units'), data.lowStock]].map(([label,value]) =>
        <div className="adm-kpi-card" key={label}><span>{label}</span><h3>{value}</h3></div>)}</div>
      <button className="adm-btn" onClick={openReturns}>{t('Process returns')}</button>
      <h3>{t('Delivered order value by day')}</h3>
      <table className="adm-table"><tbody>{data.trend.map(row => <tr key={row.day}><th>{row.day}</th>
        <td><meter aria-label={row.day} value={row.amount} max={Math.max(1, ...data.trend.map(r => r.amount))} style={{width:'80%'}} /></td><td>{formatPrice(row.amount)}</td></tr>)}</tbody></table>
    </>}
  </section>
}

function ReviewReply({ review, reload, showMessage, support }: {support:boolean, review:Review, reload:()=>void, showMessage:ShowMessage}) {
  const t = useTranslation()
  const [reply, setReply] = useState(review.reply)
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try { await sendRequest('PATCH', (support ? '/admin/support/tickets/' : '/admin/reviews/') + review._id, {reply}); reload() }
    catch(e) { showMessage(getErrorMessage(e), 'err') }
    finally { setBusy(false) }
  }
  async function toggleHidden() {
    setBusy(true)
    try { await sendRequest('PATCH', '/admin/reviews/' + review._id, { hidden: !review.hidden }); reload() }
    catch(e) { showMessage(getErrorMessage(e), 'err') }
    finally { setBusy(false) }
  }
  return <article className="adm-card"><h3>{support ? t(review.topic || '') : review.productId?.name + ' · ' + review.stars + '/5 ★'} {!support && <span className={'adm-badge ' + (review.hidden ? 'gray' : 'green')}>{t(review.hidden ? 'Hidden' : 'Visible')}</span>}</h3>
    <p>{support ? review.message : review.comment}</p>
    {review.hasPhoto && <img alt={t('Buyer photo')} style={{height:90}} src={(import.meta.env.VITE_API_URL ?? '/api/v1') + '/cdn/reviews/' + review._id} />}
    <label>{t('Store reply')}<textarea maxLength={1500} value={reply} onChange={e => setReply(e.target.value)} /></label>
    <div className="adm-row">
      <button className="adm-btn" disabled={busy || reply === review.reply} onClick={save}>{t('Save reply')}</button>
      {!support && <button className="adm-btn" disabled={busy} onClick={toggleHidden}>{t(review.hidden ? 'Show on storefront' : 'Hide from storefront')}</button>}
    </div>
  </article>
}

export function FeedbackPage({ showMessage, openReturns }: {showMessage:ShowMessage, openReturns:()=>void}) {
  const t = useTranslation()
  const [support, setSupport] = useState(false)
  const [page, setPage] = useState(1)
  const {data,error,reload} = useFetch(() => sendRequest<{ items:Review[], total:number }>('GET', (support ? '/admin/support/tickets?page=' : '/admin/reviews?page=') + page), [page,support])
  return <section className="adm-card"><h2>{t('Reviews & returns')}</h2>
    <button className="adm-btn" onClick={openReturns}>{t('Process returns')}</button>
    {error && <p role="alert">{t(error.message)} <button onClick={reload}>{t('Try again')}</button></p>}
    <button className="adm-btn" onClick={() => { setSupport(!support); setPage(1) }}>{t(support ? 'Customer reviews' : 'Support inbox')}</button>
    {support && <h3>{t('Support inbox')}</h3>}
    {data?.total === 0 && <p>{t(support ? 'No messages yet.' : 'No reviews yet')}</p>}
    {data?.items.map(r => <ReviewReply support={support} key={r._id + r.reply} review={r} reload={reload} showMessage={showMessage} />)}
    {data && data.total > 20 && <div className="adm-row"><button disabled={page === 1} onClick={() => setPage(p => p-1)}>{t('Previous')}</button>{page}<button disabled={page*20>=data.total} onClick={() => setPage(p => p+1)}>{t('Next')}</button></div>}
  </section>
}

