/**
 * A saúde do sistema: em que pé está cada tela e cada API, o mesmo problema junto quando aparece em várias telas, o que mudou
 * desde a passada anterior e o resumo em palavras. Nada de nota mágica: são contagens, e a pessoa vê de onde cada uma saiu.
 */
import { achadosDe, falhaDe, PESO, seg, type Conta } from './achados.ts';
import { abertas, vistas, naFila, type Passada, type TelaDebug } from './passada.ts';
import type { Achado, Ambiente, Pedido, Prova } from './tipos.ts';

/** `fora`: a tela leva para outro endereço. `entrada`: pede para entrar. `pulada`: não é uma tela (baixa um arquivo). */
export type Saude = 'quebrada' | 'atencao' | 'boa' | 'fila' | 'vendo' | 'fora' | 'entrada' | 'pulada';
export const NOME_SAUDE: Record<Saude, string> = { quebrada: 'Quebrada', atencao: 'Atenção', boa: 'Boa', fila: 'Na fila', vendo: 'Tramando', fora: 'Leva para fora', entrada: 'Pede para entrar', pulada: 'Não é uma tela' };
export function saudeDe(t: TelaDebug, achados: Achado[]): Saude {
  if (t.estado !== 'vista') return t.estado; if (t.pedeEntrada) return 'entrada';
  if (achados.some((a) => a.peso === 'quebra')) return 'quebrada'; if (achados.some((a) => a.peso === 'atencao')) return 'atencao';
  if (t.recusa || ((t.prova?.baixa || t.prova?.acao) && !t.prova?.olhar?.letras)) return 'pulada';
  return t.prova?.fora && !t.prova.olhar ? 'fora' : 'boa';
}

/* ---------- o que já se sabia ---------- */
/** Da passada anterior, só o que serve para comparar: que problemas cada tela tinha. */
export type Antes = { quando: number; telas: Record<string, { saude: Saude; achados: { marcas: string[]; titulo: string; peso: Achado['peso'] }[] }> };
export type TelaPronta = TelaDebug & { nome: string; achados: Achado[]; saude: Saude; /** Problemas que não existiam na passada anterior. */ novos: string[]; /** O que a passada anterior viu, e sumiu. */ resolvidos: string[] };

