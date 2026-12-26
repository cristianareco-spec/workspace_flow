/**
 * O Debug para a IA (0.44): a cola entre o que a passada viu e as ferramentas `ver_debug`, `consertar_debug` e `conferir_debug`
 * (electron/tools.cjs). As contas e os textos são de data/debug/texto.ts. Vale para qualquer IA: a da conversa do trama e as de fora.
 *
 * O que vale aqui:
 *  - a IA só vê um sistema que a pessoa pôs no Debug, e só depois do "sim" dela numa pergunta protegida (electron/agente.cjs);
 *  - pôr sistema na lista, ligar a API, entrar na conta, mudar a segurança e olhar o que é de verdade é só da pessoa;
 *  - conferir de novo só olha, como na passada. O conserto é uma proposta: quem começa é a pessoa;
 *  - ela recebe a conclusão pronta, sem foto: não precisa abrir página nem procurar onde clicar;
 *  - os números ("P3", "T5") não trocam de dono, e tudo o que sai, até a frase de um erro, passa pela limpeza (data/debug/limpeza.ts).
 */
import { normPropostas, useFrotaIA } from '../../data/frotaIA';
import { NOME_FROTA } from '../../data/agentesFrota';
import { nomeDaRaiz } from '../../data/comecar';
import { projetosDaFrota, useFrota } from '../../data/frotaStore';
import { recusaDaIA } from '../../data/travas';
import { desktop } from '../../platform';
import { abertas, vistas } from '../../data/debug/passada';
import { alvosDoConserto, faltaPublicar, jaTentaram, naoBastaram } from '../../data/debug/conserto';
import { tudoLimpo } from '../../data/debug/limpeza';
import { juntarApis, nomeSaude, NOME_SAUDE, type Problema, type TelaPronta } from '../../data/debug/saude';
import { deVerdade } from '../../data/debug/sistema';
import { acharApi, acharSistema, acharTela, alvosIA, apiIA, conferidoApiIA, conferidoIA, DO_SISTEMA, numerar, pedidoConserto, problemasIA, refDaTela, refDoProblema, sistemaIA, sistemasIA, telaIA, telasQueHa, type Numeros } from '../../data/debug/texto';
import { quemE } from '../../data/debug/quem';
import type { Sistema } from '../../data/debug/tipos';
import { consertosDe, doProblema, haAlvo, sozinho } from './consertos';
import { abrirDebug, cacar, conferir, corridaDe, lerCorrida, telasDe, useDebug } from './corrida';
import { EXEMPLO } from './motorExemplo';

type Rec = Record<string, unknown>;
type Via = 'app' | 'mcp';
type Saida = { output: Rec; summary: string };
/** Quanto uma chamada espera as telas abrirem. Passou disso, a IA volta a perguntar: a conversa não fica presa. */
const ESPERA = 45_000, MAX_TELAS = 20;
const txt = (x: unknown) => (typeof x === 'string' ? x.trim().slice(0, 300) : ''), lista = (x: unknown) => (Array.isArray(x) ? x : typeof x === 'string' ? [x] : []).map(txt).filter(Boolean).slice(0, 40);
const conta = (n: number, um: string, mais: string) => `${n} ${n === 1 ? um : mais}`;
const aTempo = (p: Promise<unknown>) => Promise.race([p.then(() => true), new Promise<boolean>((r) => { window.setTimeout(() => r(false), ESPERA); })]);

/** Os números de cada sistema, enquanto o trama está aberto. São os mesmos para qualquer IA: uma lê, a pessoa troca de IA, e "P3" continua sendo o P3. */
const vistos = new Map<string, Numeros>();
function numeros(s: Sistema): Numeros {
  const c = corridaDe(s.id), k = `${s.id} ${c.passada?.casa ?? ''}`, n = numerar(vistos.get(k), telasDe(s, c), c.api); vistos.set(k, n); return n;
}

