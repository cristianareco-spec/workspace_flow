/**
 * O que o Debug sabe agora: os sistemas, a passada de cada um e as fotos. Fica fora das páginas: trocar de tela no trama não
 * para a visita, e voltar mostra onde ela está. Quem abre as janelas é o motor (electron/debug.cjs; na versão web, o exemplo).
 *
 * Nada daqui vai para o armazenamento do navegador: o que fica guardado passa pelo motor, que cifra (electron/debug-cofre.cjs).
 */
import { useMemo } from 'react';
import { create } from 'zustand';
import { desktop, type AgenteFrota } from '../../platform';
import { andar, conferirDeNovo } from '../../data/debug/andar';
import { andarApi } from '../../data/debug/api';
import type { FimConferir } from '../../data/debug/andar';
import { abertas, daPorta, novaPassada, parar, seguir, type Passada } from '../../data/debug/passada';
import { dasTarefas, devem, esperam, vereditoDe, type Alvos, type Conserto, type Entrada, type Veredito } from '../../data/debug/conserto';
import { avisoDe, juntarApis, paraComparar, resumoDe, telasProntas, vistosDe, type Antes, type TelaPronta } from '../../data/debug/saude';
import type { QuemIA } from '../../data/debug/quem';
import { deVerdade, entradaDoEditor } from '../../data/debug/sistema';
import type { ApiDoSistema, ApiLigada, ConfigDebug, MotorDebug, Prova, Sistema } from '../../data/debug/tipos';
import { useFrota } from '../../data/frotaStore';
import type { XY } from '../../data/telasProjeto';
import { fraseDoErro } from '../../data/voz';
import { useAvisos } from '../Avisos';
import { notifyErro } from '../Notice';
import { EXEMPLO, motorExemplo } from './motorExemplo';

export const debugReal = !!desktop?.debug;
export const motorDe = (id: string): MotorDebug => (id === EXEMPLO ? motorExemplo : desktop?.debug ?? motorExemplo);

/** `entrar`: a passada parou porque o sistema pede a entrada. `caiu`: parou de responder. `erro`: o motor não começou. `api`: a conferência da API parou, e `faz` é o próximo passo. */
type Outra = { telas: string[]; apis: string[] | 'todas' };
export type AvisoParou = { tipo: 'entrar' | 'caiu' | 'erro'; diz: string; faz?: undefined; /** Foi o trama que tentou conferir, e não a pessoa: nenhuma janela se abre por causa disto. */ sozinho?: true; /** O que a pessoa pediu para conferir e não deu: tentar de novo é pedir a mesma coisa. */ outra?: Outra };
export type AvisoDebug = AvisoParou | { tipo: 'api'; diz: string; /** Para a faixa, onde cabe pouco. */ curto: string; faz: 'entrar' | 'ligar' | 'conferir'; /** Só estas chamadas foram pedidas, e não foram feitas: continuar, ou entrar, é voltar a elas. */ outra?: Outra };
export type Corrida = {
  /** O resultado guardado já foi lido. */ lida: boolean; passada: Passada | null; antes: Antes | null;
  andando: '' | 'passada' | 'conferindo' | 'api'; /** A IA que mandou conferir, enquanto confere. Sem ela, quem mandou foi a pessoa. */ quem?: QuemIA; /** Telas sendo abertas de novo agora. */ refazendo: string[]; aviso: AvisoDebug | null;
  /** A API ligada: a descrição e o que cada chamada respondeu. */ api: ApiLigada | null; /** Chamadas da API sendo feitas agora. */ chamando: string[]; /** Quantas chamadas esta conferência tem, e quantas já foram. */ daApi?: { foram: number; de: number };
  /** O nome da foto no cofre → o endereço dela na tela. */ fotos: Record<string, string>;
  /** Como a tela estava antes de ser conferida de novo, para ver o antes e o depois. */ deAntes: Record<string, { mini: string; inteira: string }>;
  consertos: Conserto[]; /** Um conserto acabou de entrar no projeto, e o trama vai conferir sozinho: em instantes (1), ou outra vez, para ter certeza (2). */ esperando?: 1 | 2; /** O que a última olhada disse dos consertos que esperavam por ela. */ veredito?: Veredito | null;
  /** Os cartões que a pessoa tirou do lugar. */ lugares: Record<string, XY>; /** Onde o último resultado ficou. */ onde?: 'disco' | 'memoria';
};
const NOVA: Corrida = { lida: false, passada: null, antes: null, andando: '', refazendo: [], aviso: null, api: null, chamando: [], fotos: {}, deAntes: {}, consertos: [], lugares: {} };
type Loja = { lida: boolean; erro: string; protegido: boolean; config: ConfigDebug; sistemas: Sistema[]; corridas: Record<string, Corrida> };
export const useDebug = create<Loja>(() => ({ lida: false, erro: '', protegido: true, config: { guardar: 'cifrado', fotos: true }, sistemas: [], corridas: {} }));

