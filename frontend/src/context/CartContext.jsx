import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as shop from '../api/shop';
import { getToken } from '../api/client';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const EMPTY = { items: [], totalAmount: 0 };

export function CartProvider({ children }) {
  const [cart, setCart] = useState(EMPTY);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) return setCart(EMPTY);
    setLoading(true);
    try {
      setCart(await shop.getCart());
    } catch {
      setCart(EMPTY);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Mỗi thao tác thường trả về cart mới (sequence diagram 2.16); nếu không thì tải lại.
  const apply = async (promise) => {
    const res = await promise;
    if (res?.items) setCart(res); else await refresh();
  };

  const value = {
    cart,
    loading,
    count: (cart.items ?? []).reduce((s, i) => s + Number(i.quantity ?? 0), 0),
    refresh,
    add: (variantId, qty) => apply(shop.addToCart(variantId, qty)),
    setQty: (variantId, qty) => apply(shop.setCartQty(variantId, qty)),
    remove: (variantId) => apply(shop.removeCartItem(variantId)),
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
