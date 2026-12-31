import { lazy, Suspense, useEffect, useState } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { usePlantao } from './ai/plantao';
import { useMutiroes } from './ai/mutirao';
import { useRituaisLigados } from './ai/rituais';
import { useFrotaEscuta, useFrotaTrabalhando } from './data/frotaStore';
import { useRondaDeNovidades } from './data/novidadesStore';
import { semLugar, useNavegadorDoTrama } from './data/navegador';
import { useTrama } from './data/store';
import { aoGravar } from './data/gravacao';
import { desktop } from './platform';
import { useUpdate } from './updates';
import { handleMcp } from './ai/mcp';
import { live } from './ai/live';
import { ChatDock, useChatUI } from './components/ChatDock';
import { Recorder, useRec } from './components/Recorder';
import { Conversas } from './components/Conversas';
import { Avisos, setAvisoRota } from './components/Avisos';
import { NavDentro } from './components/NavDentro';
import { useTabKeys } from './components/SpaceTabs';
import { Notice, notify } from './components/Notice';
import { CarregandoTrama, JanelaPlano, TelaBloqueada } from './components/plano';
import { assinarPlano } from './data/pagamento';
import './data/plano'; // confere a licença desde a abertura do app, e não só quando alguém abre Ajustes
import { Protecao } from './components/Protecao';
import { insertNode } from './ai/tools';
import { Icon } from './components/ui';
import { hostOf, newNote, newTab, useLiveView } from './screens/canvas/web';
import Espacos from './screens/Espacos';
const CanvasRoute = lazy(() => import('./screens/canvas/CanvasScreen'));
const Novelos = lazy(() => import('./screens/Novelos'));
const Frota = lazy(() => import('./screens/Frota'));
const Debug = lazy(() => import('./screens/Debug'));
const ApkStar = lazy(() => import('./screens/ApkStar'));
const Trilhas = lazy(() => import('./screens/Trilhas'));
const Materiais = lazy(() => import('./screens/Materiais'));
const Pessoas = lazy(() => import('./screens/Pessoas'));
const Ajustes = lazy(() => import('./screens/Ajustes'));
const Ajuda = lazy(() => import('./screens/Ajuda'));
import Entrar from './screens/Entrar';
import { Abertura, tirarCarga } from './components/Abertura';
import { marcaPadrao } from './config';
import { Integrar } from './screens/Integrar';
import { ProjetoLoader } from './components/ProjetoLoader';
import { SenhaImportar } from './components/TrocaEspaco';
import { Transferencias } from './components/Transferencias';
import { Perfil } from './components/Perfil';
import { Boasvindas } from './screens/Boasvindas';
import { Preparo } from './screens/Preparo';
import { AgentesEmDia } from './components/AgentesEmDia';
import { useAtualizandoAgentes } from './data/versoesStore';
import { CentralNotificacoes } from './components/agentes/CentralNotificacoes';
import { IlhaNovelo } from './components/agentes/IlhaNovelo';
import { PasseioNovelos } from './components/passeio/Porteiro';
import { Compartilhar } from './components/Compartilhar';
import { Perguntas } from './components/Pergunta';

