/**
 * Tempo, estados e decisões dos novelos (refs. affectUI recriadas com código próprio):
 * - Cascata ("Trace Waterfall"): cada passo e cada ajudante como barra numa linha do tempo ao vivo,
 *   com gasto e o passo mais lento marcado.
 * - DivisaoTempo ("Agent Time Split"): onde foi o tempo — pensando, ferramentas, esperando você, parado.
 * - Ramos ("Agent Branches"): o trabalho saindo em ajudantes e voltando, como um gráfico de ramos do git.
 * - MaquinaEstados ("Agent State Machine"): os estados do novelo, as passagens com contagem e o estado atual.
 * - FilaNovelo ("Agent Task Queue"): o que ele faz agora e o que vem depois; dá para subir ou tirar um item.
 * - Voltas ("Agent Loop"): Plano → Trabalho → Fiscal → Você, com cada volta do Fiscal desenhada como arco.
 * - TabelaDecisao ("Decision Table"): as regras da trava, checadas linha a linha até a que acende.
 * - CadeiaPedido ("Decision Pipeline"): o pedido passando de etapa em etapa, com o valor que cada uma passa adiante.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { Icon } from '../ui';
import { oficio, RISCO, ferramentasDe, type Novelo, type Trabalho } from '../../data/novelos';
import {
  ABERTO, cadeiaDoPedido, cascata, checarNaTabela, divisaoTempo, duracao, ESTADO_TXT, estadoAtual, ETAPA_TXT, FATIA_TXT, fila, milTokens, ramos,
  REGRAS_TRAVA, transicoes, voltas, type Estado, type Fatia,
} from '../../data/painelNovelos';
import { corDe, ICONE_EVENTO, Mini, useAgora } from './comum';

const pct = (v: number, ini: number, fim: number) => `${((v - ini) / Math.max(1, fim - ini)) * 100}%`;

export function Cascata({ trabalhos, novelos, raiz }: { trabalhos: Trabalho[]; novelos: Novelo[]; raiz: string }) {
  const vivo = trabalhos.some((t) => ABERTO(t.status));
  const agora = useAgora(vivo, 500);
  const c = useMemo(() => cascata(trabalhos, raiz, agora), [trabalhos, raiz, agora]);
  if (!c.trechos.length) return null;
  const nov = (id: string) => novelos.find((n) => n.id === trabalhos.find((t) => t.id === id.split(':')[0])?.novelo);
  return (
    <div className="ag-wf" aria-label="Onde foi o tempo do trabalho">
      <div className="ag-wf-eixo"><span>0</span><span>{duracao((c.fim - c.ini) / 2)}</span><span>{duracao(c.fim - c.ini)}</span></div>
      <ol>
        {c.trechos.map((x) => (
          <li key={x.id} className={`ag-wf-lin${x.tipo === 'trabalho' ? ' trab' : ''}${x.id === c.maisLento ? ' lento' : ''}`} style={{ '--fundo': x.fundo } as CSSProperties}>
            <span className="ag-wf-nome">
              {x.tipo === 'trabalho' ? <Mini n={nov(x.id)} tam={16} /> : <Icon name={ICONE_EVENTO[x.tipo]} size={11} />}
              <span className="ell" title={x.nome}>{x.nome}</span>
            </span>
            <span className="ag-wf-trilho">
              <i className={`ag-wf-barra k-${x.tipo}${x.aberto ? ' viva' : ''}`} style={{ left: pct(x.ini, c.ini, c.fim), width: `max(3px, ${pct(x.fim, c.ini, c.fim)} - ${pct(x.ini, c.ini, c.fim)})`, '--cor': corDe(nov(x.id)) } as CSSProperties} />
            </span>
            <span className="ag-wf-dur">{duracao(x.fim - x.ini)}{x.tokens ? ` · ${milTokens(x.tokens)}` : ''}{x.id === c.maisLento ? ' · mais lento' : ''}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const FATIAS: Fatia[] = ['trabalhando', 'ferramentas', 'esperando', 'parado'];
export function DivisaoTempo({ trabalhos, novelo, horas = 24, titulo }: { trabalhos: Trabalho[]; novelo: string | null; horas?: number; titulo: string }) {
  const agora = useAgora(trabalhos.some((t) => ABERTO(t.status)), 5000);
  const d = useMemo(() => divisaoTempo(trabalhos, novelo, agora - horas * 3600_000, agora), [trabalhos, novelo, agora, horas]);
  const total = FATIAS.reduce((s, f) => s + d[f], 0) || 1;
  const ativo = total - d.parado;
  // 60 riscos finos, cada um da cor da fatia em que cai.
  const riscos = Array.from({ length: 60 }, (_, i) => { let acc = 0; const alvo = ((i + 0.5) / 60) * total; for (const f of FATIAS) { acc += d[f]; if (alvo <= acc) return f; } return 'parado' as Fatia; });
  return (
    <section className="ag-split" aria-label={titulo}>
      <header className="ag-sec-cab"><span className="ag-rot">{titulo}</span><b>{duracao(ativo)} ativo</b><span className="t3">nas últimas {horas} h</span></header>
      <div className="ag-split-riscos" aria-hidden="true">{riscos.map((f, i) => <i key={i} className={`f-${f}`} />)}</div>
      <dl className="ag-split-leg">{FATIAS.map((f) => <div key={f}><dt><i className={`f-${f}`} />{FATIA_TXT[f]}</dt><dd>{duracao(d[f])} <span className="t3">{Math.round((d[f] / total) * 100)}%</span></dd></div>)}</dl>
    </section>
  );
}

export function Ramos({ trabalhos, novelos, raiz }: { trabalhos: Trabalho[]; novelos: Novelo[]; raiz: string }) {
  const agora = useAgora(trabalhos.some((t) => ABERTO(t.status)), 1000);
  const r = useMemo(() => ramos(trabalhos, raiz, agora), [trabalhos, raiz, agora]);
  if (r.ramos.length < 2) return <p className="t3 ag-vazio-txt">Sem ajudantes neste trabalho: um ramo só.</p>;
  const faixas = Math.max(...r.ramos.map((x) => x.faixa)) + 1;
  const W = 600, H = 26 * faixas + 16, X = (t: number) => 20 + ((t - r.ini) / Math.max(1, r.fim - r.ini)) * (W - 40), Y = (f: number) => 12 + f * 26;
  const nov = (id: string) => novelos.find((n) => n.id === id);
  const principal = r.ramos.find((x) => x.faixa === 0)!;
  return (
    <figure className="ag-branches">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Ramos do trabalho: ajudantes saindo e voltando">
        {/* principal: cheio quando trabalha, tracejado quando espera os ajudantes */}
        <line x1={X(principal.ini)} x2={X(principal.fim)} y1={Y(0)} y2={Y(0)} stroke={corDe(nov(principal.novelo))} strokeWidth="3" strokeLinecap="round" />
        {r.esperaPrincipal.map(([a, b], i) => <line key={i} x1={X(a)} x2={X(b)} y1={Y(0)} y2={Y(0)} className="ag-br-espera" />)}
        {r.ramos.filter((x) => x.faixa > 0).map((x) => {
          const cor = corDe(nov(x.novelo)); const y = Y(x.faixa);
          return (
            <g key={x.id}>
              <path d={`M${X(x.ini) - 14} ${Y(0)} C${X(x.ini)} ${Y(0)}, ${X(x.ini) - 10} ${y}, ${X(x.ini)} ${y} L${X(x.fim)} ${y}${x.aberto ? '' : ` C${X(x.fim) + 10} ${y}, ${X(x.fim)} ${Y(0)}, ${X(x.fim) + 14} ${Y(0)}`}`} fill="none" stroke={cor} strokeWidth="2.5" strokeLinecap="round" className={x.aberto ? 'ag-br-vivo' : ''} />
              <circle cx={X(x.ini)} cy={y} r="4" fill={cor} />
              <text x={X(x.ini) + 8} y={y - 6} className="ag-br-txt">{nov(x.novelo)?.nome ?? 'ajudante'} · {duracao(x.fim - x.ini)}</text>
            </g>
          );
        })}
        <circle cx={X(principal.ini)} cy={Y(0)} r="5" fill={corDe(nov(principal.novelo))} />
      </svg>
      <figcaption className="t3">Linha tracejada: o chefe esperando os ajudantes voltarem.</figcaption>
    </figure>
  );
}

