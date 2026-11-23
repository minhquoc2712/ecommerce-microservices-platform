import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import EcomutLogo from './components/EcomutLogo';
import ProfileMenu from './components/ProfileMenu';
import SupportChatWidget from './components/SupportChatWidget';
import { AuthProvider } from './context/AuthContext.jsx';
import { useAuth } from './context/useAuth';
import { CartProvider } from './context/CartContext.jsx';
import { useCart } from './context/useCart';
import CartPage from './pages/CartPage';
import CatalogPage from './pages/CatalogPage';
import CheckoutPage from './pages/CheckoutPage';
import LoginPage from './pages/LoginPage';
import OrderDetailPage from './pages/OrderDetailPage';
import OrdersPage from './pages/OrdersPage';
import ProductDetailPage from './pages/ProductDetailPage';
import RegisterPage from './pages/RegisterPage';

const QUICK_NAV_CATEGORIES = [
  { label: 'Gaming Mice', value: 'Gaming Mice' },
  { label: 'Keyboards', value: 'Keyboards' },
  { label: 'Mousepads', value: 'Mousepads' },
  { label: 'Accessories', value: 'Mouse Accessories' },
  { label: 'Headsets', value: 'Headsets' },
  { label: 'Chairs', value: 'Ergonomic Chairs' },
  { label: 'Laptops', value: 'Laptops' },
];

const ANNOUNCEMENTS = [
  'Free Express Shipping on all orders · 0–3 day nationwide delivery',
  'Official 24-Month Esports Gear Warranty · 1-to-1 Defect Replacement',
  'True 8000Hz Wireless Mice & Rapid Trigger Hall Effect Keyboards In Stock',
];

function TopAnnouncementBar() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % ANNOUNCEMENTS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="bg-[#120b34] px-4 py-1.5 text-center text-[11px] font-semibold tracking-wide text-indigo-100/95">
      {ANNOUNCEMENTS[idx]}
    </div>
  );
}

function Nav() {
  const { count } = useCart();
  const { isAdmin } = useAuth();
  const location = useLocation();
  const activeCat =
    location.pathname === '/' ? new URLSearchParams(location.search).get('category') || '' : '';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <TopAnnouncementBar />
      {/* Full-width edge-to-edge navbar: ecomut logo flush left, controls flush right */}
      <nav className="flex h-16 w-full items-center gap-3 px-4 text-sm sm:px-6 lg:gap-5 lg:px-8">
        <Link to="/" aria-label="ecomut home" className="shrink-0">
          <EcomutLogo />
        </Link>

        {/* Center-left Category Navigation */}
        <div className="hidden items-center gap-1 xl:flex">
          <Link
            to="/"
            className={`rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition ${
              location.pathname === '/' && !activeCat
                ? 'bg-indigo-50 text-[#5532f0]'
                : 'text-slate-700 hover:bg-slate-100 hover:text-[#5532f0]'
            }`}
          >
            Home
          </Link>

          {QUICK_NAV_CATEGORIES.map((c) => {
            const isActive = activeCat.toLowerCase() === c.value.toLowerCase();
            return (
              <Link
                key={c.value}
                to={`/?category=${encodeURIComponent(c.value)}`}
                className={`rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition ${
                  isActive
                    ? 'bg-indigo-50 text-[#5532f0]'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-[#5532f0]'
                }`}
              >
                {c.label}
              </Link>
            );
          })}

          <Link
            to="/orders"
            className={`rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition ${
              location.pathname.startsWith('/orders')
                ? 'bg-indigo-50 text-[#5532f0]'
                : 'text-slate-700 hover:bg-slate-100 hover:text-[#5532f0]'
            }`}
          >
            My Orders
          </Link>
        </div>

        {/* Compact nav for medium desktop widths (lg to xl) */}
        <div className="hidden items-center gap-0.5 lg:flex xl:hidden">
          {QUICK_NAV_CATEGORIES.slice(0, 5).map((c) => {
            const isActive = activeCat.toLowerCase() === c.value.toLowerCase();
            return (
              <Link
                key={c.value}
                to={`/?category=${encodeURIComponent(c.value)}`}
                className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-indigo-50 text-[#5532f0]'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-[#5532f0]'
                }`}
              >
                {c.label}
              </Link>
            );
          })}
          <Link
            to="/orders"
            className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
              location.pathname.startsWith('/orders')
                ? 'bg-indigo-50 text-[#5532f0]'
                : 'text-slate-700 hover:bg-slate-100 hover:text-[#5532f0]'
            }`}
          >
            Orders
          </Link>
        </div>

        {/* Right Controls: Admin Portal, Cart Pill, Profile Dropdown / Login */}
        <div className="ml-auto flex items-center gap-2.5 sm:gap-3.5">
          <Link
            to="/orders"
            className="text-xs font-semibold text-slate-700 hover:text-[#5532f0] lg:hidden"
          >
            Orders
          </Link>

          <a
            href="#/admin"
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              isAdmin
                ? 'bg-[#1e1354] text-white hover:bg-[#5532f0]'
                : 'border border-slate-200 text-slate-600 hover:border-[#5532f0]/40 hover:text-[#5532f0]'
            }`}
          >
            Admin Portal
          </a>

          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-indigo-50 hover:text-[#5532f0]"
          >
            <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
              <path
                d="M5.5 6.5H15.5L14.5 15.5H6.5L5.5 6.5Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M8 6.5V5C8 3.89543 8.89543 3 10 3H11C12.1046 3 13 3.89543 13 5V6.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
            <span>Cart ({count})</span>
          </Link>

          <ProfileMenu />
        </div>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200/80 bg-white py-8 text-xs text-slate-500">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row">
        <div className="flex items-center gap-3">
          <EcomutLogo />
          <span className="text-slate-400">|</span>
          <span>Official Esports Gear, Hall Effect Keyboards &amp; Creator Laptops</span>
        </div>
        <p className="text-slate-400">
          CO3103 Software Engineering Project · HCMUT Group 4 · USD Storefront
        </p>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <div className="flex min-h-screen flex-col bg-[#f5f6fa] text-slate-900">
            <Nav />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<CatalogPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/products/:id" element={<ProductDetailPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/orders/:id" element={<OrderDetailPage />} />
                <Route
                  path="*"
                  element={
                    <section className="mx-auto max-w-lg px-4 py-16 text-center">
                      <div className="rounded-2xl bg-white p-10 shadow-xs ring-1 ring-slate-200/80">
                        <p className="text-xs font-bold tracking-widest text-[#5532f0] uppercase">
                          404 Not Found
                        </p>
                        <h1 className="mt-2 text-2xl font-bold text-slate-950">
                          Page not found
                        </h1>
                        <p className="mt-2 text-sm text-slate-600">
                          The page you requested does not exist or has moved.
                        </p>
                        <Link
                          to="/"
                          className="mt-6 inline-block rounded-xl bg-[#5532f0] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
                        >
                          Back to Storefront
                        </Link>
                      </div>
                    </section>
                  }
                />
              </Routes>
            </main>
            <Footer />
            <SupportChatWidget />
          </div>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
