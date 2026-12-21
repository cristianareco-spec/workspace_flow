/**
 * Commits da sessão (card Sessões dos agentes, coluna da direita).
 * - Trilha: uma linha por commit numa trilha azul, com a etiqueta do tipo de mudança e há quanto tempo; ao abrir,
 *   mostra quem fez (pessoa ou agente, pela coautoria) e, nos merges, os commits do ramo que entrou dobrados dentro.
 *   Enquanto a sessão do agente está rodando, um marcador gira no topo.
 * - Ramos: o ramo da sessão saindo do principal e voltando, desenhado como git graph; enquanto o ramo não volta,
 *   o principal fica tracejado (esperando).
 * Só lê o git (electron/sessoes.cjs → commits). Regras em src/data/commits.ts.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../ui';
import { Carregando } from '../MarcaMotion';
import { desktop, type CommitsProjeto } from '../../platform';
import { AgenteLogo } from '../../screens/canvas/agentesInfo';
import { autoria, caminhoAresta, grafo, haQuanto, lerLog, NOME_AGENTE_COMMIT, TIPOS, tipoDoCommit, trilha, type Commit, type LinhaTrilha } from '../../data/commits';
import { fraseDoErro } from '../../data/voz';

/** Erro na voz do trama (src/data/voz.ts): o que aconteceu e o próximo passo. */
const errText = (e: unknown) => fraseDoErro(e);
const COR_FAIXA = ['var(--cd-mu, var(--text-3))', 'var(--c-azul-ln)', 'var(--c-verde-ln)', 'var(--c-roxo-ln)', 'var(--c-laranja-ln)', 'var(--c-rosa-ln)', 'var(--c-amarelo-ln)'];
const corFaixa = (f: number) => COR_FAIXA[f === 0 ? 0 : 1 + ((f - 1) % (COR_FAIXA.length - 1))];

/* ---------- exemplo (no navegador, sem o app) ---------- */
const S = '\x1f', R = '\x1e';
const agora0 = Date.now();
const reg = (h: string, pais: string, autor: string, email: string, minAtras: number, assunto: string, corpo = '') => [h.repeat(40).slice(0, 40), pais, autor, email, String(Math.round((agora0 - minAtras * 60000) / 1000)), assunto, corpo].join(S) + R;
const hh = (c: string) => c.repeat(40).slice(0, 40);
const CO_CLAUDE = 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>';
const DEMO: CommitsProjeto = {
  atual: 'feature/checkout', principal: 'main', ramo: 'feature/checkout', pontaRamo: hh('a'), pontaPrincipal: hh('e'),
  log: [
    reg('a', hh('b'), 'Ana Souza', 'ana@exemplo.com', 1, 'Adiciona validação de CPF no checkout', CO_CLAUDE),
    reg('b', `${hh('c')} ${hh('d')}`, 'Ana Souza', 'ana@exemplo.com', 12, "Merge branch 'feature/pix' into feature/checkout"),
    reg('d', hh('f'), 'Codex', 'codex@openai.com', 20, 'fix: código Pix expira em 30 min'),
    reg('f', hh('c'), 'Codex', 'codex@openai.com', 34, 'feat(pix): gera o QR Code'),
    reg('c', hh('e'), 'Ana Souza', 'ana@exemplo.com', 48, 'Checkout em uma página só', CO_CLAUDE),
    reg('e', hh('g'), 'Bruno Lima', 'bruno@exemplo.com', 300, 'Atualiza o guia de pagamentos'),
    reg('g', '', 'Bruno Lima', 'bruno@exemplo.com', 1600, 'Versão 0.12.0'),
  ].join(''),
};

function Etiqueta({ l }: { l: LinhaTrilha }) {
  const t = TIPOS[l.tipo];
  return <em className="cm-tag" style={{ ['--tc' as string]: `var(--c-${t.cor}-ln)` }} title={l.merge ? 'merge' : l.tipo === 'outro' ? 'sem tipo' : l.tipo}>{l.merge ? 'merge' : t.rotulo}</em>;
}

function Quem({ c }: { c: Commit }) {
  const a = autoria(c);
  return (
    <span className="cm-quem">
      {a.pessoa && <span className="cm-pessoa"><Icon name="user" size={11} />{a.pessoa}</span>}
      {a.coautores.map((p) => <span key={p} className="cm-pessoa"><Icon name="user" size={11} />{p}</span>)}
      {a.agentes.map((g) => <span key={g} className="cm-agente"><AgenteLogo a={g} size={12} />{NOME_AGENTE_COMMIT[g]}</span>)}
      {!a.pessoa && !a.agentes.length && !a.coautores.length && <span className="cm-pessoa">{c.autor || 'sem autor'}</span>}
    </span>
  );
}

