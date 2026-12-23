import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import '@fontsource-variable/geist-mono';
import '@fontsource/instrument-serif';
import '@fontsource/virgil';
import './index.css';
import './styles/flow18.css';
import './styles/novelos.css';
import './styles/processos.css';
import './styles/marca.css';
import './styles/estilos-card.css';
import './styles/agentes.css';
import './styles/carregando.css';
import './styles/af-extras.css';
import './styles/plano.css';
import './styles/casa.css';
import { applyBrand } from './config';
import App from './App';

applyBrand();

// No app de desktop a página abre de um arquivo local, onde só o roteamento por # funciona.
const Router = window.location.protocol === 'file:' ? HashRouter : BrowserRouter;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
);
