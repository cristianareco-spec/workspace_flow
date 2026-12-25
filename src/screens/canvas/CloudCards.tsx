/**
 * Central de nuvem (0.19): acompanhar e trabalhar em sistemas que já estão publicados.
 * - AmbientesBody: produção, staging e prévias (Vercel, Cloudflare, GitHub). Abre cada ambiente como tela no quadro,
 *   tela por tela pelas rotas do repositório, e abre o código do ramo direto no GitHub (sem pasta no computador).
 * - BancoBody: base de dados do Supabase. Tabelas, linhas e SQL; só leitura até a pessoa ligar "Permitir alteração"
 *   (e aí cada comando pede confirmação numa pergunta protegida).
 * Os tokens são colados aqui uma vez e vão direto para o cofre do app; a tela nunca os recebe de volta.
 */
import { useCallback, useEffect, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { notify } from '../../components/Notice';
import { BotaoCarregando } from '../../components/plano';
import { desktop, type CloudPr, type CloudEnv, type CloudEnvKind, type CloudProjects, type CloudProvider, type DbRows, type DbTable } from '../../platform';
import type { DevData } from '../../data/dev';
import type { TramaEdge, TramaNode } from '../../data/types';
import { useCanvasActions } from './context';
import { ExpandBtn } from './CodeCards';
import { abrirLink } from '../../components/NavDentro';
import { EsqueletoLista, EsqueletoSessoes, EsqueletoTabela } from '../../components/agentes/Esqueleto';

const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const errText = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const ago = (iso: string) => { const t = Date.parse(iso); if (!t) return ''; const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
const host = (u: string) => { try { return new URL(u).host; } catch { return u; } };
const open = (u: string) => { if (desktop) void abrirLink(u); else window.open(u, '_blank', 'noopener'); };

export const ENV_KIND: Record<CloudEnvKind, { nome: string; cor: string }> = { producao: { nome: 'PRODUÇÃO', cor: '#E5484D' }, staging: { nome: 'STAGING', cor: '#F5A524' }, dev: { nome: 'DEV', cor: '#4C8DF6' }, previa: { nome: 'PRÉVIA', cor: '#8B93A7' } };
const ESTADO: Record<CloudEnv['estado'], { nome: string; cor: string }> = { ok: { nome: 'no ar', cor: '#3DD68C' }, erro: { nome: 'falhou', cor: '#FF6369' }, construindo: { nome: 'publicando…', cor: '#F5A524' }, fila: { nome: 'na fila', cor: '#8B93A7' }, cancelado: { nome: 'cancelado', cor: '#8B93A7' } };
const PROV: Record<CloudProvider, { nome: string; onde: string; dica: string }> = {
  vercel: { nome: 'Vercel', onde: 'https://vercel.com/account/tokens', dica: 'Crie um token em Account Settings → Tokens.' },
  cloudflare: { nome: 'Cloudflare', onde: 'https://dash.cloudflare.com/profile/api-tokens', dica: 'Crie um token só de leitura para Pages e Workers.' },
  gcloud: { nome: 'Google Cloud', onde: 'https://console.cloud.google.com/iam-admin/serviceaccounts', dica: 'Crie uma conta de serviço com o papel Leitor do Cloud Run, gere uma chave JSON e cole o conteúdo do arquivo.' },
  supabase: { nome: 'Supabase', onde: 'https://supabase.com/dashboard/account/tokens', dica: 'Crie um token em Account → Access Tokens.' },
};

const DEMO_ENVS: CloudEnv[] = [
  { id: 'd1', provedor: 'vercel', tipo: 'producao', nome: 'Produção', url: 'https://loja-exemplo.vercel.app', estado: 'ok', ramo: 'main', sha: 'a1b2c3d', msg: 'Checkout com Pix', quando: new Date(Date.now() - 26 * 36e5).toISOString(), autor: 'ana' },
  { id: 'd2', provedor: 'cloudflare', tipo: 'staging', nome: 'Worker loja-staging', url: 'https://loja-staging.exemplo.workers.dev', estado: 'ok', ramo: 'staging', sha: 'f4e5d6c', msg: 'Novo filtro de pedidos', quando: new Date(Date.now() - 3 * 36e5).toISOString(), autor: '' },
  { id: 'd3', provedor: 'vercel', tipo: 'previa', nome: 'Prévia de claude/ajuste-vitrine', url: 'https://loja-git-claude-ajuste-vitrine.vercel.app', estado: 'construindo', ramo: 'claude/ajuste-vitrine', sha: '9c8b7a6', msg: 'Ajusta espaçamento da vitrine', quando: new Date(Date.now() - 4 * 6e4).toISOString(), autor: 'claude' },
  { id: 'd4', provedor: 'vercel', tipo: 'previa', nome: 'Prévia de trama/botao-entrar', url: 'https://loja-git-trama-botao-entrar.vercel.app', estado: 'erro', ramo: 'trama/botao-entrar', sha: '1d2e3f4', msg: 'Editar src/app.css pelo trama', quando: new Date(Date.now() - 50 * 6e4).toISOString(), autor: '' },
];
const DEMO_ROTAS = ['/', '/produtos', '/carrinho', '/entrar', '/pedidos', '/conta'];

/** Colar um token: vai direto para o cofre do app. O campo é esvaziado e o valor nunca volta. */
function TokenRow({ p, on, onDone }: { p: CloudProvider; on: boolean; onDone: () => void }) {
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const save = async (t: string) => {
    if (!desktop?.nuvem) { notify('Conectar contas funciona no app de desktop do trama.'); return; }
    setBusy(true); setMsg('');
    try { const r = await desktop.nuvem.setKey(p, t); setV(''); setMsg(t ? `Conectado: ${r.quem}` : ''); onDone(); } catch (e) { setMsg(errText(e)); }
    setBusy(false);
  };
  return (
    <div className="nv-tok">
      <i className={`nv-dot${on ? ' on' : ''}`} /><b>{PROV[p].nome}</b>
      {on ? <><span className="nv-ok">conectado</span><button className="nv-link" onClick={() => void save('')}>Desconectar</button></>
        : <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) void save(v); }}>
            <input className="field" type="password" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} placeholder={p === 'gcloud' ? 'Cole o conteúdo do arquivo JSON' : 'Cole o token'} aria-label={`Token da ${PROV[p].nome}`} />
            <button className="cd-save on" disabled={busy || !v.trim()}>{busy ? '…' : 'Conectar'}</button>
            <button type="button" className="nv-link" title={PROV[p].dica} onClick={() => open(PROV[p].onde)}>Onde pego?</button>
          </form>}
      {msg && <small className="nv-msg">{msg}</small>}
    </div>
  );
}

