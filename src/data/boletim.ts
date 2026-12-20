/**
 * Boletim de atualização (0.32): o sistema mudou. O Trama compara o mapa de antes com o de agora e monta
 * "o que mudou": só as telas que mudaram, com o que é novo, o que trocou de nome ou de lugar e o que saiu,
 * mais uma prova curta só com os pontos novos.
 *
 * Regras puras, sem tela. Nada aqui acessa o sistema: trabalha só com os dois levantamentos já guardados.
 */
import { normNome, parecido } from './conferir';
import { NOME_REGIAO, chaveTela } from './mapear';
import type { MapaItem, MapaTela, TelaSis } from './types';

export type TipoMud = 'novo' | 'renomeado' | 'regra' | 'movido' | 'saiu';
/** Uma diferença dentro de uma tela. `item` é o elemento na tela de agora; `antes`, na tela de antes. */
export type Mudanca = { k: string; tipo: TipoMud; nome: string; de?: string; item?: MapaItem; antes?: MapaItem; texto: string; rev?: boolean; /** A mesma mudança (menu, topo, rodapé) aparece em tantas telas; entra no boletim uma vez só. */ geral?: number };
export type BolTela = { k: string; id: string; title: string; url: string; estado: 'nova' | 'mudou' | 'saiu'; antes?: MapaTela; depois?: MapaTela; mudancas: Mudanca[]; /** A lista de registros desta tela era outra (normal, não é mudança do sistema). */ dados?: boolean };
export type Boletim = { de: number; para: number; telas: BolTela[]; iguais: number; total: { novo: number; renomeado: number; regra: number; movido: number; saiu: number; telasNovas: number; telasMudaram: number; telasSairam: number } };
/** O mapa guardado como "antes": é contra ele que o boletim compara. */
export type Referencia = { em: number; telas: TelaSis[] };
/** O que o instrutor ajustou no boletim: recado, mudanças dispensadas e textos reescritos. */
export type AjustesBol = { recado?: string; fora?: string[]; notas?: Record<string, string> };

export const NOME_MUD: Record<TipoMud, string> = { novo: 'Novo', renomeado: 'Mudou de nome', regra: 'Regra nova', movido: 'Mudou de lugar', saiu: 'Saiu' };
const ORDEM: TipoMud[] = ['novo', 'renomeado', 'regra', 'movido', 'saiu'];
const ARTIGO: Record<MapaItem['tipo'], [string, string]> = { botao: ['Novo', 'botão'], link: ['Novo', 'link'], campo: ['Novo', 'campo'], filtro: ['Novo', 'filtro'], indicador: ['Novo', 'indicador'], aba: ['Nova', 'aba'], opcao: ['Nova', 'opção'], secao: ['Nova', 'seção'] };
/** Nome sem acento, sem número: "Pedidos (12)" e "Pedidos (48)" são o mesmo elemento. */
const chaveNome = (s: string) => normNome(s).replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim() || normNome(s);
/** Botão e link são a mesma coisa para quem usa: um pode virar o outro numa atualização. */
const familia = (t: MapaItem['tipo']) => (t === 'link' ? 'botao' : t);
const centro = (i: MapaItem) => i.x + i.w / 2;
const regiao = (r: string) => NOME_REGIAO[r] ?? 'Conteúdo';
/** A partir de quantas linhas diferentes uma lista é "dados que mudam todo dia" e não mudança do sistema. */
const LINHAS = 3;
/** Partes da tela que se repetem no sistema inteiro. */
const MOLDURA = new Set(['menu', 'topo', 'rodape']);
const ehLinha = (i: MapaItem) => i.tipo === 'link' && (i.regiao === 'conteudo' || i.regiao === 'janela');

