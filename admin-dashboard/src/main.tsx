import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AdminErrorBoundary } from './components/AdminErrorBoundary.tsx';
import './index.css';
import { initAdminSentry } from './lib/sentry.ts';

initAdminSentry();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminErrorBoundary>
      <App />
    </AdminErrorBoundary>
  </StrictMode>
);