const POS: Record<Estado, [number, number]> = { inicio: [70, 70], pensando: [250, 70], ferramenta: [430, 70], esperando: [430, 190], conferindo: [250, 190], pronto: [610, 70], falhou: [610, 190] };
export function MaquinaEstados({ trabalhos, atual }: { trabalhos: Trabalho[]; atual?: Trabalho }) {
  const tr = useMemo(() => transicoes(trabalhos), [trabalhos]);
  const agora: Estado | undefined = atual ? estadoAtual(atual) : undefined;
  const max = Math.max(1, ...tr.map((x) => x.n));
  return (
    <figure className="ag-sm">
      <svg viewBox="0 0 700 260" role="img" aria-label="Estados do novelo e quantas vezes passou de um para outro">
        <defs><marker id="ag-seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" className="ag-sm-ponta" /></marker></defs>
        {tr.map((x, i) => {
          const [x1, y1] = POS[x.de], [x2, y2] = POS[x.para];
          const w = 1 + (x.n / max) * 3;
          if (x.de === x.para) return <g key={i}><path d={`M${x1 - 18} ${y1 - 24} C${x1 - 40} ${y1 - 70}, ${x1 + 40} ${y1 - 70}, ${x1 + 18} ${y1 - 24}`} className="ag-sm-fio" strokeWidth={w} markerEnd="url(#ag-seta)" /><text x={x1} y={y1 - 60} className="ag-sm-n">{x.n}×</text></g>;
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + (x1 > x2 || y1 > y2 ? 16 : -10);
          const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ox = (dx / L) * 64, oy = (dy / L) * 26;
          return <g key={i}><path d={`M${x1 + ox} ${y1 + oy} Q${mx} ${my} ${x2 - ox} ${y2 - oy}`} className="ag-sm-fio" strokeWidth={w} markerEnd="url(#ag-seta)" /><text x={mx} y={my - 4} className="ag-sm-n">{x.n}×</text></g>;
        })}
        {(Object.keys(POS) as Estado[]).map((e) => (
          <g key={e} className={`ag-sm-est${agora === e ? ' agora' : ''} e-${e}`} transform={`translate(${POS[e][0] - 62} ${POS[e][1] - 22})`}>
            <rect width="124" height="44" rx="12" />
            <text x="62" y="27">{ESTADO_TXT[e]}</text>
          </g>
        ))}
      </svg>
      <figcaption className="t3">{agora ? `Agora: ${ESTADO_TXT[agora]}. ` : ''}A espessura da seta é quantas vezes o novelo passou por ali (voltas incluídas).</figcaption>
    </figure>
  );
}

