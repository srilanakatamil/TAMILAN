import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import './index.css';

declare global {
  interface Window {
    __TAMILAN_MOUNTED?: boolean;
  }
}

window.__TAMILAN_MOUNTED = true;

window.addEventListener('vite:preloadError', () => {
  window.location.reload();
});

const isAdminRoute =
  typeof window !== 'undefined' && /^\/admin(\/|\.html)?$/i.test(window.location.pathname);

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App portalMode={isAdminRoute ? 'admin' : 'customer'} />
  </AppErrorBoundary>
);
