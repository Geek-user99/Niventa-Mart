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

createRoot(document.getElementById('root')!).render(<App />);
