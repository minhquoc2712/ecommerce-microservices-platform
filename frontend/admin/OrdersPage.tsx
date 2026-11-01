// Order processing page. It has 2 parts:
//   1. OrderDetailCard : details of one order, with the Ship / Delivered / Cancel buttons
//   2. OrdersPage      : the order list, with status filter and paging

import { useState } from 'react'
import { api, getErrorMessage } from './api'
import { useFetch } from './useFetch'
import type { Money, OrderDetail, OrderStatus, PaymentStatus, ShowMessage } from './types'

const ALL_STATUSES: OrderStatus[] = ['PENDING', 'SHIPPED', 'DELIVERED', 'CANCELLED']

// CSS class name (color) for each status (defined in admin.css).
function getBadgeColor(status: OrderStatus | PaymentStatus | undefined): string {
  if (status === 'PENDING') return 'amber'
  if (status === 'SHIPPED') return 'blue'
  if (status === 'DELIVERED') return 'green'
  if (status === 'SUCCESS') return 'green'
  if (status === 'FAILED') return 'red'
  return 'gray' // CANCELLED, or no information yet
}

function formatMoney(money: Money): string {
  return '$' + money.amount.toFixed(2)
}

function formatDate(isoText: string): string {
  return new Date(isoText).toLocaleString('en-US')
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

  // Run one action (ship, cancel...). On success reload the detail and the list.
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

  async function handleShip() {
    await runAction(() => api.shipOrder(orderId), 'Order marked as SHIPPED')
  }

  async function handleMarkDelivered() {
    await runAction(() => api.markOrderDelivered(orderId), 'Order marked as DELIVERED')
  }

  async function handleCancel() {
    const reason = prompt('Cancellation reason (optional):')
    if (reason === null) {
      return // the user closed the dialog
    }
    await runAction(() => api.cancelOrder(orderId, reason.trim()), 'Order cancelled and stock restored')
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

  // Shipping is only allowed when the order is PENDING and payment has succeeded.
  const canShip = order.status === 'PENDING' && order.paymentStatus === 'SUCCESS'
  let shipButtonHint = ''
  if (!canShip) {
    shipButtonHint = 'Can only ship after payment succeeds'
  }

  let paymentText = '-'
  if (order.paymentStatus) {
    paymentText = order.paymentStatus
  }

  return (
    <div className="adm-card">
      <h3>Order {order.id}</h3>

      <p>
        <span className={'adm-badge ' + getBadgeColor(order.status)}>{order.status}</span>{' '}
        <span className={'adm-badge ' + getBadgeColor(order.paymentStatus)}>Payment: {paymentText}</span>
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
          <button className="adm-btn primary" disabled={!canShip} title={shipButtonHint} onClick={handleShip}>
            Ship order
          </button>
        )}
        {order.status === 'SHIPPED' && (
          <button className="adm-btn primary" onClick={handleMarkDelivered}>
            Mark delivered
          </button>
        )}
        {order.status === 'PENDING' && (
          <button className="adm-btn danger" onClick={handleCancel}>
            Cancel order
          </button>
        )}
      </div>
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
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)

  const { data, error, loading, reload } = useFetch(
    () => api.listOrders({ status: statusFilter, page: currentPage, limit: ITEMS_PER_PAGE }),
    [statusFilter, currentPage],
  )

  function handleStatusFilterChange(newStatus: string) {
    setStatusFilter(newStatus)
    setCurrentPage(1)
    setSelectedOrderId(null)
  }

  let totalPages = 1
  if (data) {
    totalPages = Math.max(1, Math.ceil(data.total / ITEMS_PER_PAGE))
  }

  return (
    <>
      {/* Filter */}
      <div className="adm-row wrap">
        <select value={statusFilter} onChange={(event) => handleStatusFilterChange(event.target.value)}>
          <option value="">All statuses</option>
          {ALL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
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
                  let paymentText = '-'
                  if (order.paymentStatus) {
                    paymentText = order.paymentStatus
                  }

                  return (
                    <tr key={order.id} className={rowClass} onClick={() => setSelectedOrderId(order.id)}>
                      <td>{order.id}</td>
                      <td>{order.userId}</td>
                      <td>
                        <span className={'adm-badge ' + getBadgeColor(order.status)}>{order.status}</span>
                      </td>
                      <td>
                        <span className={'adm-badge ' + getBadgeColor(order.paymentStatus)}>{paymentText}</span>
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