function casar(antes: MapaTela, depois: MapaTela) {
  const fila = new Map<string, MapaItem[]>();
  for (const a of antes.itens) { const k = `${chaveNome(a.nome)}|${a.tipo}`; fila.set(k, [...(fila.get(k) ?? []), a]); }
  const pares: [MapaItem, MapaItem][] = []; let novos: MapaItem[] = [];
  for (const d of depois.itens) { const a = fila.get(`${chaveNome(d.nome)}|${d.tipo}`)?.shift(); if (a) pares.push([a, d]); else novos.push(d); }
  let saidos = [...fila.values()].flat();
  saidos = antes.itens.filter((a) => saidos.includes(a));
  const dados = novos.filter(ehLinha).length >= LINHAS || saidos.filter(ehLinha).length >= LINHAS;
  if (dados) { novos = novos.filter((i) => !ehLinha(i)); saidos = saidos.filter((i) => !ehLinha(i)); }
  return { pares, novos, saidos, dados };
}
/** Os registros da lista eram outros (clientes, pedidos…): fica de fora do boletim. */
export const dadosMudaram = (antes: MapaTela, depois: MapaTela) => casar(antes, depois).dados;

/** O que mudou entre dois levantamentos da mesma tela. Lista vazia = nada mudou. */
export function compararTela(antes: MapaTela, depois: MapaTela, prefixo = ''): Mudanca[] {
  const { pares, novos, saidos } = casar(antes, depois);
  const out: Mudanca[] = [];
  // troca de nome: nome parecido, ou o único que sobrou do mesmo tipo, na mesma região e no mesmo ponto da tela
  const livresN = new Set(novos), livresS = new Set(saidos);
  const cand: { a: MapaItem; d: MapaItem; p: number }[] = [];
  for (const a of saidos) for (const d of novos) if (familia(a.tipo) === familia(d.tipo)) { const p = parecido(a.nome, d.nome); if (p >= 0.5) cand.push({ a, d, p }); }
  cand.sort((x, y) => y.p - x.p);
  const trocas: [MapaItem, MapaItem][] = [];
  for (const c of cand) if (livresS.has(c.a) && livresN.has(c.d)) { livresS.delete(c.a); livresN.delete(c.d); trocas.push([c.a, c.d]); }
  for (const a of [...livresS]) {
    if (a.tipo === 'link') continue; // link com outro nome leva a outro lugar: é um que saiu e outro que entrou
    const mesmos = (l: Set<MapaItem>) => [...l].filter((i) => familia(i.tipo) === familia(a.tipo) && i.regiao === a.regiao);
    const ds = mesmos(livresN);
    if (mesmos(livresS).length === 1 && ds.length === 1 && Math.abs(centro(ds[0]) - centro(a)) < 0.05 && Math.abs(ds[0].y * depois.fh - a.y * antes.fh) < 150) { livresS.delete(a); livresN.delete(ds[0]); trocas.push([a, ds[0]]); }
  }
  for (const d of novos) if (livresN.has(d)) out.push({ k: '', tipo: 'novo', nome: d.nome, item: d, texto: `${ARTIGO[d.tipo][0]} ${ARTIGO[d.tipo][1]} “${d.nome}”. ${d.texto}`.trim() });
  for (const [a, d] of trocas) out.push({ k: '', tipo: 'renomeado', nome: d.nome, de: a.nome, item: d, antes: a, texto: `No lugar de “${a.nome}” agora aparece “${d.nome}”. Confira se faz a mesma coisa.` });
  for (const [a, d] of pares) {
    if (!!a.obrigatorio !== !!d.obrigatorio) out.push({ k: '', tipo: 'regra', nome: d.nome, item: d, antes: a, texto: d.obrigatorio ? `“${d.nome}” agora é obrigatório: não dá para gravar sem preencher.` : `“${d.nome}” deixou de ser obrigatório.` });
    const dx = centro(d) - centro(a);
    if (a.regiao !== d.regiao) out.push({ k: '', tipo: 'movido', nome: d.nome, item: d, antes: a, texto: `“${d.nome}” mudou de lugar: estava em ${regiao(a.regiao)}, agora está em ${regiao(d.regiao)}.` });
    else if (Math.abs(dx) > 0.2) out.push({ k: '', tipo: 'movido', nome: d.nome, item: d, antes: a, texto: `“${d.nome}” mudou de lugar: agora fica mais para a ${dx > 0 ? 'direita' : 'esquerda'}.` });
  }
  for (const a of saidos) if (livresS.has(a)) out.push({ k: '', tipo: 'saiu', nome: a.nome, antes: a, texto: `“${a.nome}” não aparece mais nesta tela.` });
  out.sort((x, y) => ORDEM.indexOf(x.tipo) - ORDEM.indexOf(y.tipo));
  const vistos = new Map<string, number>();
  for (const m of out) { const base = `${prefixo}${m.tipo}|${(m.item ?? m.antes)!.tipo}|${chaveNome(m.nome)}`; const n = (vistos.get(base) ?? 0) + 1; vistos.set(base, n); m.k = n > 1 ? `${base}#${n}` : base; }
  return out;
}

