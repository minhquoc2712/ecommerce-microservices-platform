// This file contains all the API calls of the admin UI (following docs/task3/openapi-admin.yaml).
//
// There are two modes:
//   - Real mode: calls the backend (/api/v1/...).
//   - Mock mode: runs inside the browser, no backend needed.
//     Turn it on by creating the file frontend/.env.local with the content: VITE_USE_MOCK=true
//
// Components just use "api.someFunction(...)" and do not need to know which mode is active.

import type {
  ApiError,
  Coupon,
  CouponChanges,
  HealthStatus,
  LoginRequest,
  LoginResponse,
  Money,
  NewCoupon,
  NewVariant,
  OrderDetail,
  OrderSummary,
  PagedResult,
  Product,
  ProductChanges,
  ProductSummary,
  ShipOrderPayload,
  StockChange,
  Variant,
  VariantChanges,
} from './types'

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || '/api/v1'
const ADMIN_TOKEN_KEY = 'ecomut_admin_token'

const USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK === 'true'

function isSellerAdminJwt(token: string | null): boolean {
  if (!token) return false
  if (USE_MOCK_DATA && token === 'mock-token') return true
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload.role === 'SELLER_ADMIN' && (!payload.exp || payload.exp > Date.now() / 1000)
  } catch {
    return false
  }
}

/* ---------- Login token (stored in the browser) ---------- */

export function getToken(): string | null {
  const dedicated = localStorage.getItem(ADMIN_TOKEN_KEY)
  if (isSellerAdminJwt(dedicated)) return dedicated
  const shared = localStorage.getItem('token')
  return isSellerAdminJwt(shared) ? shared : null
}

export function saveToken(token: string): void {
  localStorage.setItem(ADMIN_TOKEN_KEY, token)
}

export function removeToken(): void {
  localStorage.removeItem(ADMIN_TOKEN_KEY)
  if (isSellerAdminJwt(localStorage.getItem('token'))) {
    localStorage.removeItem('token')
    localStorage.removeItem('ecomut_user')
  }
}

// Get the text of an error to show to the user. The error we receive can have several shapes, so we check it.
export function getErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String((error as ApiError).message)
  }
  return 'Something went wrong'
}

/* ---------- List of API functions ---------- */

export interface ProductSearch {
  q?: string
  isArchived?: string // "true", "false" or empty (all)
  page?: number
  limit?: number
}

export interface OrderSearch {
  lookup?: string
  status?: string // empty means all statuses
  startDate?: string // YYYY-MM-DD
  endDate?: string // YYYY-MM-DD
  page?: number
  limit?: number
}

export interface CouponSearch {
  page?: number
  limit?: number
}

export interface Api {
  login(request: LoginRequest): Promise<LoginResponse>
  getHealth(): Promise<HealthStatus>

  listProducts(search?: ProductSearch): Promise<PagedResult<ProductSummary>>
  createProduct(changes: ProductChanges): Promise<ProductSummary>
  updateProduct(productId: string, changes: ProductChanges): Promise<ProductSummary>
  deleteProduct(productId: string): Promise<void>

  listVariants(productId: string): Promise<Variant[]>
  createVariant(productId: string, newVariant: NewVariant): Promise<Variant>
  updateVariant(productId: string, variantId: string, changes: VariantChanges): Promise<Variant>
  deleteVariant(productId: string, variantId: string): Promise<void>
  updateStock(productId: string, variantId: string, change: StockChange): Promise<Variant>

  listOrders(search?: OrderSearch): Promise<PagedResult<OrderSummary>>
  getOrder(orderId: string): Promise<OrderDetail>
  advanceOrder(orderId: string, status: 'CONFIRMED' | 'RETURNED'): Promise<OrderDetail>
  shipOrder(orderId: string, details?: ShipOrderPayload): Promise<OrderDetail>
  markOrderDelivered(orderId: string): Promise<OrderDetail>
  cancelOrder(orderId: string, reason: string): Promise<OrderDetail>

