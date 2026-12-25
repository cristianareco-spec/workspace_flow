/**
 * A saúde do sistema: em que pé está cada tela e cada API, o mesmo problema junto quando aparece em várias telas, o que mudou
 * desde a passada anterior e o resumo em palavras. Nada de nota mágica: são contagens, e a pessoa vê de onde cada uma saiu.
 */
import { achadosDe, falhaDe, PESO, seg, type Conta } from './achados.ts';
import { achadosApi } from './api.ts';
import { chamadaDe, enderecoDa, porqueNao } from './descricao.ts';
import { abertas, vistas, naFila, type Passada, type TelaDebug } from './passada.ts';
import type { Achado, Ambiente, ApiLigada, ChamadaApi, Pedido, Prova, RespostaApi } from './tipos.ts';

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
/**
 * O mesmo problema em várias telas (o menu com um texto cortado, a API que falha em todas) é um problema só. `api`: a chamada,
 * quando a API está ligada. `soApi`: só a conferência da API viu, e `telas` são as que usam a chamada, mesmo sem mostrar nada.
 */
export type Problema = { id: string; achado: Achado; telas: string[]; novo: boolean; api?: string; soApi?: boolean };
export function problemas(telas: TelaPronta[], api?: ApiLigada | null): Problema[] {
  const m = new Map<string, Problema>();
  for (const t of telas) for (const a of t.achados) {
    const k = `${a.regra}\n${a.itens.map((i) => i.marca).sort().join('\n')}`, x = m.get(k), novo = t.novos.includes(a.id); if (x) { x.telas.push(t.chave); x.novo ||= novo; continue; }
    const p = api && a.api ? t.prova?.pedidos.find((y) => y.nome === a.api) : undefined, c = p && chamadaDe(api!, p.metodo, p.url); m.set(k, { id: k, achado: a, telas: [t.chave], novo, ...(c ? { api: c.nome } : {}) });
  }
  // o que só a conferência da API viu. O erro que uma tela também mostrou é o mesmo problema, contado uma vez
  const ja = new Set([...m.values()].map((x) => `${x.achado.regra}\n${x.api}`));
  for (const c of api?.chamadas ?? []) { const r = api!.respostas[c.nome]; if (r) for (const a of achadosApi(c, r)) if (!ja.has(`${a.regra}\n${c.nome}`)) m.set(a.id, { id: a.id, achado: a, telas: telasQuePedem(telas, api!, c), novo: !!r.novos?.includes(a.id), api: c.nome, soApi: true }); }
  return [...m.values()].sort((a, b) => PESO[a.achado.peso] - PESO[b.achado.peso] || b.telas.length - a.telas.length);
}
/** Os problemas de uma tela só, para mandar consertar só ela. O que só a conferência da API viu se conserta pela chamada. */
export const problemasDaTela = (telas: TelaPronta[], api: ApiLigada | null, chave: string): Problema[] => problemas(telas, api).flatMap((x) => (!x.soApi && x.achado.peso !== 'dica' && x.telas.includes(chave) ? [{ ...x, telas: [chave] }] : []));
/** Os endereços que as telas leram: servem de valor para a conferência da API. */
export const vistosDe = (telas: Pick<TelaDebug, 'prova'>[]): string[] => [...new Set(telas.flatMap((t) => (t.prova?.pedidos ?? []).filter((p) => p.metodo === 'GET').map((p) => p.url)))];
const telasQuePedem = (telas: TelaPronta[], api: ApiLigada, c: ChamadaApi) => telas.filter((t) => t.prova?.pedidos.some((p) => chamadaDe(api, p.metodo, p.url) === c)).map((t) => t.chave);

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

