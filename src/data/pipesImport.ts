/**
 * Importar para um pipe (0.34): a planilha que o Pipefy, o Jira, o Notion, o Excel ou o próprio trama
 * exportam (CSV) vira fases e cards. Sem servidor: o arquivo é lido aqui mesmo, nada sai da máquina.
 * Puro: lê o texto, adivinha o papel de cada coluna (a pessoa pode trocar) e monta o pipe.
 */
import { CORES_PIPE, PROPS_BASE, novoCard, novoId, type PipeCardData, type PipeEstado, type PipeProp, type PropTipo } from './pipes.ts';

export const LIMITE_CARDS = 500;
const LIMITE_LINHAS = 5000, LIMITE_COLS = 120, LIMITE_PROPS = 30;

/** CSV de verdade: aspas, aspas dobradas, quebra de linha dentro de aspas, separador , ; ou tab, BOM. */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, '');
  const primeira = t.slice(0, t.search(/\r?\n/) >= 0 ? t.search(/\r?\n/) : t.length);
  const conta = (c: string) => { let n = 0, q = false; for (const ch of primeira) { if (ch === '"') q = !q; else if (ch === c && !q) n++; } return n; };
  const sep = [',', ';', '\t'].map((c) => [c, conta(c)] as const).sort((a, b) => b[1] - a[1])[0][0];
  const linhas: string[][] = [];
  let linha: string[] = [], cel = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') { if (t[i + 1] === '"') { cel += '"'; i++; } else q = false; }
      else cel += ch;
      continue;
    }
    if (ch === '"' && cel.trim() === '') { cel = ''; q = true; }
    else if (ch === sep) { linha.push(cel); cel = ''; if (linha.length > LIMITE_COLS) linha.length = LIMITE_COLS; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      linha.push(cel); cel = '';
      if (linha.some((c) => c.trim())) linhas.push(linha.slice(0, LIMITE_COLS));
      linha = [];
      if (linhas.length > LIMITE_LINHAS) break;
    } else cel += ch;
  }
  if (cel || linha.length) { linha.push(cel); if (linha.some((c) => c.trim())) linhas.push(linha.slice(0, LIMITE_COLS)); }
  // apóstrofo que planilhas (e o próprio trama) põem antes de =, +, - e @ para não virar fórmula
  for (const l of linhas) for (let i = 0; i < l.length; i++) l[i] = l[i].replace(/^'(?=[=+\-@])/, '');
  return linhas;
}

export type Papel = 'titulo' | 'fase' | 'pessoa' | 'prazo' | 'tags' | 'notas' | 'estado' | 'subtarefas' | 'criado' | 'prop' | 'ignorar';
export type Origem = 'pipefy' | 'jira' | 'notion' | 'trama' | 'planilha';
export type Mapa = { origem: Origem; papeis: Papel[]; tipos: (PropTipo | undefined)[] };
export const PAPEIS: { k: Papel; t: string }[] = [
  { k: 'titulo', t: 'Título do card' }, { k: 'fase', t: 'Fase' }, { k: 'pessoa', t: 'Responsáveis' }, { k: 'prazo', t: 'Prazo' },
  { k: 'tags', t: 'Tags' }, { k: 'notas', t: 'Anotações' }, { k: 'estado', t: 'Estado' }, { k: 'subtarefas', t: 'Subtarefas' },
  { k: 'criado', t: 'Criado em' }, { k: 'prop', t: 'Propriedade' }, { k: 'ignorar', t: 'Não importar' },
];
export const ORIGENS: Record<Origem, string> = { pipefy: 'Pipefy', jira: 'Jira', notion: 'Notion', trama: 'trama', planilha: 'Planilha' };

