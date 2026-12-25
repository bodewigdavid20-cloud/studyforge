import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Service Worker nur im Production-/PWA-Build (GitHub Pages) registrieren,
// niemals auf dem lokalen PC-Entwicklungsserver (localhost:5173)!
if (
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
) {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        const checkUpdate = () => {
          if (navigator.onLine) {
            reg.update().catch(() => {});
          }
        };
        checkUpdate();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkUpdate();
        });
        window.addEventListener('online', checkUpdate);
      })
      .catch(() => {
        // Stiller Fallback falls SW nicht verfügbar
      });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
