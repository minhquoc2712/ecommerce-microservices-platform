// Order processing page. It has 2 parts:
//   1. OrderDetailCard : details of one order, with the Ship / Delivered / Cancel buttons
//   2. OrdersPage      : the order list, with status filter and paging

import { useState } from 'react'
import { api, getErrorMessage } from './api'
import { useFetch } from './useFetch'
import type { Money, OrderDetail, OrderStatus, PaymentStatus, ShowMessage } from './types'

const ALL_STATUSES: OrderStatus[] = ['PENDING', 'SHIPPED', 'DELIVERED', 'CANCELLED']
const CARRIER_PRESETS = ['GHN', 'GHTK', 'Viettel Post', 'Ahamove (2h)', 'Self-delivery']

// CSS class name (color) for each status (defined in admin.css).
function getBadgeColor(status: OrderStatus | PaymentStatus | undefined): string {
  if (status === 'PENDING') return 'amber'
  if (status === 'SHIPPED') return 'blue'
  if (status === 'DELIVERED') return 'green'
  if (status === 'SUCCESS') return 'green'
  if (status === 'FAILED') return 'red'
  return 'gray' // CANCELLED, or no information yet
}

function getPaymentBadge(paymentMethod?: string, paymentStatus?: PaymentStatus): { label: string; color: string } {
  if (paymentMethod === 'COD') {
    if (paymentStatus === 'SUCCESS') {
      return { label: 'COD · Collected', color: 'green' }
    }
    return { label: 'COD · Pay on delivery', color: 'amber' }
  }
  const statusText = paymentStatus || '-'
  return { label: `Online · ${statusText}`, color: getBadgeColor(paymentStatus) }
}

function formatMoney(money: Money): string {
  return '$' + money.amount.toFixed(2)
}

function formatDate(isoText: string): string {
  return new Date(isoText).toLocaleString('en-US')
}

function formatActorRole(role?: string): string {
  if (role === 'SELLER_ADMIN') return 'Admin'
  if (role === 'CUSTOMER') return 'Customer'
  return 'System'
}

/* ---------- 1. Details of one order ---------- */

interface OrderDetailCardProps {
  orderId: string
  showMessage: ShowMessage
  onOrderChanged: () => void // tells the list to reload after the order changes
}

