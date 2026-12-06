import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import AdminDashboard from './components/AdminDashboard';
import { DEFAULT_OFFERS } from './data/alphaData';
import { applyTheme, getInitialTheme } from './utils/theme';

const STORAGE_OFFERS_KEY = 'alpha_gym_offers_v1';

function AdminApp() {
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [offers, setOffers] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_OFFERS_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_OFFERS;
    } catch {
      return DEFAULT_OFFERS;
    }
  });

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(STORAGE_OFFERS_KEY, JSON.stringify(offers));
  }, [offers]);

  return (
    <AdminDashboard
      offers={offers}
      onUpdateOffers={setOffers}
      theme={theme}
      onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
    />
  );
}

createRoot(document.getElementById('admin-root')).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>
);