  listCoupons(search?: CouponSearch): Promise<PagedResult<Coupon>>
  createCoupon(newCoupon: NewCoupon): Promise<Coupon>
  updateCoupon(couponId: string, changes: CouponChanges): Promise<Coupon>
  deleteCoupon(couponId: string): Promise<void>
}

/* =====================================================================
   REAL MODE: calls the backend
   ===================================================================== */

// Turns { q: "shirt", page: 2 } into the string "?q=shirt&page=2". Empty values are skipped.
function buildQueryString(search: Record<string, string | number | undefined>): string {
  const queryParts = new URLSearchParams()
  for (const name in search) {
    const value = search[name]
    if (value !== undefined && value !== '') {
      queryParts.set(name, String(value))
    }
  }
  const text = queryParts.toString()
  if (text === '') {
    return ''
  }
  return '?' + text
}

// Send one request to the backend and return the JSON data.
// If the backend returns an error (status other than 2xx), throw it so the component can show it.
export async function sendRequest<ResultType>(
  method: string,
  path: string,
  body?: unknown,
): Promise<ResultType> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) {
    headers.Authorization = 'Bearer ' + token
  }

  let bodyText: string | undefined = undefined
  if (body !== undefined) {
    bodyText = JSON.stringify(body)
  }

  let response: Response
  try {
    response = await fetch(API_BASE_URL + path, { method: method, headers: headers, body: bodyText })
  } catch {
    const networkError: ApiError = { code: 'NETWORK', message: 'Cannot connect to the server.' }
    throw networkError
  }

  // A 204 response (successful delete) has no content, so reading JSON fails; in that case treat it as null.
  const data: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    if (data !== null) {
      throw data
    }
    const httpError: ApiError = { code: 'HTTP_' + response.status, message: 'Error ' + response.status }
    throw httpError
  }
  return data as ResultType
}

const realApi: Api = {
  login: (request) => sendRequest('POST', '/auth/login', request),
  getHealth: () => sendRequest('GET', '/health'),

  listProducts: (search) => sendRequest('GET', '/admin/products' + buildQueryString({ ...search })),
  createProduct: (changes) => sendRequest('POST', '/products', changes),
  updateProduct: (productId, changes) => sendRequest('PATCH', '/products/' + productId, changes),
  deleteProduct: (productId) => sendRequest('DELETE', '/products/' + productId),

  listVariants: (productId) => sendRequest('GET', '/products/' + productId + '/variants'),
  createVariant: (productId, newVariant) =>
    sendRequest('POST', '/products/' + productId + '/variants', newVariant),
  updateVariant: (productId, variantId, changes) =>
    sendRequest('PATCH', '/products/' + productId + '/variants/' + variantId, changes),
  deleteVariant: (productId, variantId) =>
    sendRequest('DELETE', '/products/' + productId + '/variants/' + variantId),
  updateStock: (productId, variantId, change) =>
    sendRequest('PATCH', '/products/' + productId + '/variants/' + variantId + '/stock', change),

  listOrders: (search) => sendRequest('GET', '/admin/orders' + buildQueryString({ ...search })),
  getOrder: (orderId) => sendRequest('GET', '/admin/orders/' + orderId),
  advanceOrder: (orderId, status) => sendRequest('PATCH', '/admin/orders/' + orderId + '/status', { status }),
  shipOrder: (orderId, details) => {
    const body: Record<string, string> = { status: 'SHIPPED' }
    for (const field of ['carrier', 'trackingCode', 'note', 'shipperName', 'shipperPhone', 'estimatedDate'] as const) {
      const value = details?.[field]?.trim()
      if (value) body[field] = value
    }
    return sendRequest('PATCH', '/admin/orders/' + orderId + '/status', body)
  },
  markOrderDelivered: (orderId) =>
    sendRequest('PATCH', '/admin/orders/' + orderId + '/status', { status: 'DELIVERED' }),
  cancelOrder: (orderId, reason) => {
    // Only send the reason if the user typed one.
    let body = {}
    if (reason !== '') {
      body = { reason: reason }
    }
    return sendRequest('POST', '/admin/orders/' + orderId + '/cancel', body)
  },

  listCoupons(search) {
    return sendRequest('GET', '/admin/coupons' + buildQueryString({ ...search }))
  },
  createCoupon(newCoupon) {
    return sendRequest('POST', '/admin/coupons', newCoupon)
  },
  updateCoupon(couponId, changes) {
    return sendRequest('PATCH', '/admin/coupons/' + couponId, changes)
  },
  deleteCoupon(couponId) {
    return sendRequest('DELETE', '/admin/coupons/' + couponId)
  },
}

