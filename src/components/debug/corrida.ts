/**
 * O que o Debug sabe agora: os sistemas, a passada de cada um e as fotos. Fica fora das páginas: trocar de tela no trama não
 * para a visita, e voltar mostra onde ela está. Quem abre as janelas é o motor (electron/debug.cjs; na versão web, o exemplo).
 *
 * Nada daqui vai para o armazenamento do navegador: o que fica guardado passa pelo motor, que cifra (electron/debug-cofre.cjs).
 */
import { useMemo } from 'react';
import { create } from 'zustand';
import { desktop } from '../../platform';
import { andar, conferirDeNovo } from '../../data/debug/andar';
import { abertas, novaPassada, parar, seguir, type Passada } from '../../data/debug/passada';
import { contas, paraComparar, problemas, telasProntas, type Antes, type TelaPronta } from '../../data/debug/saude';
import type { ConfigDebug, MotorDebug, Prova, Sistema } from '../../data/debug/tipos';
import type { XY } from '../../data/telasProjeto';
import { fraseDoErro } from '../../data/voz';
import { useAvisos } from '../Avisos';
import { notifyErro } from '../Notice';
import { EXEMPLO, motorExemplo } from './motorExemplo';

export const debugReal = !!desktop?.debug;
export const motorDe = (id: string): MotorDebug => (id === EXEMPLO ? motorExemplo : desktop?.debug ?? motorExemplo);

/** Um conserto pedido daqui: a tarefa da Frota e as telas que ela conserta. */
export type Conserto = { tarefa: string; telas: string[]; /** Os problemas pedidos (o id de cada um em saude.ts). */ quais?: string[]; quando: number };
/** `entrar`: a passada parou porque o sistema pede a entrada. `caiu`: parou de responder. `erro`: o motor não começou. */
export type AvisoDebug = { tipo: 'entrar' | 'caiu' | 'erro'; diz: string };
export type Corrida = {
  /** O resultado guardado já foi lido. */ lida: boolean; passada: Passada | null; antes: Antes | null;
  andando: '' | 'passada' | 'conferindo'; /** Telas sendo abertas de novo agora. */ refazendo: string[]; aviso: AvisoDebug | null;
  /** O nome da foto no cofre → o endereço dela na tela. */ fotos: Record<string, string>;
  /** Como a tela estava antes de ser conferida de novo, para ver o antes e o depois. */ deAntes: Record<string, { mini: string; inteira: string }>;
  consertos: Conserto[]; /** Os cartões que a pessoa tirou do lugar. */ lugares: Record<string, XY>; /** Onde o último resultado ficou. */ onde?: 'disco' | 'memoria';
};
const NOVA: Corrida = { lida: false, passada: null, antes: null, andando: '', refazendo: [], aviso: null, fotos: {}, deAntes: {}, consertos: [], lugares: {} };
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
  const { visto: _v, ...r } = s, antes = sistemaDe(s.id);
  try { pararCaca(s.id); const novo = await motorDe(s.id).guardar(r); troca(novo); if (antes && new URL(antes.url).origin !== new URL(novo.url).origin) mexe(s.id, { ...NOVA, lida: true }); return novo; } catch (e) { notifyErro(e, 'guardar o sistema'); return null; }
}
const soltaFotos = (c?: Corrida) => { for (const u of [...Object.values(c?.fotos ?? {}), ...Object.values(c?.deAntes ?? {}).flatMap((x) => [x.mini, x.inteira])]) if (u.startsWith('blob:')) URL.revokeObjectURL(u); };
export async function apagarSistema(id: string) {
  pararCaca(id); try { await motorDe(id).apagar(id); } catch (e) { notifyErro(e, 'apagar o sistema'); return; }
  soltaFotos(corridaDe(id)); useDebug.setState((s) => { const { [id]: _c, ...corridas } = s.corridas; return { sistemas: s.sistemas.filter((x) => x.id !== id), corridas }; });
}
export async function esvaziarDebug() {
  for (const id of vivas.keys()) pararCaca(id); if (!desktop?.debug) return;
  try { await desktop.debug.esvaziar(); } catch (e) { notifyErro(e, 'apagar o que o Debug guardou'); return; }
  for (const c of Object.values(useDebug.getState().corridas)) soltaFotos(c); inteiras.clear(); lendo = null; useDebug.setState({ corridas: {} }); await abrirDebug();
}
export async function configurar(c: ConfigDebug) { try { useDebug.setState({ config: await (desktop?.debug ?? motorExemplo).config(c) }); } catch (e) { notifyErro(e, 'mudar a segurança'); } }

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
type Guardado = { v: 1; passada: Passada; antes: Antes | null; consertos?: Conserto[]; lugares?: Record<string, XY> };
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
    mexe(id, { lida: true, passada, antes: g.antes ?? null, consertos: Array.isArray(g.consertos) ? g.consertos : [], lugares: g.lugares && typeof g.lugares === 'object' ? g.lugares : {} }); void lerFotos(id, passada);
  })().finally(() => indo.delete(id));
  indo.set(id, p); return p;
}
/** `arruma`: tira do cofre as fotos que ninguém usa mais. Só com tudo parado: a foto que acabou de chegar ainda não está na lista. */
async function guardar(id: string, arruma: boolean) {
  const c = corridaDe(id), s = sistemaDe(id); if (!c.passada || !s) return;
  const g: Guardado = { v: 1, passada: c.passada, antes: c.antes, consertos: c.consertos, lugares: c.lugares };
  try { const r = await motorDe(id).guardarResultado(id, JSON.stringify(g), arruma ? c.passada.telas.flatMap((t) => (t.prova?.foto ? [t.prova.foto] : [])) : undefined); mexe(id, { onde: r.onde }); const x = sistemaDe(id); if (x) troca({ ...x, visto: r.visto }); }
  catch (e) { if (arruma) notifyErro(e, 'guardar o resultado'); }
}
export function anotarConserto(id: string, tarefa: string, telas: string[], quais: string[]) { mexe(id, (c) => ({ consertos: [...c.consertos.filter((x) => x.tarefa !== tarefa), { tarefa, telas, quais, quando: Date.now() }].slice(-60) })); if (!vivas.has(id)) void guardar(id, false); }