export const corridaDe = (id: string): Corrida => useDebug.getState().corridas[id] ?? NOVA;
export const useCorrida = (id: string): Corrida => useDebug((s) => s.corridas[id]) ?? NOVA;
export const sistemaDe = (id: string) => useDebug.getState().sistemas.find((s) => s.id === id);
export const useSistema = (id: string) => useDebug((s) => s.sistemas.find((x) => x.id === id));
const mexe = (id: string, f: Partial<Corrida> | ((c: Corrida) => Partial<Corrida>)) => useDebug.setState((s) => { const c = s.corridas[id] ?? NOVA; return { corridas: { ...s.corridas, [id]: { ...c, ...(typeof f === 'function' ? f(c) : f) } } }; });
const troca = (s: Sistema) => useDebug.setState((e) => ({ sistemas: e.sistemas.some((x) => x.id === s.id) ? e.sistemas.map((x) => (x.id === s.id ? s : x)) : [...e.sistemas, s] }));
export const telasDe = (s: Sistema, c: Corrida): TelaPronta[] => (c.passada ? telasProntas(c.passada, s.ambiente, c.antes) : []);
export const useTelas = (s: Sistema | undefined, c: Corrida): TelaPronta[] => useMemo(() => (s && c.passada ? telasProntas(c.passada, s.ambiente, c.antes) : []), [s, c.passada, c.antes]);

/* ---------- os sistemas ---------- */
let lendo: Promise<void> | null = null;
/** Lê a lista guardada. Chamar de novo não custa nada; depois de um erro, tenta outra vez. */
export const abrirDebug = () => (lendo ??= (async () => {
  try { const e = await (desktop?.debug ?? motorExemplo).estado(), x = debugReal ? (await motorExemplo.estado()).sistemas : []; useDebug.setState({ lida: true, erro: '', protegido: e.protegido, config: e.config, sistemas: [...e.sistemas, ...x] }); }
  catch (e) { lendo = null; useDebug.setState({ lida: true, erro: fraseDoErro(e, 'abrir o Debug') }); }
})());
/** Guarda o sistema. Trocar o endereço esquece a entrada e o que se sabia: era de outro lugar. */
export async function guardarSistema(s: Sistema): Promise<Sistema | null> {
  const { visto: _v, api, ...r } = s, antes = sistemaDe(s.id), mudou = !!antes && new URL(antes.url).origin !== new URL(s.url).origin;
  try { pararCaca(s.id); const novo = await motorDe(s.id).guardar({ ...r, ...(api && !mudou ? { api } : {}) }); troca(novo); if (mudou) mexe(s.id, { ...NOVA, lida: true, esperando: undefined, veredito: undefined }); return novo; } catch (e) { notifyErro(e, 'guardar o sistema'); return null; }
}
const soltaFotos = (c?: Corrida) => { for (const u of [...Object.values(c?.fotos ?? {}), ...Object.values(c?.deAntes ?? {}).flatMap((x) => [x.mini, x.inteira])]) if (u.startsWith('blob:')) URL.revokeObjectURL(u); };
export async function apagarSistema(id: string) {
  pararCaca(id); try { await motorDe(id).apagar(id); } catch (e) { notifyErro(e, 'apagar o sistema'); return; }
  esqueceRegistros(id); soltaFotos(corridaDe(id)); useDebug.setState((s) => { const { [id]: _c, ...corridas } = s.corridas; return { sistemas: s.sistemas.filter((x) => x.id !== id), corridas }; });
}
export async function esvaziarDebug() {
  for (const id of vivas.keys()) pararCaca(id); if (!desktop?.debug) return;
  try { await desktop.debug.esvaziar(); } catch (e) { notifyErro(e, 'apagar o que o Debug guardou'); return; }
  for (const c of Object.values(useDebug.getState().corridas)) soltaFotos(c); inteiras.clear(); registros.clear(); lendo = null; useDebug.setState({ corridas: {} }); await abrirDebug();
}
export async function configurar(c: ConfigDebug) {
  // o projeto deste computador troca de entrada junto com esta escolha: a caçada dele para antes
  const d = useDebug.getState(), nova = { protegido: d.protegido, config: c }; for (const s of d.sistemas) if (entradaDoEditor(s, d) !== entradaDoEditor(s, nova)) pararCaca(s.id);
  try { useDebug.setState({ config: await (desktop?.debug ?? motorExemplo).config(c) }); } catch (e) { notifyErro(e, 'mudar a segurança'); }
}

