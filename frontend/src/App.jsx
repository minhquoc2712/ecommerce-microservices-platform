import { BrowserRouter, Link, Route, Routes, useNavigate } from 'react-router-dom';
import EcomutLogo from './components/EcomutLogo';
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

function Nav() {
  const { count } = useCart();
  const { isAuthenticated, isAdmin, displayName, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
      <nav className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 text-sm">
        <Link to="/" aria-label="ecomut home" className="mr-2">
          <EcomutLogo />
        </Link>

        <Link to="/" className="font-medium text-slate-700 transition hover:text-[#5532f0]">
          Home
        </Link>
        <Link
          to="/?category=Electronics"
          className="hidden font-medium text-slate-700 transition hover:text-[#5532f0] sm:inline"
        >
          Categories
        </Link>
        <Link to="/orders" className="font-medium text-slate-700 transition hover:text-[#5532f0]">
          Orders
        </Link>

        <div className="ml-auto flex items-center gap-4">
          <a
            href="#/admin"
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              isAdmin
                ? 'bg-[#1e1354] text-white hover:bg-[#5532f0]'
                : 'border border-slate-200 text-slate-600 hover:border-[#5532f0]/40 hover:text-[#5532f0]'
            }`}
          >
            Admin Portal
          </a>

          <Link
            to="/cart"
            className="font-medium text-slate-800 transition hover:text-[#5532f0]"
          >
            Cart ({count})
          </Link>

          {isAuthenticated ? (
            <div className="flex items-center gap-2.5 border-l border-slate-200 pl-3">
              <span className="font-semibold text-[#1e1354] capitalize">{displayName}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer text-xs font-medium text-slate-500 underline hover:text-rose-600"
              >
                Log out
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="font-semibold text-slate-800 transition hover:text-[#5532f0]"
            >
              Log in
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <div className="min-h-screen bg-[#f8f8fb] text-slate-900">
            <Nav />
            <Routes>
              <Route path="/" element={<CatalogPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/products/:id" element={<ProductDetailPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/orders/:id" element={<OrderDetailPage />} />
            </Routes>
          </div>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