/** A pessoa arrastou um cartão, ou pediu para arrumar (sem `chave`). */
export function mover(id: string, chave?: string, p?: XY, fim = true) { mexe(id, (c) => ({ lugares: chave && p ? { ...c.lugares, [chave]: p } : {} })); if (fim && !vivas.has(id)) void guardar(id, false); }

/* ---------- a passada ---------- */
type Viva = { vez: string; vale: boolean; /** Põe de volta o resultado de antes: esta passada parou sem abrir nada que sirva. */ volta?: () => void };
const vivas = new Map<string, Viva>(), PAUSA = 1200, GUARDA = 20_000;
const uteis = (p: Passada | null | undefined) => (p ? abertas(p) : 0);
const naTela = (id: string) => { const h = `${window.location.hash}${window.location.pathname}${window.location.search}`; return h.includes('/debug') && h.includes(id); };
const porque = (e: unknown) => fraseDoErro(e);
const AVISO = { entrar: 'O sistema pede para entrar.', caiu: 'O sistema parou de responder. Confira se ele está no ar.' };

export function pararCaca(id: string) {
  const v = vivas.get(id); if (!v) return; v.vale = false; vivas.delete(id); if (v.vez) void motorDe(id).parar(v.vez).catch(() => undefined);
  mexe(id, (c) => ({ andando: '', refazendo: [], passada: c.passada && c.andando === 'passada' ? parar(c.passada, Date.now()) : c.passada }));
  if (v.volta && !uteis(corridaDe(id).passada)) { v.volta(); return; } void guardar(id, true);
}
/** Começa a caçar. `mais`: em vez de recomeçar, continua a passada que parou, com até tantas telas a mais. */
export async function cacar(id: string, { palavra = false, deFora = false, mais }: { palavra?: boolean; deFora?: boolean; mais?: number } = {}) {
  const s = sistemaDe(id); if (!s || vivas.has(id)) return; const v: Viva = { vez: '', vale: true }; vivas.set(id, v);
  await lerCorrida(id); if (!v.vale) return;
  const motor = motorDe(id), c0 = corridaDe(id), agora = Date.now(), continua = mais !== undefined && !!c0.passada && c0.passada.fim !== 'completa';
  // o que se sabia vira a comparação: "resolvido" e "novo" saem daqui
  const antes = !continua && uteis(c0.passada) ? { ...paraComparar(telasDe(s, c0), agora), telas: { ...c0.antes?.telas, ...paraComparar(telasDe(s, c0), agora).telas } } : c0.antes;
  const volta = () => mexe(id, { passada: c0.passada, antes: c0.antes }); if (uteis(c0.passada)) v.volta = volta;
  for (const x of Object.values(c0.deAntes)) for (const u of [x.mini, x.inteira]) if (u.startsWith('blob:')) URL.revokeObjectURL(u);
  mexe(id, { andando: 'passada', aviso: null, antes, deAntes: {}, passada: continua ? seguir(c0.passada!, mais) : novaPassada(s, agora, deFora || !!c0.passada?.deFora) });
  const relogio = window.setInterval(() => { if (v.vale && uteis(corridaDe(id).passada)) void guardar(id, false); }, GUARDA);
  try {
    const r = await motor.comecar(id, { palavra }); if (!v.vale) { void motor.parar(r.vez).catch(() => undefined); return; } v.vez = r.vez;
    await andar((url, primeira) => motor.visitar(r.vez, url, { primeira }), corridaDe(id).passada!, { vias: r.vias, pausa: s.ambiente === 'producao' ? PAUSA : 0, vale: () => v.vale, porque }, (p, veio) => { poeFoto(id, veio); mexe(id, { passada: p }); });
  } catch (e) { if (v.vale) { volta(); mexe(id, { aviso: { tipo: 'erro', diz: fraseDoErro(e, 'começar') } }); } } finally { window.clearInterval(relogio); }
  if (!v.vale) return; vivas.delete(id); if (v.vez) void motor.parar(v.vez).catch(() => undefined);
  const p = corridaDe(id).passada, fim = p?.fim; mexe(id, { andando: '' });
  if (fim === 'entrar' || fim === 'caiu') mexe(id, { aviso: { tipo: fim, diz: AVISO[fim] } });
  // não passou da porta: o resultado de antes vale mais do que a foto da tela de entrar
  if (!uteis(p) && uteis(c0.passada)) { volta(); return; }
  if (!uteis(p) || !v.vez) return;
  await guardar(id, true); if (!naTela(id)) avisar(s, telasDe(s, corridaDe(id)));
}
function avisar(s: Sistema, telas: TelaPronta[]) {
  const c = contas(telas), n = problemas(telas).filter((p) => p.achado.peso !== 'dica').length;
  useAvisos.getState().push({ svc: 'debug', title: s.nome, body: n ? `${n === 1 ? '1 problema' : `${n} problemas`} em ${c.vistas === 1 ? '1 tela' : `${c.vistas} telas`}.` : `${c.vistas === 1 ? 'A tela funciona' : `As ${c.vistas} telas funcionam`}.`, tone: c.quebrada ? 'erro' : 'ok', rota: `/debug?s=${s.id}` });
}