/* ---------- as fotos ---------- */
const inteiras = new Map<string, Promise<string>>();
const endereco = (b: Uint8Array | null | undefined) => (b?.length ? URL.createObjectURL(new Blob([b as BlobPart], { type: 'image/jpeg' })) : '');
/** A foto inteira de uma tela, lida do cofre só quando alguém olha. */
export function fotoInteira(id: string, k: string): Promise<string> {
  const c = `${id}/${k}`, ja = inteiras.get(c); if (ja) return ja;
  const p = motorDe(id).foto(id, k, 'inteira').then(endereco).catch(() => ''); inteiras.set(c, p); return p;
}
const poeFoto = (id: string, prova?: Prova) => { const k = prova?.foto; if (!k || !prova.mini) return; const u = endereco(prova.mini); inteiras.delete(`${id}/${k}`); mexe(id, (c) => ({ fotos: { ...c.fotos, [k]: u } })); };
async function lerFotos(id: string, p: Passada) {
  const fila = p.telas.flatMap((t) => (t.prova?.foto ? [t.prova.foto] : []));
  const via = async () => { for (let k = fila.shift(); k; k = fila.shift()) { const nome = k; if (corridaDe(id).fotos[nome]) continue; const u = await motorDe(id).foto(id, nome, 'mini').then(endereco).catch(() => ''); if (u) mexe(id, (c) => (c.fotos[nome] ? {} : { fotos: { ...c.fotos, [nome]: u } })); } };
  await Promise.all([via(), via(), via(), via()]);
}

