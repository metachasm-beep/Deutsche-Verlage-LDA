import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { ObservatoryErrorBoundary } from './components/ObservatoryErrorBoundary.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ObservatoryErrorBoundary sectionLabel="Deutsche-Verlage-LDA Observatory">
      <App />
    </ObservatoryErrorBoundary>
  </StrictMode>
);
