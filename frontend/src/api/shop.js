import { api } from './client';

// UC2, UC3
export const listProducts = ({ q, category, page = 1, limit = 12 } = {}) =>
  api('/products', { params: { q, category, page, limit } });
export const getProduct = (id) => api(`/products/${id}`);

// UC4
export const getCart = () => api('/cart');
export const addToCart = (variantId, quantity) =>
  api('/cart/items', { method: 'POST', body: { variantId, quantity } });
export const setCartQty = (variantId, quantity) =>
  api(`/cart/items/${variantId}`, { method: 'PATCH', body: { quantity } });
export const removeCartItem = (variantId) =>
  api(`/cart/items/${variantId}`, { method: 'DELETE' });

// UC6
export const listOrders = () => api('/orders');
export const getOrder = (id) => api(`/orders/${id}`);
export const cancelOrder = (id, reason) =>
  api(`/orders/${id}/cancel`, { method: 'POST', body: reason ? { reason } : {} });
