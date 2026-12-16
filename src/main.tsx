import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { applyBrand } from './config';
import Espacos from './screens/Espacos';
import CanvasRoute from './screens/canvas/CanvasScreen';

applyBrand();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Espacos />} />
        <Route path="/espacos/:id" element={<CanvasRoute />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