/** O sistema de que se fala. O exemplo só entra quando a pessoa ainda não pôs nenhum. */
async function qual(q: string): Promise<{ s: Sistema } | { todos: Sistema[] }> {
  await abrirDebug(); const { erro, sistemas } = useDebug.getState(); if (erro) throw new Error(erro);
  const dela = sistemas.filter((s) => s.id !== EXEMPLO), todos = dela.length ? dela : sistemas, l = acharSistema(todos, q);
  if (q && !l.length) throw new Error(`Não achei "${q.slice(0, 80)}" no Debug. Há: ${todos.map((s) => s.nome).join(', ') || 'nenhum sistema'}.`);
  return l.length === 1 ? { s: l[0] } : { todos: l };
}
/** Sem o "sim" da pessoa, a IA não sabe nada do sistema além do nome. */
async function liberar(s: Sistema, via: Via) {
  if (s.id === EXEMPLO || !desktop?.agente) return;
  if (!await desktop.agente.permitir(`debug:${s.id}`, 'ler', via)) throw new Error('A pessoa não liberou este sistema. Não tente de novo agora: diga o que você faria e peça para ela liberar.');
}
/** `faz`: vai mexer em alguma coisa, e não só ler. Isso é do tramapify. dev, menos no exemplo. */
async function um(args: Rec, via: Via, faz: (s: Sistema) => void): Promise<Sistema> {
  const x = await qual(txt(args.sistema)); if ('todos' in x) throw new Error(x.todos.length ? `Há mais de um sistema assim no Debug: ${x.todos.map((s) => s.nome).join(', ')}. Diga qual em sistema.` : 'Não há sistema no Debug. A pessoa põe o endereço dele em Debug → Novo sistema.');
  const nao = x.s.id === EXEMPLO ? null : recusaDaIA('dev'); if (nao) throw new Error(nao);
  faz(x.s); await liberar(x.s, via); await lerCorrida(x.s.id); return x.s;
}

/** Em que pé estão os consertos: o que já foi proposto, o que um agente está mexendo e o que falta conferir. */
function andamento(s: Sistema, telas: TelaPronta[], num: Numeros) {
  const c = corridaDe(s.id), k = consertosDe(c.consertos, c.passada?.telas, useFrota.getState().lista, c.api), pr = problemasIA(telas, c.api), ref = (x: Problema) => refDoProblema(num, x.id);
  const ativos = pr.flatMap((x) => { const e = doProblema(k.problemas, x); return e && e.estado !== 'pronto' ? [{ x, e }] : []; }), pedidos = new Set(useFrotaIA.getState().propostas.flatMap((p) => (p.debug?.sistema === s.id ? p.debug.quais : []))), propostos = pr.filter((x) => pedidos.has(x.id));
  const mexendo = ativos.map(({ x, e }) => `${ref(x)} · ${e.agente ? NOME_FROTA[e.agente] : 'um agente'} ${e.estado === 'espera' ? 'espera a pessoa na Frota' : 'está consertando'}`), pronto = (m: typeof k.telas) => [...m].flatMap(([q, e]) => (e.estado === 'pronto' ? [q] : [])), falta = [...pronto(k.telas).map((q) => refDaTela(num, q)), ...pronto(k.apis)].filter(Boolean);
  // o conserto entrou no projeto, a tela foi olhada depois, e o problema continua lá
  const resistem = pr.flatMap((x) => { const n = !!doProblema(k.problemas, x) ? 0 : naoBastaram(c.consertos, x, telas, c.api, useFrota.getState().lista).length; return n ? [`${ref(x)} · ${conta(n, 'conserto', 'consertos')}`] : []; });
  // o conserto está no projeto deste computador, e o erro vem de outro endereço: não é que ele não bastou
  const publicar = pr.filter((x) => doProblema(k.problemas, x)?.fora || (!doProblema(k.problemas, x) && faltaPublicar(c.consertos, x, telas, c.api, useFrota.getState().lista).length)).map(ref);
  return { ocupados: new Set([...ativos.map(({ x }) => x.id), ...propostos.map((x) => x.id)]), diz: { ...(mexendo.length ? { em_conserto: mexendo } : {}), ...(propostos.length ? { conserto_proposto: propostos.map(ref) } : {}), ...(falta.length ? { falta_conferir: falta } : {}), ...(c.esperando ? { confere_sozinho: 'O conserto acabou de entrar no projeto, e o trama confere sozinho em instantes. Chame ver_debug de novo daqui a pouco.' } : {}), ...(resistem.length ? { continua_depois_do_conserto: resistem } : {}), ...(publicar.length ? { espera_a_publicacao: publicar } : {}) } };
}
/** O que está acontecendo agora, e o que só a pessoa resolve. */
function agora(s: Sistema): Rec {
  const c = corridaDe(s.id), p = c.passada;
  if (c.andando === 'passada' && p) return { andamento: `Abrindo as telas: ${vistas(p)} de ${Math.min(p.telas.length, p.limite)} até agora. Chame de novo em alguns segundos.` };
  if (c.andando === 'conferindo') return { andamento: `Conferindo ${conta(c.refazendo.length, 'tela', 'telas')} de novo. Chame de novo em alguns segundos.` };
  if (c.andando === 'api') return { andamento: `${c.daApi ? `Conferindo a API: ${c.daApi.foram} de ${conta(c.daApi.de, 'chamada', 'chamadas')}` : 'Começando a conferir a API'}. Chame de novo em alguns segundos.` };
  if (c.aviso?.tipo === 'entrar' || p?.fim === 'entrar') return { precisa_da_pessoa: 'O sistema pede para entrar. Só ela entra, no Debug: a senha não passa por você.' };
  if (c.aviso?.tipo === 'api' && c.aviso.faz !== 'conferir') return { precisa_da_pessoa: `${c.aviso.diz} Só ela faz isso, no Debug: nem a senha nem a chave passam por você.` };
  return c.aviso ? { aviso_do_debug: c.aviso.diz } : {};
}

