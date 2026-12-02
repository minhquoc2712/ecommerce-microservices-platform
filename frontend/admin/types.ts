// This file describes the "shape" of the data the admin UI works with.
// These types follow docs/task3/openapi-admin.yaml. If the API changes, update this file first.

// Money: for example { amount: 19.99, currency: "USD" }
export interface Money {
  amount: number
  currency: 'USD'
}

// Order status and payment status
export type OrderStatus = 'PENDING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED'

// Attributes of a variant, for example { size: "M", color: "Black" }
export type Attributes = Record<string, string>

// Error returned by the API
export interface ApiError {
  code: string
  message: string
}

// A paged result: items are the elements of the current page, total is the number of elements overall.
export interface PagedResult<ItemType> {
  items: ItemType[]
  page: number
  limit: number
  total: number
}

/* ---------- Products and variants ---------- */

// Compact product info (used in lists)
export interface ProductSummary {
  id: string
  name: string
  brand?: string
  subtitle?: string
  category: string
  featured?: boolean
  images: string[]
  isArchived: boolean
}

// Full product, with the description added
export interface Product extends ProductSummary {
  description?: string
}

// Data sent when adding a new variant
export interface NewVariant {
  sku: string
  attributes: Attributes
  price: Money
  stock: number
}

// Data sent when creating or updating a product. When updating, send only the fields to change.
export interface ProductChanges {
  name?: string
  brand?: string
  subtitle?: string
  category?: string
  description?: string
  featured?: boolean
  images?: string[]
  isArchived?: boolean
  variants?: NewVariant[]
}

export interface Variant {
  id: string
  productId: string
  sku: string
  attributes: Attributes
  price: Money
  stock: number
  isArchived: boolean
}

// Data sent when updating a variant (no stock here, stock has its own API)
export interface VariantChanges {
  sku?: string
  attributes?: Attributes
  price?: Money
  isArchived?: boolean
}

// Stock update: send ONE of two forms
//   { stock: 40 }        -> set stock to 40
//   { adjustment: -5 }   -> subtract 5 (a positive number adds)
export type StockChange = { stock: number } | { adjustment: number }

/* ---------- Orders ---------- */

// One item inside an order
export interface OrderItem {
  variantId: string
  productName: string
  imageUrl?: string | null
  sku: string
  attributes: Attributes
  quantity: number
  unitPrice: Money
  lineTotal: Money
}

// Compact order info (used in lists)
export interface OrderSummary {
  id: string
  userId: string
  status: OrderStatus
  paymentStatus?: PaymentStatus
  totalAmount: Money
  createdAt: string
}

// Full order (used on the detail page)
export interface OrderDetail extends OrderSummary {
  deliveryInfo?: { name: string; phone: string; address: string }
  items: OrderItem[]
  cancelReason?: string | null
  couponCode?: string // only present when the order used a coupon
  discountAmount?: Money
}

/* ---------- Coupons ---------- */

// PERCENT: discountValue is a percentage (10 = 10% off). FIXED: discountValue is dollars (5 = $5 off).
export type DiscountType = 'PERCENT' | 'FIXED'

export interface Coupon {
  id: string
  code: string
  description: string
  discountType: DiscountType
  discountValue: number
  minimumOrderAmount: number
  expiresAt: string | null // null means it never expires
  usageLimit: number | null // null means unlimited
  usedCount: number
  isActive: boolean
  createdAt: string
}

// Data sent when creating a coupon
export interface NewCoupon {
  code: string
  description?: string
  discountType: DiscountType
  discountValue: number
  minimumOrderAmount?: number
  expiresAt?: string | null // YYYY-MM-DD
  usageLimit?: number | null
}

// Data sent when updating a coupon (the code, type and value cannot be changed)
export interface CouponChanges {
  description?: string
  isActive?: boolean
  minimumOrderAmount?: number
  expiresAt?: string | null
  usageLimit?: number | null
}

/* ---------- Login ---------- */

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  user: { id: string; name?: string; email: string; role?: string }
  token: string
}

export interface HealthStatus {
  status: 'ok' | 'degraded' | string
  message: string
  uptime: number
  timestamp: string
  database: {
    status: string
    host: string
    name: string
  }
  system: {
    nodeVersion: string
    platform: string
    memoryMb: {
      heapUsed: number
      heapTotal: number
      rss: number
    }
  }
  version: string
}

// Function that shows a small message at the corner of the screen. type: "ok" means success, "err" means error.
export type ShowMessage = (message: string, type: 'ok' | 'err') => void