/** O boletim: compara o mapa guardado como referência com o mapa de agora. Só entram as telas que mudaram. */
export function compararSistema(base: Referencia, atual: TelaSis[], aj: AjustesBol = {}): Boletim {
  const fora = new Set(aj.fora ?? []); const notas = aj.notas ?? {};
  const velhas = new Map(base.telas.map((t) => [chaveTela(t.url), t]));
  const novas: BolTela[] = [], mudou: BolTela[] = [], sairam: BolTela[] = []; let iguais = 0;
  for (const t of atual) {
    const ch = chaveTela(t.url); const v = velhas.get(ch); const k = `tela|${ch}`;
    if (t.fora) { if (v && !v.fora && !fora.has(k)) sairam.push({ k, id: t.id, title: t.title, url: t.url, estado: 'saiu', antes: v.mapa, mudancas: [] }); continue; }
    if (!v || v.fora) { if (!fora.has(k)) novas.push({ k, id: t.id, title: t.title, url: t.url, estado: 'nova', depois: t.mapa, mudancas: [] }); continue; }
    mudou.push({ k, id: t.id, title: t.title, url: t.url, estado: 'mudou', antes: v.mapa, depois: t.mapa, mudancas: compararTela(v.mapa, t.mapa, `${ch}|`), ...(dadosMudaram(v.mapa, t.mapa) ? { dados: true } : {}) });
  }
  // A mesma mudança no menu, no topo ou no rodapé se repete em todas as telas: fica só na primeira, dizendo em quantas aparece.
  const assin = (m: Mudanca) => { const i = (m.item ?? m.antes)!; return MOLDURA.has(i.regiao) ? `${m.tipo}|${i.tipo}|${chaveNome(m.nome)}|${chaveNome(m.de ?? '')}` : ''; };
  const vezes = new Map<string, number>();
  for (const t of mudou) for (const a of new Set(t.mudancas.map(assin))) if (a) vezes.set(a, (vezes.get(a) ?? 0) + 1);
  const ja = new Set<string>();
  for (const t of mudou) t.mudancas = t.mudancas.flatMap((m) => { const a = assin(m); const n = a ? vezes.get(a) ?? 1 : 1; if (n < 2) return [m]; if (ja.has(a)) return []; ja.add(a); return [{ ...m, geral: n, texto: `${m.texto} Aparece assim em ${n} telas.` }]; });
  for (const t of mudou) t.mudancas = t.mudancas.filter((m) => !fora.has(m.k)).map((m) => (notas[m.k] ? { ...m, texto: notas[m.k], rev: true } : m));
  iguais += mudou.filter((t) => !t.mudancas.length).length;
  mudou.splice(0, mudou.length, ...mudou.filter((t) => t.mudancas.length));
  const conta = (tp: TipoMud) => mudou.reduce((s, t) => s + t.mudancas.filter((m) => m.tipo === tp).length, 0);
  return { de: base.em, para: Math.max(base.em, ...atual.filter((t) => !t.fora).map((t) => t.mapa.em)), telas: [...novas, ...mudou, ...sairam], iguais,
    total: { novo: conta('novo'), renomeado: conta('renomeado'), regra: conta('regra'), movido: conta('movido'), saiu: conta('saiu'), telasNovas: novas.length, telasMudaram: mudou.length, telasSairam: sairam.length } };
}
export const vazio = (b: Boletim) => b.telas.length === 0;
const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** Uma frase com o tamanho da atualização. */
export function resumoBoletim(b: Boletim): string {
  if (vazio(b)) return 'Nenhuma mudança entre os dois levantamentos.';
  const t = b.total;
  const telas = [t.telasMudaram && pl(t.telasMudaram, 'tela mudou', 'telas mudaram'), t.telasNovas && pl(t.telasNovas, 'tela nova', 'telas novas'), t.telasSairam && pl(t.telasSairam, 'tela saiu', 'telas saíram')].filter(Boolean) as string[];
  const itens = [t.novo && pl(t.novo, 'elemento novo', 'elementos novos'), t.renomeado && pl(t.renomeado, 'mudou de nome', 'mudaram de nome'), t.regra && pl(t.regra, 'regra nova', 'regras novas'), t.movido && pl(t.movido, 'mudou de lugar', 'mudaram de lugar'), t.saiu && pl(t.saiu, 'saiu', 'saíram')].filter(Boolean) as string[];
  const lista = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0]);
  return `${lista(telas)}.${itens.length ? ` Dentro das telas: ${lista(itens)}.` : ''}`;
}

