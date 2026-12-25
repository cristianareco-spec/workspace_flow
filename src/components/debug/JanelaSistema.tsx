/**
 * O sistema de verdade, dentro do trama. Serve para a pessoa entrar com a conta dela (o trama percebe quando a tela para de
 * pedir senha, e começa) e para ver de perto uma tela que o Debug apontou. A sessão é a mesma da visita, e só deste sistema.
 */
import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import type { Sistema } from '../../data/debug/tipos';
import { fraseDoErro } from '../../data/voz';
import { Estado, TextoAnimado } from '../MarcaMotion';
import { Tecendo } from '../plano/desenhos';
import { Rotulo, Titulo } from '../Titulo';
import { Icon } from '../ui';
import { FaixaNavegador } from '../FaixaNavegador';
import { motorDe } from './corrida';
import { Janela } from './Janela';
import { hostDe } from './partes';

type WebviewEl = HTMLElement & { getURL: () => string; getWebContentsId: () => number; reload: () => void; loadURL: (u: string) => Promise<void> };
/** `passo`: a senha passou, e a página ainda não é a do sistema. Pode faltar aprovar no celular ou escolher a empresa: quem diz que entrou é a pessoa. */
type Situacao = 'abrindo' | 'senha' | 'codigo' | 'passo' | 'livre' | 'recusou' | 'porteiro' | 'nao-abriu' | 'entrando';
const OLHA = 1200;

