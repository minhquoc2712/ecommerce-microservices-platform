import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { checkoutOrder, validateCoupon } from '../api/shop';
import { useAuth } from '../context/useAuth';
import { useCart } from '../context/useCart';
import { amountOf, money } from '../lib/format';

const SAVED_DELIVERY_KEY = 'ecomut_saved_delivery';

function readSavedDelivery() {
  try {
    const raw = localStorage.getItem(SAVED_DELIVERY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function CheckoutPage() {
  const { isAuthenticated } = useAuth();
  const { cart, refresh } = useCart();
  const navigate = useNavigate();

  const saved = readSavedDelivery();
  const [name, setName] = useState(saved?.name ?? 'Minh Quoc Ma Tran');
  const [phone, setPhone] = useState(saved?.phone ?? '+84 912 345 678');
  const [address, setAddress] = useState(
    saved?.address ?? '268 Ly Thuong Kiet Street, Ward 14, District 10, Ho Chi Minh City'
  );
  const [saveDetails, setSaveDetails] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('MOCK_GATEWAY');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null); // { code, discountAmount } | null
  const [couponMessage, setCouponMessage] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const [formError, setFormError] = useState('');
  const [gatewayModal, setGatewayModal] = useState(null); // { refCode: string } | null
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState(null); // { status: 'SUCCESS' | 'FAILED', orderId?, message? }

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 text-center">
        <h1 className="text-2xl font-bold text-slate-950">Checkout</h1>
        <p className="mt-2 text-sm text-slate-600">Please log in to complete your order.</p>
        <Link
          to="/login"
          state={{ from: '/checkout' }}
          className="mt-5 inline-block rounded-xl bg-[#5532f0] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
        >
          Log in
        </Link>
      </section>
    );
  }

  const items = cart?.items ?? [];
  const totalQty = items.reduce((s, i) => s + Number(i.quantity ?? 1), 0);
  const subtotal =
    cart?.totalAmount != null
      ? amountOf(cart.totalAmount)
      : items.reduce((s, i) => s + amountOf(i.unitPrice ?? i.price) * Number(i.quantity ?? 1), 0);

  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const total = Math.max(0, subtotal - discountAmount);

  // Payment Outcome Views (Mockup Page 10: Payment Successful! / Payment Failed!)
  if (outcome?.status === 'SUCCESS') {
    const shortId = outcome.orderId ? `#${String(outcome.orderId).slice(-6).toUpperCase()}` : '#1005';
    return (
      <section className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-2xl bg-white p-8 text-center shadow-xs ring-1 ring-slate-200/80">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-3xl font-bold text-emerald-700">
            ✓
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-950">Payment Successful!</h1>
          <p className="mt-2 text-sm text-slate-600">
            We’ve received your order and it is currently being processed.
          </p>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 py-3.5 text-base font-bold text-slate-950">
            Order ID: {shortId}
          </div>

          <div className="mt-5 space-y-3">
            <button
              type="button"
              onClick={() => navigate(outcome.orderId ? `/orders/${outcome.orderId}` : '/orders')}
              className="w-full cursor-pointer rounded-xl bg-[#5532f0] py-3 text-sm font-semibold text-white hover:bg-[#4624e0]"
            >
              View Order History
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full cursor-pointer rounded-xl border border-[#5532f0]/40 bg-white py-3 text-sm font-semibold text-[#281b78] hover:border-[#5532f0]"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (outcome?.status === 'FAILED') {
    return (
      <section className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-2xl bg-white p-8 text-center shadow-xs ring-1 ring-slate-200/80">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-3xl font-bold text-rose-700">
            ✕
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-950">Payment Failed!</h1>
          <p className="mt-2 text-sm text-slate-600">
            {outcome.message ||
              'We couldn’t process your payment. Reserved stock was restored and your cart items remain intact.'}
          </p>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => setOutcome(null)}
              className="w-full cursor-pointer rounded-xl bg-[#5532f0] py-3 text-sm font-semibold text-white hover:bg-[#4624e0]"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="w-full cursor-pointer rounded-xl border border-[#5532f0]/40 bg-white py-3 text-sm font-semibold text-[#281b78] hover:border-[#5532f0]"
            >
              Back to Cart
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 text-center">
        <h1 className="text-2xl font-bold text-slate-950">Your cart is empty</h1>
        <p className="mt-2 text-sm text-slate-600">Add items to your cart before checking out.</p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-xl bg-[#5532f0] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#4624e0]"
        >
          Browse Catalog
        </Link>
      </section>
    );
  }

  const validateDelivery = () => {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      setFormError('Please enter recipient name, phone number, and delivery address.');
      return false;
    }
    setFormError('');
    if (saveDetails) {
      localStorage.setItem(
        SAVED_DELIVERY_KEY,
        JSON.stringify({ name: name.trim(), phone: phone.trim(), address: address.trim() })
      );
    }
    return true;
  };

  // Ask the server how much the typed coupon takes off the subtotal.
  async function handleApplyCoupon() {
    const code = couponInput.trim();
    if (code === '') {
      setCouponMessage('Please enter a coupon code.');
      return;
    }

    setCheckingCoupon(true);
    setCouponMessage('');
    try {
      const result = await validateCoupon({ code, subtotal });
      setAppliedCoupon({ code: result.code, discountAmount: amountOf(result.discountAmount) });
      setCouponInput('');
    } catch (error) {
      setAppliedCoupon(null);
      setCouponMessage(error?.message || 'Unable to check this coupon. Please try again.');
    } finally {
      setCheckingCoupon(false);
    }
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setCouponMessage('');
  }

  function handleCouponInputChange(event) {
    setCouponInput(event.target.value);
  }

  // Pressing Enter in the coupon box applies the coupon instead of submitting the whole form.
  function handleCouponKeyDown(event) {
    if (event.key !== 'Enter') {
      return;
    }
    event.preventDefault();
    handleApplyCoupon();
  }

  const executeCheckout = async (simulateOutcome = 'SUCCESS') => {
    setSubmitting(true);
    setFormError('');
    try {
      const payloadItems = items.map((i) => ({
        variantId: i.variantId ?? i.variant?.id ?? i.variant?._id,
        quantity: Number(i.quantity ?? 1),
      }));

      const res = await checkoutOrder({
        items: payloadItems,
        shippingAddress: {
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
        },
        paymentMethod,
        paymentInfo: { simulateOutcome },
        couponCode: appliedCoupon ? appliedCoupon.code : undefined,
      });

      setGatewayModal(null);
      await refresh();
      setOutcome({ status: 'SUCCESS', orderId: res?.orderId });
    } catch (err) {
      setGatewayModal(null);
      if (err?.code === 'PAYMENT_FAILED' || err?.status === 402) {
        setOutcome({
          status: 'FAILED',
          message:
            'We couldn’t process your payment. Reserved inventory has been restored and your cart items remain available for retry.',
        });
      } else if (err?.code === 'INVALID_COUPON') {
        setAppliedCoupon(null);
        setCouponMessage(err.message);
        setFormError(err.message);
      } else {
        setFormError(err?.message || 'Unable to place order. Please review your cart and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmClick = (e) => {
    e.preventDefault();
    if (!validateDelivery()) return;

    if (paymentMethod === 'MOCK_GATEWAY') {
      const refNum = String(1000 + (Date.now() % 9000));
      setGatewayModal({ refCode: `#${refNum}` });
    } else {
      executeCheckout('SUCCESS');
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-7">
      <h1 className="text-3xl font-bold text-slate-950">Checkout</h1>

      {formError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleConfirmClick} className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Left Delivery Information Card (Mockup Page 8) */}
        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
          <h2 className="text-lg font-bold text-slate-950">Delivery Information</h2>
          <p className="mt-1 text-xs text-slate-500">
            Enter the contact and address details for this order.
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="chk-name" className="block text-sm font-medium text-slate-800">
                Name
              </label>
              <input
                id="chk-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
              />
            </div>

            <div>
              <label htmlFor="chk-phone" className="block text-sm font-medium text-slate-800">
                Phone Number
              </label>
              <input
                id="chk-phone"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
              />
            </div>

            <div>
              <label htmlFor="chk-addr" className="block text-sm font-medium text-slate-800">
                Delivery Address
              </label>
              <input
                id="chk-addr"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={saveDetails}
                onChange={(e) => setSaveDetails(e.target.checked)}
                className="h-4 w-4 rounded accent-[#5532f0]"
              />
              Save these details for a future order
            </label>

            <div className="space-y-2.5 pt-2">
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 text-sm font-medium transition ${
                  paymentMethod === 'MOCK_GATEWAY'
                    ? 'border-[#5532f0] bg-indigo-50/40 text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="MOCK_GATEWAY"
                  checked={paymentMethod === 'MOCK_GATEWAY'}
                  onChange={() => setPaymentMethod('MOCK_GATEWAY')}
                  className="h-4 w-4 accent-[#5532f0]"
                />
                Online payment (Mock payment)
              </label>

              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 text-sm font-medium transition ${
                  paymentMethod === 'COD'
                    ? 'border-[#5532f0] bg-indigo-50/40 text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="COD"
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                  className="h-4 w-4 accent-[#5532f0]"
                />
                Cash on Delivery (COD)
              </label>
            </div>
          </div>
        </div>

        {/* Right Order Summary Card */}
        <aside className="h-fit rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex items-baseline gap-2">
            <h2 className="text-lg font-bold text-slate-950">Order Summary</h2>
            <span className="text-sm text-slate-500">
              {totalQty} {totalQty === 1 ? 'item' : 'items'}
            </span>
          </div>

          <ul className="mt-4 space-y-3 border-b border-slate-200 pb-4">
            {items.map((i) => {
              const unit = amountOf(i.unitPrice ?? i.price);
              const line = i.subtotal != null ? amountOf(i.subtotal) : unit * i.quantity;
              return (
                <li key={i.variantId} className="flex items-center gap-3">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200/60">
                    {i.imageUrl ? (
                      <img src={i.imageUrl} alt={i.productName} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-indigo-400">
                        ecomut
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{i.productName}</p>
                    <p className="text-xs text-slate-500">Qty {i.quantity}</p>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{money(line)}</p>
                </li>
              );
            })}
          </ul>

          <div className="mt-4">
            <label htmlFor="chk-coupon" className="block text-sm font-medium text-slate-800">
              Coupon code
            </label>
            {appliedCoupon ? (
              <div className="mt-1.5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm">
                <span className="font-semibold text-emerald-800">{appliedCoupon.code} applied</span>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="cursor-pointer text-xs font-semibold text-emerald-800 underline"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="mt-1.5 flex gap-2">
                <input
                  id="chk-coupon"
                  value={couponInput}
                  onChange={handleCouponInputChange}
                  onKeyDown={handleCouponKeyDown}
                  placeholder="e.g. WELCOME10"
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm uppercase text-slate-900 outline-none focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  disabled={checkingCoupon}
                  className="cursor-pointer rounded-xl border border-[#5532f0]/45 bg-white px-4 text-sm font-semibold text-[#281b78] hover:border-[#5532f0] disabled:opacity-60"
                >
                  {checkingCoupon ? 'Checking…' : 'Apply'}
                </button>
              </div>
            )}
            {couponMessage && <p className="mt-1.5 text-xs font-medium text-rose-600">{couponMessage}</p>}
          </div>

          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Subtotal</dt>
              <dd className="font-medium text-slate-900">{money(subtotal)}</dd>
            </div>
            {appliedCoupon && (
              <div className="flex justify-between">
                <dt className="text-slate-600">Discount ({appliedCoupon.code})</dt>
                <dd className="font-medium text-emerald-700">-{money(discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-slate-600">Shipping fee</dt>
              <dd className="font-medium text-emerald-700">Free ($0.00)</dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-950">
              <dt>Total</dt>
              <dd>{money(total)}</dd>
            </div>
          </dl>

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 w-full cursor-pointer rounded-xl bg-[#5532f0] py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4624e0] disabled:opacity-60"
          >
            {submitting ? 'Processing…' : 'Confirm & Pay'}
          </button>

          <p className="mt-2.5 text-xs text-slate-500">
            Mock checkout: no real payment will be processed.
          </p>
        </aside>
      </form>

      {/* Simulated Payment Gateway Modal (Mockup Page 9) */}
      {gatewayModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gateway-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200">
            <div className="flex items-start justify-between">
              <h3 id="gateway-title" className="text-xl font-bold text-slate-950">
                Payment Gateway
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setGatewayModal(null)}
                className="cursor-pointer text-sm text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              This is a simulated payment environment. No real money will be charged or processed.
            </p>

            <dl className="mt-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Amount due</dt>
                <dd className="text-base font-bold text-slate-950">{money(total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Merchant</dt>
                <dd className="font-medium text-slate-900">Ecomut Checkout</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Reference</dt>
                <dd className="font-mono text-slate-800">{gatewayModal.refCode}</dd>
              </div>
            </dl>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => executeCheckout('SUCCESS')}
                className="w-full cursor-pointer rounded-xl bg-[#5532f0] py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4624e0] disabled:opacity-60"
              >
                {submitting ? 'Authorizing…' : 'Simulate Success'}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => executeCheckout('FAILED')}
                className="w-full cursor-pointer rounded-xl border border-[#5532f0]/45 bg-white py-3 text-sm font-semibold text-[#281b78] transition hover:border-[#5532f0] hover:bg-indigo-50/40 disabled:opacity-60"
              >
                Simulate Failure
              </button>
            </div>

            <p className="mt-4 text-center text-xs text-slate-400">
              Sandbox mode, no real payment will be processed
            </p>
          </div>
        </div>
      )}
    </section>
  );
}