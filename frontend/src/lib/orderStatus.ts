import type { OrderStatus } from '../../admin/types'

export const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING: 'Awaiting confirmation',
  CONFIRMED: 'Preparing your order',
  SHIPPED: 'In transit',
  DELIVERED: 'Delivered',
  DELIVERY_FAILED: 'Delivery failed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  RETURN_REQUESTED: 'Returning to store',
  RETURNED: 'Returned',
}