/* ---------- o resultado guardado ---------- */
type Guardado = { v: 1; passada: Passada; antes: Antes | null; consertos?: Conserto[]; lugares?: Record<string, XY>; api?: ApiLigada | null };
const apiServe = (a: unknown): a is ApiLigada => { const x = a as ApiLigada; return !!x && typeof x.base === 'string' && Array.isArray(x.chamadas) && !!x.respostas && typeof x.respostas === 'object'; };
const serve = (x: unknown): x is Guardado => { const g = x as Guardado; return !!g && g.v === 1 && Array.isArray(g.passada?.telas) && g.passada.telas.length > 0 && g.passada.telas.every((t) => typeof t?.chave === 'string' && typeof t.url === 'string' && Array.isArray(t.leva)); };
const indo = new Map<string, Promise<void>>();
/** Lê o que ficou da última vez. */
export function lerCorrida(id: string): Promise<void> {
  if (corridaDe(id).lida) return Promise.resolve(); const ja = indo.get(id); if (ja) return ja;
  const p = (async () => {
    let g: Guardado | null = null; try { const t = await motorDe(id).resultado(id), x: unknown = t ? JSON.parse(t) : null; if (serve(x)) g = x; } catch { /* o que não abre conta como não ter */ }
    if (vivas.has(id) || corridaDe(id).passada) { mexe(id, { lida: true }); return; } // a pessoa já começou outra
    if (!g) { mexe(id, { lida: true }); return; }
    // o app fechou no meio: o que estava aberto volta para a fila, e a pessoa continua de onde parou
    const passada = g.passada.fim ? g.passada : parar(g.passada, g.passada.acabou ?? g.passada.comecou);
    mexe(id, { lida: true, passada, antes: g.antes ?? null, consertos: Array.isArray(g.consertos) ? g.consertos : [], lugares: g.lugares && typeof g.lugares === 'object' ? g.lugares : {}, api: apiServe(g.api) && sistemaDe(id)?.api ? g.api : null }); void lerFotos(id, passada);
  })().finally(() => indo.delete(id));
  indo.set(id, p); return p;
}
/** Cada visita traz uma foto nova: a que nenhuma tela mostra mais, nem o antes e depois, sai da memória. */
function soltaSobras(id: string) {
  const c = corridaDe(id), usa = new Set((c.passada?.telas ?? []).flatMap((t) => (t.prova?.foto ? [t.prova.foto] : []))), ficam = new Set(Object.values(c.deAntes).flatMap((x) => [x.mini, x.inteira])), solta = (u: string) => { if (u.startsWith('blob:') && !ficam.has(u)) URL.revokeObjectURL(u); };
  const sobra = Object.keys(c.fotos).filter((k) => !usa.has(k)); if (sobra.length) { const fotos = { ...c.fotos }; for (const k of sobra) { solta(fotos[k]); delete fotos[k]; } mexe(id, { fotos }); }
  for (const [k, u] of inteiras) if (k.startsWith(`${id}/`) && !usa.has(k.slice(id.length + 1))) { inteiras.delete(k); void u.then(solta); }
}
/** `arruma`: tira do cofre as fotos que ninguém usa mais. Só com tudo parado: a foto que acabou de chegar ainda não está na lista. */
async function guardar(id: string, arruma: boolean) {
  const c = corridaDe(id), s = sistemaDe(id); if (!c.passada || !s) return;
  const g: Guardado = { v: 1, passada: c.passada, antes: c.antes, consertos: c.consertos, lugares: c.lugares, ...(c.api ? { api: c.api } : {}) };
  try { const r = await motorDe(id).guardarResultado(id, JSON.stringify(g), arruma ? c.passada.telas.flatMap((t) => (t.prova?.foto ? [t.prova.foto] : [])) : undefined); mexe(id, { onde: r.onde }); const x = sistemaDe(id); if (x) troca({ ...x, visto: r.visto, ...(r.casa ? { casa: r.casa } : {}) }); if (arruma) soltaSobras(id); }
  catch (e) { if (arruma) notifyErro(e, 'guardar o resultado'); }
}
/** Guarda quem conserta o quê. Lê antes o que estava guardado: a tarefa pode começar pela Frota, sem o Debug aberto. */
export async function anotarConserto(id: string, tarefa: string, { telas, quais, onde, apis, chamadas }: Pick<Alvos, 'telas' | 'quais'> & Partial<Alvos>) {
  await abrirDebug(); await lerCorrida(id); const agente = useFrota.getState().lista.find((t) => t.id === tarefa)?.agente; mexe(id, (c) => ({ veredito: null, consertos: [...c.consertos.filter((x) => x.tarefa !== tarefa), { tarefa, telas, quais, ...(agente ? { agente } : {}), ...(onde ? { onde } : {}), ...(apis?.length ? { apis } : {}), ...(chamadas?.some(Boolean) ? { chamadas } : {}), quando: Date.now() }].slice(-60) })); if (!vivas.has(id)) void guardar(id, false);
}
/** A Frota contou que este conserto entrou no projeto, e quem fez. Fica anotado aqui: a tarefa pode sair da lista dela depois. */
export function entrouNoProjeto(id: string, tarefa: string, junto: Entrada, agente?: AgenteFrota) { mexe(id, (c) => ({ consertos: c.consertos.map((x) => (x.tarefa === tarefa ? { ...x, junto, ...(agente ? { agente } : {}) } : x)) })); if (!vivas.has(id)) void guardar(id, false); }
/** O trama vai olhar mais uma vez. O que ele viu até aqui pode ser só o projeto recarregando: não prova que o conserto não bastou, nem se a próxima olhada não der. */
export function olharMaisUma(id: string, tarefas: ReadonlySet<string>) { const desde = Date.now(); mexe(id, (c) => ({ consertos: c.consertos.map((x) => (tarefas.has(x.tarefa) ? { ...x, desde } : x)) })); if (!vivas.has(id)) void guardar(id, false); }
/** Este sistema guardou um conserto desta tarefa? Olha sem abrir o resultado inteiro, com as fotos, de quem não tem nada com isso. */
export async function temConserto(id: string, tarefa: string): Promise<boolean> {
  const tem = (l: unknown) => Array.isArray(l) && l.some((x) => (x as Conserto)?.tarefa === tarefa); if (corridaDe(id).lida) return tem(corridaDe(id).consertos);
  try { const t = await motorDe(id).resultado(id); return !!t && t.includes(tarefa) && tem((JSON.parse(t) as Guardado).consertos); } catch { return false; }
}
/** Para quem confere sozinho (vigia.ts): em que pé a espera está, e o que ela deu. */
export const contar = (id: string, x: Pick<Partial<Corrida>, 'esperando' | 'veredito' | 'aviso'>) => { if (sistemaDe(id)) mexe(id, x); };

/** A pessoa arrastou um cartão, ou pediu para arrumar (sem `chave`). */
export function mover(id: string, chave?: string, p?: XY, fim = true) { mexe(id, (c) => ({ lugares: chave && p ? { ...c.lugares, [chave]: p } : {} })); if (fim && !vivas.has(id)) void guardar(id, false); }

/* ---------- a passada ---------- */
type Viva = { vez: string; vale: boolean; /** Põe de volta o resultado de antes: esta passada parou sem abrir nada que sirva. */ volta?: () => void };
const vivas = new Map<string, Viva>(), PAUSA = 1200, GUARDA = 20_000;
const uteis = (p: Passada | null | undefined) => (p ? abertas(p) : 0);
export const naTela = (id: string) => { const h = `${window.location.hash}${window.location.pathname}${window.location.search}`; return h.includes('/debug') && h.includes(id); };
const porque = (e: unknown) => fraseDoErro(e);
const AVISO = { entrar: 'O sistema pede para entrar.', caiu: 'O sistema parou de responder. Confira se ele está no ar.' };