/* ---------- Quando guardar o "antes" ---------- */
/**
 * Depois de refazer o levantamento: se o sistema mudou e ainda não há referência, o mapa de antes vira a referência.
 * Uma referência que já existe não é trocada: as mudanças vão se somando até o instrutor concluir o boletim.
 */
export function referencia(base: Referencia | undefined, antes: TelaSis[], depois: TelaSis[]): Referencia | undefined {
  if (base) return base;
  if (!antes.length) return undefined;
  const ref: Referencia = { em: Math.max(...antes.map((t) => t.mapa.em)), telas: antes };
  return vazio(compararSistema(ref, depois)) ? undefined : ref;
}
/** Marca as telas que o levantamento completo não encontrou mais (e desmarca as que voltaram). */
export function marcarFora(telas: TelaSis[], ids: Set<string>, agora: number): TelaSis[] {
  return telas.map((t) => { if (ids.has(t.id)) return t.fora ? t : { ...t, fora: agora }; if (!t.fora) return t; const { fora: _f, ...r } = t; void _f; return r; });
}
/** Boletim entregue: as telas que saíram deixam o manual e a referência é descartada por quem chama. */
export const concluir = (telas: TelaSis[]) => telas.filter((t) => !t.fora);

/* ---------- Prova curta: só o que é novo ou mudou ---------- */
export type Pergunta = { tela: string; titulo: string; alvo: string; tipo: TipoMud; frase: string };
const CLICAVEL = new Set<MapaItem['tipo']>(['botao', 'link', 'aba', 'campo', 'filtro', 'opcao']);
export function perguntas(b: Boletim, max = 10): Pergunta[] {
  const out: Pergunta[] = [];
  for (const t of b.telas) {
    if (t.estado !== 'mudou') continue;
    const regras = t.mudancas.filter((m) => m.tipo === 'regra').length;
    for (const m of t.mudancas) {
      if (!m.item || !CLICAVEL.has(m.item.tipo) || m.tipo === 'saiu') continue;
      if (m.tipo === 'regra' && (regras !== 1 || !m.item.obrigatorio)) continue;
      const onde = `Na tela “${t.title}”, `;
      const frase = m.tipo === 'novo' ? `${onde}onde fica ${ARTIGO[m.item.tipo][0] === 'Nova' ? 'a' : 'o'} ${ARTIGO[m.item.tipo][1]} “${m.nome}”? Clique nele.`
        : m.tipo === 'renomeado' ? `${onde}“${m.de}” mudou de nome. Clique no nome novo.`
        : m.tipo === 'movido' ? `${onde}“${m.nome}” mudou de lugar. Clique onde está agora.`
        : `${onde}um campo passou a ser obrigatório. Clique nele.`;
      out.push({ tela: t.id, titulo: t.title, alvo: m.item.id, tipo: m.tipo, frase });
    }
  }
  return out.slice(0, max);
}
/** Passa quem acerta de primeira pelo menos 8 em cada 10. */
export function nota(total: number, dePrimeira: number, erros: number) {
  const passou = total > 0 && dePrimeira >= Math.ceil(total * 0.8);
  return { passou, frase: `Você acertou ${dePrimeira} de ${total} de primeira${erros ? `, com ${pl(erros, 'clique errado', 'cliques errados')}` : ''}.` };
}
