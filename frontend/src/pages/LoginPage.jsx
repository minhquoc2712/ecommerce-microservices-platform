import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import EcomutLogo from '../components/EcomutLogo';
import { useAuth } from '../context/useAuth';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login({ email: email.trim(), password });
      if (res?.user?.role === 'SELLER_ADMIN' && redirectTo === '/') {
        window.location.hash = '#/admin';
      } else {
        navigate(redirectTo, { replace: true });
      }
    } catch (err) {
      setError(err?.message || 'Incorrect email or password!');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  };

  return (
    <div className="grid min-h-[calc(100vh-65px)] bg-[#f8f8fb] lg:grid-cols-2">
      {/* Left Diagonal Purple Brand Hero (Mockup Page 2) */}
      <div
        className="relative hidden items-center justify-center overflow-hidden p-12 lg:flex"
        style={{
          background:
            'repeating-linear-gradient(135deg, #9880f6 0px, #8568f4 90px, #6c49f1 180px, #5330ee 270px)',
        }}
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-indigo-300/20 via-transparent to-indigo-950/35" />
        <div className="relative z-10">
          <EcomutLogo variant="hero" />
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xs ring-1 ring-slate-200/80">
          <div className="mb-4 flex justify-center lg:hidden">
            <EcomutLogo />
          </div>

          <h1 className="text-center text-3xl font-bold text-slate-950">Log in</h1>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-800">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="customer@shop.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-800">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full cursor-pointer rounded-xl bg-[#5532f0] py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4624e0] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Logging in…' : 'Log in'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Don’t have an account yet?{' '}
            <Link to="/register" className="font-semibold text-[#281b78] underline hover:text-[#5532f0]">
              Sign up now
            </Link>
          </p>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <p className="text-center text-xs font-medium text-slate-400">Quick demo accounts</p>
            <div className="mt-2.5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => fillDemo('customer@shop.com')}
                className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-[#5532f0]/40 hover:bg-indigo-50/60 hover:text-[#5532f0]"
              >
                Customer (customer@shop.com)
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@shop.com')}
                className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-[#5532f0]/40 hover:bg-indigo-50/60 hover:text-[#5532f0]"
              >
                Admin (admin@shop.com)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