export function FilaNovelo({ n, trabalhos, onReordenar }: { n: Novelo; trabalhos: Trabalho[]; onReordenar?: (trabalho: string, de: number, para: number | null) => void }) {
  const itens = useMemo(() => fila(trabalhos, n.id), [trabalhos, n.id]);
  const [aberta, setAberta] = useState(false);
  const atual = itens[0];
  const idx = (id: string) => Number(id.split(':').pop());
  return (
    <section className={`ag-queue${aberta ? ' aberta' : ''}`} style={{ '--cor': corDe(n) } as CSSProperties} aria-label={`Fila de ${n.nome}`}>
      <button className="ag-queue-topo" onClick={() => setAberta((x) => !x)} aria-expanded={aberta} disabled={!itens.length}>
        <Mini n={n} tam={24} />
        <span><small className="t3">{atual ? 'Fazendo agora' : 'Fila vazia'}</small><b className="ell">{atual?.texto ?? `${n.nome} está livre`}</b></span>
        {itens.length > 1 && <span className="ag-tag">+{itens.length - 1} depois</span>}
        {itens.length > 0 && <Icon name={aberta ? 'chev-d' : 'chev-r'} size={13} />}
      </button>
      {!aberta && itens.length > 1 && <div className="ag-queue-pilha" aria-hidden="true">{itens.slice(1, 3).map((x) => <i key={x.id} />)}</div>}
      {aberta && (
        <ol className="ag-queue-lista">
          {itens.map((x, i) => (
            <li key={x.id} className={x.atual ? 'atual' : ''}>
              <span className="ag-queue-n">{i + 1}</span><span className="ell">{x.texto}</span>
              {onReordenar && !x.atual && <span className="ag-queue-acoes">
                <button className="ag-ico" aria-label="Fazer antes" title="Fazer antes" onClick={() => onReordenar(x.trabalho, idx(x.id), 0)}><Icon name="z-up" size={12} /></button>
                <button className="ag-ico" aria-label="Tirar da fila" title="Tirar da fila" onClick={() => onReordenar(x.trabalho, idx(x.id), null)}><Icon name="x" size={12} /></button>
              </span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function Voltas({ trabalhos, raiz }: { trabalhos: Trabalho[]; raiz: string }) {
  const v = useMemo(() => voltas(trabalhos, raiz), [trabalhos, raiz]);
  if (!v.etapas.length) return null;
  const i = (e: string) => v.etapas.findIndex((x) => x.etapa === e);
  return (
    <figure className="ag-loop" style={{ '--n': v.etapas.length } as CSSProperties}>
      <ol className="ag-loop-etapas">
        {v.etapas.map((e) => (
          <li key={e.etapa} className={`${e.feita ? 'feita' : ''}${e.atual ? ' atual' : ''}`}>
            <span className="ag-loop-bola">{e.feita ? <Icon name="check" size={12} /> : null}</span>
            <b>{ETAPA_TXT[e.etapa]}</b><small className="t3">{e.nota}</small>
          </li>
        ))}
      </ol>
      {v.arcos.length > 0 && (
        <svg className="ag-loop-arcos" viewBox="0 0 400 46" preserveAspectRatio="none" aria-hidden="true">
          {v.arcos.map((a, k) => { const x1 = ((i(a.de) + 0.5) / v.etapas.length) * 400, x2 = ((i(a.para) + 0.5) / v.etapas.length) * 400; return <path key={k} d={`M${x1} 2 C${x1} 44, ${x2} 44, ${x2} 2`} />; })}
        </svg>
      )}
      {v.arcos.map((a, k) => <figcaption key={k} className="ag-loop-motivo"><span className="ag-tag quente">{ETAPA_TXT[a.de]} → {ETAPA_TXT[a.para]} {a.n}×</span> {a.motivo}</figcaption>)}
    </figure>
  );
}

/** Ferramentas para o teste da tabela: uma de cada risco. */
const AMOSTRA = ['ler_quadro', 'criar_elementos', 'excluir_elementos', 'capturar_pagina', 'editar_codigo', 'criar_espaco', 'passar_para_novelo', 'editar_espaco'];
export function TabelaDecisao({ n, espaco, ferramenta: f0 }: { n: Novelo; espaco: string; ferramenta?: string }) {
  const [ferramenta, setFerramenta] = useState(f0 ?? 'criar_elementos');
  const [deFora, setDeFora] = useState(false);
  const r = checarNaTabela(n, ferramenta, { espaco_id: espaco }, espaco, { passos: 1, tokens: 0, leuDeFora: deFora });
  return (
    <section className="ag-dmn" aria-label="Tabela de decisão da trava">
      <div className="ag-dmn-pedido">
        <span className="ag-rot">Pedido</span>
        <label>{n.nome} quer usar <select value={ferramenta} onChange={(e) => setFerramenta(e.target.value)}>{[...new Set([...AMOSTRA, ...ferramentasDe(n)])].filter((x) => Object.hasOwn(RISCO, x)).map((x) => <option key={x} value={x}>{x.replace(/_/g, ' ')}</option>)}</select></label>
        <label className="ag-check"><input type="checkbox" checked={deFora} onChange={(e) => setDeFora(e.target.checked)} /> já leu conteúdo de fora</label>
        <span className={`ag-dmn-saida a-${r.acao}`}>{r.acao === 'rodar' ? 'Roda' : r.acao === 'perguntar' ? 'Pergunta a você' : 'Negado'}</span>
      </div>
      <table>
        <thead><tr><th>#</th><th>Quando</th><th>Então</th><th>Por quê</th></tr></thead>
        <tbody>
          {REGRAS_TRAVA.map((x, i) => (
            <tr key={x.id} className={i < r.linha ? 'checada' : i === r.linha ? 'acesa' : ''} aria-current={i === r.linha ? 'true' : undefined}>
              <td>{i + 1}</td><td>{x.quando}</td><td><span className={`ag-dmn-saida a-${x.entao}`}>{x.entao === 'rodar' ? 'roda' : x.entao === 'perguntar' ? 'pergunta' : 'nega'}</span></td><td className="t3">{x.porque}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.motivo && <p className="ag-dmn-motivo t3">{r.motivo}</p>}
      <p className="t3 ag-dmn-nota">{oficio(n.oficio)?.nome}: as linhas são checadas de cima para baixo; a primeira que casa decide. É a mesma regra que o novelo segue de verdade.</p>
    </section>
  );
}

export function CadeiaPedido({ trabalhos, raiz }: { trabalhos: Trabalho[]; raiz: string }) {
  const agora = useAgora(trabalhos.some((t) => ABERTO(t.status)), 1000);
  const elos = useMemo(() => cadeiaDoPedido(trabalhos, raiz, agora), [trabalhos, raiz, agora]);
  const t = trabalhos.find((x) => x.id === raiz);
  return (
    <ol className="ag-pipe" aria-label="Caminho do pedido">
      {elos.map((e, i) => (
        <li key={e.id} className={`ag-pipe-elo ${e.estado}`}>
          <span className="ag-pipe-n">{i + 1}</span>
          <b>{e.nome}</b>
          <span className="ag-pipe-valor">{e.valor}</span>
          {(e.ms != null || e.tokens != null) && <small className="t3">{e.ms != null ? duracao(e.ms) : ''}{e.tokens ? ` · ${milTokens(e.tokens)} tokens` : ''}</small>}
          {i < elos.length - 1 && <i className="ag-pipe-fio" aria-hidden="true"><em /></i>}
        </li>
      ))}
      {t && <li className="ag-pipe-total t3">Total: {duracao((t.fim ?? agora) - t.inicio)} · {milTokens(t.usados.tokens)} tokens · {t.usados.passos} passos</li>}
    </ol>
  );
}