export function pararCaca(id: string) {
  const v = vivas.get(id); if (!v) return; v.vale = false; vivas.delete(id); if (v.vez) void motorDe(id).parar(v.vez).catch(() => undefined);
  mexe(id, (c) => ({ andando: '', quem: undefined, refazendo: [], chamando: [], daApi: undefined, esperando: undefined, passada: c.passada && c.andando === 'passada' ? parar(c.passada, Date.now()) : c.passada }));
  if (v.volta && !uteis(corridaDe(id).passada)) { v.volta(); return; } void guardar(id, true);
}
/** O botão Parar: a visita que anda, e também a conferência que o trama ia fazer sozinho dali a pouco. */
export function pararTudo(id: string) { pararCaca(id); if (corridaDe(id).esperando) mexe(id, { esperando: undefined }); }
/** Por que a conferência da API parou, e o que a pessoa pode fazer. */
const AVISO_API = {
  semChave: { curto: 'Falta a chave da API.', diz: 'A chave da API não ficou guardada. Coloque de novo.', faz: 'ligar' }, chave: { curto: 'A API não aceitou a chave.', diz: 'A API não aceitou a chave. Confira se ela ainda vale.', faz: 'ligar' }, telas: { curto: 'A API não aceitou a entrada.', diz: 'A API não aceitou a entrada das telas. Use uma chave.', faz: 'ligar' },
  fora: { curto: 'A API pede a sua entrada.', diz: 'A API pede a sua entrada. Entre no sistema e confira de novo.', faz: 'entrar' }, acabou: { curto: 'A sua entrada acabou.', diz: 'A sua entrada neste sistema acabou. Entre de novo para conferir.', faz: 'entrar' },
  semTela: { curto: 'O sistema não respondeu.', diz: 'A primeira tela do sistema não respondeu, e a API usa a entrada dela. Confira se ele está no ar.', faz: 'conferir' }, caiu: { curto: 'A API parou de responder.', diz: 'A API parou de responder. Confira se ela está no ar.', faz: 'conferir' }, limite: { curto: 'A API pediu para esperar.', diz: 'A API pediu para esperar. Continue daqui a pouco.', faz: 'conferir' },
} as const;
/** O primeiro registro que cada lista da API mostrou, por sistema: é com ele que a ficha é chamada. Só na memória, enquanto o trama está aberto. */
const registros = new Map<string, Record<string, Record<string, string>>>(), esqueceRegistros = (id: string) => { for (const k of registros.keys()) if (k.startsWith(`${id} `)) registros.delete(k); };
/** As chamadas que ainda não foram feitas e já têm com que valor chamar. */
const daFila = (s: Sistema, c: Corrida) => (c.api ? juntarApis(telasDe(s, c), c.api).flatMap((l) => (l.resta ? [l.nome] : [])) : []);
/** Confere a API com o tíquete `r`: tudo, ou só `nomes`. `abriu`: uma tela acabou de ser aberta com ele, e a entrada dela serve aqui. */
async function naApi(s: Sistema, v: Viva, r: Awaited<ReturnType<MotorDebug['comecar']>>, abriu: boolean, nomes?: string[]) {
  const id = s.id, motor = motorDe(id), api = corridaDe(id).api, avisa = (q: keyof typeof AVISO_API) => mexe(id, { aviso: { tipo: 'api', ...AVISO_API[q] } }); if (!api || !s.api) return;
  const comChave = s.api.entrada === 'chave', deFora = !!corridaDe(id).passada?.deFora; if (comChave && !r.api?.chave) { avisa('semChave'); return; }
  mexe(id, { andando: 'api', chamando: [], daApi: undefined }); const k = `${id} ${api.base}`, ids = (nomes && registros.get(k)) || {}; registros.set(k, ids);
  try {
    // o que as telas mandam para se identificar só aparece quando uma delas pede alguma coisa: abre a primeira, sem foto
    if (!comChave && !abriu && !r.api?.fresca) { const { url } = corridaDe(id).passada!.telas[0], p = await motor.visitar(r.vez, url, { primeira: true, foto: false }); if (!v.vale) return; const porta = daPorta(corridaDe(id).passada!, p, url); if (porta) { avisa(porta === 'entrar' ? 'acabou' : 'semTela'); return; } }
    const { fim } = await andarApi((c, url) => motor.apiChamar(r.vez, { url, forma: c.forma, pagina: c.pagina, fechada: c.fechada }), api, nomes, { vistos: vistosDe(telasDe(s, corridaDe(id))), ids },
      { vias: r.vias, pausa: deVerdade(s) ? PAUSA : 0, vale: () => v.vale, porque }, (a, chamando, daApi) => { if (v.vale) mexe(id, { api: a, chamando, daApi }); });
    if (!v.vale || !fim || fim === 'parada') return; avisa(fim === 'entrar' ? (comChave ? 'chave' : deFora ? 'fora' : 'telas') : fim);
  } catch (e) { if (v.vale) mexe(id, { aviso: { tipo: 'api', diz: fraseDoErro(e, 'conferir a API'), curto: 'A API não foi conferida.', faz: 'conferir' } }); } finally { if (v.vale) mexe(id, { chamando: [], daApi: undefined }); }
}
/** Liga a API a este sistema. A chave vai direto para o cofre, e não fica na tela. Devolve o que deu errado, ou nada. */
export async function ligarApi(id: string, api: ApiLigada, como: ApiDoSistema, chave?: Parameters<MotorDebug['apiChave']>[1]): Promise<string> {
  const s = sistemaDe(id); if (!s) return 'Este sistema não está mais na lista.'; pararCaca(id);
  try {
    const { visto: _v, ...r } = s; troca(await motorDe(id).guardar({ ...r, api: como })); if (chave) await motorDe(id).apiChave(id, chave);
    // o que já se sabia destas mesmas chamadas fica: é com isso que o trama diz o que foi resolvido
    mexe(id, (c) => { const tem = new Set(api.chamadas.map((x) => x.nome)), velhas = c.api?.base === api.base ? Object.entries(c.api.respostas).filter(([k]) => tem.has(k)) : []; return { api: { ...api, respostas: Object.fromEntries(velhas) }, ...(c.api?.base === api.base ? {} : { veredito: null }), ...(c.aviso?.tipo === 'api' ? { aviso: null } : {}) }; });
    await guardar(id, false); return '';
  } catch (e) { return fraseDoErro(e, 'ligar a API'); }
}
/** Esquece a descrição, a chave e o que se viu da API. O sistema e as telas ficam como estão. */
export async function desligarApi(id: string) {
  const s = sistemaDe(id); if (!s) return; pararCaca(id); const { visto: _v, api: _a, ...r } = s;
  try { troca(await motorDe(id).guardar(r)); } catch (e) { notifyErro(e, 'desligar a API'); return; }
  esqueceRegistros(id); mexe(id, (c) => ({ api: null, veredito: null, ...(c.aviso?.tipo === 'api' ? { aviso: null } : {}) })); await guardar(id, false);
}