/* =====================================================================
   MOCK MODE: runs inside the browser (data is lost when the page reloads)
   ===================================================================== */

function makeMoney(amount: number): Money {
  return { amount: amount, currency: 'USD' }
}

// Wait a little to feel like a real API call, then return a copy of the data.
// We must copy it so components cannot accidentally change the mock data directly.
function waitThenReturn<ResultType>(value: ResultType): Promise<ResultType> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(structuredClone(value)), 150)
  })
}

// Return an error that looks like an error from the real API.
function failWith(code: string, message: string): Promise<never> {
  const error: ApiError = { code: code, message: message }
  return Promise.reject(error)
}

let nextIdNumber = 100
function makeNewId(prefix: string): string {
  nextIdNumber = nextIdNumber + 1
  return prefix + nextIdNumber
}

const mockProducts: Product[] = [
  { id: 'p1', name: 'Classic Cotton T-Shirt', category: 'Clothing', description: '100% cotton.', images: [], isArchived: false },
  { id: 'p2', name: 'Wireless Mouse', category: 'Electronics', description: 'Wireless mouse, 2.4GHz.', images: [], isArchived: false },
]

let mockVariants: Variant[] = [
  { id: 'v1', productId: 'p1', sku: 'TSHIRT-M-BLK', attributes: { size: 'M', color: 'Black' }, price: makeMoney(19.99), stock: 50, isArchived: false },
  { id: 'v2', productId: 'p1', sku: 'TSHIRT-L-WHT', attributes: { size: 'L', color: 'White' }, price: makeMoney(21.5), stock: 30, isArchived: false },
  { id: 'v3', productId: 'p2', sku: 'MOUSE-BLK', attributes: { color: 'Black' }, price: makeMoney(15), stock: 12, isArchived: false },
]

