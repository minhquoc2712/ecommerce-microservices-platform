import { useCallback, useEffect, useState } from 'react';
import { clearSession, getStoredUser, getToken, saveSession } from '../api/client';
import * as shop from '../api/shop';
import { AuthContext } from './useAuth';

const RECENT_ACCOUNTS_KEY = 'ecomut_recent_accounts';

function profilePrefsKey(email) {
  return `ecomut_profile_prefs_${String(email || '').toLowerCase()}`;
}

function readProfilePrefs(email) {
  if (!email) return null;
  try {
    const raw = localStorage.getItem(profilePrefsKey(email));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readRecentAccounts() {
  try {
    const raw = localStorage.getItem(RECENT_ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function recordRecentAccount(userObj) {
  if (!userObj?.email) return readRecentAccounts();
  const prev = readRecentAccounts().filter(
    (a) => a.email.toLowerCase() !== userObj.email.toLowerCase()
  );
  const next = [{ email: userObj.email, role: userObj.role || 'CUSTOMER' }, ...prev].slice(0, 5);
  try {
    localStorage.setItem(RECENT_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [recentAccounts, setRecentAccounts] = useState(() => readRecentAccounts());
  const [prefsVersion, setPrefsVersion] = useState(0);

  useEffect(() => {
    function syncSession(event) {
      if (event.key === null || event.key === 'token' || event.key === 'ecomut_user') {
        setUser(getStoredUser());
        setToken(getToken());
      }
    }
    window.addEventListener('storage', syncSession);
    return () => window.removeEventListener('storage', syncSession);
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    shop
      .getCurrentUser()
      .then((res) => {
        if (!alive || getToken() !== token || !res?.user) return;
        saveSession(token, res.user);
        setUser(res.user);
        setRecentAccounts(recordRecentAccount(res.user));
      })
      .catch((err) => {
        if (!alive || getToken() !== token) return;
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
    setRecentAccounts(recordRecentAccount(res.user));
    return res;
  }, []);

  const register = useCallback(async ({ email, password, confirmPassword }) => {
    const res = await shop.registerUser({ email, password, confirmPassword });
    saveSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    setRecentAccounts(recordRecentAccount(res.user));
    return res;
  }, []);

  const logout = useCallback(async () => {
    await shop.logoutUser();
    clearSession();
    setToken(null);
    setUser(null);
  }, []);

  const saveProfilePrefs = useCallback(
    (prefs) => {
      if (!user?.email) return;
      try {
        localStorage.setItem(profilePrefsKey(user.email), JSON.stringify(prefs));
      } catch {
        // ignore storage errors
      }
      setPrefsVersion((v) => v + 1);
    },
    [user]
  );

  // Force re-read when prefsVersion increments
  const currentPrefs = prefsVersion >= 0 ? readProfilePrefs(user?.email) : null;
  const displayName =
    currentPrefs?.displayName?.trim() || (user?.email ? user.email.split('@')[0] : null);
  const isAdmin = user?.role === 'SELLER_ADMIN';

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token),
        isAdmin,
        displayName,
        profilePrefs: currentPrefs,
        recentAccounts,
        saveProfilePrefs,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
