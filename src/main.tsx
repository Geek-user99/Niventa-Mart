import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onRegisterError() {
      // ignore registration issues in restricted environments
    },
  });
}

// Suppress automatic browser install banners/popups across the site;
// admin can still install manually from browser 3-dot menu on /admin.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
});

createRoot(document.getElementById('root')!).render(<App />);