const caminhoDe = (u: string) => { try { const x = new URL(u); return (decodeURI(x.pathname) + (/^#!?\//.test(x.hash) ? x.hash : '')) || '/'; } catch { return u; } };
/** O endereço curto de uma tela, para mostrar: "/clientes/1". */
export const rotaDe = (t: Pick<TelaDebug, 'url'>) => caminhoDe(t.url);
/** Um nome para cada tela. O título dela, quando diz alguma coisa; senão o nome do link que levou até lá, ou o endereço. */
export function nomesDe(telas: TelaDebug[]): Map<string, string> {
  const bom = (t: TelaDebug) => { const p = t.prova; return !!p && !t.pedeEntrada && (p.status ?? 200) < 400 && !p.olhar?.erroNaTela && !p.olhar?.vazia; }, limpo = (s?: string) => (s ?? '').replace(/\s+/g, ' ').trim();
  const base = telas.map((t, i) => (bom(t) && limpo(t.prova!.titulo)) || (i ? limpo(t.link) : '') || (bom(t) && limpo(t.prova!.nomeDoc)) || (i ? rotaDe(t) : t.link)), n = new Map<string, number>(); for (const b of base) n.set(b, (n.get(b) ?? 0) + 1);
  return new Map(telas.map((t, i) => { const b = base[i], l = limpo(t.link); return [t.chave, ((n.get(b) ?? 0) > 1 && i ? (l && l !== b ? l : `${b} · ${rotaDe(t)}`) : b).slice(0, 60)]; }));
}
// a prova não muda depois de guardada: os achados dela, e a tela pronta, só são feitos uma vez. A passada chama isto a cada tela que abre
const dosAchados = new WeakMap<Prova, { k: string; l: Achado[] }>(), prontas = new WeakMap<TelaDebug, { k: string; antes?: Antes | null; t: TelaPronta }>();
const achadosUmaVez = (p: Prova, c: Conta) => { const k = `${c.ambiente}|${c.casa}`, ja = dosAchados.get(p); if (ja?.k === k) return ja.l; const l = achadosDe(p, c); dosAchados.set(p, { k, l }); return l; };
/** A lista pronta para mostrar: nome, achados, estado e o que mudou desde a passada anterior. */
export function telasProntas(p: Passada, ambiente: Ambiente, antes?: Antes | null): TelaPronta[] {
  const nomes = nomesDe(p.telas), conta: Conta = { ambiente, casa: p.casa };
  return p.telas.map((t) => {
    const k = `${ambiente}|${p.casa}|${nomes.get(t.chave)}`, ja = prontas.get(t); if (ja && ja.k === k && ja.antes === antes) return ja.t;
    const r = tela(t); prontas.set(t, { k, antes, t: r }); return r;
  });
  function tela(t: TelaDebug): TelaPronta {
    const achados = t.prova && !t.pedeEntrada ? achadosUmaVez(t.prova, conta) : [], v = t.estado === 'vista' ? antes?.telas[t.chave] : undefined;
    const havia = new Set(v?.achados.flatMap((a) => a.marcas)), ha = new Set(achados.flatMap((a) => a.itens.map((i) => i.marca)));
    return { ...t, nome: nomes.get(t.chave)!, achados, saude: saudeDe(t, achados), novos: v ? achados.filter((a) => a.itens.every((i) => !havia.has(i.marca))).map((a) => a.id) : [], resolvidos: v ? v.achados.filter((a) => a.peso !== 'dica' && a.marcas.every((m) => !ha.has(m))).map((a) => a.titulo) : [] };
  }
}
export const paraComparar = (telas: TelaPronta[], quando: number): Antes => ({ quando, telas: Object.fromEntries(telas.filter((t) => t.estado === 'vista').map((t) => [t.chave, { saude: t.saude, achados: t.achados.map((a) => ({ marcas: a.itens.map((i) => i.marca), titulo: a.titulo, peso: a.peso })) }])) });

/* ---------- contas ---------- */
export type Contas = { boa: number; atencao: number; quebrada: number; outras: number; vistas: number; fila: number };
export function contas(telas: TelaPronta[]): Contas {
  const c: Contas = { boa: 0, atencao: 0, quebrada: 0, outras: 0, vistas: 0, fila: 0 };
  for (const t of telas) { if (t.estado !== 'vista') { c.fila++; continue; } c.vistas++; if (t.saude === 'boa' || t.saude === 'atencao' || t.saude === 'quebrada') c[t.saude]++; else c.outras++; }
  return c;
}
/** O mesmo problema em várias telas (o menu com um texto cortado, a API que falha em todas) é um problema só. */
export type Problema = { id: string; achado: Achado; telas: string[]; novo: boolean };
export function problemas(telas: TelaPronta[]): Problema[] {
  const m = new Map<string, Problema>();
  for (const t of telas) for (const a of t.achados) { const k = `${a.regra}\n${a.itens.map((i) => i.marca).sort().join('\n')}`, x = m.get(k), novo = t.novos.includes(a.id); if (x) { x.telas.push(t.chave); x.novo ||= novo; } else m.set(k, { id: k, achado: a, telas: [t.chave], novo }); }
  return [...m.values()].sort((a, b) => PESO[a.achado.peso] - PESO[b.achado.peso] || b.telas.length - a.telas.length);
}

/** Uma API, como as telas a viram. */
export type Api = { nome: string; telas: string[]; vezes: number; falhas: number; lentas: number; /** O tempo do meio, e o pior (ms). */ meio: number; pior: number; saude: 'quebrada' | 'atencao' | 'boa'; /** A última resposta que não foi boa. */ ruim?: Pedido };
export function apisDe(telas: TelaPronta[]): Api[] {
  const m = new Map<string, { p: Pedido; t: string }[]>();
  for (const t of telas) for (const p of t.prova?.pedidos ?? []) if (p.metodo !== 'OPTIONS') { const l = m.get(p.nome); if (l) l.push({ p, t: t.chave }); else m.set(p.nome, [{ p, t: t.chave }]); }
  return [...m].map(([nome, l]): Api => {
    const ms = l.map((x) => x.p.ms).sort((a, b) => a - b), ruins = l.filter((x) => falhaDe(x.p)), graves = ruins.filter((x) => !['permissao', 'nao-existe', 'limite'].includes(falhaDe(x.p))), lentas = l.filter((x) => !falhaDe(x.p) && x.p.ms > 2500).length;
    return { nome, telas: [...new Set(l.map((x) => x.t))], vezes: l.length, falhas: ruins.length, lentas, meio: ms[Math.floor(ms.length / 2)], pior: ms[ms.length - 1], saude: graves.length ? 'quebrada' : ruins.length || lentas ? 'atencao' : 'boa', ...(ruins.length ? { ruim: (graves[0] ?? ruins[0]).p } : {}) };
  }).sort((a, b) => ({ quebrada: 0, atencao: 1, boa: 2 })[a.saude] - ({ quebrada: 0, atencao: 1, boa: 2 })[b.saude] || b.telas.length - a.telas.length || a.nome.localeCompare(b.nome));
}

/* ---------- em palavras ---------- */
const n = (q: number, um: string, mais: string) => `${q} ${q === 1 ? um : mais}`;
/** Numa tela sem problema, o que foi conferido. "Está boa" sem dizer por quê não convence ninguém. */
export function conferido(p: Prova): string[] {
  const o = p.olhar, l: string[] = []; if (!o) return l; const ok = p.pedidos.filter((x) => !falhaDe(x) && x.metodo !== 'OPTIONS').length, c = p.pecas ?? [], bot = c.filter((x) => x.tipo === 'botao').length, cam = c.filter((x) => x.tipo === 'campo' || x.tipo === 'filtro').length;
  l.push(p.maior ? `Abriu em ${seg(p.maior)}.` : 'Abriu.'); if (ok) l.push(`${n(ok, 'pedido à API respondeu bem', 'pedidos à API responderam bem')}.`); if (!p.erros.length) l.push('O programa rodou sem erro.');
  l.push(`${bot || cam ? `${[bot && n(bot, 'botão', 'botões'), cam && n(cam, 'campo', 'campos')].filter(Boolean).join(' e ')} no lugar, e nada` : 'Nada'} cortado nem por cima de outro.`); return l;
}
export type Resumo = { titulo: string; linhas: string[]; /** A tela por onde começar. */ comece?: { chave: string; nome: string; porque: string } };
/** O resumo do próprio trama, sem IA. `limites`: o que esta passada não viu, dito com todas as letras. */
export function resumoDe(p: Passada, telas: TelaPronta[]): Resumo {
  const c = contas(telas), pr = problemas(telas).filter((x) => x.achado.peso !== 'dica'), feitas = c.boa + c.atencao + c.quebrada, linhas: string[] = [];
  if (p.fim === 'caiu' && !abertas(p)) return { titulo: 'O sistema não respondeu', linhas: [telas[0]?.achados[0]?.diz ?? 'Confira se ele está no ar e veja de novo.'] };
  if (p.fim === 'entrar' && !feitas) return { titulo: 'O sistema pede para entrar', linhas: ['Entre com a sua conta de teste. O trama não vê a sua senha.'] };
  if (c.quebrada || c.atencao) linhas.push(`Abri ${n(feitas, 'tela', 'telas')}: ${[c.boa && `${c.boa} ${c.boa === 1 ? 'boa' : 'boas'}`, c.atencao && `${c.atencao} com atenção`, c.quebrada && n(c.quebrada, 'quebrada', 'quebradas')].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1')}.`);
  else if (feitas) linhas.push(`Abri ${n(feitas, 'tela', 'telas')} e não achei problema. ${feitas === 1 ? 'Ela abre, responde e aparece inteira.' : 'Todas abrem, respondem e aparecem inteiras.'}`);
  const novos = pr.filter((x) => x.novo).length, resolvidos = telas.reduce((s, t) => s + t.resolvidos.length, 0);
  if (novos || resolvidos) linhas.push(`Desde a passada anterior: ${[resolvidos && n(resolvidos, 'resolvido', 'resolvidos'), novos && n(novos, 'novo', 'novos')].filter(Boolean).join(' e ')}.`);
  const pior = pr[0], onde = pior && telas.find((t) => t.chave === pior.telas[0]);
  return { titulo: !feitas ? 'Nenhuma tela aberta ainda' : c.quebrada ? n(c.quebrada, 'tela quebrada', 'telas quebradas') : c.atencao ? n(c.atencao, 'tela pede atenção', 'telas pedem atenção') : 'Tudo funcionando', linhas, ...(onde ? { comece: { chave: onde.chave, nome: onde.nome, porque: pior.achado.titulo } } : {}) };
}
/** O que a passada não cobre. Dizer que está tudo certo sem dizer o que não foi visto seria mentira. */
export function limitesDe(p: Passada, telas: TelaPronta[]): string[] {
  const l: string[] = [], seg_ = new Set(telas.flatMap((t) => (t.prova?.segurados ?? []).filter((s) => s.porque === 'grava').map((s) => s.pedido))), fila = naFila(p);
  if (p.fim === 'limite') l.push(`Sobraram ${n(fila, 'tela', 'telas')}: a passada parou no limite de ${p.limite}.`); else if (p.fim && p.fim !== 'completa' && fila && vistas(p)) l.push(`Sobraram ${n(fila, 'tela', 'telas')} sem abrir.`);
  if (seg_.size) l.push(`${n(seg_.size, 'pedido que parece gravar ficou segurado', 'pedidos que parecem gravar ficaram segurados')}.`);
  if (p.pulados.length) l.push(`${n(p.pulados.length, 'endereço que parece sair, apagar ou baixar não foi aberto', 'endereços que parecem sair, apagar ou baixar não foram abertos')}.`);
  l.push('Nenhum botão foi apertado e nenhum formulário foi enviado: o que só acontece depois de um clique não entrou.'); return l;
}
