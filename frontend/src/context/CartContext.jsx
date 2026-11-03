import { useCallback, useEffect, useState } from 'react';
import * as shop from '../api/shop';
import { useAuth } from './useAuth';
import { CartContext } from './useCart';

const EMPTY = { items: [], totalAmount: { amount: 0, currency: 'USD' } };

export function CartProvider({ children }) {
  const { token } = useAuth();
  const [cart, setCart] = useState(EMPTY);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!token) {
      setCart(EMPTY);
      return EMPTY;
    }
    setLoading(true);
    try {
      const next = await shop.getCart();
      setCart(next);
      return next;
    } catch {
      setCart(EMPTY);
      return EMPTY;
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let alive = true;
    if (!token) return undefined;
    shop
      .getCart()
      .then((next) => {
        if (alive) setCart(next);
      })
      .catch(() => {
        if (alive) setCart(EMPTY);
      });
    return () => {
      alive = false;
    };
  }, [token]);

  const effectiveCart = token ? cart : EMPTY;

  const apply = async (promise) => {
    const res = await promise;
    if (res?.items) {
      setCart(res);
      return res;
    }
    return refresh();
  };

  const value = {
    cart: effectiveCart,
    loading,
    count: (effectiveCart.items ?? []).reduce((s, i) => s + Number(i.quantity ?? 0), 0),
    refresh,
    add: (variantId, qty) => apply(shop.addToCart(variantId, qty)),
    setQty: (variantId, qty) => apply(shop.setCartQty(variantId, qty)),
    remove: (variantId) => apply(shop.removeCartItem(variantId)),
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
