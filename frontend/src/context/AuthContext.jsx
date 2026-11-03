import { useCallback, useEffect, useState } from 'react';
import { clearSession, getStoredUser, getToken, saveSession } from '../api/client';
import * as shop from '../api/shop';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getToken());
  const [user, setUser] = useState(() => getStoredUser());

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    shop
      .getCurrentUser()
      .then((res) => {
        if (!alive || !res?.user) return;
        saveSession(token, res.user);
        setUser(res.user);
      })
      .catch((err) => {
        if (!alive) return;
        if (err?.status === 401) {
          clearSession();
          setToken(null);
          setUser(null);
        }
      });
    return () => {
      alive = false;
    };
  }, [token]);

  const login = useCallback(async ({ email, password }) => {
    const res = await shop.loginUser({ email, password });
    saveSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res;
  }, []);

  const register = useCallback(async ({ email, password, confirmPassword }) => {
    const res = await shop.registerUser({ email, password, confirmPassword });
    saveSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res;
  }, []);

  const logout = useCallback(async () => {
    await shop.logoutUser();
    clearSession();
    setToken(null);
    setUser(null);
  }, []);

  const displayName = user?.email ? user.email.split('@')[0] : null;
  const isAdmin = user?.role === 'SELLER_ADMIN';

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token),
        isAdmin,
        displayName,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
