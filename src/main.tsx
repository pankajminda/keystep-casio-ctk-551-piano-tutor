import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';
import { requestPersistentStorage } from './utils/storage.ts';

void requestPersistentStorage();

if (import.meta.env.PROD) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      void updateSW(true);
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const safeUpdate = () => {
        if (!navigator.onLine) return;
        void registration.update().catch(() => {
          // Ignore transient offline or proxy errors during background SW update checks
        });
      };
      // Check for new build whenever the installed mobile PWA returns to foreground
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          safeUpdate();
        }
      });
      // Periodic hourly background check while open on music stand
      window.setInterval(safeUpdate, 60 * 60 * 1000);
    },
  });
} else if ('serviceWorker' in navigator) {
  // Clean up any previously registered dev-sw.js so dev mode never hits 502 SW update errors
  void navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((reg) => {
        void reg.unregister().catch(() => {});
      });
    })
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