type Props = { s: Sistema; /** `entrar`: espera a pessoa passar pela tela de entrada. `ver`: só mostra. */ modo: 'entrar' | 'ver'; url?: string; onFechar: () => void; onEntrou?: () => void; onSemEntrar?: () => void };
export function JanelaSistema({ s, modo, url, onFechar, onEntrou, onSemEntrar }: Props) {
  const [sessao, setSessao] = useState<{ particao: string; url: string } | null>(null), [onde, setOnde] = useState(url ?? s.url), [sit, setSit] = useState<Situacao>('abrindo'), [erro, setErro] = useState(''), [carregando, setCarregando] = useState(true);
  const [num, setNum] = useState(0);
  const el = useRef<WebviewEl | null>(null), wc = useRef(0), conta = useRef({ viu: false, livres: 0, indo: false }), vale = useRef(true), carrega = useRef(true); carrega.current = carregando;
  useEffect(() => { vale.current = true; void motorDe(s.id).entrada(s.id).then((x) => { if (vale.current) setSessao(x); }, (e) => { if (vale.current) { setErro(fraseDoErro(e, 'preparar a entrada')); setSit('nao-abriu'); } }); return () => { vale.current = false; }; }, [s.id]);

  const entrou = useCallback(async () => {
    const c = conta.current; if (c.indo || !wc.current) return; c.indo = true; setSit('entrando');
    try { await motorDe(s.id).entrou(s.id, wc.current); if (vale.current) onEntrou?.(); } catch (e) { c.indo = false; if (vale.current) { setErro(fraseDoErro(e, 'usar a sua entrada')); setSit('livre'); } }
  }, [s.id, onEntrou]);
  // a página ainda pede senha ou código? O motor olha se há um campo desses à vista, e nunca o que está escrito nele
  useEffect(() => {
    if (modo !== 'entrar' || !sessao) return;
    const h = window.setInterval(() => {
      const c = conta.current; if (!wc.current || c.indo) return;
      void motorDe(s.id).entradaOlhar(s.id, wc.current).then((r) => {
        if (!vale.current || c.indo) return; setOnde(r.url || s.url); if (r.recusou) { setSit('recusou'); return; }
        if (r.pede) { c.viu = true; c.livres = 0; setSit(r.pede); return; }
        if (carrega.current) { c.livres = 0; return; } c.livres++;
        if (c.livres < 2) return; if (c.viu && r.dentro) void entrou(); else setSit((x) => (x === 'porteiro' || x === 'nao-abriu' ? x : c.viu ? 'passo' : 'livre'));
      }).catch(() => undefined);
    }, OLHA);
    return () => window.clearInterval(h);
  }, [modo, sessao, s.id, s.url, entrou]);

  const liga = useCallback((x: HTMLElement | null) => {
    if (!x || el.current === x) return; const w = x as WebviewEl; el.current = w; const lugar = () => { try { setOnde(w.getURL()); } catch { /* ainda abrindo */ } };
    w.addEventListener('dom-ready', () => { try { wc.current = w.getWebContentsId(); setNum(wc.current); } catch { /* a próxima vez traz */ } });
    w.addEventListener('did-start-loading', () => setCarregando(true)); w.addEventListener('did-stop-loading', () => { setCarregando(false); lugar(); setSit((k) => (k === 'abrindo' && modo === 'ver' ? 'livre' : k)); });
    w.addEventListener('did-navigate', (e) => { lugar(); const n = (e as Event & { httpResponseCode?: number }).httpResponseCode; setErro(''); setSit((k) => (n === 401 ? 'porteiro' : k === 'porteiro' || k === 'nao-abriu' || k === 'recusou' ? 'abrindo' : k)); });
    w.addEventListener('did-navigate-in-page', lugar);
    w.addEventListener('did-fail-load', (e) => { const f = e as Event & { errorCode?: number; isMainFrame?: boolean; errorDescription?: string }; if (!f.isMainFrame || f.errorCode === -3) return; setErro(f.errorDescription === 'ERR_CONNECTION_REFUSED' ? 'Nada respondeu neste endereço. Confira se o sistema está no ar.' : f.errorDescription === 'ERR_NAME_NOT_RESOLVED' ? 'Este endereço não existe na rede. Confira se está escrito certo, ou se falta ligar a VPN.' : /CERT/.test(f.errorDescription ?? '') ? 'O certificado deste endereço não é aceito pelo navegador.' : 'A página não abriu. Confira o endereço e tente de novo.'); setSit('nao-abriu'); });
  }, [modo]);

  const deNovo = () => { setErro(''); setSit('abrindo'); setCarregando(true); if (el.current) void el.current.loadURL(url ?? s.url).catch(() => undefined); }, seguro = onde.startsWith('https:'), aberta = sit !== 'abrindo' && sit !== 'nao-abriu' && sit !== 'entrando';
  const pronta = sit === 'livre' || sit === 'passo', frase = { abrindo: 'Abrindo o sistema.', senha: 'Entre com a sua conta de teste. Quando você passar, o trama começa sozinho.', codigo: 'Agora o código que o sistema mandou para você.', passo: 'Se ainda falta um passo, termine aqui. Já dentro do sistema, comece.', livre: 'Esta tela não pede senha. Se você já está dentro do sistema, comece.', recusou: 'O Google não deixa entrar por dentro de outro app. Use e-mail e senha, ou outra conta de teste.', porteiro: 'O servidor pede usuário e senha antes de abrir.', 'nao-abriu': erro, entrando: 'Você entrou. Começando a caçar.' }[sit];
  return (
    <Janela nome={modo === 'entrar' ? `Entrar em ${s.nome}` : s.nome} titulo={<Titulo n={2} tom={modo === 'entrar' ? 'voce' : 'neutro'} icone={modo === 'entrar' ? 'lock' : 'globe'}>{modo === 'entrar' ? `Entre em ${s.nome}` : s.nome}</Titulo>} classe="dg-entrar" onFechar={onFechar}>
      <div className="dg-ender"><button type="button" className="btn g i sm" onClick={() => el.current?.reload()} aria-label="Recarregar"><Icon name="reload" size={13} /></button><span className={`dg-ender-u${seguro ? ' ok' : ''}`} title={seguro ? 'Conexão protegida' : 'Conexão sem proteção: normal em endereço deste computador'}><Icon name={seguro ? 'lock' : 'globe'} size={12} /><b>{hostDe(onde)}</b><span className="ell">{onde.replace(/^https?:\/\/[^/]+/, '').slice(0, 160)}</span></span></div>
      <div className="dg-web">
        {sessao && createElement('webview', { ref: liga, src: url ?? sessao.url, partition: sessao.particao, 'aria-label': `Página de ${s.nome}` })}
        <FaixaNavegador id={num} aqui />
        {(sit === 'abrindo' || sit === 'entrando') && <div className="dg-web-t"><Tecendo tam={96} /><TextoAnimado as="b" texto={sit === 'entrando' ? 'Você entrou' : 'Tramando'} /></div>}
        {sit === 'nao-abriu' && <div className="dg-web-t"><Estado tipo="erro" titulo="O sistema não abriu." texto={erro} acao={<button className="btn p" onClick={deNovo}><Icon name="reload" size={14} />Tentar de novo</button>} /></div>}
        {sit === 'porteiro' && <Porteiro s={s} pronto={deNovo} />}
      </div>
      <footer className="nv-jan-pe fr-pe">
        <p className="dg-seguro">{modo === 'entrar' ? <><Icon name="lock" size={14} /><span role="status">{sit === 'nao-abriu' ? 'O trama não vê a sua senha.' : frase}{sit === 'senha' && ' O trama não vê a sua senha.'}</span></> : <><Icon name="hand" size={14} /><span>Aqui quem mexe é você: o que você clicar vale no sistema.</span></>}</p>
        {modo === 'entrar' ? <>{onSemEntrar && <button type="button" className="btn" onClick={onSemEntrar}>Seguir sem entrar</button>}<button type="button" className={`btn${pronta ? ' p' : ''}`} disabled={!aberta || sit === 'porteiro'} onClick={() => void entrou()}>{pronta ? 'Começar a caçar' : 'Já entrei'}</button></> : <button type="button" className="btn p" onClick={onFechar}>Fechar</button>}
      </footer>
    </Janela>
  );
}

/** Usuário e senha que o servidor pede antes de qualquer página, comum em endereço de teste. */
function Porteiro({ s, pronto }: { s: Sistema; pronto: () => void }) {
  const [u, setU] = useState(''), [k, setK] = useState(''), [erro, setErro] = useState('');
  return (
    <form className="dg-web-t dg-porteiro" onSubmit={(e) => { e.preventDefault(); if (!u) return; motorDe(s.id).porteiro(s.id, u, k).then(() => { setK(''); pronto(); }, (x) => setErro(fraseDoErro(x, 'usar este usuário'))); }}>
      <Titulo tom="atencao" icone="key" dica="É a senha do endereço de teste, e não a da sua conta.">O servidor pede uma senha antes de abrir</Titulo>
      <label className="fr-campo"><Rotulo icone="user">Usuário</Rotulo><input className="field" value={u} autoFocus autoComplete="off" onChange={(e) => setU(e.target.value)} /></label>
      <label className="fr-campo"><Rotulo icone="key">Senha</Rotulo><input className="field" type="password" value={k} autoComplete="off" onChange={(e) => setK(e.target.value)} /></label>
      {erro && <p className="dg-erro" role="alert">{erro}</p>}
      <p className="fr-dica">Fica só na memória, e some quando o trama fecha.</p>
      <button className="btn p" disabled={!u}>Abrir</button>
    </form>
  );
}
