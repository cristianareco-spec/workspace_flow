/**
 * Por dentro (0.43): o que a tela conta do que o leitor achou no código (electron/sistema.cjs). Só regras puras.
 *
 * O sistema é lido como um caminho, da esquerda para a direita: onde começa (telas e horários), quem faz (APIs e ações) e onde
 * o dado fica ou para quem ele vai (tabelas, arquivos e serviços de fora). Toda frase daqui tem prova no código. O que não dá
 * para saber é dito assim, e nunca vira alarme: a tela diz "não achei", não "está errado".
 */
export type TipoPeca = 'tela' | 'moldura' | 'acao' | 'api' | 'tarefa' | 'rotina' | 'tabela' | 'armazem' | 'externo' | 'modulo';
export type TipoFio = 'abre' | 'chama' | 'le' | 'grava' | 'usa' | 'avisa' | 'aponta';
export type Lugar = { arquivo: string; linha: number };
export type Prova = Lugar & { trecho: string; via?: Lugar[] };
export type Gatilho = { t: 'abrir' | 'clicar' | 'enviar' | 'mudar'; x?: string };
export type Peca = {
  id: string; tipo: TipoPeca; nome: string; arquivo?: string; linha?: number; rota?: string; canal?: boolean; procedimento?: 'query' | 'mutation' | 'subscription'; funcao?: boolean;
  /** Tela achada só pela pasta, ou tela de app de celular: `rota` é um nome tirado do código, e não um endereço que abre. */ suposta?: boolean;
  /** Onde a conferência de login (ou o segredo do webhook) acontece. */ guarda?: Prova & { jeito: string };
  campos?: { nome: string }[]; /** Regras de acesso do Supabase ligadas. */ rls?: boolean; regras?: number; env?: string[]; hora?: string; arquivos?: number;
};
export type Fio = { de: string; para: string; tipo: TipoFio; provas: Prova[]; gatilho?: Gatilho; gatilhos?: Gatilho[]; selo: 'certo' | 'suposicao'; /** Está em quase todas as telas (menu). */ comum?: boolean };
export type Lacuna = Prova & { tipo: 'endereco' | 'sem-destino' | 'tabela'; endereco?: string; metodo?: boolean; base?: boolean; tela?: boolean; /** Quem faz a chamada sem destino, e em que momento. */ quem?: { id: string; gatilhos?: Gatilho[] }[] };
/** Uma chamada que perdeu o destino desde a comparação, ou que nasceu sem ele. */
export type SemDestino = { de: string; /** A peça que saiu. Sem ela, o endereço nunca existiu neste projeto. */ para?: string; /** Esta tela não fazia esta chamada antes. */ nova?: boolean; endereco: string; tela?: boolean; prova: Prova; gatilhos?: Gatilho[] };
export type Sistema = { modo: 'sistema' | 'pastas'; pecas: Peca[]; fios: Fio[]; lacunas: Lacuna[]; /** O começo do endereço das telas, num projeto servido em /loja/ (electron/sistema/comeco.cjs). Falta quando é na raiz. */ comeco?: string };
export type Commit = { sha: string; quando: number; titulo: string };
export type Mudou = {
  desde: string; arquivos: number; antigas: Peca[]; fios: { entrou: Fio[]; saiu: Fio[] }; semDestino: SemDestino[];
  pecas: { entrou: string[]; saiu: string[]; mudou: { id: string; guarda?: 'entrou' | 'saiu'; rls?: 'entrou' | 'saiu'; /** Onde a tabela (ou a função do banco) é criada. */ definicao?: 'entrou' | 'saiu'; campos?: { entrou: string[]; saiu: string[] } }[] };
};
export type Leitura = { sistema: Sistema; arquivos: number; cortado: boolean; ms: number; quando: number; /** Só muda quando o código lido ou uma folha de estilo muda (electron/sistema/leitor.cjs). O projeto de exemplo não tem. */ assinatura?: string; git: { ramo: string; commits: Commit[]; base: string | null } | null; mudou: Mudou | null };
export type Andamento = { fase: 'lendo' | 'ligando' | 'comparando'; feito: number; total: number };

/* ---------- Índice ---------- */
export type Indice = { s: Sistema; peca: Map<string, Peca>; sai: Map<string, Fio[]>; chega: Map<string, Fio[]> };
export function indice(s: Sistema): Indice {
  const ix: Indice = { s, peca: new Map(s.pecas.map((p) => [p.id, p])), sai: new Map(), chega: new Map() };
  const poe = (m: Map<string, Fio[]>, k: string, f: Fio) => { const l = m.get(k); if (l) l.push(f); else m.set(k, [f]); };
  for (const f of s.fios) if (ix.peca.has(f.de) && ix.peca.has(f.para)) { poe(ix.sai, f.de, f); poe(ix.chega, f.para, f); }
  return ix;
}
export const chaveDoFio = (f: Pick<Fio, 'de' | 'tipo' | 'para'>) => `${f.de}|${f.tipo}|${f.para}`;
const gatilhosDe = (f: Fio): (Gatilho | undefined)[] => f.gatilhos ?? [f.gatilho];