/** Começa a caçar. `mais`: em vez de recomeçar, continua a passada que parou, com até tantas telas a mais. */
export async function cacar(id: string, { palavra = false, deFora = false, mais, quem }: { palavra?: boolean; deFora?: boolean; mais?: number; quem?: QuemIA } = {}) {
  const s = sistemaDe(id); if (!s || vivas.has(id)) return; const v: Viva = { vez: '', vale: true }; vivas.set(id, v);
  await lerCorrida(id); if (!v.vale) return;
  const motor = motorDe(id), c0 = corridaDe(id), agora = Date.now(), continua = mais !== undefined && !!c0.passada && c0.passada.fim !== 'completa';
  // o que se sabia vira a comparação: "resolvido" e "novo" saem daqui
  const antes = !continua && uteis(c0.passada) ? paraComparar(telasDe(s, c0), agora, c0.antes) : c0.antes;
  const vesp = vespera(s), volta = () => mexe(id, { passada: c0.passada, antes: c0.antes }); if (uteis(c0.passada)) v.volta = volta;
  for (const x of Object.values(c0.deAntes)) for (const u of [x.mini, x.inteira]) if (u.startsWith('blob:')) URL.revokeObjectURL(u);
  mexe(id, { andando: 'passada', quem, aviso: null, esperando: undefined, veredito: null, antes, deAntes: {}, passada: continua ? seguir(c0.passada!, mais) : novaPassada(s, agora, deFora || !!c0.passada?.deFora) });
  const relogio = window.setInterval(() => { if (v.vale && uteis(corridaDe(id).passada)) void guardar(id, false); }, GUARDA);
  try {
    const r = await motor.comecar(id, { palavra }); if (!v.vale) { void motor.parar(r.vez).catch(() => undefined); return; } v.vez = r.vez;
    await andar((url, primeira, conferir) => motor.visitar(r.vez, url, { primeira, ...(conferir ? { foto: false } : {}) }), corridaDe(id).passada!, { vias: r.vias, pausa: s.ambiente === 'producao' ? PAUSA : 0, vale: () => v.vale, porque }, (p, veio) => { poeFoto(id, veio); mexe(id, { passada: p }); });
    // as telas mostraram com que valores a API é chamada: agora ela, uma chamada por vez. Quem continua uma passada só faz o que faltou
    const c = corridaDe(id), p = c.passada; if (v.vale && c.api && uteis(p) && p!.fim !== 'entrar' && p!.fim !== 'caiu') { const ja = Object.values(c.api.respostas).some((x) => x.quando >= p!.comecou), nomes = ja ? daFila(s, c) : undefined; if (!nomes || nomes.length) await naApi(s, v, r, true, nomes); }
  } catch (e) { if (v.vale) { volta(); mexe(id, { aviso: { tipo: 'erro', diz: fraseDoErro(e, 'começar') } }); } } finally { window.clearInterval(relogio); }
  if (!v.vale) return; vivas.delete(id); if (v.vez) void motor.parar(v.vez).catch(() => undefined);
  const p = corridaDe(id).passada, fim = p?.fim; mexe(id, { andando: '', quem: undefined });
  // não veio nem a primeira tela: a faixa diz o que ela fez, e não que o sistema inteiro parou
  const casa = p && !uteis(p) && !corridaDe(id).aviso ? telasDe(s, corridaDe(id))[0] : undefined, dela = casa && casa.achados[0]?.regra !== 'nao-abriu' ? `${resumoDe(p!, telasDe(s, corridaDe(id))).titulo}.` : '';
  if (fim === 'entrar' || fim === 'caiu') mexe(id, { aviso: { tipo: fim, diz: (fim === 'caiu' && dela) || AVISO[fim] } }); else if (dela && uteis(c0.passada)) mexe(id, { aviso: { tipo: 'erro', diz: dela } });
  // não passou da porta: o resultado de antes vale mais do que a foto da tela de entrar
  if (!uteis(p) && uteis(c0.passada)) { volta(); return; }
  if (!uteis(p) || !v.vez) return;
  julga(s, vesp); await guardar(id, true); if (naTela(id)) return;
  const c = corridaDe(id), d = avisoDe(c.passada!, telasDe(s, c), c.api); useAvisos.getState().push({ svc: 'debug', title: s.nome, body: d.texto, tone: d.tom, rota: `/debug?s=${id}` });
}