const mockOrders: OrderDetail[] = [
  {
    id: 'o1', userId: 'u1', status: 'PENDING', paymentMethod: 'MOCK_GATEWAY', paymentStatus: 'SUCCESS', totalAmount: makeMoney(41.49),
    createdAt: '2026-10-28T09:12:00Z',
    deliveryInfo: { name: 'Nguyen Van A', phone: '0901234567', address: '12 Le Loi St, District 1, HCMC' },
    items: [
      { variantId: 'v1', productName: 'Classic Cotton T-Shirt', sku: 'TSHIRT-M-BLK', attributes: { size: 'M', color: 'Black' }, quantity: 1, unitPrice: makeMoney(19.99), lineTotal: makeMoney(19.99) },
      { variantId: 'v2', productName: 'Classic Cotton T-Shirt', sku: 'TSHIRT-L-WHT', attributes: { size: 'L', color: 'White' }, quantity: 1, unitPrice: makeMoney(21.5), lineTotal: makeMoney(21.5) },
    ],
    shipment: null,
    statusHistory: [{ status: 'PENDING', at: '2026-10-28T09:12:00Z', actorRole: 'CUSTOMER', note: 'Order placed' }],
  },
  {
    id: 'o2', userId: 'u2', status: 'PENDING', paymentMethod: 'MOCK_GATEWAY', paymentStatus: 'FAILED', totalAmount: makeMoney(15),
    createdAt: '2026-10-29T14:30:00Z',
    deliveryInfo: { name: 'Tran Thi B', phone: '0912345678', address: '5 Hai Ba Trung St, District 3, HCMC' },
    items: [
      { variantId: 'v3', productName: 'Wireless Mouse', sku: 'MOUSE-BLK', attributes: { color: 'Black' }, quantity: 1, unitPrice: makeMoney(15), lineTotal: makeMoney(15) },
    ],
    shipment: null,
    statusHistory: [{ status: 'PENDING', at: '2026-10-29T14:30:00Z', actorRole: 'CUSTOMER', note: 'Order placed' }],
  },
  {
    id: 'o3', userId: 'u1', status: 'SHIPPED', paymentMethod: 'COD', paymentStatus: 'PENDING', totalAmount: makeMoney(30),
    createdAt: '2026-10-27T08:00:00Z',
    deliveryInfo: { name: 'Nguyen Van A', phone: '0901234567', address: '12 Le Loi St, District 1, HCMC' },
    items: [
      { variantId: 'v3', productName: 'Wireless Mouse', sku: 'MOUSE-BLK', attributes: { color: 'Black' }, quantity: 2, unitPrice: makeMoney(15), lineTotal: makeMoney(30) },
    ],
    shipment: { carrier: 'GHN', trackingCode: 'GHN-884120', note: null, shippedAt: '2026-10-27T11:30:00Z', deliveredAt: null },
    statusHistory: [
      { status: 'PENDING', at: '2026-10-27T08:00:00Z', actorRole: 'CUSTOMER', note: 'Order placed (Cash on Delivery)' },
      { status: 'SHIPPED', at: '2026-10-27T11:30:00Z', actorRole: 'SELLER_ADMIN', note: 'Handed over to GHN (GHN-884120)' },
    ],
  },
]

const mockCoupons: Coupon[] = [
  {
    id: 'c1', code: 'WELCOME10', description: '10% off your order', discountType: 'PERCENT', discountValue: 10,
    minimumOrderAmount: 0, expiresAt: null, usageLimit: null, usedCount: 3, isActive: true,
    createdAt: '2026-12-01T09:00:00Z',
  },
  {
    id: 'c2', code: 'SAVE20', description: '$20 off orders of $200 or more', discountType: 'FIXED', discountValue: 20,
    minimumOrderAmount: 200, expiresAt: '2026-12-31T23:59:59.999Z', usageLimit: 50, usedCount: 50, isActive: true,
    createdAt: '2026-12-01T09:05:00Z',
  },
]

function findMockCouponIndex(couponId: string): number {
  for (let index = 0; index < mockCoupons.length; index++) {
    if (mockCoupons[index].id === couponId) {
      return index
    }
  }
  return -1
}

function findMockCouponIndexByCode(code: string): number {
  for (let index = 0; index < mockCoupons.length; index++) {
    if (mockCoupons[index].code === code) {
      return index
    }
  }
  return -1
}

// Cut the list into pages. For example page=2, limit=10 takes the items at positions 10 to 19.
function takePage<ItemType>(allItems: ItemType[], page: number, limit: number): PagedResult<ItemType> {
  const startIndex = (page - 1) * limit
  const items = allItems.slice(startIndex, startIndex + limit)
  return { items: items, page: page, limit: limit, total: allItems.length }
}

function toProductSummary(product: Product): ProductSummary {
  return {
    id: product.id,
    name: product.name,
    category: product.category,
    images: product.images,
    isArchived: product.isArchived,
  }
}

function toOrderSummary(order: OrderDetail): OrderSummary {
  return {
    id: order.id,
    userId: order.userId,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalAmount: order.totalAmount,
    createdAt: order.createdAt,
  }
}

function findMockOrder(orderId: string): OrderDetail | undefined {
  return mockOrders.find((order) => order.id === orderId)
}

function findMockVariant(variantId: string): Variant | undefined {
  return mockVariants.find((variant) => variant.id === variantId)
}

