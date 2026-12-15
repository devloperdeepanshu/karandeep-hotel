import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { BACKEND_ORIGIN } from './services/api';

// Wake the (free-tier) backend as early as possible so the first API call isn't a cold start
try {
  fetch(`${BACKEND_ORIGIN}/api/health`, { mode: 'cors', cache: 'no-store' }).catch(() => {});
} catch (_e) {}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