export type Vespera = { telas: TelaPronta[]; api: ApiLigada | null; esperam: Conserto[] };
/** Como as telas, a API e os consertos que esperam estão agora: é com isto que o depois se compara. */
export const vespera = (s: Sistema): Vespera => { const c = corridaDe(s.id), telas = telasDe(s, c); return { telas, api: c.api, esperam: esperam(c.consertos, telas, c.api, useFrota.getState().lista) }; };
/** Os consertos destas tarefas que já entraram no projeto, também os que uma caçada olhou no meio do caminho. */
export const juntados = (id: string, tarefas: ReadonlySet<string>) => dasTarefas(corridaDe(id).consertos, tarefas, useFrota.getState().lista);
/** Os consertos que esta olhada respondeu: deram certo? `refez`: a pessoa mandou conferir estes alvos de novo, e o que continuava neles também tem resposta. */
function julga(s: Sistema, antes: Vespera, refez = false) {
  const d = vespera(s), ainda = new Set(d.esperam.map((x) => x.tarefa)), eram = new Map(antes.telas.map((t) => [t.chave, t.prova])), rs = antes.api?.respostas;
  // só o que abriu mesmo: a olhada que não deu não muda o que se sabia
  const todos = corridaDe(s.id).consertos, lista = useFrota.getState().lista, tocados = refez ? devem(todos, { telas: new Set(d.telas.flatMap((t) => (t.prova !== eram.get(t.chave) ? [t.chave] : []))), apis: new Set(Object.entries(d.api?.respostas ?? {}).flatMap(([k, r]) => (r !== rs?.[k] ? [k] : []))) }, antes.telas, antes.api, lista) : antes.esperam;
  // o que continua em outro lugar entra na conta: a faixa não diz que sumiu enquanto a lista diz que outro continua
  const l = refez && tocados.length ? [...tocados, ...devem(todos, { telas: new Set(antes.telas.map((t) => t.chave)), apis: new Set(Object.keys(rs ?? {})) }, antes.telas, antes.api, lista, false).filter((x) => !tocados.some((y) => y.tarefa === x.tarefa))] : tocados;
  const v = vereditoDe(l.filter((x) => !ainda.has(x.tarefa)), d.telas, d.api, antes); if (v.pedidos) mexe(s.id, { veredito: v });
}
/** `nada`: não havia o que olhar, já havia uma visita andando, ou a pessoa parou. `aviso`: o que impediu de olhar tudo. */
export type FimConferencia = { nada?: true; aviso?: AvisoDebug };
/**
 * Abre só estas telas, e chama só estas chamadas da API, e mostra o que mudou: é assim que se prova um conserto.
 * `sozinho`: ninguém pediu, foi o conserto que entrou no projeto (vigia.ts), e quem chamou decide o que dizer. `outraVez`: a mesma olhada, repetida: o antes continua sendo o de antes da primeira.
 */