const mockApi: Api = {
  login: (request) => {
    return waitThenReturn({
      user: { id: 'admin', name: 'Admin', email: request.email, role: 'SELLER_ADMIN' },
      token: 'mock-token',
    })
  },

  getHealth: () => {
    return waitThenReturn({
      status: 'ok',
      message: 'E-commerce Backend is running! (Mock Mode)',
      uptime: 1842,
      timestamp: new Date().toISOString(),
      database: {
        status: 'connected',
        host: 'mock-in-memory',
        name: 'ecommerce_mock',
      },
      system: {
        nodeVersion: 'v22.x',
        platform: 'browser',
        memoryMb: {
          heapUsed: 42,
          heapTotal: 78,
          rss: 112,
        },
      },
      version: '1.2.0',
    })
  },

  listProducts: (search = {}) => {
    const page = search.page || 1
    const limit = search.limit || 20

    const matchedProducts: ProductSummary[] = []
    for (const product of mockProducts) {
      // Filter by name
      if (search.q && !product.name.toLowerCase().includes(search.q.toLowerCase())) {
        continue
      }
      // Filter by archive status
      if (search.isArchived && String(product.isArchived) !== search.isArchived) {
        continue
      }
      matchedProducts.push(toProductSummary(product))
    }
    return waitThenReturn(takePage(matchedProducts, page, limit))
  },

  createProduct: (changes) => {
    const newProduct: Product = {
      id: makeNewId('p'),
      name: changes.name || '',
      category: changes.category || '',
      description: changes.description || '',
      images: changes.images || [],
      isArchived: false,
    }
    mockProducts.unshift(newProduct)
    return waitThenReturn(toProductSummary(newProduct))
  },

  updateProduct: (productId, changes) => {
    const product = mockProducts.find((item) => item.id === productId)
    if (!product) {
      return failWith('NOT_FOUND', 'Product not found.')
    }
    Object.assign(product, changes)
    return waitThenReturn(toProductSummary(product))
  },

  deleteProduct: (productId) => {
    const productIndex = mockProducts.findIndex((item) => item.id === productId)
    if (productIndex === -1) {
      return failWith('NOT_FOUND', 'Product not found.')
    }

    // Check whether the product has ever been ordered.
    let alreadyOrdered = false
    for (const order of mockOrders) {
      for (const item of order.items) {
        const variant = findMockVariant(item.variantId)
        if (variant && variant.productId === productId) {
          alreadyOrdered = true
        }
      }
    }

    if (alreadyOrdered) {
      mockProducts[productIndex].isArchived = true // already ordered, so only archive it
    } else {
      mockProducts.splice(productIndex, 1) // never ordered, so delete it completely
    }
    return waitThenReturn(undefined)
  },

  listVariants: (productId) => {
    const result = mockVariants.filter((variant) => variant.productId === productId)
    return waitThenReturn(result)
  },

  createVariant: (productId, newVariant) => {
    const skuAlreadyUsed = mockVariants.some((variant) => variant.sku === newVariant.sku)
    if (skuAlreadyUsed) {
      return failWith('DUPLICATE_SKU', 'SKU ' + newVariant.sku + ' already exists.')
    }
    const variant: Variant = {
      id: makeNewId('v'),
      productId: productId,
      sku: newVariant.sku,
      attributes: newVariant.attributes,
      price: newVariant.price,
      stock: newVariant.stock,
      isArchived: false,
    }
    mockVariants.push(variant)
    return waitThenReturn(variant)
  },

  updateVariant: (_productId, variantId, changes) => {
    const variant = findMockVariant(variantId)
    if (!variant) {
      return failWith('NOT_FOUND', 'Variant not found.')
    }
    Object.assign(variant, changes)
    return waitThenReturn(variant)
  },

  deleteVariant: (_productId, variantId) => {
    mockVariants = mockVariants.filter((variant) => variant.id !== variantId)
    return waitThenReturn(undefined)
  },

  updateStock: (_productId, variantId, change) => {
    // A "_" at the start of the name means this parameter is not used in mock mode.
    const variant = findMockVariant(variantId)
    if (!variant) {
      return failWith('NOT_FOUND', 'Variant not found.')
    }

    let newStock: number
    if ('stock' in change) {
      newStock = change.stock // set to the new number
    } else {
      newStock = variant.stock + change.adjustment // add/subtract
    }
    if (newStock < 0) {
      return failWith('INSUFFICIENT_STOCK', 'Stock cannot be negative.')
    }
    variant.stock = newStock
    return waitThenReturn(variant)
  },

  listOrders: (search = {}) => {
    const page = search.page || 1
    const limit = search.limit || 20

    const matchedOrders: OrderDetail[] = []
    for (const order of mockOrders) {
      const lookup = search.lookup?.trim().replace(/^#/, '').toLowerCase()
      if (lookup && ![order.id, order.id.slice(-6), order.shipment?.trackingCode].some(value => value?.toLowerCase() === lookup)) continue
      if (search.status && order.status !== search.status) {
        continue
      }
      if (search.startDate && order.createdAt.slice(0, 10) < search.startDate) {
        continue
      }
      if (search.endDate && order.createdAt.slice(0, 10) > search.endDate) {
        continue
      }
      matchedOrders.push(order)
    }
    // Newest orders first
    matchedOrders.sort((first, second) => second.createdAt.localeCompare(first.createdAt))

    const summaries = matchedOrders.map((order) => toOrderSummary(order))
    return waitThenReturn(takePage(summaries, page, limit))
  },

  getOrder: (orderId) => {
    const order = findMockOrder(orderId)
    if (!order) {
      return failWith('NOT_FOUND', 'Order not found.')
    }
    return waitThenReturn(order)
  },

  advanceOrder: (orderId, status) => {
    const order = findMockOrder(orderId)
    if (!order) return failWith('NOT_FOUND', 'Order not found.')
    if (order.status !== (status === 'CONFIRMED' ? 'PENDING' : 'RETURN_REQUESTED')) {
      return failWith('INVALID_STATUS_TRANSITION', 'Refresh the order to see its current status.')
    }
    if (status === 'CONFIRMED' && order.paymentMethod !== 'COD' && order.paymentStatus !== 'SUCCESS') {
      return failWith('PAYMENT_NOT_CONFIRMED', 'Waiting for payment confirmation.')
    }
    if (status === 'RETURNED') {
      for (const item of order.items) {
        const variant = findMockVariant(item.variantId)
        if (variant) variant.stock += item.quantity
      }
    }
    order.status = status
    order.statusHistory = [...(order.statusHistory || []), { status, at: new Date().toISOString(), actorRole: 'SELLER_ADMIN' }]
    return waitThenReturn(order)
  },

  shipOrder: (orderId, details) => {
    const order = findMockOrder(orderId)
    if (!order) {
      return failWith('NOT_FOUND', 'Order not found.')
    }
    if (order.status !== 'CONFIRMED') {
      return failWith('INVALID_STATUS_TRANSITION', 'Cannot change the order from ' + order.status + ' to SHIPPED.')
    }
    if (order.paymentMethod !== 'COD' && order.paymentStatus !== 'SUCCESS') {
      return failWith('PAYMENT_NOT_CONFIRMED', 'An order can only be shipped after payment succeeds.')
    }
    const nowIso = new Date().toISOString()
    const carrier = details?.carrier?.trim() || null
    const trackingCode = details?.trackingCode?.trim() || null
    const note = details?.note?.trim() || null
    order.status = 'SHIPPED'
    order.shipment = { carrier, trackingCode, note, shippedAt: nowIso, deliveredAt: null }
    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: 'SHIPPED',
        at: nowIso,
        actorRole: 'SELLER_ADMIN',
        note: note || (carrier && trackingCode ? `Handed over to ${carrier} (${trackingCode})` : carrier ? `Handed over to ${carrier}` : 'Order shipped'),
      },
    ]
    return waitThenReturn(order)
  },

  markOrderDelivered: (orderId) => {
    const order = findMockOrder(orderId)
    if (!order) {
      return failWith('NOT_FOUND', 'Order not found.')
    }
    if (order.status !== 'SHIPPED' && order.status !== 'DELIVERY_FAILED') {
      return failWith('INVALID_STATUS_TRANSITION', 'Cannot change the order from ' + order.status + ' to DELIVERED.')
    }
    const nowIso = new Date().toISOString()
    order.status = 'DELIVERED'
    if (order.paymentMethod === 'COD') {
      order.paymentStatus = 'SUCCESS'
    }
    order.shipment = {
      ...(order.shipment || {}),
      deliveredAt: nowIso,
    }
    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: 'DELIVERED',
        at: nowIso,
        actorRole: 'SELLER_ADMIN',
        note: order.paymentMethod === 'COD' ? 'Delivered and COD payment collected' : 'Order delivered',
      },
    ]
    return waitThenReturn(order)
  },

  cancelOrder: (orderId, reason) => {
    const order = findMockOrder(orderId)
    if (!order) {
      return failWith('NOT_FOUND', 'Order not found.')
    }
    if (order.status !== 'PENDING') {
      return failWith('ORDER_NOT_CANCELLABLE', 'Only PENDING orders can be cancelled.')
    }
    const nowIso = new Date().toISOString()
    order.status = 'CANCELLED'
    order.cancelReason = reason || null
    order.statusHistory = [
      ...(order.statusHistory || []),
      {
        status: 'CANCELLED',
        at: nowIso,
        actorRole: 'SELLER_ADMIN',
        note: reason || 'Cancelled by Seller/Admin',
      },
    ]

    // Put the stock of each item back.
    for (const item of order.items) {
      const variant = findMockVariant(item.variantId)
      if (variant) {
        variant.stock = variant.stock + item.quantity
      }
    }
    return waitThenReturn(order)
  },

  listCoupons(search = {}) {
    const page = search.page || 1
    const limit = search.limit || 20
    return waitThenReturn(takePage(mockCoupons, page, limit))
  },

  createCoupon(newCoupon) {
    const trimmedCode = newCoupon.code.trim()
    const code = trimmedCode.toUpperCase()
    if (findMockCouponIndexByCode(code) !== -1) {
      return failWith('DUPLICATE_COUPON_CODE', 'Coupon code already exists.')
    }

    let expiresAt: string | null = null
    if (newCoupon.expiresAt) {
      expiresAt = newCoupon.expiresAt + 'T23:59:59.999Z'
    }
    let usageLimit: number | null = null
    if (newCoupon.usageLimit) {
      usageLimit = newCoupon.usageLimit
    }

    const now = new Date()
    const coupon: Coupon = {
      id: makeNewId('c'),
      code: code,
      description: newCoupon.description || '',
      discountType: newCoupon.discountType,
      discountValue: newCoupon.discountValue,
      minimumOrderAmount: newCoupon.minimumOrderAmount || 0,
      expiresAt: expiresAt,
      usageLimit: usageLimit,
      usedCount: 0,
      isActive: true,
      createdAt: now.toISOString(),
    }
    mockCoupons.unshift(coupon)
    return waitThenReturn(coupon)
  },

  updateCoupon(couponId, changes) {
    const couponIndex = findMockCouponIndex(couponId)
    if (couponIndex === -1) {
      return failWith('NOT_FOUND', 'Resource not found.')
    }
    const coupon = mockCoupons[couponIndex]
    Object.assign(coupon, changes)
    return waitThenReturn(coupon)
  },

  deleteCoupon(couponId) {
    const couponIndex = findMockCouponIndex(couponId)
    if (couponIndex === -1) {
      return failWith('NOT_FOUND', 'Resource not found.')
    }
    mockCoupons.splice(couponIndex, 1)
    return waitThenReturn(undefined)
  },
}

/* ---------- Exports used by the components ---------- */

export const api: Api = USE_MOCK_DATA ? mockApi : realApi
export const isMockMode: boolean = USE_MOCK_DATA