import { StrictMode, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import AdminApp from '../admin/AdminApp';
import App from './App.jsx';
import './index.css';

function subscribeHash(callback) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function getHashSnapshot() {
  return window.location.hash;
}

// eslint-disable-next-line react-refresh/only-export-components
function RootApp() {
  const hash = useSyncExternalStore(subscribeHash, getHashSnapshot);
  const isAdmin = hash.startsWith('#/admin');
  return isAdmin ? <AdminApp /> : <App />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootApp />
  </StrictMode>
);
