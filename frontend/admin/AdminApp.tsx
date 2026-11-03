// Main component of the Seller/Admin portal: login screen, ecomut brand header,
// sidebar navigation, and two management views (Products, Orders).
// Open at: http://localhost:5173/#/admin

import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, getErrorMessage, getToken, saveToken, removeToken, isMockMode } from './api'
import ProductsPage from './ProductsPage'
import OrdersPage from './OrdersPage'
import type { ShowMessage } from './types'
import './admin.css'

/* ---------- Login screen ---------- */

interface LoginFormProps {
  onLoginSuccess: () => void
}

function LoginForm(props: LoginFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    try {
      const result = await api.login({ email: email, password: password })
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
      <h2>Seller / Admin Login</h2>

      <label>
        Email
        <input
          type="email"
          required
          placeholder="admin@shop.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>

      <label>
        Password
        <input
          type="password"
          required
          placeholder="••••••••••••"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>

      {errorMessage !== '' && <p className="adm-err">{errorMessage}</p>}

      <button className="adm-btn primary" type="submit">
        Log in
      </button>

      <button className="adm-btn sm" type="button" onClick={fillAdminDemo}>
        Fill Demo Admin (admin@shop.com)
      </button>
    </form>
  )
}

/* ---------- Admin page ---------- */

type TabName = 'products' | 'orders'

interface ToastMessage {
  text: string
  type: 'ok' | 'err'
}

export default function AdminApp() {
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

  function goToStorefront() {
    window.location.hash = ''
  }

  let mainContent
  if (!isLoggedIn) {
    mainContent = <LoginForm onLoginSuccess={() => setIsLoggedIn(true)} />
  } else if (currentTab === 'products') {
    mainContent = <ProductsPage showMessage={showMessage} />
  } else {
    mainContent = <OrdersPage showMessage={showMessage} />
  }

  return (
    <div className="adm">
      <header className="adm-head">
        <div className="adm-brand">
          <img src="/logo-icon.svg" alt="" className="adm-logo-img" />
          <span className="adm-logo-word">ecomut</span>
          <span className="adm-sub">Admin</span>
        </div>
        {isMockMode && <span className="adm-badge amber">MOCK DATA</span>}

        <div className="adm-head-right">
          <button className="adm-link-btn" type="button" onClick={goToStorefront}>
            ← Storefront
          </button>

          {isLoggedIn && (
            <>
              <span className="adm-greeting">Hello, admin</span>
              <button className="adm-link-btn" type="button" onClick={handleLogout}>
                Log out
              </button>
            </>
          )}
        </div>
      </header>

      {toast !== null && <div className={'adm-toast ' + toast.type}>{toast.text}</div>}

      {isLoggedIn ? (
        <div className="adm-shell">
          <aside className="adm-side">
            <button
              type="button"
              className={currentTab === 'products' ? 'active' : ''}
              onClick={() => setCurrentTab('products')}
            >
              Products
            </button>
            <button
              type="button"
              className={currentTab === 'orders' ? 'active' : ''}
              onClick={() => setCurrentTab('orders')}
            >
              Orders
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