/** Uma linha da lista de APIs. `nao`: por que ela não foi conferida: grava, parece executar uma ação, falta um valor, ou ainda não chegou a vez. */
export type LinhaApi = Omit<Api, 'saude'> & { saude: Api['saude'] | 'nao'; nao?: 'fila' | 'falta' | 'grava' | 'acao'; falta?: string[]; /** A conferência ainda não fez esta chamada, mesmo que uma tela já tenha pedido. */ resta?: true; ch?: ChamadaApi; r?: RespostaApi; achados: Achado[] };
export const saudeApi = (achados: Achado[]): Api['saude'] => (achados.some((a) => a.peso === 'quebra') ? 'quebrada' : achados.some((a) => a.peso === 'atencao') ? 'atencao' : 'boa');
const ORDEM = { quebrada: 0, atencao: 1, boa: 2, nao: 3 }, ORDEM_NAO = { fila: 0, falta: 1, grava: 2, acao: 3 };
/** Uma lista só: o que as telas pediram e o que a descrição da API promete. A mesma chamada, vista dos dois jeitos, é uma linha. */
export function juntarApis(telas: TelaPronta[], api?: ApiLigada | null): LinhaApi[] {
  const vistas_ = apisDe(telas); if (!api) return vistas_.map((x): LinhaApi => ({ ...x, achados: [] }));
  const vistos = vistosDe(telas), daTela = new Map<string, ChamadaApi | undefined>(), dela = new Map<ChamadaApi, Api[]>(), soltas: Api[] = [];
  for (const t of telas) for (const p of t.prova?.pedidos ?? []) if (!daTela.has(p.nome)) daTela.set(p.nome, chamadaDe(api, p.metodo, p.url));
  for (const x of vistas_) { const c = daTela.get(x.nome); if (c) dela.set(c, [...(dela.get(c) ?? []), x]); else soltas.push(x); }
  const l = api.chamadas.map((ch): LinhaApi => {
    const x = dela.get(ch) ?? [], r = api.respostas[ch.nome], achados = r ? achadosApi(ch, r) : [], porque = porqueNao(ch), e = porque || r || x.length ? null : enderecoDa(ch, api, { vistos, ids: {} }), falta = e && 'falta' in e && api.conferida ? e.falta : undefined;
    const saudes: Api['saude'][] = [...x.map((y) => y.saude), ...(r && !r.recusa ? [saudeApi(achados)] : [])];
    const saude: LinhaApi['saude'] = saudes.length ? saudes.sort((a, b) => ORDEM[a] - ORDEM[b])[0] : 'nao', ms = [...x.map((y) => y.pior), ...(r && !r.recusa ? [r.ms] : [])];
    return { nome: ch.nome, telas: [...new Set(x.flatMap((y) => y.telas))], vezes: x.reduce((s, y) => s + y.vezes, 0), falhas: x.reduce((s, y) => s + y.falhas, 0), lentas: x.reduce((s, y) => s + y.lentas, 0), meio: x[0]?.meio ?? r?.ms ?? 0, pior: Math.max(0, ...ms), saude, ch, ...(r ? { r } : {}), achados, ...(x.find((y) => y.ruim) ? { ruim: x.find((y) => y.ruim)!.ruim } : {}), ...(!porque && !r && !falta ? { resta: true as const } : {}), ...(saude === 'nao' ? { nao: porque || (falta ? 'falta' : 'fila'), ...(falta ? { falta } : {}) } : {}) };
  });
  return [...l, ...soltas.map((x): LinhaApi => ({ ...x, achados: [] }))].sort((a, b) => ORDEM[a.saude] - ORDEM[b.saude] || (a.nao ? ORDEM_NAO[a.nao] : 0) - (b.nao ? ORDEM_NAO[b.nao] : 0) || b.telas.length - a.telas.length || a.nome.localeCompare(b.nome));
}
export type ContasApi = { boa: number; atencao: number; quebrada: number; grava: number; acao: number; falta: number; fila: number };
export function contasApi(l: LinhaApi[]): ContasApi { const c: ContasApi = { boa: 0, atencao: 0, quebrada: 0, grava: 0, acao: 0, falta: 0, fila: 0 }; for (const x of l) { if (x.saude !== 'nao') c[x.saude]++; else c[x.nao!]++; } return c; }

