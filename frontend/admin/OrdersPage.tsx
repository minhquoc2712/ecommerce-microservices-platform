import { preparePhoto } from '../src/lib/photo'
import { formatPrice } from '../src/lib/pricing'
import { locale, useTranslation } from '../src/lib/preferences';
// Order processing page. It has 2 parts:
//   1. OrderDetailCard : details of one order, with the Ship / Delivered / Cancel buttons
//   2. OrdersPage      : the order list, with status filter and paging

import { orderStatusLabels } from '../src/lib/orderStatus'
import { useState } from 'react'
import { api, getErrorMessage, sendRequest } from './api'
import { useFetch } from './useFetch'
import type { Money, OrderDetail, OrderStatus, PaymentStatus, ShowMessage } from './types'

const ALL_STATUSES: OrderStatus[] = ['PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'DELIVERY_FAILED', 'COMPLETED', 'RETURN_REQUESTED', 'RETURNED', 'CANCELLED']
const CARRIER_PRESETS = ['GHN', 'GHTK', 'Viettel Post', 'Ahamove (2h)', 'Self-delivery']

// CSS class name (color) for each status (defined in admin.css).
function getBadgeColor(status: OrderStatus | PaymentStatus | undefined): string {
  if (status === 'PENDING') return 'amber'
  if (status === 'RETURN_REQUESTED') return 'amber'
  if (status === 'SHIPPED' || status === 'CONFIRMED') return 'blue'
  if (status === 'DELIVERED' || status === 'COMPLETED') return 'green'
  if (status === 'SUCCESS') return 'green'
  if (status === 'FAILED') return 'red'
  if (status === 'DELIVERY_FAILED') return 'red'
  return 'gray' // CANCELLED, or no information yet
}

function getPaymentBadge(paymentMethod?: string, paymentStatus?: PaymentStatus, status?: OrderStatus): { label: string; color: string } {
  if (paymentStatus === 'REFUND_PENDING') return { label: 'Refund pending', color: 'amber' }
  if (paymentStatus === 'REFUNDED') return { label: 'Refunded', color: 'gray' }
  if (paymentMethod === 'COD') {
    if (paymentStatus === 'SUCCESS') {
      return { label: 'COD · Collected', color: 'green' }
    }
    if (status && ['RETURN_REQUESTED', 'RETURNED', 'CANCELLED'].includes(status)) return { label: 'COD · Not collected', color: 'gray' }
    return { label: 'COD · Pay on delivery', color: 'amber' }
  }
  const statusText = paymentStatus || '-'
  return { label: `Online · ${statusText}`, color: getBadgeColor(paymentStatus) }
}

function formatMoney(money: Money): string {
  return formatPrice(money.amount)
}

function formatDate(isoText: string): string {
  return new Date(isoText).toLocaleString(locale())
}

function shortOrderCode(orderId: string): string {
  return '#' + orderId.slice(-6).toUpperCase()
}

function formatActorRole(role?: string): string {
  if (role === 'SELLER_ADMIN') return 'Admin'
  if (role === 'CUSTOMER') return 'Customer'
  return 'System'
}

/* ---------- 1. Details of one order ---------- */

interface OrderDetailCardProps {
  orderId: string
  revision: number
  showMessage: ShowMessage
  onOrderChanged: () => void // tells the list to reload after the order changes
}

function OrderDetailCard(props: OrderDetailCardProps) {
  const t = useTranslation();
  const orderId = props.orderId
  const { data: order, error, loading, reload } = useFetch(() => api.getOrder(orderId), [orderId, props.revision])

  const [showShipModal, setShowShipModal] = useState(false)
  const [carrier, setCarrier] = useState('GHN')
  const [trackingCode, setTrackingCode] = useState('')
  const [driver, setDriver] = useState('')
  const [phone, setPhone] = useState('')
  const [eta, setEta] = useState('')
  const [deliveryFile, setDeliveryFile] = useState<File>()
  const [proof, setProof] = useState('')
  const [shipNote, setShipNote] = useState('')
  const [isSubmittingShip, setIsSubmittingShip] = useState(false)

  const [showCancelModal, setShowCancelModal] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false)

  const [busy, setBusy] = useState(false)

  // Run one action (deliver...). On success reload the detail and the list.
  async function runAction(action: () => Promise<OrderDetail>, successMessage: string) {
    setBusy(true)
    try {
      await action()
      props.showMessage(successMessage, 'ok')
      reload()
      props.onOrderChanged()
    } catch (actionError) {
      props.showMessage(getErrorMessage(actionError), 'err')
      reload()
    } finally {
      setBusy(false)
    }
  }

  function handleOpenShipModal() {
    setCarrier('GHN')
    setTrackingCode('')
    setShipNote('')
    setDriver(''); setPhone(''); setEta('')
    setShowShipModal(true)
  }

  async function handleConfirmShip() {
    setIsSubmittingShip(true)
    try {
      await api.shipOrder(orderId, {
        carrier: carrier.trim(),
        trackingCode: trackingCode.trim(),
        note: shipNote.trim(), shipperName: driver.trim(), shipperPhone: phone.trim(), estimatedDate: eta,
      })
      props.showMessage('Order marked as SHIPPED', 'ok')
      setShowShipModal(false)
      reload()
      props.onOrderChanged()
    } catch (actionError) {
      props.showMessage(getErrorMessage(actionError), 'err')
    } finally {
      setIsSubmittingShip(false)
    }
  }

  async function handleMarkDelivered() {
    const msg =
      order?.paymentMethod === 'COD'
        ? 'Order marked as DELIVERED and COD payment recorded'
        : 'Order marked as DELIVERED'
    await runAction(async () => deliveryFile ? sendRequest('PATCH', '/admin/orders/' + orderId + '/status', {
      status: 'DELIVERED', photo: await preparePhoto(deliveryFile),
    }) : api.markOrderDelivered(orderId), msg)
  }

  function handleOpenCancelModal() {
    setCancelReason('Customer requested cancellation before dispatch')
    setShowCancelModal(true)
  }

  async function handleConfirmCancel() {
    setIsSubmittingCancel(true)
    try {
      await api.cancelOrder(orderId, cancelReason.trim())
      props.showMessage('Order cancelled and stock restored', 'ok')
      setShowCancelModal(false)
      reload()
      props.onOrderChanged()
    } catch (actionError) {
      props.showMessage(getErrorMessage(actionError), 'err')
    } finally {
      setIsSubmittingCancel(false)
    }
  }

  if (loading) {
    return (
      <div className="adm-card">
        <p className="adm-muted">{t("Loading...")}</p>
      </div>
    )
  }
  if (error || !order) {
    let errorText = 'Could not load the order'
    if (error) {
      errorText = error.message
    }
    return (
      <div className="adm-card">
        <p className="adm-err">{t(errorText)}</p>
      </div>
    )
  }

  // Shipping is allowed when PENDING and either COD or online payment succeeded.
  const canShip = order.paymentMethod === 'COD' || order.paymentStatus === 'SUCCESS'
  let shipButtonHint = ''
  if (!canShip) {
    shipButtonHint = 'Online orders can only be shipped after payment succeeds'
  }

  const paymentBadge = getPaymentBadge(order.paymentMethod, order.paymentStatus, order.status)

  const customerDisplayName =
    order.customerName || order.deliveryInfo?.name || order.customerEmail || order.userId

  return (
    <div className="adm-card">
      <h3>
        {t("Order")} {shortOrderCode(order.id)}{' '}
        <span className="adm-muted" style={{ fontSize: '12px', fontWeight: 400, fontFamily: 'monospace' }}>
          ({order.id})
        </span>
      </h3>

      <p>
        <span className={'adm-badge ' + getBadgeColor(order.status)}>{t(orderStatusLabels[order.status])}</span>{' '}
        <span className={'adm-badge ' + paymentBadge.color}>{t(paymentBadge.label)}</span>
      </p>
      <p className="adm-muted">
        {t("Customer:")} <strong style={{ color: '#1e293b' }}>{customerDisplayName}</strong>
        {order.customerEmail && order.customerEmail !== customerDisplayName ? ` (${order.customerEmail})` : ''} {t("· Created")}{' '}
        {formatDate(order.createdAt)}
      </p>

      {order.notReceivedReport && (
        <p className="adm-err">
          {t('Customer reports the parcel has not arrived.')} {formatDate(order.notReceivedReport.reportedAt)}
          {order.notReceivedReport.note ? ' — ' + order.notReceivedReport.note : ''}
        </p>
      )}
      {order.receipt?.deliveryRating && <p>{t('Delivery rating')} · {order.receipt.deliveryRating}/5</p>}
      {order.receipt?.hasPhoto && <button className="adm-btn" onClick={async () => {
        try { setProof(proof ? '' : (await sendRequest<{photo:string}>('GET', '/orders/' + orderId + '/receipt-photo')).photo) }
        catch (e) { props.showMessage(getErrorMessage(e), 'err') }
      }}>{t(proof ? 'Hide receipt photo' : 'View receipt photo')}</button>}
      {order.receipt?.hasPhoto && proof && <img src={proof} alt={t('Receipt photo')} style={{maxHeight:240}} />}
      {order.deliveryInfo && (
        <p>
          {t("Deliver to:")} {order.deliveryInfo.name} · {order.deliveryInfo.phone} · {order.deliveryInfo.address}
        </p>
      )}
      {order.cancelReason && <p className="adm-err">{t("Cancellation reason:")} {order.cancelReason}</p>}

      {order.shipment && (
        <div className="adm-info-box">
          <div className="adm-info-title">{t("3PL Shipment & Tracking")}</div>
          <div className="adm-info-grid">
            <span>
              <strong>{t("Carrier:")}</strong> {order.shipment.carrier || '—'}
            </span>
            <span>
              <strong>{t("Tracking Code:")}</strong> {order.shipment.trackingCode || '—'}
            </span>
            {order.shipment.shippedAt && (
              <span>
                <strong>{t("Shipped:")}</strong> {formatDate(order.shipment.shippedAt)}
              </span>
            )}
            {order.shipment.deliveredAt && (
              <span>
                <strong>{t("Delivered:")}</strong> {formatDate(order.shipment.deliveredAt)}
              </span>
            )}
          </div>
          {order.shipment.note && (
            <p className="adm-muted" style={{ margin: '6px 0 0', fontSize: '12.5px' }}>
              {t("Note:")} {order.shipment.note}
            </p>
          )}
        </div>
      )}

      <table className="adm-table">
        <thead>
          <tr>
            <th>{t("Product")}</th>
            <th>SKU</th>
            <th>{t("Qty")}</th>
            <th>{t("Unit price")}</th>
            <th>{t("Line total")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.variantId}>
              <td>{item.productName}</td>
              <td>{item.sku}</td>
              <td>{item.quantity}</td>
              <td>{formatMoney(item.unitPrice)}</td>
              <td>{formatMoney(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {order.couponCode && order.discountAmount && (
            <tr>
              <td colSpan={4}>{t("Coupon")} {order.couponCode}</td>
              <td>-{formatMoney(order.discountAmount)}</td>
            </tr>
          )}
          <tr>
            <td colSpan={4}>
              <b>{t("Total")}</b>
            </td>
            <td>
              <b>{formatMoney(order.totalAmount)}</b>
            </td>
          </tr>
        </tfoot>
      </table>

      <div className="adm-row">
        {order.paymentStatus === 'REFUND_PENDING' && <button className="adm-btn" disabled={busy}
          onClick={() => runAction(() => sendRequest('POST', '/admin/orders/' + order.id + '/refund'), 'Refund recorded by the store.')}>{t('Record refund')}</button>}
        {order.status === 'PENDING' && (
          <button className="adm-btn primary" disabled={!canShip || busy} title={shipButtonHint}
            onClick={() => runAction(() => api.advanceOrder(orderId, 'CONFIRMED'), 'Order accepted for packing')}>
            {t("Accept order")}
          </button>
        )}
        {order.status === 'RETURN_REQUESTED' && (
          <button className="adm-btn primary" disabled={busy}
            onClick={() => runAction(() => api.advanceOrder(orderId, 'RETURNED'), 'Return received and stock restored')}>
            {t("Confirm parcel returned to stock")}
          </button>
        )}
        {order.status === 'CONFIRMED' && (
          <button className="adm-btn primary" disabled={!canShip} title={shipButtonHint} onClick={handleOpenShipModal}>
            {t("Ship order")}
          </button>
        )}
        {['SHIPPED', 'DELIVERY_FAILED'].includes(order.status) && <label>{t('Delivery photo (optional)')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setDeliveryFile(e.target.files?.[0])} /></label>}
        {order.status === 'SHIPPED' && (
          <button className="adm-btn primary" disabled={busy} onClick={handleMarkDelivered}>
            {order.paymentMethod === 'COD' ? t('Mark delivered & COD collected') : t('Mark delivered')}
          </button>
        )}
        {order.status === 'DELIVERY_FAILED' && (
          <button className="adm-btn primary" disabled={busy} onClick={handleMarkDelivered}>
            {t('Redeliver')}
          </button>
        )}
        {order.status === 'PENDING' && (
          <button className="adm-btn danger" onClick={handleOpenCancelModal}>
            {t("Cancel order")}
          </button>
        )}
      </div>

      {order.statusHistory && order.statusHistory.length > 0 && (
        <div className="adm-timeline">
          <div className="adm-info-title">{t("Status Timeline")}</div>
          <ul>
            {order.statusHistory.map((entry, idx) => (
              <li key={idx}>
                <span className={'adm-badge ' + getBadgeColor(entry.status)}>{t(orderStatusLabels[entry.status])}</span>
                <span className="adm-muted">{formatDate(entry.at)}</span>
                <span className="adm-timeline-actor">{t(formatActorRole(entry.actorRole))}</span>
                {entry.note && <span className="adm-timeline-note">— {entry.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Dispatch Modal: Hand over order to 3PL carrier (PENDING -> SHIPPED) */}
      {showShipModal && (
        <div className="adm-modal-backdrop" onClick={() => !isSubmittingShip && setShowShipModal(false)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>{t("Dispatch Order #")}{order.id.slice(-6).toUpperCase()}</h3>
              <button
                type="button"
                className="adm-modal-close"
                disabled={isSubmittingShip}
                onClick={() => setShowShipModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="adm-modal-body">
              <p style={{ margin: 0 }}>
                {t("Hand over this order to a shipping carrier and transition its status to")} <strong>{t("SHIPPED")}</strong>.
                {order.paymentMethod === 'COD' && ' Cash on Delivery will be collected upon delivery.'}
              </p>

              <div className="adm-form">
                <div>
                  <span style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                    {t("Carrier (3PL):")}
                  </span>
                  <div className="adm-chip-row">
                    {CARRIER_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className={'adm-chip' + (carrier === preset ? ' active' : '')}
                        disabled={isSubmittingShip}
                        onClick={() => setCarrier(preset)}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <label>
                  <span style={{ fontWeight: 600, fontSize: '13px' }}>{t("Carrier name")}</span>
                  <input
                    type="text"
                    value={carrier} maxLength={100}
                    onChange={(e) => setCarrier(e.target.value)}
                    placeholder={t("e.g., GHN, GHTK, Viettel Post, Ahamove (2h)")}
                    disabled={isSubmittingShip}
                  />
                </label>

                <label>
                  <span style={{ fontWeight: 600, fontSize: '13px' }}>{t("Tracking Code (optional)")}</span>
                  <input
                    type="text"
                    value={trackingCode} maxLength={100}
                    onChange={(e) => setTrackingCode(e.target.value)}
                    placeholder={t("e.g., GHN-884120")}
                    disabled={isSubmittingShip}
                    autoFocus
                  />
                </label>

                <label>{t('Courier name')}<input maxLength={100} value={driver} onChange={e => setDriver(e.target.value)} /></label>
                <label>{t('Courier phone')}<input type="tel" maxLength={40} value={phone} onChange={e => setPhone(e.target.value)} /></label>
                <label>{t('Estimated delivery')}<input type="date" value={eta} onChange={e => setEta(e.target.value)} /></label>
                <label>
                  <span style={{ fontWeight: 600, fontSize: '13px' }}>{t("Dispatch Note (optional)")}</span>
                  <input
                    type="text"
                    value={shipNote} maxLength={255}
                    onChange={(e) => setShipNote(e.target.value)}
                    placeholder={t("e.g., Fragile gaming gear — allow external box inspection")}
                    disabled={isSubmittingShip}
                  />
                </label>
              </div>
            </div>
            <div className="adm-modal-footer">
              <button
                type="button"
                className="adm-btn"
                disabled={isSubmittingShip}
                onClick={() => setShowShipModal(false)}
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                className="adm-btn primary"
                disabled={isSubmittingShip}
                onClick={handleConfirmShip}
              >
                {isSubmittingShip ? t('Updating...') : t('Confirm Shipped')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Screen A6 Modal: Cancel Order & Concurrency Guard (UC9, UC11) */}
      {showCancelModal && (
        <div className="adm-modal-backdrop" onClick={() => !isSubmittingCancel && setShowCancelModal(false)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>{t("Cancel Order #")}{order.id.slice(-6).toUpperCase()} {t("& Restock?")}</h3>
              <button
                type="button"
                className="adm-modal-close"
                disabled={isSubmittingCancel}
                onClick={() => setShowCancelModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="adm-modal-body">
              <p>
                {t("This action transitions the order status to")} <strong>{t("CANCELLED")}</strong> {t("and atomically restores reserved inventory for all")} {order.items.length} {t("line item(s).")}
              </p>
              <label className="adm-form" style={{ marginTop: '4px' }}>
                <span style={{ fontWeight: 600, fontSize: '13px' }}>{t("Cancellation Reason (recorded in audit log):")}</span>
                <input
                  type="text"
                  value={cancelReason} maxLength={255}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder={t("e.g., Customer requested specification change before dispatch")}
                  disabled={isSubmittingCancel}
                  autoFocus
                />
              </label>
            </div>
            <div className="adm-modal-footer">
              <button
                type="button"
                className="adm-btn"
                disabled={isSubmittingCancel}
                onClick={() => setShowCancelModal(false)}
              >
                {t("Keep Order")}
              </button>
              <button
                type="button"
                className="adm-btn danger"
                disabled={isSubmittingCancel}
                onClick={handleConfirmCancel}
              >
                {isSubmittingCancel ? t('Cancelling & Restocking...') : t('Confirm Cancellation')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- 2. Order list ---------- */

interface OrdersPageProps {
  initialStatus?: string
  showMessage: ShowMessage
}

export default function OrdersPage(props: OrdersPageProps) {
  const t = useTranslation();
  const ITEMS_PER_PAGE = 10

  const [statusFilter, setStatusFilter] = useState(props.initialStatus || '') // empty = all statuses
  const [lookup, setLookup] = useState('')
  const [input, setInput] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [revision, setRevision] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)

  const { data, error, loading, reload } = useFetch(
    () =>
      api.listOrders({
        status: statusFilter, lookup,
        startDate,
        endDate,
        page: currentPage,
        limit: ITEMS_PER_PAGE,
      }),
    [statusFilter, lookup, startDate, endDate, currentPage],
  )

  function handleStatusFilterChange(newStatus: string) {
    setStatusFilter(newStatus)
    setCurrentPage(1)
    setSelectedOrderId(null)
  }

  function handleClearFilters() {
    setLookup('')
    setInput('')
    setStatusFilter('')
    setStartDate('')
    setEndDate('')
    setCurrentPage(1)
    setSelectedOrderId(null)
  }

  let totalPages = 1
  if (data) {
    totalPages = Math.max(1, Math.ceil(data.total / ITEMS_PER_PAGE))
  }

  const hasFilters = Boolean(lookup || input || statusFilter || startDate || endDate)

  return (
    <>
      {/* Filters: status + creation date range (UC9) */}
      <div className="adm-row wrap">
        <form className="adm-row" onSubmit={(event) => {
          event.preventDefault()
          setLookup(input.trim())
          setCurrentPage(1)
          setSelectedOrderId(null)
        }}>
          <input aria-label={t("Order or tracking code")} placeholder={t("Order or tracking code")} maxLength={100}
            value={input} onChange={(event) => setInput(event.target.value)} />
          <button className="adm-btn" type="submit">{t("Find order")}</button>
        </form>
        <select aria-label={t("Order status")} value={statusFilter} onChange={(event) => handleStatusFilterChange(event.target.value)}>
          <option value="">{t("All statuses")}</option>
          {ALL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(orderStatusLabels[status])}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label={t("Start date")}
          title={t("Filter from date (startDate)")}
          value={startDate}
          onChange={(event) => {
            setStartDate(event.target.value)
            setCurrentPage(1)
            setSelectedOrderId(null)
          }}
        />
        <input
          type="date"
          aria-label={t("End date")}
          title={t("Filter to date (endDate)")}
          value={endDate}
          onChange={(event) => {
            setEndDate(event.target.value)
            setCurrentPage(1)
            setSelectedOrderId(null)
          }}
        />
        {hasFilters && (
          <button type="button" className="adm-btn sm" onClick={handleClearFilters}>
            {t("Clear filters")}
          </button>
        )}
        <button className="adm-btn" onClick={() => { reload(); setRevision(v => v + 1) }}>
          {t("Reload")}
        </button>
      </div>

      {/* Order list table. Click a row to see its details. */}
      <div className="adm-card">
        {loading && <p className="adm-muted">{t("Loading...")}</p>}
        {error && <p className="adm-err">{t(error.message)}</p>}

        {data && (
          <>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>{t("Order ID")}</th>
                  <th>{t("Customer")}</th>
                  <th>{t("Status")}</th>
                  <th>{t("Payment")}</th>
                  <th>{t("Total")}</th>
                  <th>{t("Created")}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((order) => {
                  let rowClass = 'clickable'
                  if (selectedOrderId === order.id) {
                    rowClass = 'clickable sel'
                  }
                  const rowPaymentBadge = getPaymentBadge(order.paymentMethod, order.paymentStatus, order.status)

                  const customerName = order.customerName || order.customerEmail || order.userId
                  const customerSub = [
                    order.customerPhone,
                    order.customerEmail && order.customerEmail !== customerName ? order.customerEmail : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')

                  return (
                    <tr key={order.id} className={rowClass} onClick={() => setSelectedOrderId(order.id)}>
                      <td>
                        <button className="adm-btn sm" onClick={() => setSelectedOrderId(order.id)}>{shortOrderCode(order.id)}</button> {order.trackingCode && <small>{order.trackingCode}</small>}
                        <div className="adm-muted" style={{ fontSize: '11px', fontFamily: 'monospace' }}>
                          {order.id}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#1e293b' }}>{customerName}</div>
                        <div className="adm-muted" style={{ fontSize: '11px' }}>
                          {customerSub || order.userId}
                        </div>
                      </td>
                      <td>
                        <span className={'adm-badge ' + getBadgeColor(order.status)}>{t(orderStatusLabels[order.status])}</span>
                      </td>
                      <td>
                        <span className={'adm-badge ' + rowPaymentBadge.color}>{t(rowPaymentBadge.label)}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{formatMoney(order.totalAmount)}</div>
                        {typeof order.itemCount === 'number' && order.itemCount > 0 && (
                          <div className="adm-muted" style={{ fontSize: '11px' }}>
                            {order.itemCount} {t(order.itemCount === 1 ? 'item' : 'items')}
                          </div>
                        )}
                      </td>
                      <td>{formatDate(order.createdAt)}</td>
                    </tr>
                  )
                })}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="adm-muted">
                      {t("No orders found.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="adm-row">
              <button className="adm-btn sm" disabled={currentPage <= 1} onClick={() => setCurrentPage(currentPage - 1)}>
                {t("Previous")}
              </button>
              <span className="adm-muted">
                {t("Page")} {currentPage}/{totalPages} ({data.total} {t("orders)")}
              </span>
              <button
                className="adm-btn sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(currentPage + 1)}
              >
                {t("Next")}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Details of the selected order */}
      {selectedOrderId && (
        <OrderDetailCard
          key={selectedOrderId}
          revision={revision}
          orderId={selectedOrderId}
          showMessage={props.showMessage}
          onOrderChanged={reload}
        />
      )}
    </>
  )
}
