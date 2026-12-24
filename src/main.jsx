import React from 'react';
import { createRoot } from 'react-dom/client';
import App, { NotFound } from './App.jsx';
import Admin from './Admin.jsx';
import Legal from './Legal.jsx';
import './fonts.css';
import './styles.css';

const path = window.location.pathname.replace(/\/$/, '');
const isAdmin = path === '/admin';
const legalDoc = path === '/privacidade' ? 'privacidade' : path === '/termos' ? 'termos' : null;
const known = path === '' || path === '/' || isAdmin || legalDoc || /^\/projeto\/[^/]+$/.test(path);
createRoot(document.getElementById('root')).render(
  <React.StrictMode>{isAdmin ? <Admin /> : legalDoc ? <Legal doc={legalDoc} /> : known ? <App /> : <NotFound />}</React.StrictMode>,
);