async function ver(args: Rec, via: Via): Promise<Saida> {
  const x = await qual(txt(args.sistema));
  if ('todos' in x) return x.todos.length ? { output: { sistemas: sistemasIA(x.todos, Date.now()), proximo_passo: 'Diga qual em sistema.' }, summary: `Viu ${conta(x.todos.length, 'sistema', 'sistemas')} no Debug` } : { output: { sistemas: [], como_comecar: 'A pessoa abre o Debug, no menu do tramapify. dev, e põe o endereço do sistema em Novo sistema.' }, summary: 'Nenhum sistema no Debug' };
  const { s } = x; await liberar(s, via); await lerCorrida(s.id); const c = corridaDe(s.id), telas = telasDe(s, c), num = numeros(s), exemplo = s.id === EXEMPLO ? { exemplo: 'É um sistema inventado, para mostrar como o Debug funciona.' } : {};
  if (!c.passada || !vistas(c.passada)) return { output: { sistema: s.nome, ...exemplo, ...agora(s), ...(c.andando ? {} : { ainda_nao_visto: 'Nenhuma tela foi aberta ainda.', proximo_passo: s.ambiente === 'producao' ? 'É o sistema de verdade: quem começa é a pessoa, no Debug.' : 'conferir_debug com tudo abre as telas.' }) }, summary: `Olhou ${s.nome} no Debug` };
  const api = txt(args.api);
  if (api) {
    const linhas = juntarApis(telas, c.api), l = acharApi(linhas, api);
    if (!l) throw new Error(c.api ? `Não achei a chamada "${api.slice(0, 80)}". ${DO_SISTEMA} Há: ${linhas.slice(0, 60).map((x) => x.nome.slice(0, 200)).join(', ')}.` : `Nenhuma tela fez a chamada "${api.slice(0, 80)}", e a API deste sistema não está ligada ao Debug. Quem liga é a pessoa, no botão Ligar a API.`);
    return { output: { ...apiIA(l, telas, num), ...exemplo, ...agora(s) }, summary: `Viu ${l.nome.slice(0, 80)} no Debug: ${l.saude === 'nao' ? 'não conferida' : NOME_SAUDE[l.saude]}` };
  }
  const q = txt(args.tela);
  if (q) { const t = acharTela(telas, q, num); if (!t) throw new Error(`Não achei a tela "${q.slice(0, 80)}". ${DO_SISTEMA} Há: ${telasQueHa(telas, num)}.`); return { output: { ...telaIA(t, telas, num), ...exemplo, ...agora(s) }, summary: `Viu ${refDaTela(num, t.chave)} no Debug: ${nomeSaude(t)}` }; }
  const pr = problemasIA(telas, c.api), a = andamento(s, telas, num);
  return { output: { ...sistemaIA(s, c.passada, telas, c.api, num), ...exemplo, ...a.diz, ...agora(s), ...(pr.length ? { proximo_passo: `Para ver a prova, ver_debug com a tela${c.api ? ', ou com a chamada em api' : ''}. Para propor o conserto, consertar_debug com os números dos problemas. Depois que ele estiver no projeto, conferir_debug.` } : {}) }, summary: pr.length ? `Viu ${conta(pr.length, 'problema', 'problemas')} em ${s.nome}` : `Viu ${s.nome} no Debug` };
}