function useNuvem() {
  const [st, setSt] = useState<Record<CloudProvider, boolean>>({ vercel: false, supabase: false, cloudflare: false, gcloud: false });
  const [pj, setPj] = useState<CloudProjects | null>(null);
  const load = useCallback(async () => {
    if (!desktop?.nuvem) return;
    try { const s = await desktop.nuvem.status(); setSt(s); if (s.vercel || s.cloudflare || s.supabase) setPj(await desktop.nuvem.projetos()); else setPj(null); } catch { /* sem conexão */ }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { st, pj, load };
}

/** Abre o código de um ramo direto do GitHub: explorador + editor, sem pasta no computador. */
export function abrirRamo(rf: ReturnType<typeof useReactFlow>, insert: ReturnType<typeof useCanvasActions>['insert'], fromId: string, repo: string, ramo: string) {
  const root = `github:${repo}@${ramo}`, me = rf.getNode(fromId);
  const x = (me?.position.x ?? 0) + (me?.width ?? 460) + 80, y = me?.position.y ?? 0, a = uid(), e = uid();
  insert([
    { id: a, type: 'dev', position: { x, y }, width: 280, height: 520, data: { kind: 'arquivos', title: `${repo.split('/')[1]} · ${ramo}`, root } as DevData } as TramaNode,
    { id: e, type: 'dev', position: { x: x + 300, y }, width: 760, height: 520, data: { kind: 'codigo', title: 'Editor de código', root, tree: false } as DevData } as TramaNode,
  ], [
    { id: uid(), source: fromId, sourceHandle: 'r', target: a, targetHandle: 'l', type: 'flow', data: { label: 'CÓDIGO', tag: 'pill', color: 'azul' } } as TramaEdge,
  ]);
  notify(`Código de ${ramo} aberto direto do GitHub. Cada "salvar" vira um commit nesse ramo.`);
  window.setTimeout(() => void rf.fitView({ nodes: [{ id: a }, { id: e }], duration: 450, maxZoom: 1, padding: 0.12 }), 90);
}

export function AmbientesBody({ id, d }: { id: string; d: DevData }) {
  const { update, insert } = useCanvasActions();
  const rf = useReactFlow();
  const { st, pj, load: loadNuvem } = useNuvem();
  const real = !!desktop?.nuvem;
  const temFonte = !!(d.repo || d.vercel || d.cloudflare || d.gcloud);
  const [cfg, setCfg] = useState(false);
  const [repoIn, setRepoIn] = useState(d.repo ?? '');
  const [data, setData] = useState<{ ambientes: CloudEnv[]; erros: string[]; padrao?: string } | null>(null);
  /** telas com endereço variável (ex.: /reserva/[id]) esperando um valor de exemplo, e o pull request de cada ramo */
  const [dyn, setDyn] = useState<{ env: string; rotas: string[] } | null>(null);
  const [dynV, setDynV] = useState<Record<string, string>>({});
  const [prs, setPrs] = useState<Record<string, CloudPr | null>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [openE, setOpenE] = useState('');
  const [ramoIn, setRamoIn] = useState('');
  const load = useCallback(async () => {
    if (!real) { setData({ ambientes: DEMO_ENVS, erros: [], padrao: 'main' }); return; }
    if (!temFonte) { setData(null); return; }
    setBusy(true);
    try { setData(await desktop!.nuvem!.ambientes({ repo: d.repo || undefined, vercel: d.vercel, vercelTime: d.vercelTime, cloudflare: d.cloudflare, gcloud: d.gcloud })); setErr(''); } catch (e) { setErr(errText(e)); }
    setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.repo, d.vercel, d.vercelTime, d.cloudflare, d.gcloud, real]);
  useEffect(() => { void load(); const t = window.setInterval(() => void load(), 45000); return () => window.clearInterval(t); }, [load]);
  const repo = real ? d.repo ?? '' : 'acme/loja';

  /** Prévia de um ramo de trabalho do próprio repositório: dá para editar visualmente e gravar no ramo. Produção e ramo principal, nunca. */
  const editavel = (e: CloudEnv) => !!repo && !!e.ramo && e.tipo !== 'producao' && e.ramo !== (data?.padrao || 'main');
  const tela = (e: CloudEnv, rota = '', i = 0, total = 1) => {
    const me = rf.getNode(id), nid = uid(), col = i % 3, lin = Math.floor(i / 3);
    const w = total > 1 ? 480 : 760, h = total > 1 ? 360 : 560;
    return { node: { id: nid, type: 'embed', position: { x: (me?.position.x ?? 0) + (me?.width ?? 460) + 90 + col * (w + 40), y: (me?.position.y ?? 0) + lin * (h + 40) }, width: w, height: h, data: { service: 'site', url: e.url.replace(/\/$/, '') + rota, title: `${ENV_KIND[e.tipo].nome} · ${rota || host(e.url)}`, ...(editavel(e) ? { root: `github:${repo}@${e.ramo}`, visual: true } : {}) } } as TramaNode, nid };
  };
  const abrirTela = (e: CloudEnv) => {
    const t = tela(e);
    insert([t.node], [{ id: uid(), source: id, sourceHandle: 'r', target: t.nid, targetHandle: 'l', type: 'flow', data: { label: ENV_KIND[e.tipo].nome, tag: 'pill', color: e.tipo === 'producao' ? 'vermelho' : 'verde' } } as TramaEdge]);
    notify(real ? 'Tela aberta. Dê duplo clique no card para usar e entrar com o seu login (o trama não vê a senha).' : 'No app de desktop, a tela publicada abre aqui dentro com o seu login.');
    window.setTimeout(() => void rf.fitView({ nodes: [{ id }, { id: t.nid }], duration: 450, maxZoom: 1, padding: 0.08 }), 90);
  };
  const telaPorTela = async (e: CloudEnv) => {
    let rotas = DEMO_ROTAS, variaveis: string[] = real ? [] : ['/produtos/[id]', '/pedidos/[numero]'];
    if (real) {
      if (!repo) { notify('Informe o repositório do GitHub nos ajustes do card: é dele que o trama lê a lista de telas.'); setCfg(true); return; }
      setBusy(true);
      try { const r = await desktop!.nuvem!.rotas(repo, e.ramo || undefined); rotas = r.filter((x) => x.fixa).map((x) => x.rota); variaveis = r.filter((x) => !x.fixa).map((x) => x.rota).slice(0, 12); } catch (er) { setErr(errText(er)); setBusy(false); return; }
      setBusy(false);
    }
    setDyn(variaveis.length ? { env: e.id, rotas: variaveis } : null);
    if (!rotas.length) { notify(variaveis.length ? 'Este sistema só tem telas com endereço variável: preencha um exemplo em cada uma, aqui no card.' : 'Não reconheci a lista de telas neste repositório. Abra a tela inicial e navegue por ela.'); return; }
    const lista = rotas.slice(0, 12), ts = lista.map((r, i) => tela(e, r === '/' ? '' : r, i, lista.length));
    insert(ts.map((t) => t.node), [{ id: uid(), source: id, sourceHandle: 'r', target: ts[0].nid, targetHandle: 'l', type: 'flow', data: { label: ENV_KIND[e.tipo].nome, tag: 'pill', color: e.tipo === 'producao' ? 'vermelho' : 'verde' } } as TramaEdge]);
    notify(`${lista.length} telas abertas${rotas.length > 12 ? ` (de ${rotas.length})` : ''}${variaveis.length ? `. ${variaveis.length} têm endereço variável: preencha um exemplo no card para abrir` : ''}.`);
    window.setTimeout(() => void rf.fitView({ nodes: [{ id }, ...ts.map((t) => ({ id: t.nid }))], duration: 500, padding: 0.06 }), 90);
  };
  const abrirVariavel = (e: CloudEnv, rota: string) => {
    let falta = false;
    const pronta = rota.replace(/\[(?:\.\.\.)?(\w*)\]/g, (_m, nome: string) => { const v = (dynV[`${rota}|${nome}`] ?? '').trim(); if (!v) falta = true; return encodeURIComponent(v); });
    if (falta) { notify('Preencha um valor de exemplo (um id que exista nesse ambiente).'); return; }
    const t = tela(e, pronta, rf.getNodes().filter((n) => n.type === 'embed').length % 3, 6);
    insert([t.node], []);
    window.setTimeout(() => void rf.fitView({ nodes: [{ id: t.nid }], duration: 400, maxZoom: 1, padding: 0.3 }), 90);
  };
  const verPr = async (ramo: string) => { if (!real || !repo || ramo in prs) return; try { const p = await desktop!.nuvem!.pr(repo, ramo); setPrs((x) => ({ ...x, [ramo]: p })); } catch { /* sem acesso */ } };
  const abrirPr = async (e: CloudEnv) => {
    if (!real) { notify('No app de desktop isto abre o pull request no GitHub, depois de você confirmar.'); return; }
    try { const p = await desktop!.nuvem!.abrirPr(repo, e.ramo, e.msg || `Mudanças de ${e.ramo}`); setPrs((x) => ({ ...x, [e.ramo]: p })); notify(`Pull request #${p.numero} aberto.`); } catch (er) { setErr(errText(er)); }
  };
  const juntar = async (e: CloudEnv) => {
    const p = prs[e.ramo]; if (!p) return;
    try { const r = await desktop!.nuvem!.juntar(repo, p.numero); setPrs((x) => ({ ...x, [e.ramo]: null })); notify(`Juntado em ${r.base}. A publicação em produção aparece aqui na lista em instantes.`); window.setTimeout(() => void load(), 4000); } catch (er) { setErr(errText(er)); }
  };
  const editar = (ramo: string) => { if (!repo) { notify('Informe o repositório do GitHub nos ajustes do card.'); setCfg(true); return; } abrirRamo(rf, insert, id, repo, ramo); };
  const novoRamo = async () => {
    const nome = ramoIn.trim().replace(/\s+/g, '-'); if (!nome) return;
    if (!real) { notify('No app de desktop isto cria o ramo no GitHub e abre o código dele aqui.'); return; }
    if (!repo) { setCfg(true); return; }
    try { const r = await desktop!.nuvem!.ramo(repo, '', nome.includes('/') ? nome : `trama/${nome}`); setRamoIn(''); abrirRamo(rf, insert, id, repo, r.ramo); } catch (e) { setErr(errText(e)); }
  };
  const fontes = [d.gcloud && 'Google Cloud', d.vercelNome && `Vercel: ${d.vercelNome}`, d.cfNome && `Cloudflare: ${d.cfNome}`, d.repo && `GitHub: ${d.repo}`].filter(Boolean).join(' · ');
  const showCfg = real && (cfg || !temFonte);
  return (
    <div className="ss nv" onKeyDown={stop}>
      <div className="cd-hd">
        <span className="cd-badge" style={{ background: '#3DD68C', color: '#0B0F16' }}>AMB</span>
        <span className="cd-name"><b className="ell">{d.title || 'Ambientes'}</b><small className="ell">{real ? fontes || 'Produção, staging e prévias' : 'Exemplo (conecte no app de desktop)'}</small></span>
        <button className="cd-btn" title="Atualizar" aria-label="Atualizar" onClick={() => void load()}><Icon name="history" size={14} /></button>
        {real && <button className={`cd-btn${showCfg ? ' on' : ''}`} title="Contas e projeto" aria-label="Contas e projeto" onClick={() => setCfg(!cfg)}><Icon name="cog" size={14} /></button>}
        <ExpandBtn id={id} />
      </div>
      {showCfg && (
        <div className="nv-cfg nodrag nowheel">
          <TokenRow p="vercel" on={st.vercel} onDone={() => void loadNuvem()} />
          {st.vercel && <label className="nv-sel"><span>Projeto</span><select value={d.vercel ?? ''} onChange={(e) => { const p = pj?.vercel.find((x) => x.id === e.target.value); update(id, { vercel: p?.id, vercelTime: p?.time || undefined, vercelNome: p?.nome, ...(p?.repo && !d.repo ? { repo: p.repo } : {}) }); if (p?.repo && !d.repo) setRepoIn(p.repo); }}><option value="">Escolher…</option>{pj?.vercel.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>}
          <TokenRow p="cloudflare" on={st.cloudflare} onDone={() => void loadNuvem()} />
          {st.cloudflare && <label className="nv-sel"><span>Projeto</span><select value={d.cloudflare ?? ''} onChange={(e) => { const p = pj?.cloudflare.find((x) => x.id === e.target.value); update(id, { cloudflare: p?.id, cfNome: p?.nome }); }}><option value="">Escolher…</option>{pj?.cloudflare.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.tipo === 'worker' ? 'Worker' : 'Pages'})</option>)}</select></label>}
          <TokenRow p="gcloud" on={st.gcloud} onDone={() => { void loadNuvem(); update(id, { gcloud: true }); }} />
          {st.gcloud && <label className="nv-sel"><span>Cloud Run</span><select value={d.gcloud ? '1' : ''} onChange={(e) => update(id, { gcloud: e.target.value === '1' })}><option value="">Não mostrar</option><option value="1">Mostrar os serviços</option></select></label>}
          <form className="nv-sel" onSubmit={(e) => { e.preventDefault(); const v = repoIn.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, ''); if (!v || /^[\w.-]+\/[\w.-]+$/.test(v)) { update(id, { repo: v }); setErr(''); } else setErr('Escreva o repositório como dono/repositorio.'); }}>
            <span>GitHub</span><input className="field" value={repoIn} onChange={(e) => setRepoIn(e.target.value)} placeholder="dono/repositorio" aria-label="Repositório do GitHub" /><button className="cd-save on">Usar</button>
          </form>
          <p className="nv-note">Os tokens ficam no cofre criptografado deste computador. Aqui tudo é só leitura.</p>
        </div>
      )}
      {err && <div className="cd-err">{err}</div>}
      {data?.erros.map((e) => <div key={e} className="cd-err">{e}</div>)}
      <div className="ss-list nodrag nowheel">
        {busy && !data && <EsqueletoSessoes n={3} rotulo="Lendo os ambientes" />}
        {data?.ambientes.map((e) => {
          const k = ENV_KIND[e.tipo], s = ESTADO[e.estado], on = openE === e.id;
          return (
            <div key={e.id} className={`ss-item nv-env${on ? ' on' : ''}`}>
              <button className="ss-row" onClick={() => { setOpenE(on ? '' : e.id); if (!on && editavel(e)) void verPr(e.ramo); }} aria-expanded={on}>
                <span className="nv-kind" style={{ background: k.cor }}>{k.nome}</span>
                <span className="ss-t"><b className="ell">{e.url ? host(e.url) : e.nome}</b><small className="ell">{e.ramo ? `${e.ramo} · ` : ''}{e.msg || e.nome}</small></span>
                <span className="ss-meta"><em style={{ color: s.cor }}><i className={`nv-st${e.estado === 'construindo' ? ' pulse' : ''}`} style={{ background: s.cor }} />{s.nome}</em><small>{ago(e.quando)}</small></span>
              </button>
              {on && (
                <div className="ss-more">
                  <div className="ss-chips"><span className="ss-chip">{e.provedor === 'github' ? 'GitHub' : PROV[e.provedor].nome}</span>{editavel(e) && <span className="ss-chip open">edição visual liberada</span>}{prs[e.ramo] && <span className="ss-chip open">PR #{prs[e.ramo]!.numero}</span>}{e.sha && <span className="ss-chip">{e.sha}</span>}{e.autor && <span className="ss-chip">{e.autor}</span>}</div>
                  <div className="ss-act">
                    {e.url && <button className="op-btn p" onClick={() => abrirTela(e)}>Abrir a tela aqui</button>}
                    {e.url && <button className="op-btn" onClick={() => void telaPorTela(e)}>Tela por tela</button>}
                    {e.ramo && <button className="op-btn" onClick={() => editar(e.ramo)}>Editar o código deste ramo</button>}
                    {e.url && <button className="op-btn" onClick={() => open(e.url)}>Abrir no navegador</button>}
                    {editavel(e) && !prs[e.ramo] && <button className="op-btn" title="Pede a revisão das mudanças deste ramo" onClick={() => void abrirPr(e)}>Abrir pull request</button>}
                    {editavel(e) && prs[e.ramo] && <button className="op-btn" onClick={() => open(prs[e.ramo]!.url)}>Ver pull request</button>}
                    {editavel(e) && prs[e.ramo] && <button className="op-btn nv-danger" title="Junta no ramo principal: vai para produção" onClick={() => void juntar(e)}>Juntar no principal</button>}
                  </div>
                  {dyn?.env === e.id && (
                    <div className="nv-dyn">
                      <small>Telas com endereço variável: dê um exemplo para abrir</small>
                      {dyn.rotas.map((rt) => (
                        <form key={rt} onSubmit={(ev) => { ev.preventDefault(); abrirVariavel(e, rt); }}>
                          <code className="ell" title={rt}>{rt}</code>
                          {[...rt.matchAll(/\[(?:\.\.\.)?(\w*)\]/g)].map((m) => <input key={m[1]} className="field" placeholder={m[1] || 'valor'} aria-label={`Valor de ${m[1] || 'exemplo'} em ${rt}`} value={dynV[`${rt}|${m[1]}`] ?? ''} onChange={(ev) => setDynV((x) => ({ ...x, [`${rt}|${m[1]}`]: ev.target.value }))} />)}
                          <button className="op-btn">Abrir</button>
                        </form>
                      ))}
                    </div>
                  )}
                  {e.tipo === 'producao' && <p className="nv-note">Produção é para olhar. Para mudar algo, crie um ramo de trabalho aqui embaixo: a prévia dele aparece nesta lista.</p>}
                </div>
              )}
            </div>
          );
        })}
        {real && temFonte && data && !data.ambientes.length && !data.erros.length && <div className="fx-empty">Nenhuma publicação encontrada ainda.</div>}
        {real && !temFonte && <div className="fx-empty">Conecte a Vercel, o Cloudflare ou o Google Cloud, ou informe o repositório do GitHub, para ver o que está no ar.</div>}
      </div>
      <form className="ss-ft nv-ft nodrag" onSubmit={(e) => { e.preventDefault(); void novoRamo(); }}>
        <input className="field" value={ramoIn} onChange={(e) => setRamoIn(e.target.value)} placeholder="Novo ramo de trabalho (ex.: ajuste-botao)" aria-label="Nome do novo ramo de trabalho" />
        <button className="op-btn p" disabled={!ramoIn.trim()}>Criar e editar</button>
        <small>Salvou no ramo → a hospedagem publica uma prévia → revisou → junta no principal → produção.</small>
      </form>
    </div>
  );
}

