import { FeedbackPage, OverviewPage } from './FeedbackPage'
import { useTranslation } from '../src/lib/preferences';
import Preferences from '../src/components/Preferences'
// Main component of the Seller/Admin portal: login screen, ecomut brand header,
// sidebar navigation, and the management views (Products, Orders, Coupons, System Health).
// Open at: http://localhost:5173/#/admin

import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, getErrorMessage, getToken, saveToken, removeToken, isMockMode } from './api'
import ProductsPage from './ProductsPage'
import OrdersPage from './OrdersPage'
import CouponsPage from './CouponsPage'
import SystemHealthPage from './SystemHealthPage'
import type { ShowMessage } from './types'
import './admin.css'

/* ---------- Login screen ---------- */

interface LoginFormProps {
  onLoginSuccess: () => void
}

function LoginForm(props: LoginFormProps) {
  const t = useTranslation();
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setErrorMessage('')

    try {
      const result = await api.login({ email: email, password: password })
      if (result.user?.role && result.user.role !== 'SELLER_ADMIN') {
        setErrorMessage('Access denied: This account does not have SELLER_ADMIN privileges.')
        return
      }
      saveToken(result.token)
      props.onLoginSuccess()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  function fillAdminDemo() {
    setEmail('admin@shop.com')
    setPassword('Password123!')
    setErrorMessage('')
  }

  return (
    <form className="adm-card adm-form adm-login" onSubmit={handleSubmit}>
      <div className="adm-login-brand">
        <img src="/logo-icon.svg" alt="" className="adm-logo-img" />
        <span className="adm-logo-word dark">ecomut</span>
      </div>
      <h2>{t("Seller / Admin Login")}</h2>

      <label>
        {t("Email")}
        <input
          type="email"
          required
          placeholder="admin@shop.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>

      <label>
        {t("Password")}
        <div className="adm-pwd-wrap">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            placeholder="••••••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            type="button"
            className="adm-eye-btn"
            aria-label={t(showPassword ? 'Hide password' : 'Show password')}
            title={t(showPassword ? 'Hide password' : 'Show password')}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      </label>

      {errorMessage !== '' && <p className="adm-err">{t(errorMessage)}</p>}

      <button className="adm-btn primary" type="submit">
        {t("Log in")}
      </button>

      <button className="adm-btn sm" type="button" onClick={fillAdminDemo}>
        {t("Fill Demo Admin (admin@shop.com)")}
      </button>
    </form>
  )
}

/* ---------- Admin page ---------- */

type TabName = 'products' | 'orders' | 'coupons' | 'health' | 'overview' | 'feedback' | 'returns'

interface ToastMessage {
  text: string
  type: 'ok' | 'err'
}

export default function AdminApp() {
  const t = useTranslation();
  const [isLoggedIn, setIsLoggedIn] = useState(Boolean(getToken()))
  const [currentTab, setCurrentTab] = useState<TabName>('products')
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const showMessage: ShowMessage = (text, type) => {
    setToast({ text: text, type: type })
    setTimeout(() => setToast(null), 3500)
  }

  function handleLogout() {
    removeToken()
    setIsLoggedIn(false)
  }

  function openCouponsTab() {
    setCurrentTab('coupons')
  }

  function goToStorefront() {
    window.location.hash = ''
  }

  let mainContent
  if (!isLoggedIn) {
    mainContent = <LoginForm onLoginSuccess={() => setIsLoggedIn(true)} />
  } else if (currentTab === 'products') {
    mainContent = <ProductsPage showMessage={showMessage} />
  } else if (currentTab === 'overview') {
    mainContent = <OverviewPage openReturns={() => setCurrentTab('returns')} />
  } else if (currentTab === 'feedback') {
    mainContent = <FeedbackPage openReturns={() => setCurrentTab('returns')} showMessage={showMessage} />
  } else if (currentTab === 'returns') {
    mainContent = <OrdersPage key="returns" initialStatus="RETURN_REQUESTED" showMessage={showMessage} />
  } else if (currentTab === 'orders') {
    mainContent = <OrdersPage showMessage={showMessage} />
  } else if (currentTab === 'coupons') {
    mainContent = <CouponsPage showMessage={showMessage} />
  } else {
    mainContent = <SystemHealthPage />
  }

  return (
    <div className="adm">
      <header className="adm-head">
        <div className="adm-brand">
          <img src="/logo-icon.svg" alt="" className="adm-logo-img" />
          <span className="adm-logo-word">ecomut</span>
          <span className="adm-sub">{t("Admin")}</span>
        </div>
        {isMockMode && <span className="adm-badge amber">{t("MOCK DATA")}</span>}

        <div className="adm-head-right">
          <Preferences />
          <button className="adm-link-btn" type="button" onClick={goToStorefront}>
            {t("← Storefront")}
          </button>

          {isLoggedIn && (
            <>
              <span className="adm-greeting">{t("Hello, admin")}</span>
              <button className="adm-link-btn" type="button" onClick={handleLogout}>
                {t("Log out")}
              </button>
            </>
          )}
        </div>
      </header>

      {toast !== null && <div className={'adm-toast ' + toast.type}>{t(toast.text)}</div>}

      {isLoggedIn ? (
        <div className="adm-shell">
          <aside className="adm-side">
            {!isMockMode && <button className={currentTab === 'overview' ? 'active' : ''} onClick={() => setCurrentTab('overview')}>{t('Overview')}</button>}
            {!isMockMode && <button className={currentTab === 'feedback' || currentTab === 'returns' ? 'active' : ''} onClick={() => setCurrentTab('feedback')}>{t('Reviews & returns')}</button>}
            <button
              type="button"
              className={currentTab === 'products' ? 'active' : ''}
              onClick={() => setCurrentTab('products')}
            >
              {t("Products")}
            </button>
            <button
              type="button"
              className={currentTab === 'orders' ? 'active' : ''}
              onClick={() => setCurrentTab('orders')}
            >
              {t("Orders")}
            </button>
            <button
              type="button"
              className={currentTab === 'coupons' ? 'active' : ''}
              onClick={openCouponsTab}
            >
              {t("Coupons")}
            </button>
            <button
              type="button"
              className={currentTab === 'health' ? 'active' : ''}
              onClick={() => setCurrentTab('health')}
            >
              {t("System Health")}
            </button>
          </aside>
          <main>{mainContent}</main>
        </div>
      ) : (
        <main>{mainContent}</main>
      )}
    </div>
  )
}