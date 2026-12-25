/**
 * O Debug para a IA (0.44): a cola entre o que a passada viu e as ferramentas `ver_debug`, `consertar_debug` e `conferir_debug`
 * (electron/tools.cjs). As contas e os textos são de data/debug/texto.ts. Vale para qualquer IA: a da conversa do trama e as de fora.
 *
 * O que vale aqui:
 *  - a IA só vê um sistema que a pessoa pôs no Debug, e só depois do "sim" dela numa janela do sistema (electron/agente.cjs);
 *  - pôr sistema na lista, entrar na conta, mudar a segurança e olhar o sistema de verdade é só da pessoa;
 *  - conferir de novo só olha, como na passada. O conserto é uma proposta: quem começa é a pessoa;
 *  - ela recebe a conclusão pronta, sem foto: não precisa abrir página nem procurar onde clicar.
 */
import { normPropostas, useFrotaIA } from '../../data/frotaIA';
import { NOME_FROTA } from '../../data/agentesFrota';
import { projetosDaFrota, useFrota } from '../../data/frotaStore';
import { recusaDaIA } from '../../data/travas';
import { desktop } from '../../platform';
import { vistas } from '../../data/debug/passada';
import { NOME_SAUDE, type TelaPronta } from '../../data/debug/saude';
import { acharSistema, acharTela, alvosIA, conferidoIA, pedidoConserto, problemasIA, refDaTela, sistemaIA, sistemasIA, telaIA } from '../../data/debug/texto';
import type { Sistema } from '../../data/debug/tipos';
import { consertosDe } from './consertos';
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
function andamento(s: Sistema, telas: TelaPronta[]) {
  const c = corridaDe(s.id), k = consertosDe(c.consertos, c.passada?.telas, useFrota.getState().lista), pr = problemasIA(telas), ref = (id: string) => { const i = pr.findIndex((x) => x.id === id); return i < 0 ? '' : `P${i + 1}`; };
  const mexendo = pr.flatMap((x, i) => { const e = k.problemas.get(x.id); return e && e.estado !== 'pronto' ? [`P${i + 1} · ${NOME_FROTA[e.agente]} ${e.estado === 'espera' ? 'espera a pessoa na Frota' : 'está consertando'}`] : []; });
  const propostos = [...new Set(useFrotaIA.getState().propostas.flatMap((p) => (p.debug?.sistema === s.id ? p.debug.quais : [])).map(ref).filter(Boolean))], falta = [...k.telas].filter(([, e]) => e.estado === 'pronto').map(([chave]) => refDaTela(telas, chave)).filter(Boolean);
  return { ocupados: new Set([...pr.filter((x) => k.problemas.has(x.id) && k.problemas.get(x.id)!.estado !== 'pronto').map((x) => ref(x.id)), ...propostos]), diz: { ...(mexendo.length ? { em_conserto: mexendo } : {}), ...(propostos.length ? { conserto_proposto: propostos } : {}), ...(falta.length ? { falta_conferir: falta } : {}) } };
}
/** O que está acontecendo agora, e o que só a pessoa resolve. */
function agora(s: Sistema): Rec {
  const c = corridaDe(s.id), p = c.passada;
  if (c.andando === 'passada' && p) return { andamento: `Abrindo as telas: ${vistas(p)} de ${Math.min(p.telas.length, p.limite)} até agora. Chame de novo em alguns segundos.` };
  if (c.andando === 'conferindo') return { andamento: `Conferindo ${conta(c.refazendo.length, 'tela', 'telas')} de novo. Chame de novo em alguns segundos.` };
  if (c.aviso?.tipo === 'entrar' || p?.fim === 'entrar') return { precisa_da_pessoa: 'O sistema pede para entrar. Só ela entra, no Debug: a senha não passa por você.' };
  return c.aviso ? { aviso_do_debug: c.aviso.diz } : {};
}

