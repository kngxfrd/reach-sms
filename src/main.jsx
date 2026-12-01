import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LoadingBar } from './components/ui.jsx';
import { Landing, PaymentCallback } from './landing.jsx';
import { Dashboard } from './dashboard.jsx';
import './styles.css';

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('reach_token'));
  const params = new URLSearchParams(window.location.search);
  const callbackReference = params.get('reference') || params.get('trxref');
  if (window.location.pathname === '/payment/callback' && callbackReference) {
    return <PaymentCallback token={token} reference={callbackReference} onSignIn={() => { window.history.replaceState({}, '', '/'); window.location.reload(); }} />;
  }
  if (!token) return <Landing onAuth={(nextToken) => { localStorage.setItem('reach_token', nextToken); setToken(nextToken); window.scrollTo({ top: 0 }); }} />;
  return <Dashboard token={token} onSignOut={() => { localStorage.removeItem('reach_token'); setToken(null); window.history.replaceState({}, '', '/'); }} />;
}

createRoot(document.getElementById('root')).render(<><LoadingBar /><App /></>);