function Linha({ l, aberto, abrir, agora }: { l: LinhaTrilha; aberto: boolean; abrir: () => void; agora: number }) {
  const [dobra, setDobra] = useState(false);
  const corpo = l.c.corpo.split('\n').filter((x) => !/^\s*co-authored-by:/i.test(x)).join('\n').trim();
  const agentes = autoria(l.c).agentes;
  return (
    <li className={`cm-it${l.merge ? ' merge' : ''}${aberto ? ' on' : ''}`}>
      <span className="cm-ponto" aria-hidden="true">{l.merge && <Icon name="git-merge" size={9} />}</span>
      <button className="cm-row" aria-expanded={aberto} onClick={abrir} title={l.c.assunto}>
        <span className="cm-msg ell">{l.c.assunto}</span>
        <span className="cm-meta">
          <Etiqueta l={l} />
          {agentes[0] && <AgenteLogo a={agentes[0]} size={11} />}
          <small>{haQuanto(l.c.quando, agora)}</small>
        </span>
      </button>
      {aberto && (
        <div className="cm-det">
          <Quem c={l.c} />
          <span className="cm-hash mono">{l.c.curto}{l.c.quando ? ` · ${new Date(l.c.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</span>
          {corpo && <p className="cm-corpo">{corpo.length > 600 ? corpo.slice(0, 600) + '…' : corpo}</p>}
        </div>
      )}
      {l.merge && l.dobrados.length > 0 && (
        <div className="cm-dobra">
          <button className="cm-dobra-b" aria-expanded={dobra} onClick={() => setDobra(!dobra)}>
            <Icon name={dobra ? 'chevron-down' : 'chevron-right'} size={11} />
            {l.dobrados.length === 1 ? '1 commit' : `${l.dobrados.length} commits`}{l.ramoJuntado ? ` de ${l.ramoJuntado}` : ' do ramo juntado'}
          </button>
          {dobra && (
            <ul className="cm-dobrados">
              {l.dobrados.map((c) => (
                <li key={c.hash} title={c.assunto}>
                  <span className="ell">{c.assunto}</span>
                  <Etiqueta l={{ c, tipo: tipoDoCommit(c.assunto), merge: c.pais.length > 1, dobrados: [], ramoJuntado: '' }} />
                  <small>{haQuanto(c.quando, agora)}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

const PX = 14, PY = 24;
function Ramos({ commits, dados }: { commits: Commit[]; dados: CommitsProjeto }) {
  const lim = commits.slice(0, 40);
  const g = useMemo(() => grafo(lim, { principal: dados.pontaPrincipal, ramo: dados.pontaRamo }), [lim, dados.pontaPrincipal, dados.pontaRamo]);
  const w = Math.max(2, g.faixas) * PX + PX / 2, h = lim.length * PY;
  const pontas = new Map<number, string>();
  if (g.linhaRamo >= 0) pontas.set(g.linhaRamo, dados.ramo);
  if (g.linhaPrincipal >= 0 && dados.principal && dados.principal !== dados.ramo) pontas.set(g.linhaPrincipal, dados.principal);
  if (!lim.length) return <div className="fx-empty">Sem commits para desenhar.</div>;
  return (
    <div className="cm-ramos" role="img" aria-label={`Ramos: ${dados.ramo}${dados.principal ? ` saindo de ${dados.principal}` : ''}${g.esperando ? ', ainda não voltou ao principal' : ''}`}>
      <svg className="cm-svg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        {g.esperando && g.linhaPrincipal > 0 && <path className="cm-espera" d={`M${PX / 2} 0 L${PX / 2} ${PY / 2 + g.linhaPrincipal * PY}`} />}
        {g.arestas.map((a, i) => <path key={i} className="cm-aresta" d={caminhoAresta(a, PX, PY)} style={{ stroke: corFaixa(a.faixa), animationDelay: `${Math.min(i, 30) * 18}ms` }} />)}
        {g.nos.map((n) => <circle key={n.hash} className={`cm-no${n.merge ? ' merge' : ''}`} cx={PX / 2 + n.faixa * PX} cy={PY / 2 + n.linha * PY} r={n.merge ? 4.5 : 3.5} style={{ stroke: corFaixa(n.faixa), ...(n.merge ? { fill: corFaixa(n.faixa) } : {}) }} />)}
      </svg>
      <ol className="cm-ramos-l" style={{ marginLeft: w + 4 }}>
        {lim.map((c, i) => (
          <li key={c.hash} style={{ height: PY }} title={`${c.curto} · ${c.assunto}`}>
            {pontas.has(i) && <span className="cm-ponta" style={{ ['--tc' as string]: corFaixa(g.nos[i].faixa) }}><Icon name="git-branch" size={10} />{pontas.get(i)}</span>}
            <span className="ell">{c.assunto}</span>
          </li>
        ))}
      </ol>
      {g.esperando && <small className="cm-aviso"><span className="cm-tracejado" aria-hidden="true" />{dados.principal} espera {dados.ramo} voltar (pull request ou merge)</small>}
    </div>
  );
}

/** Commits do projeto da sessão: trilha e ramos. `ativa` = o agente está rodando agora (marcador girando). */
export function CommitsSessao({ root, ramo, ativa, intervalo = 30 }: { root: string; ramo?: string; ativa?: boolean; intervalo?: number }) {
  const real = !!desktop?.sessoes?.commits;
  const [dados, setDados] = useState<CommitsProjeto | null | undefined>(real ? undefined : DEMO);
  const [err, setErr] = useState('');
  const [vista, setVista] = useState<'trilha' | 'ramos'>('trilha');
  const [aberto, setAberto] = useState('');
  const [agora, setAgora] = useState(() => Date.now());
  const pedido = useRef(0);
  const ler = useCallback(async () => {
    if (!desktop?.sessoes?.commits || !root) return;
    const meu = ++pedido.current;
    try { const d = await desktop.sessoes.commits(root, ramo); if (meu === pedido.current) { setDados(d); setErr(''); setAgora(Date.now()); } } catch (e) { if (meu === pedido.current) setErr(errText(e)); }
  }, [root, ramo]);
  useEffect(() => { const t = window.setTimeout(() => void ler(), 0); return () => window.clearTimeout(t); }, [ler]);
  useEffect(() => {
    if (!real) return;
    const t = window.setInterval(() => { if (!document.hidden) void ler(); }, Math.max(10, intervalo) * 1000);
    return () => window.clearInterval(t);
  }, [real, intervalo, ler]);
  const commits = useMemo(() => lerLog(dados?.log ?? ''), [dados?.log]);
  const linhas = useMemo(() => trilha(commits, dados?.pontaRamo, 40), [commits, dados?.pontaRamo]);
  const viva = real ? !!ativa : true;

  return (
    <div className="cm">
      <div className="cm-hd">
        <div className="cm-abas" role="tablist" aria-label="Ver commits como">
          <button role="tab" aria-selected={vista === 'trilha'} className={vista === 'trilha' ? 'on' : ''} onClick={() => setVista('trilha')}><Icon name="git-commit" size={12} />Trilha</button>
          <button role="tab" aria-selected={vista === 'ramos'} className={vista === 'ramos' ? 'on' : ''} onClick={() => setVista('ramos')}><Icon name="git-branch" size={12} />Ramos</button>
        </div>
        {dados?.ramo && <small className="cm-ramo ell" title={`Ramo: ${dados.ramo}`}>{dados.ramo}</small>}
      </div>
      {err && <div className="cd-err">{err}</div>}
      {dados === undefined && <div className="cm-vazio"><Carregando tam="p" texto="Lendo os commits…" /></div>}
      {dados === null && <div className="cm-vazio">Esta pasta não é um repositório git.</div>}
      {dados && vista === 'trilha' && (
        <ol className="cm-trilha" aria-label="Commits do ramo, do mais novo ao mais antigo">
          {viva && (
            <li className="cm-it cm-vivo" role="status">
              <span className="cm-ponto gira" aria-hidden="true" />
              <span className="cm-vivo-t">O agente está trabalhando neste ramo…</span>
            </li>
          )}
          {linhas.map((l) => <Linha key={l.c.hash} l={l} agora={agora} aberto={aberto === l.c.hash} abrir={() => setAberto(aberto === l.c.hash ? '' : l.c.hash)} />)}
          {!linhas.length && <li className="cm-vazio">Nenhum commit ainda.</li>}
        </ol>
      )}
      {dados && vista === 'ramos' && <Ramos commits={commits} dados={dados} />}
    </div>
  );
}
