import { api } from './client';

// UC1: Authentication & Session Management
export const loginUser = ({ email, password }) =>
  api('/auth/login', { method: 'POST', body: { email, password } });

export const registerUser = ({ email, password, confirmPassword }) =>
  api('/auth/register', { method: 'POST', body: { email, password, confirmPassword } });

export const getCurrentUser = () => api('/auth/me');

export const logoutUser = () =>
  api('/auth/logout', { method: 'POST' }).catch(() => null);

// UC2, UC3: Public Product Catalog & Facets
export const listProducts = ({
  q,
  category,
  brand,
  connection,
  inStock,
  featured,
  minPrice,
  maxPrice,
  sort,
  page = 1,
  limit = 12,
} = {}) =>
  api('/products', {
    params: {
      q,
      category,
      brand,
      connection,
      inStock,
      featured,
      minPrice,
      maxPrice,
      sort,
      page,
      limit,
    },
  });

export const getProduct = (id) => api(`/products/${id}`);

export const listCategories = () => api('/categories');

export const listBrands = (category) =>
  api('/brands', { params: category ? { category } : {} });

// UC4: Shopping Cart Operations
export const getCart = () => api('/cart');

export const addToCart = (variantId, quantity) =>
  api('/cart/items', { method: 'POST', body: { variantId, quantity } });

export const setCartQty = (variantId, quantity) =>
  api(`/cart/items/${variantId}`, { method: 'PATCH', body: { quantity } });

export const removeCartItem = (variantId) =>
  api(`/cart/items/${variantId}`, { method: 'DELETE' });

// UC5: Order Checkout & Mock Payment
export const checkoutOrder = ({
  items,
  shippingAddress,
  paymentMethod = 'MOCK_GATEWAY',
  paymentInfo,
  couponCode,
}) =>
  api('/checkout', {
    method: 'POST',
    body: { items, shippingAddress, paymentMethod, paymentInfo, couponCode },
  });

// Coupons: check a code against the cart subtotal (in dollars) and get the discount.
export const validateCoupon = ({ code, subtotal }) =>
  api('/coupons/validate', { method: 'POST', body: { code, subtotal } });

// UC6, UC11: Customer Order History & Cancellation
export const listOrders = (params = {}) => api('/orders', { params });

export const getOrder = (id) => api(`/orders/${id}`);

export const cancelOrder = (id, reason) =>
  api(`/orders/${id}/cancel`, { method: 'POST', body: reason ? { reason } : {} });

export const refuseDelivery = (id, reason) =>
  api(`/orders/${id}/refuse`, { method: 'POST', body: { reason } });
