import { lazy, StrictMode, Suspense, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App.jsx';
import './index.css';

const AdminApp = lazy(() => import('../admin/AdminApp'));

function subscribeHash(callback) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function getHashSnapshot() {
  return window.location.hash;
}

export default function RootApp() {
  const hash = useSyncExternalStore(subscribeHash, getHashSnapshot);
  const isAdmin = hash.startsWith('#/admin');
  return isAdmin ? <Suspense fallback={null}><AdminApp /></Suspense> : <App />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootApp />
  </StrictMode>
);
