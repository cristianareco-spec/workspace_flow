import { useEffect } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { useTrama } from './data/store';
import { desktop } from './platform';
import { useUpdate } from './updates';
import { handleMcp } from './ai/mcp';
import { live } from './ai/live';
import { ChatDock } from './components/ChatDock';
import { Recorder } from './components/Recorder';
import { Notice, notify } from './components/Notice';
import { insertNode } from './ai/tools';
import { Icon } from './components/ui';
import Espacos from './screens/Espacos';
import CanvasRoute from './screens/canvas/CanvasScreen';
import Trilhas from './screens/Trilhas';
import Materiais from './screens/Materiais';
import Pessoas from './screens/Pessoas';
import Ajustes from './screens/Ajustes';

export default function App() {
  const theme = useTrama((s) => s.settings.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    desktop?.win.theme(theme);
  }, [theme]);
  useEffect(() => { if (desktop) document.documentElement.classList.add('desktop', `os-${desktop.platform}`); }, []);
  useEffect(() => desktop?.mcp.onCall(handleMcp), []);
  const navigate = useNavigate();
  useEffect(() => { live.navigate = navigate; }, [navigate]);
  // Capturas do navegador interno entram no quadro aberto.
  useEffect(() => desktop?.browser.onCaptured((shot) => {
    const w = 480;
    const h = Math.round((shot.height / Math.max(1, shot.width)) * (w - 12)) + 44;
    const id = insertNode({ type: 'image', width: w, height: Math.min(h, 1400), data: { title: shot.title, url: shot.file, source: shot.url } });
    notify(id ? 'Captura colocada no canvas.' : 'Abra um espaço para receber as capturas do navegador.');
  }), []);
  return (
    <>
      <Routes>
        <Route path="/" element={<Espacos />} />
        <Route path="/espacos/:id" element={<CanvasRoute />} />
        <Route path="/espacos/:id/etapa/:step" element={<CanvasRoute />} />
        <Route path="/trilhas" element={<Trilhas />} />
        <Route path="/materiais" element={<Materiais />} />
        <Route path="/pessoas" element={<Pessoas />} />
        <Route path="/ajustes" element={<Ajustes />} />
      </Routes>
      <ChatDock />
      <Recorder />
      <Notice />
      <UpdateBanner />
    </>
  );
}

/** Aviso discreto quando uma versão nova já foi baixada. */
function UpdateBanner() {
  const u = useUpdate();
  if (u.status !== 'ready' || !desktop) return null;
  return (
    <div className="toast pop" role="status" style={{ position: 'fixed', right: 16, top: 56, zIndex: 100 }}>
      <Icon name="ok" />Versão {u.version} pronta
      <button className="btn p" style={{ height: 28 }} onClick={() => desktop?.update.install()}>Reiniciar e atualizar</button>
      <button className="btn g i" aria-label="Depois" onClick={() => useUpdate.setState({ status: 'latest' })}><Icon name="x" /></button>
    </div>
  );
}
