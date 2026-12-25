/**
 * Frota (0.41): os workspaces de dentro. Uma tarefa por dentro é o caminho que o agente fez de verdade, passo a passo;
 * um projeto por dentro são as pastas ligadas pelo que uma usa da outra, com os agentes em cima do que mexem.
 * Só conta, sem React: quem desenha é src/components/frota/Workspace.tsx.
 */
import type { PassoFrota, ProjectIndex, TarefaFrota } from '../platform';
import { emAndamento, situacao } from './frota.ts';
import { conferindoAgora, confereVale, consertando } from './conserto.ts';
import { mexendoEm, type DadosFio, type XY } from './frotaTeia.ts';
import type { Ponta } from './frotaFios.ts';

export type FioDentro = { id: string; source: string; target: string; sourceHandle: Ponta; targetHandle: Ponta; type: 'fio'; data: DadosFio };
type No<K extends string, D> = { id: string; type: K; position: XY; data: D & { altura: number } };
export type NoDentro =
  | No<'pedido', { t: TarefaFrota }>
  | No<'passo', { t: TarefaFrota; p: PassoFrota; vivo: boolean; remendo: boolean }>
  | No<'antes', { n: number }>
  | No<'mudou', { t: TarefaFrota }>
  | No<'confere', { t: TarefaFrota }>
  | No<'entrega', { t: TarefaFrota }>
  | No<'terminal', { t: TarefaFrota }>
  | No<'numeros', { ix: ProjectIndex; root: string }>
  | No<'pasta', { nome: string; arquivos: number; linhas: number; area: string; parte: number; donas: TarefaFrota[]; agora: string[]; root: string; aberto?: boolean }>
  | No<'agente', { t: TarefaFrota }>;

export const MEDIDA = { pedido: 288, passo: 196, antes: 196, mudou: 288, confere: 288, entrega: 288, terminal: 1068, numeros: 288, pasta: 224, agente: 224 } as const;
export const PASTA_ABERTA = { w: 400, h: 400 };
const VAO = 88, POR_LINHA = 3, PASSO_H = 62, PX = 52, PY = 40, NA_VISTA = 12;

/* ---------- a tarefa ---------- */
const VERBO: Record<PassoFrota['tipo'], [feito: string, fazendo: string]> = {
  voce: ['Você pediu', 'Você pediu'], conserta: ['O trama pediu o conserto', 'O trama pediu o conserto'], leu: ['Leu', 'Lendo'], procurou: ['Procurou', 'Procurando'], editou: ['Editou', 'Editando'], rodou: ['Rodou', 'Rodando'],
  conferiu: ['Conferiu', 'Conferindo'], web: ['Consultou a internet', 'Consultando a internet'], ajudante: ['Chamou um ajudante', 'Com um ajudante'], usou: ['Usou uma ferramenta', 'Usando uma ferramenta'],
  segue: ['Os ajudantes continuaram', 'Esperando os ajudantes'], terminou: ['Terminou a vez', 'Terminou a vez'], falhou: ['Parou por um erro', 'Parou por um erro'], caiu: ['Fechou no meio', 'Fechou no meio'], interrompeu: ['Você interrompeu', 'Você interrompeu'], passou: ['Outro agente assumiu', 'Outro agente assumiu'],
};
/** O passo em palavras. `vivo`: é o que o agente está fazendo agora. */
export function dizPasso(p: PassoFrota, vivo = false) {
  const v = p.vezes ?? 1;
  if (p.negado) return 'Você negou';
  if (p.pediu && p.ok === undefined) return vivo ? 'Pede permissão' : 'Pediu permissão';
  if (p.ok === false) return p.tipo === 'conferiu' ? 'Conferiu e falhou' : `${VERBO[p.tipo][0]} e falhou`;
  if (p.tipo === 'leu' && v > 1) return `${VERBO.leu[vivo ? 1 : 0]} ${v} arquivos`;
  if (p.tipo === 'procurou' && v > 1) return `Procurou ${v} vezes`;
  if (p.tipo === 'editou' && v > 1) return `Editou ${v} vezes`;
  return VERBO[p.tipo][vivo ? 1 : 0];
}
/** Um recado pronto para o agente arrumar o passo que falhou. A pessoa lê e manda. */
export const recadoDoErro = (p: PassoFrota) => `Este comando falhou: ${p.alvo}\n\n${(p.erro ?? '').trim().slice(0, 1200) || 'Sem mensagem.'}\n\nDescubra a causa, corrija e rode de novo até passar.`;