function OrderDetailCard(props: OrderDetailCardProps) {
  const orderId = props.orderId
  const { data: order, error, loading, reload } = useFetch(() => api.getOrder(orderId), [orderId])

  const [showShipModal, setShowShipModal] = useState(false)
  const [carrier, setCarrier] = useState('GHN')
  const [trackingCode, setTrackingCode] = useState('')
  const [shipNote, setShipNote] = useState('')
  const [isSubmittingShip, setIsSubmittingShip] = useState(false)

  const [showCancelModal, setShowCancelModal] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false)

  // Run one action (deliver...). On success reload the detail and the list.
  async function runAction(action: () => Promise<OrderDetail>, successMessage: string) {
    try {
      await action()
      props.showMessage(successMessage, 'ok')
      reload()
      props.onOrderChanged()
    } catch (actionError) {
      props.showMessage(getErrorMessage(actionError), 'err')
    }
  }

  function handleOpenShipModal() {
    setCarrier('GHN')
    setTrackingCode('')
    setShipNote('')
    setShowShipModal(true)
  }

  async function handleConfirmShip() {
    setIsSubmittingShip(true)
    try {
      await api.shipOrder(orderId, {
        carrier: carrier.trim(),
        trackingCode: trackingCode.trim(),
        note: shipNote.trim(),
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
    await runAction(() => api.markOrderDelivered(orderId), msg)
  }

  function handleOpenCancelModal() {
    setCancelReason('Customer requested cancellation before dispatch')
    setShowCancelModal(true)
  }

  async function handleConfirmCancel() {
    setIsSubmittingCancel(true)
    try {
      await api.cancelOrder(orderId, cancelReason.trim())
      props.showMessage('Order cancelled and stock restored atomically', 'ok')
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
        <p className="adm-muted">Loading...</p>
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
        <p className="adm-err">{errorText}</p>
      </div>
    )
  }

  // Shipping is allowed when PENDING and either COD or online payment succeeded.
  const canShip = order.status === 'PENDING' && (order.paymentMethod === 'COD' || order.paymentStatus === 'SUCCESS')
  let shipButtonHint = ''
  if (!canShip) {
    shipButtonHint = 'Online orders can only be shipped after payment succeeds'
  }

  const paymentBadge = getPaymentBadge(order.paymentMethod, order.paymentStatus)

  return (
    <div className="adm-card">
      <h3>Order {order.id}</h3>

      <p>
        <span className={'adm-badge ' + getBadgeColor(order.status)}>{order.status}</span>{' '}
        <span className={'adm-badge ' + paymentBadge.color}>{paymentBadge.label}</span>
      </p>
      <p className="adm-muted">
        Customer: {order.userId} · Created {formatDate(order.createdAt)}
      </p>

      {order.deliveryInfo && (
        <p>
          Deliver to: {order.deliveryInfo.name} · {order.deliveryInfo.phone} · {order.deliveryInfo.address}
        </p>
      )}
      {order.cancelReason && <p className="adm-err">Cancellation reason: {order.cancelReason}</p>}

      {order.shipment && (
        <div className="adm-info-box">
          <div className="adm-info-title">3PL Shipment &amp; Tracking</div>
          <div className="adm-info-grid">
            <span>
              <strong>Carrier:</strong> {order.shipment.carrier || '—'}
            </span>
            <span>
              <strong>Tracking Code:</strong> {order.shipment.trackingCode || '—'}
            </span>
            {order.shipment.shippedAt && (
              <span>
                <strong>Shipped:</strong> {formatDate(order.shipment.shippedAt)}
              </span>
            )}
            {order.shipment.deliveredAt && (
              <span>
                <strong>Delivered:</strong> {formatDate(order.shipment.deliveredAt)}
              </span>
            )}
          </div>
          {order.shipment.note && (
            <p className="adm-muted" style={{ margin: '6px 0 0', fontSize: '12.5px' }}>
              Note: {order.shipment.note}
            </p>
          )}
        </div>
      )}

      <table className="adm-table">
        <thead>
          <tr>
            <th>Product</th>
            <th>SKU</th>
            <th>Qty</th>
            <th>Unit price</th>
            <th>Line total</th>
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
          <tr>
            <td colSpan={4}>
              <b>Total</b>
            </td>
            <td>
              <b>{formatMoney(order.totalAmount)}</b>
            </td>
          </tr>
        </tfoot>
      </table>

      <div className="adm-row">
        {order.status === 'PENDING' && (
          <button className="adm-btn primary" disabled={!canShip} title={shipButtonHint} onClick={handleOpenShipModal}>
            Ship order
          </button>
        )}
        {order.status === 'SHIPPED' && (
          <button className="adm-btn primary" onClick={handleMarkDelivered}>
            {order.paymentMethod === 'COD' ? 'Mark delivered & COD collected' : 'Mark delivered'}
          </button>
        )}
        {order.status === 'PENDING' && (
          <button className="adm-btn danger" onClick={handleOpenCancelModal}>
            Cancel order
          </button>
        )}
      </div>

      {order.statusHistory && order.statusHistory.length > 0 && (
        <div className="adm-timeline">
          <div className="adm-info-title">Status Timeline</div>
          <ul>
            {order.statusHistory.map((entry, idx) => (
              <li key={idx}>
                <span className={'adm-badge ' + getBadgeColor(entry.status)}>{entry.status}</span>
                <span className="adm-muted">{formatDate(entry.at)}</span>
                <span className="adm-timeline-actor">{formatActorRole(entry.actorRole)}</span>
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
              <h3>Dispatch Order #{order.id.slice(-6).toUpperCase()}</h3>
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
                Hand over this order to a shipping carrier and transition its status to <strong>SHIPPED</strong>.
                {order.paymentMethod === 'COD' && ' Cash on Delivery will be collected upon delivery.'}
              </p>

              <div className="adm-form">
                <div>
                  <span style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                    Carrier (3PL):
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
                  <span style={{ fontWeight: 600, fontSize: '13px' }}>Carrier name</span>
                  <input
                    type="text"
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    placeholder="e.g., GHN, GHTK, Viettel Post, Ahamove (2h)"
                    disabled={isSubmittingShip}
                  />
                </label>

                <label>
                  <span style={{ fontWeight: 600, fontSize: '13px' }}>Tracking Code (optional)</span>
                  <input
                    type="text"
                    value={trackingCode}
                    onChange={(e) => setTrackingCode(e.target.value)}
                    placeholder="e.g., GHN-884120"
                    disabled={isSubmittingShip}
                    autoFocus
                  />
                </label>

                <label>
                  <span style={{ fontWeight: 600, fontSize: '13px' }}>Dispatch Note (optional)</span>
                  <input
                    type="text"
                    value={shipNote}
                    onChange={(e) => setShipNote(e.target.value)}
                    placeholder="e.g., Fragile gaming gear — allow external box inspection"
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
                Cancel
              </button>
              <button
                type="button"
                className="adm-btn primary"
                disabled={isSubmittingShip}
                onClick={handleConfirmShip}
              >
                {isSubmittingShip ? 'Updating...' : 'Confirm Shipped'}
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
              <h3>Cancel Order #{order.id.slice(-6).toUpperCase()} &amp; Restock?</h3>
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
                This action transitions the order status to <strong>CANCELLED</strong> and atomically restores
                reserved inventory for all {order.items.length} line item(s).
              </p>
              <label className="adm-form" style={{ marginTop: '4px' }}>
                <span style={{ fontWeight: 600, fontSize: '13px' }}>Cancellation Reason (recorded in audit log):</span>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g., Customer requested specification change before dispatch"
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
                Keep Order
              </button>
              <button
                type="button"
                className="adm-btn danger"
                disabled={isSubmittingCancel}
                onClick={handleConfirmCancel}
              >
                {isSubmittingCancel ? 'Cancelling & Restocking...' : 'Confirm Cancellation'}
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
  showMessage: ShowMessage
}

export default function OrdersPage(props: OrdersPageProps) {
  const ITEMS_PER_PAGE = 10

  const [statusFilter, setStatusFilter] = useState('') // empty = all statuses
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)

  const { data, error, loading, reload } = useFetch(
    () =>
      api.listOrders({
        status: statusFilter,
        startDate,
        endDate,
        page: currentPage,
        limit: ITEMS_PER_PAGE,
      }),
    [statusFilter, startDate, endDate, currentPage],
  )

  function handleStatusFilterChange(newStatus: string) {
    setStatusFilter(newStatus)
    setCurrentPage(1)
    setSelectedOrderId(null)
  }

  function handleClearFilters() {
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

  const hasFilters = Boolean(statusFilter || startDate || endDate)

  return (
    <>
      {/* Filters: status + creation date range (UC9) */}
      <div className="adm-row wrap">
        <select value={statusFilter} onChange={(event) => handleStatusFilterChange(event.target.value)}>
          <option value="">All statuses</option>
          {ALL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Start date"
          title="Filter from date (startDate)"
          value={startDate}
          onChange={(event) => {
            setStartDate(event.target.value)
            setCurrentPage(1)
            setSelectedOrderId(null)
          }}
        />
        <input
          type="date"
          aria-label="End date"
          title="Filter to date (endDate)"
          value={endDate}
          onChange={(event) => {
            setEndDate(event.target.value)
            setCurrentPage(1)
            setSelectedOrderId(null)
          }}
        />
        {hasFilters && (
          <button type="button" className="adm-btn sm" onClick={handleClearFilters}>
            Clear filters
          </button>
        )}
        <button className="adm-btn" onClick={reload}>
          Reload
        </button>
      </div>

      {/* Order list table. Click a row to see its details. */}
      <div className="adm-card">
        {loading && <p className="adm-muted">Loading...</p>}
        {error && <p className="adm-err">{error.message}</p>}

        {data && (
          <>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((order) => {
                  let rowClass = 'clickable'
                  if (selectedOrderId === order.id) {
                    rowClass = 'clickable sel'
                  }
                  const rowPaymentBadge = getPaymentBadge(order.paymentMethod, order.paymentStatus)

                  return (
                    <tr key={order.id} className={rowClass} onClick={() => setSelectedOrderId(order.id)}>
                      <td>{order.id}</td>
                      <td>{order.userId}</td>
                      <td>
                        <span className={'adm-badge ' + getBadgeColor(order.status)}>{order.status}</span>
                      </td>
                      <td>
                        <span className={'adm-badge ' + rowPaymentBadge.color}>{rowPaymentBadge.label}</span>
                      </td>
                      <td>{formatMoney(order.totalAmount)}</td>
                      <td>{formatDate(order.createdAt)}</td>
                    </tr>
                  )
                })}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="adm-muted">
                      No orders found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="adm-row">
              <button className="adm-btn sm" disabled={currentPage <= 1} onClick={() => setCurrentPage(currentPage - 1)}>
                Previous
              </button>
              <span className="adm-muted">
                Page {currentPage}/{totalPages} ({data.total} orders)
              </span>
              <button
                className="adm-btn sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(currentPage + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>

      {/* Details of the selected order */}
      {selectedOrderId && (
        <OrderDetailCard
          key={selectedOrderId}
          orderId={selectedOrderId}
          showMessage={props.showMessage}
          onOrderChanged={reload}
        />
      )}
    </>
  )
}
