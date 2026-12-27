import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './styles/tokens.css';
import './styles/layout.css';
import { App } from './App';
import './styles/motion.css';

const root = document.getElementById('root');
if (!root) throw new Error('KineTrust: #root missing');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
