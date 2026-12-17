// En premier : reprend les données enregistrées sous l'ancien nom (« jalons-… »).
import './lib/migrateKeys';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { StoreProvider } from './store/store.jsx';
import './index.css';
import './lib/install';

// Mode hors connexion / installation : uniquement quand l'app est servie en HTTPS (ou localhost).
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </React.StrictMode>
);
