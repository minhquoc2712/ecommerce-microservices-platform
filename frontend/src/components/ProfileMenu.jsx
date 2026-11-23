import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useCart } from '../context/useCart';

const SAVED_DELIVERY_KEY = 'ecomut_saved_delivery';

const DEMO_ACCOUNTS = [
  { email: 'customer@shop.com', label: 'Customer Demo', role: 'CUSTOMER' },
  { email: 'alex@ecomut.edu.vn', label: 'Alex Nguyen', role: 'CUSTOMER' },
  { email: 'admin@shop.com', label: 'Seller / Admin', role: 'SELLER_ADMIN' },
];

function readDelivery() {
  try {
    const raw = localStorage.getItem(SAVED_DELIVERY_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function ProfileMenu() {
  const {
    user,
    isAuthenticated,
    isAdmin,
    displayName,
    profilePrefs,
    recentAccounts,
    saveProfilePrefs,
    login,
    logout,
  } = useAuth();
  const { count, refresh: refreshCart } = useCart();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [switchOpen, setSwitchOpen] = useState(false);

  // Account Settings form state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [orderAlerts, setOrderAlerts] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Switch Account state
  const [switchingEmail, setSwitchingEmail] = useState('');
  const [switchError, setSwitchError] = useState('');

  const menuRef = useRef(null);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setSettingsOpen(false);
        setSwitchOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (!isAuthenticated) {
    return (
      <button
        type="button"
        onClick={() => navigate('/login')}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#5532f0] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4624e0]"
      >
        <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
          <circle cx="10" cy="6.5" r="3.2" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M4 16.5C4.8 13.5 7.1 12 10 12C12.9 12 15.2 13.5 16 16.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
        <span>Log in</span>
      </button>
    );
  }

  const initial = (displayName || user?.email || 'U').slice(0, 1).toUpperCase();

  const openSettings = () => {
    const delivery = readDelivery();
    setEditName(profilePrefs?.displayName || displayName || '');
    setEditPhone(delivery?.phone || '+84 912 345 678');
    setEditAddress(
      delivery?.address || '268 Ly Thuong Kiet Street, Ward 14, District 10, Ho Chi Minh City'
    );
    setOrderAlerts(profilePrefs?.orderAlerts ?? true);
    setSettingsSaved(false);
    setMenuOpen(false);
    setSettingsOpen(true);
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    saveProfilePrefs({
      displayName: editName.trim(),
      orderAlerts,
    });
    try {
      localStorage.setItem(
        SAVED_DELIVERY_KEY,
        JSON.stringify({
          name: editName.trim() || displayName || 'ecomut Customer',
          phone: editPhone.trim(),
          address: editAddress.trim(),
        })
      );
    } catch {
      // ignore storage errors
    }
    setSettingsSaved(true);
    setTimeout(() => {
      setSettingsOpen(false);
      setSettingsSaved(false);
    }, 900);
  };

  const handleQuickSwitch = async (targetEmail) => {
    if (targetEmail.toLowerCase() === user?.email?.toLowerCase()) {
      setSwitchOpen(false);
      return;
    }
    setSwitchError('');
    setSwitchingEmail(targetEmail);
    try {
      const res = await login({ email: targetEmail, password: 'Password123!' });
      await refreshCart();
      setSwitchOpen(false);
      if (res?.user?.role === 'SELLER_ADMIN') {
        window.location.assign('/#/admin');
      } else {
        navigate('/');
      }
    } catch {
      setSwitchError(
        `Please sign in manually to switch to ${targetEmail} (custom password required).`
      );
    } finally {
      setSwitchingEmail('');
    }
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  // Merge pre-seeded demo accounts + any custom recently logged-in accounts
  const switchableAccounts = [...DEMO_ACCOUNTS];
  recentAccounts.forEach((acc) => {
    if (!switchableAccounts.some((d) => d.email.toLowerCase() === acc.email.toLowerCase())) {
      switchableAccounts.push({
        email: acc.email,
        label: acc.email.split('@')[0],
        role: acc.role || 'CUSTOMER',
      });
    }
  });

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((o) => !o)}
        className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-3 pl-1 text-left shadow-2xs transition hover:border-[#5532f0]/50 hover:bg-indigo-50/40"
      >
        <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#5532f0] to-[#1e1354] text-xs font-extrabold text-white">
          {initial}
          <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
        </span>
        <span className="hidden max-w-[110px] truncate text-xs font-bold text-slate-800 capitalize sm:inline">
          {displayName}
        </span>
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        >
          <path
            d="M4 6l4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* Rich Google-style Account Dropdown Menu */}
      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2.5 w-72 overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200/90"
        >
          {/* Profile Identity Banner */}
          <div className="bg-gradient-to-br from-[#1e1354] to-[#4b2ae0] px-4 py-4 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20 text-base font-extrabold text-white ring-2 ring-white/30">
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold capitalize">{displayName}</p>
                <p className="truncate text-xs text-indigo-100/90">{user?.email}</p>
                <span className="mt-1 inline-block rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase">
                  {isAdmin ? 'Seller / Admin' : 'Verified Member'}
                </span>
              </div>
            </div>
          </div>

          <div className="p-2">
            <button
              type="button"
              role="menuitem"
              onClick={openSettings}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-indigo-50/70 hover:text-[#5532f0]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                ⚙
              </span>
              <div className="flex-1">
                <p className="font-bold text-slate-900">Account Settings</p>
                <p className="text-[11px] font-normal text-slate-500">
                  Display name &amp; default delivery info
                </p>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                navigate('/cart');
              }}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-indigo-50/70 hover:text-[#5532f0]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                🛒
              </span>
              <span className="flex-1 font-bold text-slate-900">My Shopping Cart</span>
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-extrabold text-[#5532f0]">
                {count}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                navigate('/orders');
              }}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-indigo-50/70 hover:text-[#5532f0]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                📦
              </span>
              <span className="flex-1 font-bold text-slate-900">My Orders &amp; Tracking</span>
            </button>

            {isAdmin && (
              <a
                href="#/admin"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-indigo-50/70 hover:text-[#5532f0]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-[#5532f0]">
                  ⚡
                </span>
                <span className="flex-1 font-bold text-[#1e1354]">Seller / Admin Portal</span>
              </a>
            )}

            <div className="my-1.5 border-t border-slate-100" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setSwitchError('');
                setSwitchOpen(true);
              }}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-indigo-50/70 hover:text-[#5532f0]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                ⇄
              </span>
              <div className="flex-1">
                <p className="font-bold text-slate-900">Switch Account</p>
                <p className="text-[11px] font-normal text-slate-500">
                  Change account or sign in with another email
                </p>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="mt-0.5 flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-rose-600 transition hover:bg-rose-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                ⎋
              </span>
              <span>Log out</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal 1: Account Settings */}
      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-settings-title"
          onClick={() => setSettingsOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-[1px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveSettings}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 id="account-settings-title" className="text-lg font-bold text-slate-950">
                  Account Settings
                </h2>
                <p className="text-xs text-slate-500">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="cursor-pointer rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700">Display Name</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Your display name"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Default Phone Number (synced to Checkout)
                </label>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+84 912 345 678"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Default Shipping Address (synced to Checkout)
                </label>
                <textarea
                  rows={2}
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={orderAlerts}
                  onChange={(e) => setOrderAlerts(e.target.checked)}
                  className="h-4 w-4 accent-[#5532f0]"
                />
                Receive order fulfillment &amp; restock notifications
              </label>

              {settingsSaved && (
                <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700">
                  ✓ Account settings saved and synced!
                </p>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#5532f0] px-5 py-2 text-xs font-bold text-white hover:bg-[#4624e0]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2: Switch Account */}
      {switchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="switch-account-title"
          onClick={() => setSwitchOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 id="switch-account-title" className="text-lg font-bold text-slate-950">
                  Switch Account
                </h2>
                <p className="text-xs text-slate-500">
                  Select an account to switch session immediately (issues a fresh JWT)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwitchOpen(false)}
                className="cursor-pointer rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {switchError && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                {switchError}
              </p>
            )}

            <ul className="mt-4 space-y-2">
              {switchableAccounts.map((acc) => {
                const isCurrent = acc.email.toLowerCase() === user?.email?.toLowerCase();
                const busy = switchingEmail === acc.email;
                return (
                  <li key={acc.email}>
                    <button
                      type="button"
                      disabled={Boolean(switchingEmail)}
                      onClick={() => handleQuickSwitch(acc.email)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                        isCurrent
                          ? 'border-[#5532f0] bg-indigo-50/50'
                          : 'border-slate-200 hover:border-[#5532f0]/50 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#5532f0] to-[#1e1354] text-xs font-extrabold text-white">
                        {acc.label.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-slate-900">{acc.label}</p>
                        <p className="truncate text-[11px] text-slate-500">{acc.email}</p>
                      </div>
                      {isCurrent ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          Active
                        </span>
                      ) : busy ? (
                        <span className="text-[11px] font-semibold text-[#5532f0]">Switching…</span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {acc.role === 'SELLER_ADMIN' ? 'Admin' : 'Customer'}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={async () => {
                  setSwitchOpen(false);
                  await logout();
                  navigate('/login');
                }}
                className="flex-1 cursor-pointer rounded-xl border border-[#5532f0]/40 bg-white py-2 text-xs font-bold text-[#281b78] hover:border-[#5532f0] hover:bg-indigo-50/40"
              >
                + Use Another Email
              </button>
              <button
                type="button"
                onClick={async () => {
                  setSwitchOpen(false);
                  await logout();
                  navigate('/register');
                }}
                className="flex-1 cursor-pointer rounded-xl bg-[#5532f0] py-2 text-xs font-bold text-white hover:bg-[#4624e0]"
              >
                Create New Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
