import { createRoot } from 'react-dom/client';
import './i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseProvider } from './lib/FirebaseProvider';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <FirebaseProvider>
      <App />
    </FirebaseProvider>
  </ErrorBoundary>,
);