async function ver(args: Rec, via: Via): Promise<Saida> {
  const x = await qual(txt(args.sistema));
  if ('todos' in x) return x.todos.length ? { output: { sistemas: sistemasIA(x.todos, Date.now()), proximo_passo: 'Diga qual em sistema.' }, summary: `Viu ${conta(x.todos.length, 'sistema', 'sistemas')} no Debug` } : { output: { sistemas: [], como_comecar: 'A pessoa abre o Debug, no menu do tramapify. dev, e põe o endereço do sistema em Novo sistema.' }, summary: 'Nenhum sistema no Debug' };
  const { s } = x; await liberar(s, via); await lerCorrida(s.id); const c = corridaDe(s.id), telas = telasDe(s, c), exemplo = s.id === EXEMPLO ? { exemplo: 'É um sistema inventado, para mostrar como o Debug funciona.' } : {};
  if (!c.passada || !vistas(c.passada)) return { output: { sistema: s.nome, ...exemplo, ...agora(s), ...(c.andando ? {} : { ainda_nao_visto: 'Nenhuma tela foi aberta ainda.', proximo_passo: s.ambiente === 'producao' ? 'É o sistema de verdade: quem começa é a pessoa, no Debug.' : 'conferir_debug com tudo abre as telas.' }) }, summary: `Olhou ${s.nome} no Debug` };
  const q = txt(args.tela);
  if (q) { const t = acharTela(telas, q); if (!t) throw new Error(`Não achei a tela "${q.slice(0, 80)}". Há: ${telas.slice(0, 60).map((y, i) => `T${i + 1} ${y.url.startsWith(c.passada!.casa) ? y.url.slice(c.passada!.casa.length) : y.url}`).join(', ')}.`); return { output: { ...telaIA(t, telas), ...exemplo, ...agora(s) }, summary: `Viu ${refDaTela(telas, t.chave)} no Debug: ${NOME_SAUDE[t.saude]}` }; }
  const pr = problemasIA(telas), a = andamento(s, telas);
  return { output: { ...sistemaIA(s, c.passada, telas), ...exemplo, ...a.diz, ...agora(s), ...(pr.length ? { proximo_passo: 'Para ver a prova, ver_debug com a tela. Para propor o conserto, consertar_debug com os números dos problemas. Depois que ele estiver no projeto, conferir_debug.' } : {}) }, summary: pr.length ? `Viu ${conta(pr.length, 'problema', 'problemas')} em ${s.nome}` : `Viu ${s.nome} no Debug` };
}

async function consertar(args: Rec, via: Via): Promise<Saida> {
  const s = await um(args, via, (x) => { if (x.id === EXEMPLO) throw new Error('Este é o sistema de exemplo: nele, quem manda consertar é a pessoa, no botão do Debug.'); }), telas = telasDe(s, corridaDe(s.id)), pr = problemasIA(telas);
  if (!pr.length) throw new Error('O Debug não achou problema neste sistema. Veja com ver_debug.');
  const pedidos = lista(args.problemas), n = [...new Set(pedidos.map((q) => Number(/^p?(\d{1,3})$/i.exec(q)?.[1] ?? 0)))], ruins = pedidos.filter((q) => !pr[Number(/^p?(\d{1,3})$/i.exec(q)?.[1] ?? 0) - 1]);
  if (!pedidos.length || ruins.length) throw new Error(`${ruins.length ? `Não há ${ruins.join(', ')}. ` : ''}Diga os números que vieram em ver_debug: P1 a P${pr.length}.`);
  const { ocupados } = andamento(s, telas), ja = n.map((i) => `P${i}`).filter((x) => ocupados.has(x)); if (ja.length) throw new Error(`${ja.join(', ')} já ${ja.length > 1 ? 'estão' : 'está'} numa proposta ou com um agente. Veja em ver_debug.`);
  const quais = n.map((i) => pr[i - 1]), todos = projetosDaFrota(), nome = txt(args.projeto) || (s.root ? todos.find(([r]) => r === s.root)?.[1] ?? '' : '');
  // sem dizer o projeto e sem saber qual é, a pessoa escolhe: a IA não adivinha onde mexer
  const [p] = normPropostas({ projeto: nome, tarefas: [{ titulo: quais.length === 1 ? quais[0].achado.titulo : `${quais[0].achado.titulo} e mais ${quais.length - 1}`, pedido: pedidoConserto(s, telas, quais), agente: args.agente }] }, nome ? todos : [], Date.now());
  useFrotaIA.getState().propor([{ ...p, debug: { sistema: s.id, telas: [...new Set(quais.flatMap((x) => x.telas))], quais: quais.map((x) => x.id) } }]);
  return { output: { proposta: p.titulo, problemas: n.map((i) => `P${i}`), projeto: p.projeto || 'a pessoa escolhe', proximo_passo: 'A proposta está no Debug e na Frota. A pessoa começa, ajusta ou dispensa. Quando o conserto estiver no projeto, chame conferir_debug com os mesmos números.' }, summary: `Propôs o conserto de ${conta(n.length, 'problema', 'problemas')}` };
}