const sem = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NOMES: [Papel, string[]][] = [
  ['titulo', ['titulo', 'title', 'summary', 'name', 'nome', 'card', 'tarefa', 'assunto', 'task', 'task name', 'resumo']],
  ['fase', ['fase', 'fase atual', 'current phase', 'phase', 'status', 'etapa', 'stage', 'coluna', 'column']],
  ['pessoa', ['responsavel', 'responsaveis', 'assignee', 'assignees', 'owner', 'dono', 'assigned to', 'atribuido a', 'pessoa', 'pessoas']],
  ['prazo', ['prazo', 'due date', 'due', 'vencimento', 'data de vencimento', 'deadline', 'data limite', 'expected date']],
  ['tags', ['tags', 'tag', 'labels', 'label', 'etiquetas', 'etiqueta', 'rotulos']],
  ['notas', ['anotacoes', 'notas', 'notes', 'description', 'descricao', 'observacoes', 'comentario']],
  ['estado', ['estado']],
  ['subtarefas', ['subtarefas', 'checklist']],
  ['criado', ['criado em', 'created', 'created at', 'criado', 'data de criacao', 'created time']],
];
const IGNORAR = new Set(['dias na fase', 'issue id', 'parent id', 'sprint', 'updated', 'last updated', 'last edited time', 'atualizado em', 'resolution', 'resolved', 'watchers', 'votes', 'id']);

/** Adivinha de onde veio e o papel de cada coluna (pelo nome do cabeçalho e pelos valores). */
export function detectarMapa(cab: string[], linhas: string[][]): Mapa {
  const c = cab.map(sem);
  const origem: Origem = c.includes('titulo') && c.includes('fase') && c.includes('dias na fase') ? 'trama'
    : c.includes('issue key') || (c.includes('summary') && c.includes('issue type')) ? 'jira'
    : c.includes('fase atual') || c.includes('current phase') ? 'pipefy'
    : c[0] === 'name' || c.includes('created time') || c.includes('last edited time') ? 'notion' : 'planilha';
  const papeis: Papel[] = c.map(() => 'prop');
  const usado = new Set<Papel>();
  // primeiro os nomes exatos, na ordem de preferência; depois, sem título, a primeira coluna de texto
  for (const [papel, nomes] of NOMES) {
    for (const nome of nomes) {
      const i = c.findIndex((x, j) => x === nome && papeis[j] === 'prop');
      if (i < 0) continue;
      if (usado.has(papel) && papel !== 'pessoa' && papel !== 'tags') continue;
      papeis[i] = papel; usado.add(papel);
      // o Jira repete a coluna (Labels, Labels, Labels): todas viram o mesmo papel
      if (papel === 'pessoa' || papel === 'tags') c.forEach((x, j) => { if (x === nome) papeis[j] = papel; });
      if (papel !== 'pessoa' && papel !== 'tags') break;
    }
  }
  c.forEach((x, i) => { if (papeis[i] === 'prop' && (IGNORAR.has(x) || !x)) papeis[i] = 'ignorar'; });
  if (!usado.has('titulo')) { const i = papeis.findIndex((p, j) => p === 'prop' && linhas.some((l) => (l[j] ?? '').trim())); if (i >= 0) papeis[i] = 'titulo'; }
  const tipos = cab.map((_, i) => (papeis[i] === 'prop' ? tipoDaColuna(linhas.map((l) => l[i] ?? '')) : undefined));
  return { origem, papeis, tipos };
}

