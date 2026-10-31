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
  return new Date(isoText).toLocaleString('vi-VN')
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
    await runAction(() => api.shipOrder(orderId), 'Đã chuyển sang SHIPPED')
  }

  async function handleMarkDelivered() {
    await runAction(() => api.markOrderDelivered(orderId), 'Đã chuyển sang DELIVERED')
  }

  async function handleCancel() {
    const reason = prompt('Lý do hủy (có thể để trống):')
    if (reason === null) {
      return // the user closed the dialog
    }
    await runAction(() => api.cancelOrder(orderId, reason.trim()), 'Đã hủy đơn và hoàn kho')
  }

  if (loading) {
    return (
      <div className="adm-card">
        <p className="adm-muted">Đang tải...</p>
      </div>
    )
  }
  if (error || !order) {
    let errorText = 'Không tải được đơn hàng'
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
    shipButtonHint = 'Chỉ giao hàng khi thanh toán thành công'
  }

  let paymentText = '-'
  if (order.paymentStatus) {
    paymentText = order.paymentStatus
  }

  return (
    <div className="adm-card">
      <h3>Đơn {order.id}</h3>

      <p>
        <span className={'adm-badge ' + getBadgeColor(order.status)}>{order.status}</span>{' '}
        <span className={'adm-badge ' + getBadgeColor(order.paymentStatus)}>Thanh toán: {paymentText}</span>
      </p>
      <p className="adm-muted">
        Khách: {order.userId} · Tạo lúc {formatDate(order.createdAt)}
      </p>

      {order.deliveryInfo && (
        <p>
          Giao đến: {order.deliveryInfo.name} · {order.deliveryInfo.phone} · {order.deliveryInfo.address}
        </p>
      )}
      {order.cancelReason && <p className="adm-err">Lý do hủy: {order.cancelReason}</p>}

      <table className="adm-table">
        <thead>
          <tr>
            <th>Sản phẩm</th>
            <th>SKU</th>
            <th>SL</th>
            <th>Đơn giá</th>
            <th>Thành tiền</th>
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
              <b>Tổng</b>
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
            Giao hàng
          </button>
        )}
        {order.status === 'SHIPPED' && (
          <button className="adm-btn primary" onClick={handleMarkDelivered}>
            Đã giao
          </button>
        )}
        {order.status === 'PENDING' && (
          <button className="adm-btn danger" onClick={handleCancel}>
            Hủy đơn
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
          <option value="">Tất cả trạng thái</option>
          {ALL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <button className="adm-btn" onClick={reload}>
          Tải lại
        </button>
      </div>

      {/* Order list table. Click a row to see its details. */}
      <div className="adm-card">
        {loading && <p className="adm-muted">Đang tải...</p>}
        {error && <p className="adm-err">{error.message}</p>}

        {data && (
          <>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Khách</th>
                  <th>Trạng thái</th>
                  <th>Thanh toán</th>
                  <th>Tổng</th>
                  <th>Ngày tạo</th>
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
                      Không có đơn hàng.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="adm-row">
              <button className="adm-btn sm" disabled={currentPage <= 1} onClick={() => setCurrentPage(currentPage - 1)}>
                Trước
              </button>
              <span className="adm-muted">
                Trang {currentPage}/{totalPages} ({data.total} đơn)
              </span>
              <button
                className="adm-btn sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(currentPage + 1)}
              >
                Sau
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
