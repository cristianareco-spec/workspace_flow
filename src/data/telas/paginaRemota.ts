/**
 * Uma tela que está aberta em outro lugar (APK Star): o app no celular da pessoa, ou um Chrome deste computador. O Editor
 * de telas trabalha com ela como trabalha com a página de dentro do trama (components/telas/Quadro.tsx): roda código,
 * escuta os avisos e recarrega. Aqui só muda o caminho, que é o protocolo de depuração do Chrome (CDP) levado pelo apk-star.
 *
 * A regra de segurança é a mesma do Quadro: o editor só entra em endereço do projeto. Se a tela foi para fora, ele sai na
 * hora, e nada do que ela diz vale. Cada pedido vai para um documento certo: se a página troca no meio do caminho, o
 * pedido se perde, em vez de cair na página nova.
 *
 * O localhost de um celular é o próprio celular, e não este computador: muito app pronto abre a tela dele em
 * https://localhost. Num aparelho, nenhum endereço vale sozinho: só o que a pessoa disse que é do projeto dela.
 */
import type { Sessao } from './sessao.ts';
import { daRedeDeCasa } from './espelho.ts';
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
  /** Os endereços que a pessoa disse que são do projeto, só protocolo, nome e porta (`http://192.168.0.10:5173`). */
  origens?: string[];
  /** A tela está num aparelho. Sem isto ela é de um Chrome deste computador, e o localhost dele já vale. */
  noAparelho?: boolean;
  /** A tela foi para outro endereço do projeto. */ aoNavegar?: (url: string) => void;
  /** A tela saiu do projeto: o endereço de fora, ou vazio quando voltou. */ aoFora?: (url: string) => void;
  /** O endereço do projeto não abriu, ou a tela não respondeu ao ligar. */ aoFalhar?: () => void;
  /** A ligação caiu. O que não foi salvo continua na sessão, e volta quando ela for ligada de novo. */ aoCair?: () => void;
};
export type Remota = {
  url: () => string;
  /** O editor está dentro da tela agora. */ dentro: () => boolean;
  /** Leva a tela para outro endereço do projeto. Falso quando o endereço não é do projeto ou a tela não foi. */ ir: (url: string) => Promise<boolean>;
  /** Abre de novo a página em que a tela está, mesmo que ela não tenha aberto. */ recarregar: () => Promise<boolean>;
  /** Tira o editor da tela e larga a ligação. Espera a tela responder antes, para ela não ficar com a camada do editor por cima. */ desligar: () => Promise<void>;
};
/** Um documento aberto no quadro. `unico` não se repete nem quando a página troca de processo. */
type Documento = { id: number; unico: string; quadro: string };
type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (typeof x === 'object' && x !== null ? x as Obj : {}), txt = (x: unknown) => (typeof x === 'string' ? x : '');
const origemDe = (url: string) => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.origin : ''; } catch { return ''; } };
/** O endereço, se ele é do projeto. O resto do mundo dá vazio. */
export function enderecoDoProjeto(url: string, origens: string[] = [], noAparelho = false): string {
  if (!/^https?:\/\//i.test(url)) return ''; const local = enderecoLocal(url); if (local && !noAparelho) return local; if (local && !new URL(local).port) return '';
  try { const u = new URL(url); return !u.username && !u.password && origens.some((o) => origemDe(o) === u.origin) ? u.href : ''; } catch { return ''; }
}
/**
 * O que parece ser um endereço que ainda não é do projeto. `pronto`: o app traz a tela dentro dele, e só dá para olhar.
 * `talvez`: pode ser o servidor do projeto, e só a pessoa sabe. `fora`: o resto.
 */
export function pareceSer(url: string, noAparelho: boolean): 'pronto' | 'talvez' | 'fora' {
  const local = /^https?:\/\//i.test(url) ? enderecoLocal(url) : ''; if (noAparelho && (local ? !new URL(local).port : /^(?:file|capacitor|ionic):/i.test(url))) return 'pronto';
  return (noAparelho && local) || daRedeDeCasa(url) ? 'talvez' : 'fora';
}
/** Uma tela do projeto (`/clientes`) no endereço em que ele roda. Vazio: dali não dá para chegar nela. */
export function telaDoProjeto(rota: string, base: string, origens: string[] = [], noAparelho = false): string {
  const casa = enderecoDoProjeto(base, origens, noAparelho); if (!casa) return ''; try { return enderecoDoProjeto(new URL(rota, casa).href, origens, noAparelho); } catch { return ''; }
}
/** Uma página aberta lá. O endereço e o título vêm de fora. */
export type PaginaAberta = { id: string; url: string; titulo: string };
/**
 * Em qual das páginas abertas ligar. Só escolhe sozinho quando não há dúvida: a única que existe, a mesma de antes, ou a única
 * no endereço do projeto. Nulo: a pessoa escolhe. O navegador põe na frente a última que ela usou, que pode ser a do banco.
 */
export function qualPagina(l: PaginaAberta[], { antes = '', casa = '', origens = [] as string[], noAparelho = false } = {}): PaginaAberta | null {
  const so = (x: PaginaAberta[]) => (x.length === 1 ? x[0] : null), o = origemDe(casa);
  return so(l) ?? so(l.filter((p) => p.id === antes)) ?? so(l.filter((p) => o && origemDe(p.url) === o)) ?? so(l.filter((p) => enderecoDoProjeto(p.url, origens, noAparelho)));
}

/** Liga a sessão do editor na tela do outro lado do canal. Para voltar depois de uma queda, é só ligar de novo a mesma sessão. */
export function ligarRemota(sessao: Pick<Sessao, 'ligar' | 'carregou' | 'aviso'>, canal: Canal, op: OpcoesRemota = {}): Remota {
  let url = canal.url, principal = '', fim = false, fora = false, senha = 0;
  /** O documento de cada quadro, e aquele em que o editor está. `ouvindo`: o que ele diz já vale. */
  const documentos = new Map<number, Documento>(); let vivo: Documento | null = null, ouvindo = '', entrando = '';
  const esperando = new Set<(e: Error) => void>(), projeto = (u: string) => !!enderecoDoProjeto(u, op.origens, op.noAparelho);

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
  /** O trama só escuta e roda código numa página do projeto. Enquanto a tela está fora, ele só sabe para onde ela foi. */
  let escutando = false; const escutar = async () => { if (escutando) return; escutando = true; try { await enviar('Runtime.enable'); } catch (e) { escutando = false; throw e; } };
  const naoRespondeu = () => { if (!fim) op.aoFalhar?.(); };
  /** O documento que nasceu é de fora? Nele não roda nem a pergunta de onde ele está: quem conta é o `Page.frameNavigated`. */
  const deFora = (origem: string) => !!principal && (!projeto(url) || (/^https?:\/\/./.test(origem) && !projeto(`${origem}/`)));
  const doPrincipal = () => [...documentos.values()].filter((d) => d.quadro === principal).pop() ?? null;
  /** A tela está neste endereço. Fora do projeto, o editor é desligado antes de qualquer outra coisa. */
  const chegou = (u: string) => {
    const era = url; url = u;
    if (!projeto(u)) { largar(); sessao.ligar(null); if (/^chrome-error:/.test(u)) op.aoFalhar?.(); else if (u && (!fora || u !== era)) { fora = true; op.aoFora?.(u); } return; }
    if (fora) { fora = false; op.aoFora?.(''); } if (u !== era) op.aoNavegar?.(u); void escutar().catch(naoRespondeu);
  };

  const eventos: Record<string, (p: Obj) => void> = {
    'Runtime.executionContextCreated': (p) => { const c = obj(p.context), a = obj(c.auxData); if (a.isDefault !== true || typeof c.id !== 'number') return; const d = { id: c.id, unico: txt(c.uniqueId), quadro: txt(a.frameId) }; documentos.set(d.id, d); if (!deFora(txt(c.origin))) void conhecer(d); },
    'Runtime.executionContextDestroyed': (p) => { const id = Number(p.executionContextId); if (vivo?.id === id) largar(); documentos.delete(id); },
    'Runtime.executionContextsCleared': () => { largar(); documentos.clear(); },
    'Page.frameNavigated': (p) => {
      const f = obj(p.frame); if (f.parentId) return; principal = txt(f.id); largar();
      if (f.unreachableUrl) { if (!projeto(txt(f.unreachableUrl))) { chegou(txt(f.unreachableUrl)); return; } url = txt(f.url); sessao.ligar(null); op.aoFalhar?.(); return; }
      chegou(txt(f.url) + txt(f.urlFragment)); const d = projeto(url) && doPrincipal(); if (d) void conhecer(d);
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
  void enviar('Page.enable').then(() => { if (projeto(url)) return escutar(); chegou(url); }).catch(naoRespondeu);

  return {
    url: () => url, dentro: () => !!vivo && !!ouvindo && projeto(url),
    ir: async (u) => { const vai = enderecoDoProjeto(u, op.origens, op.noAparelho); if (!vai) return false; try { return !txt(obj(await enviar('Page.navigate', { url: vai })).errorText); } catch { return false; } },
    recarregar: () => enviar('Page.reload', { ignoreCache: true }).then(() => true, () => false),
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
