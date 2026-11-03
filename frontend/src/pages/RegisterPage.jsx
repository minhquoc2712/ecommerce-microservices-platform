import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EcomutLogo from '../components/EcomutLogo';
import { useAuth } from '../context/useAuth';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError('');

    const localErrors = {};
    if (!email.trim()) {
      localErrors.email = 'Email is required!';
    }
    if (password.length < 8) {
      localErrors.password = 'Password must be at least 8 characters!';
    }
    if (password !== confirmPassword) {
      localErrors.confirmPassword = 'Passwords do not match!';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await register({ email: email.trim(), password, confirmPassword });
      navigate('/', { replace: true });
    } catch (err) {
      const nextErrors = {};
      if (err?.code === 'EMAIL_ALREADY_EXISTS') {
        nextErrors.email = err.message || 'Email already taken!';
      }
      if (Array.isArray(err?.details)) {
        for (const d of err.details) {
          if (d?.field && d?.issue) {
            nextErrors[d.field] = d.issue;
          }
        }
      }
      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors);
      } else {
        setGeneralError(err?.message || 'Registration failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-[calc(100vh-65px)] bg-[#f8f8fb] lg:grid-cols-2">
      {/* Left Diagonal Purple Brand Hero (Mockup Page 3) */}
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

      {/* Right Sign-up Card */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xs ring-1 ring-slate-200/80">
          <div className="mb-4 flex justify-center lg:hidden">
            <EcomutLogo />
          </div>

          <h1 className="text-center text-3xl font-bold text-slate-950">Sign up</h1>

          {generalError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            >
              {generalError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-slate-800">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@ecomut.edu.vn"
                className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-2 ${
                  fieldErrors.email
                    ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-[#5532f0] focus:ring-[#5532f0]/20'
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs font-medium text-rose-700">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-slate-800">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-2 ${
                  fieldErrors.password
                    ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-[#5532f0] focus:ring-[#5532f0]/20'
                }`}
              />
              {fieldErrors.password && (
                <p className="mt-1.5 text-xs font-medium text-rose-700">{fieldErrors.password}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-800">
                Confirm Password
              </label>
              <input
                id="reg-confirm"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-2 ${
                  fieldErrors.confirmPassword
                    ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-[#5532f0] focus:ring-[#5532f0]/20'
                }`}
              />
              {fieldErrors.confirmPassword && (
                <p className="mt-1.5 text-xs font-medium text-rose-700">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full cursor-pointer rounded-xl bg-[#5532f0] py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4624e0] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Creating account…' : 'Register'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#281b78] underline hover:text-[#5532f0]">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