/** O mesmo comando deu certo mais adiante: o erro já foi arrumado. */
export const remendado = (p: PassoFrota, l: PassoFrota[]) => p.ok === false && l.some((q) => q.n > p.n && q.ok === true && q.tipo === p.tipo && q.alvo === p.alvo);
function fioDoPasso(t: TarefaFrota, p: PassoFrota, vivo: boolean): DadosFio {
  if (remendado(p, t.passos ?? [])) return { jeito: 'remendo' };
  if (p.ok === false || p.tipo === 'falhou' || p.tipo === 'caiu') return { jeito: 'erro', tarefa: t.id };
  if (vivo && p.pediu && p.ok === undefined && !p.negado) return { jeito: 'espera', pulso: p.em, tarefa: t.id };
  if (vivo) return { jeito: 'corre', vivo: true, pulso: p.em };
  return { jeito: 'passou' };
}

/** O fio do que mudou até a conferência: a luz vai com o trabalho, e volta com a falha para o agente. */
function fioDaConferencia(t: TarefaFrota): DadosFio {
  const c = t.confere!, anda = { jeito: 'corre', vivo: true, pulso: c.em } as const;
  if (conferindoAgora(t)) return anda;
  if (consertando(t)) return { ...anda, volta: true };
  return { jeito: confereVale(t) && /^(?:passou|antes|falhou|desistiu)$/.test(c.estado) ? 'passou' : 'parado' };
}
/** `tudo`: mostra os passos antigos também. */
export function montarTarefa(t: TarefaFrota, { agora, alturas, tudo = false }: { agora: number; alturas: Map<string, number>; tudo?: boolean }): { nos: NoDentro[]; fios: FioDentro[] } {
  const nos: NoDentro[] = [], fios: FioDentro[] = [], alt = (id: string, p: number) => alturas.get(id) ?? p;
  const todos = t.passos ?? [], corte = tudo || todos.length <= NA_VISTA ? 0 : todos.length - NA_VISTA + 1, l = todos.slice(corte), anda = emAndamento(t);
  const celas: { id: string; p?: PassoFrota }[] = [...(corte ? [{ id: 'antes' }] : []), ...l.map((p) => ({ id: `p:${p.n}`, p }))];
  const linhas = Math.ceil(celas.length / POR_LINHA), larg = MEDIDA.passo * POR_LINHA + PX * (POR_LINHA - 1);
  const altoP = linhas ? linhas * PASSO_H + (linhas - 1) * PY : 0, hP = alt('pedido', 190), hM = alt('mudou', 150), hC = t.confere ? alt('confere', 150) + 60 : 0, hE = alt('entrega', 190), alto = Math.max(altoP, hP);
  const x0 = MEDIDA.pedido + VAO, xM = celas.length || !t.juntada ? x0 + larg + VAO : x0;
  nos.push({ id: 'pedido', type: 'pedido', position: { x: 0, y: 0 }, data: { altura: hP, t } });
  // carreira por carreira, no sentido da leitura; no fim da linha o fio dá a volta e começa a de baixo
  celas.forEach((c, i) => {
    const r = Math.floor(i / POR_LINHA), col = i % POR_LINHA;
    const position = { x: x0 + col * (MEDIDA.passo + PX), y: r * (PASSO_H + PY) }, vivo = !!c.p && anda && i === celas.length - 1;
    if (c.p) nos.push({ id: c.id, type: 'passo', position, data: { altura: PASSO_H, t, p: c.p, vivo, remendo: remendado(c.p, todos) } }); else nos.push({ id: c.id, type: 'antes', position, data: { altura: PASSO_H, n: corte } });
    const antes = i ? celas[i - 1].id : 'pedido';
    fios.push({ id: `${antes}>${c.id}`, source: antes, target: c.id, sourceHandle: 'd', targetHandle: 'e', type: 'fio', data: c.p ? fioDoPasso(t, c.p, vivo) : { jeito: 'passou' } });
  });
  const ult = celas.at(-1);
  nos.push({ id: 'mudou', type: 'mudou', position: { x: xM, y: 0 }, data: { altura: hM, t } });
  if (t.confere) nos.push({ id: 'confere', type: 'confere', position: { x: xM, y: hM + 60 }, data: { altura: hC - 60, t } });
  nos.push({ id: 'entrega', type: 'entrega', position: { x: xM, y: hM + 60 + hC }, data: { altura: hE, t } });
  const s = situacao(t, agora);
  fios.push({ id: 'x>mudou', source: ult?.id ?? 'pedido', target: 'mudou', sourceHandle: 'd', targetHandle: 'e', type: 'fio', data: { jeito: t.mudou.arquivos ? 'toque' : 'parado', ...(ult ? { ate: x0 + larg } : {}), ...(mexendoEm(t) ? { vivo: true, pulso: t.ultimoSinal } : {}) } });
  if (t.confere) fios.push({ id: 'mudou>confere', source: 'mudou', target: 'confere', sourceHandle: 'b', targetHandle: 'c', type: 'fio', data: fioDaConferencia(t) });
  const de = t.confere ? 'confere' : 'mudou';
  fios.push({ id: `${de}>entrega`, source: de, target: 'entrega', sourceHandle: 'b', targetHandle: 'c', type: 'fio', data: { jeito: t.juntada ? 'feito' : s.id === 'conflito' || s.tom === 'erro' ? 'erro' : s.coluna === 'revisao' ? 'revisar' : 'parado', tarefa: t.id, ...(s.coluna === 'revisao' ? { pulso: t.desde } : {}) } });
  if (!t.juntada) {
    nos.push({ id: 'terminal', type: 'terminal', position: { x: 0, y: alto + 72 }, data: { altura: 340, t } });
    fios.push({ id: 'pedido>terminal', source: 'pedido', target: 'terminal', sourceHandle: 'b', targetHandle: 'c', type: 'fio', data: { jeito: t.viva ? 'toque' : 'parado', ...(anda ? { vivo: true, pulso: t.ultimoSinal } : {}) } });
  }
  return { nos, fios };
}

