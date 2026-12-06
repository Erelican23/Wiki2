// Globale Tokens und Grundstile zuerst, damit Komponenten-Stylesheets sie überschreiben können
import './styles/tokens.css';
import './styles/base.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { notify } from './state/actions';
import { initZoom } from './zoom';
import { applySavedColumns } from './ui';

// Unerwartete Fehler einheitlich melden statt sie still in der Konsole zu lassen (UX-069)
window.addEventListener('unhandledrejection', (e) => {
  const msg = e.reason instanceof Error ? e.reason.message : String(e.reason);
  notify('Unerwarteter Fehler. Das Bauteil ist gesichert.', 'error', { details: [msg] });
});

initZoom();
applySavedColumns();
createRoot(document.getElementById('root')!).render(<App />);