export default function App() {
  const theme = useTrama((s) => s.settings.theme);
  const puro = useTrama((s) => !!s.settings.puro);
  const pontos = useTrama((s) => s.settings.pontos !== false);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.tom = puro ? 'puro' : 'suave';
    document.documentElement.dataset.pontos = pontos ? 'sim' : 'nao';
    desktop?.win.theme(theme, puro);
    // A tela de carga do index.html lê o tema daqui na próxima abertura.
    try { localStorage.setItem('trama-tema', theme); } catch { /* sem armazenamento */ }
  }, [theme, puro, pontos]);
  // Sem a marca do trama não há abertura animada: a tela de carga sai assim que o app desenha.
  useEffect(() => { if (!marcaPadrao) tirarCarga(); }, []);
  useEffect(() => { if (desktop) document.documentElement.classList.add('desktop', `os-${desktop.platform}`); }, []);
  useEffect(() => desktop?.mcp.onCall(handleMcp), []);
  // Navegador sem espaço: a pessoa precisa saber na hora, antes de perder o que está fazendo.
  useEffect(() => { aoGravar((r) => (r === 'falhou' ? notify('Não deu para gravar: o navegador está sem espaço. Exporte o espaço em Compartilhar e apague o que não usa.', 'erro') : notify('Voltou a gravar.'))); return () => aoGravar(null); }, []);
  const navigate = useNavigate();
  useEffect(() => { live.navigate = navigate; setAvisoRota((r) => navigate(r)); }, [navigate]);
  usePlantao();
  useMutiroes();
  useRituaisLigados();
  useFrotaEscuta();
  useRondaDeNovidades();
  useNavegadorDoTrama();
  useTabKeys();
  // Capturas do navegador interno entram no quadro aberto.
  useEffect(() => desktop?.browser.onCaptured((shot) => {
    const nao = semLugar(); if (nao) { notify(nao); return nao; }
    const w = 480;
    const h = Math.round((shot.height / Math.max(1, shot.width)) * (w - 12)) + 44;
    const id = insertNode({ type: 'image', width: w, height: Math.min(h, 1400), data: { title: shot.title, url: shot.file, source: shot.url } });
    if (!id) return 'Não deu para colocar no quadro.'; notify('Captura colocada no quadro.'); return '';
  }), []);
  // Abas enviadas do navegador viram uma tela ao vivo (uma mini aba por página) e já abrem.
  useEffect(() => desktop?.browser.onLive?.((list) => {
    const nao = semLugar(); if (nao) { notify(nao); return nao; }
    const tabs = list.map((t) => newTab(t.url, t.title, { ...(t.file ? { thumb: t.file } : {}), notes: (t.notes ?? []).map((n) => newNote({ title: n.title, text: n.text, ...(n.target ? { target: n.target } : {}), ...(n.x != null && n.y != null ? { x: n.x, y: n.y } : {}) })) }));
    const title = list.length > 1 ? hostOf(list[0].url) || 'Sistema' : list[0]?.title || 'Tela';
    const id = insertNode({ type: 'web', width: 480, data: { title, tabs, active: 0 } });
    if (!id) return 'Não deu para colocar no quadro.';
    notify(list.length > 1 ? `Tela ao vivo criada com ${list.length} abas.` : 'Tela ao vivo criada no quadro.');
    window.setTimeout(() => useLiveView.getState().show(id, 0), 400); return '';
  }), []);
  const rota = useLocation().pathname;
  const gate = useTrama((s) => !!s.signedOut || (!!desktop && !s.welcomed && !s.owner));
  if (gate) return <><Entrar /><Notice /><Perguntas /></>;
  return (
    <>
      {marcaPadrao && <Abertura />}
      <Protecao chave={rota} aoInicio={() => navigate('/')}>
      {/* Cada tela só carrega quando é aberta: a abertura do app fica mais leve. */}
      <Suspense fallback={<div className="tela-carregando"><CarregandoTrama texto="Abrindo" /></div>}>
      <Routes>
        <Route path="/" element={<Espacos />} />
        <Route path="/espacos/:id" element={<CanvasRoute />} />
        <Route path="/espacos/:id/etapa/:step" element={<CanvasRoute />} />
        <Route path="/trilhas" element={<Trilhas />} />
        <Route path="/materiais" element={<Materiais />} />
        <Route path="/pessoas" element={<Pessoas />} />
        <Route path="/novelos" element={<TelaBloqueada recurso="novelos" voltar={() => navigate('/')}><Novelos /></TelaBloqueada>} />
        <Route path="/frota" element={<Frota />} />
        <Route path="/debug" element={<Debug />} />
        <Route path="/apk-star" element={<ApkStar />} />
        <Route path="/ajustes" element={<Ajustes />} />
        <Route path="/ajuda" element={<Ajuda />} />
      </Routes>
      </Suspense>
      </Protecao>
      <Protecao calada chave={rota}><IlhaNovelo /></Protecao>
      <Protecao calada chave={rota}><PasseioNovelos /></Protecao>
      <ChatDock />
      <Integrar />
      <ProjetoLoader />
      <SenhaImportar />
      <Transferencias />
      <Perfil />
      <Boasvindas />
      <Preparo />
      <Conversas />
      <Avisos />
      <AgentesEmDia />
      <CentralNotificacoes />
      <Compartilhar />
      <JanelaPlano assinar={assinarPlano} />
      <NavDentro />
      <Recorder />
      <Notice />
      <UpdateBanner />
      <Perguntas />
    </>
  );
}

/**
 * Atualização sozinha: com a versão nova baixada, conta 60 s e reinicia para instalar.
 * Espera se houver gravação, conversa com a IA ou agente em andamento; "Depois" deixa para quando
 * o computador ficar parado ou o app for fechado. Fica por cima de qualquer janela: a contagem nunca corre escondida.
 * A janela de pagamento é a única que o navegador põe por cima de tudo, então com ela aberta a contagem espera.
 */
function UpdateBanner() {
  const u = useUpdate();
  const recording = useRec((s) => s.phase !== 'idle');
  const chatting = useChatUI((s) => s.busy);
  // reiniciar para atualizar pararia os agentes da frota no meio do trabalho
  const frota = useFrotaTrabalhando();
  const agentes = useAtualizandoAgentes(); // e deixaria pela metade a instalação do agente que está sendo atualizado
  const busy = recording || chatting || frota || agentes;
  const [left, setLeft] = useState(60);
  const [later, setLater] = useState(false);
  useEffect(() => { desktop?.update.busy(busy); }, [busy]);
  const ready = u.status === 'ready' && !!desktop;
  useEffect(() => {
    if (!ready || later || busy) return;
    const t = window.setInterval(() => { if (!document.querySelector('dialog:modal')) setLeft((n) => n - 1); }, 1000);
    return () => window.clearInterval(t);
  }, [ready, later, busy]);
  useEffect(() => { if (ready && !later && !busy && left <= 0) void desktop?.update.install(); }, [ready, later, busy, left]);
  if (!ready || later) return null;
  return (
    <div className="toast pop" role="status" style={{ position: 'fixed', right: 16, top: 56, zIndex: 9500 }}>
      <Icon name="ok" />
      {busy ? `Versão ${u.version} pronta: atualiza quando você terminar` : `Atualizando para a versão ${u.version} em ${left}s`}
      <button className="btn p" style={{ height: 28 }} onClick={() => desktop?.update.install()}>Atualizar agora</button>
      <button className="btn g" style={{ height: 28 }} onClick={() => setLater(true)}>Depois</button>
    </div>
  );
}