/* ---------- Palavras ---------- */
export const TIPO: Record<TipoPeca, [um: string, varios: string]> = {
  tela: ['tela', 'telas'], moldura: ['moldura das telas', 'molduras das telas'], acao: ['ação do servidor', 'ações do servidor'], api: ['API', 'APIs'], tarefa: ['tarefa com hora marcada', 'tarefas com hora marcada'],
  rotina: ['função do banco', 'funções do banco'], tabela: ['tabela', 'tabelas'], armazem: ['lugar de guardar arquivos', 'lugares de guardar arquivos'], externo: ['serviço de fora', 'serviços de fora'], modulo: ['parte do código', 'partes do código'],
};
export const conta = (n: number, [um, varios]: [string, string]) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
export const VERBO: Record<TipoFio, string> = { abre: 'abre', chama: 'chama', le: 'lê', grava: 'grava em', usa: 'usa', avisa: 'avisa', aponta: 'está ligada a' };
const VERBOS: Record<TipoFio, string> = { abre: 'abrem', chama: 'chamam', le: 'leem', grava: 'gravam em', usa: 'usam', avisa: 'avisam', aponta: 'estão ligadas a' };
/** O que a ligação fazia, quando ela é de antes. */
export const ERA: Record<TipoFio, string> = { abre: 'abria', chama: 'chamava', le: 'lia', grava: 'gravava em', usa: 'usava', avisa: 'avisava', aponta: 'estava ligada a' };
const NAO: Record<TipoFio, string> = { abre: 'não abre mais', chama: 'não chama mais', le: 'não lê mais', grava: 'não grava mais em', usa: 'não usa mais', avisa: 'não avisa mais', aponta: 'não está mais ligada a' };
/** "a, b e c". */
export const lista = (l: string[], max = 99) => { const v = l.length > max ? [...l.slice(0, max), `mais ${l.length - max}`] : l; return v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} e ${v[v.length - 1]}`; };
export function dizGatilho(g?: Gatilho): string {
  if (!g) return 'Não deu para saber quando';
  const x = g.x ? `“${g.x}”` : '';
  return g.t === 'abrir' ? 'Ao abrir' : g.t === 'clicar' ? (x ? `Ao clicar em ${x}` : 'Ao clicar') : g.t === 'enviar' ? (x ? `Ao enviar ${x}` : 'Ao enviar o formulário') : x ? `Ao mudar ${x}` : 'Ao mudar um campo';
}
/** O que tem nome de código aparece com letra de código. */
export const deCodigo = (t: TipoPeca) => t === 'api' || t === 'tabela' || t === 'acao' || t === 'rotina' || t === 'modulo';
/** O nome como aparece no mapa: o método separado do endereço. */
export function rotulo(p: Peca): { metodo?: string; nome: string; mono: boolean } {
  if (p.tipo === 'api') {
    const m = /^([A-Z]+) (\/.*)$/.exec(p.nome);
    if (m) return { metodo: m[1] === 'TODOS' ? 'TODOS' : m[1], nome: m[2], mono: true };
    return { metodo: p.procedimento === 'mutation' ? 'GRAVA' : p.procedimento === 'query' ? 'LÊ' : p.canal ? 'CANAL' : p.funcao ? 'FUNÇÃO' : undefined, nome: p.nome, mono: true };
  }
  return { nome: p.nome, mono: deCodigo(p.tipo) };
}

/* ---------- Colunas do mapa ---------- */
export const coluna = (p: Peca): 0 | 1 | 2 => (p.tipo === 'tela' || p.tipo === 'moldura' || p.tipo === 'tarefa' ? 0 : p.tipo === 'tabela' || p.tipo === 'armazem' || p.tipo === 'externo' ? 2 : 1);
const SECOES: [TipoPeca[], string][][] = [
  [[['tela', 'moldura'], 'Telas'], [['tarefa'], 'Com hora marcada']],
  [[['acao'], 'Ações do servidor'], [['api'], 'APIs'], [['rotina'], 'Funções do banco']],
  [[['tabela'], 'Tabelas'], [['armazem'], 'Arquivos e memória'], [['externo'], 'Serviços de fora']],
];

/** Os pedaços do nome que dizem a área: /api/v1/pedidos/:id → pedidos; accounts:disconnect → accounts; post.create → post. */
function pedacosDaArea(p: Peca): string[] {
  if (p.rota) return p.rota.split('/').filter((x) => x && !/^(?:api|rest|v\d+)$/i.test(x));
  if (p.tipo === 'acao') return (p.arquivo ?? p.nome).split('/').filter((x) => !/^(?:src|app|lib|actions?)$/.test(x)).map((x) => x.replace(/\.[cm]?[jt]sx?$/, ''));
  return p.nome.split(/[:./]/).filter(Boolean);
}
export type Grupo = { nome: string; ids: string[] };
/** Junta por área quando são muitas. Divide a maior área enquanto isso ajudar a ler, e devolve grupos de um só como peça solta. */
export function agrupar(pecas: Peca[], alvo = 14): Grupo[] {
  type No = { nome: string[]; l: { p: Peca; r: string[] }[] };
  const abre = (n: No): No[] => {
    const m = new Map<string, No>();
    for (const x of n.l) { const c = x.r[0] && !/^[:*[{]/.test(x.r[0]) ? x.r[0] : ''; const k = c ? [...n.nome, c] : n.nome; const g = m.get(k.join('/')); const y = { p: x.p, r: c ? x.r.slice(1) : [] }; if (g) g.l.push(y); else m.set(k.join('/'), { nome: k, l: [y] }); }
    return [...m.values()];
  };
  let gs = abre({ nome: [], l: pecas.map((p) => ({ p, r: pedacosDaArea(p) })) });
  for (let v = 0; v < 40 && gs.length < alvo; v++) {
    const maior = gs.filter((g) => g.l.length > 5 && g.l.some((x) => x.r.length > 1)).sort((a, b) => b.l.length - a.l.length)[0];
    if (!maior || (maior.l.length < pecas.length * 0.2 && gs.length > 5)) break;
    const f = abre(maior);
    if (f.length < 2 && f[0].nome.length === maior.nome.length) break;
    if (f.length + gs.length - 1 > alvo * 1.6) break;
    gs = gs.flatMap((g) => (g === maior ? f : [g]));
  }
  return gs.map((g) => ({ nome: g.nome.join('/') || 'geral', ids: g.l.map((x) => x.p.id) })).sort((a, b) => a.nome.localeCompare(b.nome));
}

export type Linha = { id: string; k: 'titulo' | 'peca' | 'grupo' | 'cena'; nome: string; n?: number; peca?: Peca; /** As peças que esta linha representa. */ ids: string[]; aberto?: boolean; dentro?: boolean; /** Em que momento a tela faz isso, quando é ela que leva até a peça em foco. */ nota?: string };
/** Uma ligação entre duas linhas do mapa (junta as que têm as mesmas pontas). */
export type Traco = { id: string; de: string; para: string; le: boolean; grava: boolean; certo: boolean; fios: Fio[] };
export type Mapa = { colunas: Linha[][]; tracos: Traco[] };
/** O que uma linha do mapa faz com a outra. */
export const verboDoTraco = (t: Traco, foi?: boolean): string => (t.le && t.grava ? (foi ? 'lia e gravava' : 'lê e grava') : (foi ? ERA : VERBO)[t.grava ? 'grava' : t.le ? 'le' : t.fios[0].tipo]);
const NO_MAPA = new Set<TipoFio>(['chama', 'le', 'grava', 'usa', 'avisa']);
/** Muitas APIs viram grupos; até aqui, todas aparecem. */
export const CABEM = 18;
/** Até aqui, os momentos da tela em foco aparecem como linhas; com mais que isso, escolhe-se um na ficha. */
export const CABEM_CENAS = 12;
/** O que está em foco no mapa: uma peça ou um momento só de uma tela. */
export type Foco = { id: string; cena?: string };

/** Peça que só existe para guardar preferência no navegador ou arquivo no computador: ajuda a entender, mas não é o assunto. */
const miudo = (id: string) => id === 'armazem:navegador' || id === 'armazem:disco';

/**
 * As colunas e as ligações. Com `so`, mostra só essas peças (o caminho de uma peça), sem juntar em grupos enquanto couber.
 * Com `foco`, a tela aberta mostra cada momento dela numa linha, e os fios saem do momento certo.
 * A ordem de cada coluna segue a anterior, para os fios cruzarem o mínimo.
 */
export function mapa(ix: Indice, { abertos = new Set<string>(), so, foco }: { abertos?: Set<string>; so?: Set<string>; foco?: Foco } = {}): Mapa {
  if (ix.s.modo === 'pastas') return mapaDePastas(ix, so);
  const alvo = foco && ix.peca.get(foco.id), daTela = alvo && coluna(alvo) === 0 ? cenas(ix, alvo.id).filter((c) => !foco!.cena || c.id === foco!.cena) : [], momentos = daTela.length <= CABEM_CENAS && daTela.some((c) => c.gatilho) ? daTela : [];
  // Foco numa API ou numa tabela: a tela que leva até ela diz em que momento.
  const momento = (p: Peca) => { if (!alvo || coluna(alvo) === 0 || coluna(p) !== 0) return undefined; const g = (ix.sai.get(p.id) ?? []).filter((f) => NO_MAPA.has(f.tipo) && (!so || so.has(f.para))).flatMap(gatilhosDe).filter((x): x is Gatilho => !!x), l = [...new Set(g.map(dizGatilho))]; return l.length ? (l.length > 2 ? `${l[0]} e em mais ${l.length - 1} momentos` : lista(l.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x)))) : undefined; };
  // Com poucas peças à vista sobra lugar para dizer onde cada uma está no código.
  const poucas = !!alvo && !!so && so.size <= 16, nota = (p: Peca) => momento(p) ?? (poucas && p.arquivo ? `${p.arquivo.split('/').pop()}:${p.linha ?? 1}` : undefined);
  const colunas: Linha[][] = [[], [], []], onde = new Map<string, string>(), altura = new Map<string, number>(), doMomento = new Map<Fio, number[]>();
  const visivel = (p: Peca) => !so || so.has(p.id);
  const peso = (id: string, vindo: 0 | 1) => { const v = [...(ix.chega.get(id) ?? []), ...(ix.sai.get(id) ?? [])].filter((f) => NO_MAPA.has(f.tipo)).flatMap((f) => doMomento.get(f) ?? [altura.get(f.para === id ? f.de : f.para)]).filter((y): y is number => y !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : vindo ? 1e6 : 1e7; };
  for (const c of [0, 1, 2] as const) {
    const col = colunas[c];
    for (const [tipos, titulo] of SECOES[c]) {
      const ps = ix.s.pecas.filter((p) => tipos.includes(p.tipo) && visivel(p) && (p.tipo !== 'moldura' || so || (ix.sai.get(p.id)?.length ?? 0) > 0));
      if (!ps.length) continue;
      // O que fica em volta das telas aparece na coluna, mas não é uma tela.
      col.push({ id: `titulo:${titulo}`, k: 'titulo', nome: titulo, n: ps.filter((p) => p.tipo !== 'moldura').length, ids: [] });
      const poePeca = (p: Peca, dentro?: boolean) => { onde.set(p.id, p.id); altura.set(p.id, col.length); const n = nota(p); col.push({ id: p.id, k: 'peca', nome: rotulo(p).nome, peca: p, ids: [p.id], dentro, ...(n ? { nota: n } : {}) }); if (p.id === alvo?.id) for (const m of momentos) { for (const x of m.passos) doMomento.set(x.fio, [...(doMomento.get(x.fio) ?? []), col.length]); col.push({ id: `cena:${m.id}`, k: 'cena', nome: dizGatilho(m.gatilho), ids: [p.id], dentro: true }); } };
      if (c === 0) { [...ps].sort((a, b) => Number(b.rota === '/') - Number(a.rota === '/') || (a.rota ?? a.nome).localeCompare(b.rota ?? b.nome)).forEach((p) => poePeca(p)); continue; }
      if (ps.length <= CABEM || c === 2) { const y = new Map(ps.map((p) => [p.id, miudo(p.id) ? 1e8 : peso(p.id, 0)])); [...ps].sort((a, b) => y.get(a.id)! - y.get(b.id)! || a.nome.localeCompare(b.nome)).forEach((p) => poePeca(p)); continue; }
      const gs = agrupar(ps), y = new Map(gs.map((g) => [g, g.ids.reduce((s, id) => s + Math.min(1e6, peso(id, 1)), 0) / g.ids.length]));
      for (const g of [...gs].sort((a, b) => y.get(a)! - y.get(b)! || a.nome.localeCompare(b.nome))) {
        if (g.ids.length === 1) { poePeca(ix.peca.get(g.ids[0])!); continue; }
        const id = `grupo:${g.nome}`, aberto = abertos.has(id);
        for (const i of g.ids) { onde.set(i, id); altura.set(i, col.length); }
        col.push({ id, k: 'grupo', nome: g.nome, n: g.ids.length, ids: g.ids, aberto });
        if (aberto) for (const i of g.ids) poePeca(ix.peca.get(i)!, true);
      }
    }
  }
  const saem = foco && daTela.length ? (f: Fio) => (f.de !== foco.id ? undefined : daTela.filter((c) => c.passos.some((x) => x.fio === f)).map((c) => (momentos.length ? `cena:${c.id}` : foco.id))) : undefined;
  return { colunas: colunas.filter((c) => c.length), tracos: tracos(ix, onde, saem) };
}
/** `saem`: de que linhas um fio da tela em foco parte (uma por momento). */
function tracos(ix: Indice, onde: Map<string, string>, saem?: (f: Fio) => string[] | undefined): Traco[] {
  const m = new Map<string, Traco>();
  for (const f of ix.s.fios) {
    const onde1 = onde.get(f.de), para = onde.get(f.para);
    if (!onde1 || !para || !(NO_MAPA.has(f.tipo) || ix.s.modo === 'pastas')) continue;
    for (const de of new Set(saem?.(f) ?? [onde1])) {
      if (de === para) continue;
      const k = `${de}>${para}`, t = m.get(k) ?? { id: k, de, para, le: false, grava: false, certo: false, fios: [] };
      t.fios.push(f); if (f.tipo === 'le') t.le = true; if (f.tipo === 'grava') t.grava = true; if (f.selo === 'certo') t.certo = true;
      m.set(k, t);
    }
  }
  return [...m.values()];
}
/** Biblioteca ou ferramenta: as pastas em ordem, de quem usa para quem é usado. */
function mapaDePastas(ix: Indice, so?: Set<string>): Mapa {
  const ps = ix.s.pecas.filter((p) => p.tipo === 'modulo' && (!so || so.has(p.id))), nota = new Map(ps.map((p) => { const s = ix.sai.get(p.id)?.length ?? 0, c = ix.chega.get(p.id)?.length ?? 0; return [p.id, s + c ? c / (s + c) : 0.5]; }));
  const colunas: Linha[][] = [[], [], []], onde = new Map<string, string>(), t = ['Começam', 'No meio', 'Base de tudo'];
  for (const p of [...ps].sort((a, b) => nota.get(a.id)! - nota.get(b.id)! || a.nome.localeCompare(b.nome))) {
    const c = nota.get(p.id)! < 0.34 ? 0 : nota.get(p.id)! > 0.66 ? 2 : 1;
    if (!colunas[c].length) colunas[c].push({ id: `titulo:${t[c]}`, k: 'titulo', nome: t[c], n: 0, ids: [] });
    colunas[c][0].n!++; onde.set(p.id, p.id); colunas[c].push({ id: p.id, k: 'peca', nome: p.nome, peca: p, ids: [p.id] });
  }
  return { colunas: colunas.filter((c) => c.length), tracos: tracos(ix, onde) };
}

/* ---------- O caminho de uma peça ---------- */
/** Tudo o que está no caminho de uma peça: quem chega nela e aonde ela leva, até a tela e até o dado. Com `cena`, só o que aquele momento da tela dispara. */
export function caminho(ix: Indice, id: string, cena?: string): { pecas: Set<string>; fios: Set<Fio> } {
  const pecas = new Set([id]), fios = new Set<Fio>(), eu = ix.peca.get(id), um = cena === undefined ? undefined : cenas(ix, id).find((c) => c.id === cena), so = um && new Set(um.passos.map((p) => p.fio));
  if (!eu) return { pecas, fios };
  const anda = (de: string, m: Map<string, Fio[]>, ponta: 'de' | 'para', n: number, vistos: Set<string>) => {
    for (const f of m.get(de) ?? []) {
      if (!NO_MAPA.has(f.tipo) || (n === 0 && so && !so.has(f))) continue;
      fios.add(f); pecas.add(f[ponta]);
      // Da tabela para a frente (gatilho do banco) e de volta de quem chama; nunca dá a volta por outra tela.
      if (n < 6 && !vistos.has(f[ponta])) { vistos.add(f[ponta]); if (ix.s.modo === 'sistema') anda(f[ponta], m, ponta, n + 1, vistos); }
    }
  };
  anda(id, ix.sai, 'para', 0, new Set([id])); anda(id, ix.chega, 'de', 0, new Set([id]));
  return { pecas, fios };
}

export type Fim = { alvo: Peca; tipo: TipoFio; fio: Fio; /** De quem parte o último trecho. */ de: Peca; rota: Fio[] };
/** Aonde uma peça chega de verdade: o que ela lê, grava ou usa, direto ou pelas APIs que chama. */
export function chegaEm(ix: Indice, id: string): Fim[] {
  const out: Fim[] = [], vistos = new Set([id]), fila: { id: string; rota: Fio[] }[] = [{ id, rota: [] }], ja = new Set<string>();
  for (let i = 0; i < fila.length && fila[i].rota.length < 5; i++) for (const f of ix.sai.get(fila[i].id) ?? []) {
    const rota = [...fila[i].rota, f];
    if (f.tipo === 'chama') { if (!vistos.has(f.para)) { vistos.add(f.para); fila.push({ id: f.para, rota }); } }
    else if (f.tipo === 'le' || f.tipo === 'grava' || f.tipo === 'usa') { const k = `${f.tipo}|${f.para}`; if (!ja.has(k)) { ja.add(k); out.push({ alvo: ix.peca.get(f.para)!, tipo: f.tipo, fio: f, de: ix.peca.get(f.de)!, rota }); } }
  }
  return out;
}

export type Passo = { fio: Fio; alvo: Peca; /** O que acontece depois de chamar (só para API, ação e função do banco). */ depois: Fio[] };
export type Cena = { id: string; gatilho?: Gatilho; passos: Passo[] };
const ORDEM_G = { abrir: 0, enviar: 1, clicar: 2, mudar: 3 }, ORDEM_F: Record<TipoFio, number> = { chama: 0, le: 1, grava: 2, usa: 3, avisa: 4, abre: 5, aponta: 6 };
const porTipo = (a: Fio, b: Fio) => ORDEM_F[a.tipo] - ORDEM_F[b.tipo] || a.para.localeCompare(b.para);
/** O que uma tela faz, na ordem em que a pessoa vive: ao abrir, ao enviar, em cada botão. */
export function cenas(ix: Indice, id: string): Cena[] {
  const m = new Map<string, Cena>();
  for (const f of ix.sai.get(id) ?? []) {
    if (!NO_MAPA.has(f.tipo)) continue;
    for (const g of gatilhosDe(f)) {
      const k = g ? `${g.t}|${g.x ?? ''}` : '', c = m.get(k) ?? { id: k, gatilho: g, passos: [] };
      c.passos.push({ fio: f, alvo: ix.peca.get(f.para)!, depois: f.tipo === 'chama' ? (ix.sai.get(f.para) ?? []).filter((x) => NO_MAPA.has(x.tipo)).sort(porTipo) : [] });
      m.set(k, c);
    }
  }
  for (const c of m.values()) c.passos.sort((a, b) => Number(miudo(a.alvo.id)) - Number(miudo(b.alvo.id)) || porTipo(a.fio, b.fio));
  const n = (c: Cena) => (c.gatilho ? ORDEM_G[c.gatilho.t] + (c.gatilho.x ? 0 : 0.5) : 9);
  return [...m.values()].sort((a, b) => n(a) - n(b) || (a.gatilho?.x ?? '').localeCompare(b.gatilho?.x ?? ''));
}

export type Uso = { peca: Peca; fio: Fio; tipo: TipoFio; gatilhos: Gatilho[]; /** A API por onde a tela chega. */ por?: Peca };
/** Quem mexe numa peça: direto, e as telas que chegam nela por uma API. */
export function quemUsa(ix: Indice, id: string): { direto: Uso[]; telas: Uso[] } {
  const uso = (f: Fio, por?: Fio): Uso => ({ peca: ix.peca.get(f.de)!, fio: f, tipo: (por ?? f).tipo, gatilhos: gatilhosDe(f).filter((g): g is Gatilho => !!g), ...(por ? { por: ix.peca.get(por.de) } : {}) });
  const l = (ix.chega.get(id) ?? []).filter((f) => NO_MAPA.has(f.tipo)), telas: Uso[] = [], vistos = new Set<string>();
  const poe = (u: Uso) => { const k = `${u.peca.id}|${u.tipo}|${u.por?.id ?? ''}`; if (!vistos.has(k)) { vistos.add(k); telas.push(u); } };
  for (const f of l) {
    if (coluna(ix.peca.get(f.de)!) === 0) { poe(uso(f)); continue; }
    const fila = [f.de], ja = new Set(fila);
    for (let i = 0; i < fila.length && i < 200; i++) for (const c of ix.chega.get(fila[i]) ?? []) if (c.tipo === 'chama') { if (coluna(ix.peca.get(c.de)!) === 0) poe(uso(c, f)); else if (!ja.has(c.de)) { ja.add(c.de); fila.push(c.de); } }
  }
  return { direto: l.map((f) => uso(f)).sort((a, b) => ORDEM_F[a.tipo] - ORDEM_F[b.tipo] || a.peca.nome.localeCompare(b.peca.nome)), telas };
}

/* ---------- Passo a passo ---------- */
export type Token = string | { id: string; nome: string; tipo: TipoPeca; /** Não está no projeto agora: é só o nome, e não um lugar para onde ir. */ fora?: true };
export type Parada = { de: string; para: string; fio: Fio; texto: Token[]; prova: Prova; /** O momento da tela em que isso acontece. */ cena?: string };
const ficha = (p: Peca): Token => ({ id: p.id, nome: p.nome, tipo: p.tipo });
const artigo = (p: Peca) => (p.tipo === 'tela' ? 'a tela ' : p.tipo === 'tabela' ? 'a tabela ' : p.tipo === 'moldura' ? 'a moldura ' : '');
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Uma frase por salto, com a linha do código que prova. */
export function paradas(ix: Indice, id: string, cena?: Cena): Parada[] {
  const eu = ix.peca.get(id), out: Parada[] = [], ja = new Set<string>();
  if (!eu) return out;
  let momento: string | undefined;
  const poe = (f: Fio, g?: Gatilho) => {
    const k = `${chaveDoFio(f)}|${g?.t ?? ''}|${g?.x ?? ''}`; if (ja.has(k)) return; ja.add(k);
    const de = ix.peca.get(f.de)!, para = ix.peca.get(f.para)!, quem = artigo(de), talvez = f.selo === 'suposicao' ? 'pelo que dá para ver, ' : '';
    const inicio = g ? `${dizGatilho(g)}, ${talvez}${quem}` : maiuscula(`${talvez}${quem}`);
    out.push({ de: f.de, para: f.para, fio: f, prova: f.provas[0], texto: [inicio, ficha(de), ` ${VERBO[f.tipo]} `, ficha(para), '.'], ...(momento !== undefined ? { cena: momento } : {}) });
  };
  const depois = (p: string, n = 0) => { for (const f of [...(ix.sai.get(p) ?? [])].filter((x) => NO_MAPA.has(x.tipo)).sort(porTipo)) { const tinha = ja.has(`${chaveDoFio(f)}||`); poe(f); if (!tinha && f.tipo === 'chama' && n < 3) depois(f.para, n + 1); } };
  if (coluna(eu) === 0) { for (const c of cena ? [cena] : cenas(ix, id)) for (const p of c.passos) { momento = c.id; poe(p.fio, c.gatilho); if (p.fio.tipo === 'chama') depois(p.alvo.id); } }
  else {
    const { direto } = quemUsa(ix, id);
    for (const u of direto) { if (coluna(u.peca) !== 0) for (const c of (ix.chega.get(u.peca.id) ?? []).filter((f) => f.tipo === 'chama').slice(0, 3)) poe(c, gatilhosDe(c)[0]); poe(u.fio, coluna(u.peca) === 0 ? u.gatilhos[0] : undefined); }
    depois(id);
  }
  return out;
}
export const semFichas = (l: Token[]) => l.map((t) => (typeof t === 'string' ? t : t.nome)).join('').replace(/^\s+/, '');

/* ---------- Conclusão primeiro ---------- */
const SOLTO = ['tela', 'acao', 'api', 'tarefa', 'tabela', 'externo'] as const;
export function resumo(ix: Indice): { contagem: string; centro?: { peca: Peca; n: number; de: number; quem: [string, string] } } {
  const n = (t: TipoPeca) => ix.s.pecas.filter((p) => p.tipo === t).length;
  if (ix.s.modo === 'pastas') {
    const ps = ix.s.pecas, m = [...ps].sort((a, b) => (ix.chega.get(b.id)?.length ?? 0) - (ix.chega.get(a.id)?.length ?? 0))[0], k = m ? ix.chega.get(m.id)?.length ?? 0 : 0;
    return { contagem: conta(ps.length, TIPO.modulo), ...(k > 1 ? { centro: { peca: m, n: k, de: ps.length - 1, quem: ['parte usa ela', 'partes usam ela'] } } : {}) };
  }
  const contagem = lista(SOLTO.filter((t) => n(t)).map((t) => conta(n(t), TIPO[t])));
  // O centro é a tabela em que mais telas chegam (ou mais APIs, quando o projeto não tem tela).
  for (const [tipo, quem] of [['tela', ['tela chega nela', 'telas chegam nela']], ['api', ['API mexe nela', 'APIs mexem nela']]] as [TipoPeca, [string, string]][]) {
    const fontes = ix.s.pecas.filter((p) => p.tipo === tipo), votos = new Map<string, number>();
    for (const f of fontes) for (const t of new Set(chegaEm(ix, f.id).filter((x) => x.alvo.tipo === 'tabela').map((x) => x.alvo.id))) votos.set(t, (votos.get(t) ?? 0) + 1);
    const [id, q] = [...votos].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? [];
    if (id && (q! > 2 || (q! > 1 && fontes.length < 5))) return { contagem, centro: { peca: ix.peca.get(id)!, n: q!, de: fontes.length, quem } };
    if (id) break;
  }
  return { contagem: contagem || 'Nada reconhecido' };
}

/** Por onde começar a olhar: a tela (ou a API) cujo caminho passa por mais peças, sem ser grande demais para percorrer. */
export function comeco(ix: Indice): Peca | undefined {
  const nota = (p: Peca) => { const n = (ix.sai.get(p.id) ?? []).filter((f) => NO_MAPA.has(f.tipo)).length; if (!n || (coluna(p) === 0 && cenas(ix, p.id).length > CABEM_CENAS)) return 0; const l = [...caminho(ix, p.id).pecas].filter((id) => !miudo(id)).length; return l > 30 ? 1 : l; };
  for (const quais of [(p: Peca) => p.tipo === 'tela', (p: Peca) => p.tipo === 'api' || p.tipo === 'acao' || p.tipo === 'tarefa']) {
    const [m] = ix.s.pecas.filter(quais).map((p) => ({ p, n: nota(p) })).filter((x) => x.n > 2).sort((a, b) => b.n - a.n || a.p.nome.localeCompare(b.p.nome));
    if (m) return m.p;
  }
  return undefined;
}

/* ---------- Vale conferir ---------- */
export type Aviso = { id: string; tom: 'risco' | 'atencao' | 'info'; titulo: string; texto: string; itens: { nome: string; peca?: string; lugar?: Lugar }[] };
/** Portas que são abertas de propósito: entrar, cadastrar, receber aviso de fora, saúde. */
const ABERTA = /(?:^|[/:._-])(?:auth|login|log-?in|sign-?in|sign-?up|register|cadastr\w*|entrar|sair|log-?out|sign-?out|senha|password|forgot|reset|webhooks?|callback|health\w*|ping|status|cron|oauth|csrf|session|contato|contact|newsletter|track\w*|events?)(?:$|[/:._-])/i;
export function conferir(ix: Indice): Aviso[] {
  const out: Aviso[] = [], ps = ix.s.pecas, telas = ps.some((p) => p.tipo === 'tela'), sai = (p: Peca) => ix.sai.get(p.id) ?? [], chega = (p: Peca) => ix.chega.get(p.id) ?? [];
  const p1 = (n: number, um: string, varios: string) => (n === 1 ? um : varios.replace('#', n.toLocaleString('pt-BR')));
  const item = (p: Peca) => ({ nome: p.nome, peca: p.id, ...(p.arquivo ? { lugar: { arquivo: p.arquivo, linha: p.linha ?? 1 } } : {}) });
  const daLacuna = (l: Lacuna) => { const quem = l.quem?.find((q) => ix.peca.has(q.id)); return { nome: l.endereco || l.trecho, ...(quem ? { peca: quem.id } : {}), lugar: { arquivo: l.arquivo, linha: l.linha } }; };

  const semRegra = ps.filter((p) => p.tipo === 'tabela' && !p.rls && /(?:^|\/)supabase\/.*\.sql$/.test(p.arquivo ?? '') && chega(p).some((f) => (f.tipo === 'le' || f.tipo === 'grava') && coluna(ix.peca.get(f.de)!) === 0));
  if (semRegra.length) out.push({ id: 'sem-rls', tom: 'risco', titulo: p1(semRegra.length, 'Uma tabela é usada direto pela tela e não achei regras de acesso (RLS) nela.', '# tabelas são usadas direto pela tela e não achei regras de acesso (RLS) nelas.'), texto: 'No Supabase, sem essas regras qualquer pessoa pode ler ou mudar os dados. Se você ligou pelo painel, está tudo certo: aqui só dá para ver o que está no código.', itens: semRegra.map(item) });
  const comLogin = ps.some((p) => p.guarda?.jeito === 'login'), abertas = comLogin ? ps.filter((p) => (p.tipo === 'api' || p.tipo === 'acao') && !p.guarda && !p.canal && !ABERTA.test(p.rota ?? p.nome) && sai(p).some((f) => f.tipo === 'grava' && f.selo === 'certo' && ix.peca.get(f.para)?.tipo === 'tabela')) : [];
  if (abertas.length) out.push({ id: 'sem-login', tom: 'atencao', titulo: p1(abertas.length, 'Uma API grava dados e não achei conferência de login nela.', '# APIs gravam dados e não achei conferência de login nelas.'), texto: 'Outras deste projeto conferem. Pode ser de propósito, ou a conferência pode estar num lugar que não li.', itens: abertas.map(item) });
  const some = ix.s.lacunas.filter((l) => l.tipo === 'sem-destino' && !l.base);
  if (some.length) out.push({ id: 'sem-destino', tom: 'atencao', titulo: p1(some.length, 'Uma chamada vai para um endereço que não achei neste projeto.', '# chamadas vão para um endereço que não achei neste projeto.'), texto: 'Pode ser outro sistema, ou uma API que ainda não existe.', itens: some.map(daLacuna) });
  const soltas = telas && ps.some((p) => p.tipo === 'api' && chega(p).length) ? ps.filter((p) => p.tipo === 'api' && !chega(p).length && !ABERTA.test(p.rota ?? p.nome)) : [];
  if (soltas.length) out.push({ id: 'api-solta', tom: 'info', titulo: p1(soltas.length, 'Nenhuma tela deste projeto chama uma das APIs.', '# APIs não são chamadas por nenhuma tela deste projeto.'), texto: 'Podem ser usadas de fora (aplicativo, webhook, outro sistema) ou ter sobrado.', itens: soltas.map(item) });
  const paradasT = ps.filter((p) => p.tipo === 'tabela' && p.arquivo && ![...chega(p), ...sai(p)].some((f) => f.tipo !== 'aponta'));
  if (paradasT.length && ps.some((p) => p.tipo === 'tabela' && chega(p).some((f) => f.tipo !== 'aponta'))) out.push({ id: 'tabela-parada', tom: 'info', titulo: p1(paradasT.length, 'Uma tabela existe no banco e não achei quem mexe nela.', '# tabelas existem no banco e não achei quem mexe nelas.'), texto: 'Podem ser usadas por uma biblioteca (como a de login), por outro sistema, ou ter sobrado.', itens: paradasT.map(item) });
  const naHora = ix.s.lacunas.filter((l) => l.tipo === 'endereco' || l.tipo === 'tabela' || (l.tipo === 'sem-destino' && l.base));
  if (naHora.length) out.push({ id: 'na-hora', tom: 'info', titulo: p1(naHora.length, 'Um lugar monta o endereço ou o nome da tabela na hora.', '# lugares montam o endereço ou o nome da tabela na hora.'), texto: 'Só rodando o sistema dá para saber para onde vão.', itens: naHora.map(daLacuna) });
  return out;
}

/** O que esta peça chama e não existe neste projeto. O endereço que começa com algo de fora pode ser outro sistema, e não entra. */
export const semDestinoDe = (ix: Indice, id: string) => ix.s.lacunas.flatMap((l) => (l.tipo !== 'sem-destino' || l.base || !l.endereco ? [] : (l.quem ?? []).filter((q) => q.id === id).map((q) => ({ endereco: l.endereco!, tela: !!l.tela, prova: { arquivo: l.arquivo, linha: l.linha, trecho: l.trecho } as Prova, gatilhos: q.gatilhos ?? [] }))));

/* ---------- Quem mexe em quê ---------- */
export type Celula = { le: boolean; grava: boolean; rotas: Fio[][] };
export type Matriz = { linhas: Peca[]; colunas: { id: string; nome: string; ids: string[] }[]; celula: Map<string, Celula> };
export const naMatriz = (linha: string, col: string) => `${linha}\n${col}`;
/** Tabelas por telas (ou por área de API, quando nenhuma tela chega no dado). */
export function matriz(ix: Indice): Matriz {
  const chegaNoDado = (p: Peca) => chegaEm(ix, p.id).some((x) => (x.tipo === 'le' || x.tipo === 'grava') && !miudo(x.alvo.id));
  const telas = ix.s.pecas.filter((p) => p.tipo === 'tela' || p.tipo === 'tarefa'), fontes = telas.some(chegaNoDado) ? telas.map((p) => ({ id: p.id, nome: p.nome, ids: [p.id] })) : agrupar(ix.s.pecas.filter((p) => p.tipo === 'api' || p.tipo === 'acao'), 18).map((g) => ({ id: `grupo:${g.nome}`, nome: g.nome, ids: g.ids }));
  const celula = new Map<string, Celula>(), nL = new Map<string, number>(), nC = new Map<string, number>();
  for (const c of fontes) for (const id of c.ids) for (const x of chegaEm(ix, id)) {
    if ((x.tipo !== 'le' && x.tipo !== 'grava') || miudo(x.alvo.id)) continue;
    const k = naMatriz(x.alvo.id, c.id), v = celula.get(k) ?? { le: false, grava: false, rotas: [] };
    if (!celula.has(k)) { celula.set(k, v); nL.set(x.alvo.id, (nL.get(x.alvo.id) ?? 0) + 1); nC.set(c.id, (nC.get(c.id) ?? 0) + 1); }
    v[x.tipo] = true; if (v.rotas.length < 8) v.rotas.push(x.rota);
  }
  const linhas = ix.s.pecas.filter((p) => nL.has(p.id)).sort((a, b) => nL.get(b.id)! - nL.get(a.id)! || a.nome.localeCompare(b.nome));
  return { linhas, colunas: fontes.filter((c) => nC.has(c.id)).sort((a, b) => nC.get(b.id)! - nC.get(a.id)! || a.nome.localeCompare(b.nome)), celula };
}

/* ---------- O que mudou ---------- */
export type Novidade = {
  id: string; k: 'entrou' | 'saiu' | 'mudou'; tom?: 'risco' | 'atencao' | 'bom'; texto: Token[]; prova?: Prova | Lugar; /** O que veio junto: as ligações da peça nova, ou quem usava a que saiu. */ junto: Token[][];
  /** De que peças a frase fala, quando são mais do que cabem nela. */ ids?: string[];
};
/** A chamada que continua no código quando a ligação saiu do mapa: a peça do outro lado é que não existe mais. */
export function aindaChama(m: Mudou): (f: Pick<Fio, 'de' | 'para'>) => SemDestino | undefined {
  const l = new Map(m.semDestino.filter((x) => x.para).map((x) => [`${x.de}|${x.para}`, x]));
  return (f) => l.get(`${f.de}|${f.para}`);
}
/** O que mudou no funcionamento, do mais importante para o menos. `texto` já é a frase pronta. */
export function novidades(ix: Indice, m: Mudou): Novidade[] {
  const era = new Map(m.antigas.map((p) => [p.id, p])), acha = (id: string) => ix.peca.get(id) ?? era.get(id), entrou = new Set(m.pecas.entrou), saiu = new Set(m.pecas.saiu), ainda = aindaChama(m), out: Novidade[] = [];
  const diz = (p: Peca): Token => (ix.peca.has(p.id) ? ficha(p) : { id: p.id, nome: p.nome, tipo: p.tipo, fora: true }), varias = (ids: string[], max = 3): Token[] => { const l = [...new Set(ids)].map(acha).filter((p): p is Peca => !!p), n = l.length > max ? max : l.length, resto = l.length - n; return l.slice(0, n).flatMap((p, i) => [...(i ? [i === n - 1 && !resto ? ' e ' : ', '] : []), diz(p)]).concat(resto ? [` e mais ${resto}`] : []); };
  const nome = (p: Peca): Token[] => [p.tipo === 'tela' ? 'a tela ' : p.tipo === 'tabela' ? 'a tabela ' : p.tipo === 'api' ? (/^[A-Z]+ \//.test(p.nome) ? '' : 'a API ') : p.tipo === 'externo' ? 'o serviço ' : p.tipo === 'acao' ? 'a ação ' : p.tipo === 'rotina' ? 'a função do banco ' : '', diz(p)];
  const vai = (f: Fio, nao: boolean): Token[] | undefined => { const de = acha(f.de), para = acha(f.para); return de && para && f.tipo !== 'aponta' ? [diz(de), ` ${nao ? NAO[f.tipo] : `agora ${VERBO[f.tipo]}`} `, diz(para), '.'] : undefined; };
  const lugar = (p: Peca) => (p.arquivo ? { arquivo: p.arquivo, linha: p.linha ?? 1 } : undefined);
  // Quem ficou chamando o que não existe. Várias telas com o mesmo problema viram uma frase só.
  const juntas = new Map<string, SemDestino[]>();
  for (const x of m.semDestino) if (ix.peca.has(x.de)) { const k = `?${x.para ?? x.endereco}|${x.nova ? 'nova' : 'era'}`; juntas.set(k, [...(juntas.get(k) ?? []), x]); }
  for (const [id, l] of juntas) {
    const [x] = l, ids = [...new Set(l.map((y) => y.de))], para = x.para ? era.get(x.para) : undefined, tipo: TipoFio = x.tela ? 'abre' : 'chama';
    out.push({ id, k: 'mudou', tom: para ? 'risco' : 'atencao', texto: [...varias(ids), ` ${x.nova ? 'agora' : 'ainda'} ${(ids.length > 1 ? VERBOS : VERBO)[tipo]} `, para ? diz(para) : { id: x.endereco, nome: x.endereco, tipo: 'api', fora: true }, para ? ', que não achei mais.' : ', que não achei neste projeto.'], prova: x.prova, junto: [], ids });
  }
  for (const x of m.pecas.mudou) {
    const p = ix.peca.get(x.id); if (!p) continue;
    if (x.definicao) {
      const o = p.tipo === 'rotina' ? 'função do banco' : 'tabela', usam = (ix.chega.get(p.id) ?? []).filter((f) => f.tipo !== 'aponta').map((f) => f.de);
      out.push(x.definicao === 'saiu' ? { id: `${x.id}|definicao`, k: 'mudou', tom: 'risco', texto: [`Não achei mais a definição da ${o} `, ficha(p), '.'], prova: undefined, junto: usam.length ? [['Quem ainda usa: ', ...varias(usam), '.']] : [], ids: usam } : { id: `${x.id}|definicao`, k: 'mudou', texto: [`A ${o} `, ficha(p), ' agora está definida neste projeto.'], prova: lugar(p), junto: [] });
    }
    if (x.guarda) out.push({ id: `${x.id}|guarda`, k: 'mudou', tom: x.guarda === 'saiu' ? 'risco' : 'bom', texto: x.guarda === 'saiu' ? ['Não achei mais a conferência de login em ', ficha(p), '.'] : [ficha(p), ' agora confere o login.'], prova: x.guarda === 'saiu' ? lugar(p) : p.guarda, junto: [] });
    if (x.rls) out.push({ id: `${x.id}|rls`, k: 'mudou', tom: x.rls === 'saiu' ? 'risco' : 'bom', texto: x.rls === 'saiu' ? ['A tabela ', ficha(p), ' ficou sem regras de acesso (RLS).'] : ['A tabela ', ficha(p), ' ganhou regras de acesso (RLS).'], prova: lugar(p), junto: [] });
    if (x.campos) out.push({ id: `${x.id}|campos`, k: 'mudou', texto: ['A tabela ', ficha(p), ` ${lista([x.campos.entrou.length ? `ganhou ${lista(x.campos.entrou, 6)}` : '', x.campos.saiu.length ? `perdeu ${lista(x.campos.saiu, 6)}` : ''].filter(Boolean))}.`], prova: lugar(p), junto: [] });
  }
  // Uma tabela que o código usa e ninguém cria só é novidade onde as outras são criadas no projeto.
  const cria = ix.s.pecas.some((p) => p.tipo === 'tabela' && p.arquivo), semCriar = (p: Peca) => cria && !p.arquivo && (p.tipo === 'tabela' || p.tipo === 'rotina');
  for (const id of m.pecas.entrou) { const p = ix.peca.get(id); if (p) out.push({ id, k: 'entrou', ...(semCriar(p) ? { tom: 'atencao' as const } : {}), texto: ['Entrou ', ...nome(p), semCriar(p) ? ', que não achei definida neste projeto.' : '.'], prova: lugar(p) ?? ix.chega.get(id)?.[0]?.provas[0], junto: m.fios.entrou.filter((f) => f.de === id).map((f) => vai(f, false)).filter((t): t is Token[] => !!t) }); }
  for (const id of m.pecas.saiu) {
    const p = era.get(id); if (!p) continue;
    // Quem usava, e não "deixou de usar": quem saiu foi esta peça. Quem continua chamando já está no alto da lista.
    const foram = m.fios.saiu.filter((f) => f.para === id && f.tipo !== 'aponta' && !saiu.has(f.de) && !ainda(f));
    out.push({ id, k: 'saiu', texto: p.arquivo ? ['Saiu ', ...nome(p), '.'] : ['Ninguém mais usa ', ...nome(p), '.'], prova: lugar(p), junto: [...new Set(foram.map((f) => f.tipo))].map((t) => { const l = foram.filter((f) => f.tipo === t).map((f) => f.de); return [`Quem ${ERA[t].replace(' em', '')}: `, ...varias(l), '.']; }), ids: foram.map((f) => f.de) });
  }
  for (const f of m.fios.entrou) if (!entrou.has(f.de)) { const t = vai(f, false); if (t) out.push({ id: chaveDoFio(f), k: 'entrou', texto: t, prova: f.provas[0], junto: [] }); }
  for (const f of m.fios.saiu) if (!saiu.has(f.de) && !saiu.has(f.para)) { const t = vai(f, true); if (t) out.push({ id: `-${chaveDoFio(f)}`, k: 'saiu', texto: t, prova: undefined, junto: [] }); }
  const o = (n: Novidade) => (n.tom === 'risco' ? 0 : n.tom === 'atencao' ? 1 : n.tom === 'bom' ? 2 : n.k === 'entrou' && ix.peca.has(n.id) ? 3 : n.k === 'saiu' && era.has(n.id) ? 4 : n.k === 'mudou' ? 5 : 6);
  return out.map((n, i) => ({ n, i })).sort((a, b) => o(a.n) - o(b.n) || a.i - b.i).map((x) => x.n);
}
/** "3 arquivos mudaram. No funcionamento: entrou 1 tela e 2 APIs; saiu 1 ligação." */
export function resumoDaMudanca(ix: Indice, m: Mudou): string {
  const arq = m.arquivos ? `${conta(m.arquivos, ['arquivo mudou', 'arquivos mudaram'])}` : '';
  if (!m.arquivos) return 'Nada mudou desde então.';
  const era = new Map(m.antigas.map((p) => [p.id, p])), por = (ids: string[], de: (id: string) => Peca | undefined) => SOLTO.map((t) => [t, ids.filter((id) => de(id)?.tipo === t).length] as const).filter(([, n]) => n).map(([t, n]) => conta(n, TIPO[t]));
  const fe = m.fios.entrou.filter((f) => !m.pecas.entrou.includes(f.de) && f.tipo !== 'aponta').length, ainda = aindaChama(m), fs = m.fios.saiu.filter((f) => !m.pecas.saiu.includes(f.de) && f.tipo !== 'aponta' && !ainda(f)).length;
  const e = [...por(m.pecas.entrou, (id) => ix.peca.get(id)), ...(fe ? [conta(fe, ['ligação', 'ligações'])] : [])], s = [...por(m.pecas.saiu, (id) => era.get(id)), ...(fs ? [conta(fs, ['ligação', 'ligações'])] : [])];
  // A chamada é contada pelo lugar em que está escrita: um componente usado em três telas é uma só.
  const mud = m.pecas.mudou.length, sem = new Set(m.semDestino.map((x) => `${x.endereco}|${x.prova.arquivo}:${x.prova.linha}`)).size;
  if (!e.length && !s.length && !mud && !sem) return `${arq}, e o funcionamento continua igual.`;
  const varios = (l: string[]) => l.length > 1 || !l[0].startsWith('1 ');
  return `${arq}. No funcionamento: ${[e.length ? `${varios(e) ? 'entraram' : 'entrou'} ${lista(e)}` : '', s.length ? `${varios(s) ? 'saíram' : 'saiu'} ${lista(s)}` : '', mud ? `${mud === 1 ? 'mudou por dentro 1 peça' : `mudaram por dentro ${mud} peças`}` : '', sem ? conta(sem, ['chamada ficou sem destino', 'chamadas ficaram sem destino']) : ''].filter(Boolean).join('; ')}.`;
}

/** O antes e o depois num mapa só: o que entrou, o que saiu, o que mudou por dentro e as telas que passam por ali. */
export type Marca = Novidade['k'] | 'conferir';
export function uniao(ix: Indice, m: Mudou): { ix: Indice; so: Set<string>; pecas: Map<string, Marca>; fios: Map<string, 'entrou' | 'saiu'> } {
  const antigas = m.antigas.filter((p) => !ix.peca.has(p.id)), saiu = m.fios.saiu.filter((f) => !ix.s.fios.some((x) => chaveDoFio(x) === chaveDoFio(f)));
  const u = indice({ ...ix.s, pecas: [...ix.s.pecas, ...antigas], fios: [...ix.s.fios, ...saiu] }), pecas = new Map<string, Marca>(), fios = new Map<string, 'entrou' | 'saiu'>(), so = new Set<string>();
  // O que vale conferir na lista também se vê no mapa: ficou sem destino, sem login, sem regra de acesso ou sem definição.
  for (const x of m.pecas.mudou) pecas.set(x.id, x.guarda === 'saiu' || x.rls === 'saiu' || x.definicao === 'saiu' ? 'conferir' : 'mudou');
  for (const x of m.semDestino) pecas.set(x.de, 'conferir');
  for (const id of m.pecas.entrou) pecas.set(id, 'entrou');
  for (const id of m.pecas.saiu) pecas.set(id, 'saiu');
  for (const f of m.fios.entrou) if (f.tipo !== 'aponta' && f.tipo !== 'abre') fios.set(chaveDoFio(f), 'entrou');
  for (const f of saiu) if (f.tipo !== 'aponta' && f.tipo !== 'abre') fios.set(chaveDoFio(f), 'saiu');
  for (const id of pecas.keys()) if (u.peca.has(id)) so.add(id);
  for (const f of u.s.fios) if (fios.has(chaveDoFio(f))) { so.add(f.de); so.add(f.para); }
  // Quem passa por ali: as telas que chegam no que mudou. Só sobe, para não trazer o sistema inteiro.
  const fila = [...so]; for (let i = 0; i < fila.length && i < 400; i++) for (const f of u.chega.get(fila[i]) ?? []) if (f.tipo === 'chama' && !so.has(f.de)) { so.add(f.de); fila.push(f.de); }
  return { ix: u, so, pecas, fios };
}
/** De onde começar a comparar: o começo do ramo; sem ramo próprio, o commit anterior; senão, o último commit. */
export function desdePadrao(l: Leitura): string { const g = l.git, c = g?.commits ?? []; return g?.base && g.base !== c[0]?.sha ? g.base : c[1]?.sha ?? 'HEAD'; }
/** Uma ligação do mapa junta várias do código: entrou se alguma entrou; saiu se todas saíram. */
export function marcaDoTraco(t: Traco, fios: ReadonlyMap<string, 'entrou' | 'saiu'>): 'entrou' | 'saiu' | undefined {
  const s = new Set(t.fios.map((f) => fios.get(chaveDoFio(f)))); return s.has('entrou') ? 'entrou' : s.has('saiu') && !s.has(undefined) ? 'saiu' : undefined;
}
/** O que mudou, em texto: serve para o pedido de revisão ou para contar à equipe. */
export function mudancaEmTexto(ix: Indice, m: Mudou): string {
  const l = novidades(ix, m);
  return [resumoDaMudanca(ix, m), ...l.flatMap((n) => [`- ${semFichas(n.texto)}${n.k === 'saiu' && n.prova ? ` (estava em ${n.prova.arquivo}:${n.prova.linha})` : onde(n.prova)}`, ...n.junto.map((t) => `  - ${semFichas(t)}`)])].join('\n');
}

/* ---------- Procurar e copiar ---------- */
const dobra = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function procurar(ix: Indice, termo: string, max = 40): Peca[] {
  const q = dobra(termo.trim());
  if (!q) return [];
  const nota = (p: Peca) => { const n = dobra(p.nome), r = dobra(p.rota ?? ''); return n === q ? 0 : n.startsWith(q) || r.startsWith(q) ? 1 : n.includes(q) || r.includes(q) ? 2 : dobra(p.arquivo ?? '').includes(q) || (p.campos ?? []).some((c) => dobra(c.nome).includes(q)) ? 3 : 9; };
  return ix.s.pecas.map((p) => ({ p, n: nota(p) })).filter((x) => x.n < 9).sort((a, b) => a.n - b.n).slice(0, max).map((x) => x.p);
}
const onde = (l?: Lugar) => (l?.arquivo ? ` (${l.arquivo}:${l.linha})` : '');
/** A explicação de uma peça em texto, com arquivo e linha: serve para a documentação ou para dar contexto a um agente. */
export function emTexto(ix: Indice, id: string): string {
  const p = ix.peca.get(id); if (!p) return '';
  const l = [`# ${maiuscula(TIPO[p.tipo][0])}: ${p.nome}${p.rota && p.tipo === 'tela' && !p.suposta ? ` ${p.rota}` : ''}${onde(p.arquivo ? { arquivo: p.arquivo, linha: p.linha ?? 1 } : undefined)}`];
  if (p.guarda) l.push(`- Confere ${p.guarda.jeito === 'login' ? 'o login' : 'uma chave secreta'}${onde(p.guarda)}`);
  if (p.campos?.length) l.push(`- Colunas: ${p.campos.map((c) => c.nome).join(', ')}`);
  for (const x of semDestinoDe(ix, id)) l.push(`- ${coluna(p) === 0 ? `${lista((x.gatilhos.length ? x.gatilhos : [undefined]).map(dizGatilho))}: ${VERBO[x.tela ? 'abre' : 'chama']}` : maiuscula(VERBO.chama)} ${x.endereco}, que não achei neste projeto${onde(x.prova)}`);
  if (coluna(p) === 0) for (const c of cenas(ix, id)) for (const x of c.passos) l.push(`- ${dizGatilho(c.gatilho)}: ${VERBO[x.fio.tipo]} ${x.alvo.nome}${onde(x.fio.provas[0])}`, ...x.depois.map((f) => `  - ${VERBO[f.tipo]} ${ix.peca.get(f.para)!.nome}${onde(f.provas[0])}`));
  else {
    for (const f of (ix.sai.get(id) ?? []).slice().sort(porTipo)) l.push(`- ${maiuscula(VERBO[f.tipo])} ${ix.peca.get(f.para)!.nome}${onde(f.provas[0])}`);
    const { direto, telas } = quemUsa(ix, id);
    for (const u of direto) l.push(`- ${u.peca.nome} ${VERBO[u.tipo]} ${u.tipo === 'chama' ? 'ela' : 'aqui'}${u.gatilhos[0] ? `, ${dizGatilho(u.gatilhos[0]).toLowerCase()}` : ''}${onde(u.fio.provas[0])}`);
    const por = telas.filter((u) => u.por); if (por.length) l.push(`- Telas que chegam aqui: ${lista([...new Set(por.map((u) => u.peca.nome))])}`);
  }
  return l.join('\n');
}