/** Abre só estas telas de novo e mostra o que mudou: é assim que se prova um conserto. */
export async function conferir(id: string, chaves: string[], { palavra = false }: { palavra?: boolean } = {}) {
  const s = sistemaDe(id), c0 = corridaDe(id); if (!s || !c0.passada || vivas.has(id) || !chaves.length) return;
  // nunca passou da primeira tela: abrir só ela não diria nada do resto. A passada segue dali
  if (!uteis(c0.passada)) return cacar(id, { palavra, mais: 0 });
  const v: Viva = { vez: '', vale: true }; vivas.set(id, v);
  const motor = motorDe(id); mexe(id, { andando: 'conferindo', refazendo: chaves, aviso: null }); let fim: '' | 'entrar' | 'parou' = '';
  const passou = (chave: string) => mexe(id, (c) => ({ refazendo: c.refazendo.filter((x) => x !== chave) }));
  try {
    const r = await motor.comecar(id, { palavra }); if (!v.vale) { void motor.parar(r.vez).catch(() => undefined); return; } v.vez = r.vez;
    fim = await conferirDeNovo((url) => motor.visitar(r.vez, url), () => corridaDe(id).passada!, chaves, { vias: r.vias, pausa: s.ambiente === 'producao' ? PAUSA : 0, vale: () => v.vale, porque }, {
      antesDe: async (chave) => {
        const c = corridaDe(id), t = telasDe(s, c).find((x) => x.chave === chave), k = t?.prova?.foto; if (!t || t.estado !== 'vista') return; const inteira = k ? await fotoInteira(id, k) : '';
        mexe(id, (x) => ({ antes: { quando: Date.now(), telas: { ...x.antes?.telas, ...paraComparar([t], 0).telas } }, ...(k ? { deAntes: { ...x.deAntes, [chave]: { mini: x.fotos[k] ?? '', inteira } } } : {}) }));
      },
      poe: (p, chave, veio) => { poeFoto(id, veio); mexe(id, { passada: p }); passou(chave); },
      falhou: (chave, diz) => { mexe(id, { aviso: { tipo: 'erro', diz } }); passou(chave); },
    });
  } catch (e) { if (v.vale) mexe(id, { aviso: { tipo: 'erro', diz: fraseDoErro(e, 'conferir de novo') } }); }
  if (!v.vale) return; vivas.delete(id); if (v.vez) void motor.parar(v.vez).catch(() => undefined);
  mexe(id, { andando: '', refazendo: [], ...(fim === 'entrar' ? { aviso: { tipo: 'entrar' as const, diz: 'A sua entrada neste sistema acabou. Entre de novo para conferir.' } } : {}) }); await guardar(id, true);
}

/** A pessoa entrou: continua de onde a passada parou, ou começa. */
export const depoisDeEntrar = (id: string, palavra: boolean) => { const c = corridaDe(id); mexe(id, { aviso: null }); return cacar(id, { palavra, ...(c.passada?.fim === 'entrar' && uteis(c.passada) ? { mais: 0 } : {}) }); };