async function consertar(args: Rec, via: Via): Promise<Saida> {
  const s = await um(args, via, (x) => { if (x.id === EXEMPLO) throw new Error('Este é o sistema de exemplo: nele, quem manda consertar é a pessoa, no botão do Debug.'); }), telas = telasDe(s, corridaDe(s.id)), pr = problemasIA(telas, corridaDe(s.id).api);
  if (!pr.length) throw new Error('O Debug não achou problema neste sistema. Veja com ver_debug.');
  const num = numeros(s), ref = (x: Problema) => refDoProblema(num, x.id), deAgora = () => pr.slice(0, 40).map(ref).join(', ');
  // o problema que ela leu, como está agora: o texto do erro pode ter mudado, mas na mesma tela e do mesmo tipo é o mesmo
  const agoraE = (v?: Problema) => v && (pr.find((x) => x.id === v.id) ?? pr.find((x) => x.achado.regra === v.achado.regra && x.api === v.api && (x.soApi ? v.soApi : x.telas.some((t) => v.telas.includes(t)))));
  const lidos = lista(args.problemas).map((q) => { const i = Number(/^p?(\d{1,4})$/i.exec(q)?.[1] ?? 0), v = num.problemas[i - 1]; return { q: v ? `P${i}` : q, v, x: agoraE(v) }; }), ruins = lidos.filter((l) => !l.v).map((l) => l.q), idos = lidos.filter((l) => l.v && !l.x).map((l) => l.q);
  if (!lidos.length || ruins.length) throw new Error(`${ruins.length ? `Não há ${ruins.join(', ')}. ` : ''}Diga os números que vieram em ver_debug: ${deAgora()}.`);
  if (idos.length) throw new Error(`${idos.join(', ')} não ${idos.length > 1 ? 'aparecem' : 'aparece'} mais: já ${idos.length > 1 ? 'foram resolvidos' : 'foi resolvido'}. Os de agora: ${deAgora()}.`);
  const quais = [...new Set(lidos.map((l) => l.x!))], { ocupados } = andamento(s, telas, num), ja = quais.filter((x) => ocupados.has(x.id)).map(ref); if (ja.length) throw new Error(`${ja.join(', ')} já ${ja.length > 1 ? 'estão' : 'está'} numa proposta ou com um agente. Veja em ver_debug.`);
  // o sistema deste computador já diz a pasta dele, mesmo que a Frota nunca tenha trabalhado nela. Sem isso e sem a IA dizer o projeto, a pessoa escolhe: ninguém adivinha onde mexer
  const pedido = txt(args.projeto), dele = s.root ? [[s.root, nomeDaRaiz(s.root)] as [string, string]] : [], nome = pedido || (dele[0]?.[1] ?? ''), todos = pedido ? projetosDaFrota() : dele;
  const [p] = normPropostas({ projeto: nome, tarefas: [{ titulo: quais.length === 1 ? quais[0].achado.titulo : `${quais[0].achado.titulo} e mais ${quais.length - 1}`, pedido: pedidoConserto(s, telas, quais, jaTentaram(corridaDe(s.id).consertos, quais, telas, corridaDe(s.id).api, useFrota.getState().lista)), agente: args.agente }] }, nome ? todos : [], Date.now());
  const alvos = alvosDoConserto(quais), d = corridaDe(s.id), so = sozinho(s, alvos, telas, d.api), resta = so.telas.length < alvos.telas.length || so.apis.length < alvos.apis.length;
  useFrotaIA.getState().propor([{ ...p, debug: { sistema: s.id, ...alvos } }]);
  // quem olha depois: o trama, no que mora neste computador; ela, no que só chega publicado; a pessoa, no que é de verdade
  const depois = haAlvo(so) ? `Quando o conserto entrar no projeto, o trama confere sozinho: veja em ver_debug.${resta ? ' O que fica em outro endereço só muda depois de publicado: aí chame conferir_debug.' : ''}` : deVerdade(s) ? 'Quando o conserto estiver no projeto, quem confere é a pessoa, no Debug.' : 'Quando o conserto estiver no projeto e publicado, chame conferir_debug com os mesmos números.';
  return { output: { proposta: p.titulo, problemas: quais.map(ref), projeto: p.projeto || 'a pessoa escolhe', proximo_passo: `A proposta está no Debug e na Frota. A pessoa começa, ajusta ou dispensa. ${depois}` }, summary: `Propôs o conserto de ${conta(quais.length, 'problema', 'problemas')}` };
}

