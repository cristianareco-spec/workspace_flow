/**
 * Uma tela que está aberta em outro lugar (APK Star): o app no celular da pessoa, ou um Chrome deste computador. O Editor
 * de telas trabalha com ela como trabalha com a página de dentro do trama (components/telas/Quadro.tsx): roda código,
 * escuta os avisos e recarrega. Aqui só muda o caminho, que é o protocolo de depuração do Chrome (CDP) levado pelo apk-star.
 *
 * A regra de segurança é a mesma do Quadro: o editor só entra em endereço do projeto. Se a tela foi para fora, ele sai na
 * hora, e nada do que ela diz vale. Cada pedido vai para um documento certo: se a página troca no meio do caminho, o
 * pedido se perde, em vez de cair na página nova.
 */
import type { Sessao } from './sessao.ts';
import { enderecoLocal } from './gente.ts';

const MARCA = '__TELAS__';

/** O caminho até a tela. Quem monta é a ponte do app (`canalDaPonte`) ou o teste. */
export type Canal = {
  enviar: (metodo: string, params?: object) => Promise<unknown>;
  aoEvento: (f: (metodo: string, params: unknown) => void) => (() => void) | void;
  /** Avisa quando a ligação caiu: o cabo saiu, o app fechou, o apk-star parou. */
  aoFechar?: (f: () => void) => (() => void) | void;
  /** O endereço em que a tela estava ao ligar. */
  url: string;
};
export type OpcoesRemota = {
  /** Outros endereços do projeto, só protocolo, nome e porta (`http://192.168.0.10:5173`). O deste computador já vale. */
  origens?: string[];
  /** A tela foi para outro endereço do projeto. */ aoNavegar?: (url: string) => void;
  /** A tela saiu do projeto: o endereço de fora, ou vazio quando voltou. */ aoFora?: (url: string) => void;
  /** O endereço do projeto não abriu, ou a tela não respondeu ao ligar. */ aoFalhar?: () => void;
  /** A ligação caiu. O que não foi salvo continua na sessão, e volta quando ela for ligada de novo. */ aoCair?: () => void;
};
export type Remota = {
  url: () => string;
  /** O editor está dentro da tela agora. */ dentro: () => boolean;
  /** Leva a tela para outro endereço do projeto. Falso quando o endereço não é do projeto ou a tela não foi. */ ir: (url: string) => Promise<boolean>;
  /** Tira o editor da tela e larga a ligação. Espera a tela responder antes, para ela não ficar com a camada do editor por cima. */ desligar: () => Promise<void>;
};
/** Um documento aberto no quadro. `unico` não se repete nem quando a página troca de processo. */
type Documento = { id: number; unico: string; quadro: string };
type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (typeof x === 'object' && x !== null ? x as Obj : {}), txt = (x: unknown) => (typeof x === 'string' ? x : '');
/** O endereço, se ele é do projeto. O resto do mundo dá vazio. */
export function enderecoDoProjeto(url: string, origens: string[] = []): string {
  if (!/^https?:\/\//i.test(url)) return ''; const daqui = enderecoLocal(url); if (daqui) return daqui;
  try { const u = new URL(url); return !u.username && !u.password && origens.some((o) => { try { const x = new URL(o); return /^https?:$/.test(x.protocol) && x.origin === u.origin; } catch { return false; } }) ? u.href : ''; } catch { return ''; }
}

/** Liga a sessão do editor na tela do outro lado do canal. Para voltar depois de uma queda, é só ligar de novo a mesma sessão. */
export function ligarRemota(sessao: Pick<Sessao, 'ligar' | 'carregou' | 'aviso'>, canal: Canal, op: OpcoesRemota = {}): Remota {
  let url = canal.url, principal = '', fim = false, fora = false, senha = 0;
  /** O documento de cada quadro, e aquele em que o editor está. `ouvindo`: o que ele diz já vale. */
  const documentos = new Map<number, Documento>(); let vivo: Documento | null = null, ouvindo = '', entrando = '';
  const esperando = new Set<(e: Error) => void>(), projeto = (u: string) => !!enderecoDoProjeto(u, op.origens);

  /** Um pedido não fica esperando para sempre: se a ligação cair, ele falha junto. */
  const enviar = (metodo: string, params?: object) => new Promise<unknown>((sim, nao) => {
    if (fim) { nao(new Error('A ligação com a tela caiu.')); return; } esperando.add(nao);
    canal.enviar(metodo, params).then(sim, nao).finally(() => { esperando.delete(nao); });
  });
  const avaliar = async (codigo: string, d: Documento): Promise<unknown> => {
    const r = obj(await enviar('Runtime.evaluate', { expression: codigo, awaitPromise: true, returnByValue: true, ...(d.unico ? { uniqueContextId: d.unico } : { contextId: d.id }) }));
    if (r.exceptionDetails) throw new Error(txt(obj(obj(r.exceptionDetails).exception).description) || 'A página recusou o pedido.');
    return obj(r.result).value ?? null;
  };
  const pagina = {
    rodar: (codigo: string): Promise<unknown> => (vivo && projeto(url) ? avaliar(codigo, vivo) : Promise.resolve(null)), url: () => url,
    // sem o cache: um servidor de arquivos simples não diz que o estilo mudou, e a tela mostraria o código de antes
    recarregar: () => { void enviar('Page.reload', { ignoreCache: true }).catch(() => undefined); },
  };

  const largar = () => { const estava = vivo; vivo = null; ouvindo = ''; entrando = ''; return estava; };
  /** O documento abriu e está pronto: o editor entra nele, uma vez só. */
  const entrar = async (d: Documento) => {
    if (fim || !projeto(url) || vivo === d || documentos.get(d.id) !== d) return; largar(); vivo = d;
    // ao ligar, a tela repete avisos antigos. A senha marca onde eles acabam: antes dela, nada vale
    const s = entrando = `${MARCA}#${++senha}`; try { await avaliar(`console.debug(${JSON.stringify(s)})`, d); } catch { if (vivo === d) largar(); return; }
    if (vivo !== d) return; sessao.ligar(pagina); void sessao.carregou();
  };
  /** Descobre se este documento é o da tela (e não o de um quadro dentro dela), onde ele está e se já abriu. */
  const conhecer = async (d: Documento) => {
    if (principal && d.quadro !== principal) return; let r: unknown = null;
    try { r = await avaliar('self === top ? [location.href, document.readyState] : null', d); } catch { return; } if (!Array.isArray(r) || fim || documentos.get(d.id) !== d) return;
    principal = d.quadro; chegou(txt(r[0])); if (r[1] !== 'loading') void entrar(d);
  };
  const doPrincipal = () => [...documentos.values()].filter((d) => d.quadro === principal).pop() ?? null;
  /** A tela está neste endereço. Fora do projeto, o editor é desligado antes de qualquer outra coisa. */
  const chegou = (u: string) => {
    const era = url; url = u;
    if (!projeto(u)) { largar(); sessao.ligar(null); if (u && !/^chrome-error:/.test(u) && (!fora || u !== era)) { fora = true; op.aoFora?.(u); } return; }
    if (fora) { fora = false; op.aoFora?.(''); } if (u !== era) op.aoNavegar?.(u);
  };

  const eventos: Record<string, (p: Obj) => void> = {
    'Runtime.executionContextCreated': (p) => { const c = obj(p.context), a = obj(c.auxData); if (a.isDefault !== true || typeof c.id !== 'number') return; const d = { id: c.id, unico: txt(c.uniqueId), quadro: txt(a.frameId) }; documentos.set(d.id, d); void conhecer(d); },
    'Runtime.executionContextDestroyed': (p) => { const id = Number(p.executionContextId); if (vivo?.id === id) largar(); documentos.delete(id); },
    'Runtime.executionContextsCleared': () => { largar(); documentos.clear(); },
    'Page.frameNavigated': (p) => {
      const f = obj(p.frame); if (f.parentId) return; principal = txt(f.id); largar();
      if (f.unreachableUrl) { url = txt(f.url); sessao.ligar(null); op.aoFalhar?.(); return; }
      chegou(txt(f.url) + txt(f.urlFragment)); const d = doPrincipal(); if (d) void conhecer(d);
    },
    'Page.navigatedWithinDocument': (p) => { if (p.frameId === principal && txt(p.url)) chegou(txt(p.url)); },
    'Page.domContentEventFired': () => { const d = doPrincipal(); if (d) void entrar(d); },
    'Runtime.consoleAPICalled': (p) => {
      if (!vivo || p.executionContextId !== vivo.id || !projeto(url)) return; const m = txt(obj((p.args as unknown[] | undefined)?.[0]).value); if (!m.startsWith(MARCA)) return;
      if (m === entrando) { ouvindo = entrando; return; } if (!ouvindo || ouvindo !== entrando) return;
      let o: unknown = null; try { o = JSON.parse(m.slice(MARCA.length)); } catch { /* não era nosso */ } sessao.aviso(o);
    },
  };
  /** Daqui em diante nada mais entra nem sai. */
  const acabar = () => { fim = true; largar(); documentos.clear(); soltaEventos?.(); soltaFim?.(); for (const nao of esperando) nao(new Error('A ligação com a tela caiu.')); esperando.clear(); sessao.ligar(null); };
  const soltaEventos = canal.aoEvento((metodo, params) => { if (!fim) eventos[metodo]?.(obj(params)); });
  const soltaFim = canal.aoFechar?.(() => { if (fim) return; acabar(); op.aoCair?.(); });
  // primeiro a página, para nenhuma troca de endereço passar sem ser vista. Depois os documentos que já estão abertos
  void enviar('Page.enable').then(() => enviar('Runtime.enable')).catch(() => { if (!fim) op.aoFalhar?.(); });

  return {
    url: () => url, dentro: () => !!vivo && !!ouvindo && projeto(url),
    ir: async (u) => { const vai = enderecoDoProjeto(u, op.origens); if (!vai) return false; try { return !txt(obj(await enviar('Page.navigate', { url: vai })).errorText); } catch { return false; } },
    desligar: async () => {
      if (fim) return; const d = vivo; if (d && projeto(url)) { let r = 0; await Promise.race([avaliar('window.__telas?.sair()', d).catch(() => undefined), new Promise((f) => { r = setTimeout(f, 1500) as unknown as number; })]); clearTimeout(r); }
      if (!fim) acabar();
    },
  };
}

/** O que a ponte do app (`desktop.star`) precisa ter para levar a sessão até a tela. */
export type PonteDaTela = {
  enviarTela: (sessao: string, metodo: string, params?: object) => Promise<unknown>;
  aoAviso: (f: (a: { tipo: 'cdp'; sessao: string; metodo: string; params: unknown } | { tipo: 'fechou'; sessao: string }) => void) => () => void;
};
/** O canal de uma tela ligada com `desktop.star.ligarTela`. */
export function canalDaPonte(ponte: PonteDaTela, tela: { sessao: string; url: string }): Canal {
  return {
    url: tela.url, enviar: (metodo, params) => ponte.enviarTela(tela.sessao, metodo, params),
    aoEvento: (f) => ponte.aoAviso((a) => { if (a.tipo === 'cdp' && a.sessao === tela.sessao) f(a.metodo, a.params); }),
    aoFechar: (f) => ponte.aoAviso((a) => { if (a.tipo === 'fechou' && a.sessao === tela.sessao) f(); }),
  };
}