/* ---------- o projeto ---------- */
const PASTAS = 14, VAO_P = 72;
/** Em que coluna cada pasta fica: quem usa fica antes de quem é usado. Volta em círculo não trava. */
function colunas(nomes: string[], lig: { de: string; para: string }[]) {
  const c = new Map(nomes.map((x) => [x, 0]));
  for (let v = 0; v < nomes.length; v++) { let mudou = false; for (const l of lig) { const a = c.get(l.de)!, b = c.get(l.para)!; if (b < a + 1 && a + 1 <= 2) { c.set(l.para, a + 1); mudou = true; } } if (!mudou) break; }
  return c;
}
/** A pasta do mapa em que um arquivo está: a mais funda que combina. */
export const NA_RAIZ = '(raiz)'; // nome que o leitor de projetos dá aos arquivos soltos (electron/projeto.cjs)
export const pastaDe = (arquivo: string, nomes: string[]) => nomes.filter((x) => arquivo.startsWith(x + '/')).sort((a, b) => b.length - a.length)[0] ?? (!arquivo.includes('/') && nomes.includes(NA_RAIZ) ? NA_RAIZ : '');

export function montarProjeto(ix: ProjectIndex, root: string, tarefas: TarefaFrota[], { alturas, abertos }: { alturas: Map<string, number>; abertos: ReadonlySet<string> }): { nos: NoDentro[]; fios: FioDentro[] } {
  const nos: NoDentro[] = [], fios: FioDentro[] = [], alt = (id: string, p: number) => (abertos.has(id) ? PASTA_ABERTA.h : alturas.get(id) ?? p);
  const ativas = tarefas.filter((t) => !t.juntada && t.arquivos?.length), todas = ix.modulos.map((m) => m.nome), mexidas = new Set(ativas.flatMap((t) => t.arquivos!.map((a) => pastaDe(a.arquivo, todas))));
  // as maiores, mas nunca sem as que os agentes estão mexendo
  const mods = [...ix.modulos].sort((a, b) => Number(mexidas.has(b.nome)) - Number(mexidas.has(a.nome)) || b.linhas - a.linhas).slice(0, PASTAS).sort((a, b) => b.linhas - a.linhas), nomes = mods.map((m) => m.nome), max = Math.max(1, ...mods.map((m) => m.linhas));
  const lig = ix.ligacoes.filter((l) => l.de !== l.para && nomes.includes(l.de) && nomes.includes(l.para)), 
    // testes usam tudo: ficam no começo e não empurram o resto
    testes = new Set(mods.filter((m) => m.area === 'testes').map((m) => m.nome)), col = colunas(nomes, lig.filter((l) => !testes.has(l.de))), maisN = Math.max(1, ...lig.map((l) => l.n));
  const toca = new Map<string, TarefaFrota[]>(), agoraEm = new Map<string, string[]>();
  for (const t of ativas) {
    for (const p of new Set(t.arquivos!.map((a) => pastaDe(a.arquivo, nomes)))) if (p) toca.set(p, [...(toca.get(p) ?? []), t]);
    const e = mexendoEm(t), p = e && pastaDe(e, nomes); if (p) agoraEm.set(p, [...(agoraEm.get(p) ?? []), t.id]);
  }
  const porCol = new Map<number, typeof mods>();
  for (const m of mods) { const c = col.get(m.nome)!; porCol.set(c, [...(porCol.get(c) ?? []), m]); }
  const cs = [...porCol.keys()].sort((a, b) => a - b);
  // cada pasta perto de quem a usa, para os fios cruzarem menos
  for (const c of cs.slice(1)) { const ondeEsta = (n: string) => { const l = porCol.get(col.get(n)!)!; return (l.findIndex((m) => m.nome === n) + 0.5) / l.length; }, peso = (n: string) => { const q = lig.filter((l) => l.para === n && col.get(l.de)! < c); return q.length ? q.reduce((s, l) => s + ondeEsta(l.de), 0) / q.length : 1; }; const p = new Map(porCol.get(c)!.map((m) => [m.nome, peso(m.nome)])); porCol.get(c)!.sort((a, b) => p.get(a.nome)! - p.get(b.nome)!); }
  const V = 26, pilha = (l: typeof mods) => l.reduce((s, m) => s + alt(`d:${m.nome}`, 88) + V, -V);
  const hN = alt('numeros', 300), alto = Math.max(hN, ...cs.map((c) => pilha(porCol.get(c)!)), ativas.length * 96);
  nos.push({ id: 'numeros', type: 'numeros', position: { x: 0, y: (alto - hN) / 2 }, data: { altura: hN, ix, root } });
  let x = MEDIDA.numeros + VAO_P;
  for (const c of cs) {
    let y = (alto - pilha(porCol.get(c)!)) / 2, largo: number = MEDIDA.pasta;
    for (const m of porCol.get(c)!) {
      const id = `d:${m.nome}`, aberto = abertos.has(id), h = alt(id, 88); if (aberto) largo = PASTA_ABERTA.w;
      nos.push({ id, type: 'pasta', position: { x, y }, data: { altura: h, nome: m.nome, arquivos: m.arquivos, linhas: m.linhas, area: m.area, parte: m.linhas / max, donas: toca.get(m.nome) ?? [], agora: agoraEm.get(m.nome) ?? [], root, ...(aberto ? { aberto } : {}) } });
      if (c === cs[0]) fios.push({ id: `numeros>${id}`, source: 'numeros', target: id, sourceHandle: 'd', targetHandle: 'e', type: 'fio', data: { jeito: 'parado' } });
      y += h + V;
    }
    x += largo + VAO_P;
  }
  for (const l of lig) { const vai = col.get(l.de)! < col.get(l.para)!, mesma = col.get(l.de) === col.get(l.para); fios.push({ id: `${l.de}>${l.para}`, source: `d:${l.de}`, target: `d:${l.para}`, sourceHandle: vai || mesma ? 'd' : 'e', targetHandle: vai ? 'e' : 'd', type: 'fio', data: { jeito: 'usa', peso: 1 + Math.round((l.n / maisN) * 2), ...(col.get(l.para)! - col.get(l.de)! > 1 ? { longe: true } : {}) } }); }
  // os agentes ficam na ponta, com um fio até cada pasta em que mexem
  let y = (alto - (ativas.length * 96 - 20)) / 2;
  for (const t of ativas) {
    nos.push({ id: `g:${t.id}`, type: 'agente', position: { x, y }, data: { altura: 76, t } }); y += 96;
    for (const [p, l] of toca) if (l.includes(t)) { const vivo = agoraEm.get(p)?.includes(t.id) ?? false; fios.push({ id: `g:${t.id}>d:${p}`, source: `g:${t.id}`, target: `d:${p}`, sourceHandle: 'e', targetHandle: 'd', type: 'fio', data: { jeito: 'toque', vivo, ...(!vivo && col.get(p) !== cs.at(-1) ? { longe: true } : {}), ...(vivo ? { pulso: t.ultimoSinal } : {}) } }); }
  }
  return { nos, fios };
}
