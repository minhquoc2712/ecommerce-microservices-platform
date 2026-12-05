import { useTranslation } from './lib/preferences';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import Nav from './components/StoreHeader';
import Footer from './components/StoreFooter';
import SupportChatWidget from './components/SupportChatWidget';
import { AuthProvider } from './context/AuthContext.jsx';
import { useAuth } from './context/useAuth';
import { CartProvider } from './context/CartContext.jsx';
import CartPage from './pages/CartPage';
import CatalogPage from './pages/CatalogPage';
import CheckoutPage from './pages/CheckoutPage';
import LoginPage from './pages/LoginPage';
import OrderDetailPage from './pages/OrderDetailPage';
import OrdersPage from './pages/OrdersPage';
import ProductDetailPage from './pages/ProductDetailPage';
import RegisterPage from './pages/RegisterPage';

function Storefront() {
  const t = useTranslation();
  const { user } = useAuth();
  return (
    <CartProvider key={user?.email || 'guest'}>
          <div className="storefront flex min-h-screen flex-col text-slate-900">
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
                          {t("404 Not Found")}
                        </p>
                        <h1 className="mt-2 text-2xl font-bold text-slate-950">
                          {t("Page not found")}
                        </h1>
                        <p className="mt-2 text-sm text-slate-600">
                          {t("The page you requested does not exist or has moved.")}
                        </p>
                        <Link
                          to="/"
                          className="mt-6 inline-block rounded-xl bg-[#5532f0] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
                        >
                          {t("Back to Storefront")}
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
  );
}

export default function App() {
  return <BrowserRouter><AuthProvider><Storefront /></AuthProvider></BrowserRouter>;
}
