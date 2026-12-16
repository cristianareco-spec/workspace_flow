import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import '@fontsource/instrument-serif';
import './index.css';
import { applyBrand } from './config';
import Espacos from './screens/Espacos';
import CanvasRoute from './screens/canvas/CanvasScreen';

applyBrand();

// No app de desktop a página abre de um arquivo local, onde só o roteamento por # funciona.
const Router = window.location.protocol === 'file:' ? HashRouter : BrowserRouter;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <Routes>
        <Route path="/" element={<Espacos />} />
        <Route path="/espacos/:id" element={<CanvasRoute />} />
      </Routes>
    </Router>
  </StrictMode>,
);
