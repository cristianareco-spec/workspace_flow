import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useTrama } from './data/store';
import { desktop } from './platform';
import { useUpdate } from './updates';
import { handleMcp } from './ai/mcp';
import { Icon } from './components/ui';
import Espacos from './screens/Espacos';
import CanvasRoute from './screens/canvas/CanvasScreen';
import Trilhas from './screens/Trilhas';
import Materiais from './screens/Materiais';
import Pessoas from './screens/Pessoas';
import Ajustes from './screens/Ajustes';

export default function App() {
  const theme = useTrama((s) => s.settings.theme);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => desktop?.mcp.onCall(handleMcp), []);
  return (
    <>
      <Routes>
        <Route path="/" element={<Espacos />} />
        <Route path="/espacos/:id" element={<CanvasRoute />} />
        <Route path="/trilhas" element={<Trilhas />} />
        <Route path="/materiais" element={<Materiais />} />
        <Route path="/pessoas" element={<Pessoas />} />
        <Route path="/ajustes" element={<Ajustes />} />
      </Routes>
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
