/**
 * Arquivo conectado: um Google Docs, uma planilha do Excel, um painel do Power BI, uma página do
 * Notion… aberto de verdade dentro do card, com edição completa.
 *
 * - No app de desktop, o card usa um <webview> com a mesma sessão do navegador do trama: se a pessoa
 *   já entrou na conta (Ajustes → Contas conectadas), o arquivo abre logado. O trama nunca vê a senha.
 * - Parado, o card é só uma "janela" sobre o canvas (dá para arrastar e redimensionar).
 *   Duplo clique entra no arquivo para editar; Esc ou clique fora volta ao canvas.
 * - No navegador comum, mostra a prévia que o serviço permite e o link para abrir.
 */
import { createElement, memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReactFlow } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { desktop } from '../../platform';
import type { EmbedData } from '../../data/types';
import { SERVICES, accountOf, partitionOf, previewUrl, safeWebUrl, serviceFromUrl, serviceOf, type Service } from '../../data/services';
import { Ports, Resizer, styleOf, useBorn } from './nodes';
import { useCanvasActions, useCanvasUI } from './context';
import { DEVICES, VisualPanel, isLocalUrl, type Device, type FrameEl } from './VisualEdit';
import { abrirLink } from '../../components/NavDentro';
import { FaixaNavegador, naRecusa, useNumeroDaPagina } from '../../components/FaixaNavegador';
import { telaDeConta } from '../../data/faixas';
import { pessoaAbriu } from '../../data/abertos';

type WebviewEl = HTMLElement & { getURL: () => string; getTitle: () => string; reload: () => void; goBack: () => void; canGoBack: () => boolean; loadURL: (u: string) => Promise<void>; getWebContentsId?: () => number };
/** `parada`: o card veio de fora (ou a IA o fez), e a página só abre com o clique da pessoa. */
type P = { id: string; data: EmbedData & { parada?: boolean }; selected?: boolean; width?: number; height?: number };

export function ServiceGlyph({ s, size = 16 }: { s: Service; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      style={{ color: s.color }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: s.svg }} />
  );
}

/** Contas conectadas (atualiza ao voltar para a janela, depois do login no navegador do trama). */
export function useAccounts() {
  const [st, setSt] = useState<Record<string, boolean | null>>({});
  useEffect(() => {
    if (!desktop?.accounts) return;
    let alive = true;
    const load = () => desktop!.accounts.status().then((r) => { if (alive) setSt(r); }).catch(() => {});
    load();
    window.addEventListener('focus', load);
    const t = window.setInterval(load, 8000);
    return () => { alive = false; window.removeEventListener('focus', load); window.clearInterval(t); };
  }, []);
  return st;
}