async function conferirDeNovo(args: Rec, via: Via, de?: string): Promise<Saida> {
  const s = await um(args, via, (x) => { if (deVerdade(x)) throw new Error(`${x.ambiente === 'producao' ? 'Este é o sistema de verdade' : 'A API deste sistema é a de verdade'}: quem confere é a pessoa, no Debug.`); }), { andando } = corridaDe(s.id);
  if (andando) throw new Error(`O Debug já está ${andando === 'api' ? 'conferindo a API' : 'abrindo telas'} deste sistema. Espere alguns segundos e chame ver_debug.`);
  const quem = quemE(de), c = corridaDe(s.id), antes = telasDe(s, c), tudo = args.tudo === true || !c.passada || !vistas(c.passada), pedidos = lista(args.telas), quantas = (telas: number, apis: number) => [telas && conta(telas, 'tela', 'telas'), apis && conta(apis, 'chamada da API', 'chamadas da API')].filter(Boolean).join(' e ');
  // uma chamada foi feita agora quando a resposta dela é outra: a que parou no caminho continua com a de antes
  const novasDaApi = (nomes: string[]) => nomes.filter((k) => { const r = corridaDe(s.id).api?.respostas[k]; return !!r && r !== c.api?.respostas[k]; });
  if (tudo) {
    const foi = await aTempo(cacar(s.id, { quem })), d = corridaDe(s.id), p = d.passada, falta = agora(s), daApi = novasDaApi(d.api?.chamadas.map((x) => x.nome) ?? []).length;
    if (!foi) return { output: { sistema: s.nome, ...falta }, summary: `Começou a abrir as telas de ${s.nome}` };
    // o sistema caiu, ou pediu para entrar, antes de abrir qualquer tela: o Debug guarda o resultado de antes, e ele não é notícia de agora
    if (!p || p === c.passada || !abertas(p)) return { output: { sistema: s.nome, nao_abriu: `Nenhuma tela foi aberta agora.${c.passada && vistas(c.passada) ? ' O que ver_debug mostra é de antes.' : ''}`, ...falta }, summary: `Não conseguiu abrir as telas de ${s.nome}` };
    return { output: { ...sistemaIA(s, p, telasDe(s, d), d.api, numeros(s)), ...falta }, summary: `Abriu ${conta(vistas(p), 'tela', 'telas')} de ${s.nome}${daApi ? ` e conferiu ${quantas(0, daApi)}` : ''}` };
  }
  if (!pedidos.length) throw new Error('Diga as telas ("T3"), as chamadas da API ("GET /api/clientes") ou os problemas ("P1") que quer conferir, ou mande tudo.');
  const { chaves, apis, faltou, fora = [] } = alvosIA(antes, pedidos, c.api, numeros(s)); if (!chaves.length && !apis.length) throw new Error([...fora, ...(faltou.length ? [`Não achei ${faltou.join(', ')}. Veja os números em ver_debug`] : [])].map((x) => `${x}.`).join(' '));
  const vao = chaves.slice(0, MAX_TELAS), vaoApi = apis.slice(0, MAX_TELAS), foi = await aTempo(conferir(s.id, vao, { apis: vaoApi, quem })), falta = agora(s), d = corridaDe(s.id), depois = telasDe(s, d), quando = (l: TelaPronta[], k: string) => l.find((t) => t.chave === k)?.prova?.quando ?? 0;
  const feitas = vao.filter((k) => quando(depois, k) !== quando(antes, k)), feitasApi = novasDaApi(vaoApi), r = [...conferidoIA(antes, depois, feitas, numeros(s)), ...(c.api && d.api ? conferidoApiIA(c.api, d.api, feitasApi) : [])], n = feitas.length + feitasApi.length, sobra = chaves.length - vao.length + apis.length - vaoApi.length, limpas = r.filter((x) => !['novo', 'continua', 'nao_abriu', 'nao_foi_feita'].some((k) => k in x)).length;
  return { output: { conferidas: r, ...(faltou.length ? { nao_achei: faltou } : {}), ...(fora.length ? { nao_confiro: fora } : {}), ...(sobra ? { ficaram_de_fora: sobra } : {}), ...falta, ...(foi && n ? { conte: 'Diga à pessoa o que foi resolvido e o que continua. O antes e o depois estão no Debug.' } : {}) }, summary: n ? `Conferiu ${quantas(feitas.length, feitasApi.length)}: ${limpas === n ? 'sem problema' : conta(n - limpas, 'ainda tem problema', 'ainda têm problema')}` : 'Não conseguiu conferir' };
}

/** `quem`: como a IA se apresentou. Só serve para o logo dela aparecer enquanto confere. */
export async function debugIA(nome: string, args: Rec, via: Via, quem?: string): Promise<Saida> {
  try { const { output, summary } = await (nome === 'consertar_debug' ? consertar(args, via) : nome === 'conferir_debug' ? conferirDeNovo(args, via, quem) : ver(args, via)); return { output: tudoLimpo({ aviso: DO_SISTEMA, ...output }), summary: tudoLimpo(summary) }; }
  catch (e) { throw new Error(tudoLimpo(e instanceof Error ? e.message : String(e))); }
}