const MESES: Record<string, number> = { jan: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, ago: 8, sep: 9, set: 9, oct: 10, out: 10, nov: 11, dec: 12, dez: 12 };
const dd = (n: number) => String(n).padStart(2, '0');
const ok = (a: number, m: number, d: number) => (m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(a, m, 0)).getUTCDate() && a >= 1900 && a <= 2200 ? `${a}-${dd(m)}-${dd(d)}` : undefined);
const ano = (a: number) => (a < 100 ? 2000 + a : a);
/** Data em AAAA-MM-DD: 20/12/2026, 2026-12-20(T…), 20/Dec/26 10:00 AM (Jira), December 20, 2026 (Notion), 20 de dezembro de 2026. */
export function lerData(s0: string, ordem: 'dm' | 'md' = 'dm'): string | undefined {
  const s = s0.trim();
  if (!s) return undefined;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return ok(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/.exec(s);
  if (m) { const a = +m[1], b = +m[2]; const md = b > 12 ? true : a > 12 ? false : ordem === 'md'; return md ? ok(ano(+m[3]), a, b) : ok(ano(+m[3]), b, a); }
  m = /^(\d{1,2})[/ -]([A-Za-zç]{3})[a-zç]*[/ -](\d{2,4})\b/i.exec(s);
  if (m && MESES[sem(m[2]).slice(0, 3)]) return ok(ano(+m[3]), MESES[sem(m[2]).slice(0, 3)], +m[1]);
  m = /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/i.exec(s);
  if (m && MESES[sem(m[1]).slice(0, 3)]) return ok(+m[3], MESES[sem(m[1]).slice(0, 3)], +m[2]);
  m = /^(\d{1,2}) de ([a-zç]+) de (\d{4})/i.exec(s);
  if (m && MESES[sem(m[2]).slice(0, 3)]) return ok(+m[3], MESES[sem(m[2]).slice(0, 3)], +m[1]);
  return undefined;
}

/** Ordem dia/mês de uma coluna: mês primeiro só se algum valor tiver o segundo número acima de 12 e nenhum o primeiro. */
export function ordemDatas(valores: string[]): 'dm' | 'md' {
  let md = false;
  for (const v of valores) { const m = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/.exec(v); if (!m) continue; if (+m[1] > 12) return 'dm'; if (+m[2] > 12) md = true; }
  return md ? 'md' : 'dm';
}

/** Número de "R$ 1.234,56", "1,234.56", "12,5", "-3". */
export function lerNumero(s0: string): number | undefined {
  let s = s0.trim().replace(/^(R\$|US\$|\$|€)\s*/i, '').replace(/\s/g, '');
  if (!/^-?[\d.,]+$/.test(s) || !/\d/.test(s)) return undefined;
  const v = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (v > p) s = s.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else if (p > v && v >= 0) s = s.replace(/,/g, ''); // 1,234.56
  else if (p >= 0 && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 1.234 (milhar)
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}
const SIM = /^(sim|s|yes|y|true|verdadeiro|x|✓|checked|feito)$/i, NAO = /^(nao|não|n|no|false|falso|unchecked|)$/i;

/** Tipo de uma coluna pelos valores. */
export function tipoDaColuna(vals: string[]): PropTipo {
  const v = vals.map((x) => x.trim()).filter(Boolean);
  if (!v.length) return 'texto';
  if (v.every((x) => /^(R\$|US\$|\$|€)\s?-?[\d.,]+$/i.test(x))) return 'moeda';
  if (v.every((x) => lerNumero(x) != null)) return 'numero';
  if (v.every((x) => lerData(x))) return 'data';
  if (v.every((x) => SIM.test(x) || NAO.test(x)) && v.some((x) => SIM.test(x))) return 'caixa';
  if (v.every((x) => /^(https?:\/\/|mailto:)\S+$/i.test(x))) return 'url';
  const dif = new Set(v.map((x) => x.toLowerCase()));
  if (dif.size <= 12 && v.length >= 4 && dif.size <= Math.ceil(v.length * 0.5) && v.every((x) => x.length <= 40)) return 'selecao';
  return 'texto';
}

const FINAL = /^(done|feito|concluid[oa]s?|conclusao|finalizad[oa]s?|fechad[oa]|closed|resolved|resolvid[oa]|ganh[oa]|won|no ar|entregue|arquivad[oa]|perdid[oa]|lost|cancelad[oa]|cancelled|canceled)$/i;
const ESTADO: Record<string, PipeEstado> = { 'deu problema': 'problema', problema: 'problema', bloqueado: 'problema', blocked: 'problema', atencao: 'atencao', 'em risco': 'atencao', 'at risk': 'atencao' };

/** `semFase`: o arquivo não tinha coluna de fase (ao juntar, os cards vão para a fase de onde se importou). */
export type PipeImportado = { fases: { nome: string; final: boolean }[]; props: PipeProp[]; cards: { fase: number; card: PipeCardData }[]; total: number; cortados: number; semFase?: boolean };

/**
 * Monta o pipe: fases na ordem em que aparecem (sem coluna de fase, tudo em "Entrada"), colunas
 * que sobram viram propriedades. `pessoa` troca um nome por uma conta do trama (se houver).
 */
export function montarPipe(cab: string[], linhas: string[][], mapa: Mapa, pessoa: (nome: string) => string = (x) => x, agora = Date.now()): PipeImportado {
  const props: PipeProp[] = PROPS_BASE.map((p) => ({ ...p, ...(p.opcoes ? { opcoes: [] } : {}) }));
  const colProp = new Map<number, PipeProp>();
  mapa.papeis.forEach((p, i) => {
    if (p !== 'prop' || colProp.size >= LIMITE_PROPS) return;
    const nome = (cab[i] ?? '').trim().slice(0, 60) || `Coluna ${i + 1}`;
    const ja = props.find((x) => sem(x.nome) === sem(nome));
    if (ja) { colProp.set(i, ja); return; }
    const tipo = mapa.tipos[i] ?? 'texto';
    const pr: PipeProp = { id: novoId(), nome, tipo, ...(tipo === 'selecao' || tipo === 'tags' ? { opcoes: [] } : {}) };
    props.push(pr); colProp.set(i, pr);
  });
  const opcao = (p: PipeProp, t: string) => {
    p.opcoes = p.opcoes ?? [];
    let o = p.opcoes.find((x) => x.t.toLowerCase() === t.toLowerCase());
    if (!o) { o = { id: novoId(), t: t.slice(0, 60), cor: CORES_PIPE[(p.opcoes.length + 2) % CORES_PIPE.length] }; if (p.opcoes.length < 60) p.opcoes.push(o); else return undefined; }
    return o.id;
  };
  const tags = props.find((p) => p.id === 'tags')!;
  const fases: { nome: string; final: boolean }[] = [];
  const faseDe = (nome: string) => { const n = nome.trim().slice(0, 80) || 'Entrada'; let i = fases.findIndex((f) => sem(f.nome) === sem(n)); if (i < 0) { fases.push({ nome: n, final: FINAL.test(sem(n)) }); i = fases.length - 1; } return i; };
  const cards: PipeImportado['cards'] = [];
  const validas = linhas.filter((l) => l.some((c) => c.trim()));
  const ordemCol = cab.map((_, i) => ordemDatas(validas.map((l) => l[i] ?? '')));
  for (const l of validas.slice(0, LIMITE_CARDS)) {
    const vals: PipeCardData['vals'] = {};
    let titulo = '', fase = '', notas: string[] = [], estado: PipeEstado | undefined, check: { t: string; done: boolean }[] | undefined, criado: number | undefined;
    const quem: string[] = [], tg: string[] = [];
    mapa.papeis.forEach((papel, i) => {
      const v = (l[i] ?? '').trim();
      if (!v) return;
      if (papel === 'titulo') titulo = titulo ? `${titulo} ${v}` : v;
      else if (papel === 'fase') fase = v;
      else if (papel === 'pessoa') for (const n of v.split(/\s*[,;]\s*/)) { if (n && !quem.includes(pessoa(n))) quem.push(pessoa(n)); }
      else if (papel === 'prazo') { const d = lerData(v, ordemCol[i]); if (d) vals.prazo = d; else notas.push(`Prazo: ${v}`); }
      else if (papel === 'tags') for (const t of v.split(/\s*[,;|]\s*/)) { const id = t ? opcao(tags, t) : undefined; if (id && !tg.includes(id)) tg.push(id); }
      else if (papel === 'notas') notas.push(v);
      else if (papel === 'estado') estado = ESTADO[sem(v)];
      else if (papel === 'subtarefas') check = v.split(/\s*\|\s*/).map((x) => { const m = /^\[(x| )\]\s*(.*)$/i.exec(x); return m ? { t: m[2].trim(), done: m[1].toLowerCase() === 'x' } : { t: x.trim(), done: false }; }).filter((k) => k.t).slice(0, 100);
      else if (papel === 'criado') { const d = lerData(v, ordemCol[i]); if (d) criado = new Date(d + 'T12:00:00').getTime(); }
      else if (papel === 'prop') {
        const p = colProp.get(i);
        if (!p) return;
        if (p.tipo === 'numero' || p.tipo === 'moeda') { const n = lerNumero(v); if (n != null) vals[p.id] = n; else notas.push(`${p.nome}: ${v}`); }
        else if (p.tipo === 'data') { const d = lerData(v, ordemCol[i]); if (d) vals[p.id] = d; else notas.push(`${p.nome}: ${v}`); }
        else if (p.tipo === 'caixa') vals[p.id] = SIM.test(v);
        else if (p.tipo === 'selecao') { const id = opcao(p, v); if (id) vals[p.id] = id; }
        else if (p.tipo === 'pessoa') { for (const n of v.split(/\s*[,;]\s*/)) { if (n && !quem.includes(pessoa(n))) quem.push(pessoa(n)); } }
        else if (p.tipo === 'tags') {
          const lista = p.id === 'tags' ? tg : ((vals[p.id] as string[] | undefined) ?? []);
          for (const t of v.split(/\s*[,;|]\s*/)) { const id = t ? opcao(p, t) : undefined; if (id && !lista.includes(id)) lista.push(id); }
          if (p.id !== 'tags') vals[p.id] = lista.slice(0, 30);
        }
        else vals[p.id] = v.slice(0, 2000);
      }
    });
    if (quem.length) vals.quem = quem.slice(0, 30);
    if (tg.length) vals.tags = tg.slice(0, 30);
    const card = novoCard(titulo || 'Card sem título', agora, { vals });
    if (notas.length) card.notas = notas.join('\n').slice(0, 8000);
    if (estado) card.estado = estado;
    if (check?.length) card.check = check;
    if (criado && criado <= agora) card.criado = criado;
    cards.push({ fase: faseDe(fase), card });
  }
  if (!fases.length) fases.push({ nome: 'Entrada', final: false });
  // fases de conclusão (Done, Ganho, Perdido) vão para o fim; as outras ficam na ordem em que apareceram
  const ordem = fases.map((f, i) => ({ f, i })).sort((a, b) => Number(a.f.final) - Number(b.f.final) || a.i - b.i);
  const novoIdx = new Map(ordem.map((o, j) => [o.i, j]));
  for (const k of cards) k.fase = novoIdx.get(k.fase)!;
  fases.splice(0, fases.length, ...ordem.map((o) => o.f));
  // propriedade de tags sem nenhuma tag e sem coluna: fica (é do pipe), mas as vazias criadas pela planilha saem
  return { ...(mapa.papeis.includes('fase') ? {} : { semFase: true }), fases, props: props.filter((p) => PROPS_BASE.some((b) => b.id === p.id) || [...colProp.values()].includes(p)), cards, total: validas.length, cortados: Math.max(0, validas.length - LIMITE_CARDS) };
}

/**
 * Juntar num pipe que já existe: propriedades de mesmo nome viram a mesma (opções também);
 * as novas entram no pipe. Os valores dos cards passam a apontar para os ids do pipe.
 */
export function juntarNoPipe(existentes: PipeProp[], imp: PipeImportado): { props: PipeProp[]; cards: PipeImportado['cards'] } {
  const props = existentes.map((p) => ({ ...p, ...(p.opcoes ? { opcoes: [...p.opcoes] } : {}) }));
  const idDe = new Map<string, string>(), opDe = new Map<string, string>(), paraTexto = new Set<string>();
  for (const p of imp.props) {
    const ja = props.find((x) => x.id === p.id || sem(x.nome) === sem(p.nome));
    if (!ja) { props.push(p); idDe.set(p.id, p.id); continue; }
    idDe.set(p.id, ja.id);
    if (ja.tipo !== p.tipo && !(ja.tipo === 'moeda' && p.tipo === 'numero') && !(ja.tipo === 'numero' && p.tipo === 'moeda')) { idDe.set(p.id, ja.tipo === 'texto' ? ja.id : ''); paraTexto.add(p.id); continue; }
    for (const o of p.opcoes ?? []) {
      if (!ja.opcoes) continue;
      const igual = ja.opcoes.find((q) => q.t.toLowerCase() === o.t.toLowerCase());
      if (igual) opDe.set(o.id, igual.id); else { ja.opcoes.push(o); opDe.set(o.id, o.id); }
    }
  }
  const cards = imp.cards.map(({ fase, card }) => {
    const vals: PipeCardData['vals'] = {};
    const sobra: string[] = [];
    for (const [k, v] of Object.entries(card.vals ?? {})) {
      const id = idDe.get(k) ?? k;
      const p = imp.props.find((x) => x.id === k);
      const txt = (x: unknown) => p?.tipo === 'pessoa' ? String(x) : (p?.opcoes?.find((o) => o.id === x)?.t ?? String(x));
      if (paraTexto.has(k)) {
        const t = Array.isArray(v) ? v.map(txt).join(', ') : typeof v === 'boolean' ? (v ? 'sim' : 'não') : v == null ? '' : txt(v);
        if (!t) continue;
        if (id) vals[id] = t; else sobra.push(`${p?.nome ?? k}: ${t}`);
        continue;
      }
      if (!id) { sobra.push(`${p?.nome ?? k}: ${Array.isArray(v) ? v.map(txt).join(', ') : v}`); continue; }
      const alvo = props.find((x) => x.id === id);
      vals[id] = Array.isArray(v) ? v.map((x) => opDe.get(x) ?? x) : typeof v === 'string' && opDe.has(v) ? opDe.get(v)! : alvo?.tipo === 'texto' && typeof v !== 'string' && v != null ? String(v) : v;
    }
    return { fase, card: { ...card, vals, ...(sobra.length ? { notas: [card.notas, ...sobra].filter(Boolean).join('\n') } : {}) } };
  });
  return { props, cards };
}

/** Tabela do Notion (conexão do trama, só leitura) no mesmo formato da planilha. */
export function tabelaDoNotion(t: { props: { name: string; type: string }[]; rows: { cells: Record<string, string> }[] }): { cab: string[]; linhas: string[][]; mapa: Mapa } {
  const cab = t.props.map((p) => p.name);
  const linhas = t.rows.map((r) => cab.map((c) => r.cells[c] ?? ''));
  const mapa = detectarMapa(cab, linhas);
  mapa.origem = 'notion';
  // pelo tipo do Notion, que é mais certo que o nome
  t.props.forEach((p, i) => {
    const papel: Papel | undefined = p.type === 'title' ? 'titulo' : p.type === 'status' && !mapa.papeis.includes('fase') ? 'fase' : p.type === 'people' ? 'pessoa' : p.type === 'multi_select' && !mapa.papeis.includes('tags') ? 'tags' : undefined;
    if (papel) { if (papel === 'titulo') mapa.papeis.forEach((x, j) => { if (x === 'titulo' && j !== i) mapa.papeis[j] = 'prop'; }); mapa.papeis[i] = papel; mapa.tipos[i] = undefined; }
    else if (mapa.papeis[i] === 'prop') mapa.tipos[i] = p.type === 'number' ? 'numero' : p.type === 'date' ? 'data' : p.type === 'checkbox' ? 'caixa' : p.type === 'url' || p.type === 'email' ? 'url' : p.type === 'select' ? 'selecao' : mapa.tipos[i];
  });
  mapa.tipos = mapa.tipos.map((t0, i) => (mapa.papeis[i] === 'prop' ? t0 ?? 'texto' : undefined));
  return { cab, linhas, mapa };
}