const DEMO_TABLES: DbTable[] = [{ esquema: 'public', tabela: 'pedidos', linhas: 1284, rls: true }, { esquema: 'public', tabela: 'clientes', linhas: 412, rls: true }, { esquema: 'public', tabela: 'produtos', linhas: 96, rls: false }, { esquema: 'auth', tabela: 'users', linhas: 412, rls: true }];
const DEMO_ROWS: DbRows = { colunas: ['id', 'cliente', 'total', 'status', 'criado_em'], linhas: [['1284', 'Ana Souza', '189.00', 'pago', '2026-12-18 14:02'], ['1283', 'Bruno Lima', '39.90', 'aguardando', '2026-12-18 13:40'], ['1282', 'Carla Dias', '79.50', 'pago', '2026-12-18 11:15'], ['1281', 'Diego Reis', '24.00', 'cancelado', '2026-12-17 19:22']], total: 4 };

export function BancoBody({ id, d }: { id: string; d: DevData }) {
  const { update } = useCanvasActions();
  const { st, pj, load: loadNuvem } = useNuvem();
  const real = !!desktop?.nuvem;
  const amb: CloudEnvKind = real ? d.ambiente ?? 'producao' : 'staging';
  const [cfg, setCfg] = useState(false);
  const [tabs, setTabs] = useState<DbTable[]>(real ? [] : DEMO_TABLES);
  const [sel, setSel] = useState(real ? '' : 'public.pedidos');
  const [rows, setRows] = useState<DbRows | null>(real ? null : DEMO_ROWS);
  const [sql, setSql] = useState('');
  const [escrever, setEscrever] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');
  const run = async (f: () => Promise<DbRows & { alterou?: boolean }>, rotulo: string) => {
    setBusy(true); setErr('');
    try { const r = await f(); setRows(r); setInfo(r.alterou ? 'Comando executado. A base foi alterada.' : `${rotulo} · ${r.linhas.length} linha(s)`); } catch (e) { setErr(errText(e)); }
    setBusy(false);
  };
  useEffect(() => {
    if (!real || !d.sbRef) return;
    setTabs([]); setRows(null); setSel('');
    void desktop!.nuvem!.tabelas(d.sbRef).then((t) => { setTabs(t); setErr(''); }).catch((e) => setErr(errText(e)));
  }, [real, d.sbRef]);
  const abrir = (t: DbTable) => { const k = `${t.esquema}.${t.tabela}`; setSel(k); setSql(`select * from "${t.esquema}"."${t.tabela}" limit 50`); if (real) void run(() => desktop!.nuvem!.linhas(d.sbRef!, t.esquema, t.tabela, 50), k); else { setRows(DEMO_ROWS); setInfo(`${k} · exemplo`); } };
  const rodar = () => {
    if (!sql.trim()) return;
    if (!real) { notify('No app de desktop este comando roda na sua base do Supabase (só leitura, até você permitir alteração).'); return; }
    if (!d.sbRef) { setCfg(true); return; }
    void run(() => desktop!.nuvem!.sql(d.sbRef!, sql, { escrever, ambiente: amb, nome: d.sbNome }), 'SQL');
  };
  const showCfg = real && (cfg || !d.sbRef);
  const k = ENV_KIND[amb];
  return (
    <div className={`ss nv db${amb === 'producao' ? ' prod' : ''}`} onKeyDown={stop}>
      <div className="cd-hd">
        <span className="cd-badge" style={{ background: '#3ECF8E', color: '#0B0F16' }}>SQL</span>
        <span className="cd-name"><b className="ell">{d.title || 'Base de dados'}</b><small className="ell">{real ? (d.sbNome ? `Supabase · ${d.sbNome}` : 'Supabase') : 'Exemplo (conecte no app de desktop)'}</small></span>
        <span className="nv-kind" style={{ background: k.cor }}>{k.nome}</span>
        {real && d.sbRef && <button className="cd-btn" title="Abrir o painel do Supabase" aria-label="Abrir o painel do Supabase" onClick={() => open(`https://supabase.com/dashboard/project/${d.sbRef}`)}><Icon name="globe" size={14} /></button>}
        {real && <button className={`cd-btn${showCfg ? ' on' : ''}`} title="Conta e projeto" aria-label="Conta e projeto" onClick={() => setCfg(!cfg)}><Icon name="cog" size={14} /></button>}
        <ExpandBtn id={id} />
      </div>
      {showCfg && (
        <div className="nv-cfg nodrag nowheel">
          <TokenRow p="supabase" on={st.supabase} onDone={() => void loadNuvem()} />
          {st.supabase && <label className="nv-sel"><span>Projeto</span><select value={d.sbRef ?? ''} onChange={(e) => { const p = pj?.supabase.find((x) => x.ref === e.target.value); update(id, { sbRef: p?.ref, sbNome: p?.nome, ambiente: p && /stag|homolog|qa|test/i.test(p.nome) ? 'staging' : p && /dev/i.test(p.nome) ? 'dev' : 'producao' }); }}><option value="">Escolher…</option>{pj?.supabase.map((p) => <option key={p.ref} value={p.ref}>{p.nome}</option>)}</select></label>}
          <label className="nv-sel"><span>Ambiente</span><select value={amb} onChange={(e) => update(id, { ambiente: e.target.value })}><option value="producao">Produção</option><option value="staging">Staging (testes)</option><option value="dev">Desenvolvimento</option></select></label>
          <p className="nv-note">O token fica no cofre criptografado deste computador. A base abre em modo só leitura.</p>
        </div>
      )}
      {err && <div className="cd-err">{err}</div>}
      <div className="db-main nodrag nowheel">
        <div className="db-side">
          {tabs.map((t) => { const key = `${t.esquema}.${t.tabela}`; return (
            <button key={key} className={`fx-row${sel === key ? ' on' : ''}`} onClick={() => abrir(t)} title={`${key}${t.rls ? '' : ' · sem proteção por linha (RLS desligado)'}`}>
              <Icon name="grid" size={12} /><span className="ell">{t.esquema === 'public' ? t.tabela : key}</span>{!t.rls && <i className="db-warn" title="RLS desligado: qualquer pessoa com a chave pública pode ler esta tabela">!</i>}<small>{t.linhas > 999 ? `${Math.round(t.linhas / 100) / 10} mil` : t.linhas}</small>
            </button>
          ); })}
          {!tabs.length && (real && d.sbRef ? <EsqueletoLista n={5} compacto rotulo="Lendo as tabelas" /> : <div className="fx-empty">Escolha um projeto.</div>)}
        </div>
        <div className="db-data">
          <div className="db-grid">
            {rows && rows.colunas.length ? (
              <table><thead><tr>{rows.colunas.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{rows.linhas.map((l, i) => <tr key={i}>{l.map((v, j) => <td key={j} className={v == null ? 'nul' : ''} title={v ?? 'vazio'}>{v ?? 'vazio'}</td>)}</tr>)}</tbody></table>
            ) : busy ? <EsqueletoTabela linhas={6} colunas={4} /> : <div className="fx-empty">{rows ? 'Sem linhas.' : 'Clique numa tabela para ver as linhas.'}</div>}
          </div>
          {info && <div className="db-info">{info}</div>}
          <div className="db-sql">
            <textarea value={sql} onChange={(e) => setSql(e.target.value)} placeholder="select * from pedidos where status = 'pago' limit 20" aria-label="Comando SQL" spellCheck={false} rows={2}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); rodar(); } }} />
            <div className="db-act">
              <label className={`db-wr${escrever ? ' on' : ''}`} title="Desligado: só comandos de leitura. Ligado: cada alteração pede confirmação numa pergunta protegida."><input type="checkbox" checked={escrever} onChange={(e) => setEscrever(e.target.checked)} />Permitir alteração</label>
              <BotaoCarregando className="op-btn p" onClick={rodar} carregando={busy} disabled={!sql.trim()}>Rodar</BotaoCarregando>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
