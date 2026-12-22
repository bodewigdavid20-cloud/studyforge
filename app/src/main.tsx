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
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Stiller Fallback falls SW nicht verfügbar
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
