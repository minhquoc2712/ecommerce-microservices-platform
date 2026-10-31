// Main component of the admin page: the login screen, the menu bar and two pages
// (Products, Orders). Open this page at: http://localhost:5173/#/admin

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
    event.preventDefault() // stop the browser from reloading the page

    try {
      const result = await api.login({ email: email, password: password })
      saveToken(result.token)
      props.onLoginSuccess()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  return (
    <form className="adm-card adm-form adm-login" onSubmit={handleSubmit}>
      <h2>Đăng nhập Seller/Admin</h2>

      <label>
        Email
        <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>

      <label>
        Mật khẩu
        <input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>

      {errorMessage !== '' && <p className="adm-err">{errorMessage}</p>}

      <button className="adm-btn primary" type="submit">
        Đăng nhập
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
  // Whether the user is logged in (having a token in the browser means logged in).
  const [isLoggedIn, setIsLoggedIn] = useState(Boolean(getToken()))
  // Which tab is being viewed.
  const [currentTab, setCurrentTab] = useState<TabName>('products')
  // Small message shown at the corner of the screen (null means hidden).
  const [toast, setToast] = useState<ToastMessage | null>(null)

  // Show a message for 3.5 seconds, then hide it automatically. The child pages call this function.
  const showMessage: ShowMessage = (text, type) => {
    setToast({ text: text, type: type })
    setTimeout(() => setToast(null), 3500)
  }

  function handleLogout() {
    removeToken()
    setIsLoggedIn(false)
  }

  // Decide what to show as the main content.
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
        <h1>Quản trị cửa hàng</h1>
        {isMockMode && <span className="adm-badge amber">DỮ LIỆU GIẢ</span>}

        {isLoggedIn && (
          <>
            <nav>
              <button
                className={currentTab === 'products' ? 'active' : ''}
                onClick={() => setCurrentTab('products')}
              >
                Sản phẩm
              </button>
              <button
                className={currentTab === 'orders' ? 'active' : ''}
                onClick={() => setCurrentTab('orders')}
              >
                Đơn hàng
              </button>
            </nav>
            <button className="adm-btn sm" onClick={handleLogout}>
              Đăng xuất
            </button>
          </>
        )}
      </header>

      {toast !== null && <div className={'adm-toast ' + toast.type}>{toast.text}</div>}

      <main>{mainContent}</main>
    </div>
  )
}