/** Escolha do serviço e do arquivo: usada dentro do card vazio e no diálogo "Conectar". */
export function ServicePicker({ onPick, compact }: { onPick: (service: string, url: string) => void; compact?: boolean }) {
  const [link, setLink] = useState('');
  const [err, setErr] = useState('');
  const accounts = useAccounts();
  const submit = () => {
    const u = safeWebUrl(link);
    if (!u) { setErr('Cole um link que comece com https://'); return; }
    onPick(serviceFromUrl(u).id, u);
  };
  const groups = ['Comunicação', 'Google', 'Microsoft', 'Produtividade'] as const;
  return (
    <div className={`svc-pick nodrag nowheel${compact ? ' compact' : ''}`} onDoubleClick={(e) => e.stopPropagation()}>
      <form className="svc-link" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Icon name="link" />
        <input value={link} onChange={(e) => { setLink(e.target.value); setErr(''); }} placeholder="Cole o link do arquivo (Docs, Planilhas, Excel, Power BI, Notion…)" aria-label="Link do arquivo"
          onKeyDown={(e) => e.stopPropagation()} />
        <button className="btn sm p" type="submit">Conectar</button>
      </form>
      {err && <div className="svc-err">{err}</div>}
      {groups.map((g) => (
        <div key={g} className="svc-group">
          <div className="svc-gl">{g}</div>
          <div className="svc-grid">
            {SERVICES.filter((s) => s.group === g).map((s) => {
              const acc = accountOf(s.account);
              const on = acc ? accounts[acc.id] : undefined;
              return (
                <div key={s.id} className="svc-tile" title={s.hint}>
                  <button className="svc-main" onClick={() => onPick(s.id, s.home)}>
                    <ServiceGlyph s={s} size={20} />
                    <span className="ell">{s.name}</span>
                    {desktop && acc && on != null && <i className={`svc-dot${on ? ' on' : ''}`} title={on ? 'Conta conectada' : 'Conta não conectada'} />}
                  </button>
                  {s.create && <button className="svc-new" title={`Criar ${s.name} novo`} aria-label={`Criar ${s.name} novo`} onClick={() => onPick(s.id, s.create!)}><Icon name="plus" size={13} /></button>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {!desktop && <p className="svc-note">A edição completa dentro do card funciona no app de desktop do trama. Aqui no navegador aparece a prévia que o serviço permite.</p>}
    </div>
  );
}

/** A página do serviço: <webview> no app; prévia em <iframe> no navegador. */
export function Frame({ url, onNav, live, big, partition, hold, onRodar }: { url: string; onNav?: (url: string, title: string) => void; live: boolean; big?: boolean; partition: string; hold?: { current: FrameEl | null }; onRodar?: () => string }) {
  const [aviso, setAviso] = useState('');
  const ref = useRef<WebviewEl | null>(null);
  const keep = (el: HTMLElement | null) => { ref.current = el as WebviewEl | null; if (hold) hold.current = el as FrameEl | null; };
  const first = useRef(url);
  // Interface do projeto (localhost): só carrega quando o servidor responde, e carrega sozinha.
  const local = !!desktop && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);
  const [up, setUp] = useState(!local);
  useEffect(() => {
    if (!local || up) return;
    let off = false;
    const tick = () => { void fetch(first.current, { mode: 'no-cors', cache: 'no-store' }).then(() => { if (!off) setUp(true); }, () => undefined); };
    tick();
    const t = window.setInterval(tick, 2000);
    return () => { off = true; window.clearInterval(t); };
  }, [local, up]);
  // Servidor caiu com a tela aberta: em vez de mostrar a página velha (ou branca), volta para "Esperando… / Rodar agora".
  useEffect(() => {
    if (!local || !up) return;
    let off = false, falhas = 0;
    const t = window.setInterval(() => {
      void fetch(first.current, { mode: 'no-cors', cache: 'no-store' }).then(() => { falhas = 0; }, () => { if (!off && ++falhas >= 2) { setAviso(''); setUp(false); } });
    }, 4000);
    return () => { off = true; window.clearInterval(t); };
  }, [local, up]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !onNav) return;
    let t = 0;
    const report = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        try {
          const u = el.getURL();
          // O cartão lembra a última página do arquivo. Não a tela de entrada da conta, nem um endereço que ele mesmo se recusaria a abrir.
          if (safeWebUrl(u) && !telaDeConta(u) && !naRecusa(el.getWebContentsId?.())) onNav(u, el.getTitle());
        } catch { /* ainda carregando */ }
      }, 400);
    };
    el.addEventListener('did-navigate', report);
    el.addEventListener('did-navigate-in-page', report);
    el.addEventListener('page-title-updated', report);
    return () => { window.clearTimeout(t); el.removeEventListener('did-navigate', report); el.removeEventListener('did-navigate-in-page', report); el.removeEventListener('page-title-updated', report); };
  }, [onNav, up]);
  const num = useNumeroDaPagina(ref, up);
  if (desktop && !up) {
    let porta = ''; try { porta = new URL(url).port || '80'; } catch { /* endereço incompleto */ }
    return <div className="emb-wait"><i />Esperando o servidor em :{porta}…<small>A tela aparece sozinha quando o projeto terminar de subir. Se o terminal mostrar erro, o servidor não vai responder.</small>
      {onRodar && <button className="btn p sm nodrag" onClick={(e) => { e.stopPropagation(); setAviso(onRodar()); }}><Icon name="play" />Rodar agora</button>}
      {aviso && <small role="status">{aviso}</small>}
    </div>;
  }
  if (desktop) {
    return (
      <>
        {createElement('webview', {
          ref: keep, src: first.current, partition, className: `emb-view${big ? ' big' : ''}`,
          style: { pointerEvents: live ? 'auto' : 'none' },
        })}
        <FaixaNavegador id={num} />
      </>
    );
  }
  return <iframe ref={hold ? keep : undefined} className="emb-view" src={previewUrl(url)} title="Prévia do arquivo" sandbox="allow-scripts allow-same-origin allow-popups allow-forms" referrerPolicy="no-referrer" style={{ pointerEvents: live ? 'auto' : 'none' }} />;
}

export const EmbedNode = memo(function EmbedNode({ id, data, selected }: P) {
  const born = useBorn(id);
  const { update, insert } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const [big, setBig] = useState(false);
  const [key, setKey] = useState(0);
  const [visual, setVisual] = useState(false);
  const [device, setDevice] = useState<Device>('desktop');
  const hold = useRef<FrameEl | null>(null);
  const rf = useReactFlow();
  /** Interface esperando o servidor: sobe o projeto daqui mesmo, no terminal "Rodar" do quadro (cria um se não houver). */
  const rodarAgora = () => {
    const ns = rf.getNodes();
    const dado = (n: { data: unknown }) => n.data as { kind?: string; preset?: string; root?: string };
    const term = ns.find((n) => n.type === 'dev' && dado(n).kind === 'terminal' && dado(n).preset === 'rodar' && !!dado(n).root);
    const root = term ? dado(term).root : ns.map(dado).find((x) => !!x.root && !x.root.startsWith('github:'))?.root;
    if (!root) return 'Este quadro ainda não tem a pasta do projeto. Abra a pasta num card de Arquivos ou Terminal primeiro.';
    if (term) { update(term.id, { auto: true }); return 'Rodando no terminal do projeto. A tela aparece aqui quando o servidor responder.'; }
    const me = rf.getNode(id);
    insert([{ id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, type: 'dev', position: { x: me?.position.x ?? 0, y: (me?.position.y ?? 0) + (me?.height ?? 440) + 40 }, width: Math.max(480, me?.width ?? 620), height: 300, data: { kind: 'terminal', title: 'Rodar o projeto', preset: 'rodar', root, auto: true } } as never]);
    return 'Abri um terminal logo abaixo e mandei rodar. A tela aparece aqui quando o servidor responder.';
  };
  /** Liga a edição visual e alarga o card para caber a tela e o painel lado a lado. */
  const toggleVisual = () => {
    setBig(false);
    if (!visual) rf.setNodes((ns) => ns.map((n) => (n.id === id && ((n.width ?? 0) < 900 || (n.height ?? 0) < 660) ? { ...n, width: Math.max(n.width ?? 0, 900), height: Math.max(n.height ?? 0, 660) } : n)));
    if (!visual) window.setTimeout(() => void rf.fitView({ nodes: [{ id }, ...rf.getEdges().filter((e) => e.target === id).map((e) => ({ id: e.source }))], duration: 420, maxZoom: 1, padding: 0.06 }), 60);
    setVisual(!visual);
  };
  const url = data.url ? safeWebUrl(data.url) : null;
  // A marca, a conta e a sessão saem do endereço que está aberto, e são refeitas a cada navegação. `data.service` vem do card, e mente.
  const [agora, setAgora] = useState('');
  const svc = url ? serviceFromUrl(agora || url) : serviceOf(data.service), sessao = partitionOf(url ? serviceFromUrl(url) : undefined);
  const acc = accountOf(svc.account);
  const accounts = useAccounts();
  const needLogin = !!(desktop && acc && accounts[acc.id] === false);
  // edição visual: no localhost, ou na prévia publicada de um ramo do próprio projeto (aberta pelo card de Ambientes)
  const previa = !!url && !!data.visual && !!data.root?.startsWith('github:') && !!desktop;
  const local = !!url && (isLocalUrl(url) || previa);
  const hostPrevia = previa ? (() => { try { return new URL(url!).host; } catch { return ''; } })() : '';
  const vis = visual && local && !big;
  const sessaoAgora = useRef(sessao); sessaoAgora.current = sessao;
  const onNav = useRef((u: string, t: string) => {
    setAgora(u);
    // a página foi para um lugar que abre em outra sessão (a entrada da empresa no Slack): o card continua lembrando a do serviço
    if (partitionOf(serviceFromUrl(u)) !== sessaoAgora.current) return;
    const d = { url: u, title: t };
    // tela do fluxo de uma sessão: o nome fica o da rota (o título da página costuma ser o mesmo em todas)
    update(id, { url: d.url, ...(d.title && !data.tela && !/^(Google (Docs|Sheets|Slides|Drive)|Sign in|Fazer login)/i.test(d.title) ? { title: d.title } : {}) });
  }).current;
  // O agente mudou o código: a sessão pede para recarregar (o servidor de desenvolvimento já recompilou).
  // Com a pessoa mexendo na tela (edição visual ou usando a página), espera ela terminar para não perder o que fazia.
  const recarregaPendente = useRef(false);
  const ocupadaAqui = vis || !!editing;
  useEffect(() => {
    const h = (e: Event) => {
      if (!((e as CustomEvent<string[]>).detail ?? []).includes(id)) return;
      if (ocupadaAqui) recarregaPendente.current = true; else setKey((k) => k + 1);
    };
    window.addEventListener('trama:recarregar', h);
    return () => window.removeEventListener('trama:recarregar', h);
  }, [id, ocupadaAqui]);
  useEffect(() => { if (!ocupadaAqui && recarregaPendente.current) { recarregaPendente.current = false; setKey((k) => k + 1); } }, [ocupadaAqui]);
  // Clicou fora (o card perdeu a seleção): volta ao canvas.
  useEffect(() => { if (editing && !selected) setEditing(null); }, [editing, selected, setEditing]);
  useEffect(() => {
    if (!big) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setBig(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [big]);

  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={280} minHeight={200} />
      <div className={`el emb-el sel-able${born}${editing ? ' live nodrag nowheel nopan' : ''}${vis ? ' ve-on' : ''}`} style={styleOf(data, { ['--svc' as string]: svc.color })}
        onDoubleClick={() => url && !data.parada && !data.locked && setEditing(id)}>
        <Ports />
        <div className="emb-bar">
          {url ? <ServiceGlyph s={svc} size={15} /> : <Icon name="plug" size={15} />}
          {data.tela && <span className="emb-rota" title={`Tela ${data.tela} do projeto`}>{data.tela}</span>}
          <span className="ell emb-t">{data.title || (url ? svc.name : 'Conectar arquivo')}</span>
          {url && !data.parada && (
            <span className="emb-acts nodrag" onDoubleClick={(e) => e.stopPropagation()}>
              {local && (
                <>
                  <button className={`btn sm emb-ve${vis ? ' on' : ''}`} title="Clique num elemento da tela, ajuste tamanho, espaços e cores e salve no código" onClick={toggleVisual}><Icon name="pen" size={13} />Editar visual</button>
                  <span className="emb-dev" role="group" aria-label="Tamanho da tela">
                    {(Object.keys(DEVICES) as Device[]).map((d) => <button key={d} className={device === d ? 'on' : ''} title={`Ver como ${DEVICES[d].nome.toLowerCase()}${DEVICES[d].w ? ` (${DEVICES[d].w}px)` : ''}`} onClick={() => setDevice(d)}>{DEVICES[d].nome}</button>)}
                  </span>
                </>
              )}
              <button className="btn g i sm" title="Recarregar" aria-label="Recarregar" onClick={() => setKey((k) => k + 1)}><Icon name="reload" size={13} /></button>
              <button className="btn g i sm" title="Abrir em tela cheia" aria-label="Abrir em tela cheia" onClick={() => setBig(true)}><Icon name="expand" size={13} /></button>
              {desktop && !svc.partition && <button className="btn g i sm" title="Abrir no navegador do trama" aria-label="Abrir no navegador do trama" onClick={() => abrirLink(url)}><Icon name="globe" size={13} /></button>}
              {desktop && /^https:/i.test(url) && <button className="btn g i sm" title="Abrir no Chrome (navegador do computador)" aria-label="Abrir no Chrome" onClick={() => void desktop!.browser.external(url).catch(() => undefined)}><Icon name="open" size={13} /></button>}
              <button className="btn g i sm" title="Trocar de arquivo" aria-label="Trocar de arquivo" onClick={() => update(id, { url: undefined, title: undefined })}><Icon name="link" size={13} /></button>
            </span>
          )}
        </div>
        {needLogin && url && !data.parada && (
          <div className="emb-login nodrag">
            <span>Entre na sua conta {acc!.name.split(' (')[0]} para ver e editar.</span>
            <button className="btn sm p" onClick={() => desktop!.accounts.connect(acc!.id)}>Entrar</button>
          </div>
        )}
        <div className="emb-body">
          {url && data.parada ? (
            <div className="emb-wait"><Icon name="globe" />Este card abre {new URL(url).host}<small>A página só carrega quando você pedir. Abra se você conhece o endereço.</small>
              <button className="btn p sm nodrag" onClick={(e) => { e.stopPropagation(); pessoaAbriu(url); update(id, { parada: undefined } as Partial<EmbedData>); }}><Icon name="open" />Abrir a página</button>
            </div>
          ) : url ? (
            <>
              {!big && (
                <div className={`emb-stage${local && device !== 'desktop' ? ' dev' : ''}`}>
                  <div className="emb-port" style={local && DEVICES[device].w ? { width: DEVICES[device].w } : undefined}>
                    <Frame key={key} url={url} live={editing || vis} onNav={onNav} partition={sessao} hold={hold} onRodar={rodarAgora} />
                  </div>
                </div>
              )}
              {vis && <VisualPanel key={`v${key}`} frame={() => hold.current} root={data.root ?? ''} device={device} host={hostPrevia} onClose={() => setVisual(false)} />}
              {!editing && !vis && !big && (
                <div className="emb-shield" title="Duplo clique para editar o arquivo">
                  {selected && <span className="emb-tip">Duplo clique para editar · Esc volta ao canvas</span>}
                </div>
              )}
              {big && <div className="emb-away"><Icon name="expand" /><span>Aberto em tela cheia</span></div>}
            </>
          ) : (
            <ServicePicker compact onPick={(service, u) => { setAgora(''); update(id, { service, url: u, title: undefined }); setEditing(id); }} />
          )}
        </div>
      </div>
      {big && url && createPortal(
        <div className="emb-full" role="dialog" aria-label={data.title || svc.name}>
          <div className="emb-full-bar">
            <ServiceGlyph s={svc} size={16} />
            <b className="ell">{data.title || svc.name}</b>
            <span className="t3 ell" style={{ flex: 1 }}>{url}</span>
            <button className="btn sm" onClick={() => setBig(false)}><Icon name="x" />Voltar ao canvas<span className="kbd">Esc</span></button>
          </div>
          <div className="emb-full-corpo"><Frame url={url} live big onNav={onNav} partition={sessao} onRodar={rodarAgora} /></div>
        </div>,
        document.body,
      )}
    </>
  );
});
