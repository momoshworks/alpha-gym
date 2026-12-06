import { useEffect, useState } from 'react';
import AdminDashboard from './components/AdminDashboard';
import { DEFAULT_OFFERS } from './data/alphaData';
import { applyTheme, getInitialTheme } from './utils/theme';
import { GridVignetteBackground } from './components/ui/GridVignetteBackground';

const STORAGE_OFFERS_KEY = 'alpha_gym_offers_v1';

export default function AdminApp() {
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
    <>
      <GridVignetteBackground size={48} x={50} y={40} horizontalVignetteSize={85} verticalVignetteSize={75} intensity={80} />
      <AdminDashboard
        offers={offers}
        onUpdateOffers={setOffers}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />
    </>
  );
}