async function conferirDeNovo(args: Rec, via: Via): Promise<Saida> {
  const s = await um(args, via, (x) => { if (x.ambiente === 'producao') throw new Error('Este é o sistema de verdade: quem confere é a pessoa, no Debug.'); });
  if (corridaDe(s.id).andando) throw new Error('O Debug já está abrindo telas deste sistema. Espere alguns segundos e chame ver_debug.');
  const c = corridaDe(s.id), antes = telasDe(s, c), tudo = args.tudo === true || !c.passada || !vistas(c.passada), pedidos = lista(args.telas);
  if (tudo) {
    const foi = await aTempo(cacar(s.id)), d = telasDe(s, corridaDe(s.id)), p = corridaDe(s.id).passada, falta = agora(s);
    return { output: { ...(foi && p ? sistemaIA(s, p, d) : { sistema: s.nome }), ...falta }, summary: foi ? `Abriu ${conta(p ? vistas(p) : 0, 'tela', 'telas')} de ${s.nome}` : `Começou a abrir as telas de ${s.nome}` };
  }
  if (!pedidos.length) throw new Error('Diga as telas ("T3") ou os problemas ("P1") que quer conferir, ou mande tudo.');
  const { chaves, faltou } = alvosIA(antes, pedidos); if (!chaves.length) throw new Error(`Não achei ${faltou.join(', ')}. Veja os números em ver_debug.`);
  const vao = chaves.slice(0, MAX_TELAS), foi = await aTempo(conferir(s.id, vao)), falta = agora(s), depois = telasDe(s, corridaDe(s.id)), feitas = vao.filter((k) => (depois.find((t) => t.chave === k)?.prova?.quando ?? 0) !== (antes.find((t) => t.chave === k)?.prova?.quando ?? 0)), r = conferidoIA(antes, depois, feitas), limpas = r.filter((x) => !('novo' in x) && !('continua' in x)).length;
  return { output: { conferidas: r, ...(faltou.length ? { nao_achei: faltou } : {}), ...(chaves.length > vao.length ? { ficaram_de_fora: chaves.length - vao.length } : {}), ...falta, ...(foi && feitas.length ? { conte: 'Diga à pessoa o que foi resolvido e o que continua. O antes e o depois estão no Debug, na tela conferida.' } : {}) }, summary: feitas.length ? `Conferiu ${conta(feitas.length, 'tela', 'telas')}: ${limpas === feitas.length ? 'sem problema' : `${conta(feitas.length - limpas, 'ainda tem problema', 'ainda têm problema')}`}` : 'Não conseguiu conferir' };
}

export const debugIA = (nome: string, args: Rec, via: Via): Promise<Saida> => (nome === 'consertar_debug' ? consertar(args, via) : nome === 'conferir_debug' ? conferirDeNovo(args, via) : ver(args, via));