/* ---------- em palavras ---------- */
const n = (q: number, um: string, mais: string) => `${q} ${q === 1 ? um : mais}`;
/** Numa tela sem problema, o que foi conferido. "Está boa" sem dizer por quê não convence ninguém. */
export function conferido(p: Prova): string[] {
  const o = p.olhar, l: string[] = []; if (!o) return l; const ok = p.pedidos.filter((x) => !falhaDe(x) && x.metodo !== 'OPTIONS').length, c = p.pecas ?? [], bot = c.filter((x) => x.tipo === 'botao').length, cam = c.filter((x) => x.tipo === 'campo' || x.tipo === 'filtro').length;
  l.push(p.maior ? `Abriu em ${seg(p.maior)}.` : 'Abriu.'); if (ok) l.push(`${n(ok, 'pedido à API respondeu bem', 'pedidos à API responderam bem')}.`); if (!p.erros.length) l.push('O programa rodou sem erro.');
  l.push(`${bot || cam ? `${[bot && n(bot, 'botão', 'botões'), cam && n(cam, 'campo', 'campos')].filter(Boolean).join(' e ')} no lugar, e nada` : 'Nada'} cortado nem por cima de outro.`); return l;
}
export type Resumo = { titulo: string; linhas: string[]; /** A tela por onde começar. Quando o pior é de uma chamada que nenhuma tela mostra, `api` é ela, e `chave` fica vazia. */ comece?: { chave: string; nome: string; porque: string; api?: string } };
/** O resumo do próprio trama, sem IA. `limites`: o que esta passada não viu, dito com todas as letras. */
export function resumoDe(p: Passada, telas: TelaPronta[], api?: ApiLigada | null): Resumo {
  const c = contas(telas), pr = problemas(telas, api).filter((x) => x.achado.peso !== 'dica'), daApi = pr.filter((x) => x.soApi).length, feitas = c.boa + c.atencao + c.quebrada, linhas: string[] = [];
  if (p.fim === 'caiu' && !abertas(p)) return { titulo: 'O sistema não respondeu', linhas: [telas[0]?.achados[0]?.diz ?? 'Confira se ele está no ar e veja de novo.'] };
  if (p.fim === 'entrar' && !feitas) return { titulo: 'O sistema pede para entrar', linhas: ['Entre com a sua conta de teste. O trama não vê a sua senha.'] };
  if (c.quebrada || c.atencao) linhas.push(`Abri ${n(feitas, 'tela', 'telas')}: ${[c.boa && `${c.boa} ${c.boa === 1 ? 'boa' : 'boas'}`, c.atencao && `${c.atencao} com atenção`, c.quebrada && n(c.quebrada, 'quebrada', 'quebradas')].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1')}.`);
  else if (feitas) linhas.push(`Abri ${n(feitas, 'tela', 'telas')} e não achei problema. ${feitas === 1 ? 'Ela abre, responde e aparece inteira.' : 'Todas abrem, respondem e aparecem inteiras.'}`);
  const k = contasApi(api ? juntarApis([], api) : []), feitasApi = k.boa + k.atencao + k.quebrada;
  if (feitasApi) linhas.push(`Conferi ${n(feitasApi, 'chamada', 'chamadas')} da API${daApi ? `: ${n(daApi, 'problema que nenhuma tela mostra', 'problemas que nenhuma tela mostra')}` : k.atencao + k.quebrada ? ': os problemas dela já aparecem nas telas' : ' e não achei problema'}.`);
  const novos = pr.filter((x) => x.novo).length, resolvidos = telas.reduce((s, t) => s + t.resolvidos.length, 0) + Object.values(api?.respostas ?? {}).reduce((s, r) => s + (r.resolvidos?.length ?? 0), 0);
  if (novos || resolvidos) linhas.push(`Desde a passada anterior: ${[resolvidos && n(resolvidos, 'resolvido', 'resolvidos'), novos && n(novos, 'novo', 'novos')].filter(Boolean).join(' e ')}.`);
  const pior = pr[0], onde = pior && !pior.soApi && telas.find((t) => t.chave === pior.telas[0]);
  return { titulo: !feitas ? 'Nenhuma tela aberta ainda' : c.quebrada ? n(c.quebrada, 'tela quebrada', 'telas quebradas') : c.atencao ? n(c.atencao, 'tela pede atenção', 'telas pedem atenção') : daApi ? n(daApi, 'problema na API', 'problemas na API') : 'Tudo funcionando', linhas, ...(onde ? { comece: { chave: onde.chave, nome: onde.nome, porque: pior.achado.titulo } } : pior?.soApi ? { comece: { chave: '', nome: pior.api!, porque: pior.achado.titulo, api: pior.api } } : {}) };
}
/** O que a passada não cobre. Dizer que está tudo certo sem dizer o que não foi visto seria mentira. */
export function limitesDe(p: Passada, telas: TelaPronta[], api?: ApiLigada | null): string[] {
  const l: string[] = [], seg_ = new Set(telas.flatMap((t) => (t.prova?.segurados ?? []).filter((s) => s.porque === 'grava').map((s) => s.pedido))), fila = naFila(p);
  if (p.fim === 'limite') l.push(`Sobraram ${n(fila, 'tela', 'telas')}: a passada parou no limite de ${p.limite}.`); else if (p.fim && p.fim !== 'completa' && fila && vistas(p)) l.push(`Sobraram ${n(fila, 'tela', 'telas')} sem abrir.`);
  if (seg_.size) l.push(`${n(seg_.size, 'pedido que parece gravar ficou segurado', 'pedidos que parecem gravar ficaram segurados')}.`);
  if (p.pulados.length) l.push(`${n(p.pulados.length, 'endereço que parece apagar, enviar, baixar ou sair não foi aberto', 'endereços que parecem apagar, enviar, baixar ou sair não foram abertos')}.`);
  if (api && Object.keys(api.respostas).length) {
    const daqui = juntarApis(telas, api), k = contasApi(daqui), fora = k.grava + k.acao, resta = daqui.filter((x) => x.resta).length;
    if (resta) l.push(`${resta === 1 ? 'Falta 1 chamada' : `Faltam ${resta} chamadas`} da API: a conferência parou antes do fim.`);
    if (fora) l.push(`${n(fora, 'chamada da API grava, sai ou baixa, e não foi feita', 'chamadas da API gravam, saem ou baixam, e não foram feitas')}.`);
    if (k.falta) l.push(`${n(k.falta, 'chamada da API ficou sem conferir: falta um valor, e o trama não inventa', 'chamadas da API ficaram sem conferir: falta um valor, e o trama não inventa')}.`);
    if (api.sobrou) l.push(`A descrição da API tem mais ${n(api.sobrou, 'chamada', 'chamadas')} do que cabem aqui.`);
  }
  l.push('Nenhum botão foi apertado e nenhum formulário foi enviado: o que só acontece depois de um clique não entrou.'); return l;
}
