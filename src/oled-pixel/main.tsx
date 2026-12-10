import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { OledApp } from './OledApp';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OledApp />
  </StrictMode>,
);