export async function conferir(id: string, chaves: string[], { palavra = false, apis = [], quem, sozinho = false, outraVez = false }: { palavra?: boolean; apis?: string[] | 'todas'; quem?: QuemIA; sozinho?: boolean; outraVez?: boolean } = {}): Promise<FimConferencia> {
  const s = sistemaDe(id), c0 = corridaDe(id), daApi = !!s?.api && !!c0.api && apis.length > 0; if (!s || !c0.passada || vivas.has(id) || (!chaves.length && !daApi)) return { nada: true };
  // nunca passou da primeira tela: abrir só ela não diria nada do resto. A passada segue dali
  if (!uteis(c0.passada)) { if (!sozinho) await cacar(id, { palavra, mais: 0, quem }); return { nada: true }; }
  const antes = vespera(s);
  const v: Viva = { vez: '', vale: true }; vivas.set(id, v);
  const motor = motorDe(id); mexe(id, { andando: chaves.length ? 'conferindo' : 'api', quem, refazendo: chaves, aviso: null, esperando: undefined, veredito: null }); let fim: FimConferir = '', deu: AvisoDebug | undefined; const outra: Outra = { telas: chaves, apis }, diz = (aviso: AvisoParou) => { deu = { ...aviso, ...(sozinho ? { sozinho } : {}) }; if (!sozinho) mexe(id, { aviso: deu }); };
  const passou = (chave: string) => mexe(id, (c) => ({ refazendo: c.refazendo.filter((x) => x !== chave) }));
  try {
    const r = await motor.comecar(id, { palavra }); if (!v.vale) { void motor.parar(r.vez).catch(() => undefined); return { nada: true }; } v.vez = r.vez;
    if (chaves.length) fim = await conferirDeNovo((url, _primeira, sonda) => (sonda ? motor.visitar(r.vez, url, { foto: false }) : motor.visitar(r.vez, url)), () => corridaDe(id).passada!, chaves, { vias: r.vias, pausa: s.ambiente === 'producao' ? PAUSA : 0, vale: () => v.vale, porque }, {
      antesDe: async (chave) => {
        if (outraVez) return; const c = corridaDe(id), t = telasDe(s, c).find((x) => x.chave === chave), k = t?.prova?.foto; if (!t || t.estado !== 'vista') return; const inteira = k ? await fotoInteira(id, k) : '';
        mexe(id, (x) => ({ antes: paraComparar([t], Date.now(), x.antes), ...(k ? { deAntes: { ...x.deAntes, [chave]: { mini: x.fotos[k] ?? '', inteira } } } : {}) }));
      },
      poe: (p, chave, veio) => { poeFoto(id, veio); mexe(id, { passada: p }); passou(chave); },
      falhou: (chave, porque_) => { diz({ tipo: 'erro', diz: porque_, outra }); passou(chave); },
    });
    if (v.vale && !fim && daApi) await naApi(s, v, r, chaves.length > 0, apis === 'todas' ? undefined : apis);
    // a API parou, e o aviso diz o próximo passo: quem mandou conferir também precisa saber. Continuar é fazer as que ela pediu e ainda não foram feitas
    const { aviso: x, api: fez } = corridaDe(id); if (v.vale && x?.tipo === 'api') { const faltam = apis === 'todas' ? [] : apis.filter((k) => fez?.respostas[k] === antes.api?.respostas[k]); deu = apis === 'todas' ? x : { ...x, outra: { telas: [], apis: faltam.length ? faltam : apis } }; mexe(id, { aviso: deu }); }
  } catch (e) { if (v.vale) diz({ tipo: 'erro', diz: fraseDoErro(e, 'conferir de novo'), outra }); }
  if (!v.vale) return { nada: true }; vivas.delete(id); if (v.vez) void motor.parar(v.vez).catch(() => undefined);
  mexe(id, { andando: '', quem: undefined, refazendo: [], chamando: [] }); if (fim === 'entrar' || fim === 'caiu') diz({ tipo: fim, diz: fim === 'entrar' ? 'A sua entrada neste sistema acabou. Entre de novo para conferir.' : AVISO.caiu, outra });
  // quem confere sozinho dá o veredito dele, e segue na mesma hora: esperar o disco deixava a faixa um instante sem dizer nada
  if (!sozinho) julga(s, antes, true); const g = guardar(id, true); if (!sozinho) await g; return deu ? { aviso: deu } : {};
}

/** A pessoa entrou: confere o que ela tinha pedido, continua de onde a passada parou, ou começa. */
export const depoisDeEntrar = (id: string, palavra: boolean) => { const c = corridaDe(id), outra = c.aviso?.tipo === 'entrar' || c.aviso?.faz === 'entrar' ? c.aviso.outra : undefined; mexe(id, { aviso: null }); return outra ? conferir(id, outra.telas, { palavra, apis: outra.apis }).then(() => undefined) : cacar(id, { palavra, ...(c.passada?.fim === 'entrar' && uteis(c.passada) ? { mais: 0 } : {}) }); };
