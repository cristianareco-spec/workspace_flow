/**
 * Uma tela aberta no Editor de telas (0.42): junta a página, o código e as mudanças que ainda não foram salvas.
 * Não sabe de janela nem de React: a mesma sessão serve para a janela do trama, para o teste e para a IA.
 *
 * Toda mudança é uma operação em JSON (ver planejar.ts), venha da mão ou da IA, e passa pelo mesmo caminho: prévia,
 * código ao lado, desfazer, salvar e conferir. O que a tela mostra é o que o código vai ter. Sem certeza, não grava.
 */
import { atributo, classesEm, ler, linhaDe, type Edicao, type Escrito, type Lido } from './codigo.ts';
import { nomeNoArquivo, type Valores } from './css.ts';
import { Localizador, mesmoElemento, type Dono, type Io, type Usos } from './achar.ts';
import { linhasDe, type LinhaCodigo } from './linhas.ts';
import { avisoLimpo, valoresLimpos } from './aviso.ts';
import type { Curto, Medida, NaPrevia, NaTela, Servidor, TemaDaPagina } from './pagina.ts';
import { roteiro } from './pagina.ts';
import { chaveDe, lugarDe, planejar, resultado, somar, type Alvo, type Lugar, type Manda, type Operacao, type Plano, type RegraVista } from './planejar.ts';
import { montarPaleta, type Paleta } from './tema.ts';
import { mesmoValor, px } from './valores.ts';
import { comTamanhoProprio, resumoParaIA, semMedidaPresa } from './esticar.ts';
import { acharCoisa, agoraLimpo, alcasLimpas, coisasLimpas, linhasDaTela, relato, DA_TELA, type Coisa, type Escolha, type PedidoIA, type Recusa } from './paraIA.ts';

/** A página do projeto: um navegador dentro do app, um quadro na web, ou o navegador do teste. */
export type Pagina = { rodar: (codigo: string) => Promise<unknown>; url: () => string; recarregar: () => void };
type Passo = { gesto: string; ops: Operacao[] };
/** `paginaNossa`: a página é a de exemplo do trama, e os atalhos que ela avisa valem. `pressa` encurta as esperas, para os testes. */
export type Opcoes = { presos?: () => string[]; gravou?: (arquivo: string, linha: number) => void; paginaNossa?: boolean; pressa?: number };
/** Um elemento em que a pessoa mexeu ou está mexendo. Sem `alvo`: não achei no código, e só a IA pode gravar. */
type Vivo = { lugar: Lugar; alvo: (Alvo & { donos: Dono[] }) | null; chaves: string[]; donos: string[][]; visto: { lugar: number[]; tag: string }; iguais: number; classes: string[]; css: Valores; componente: string; nome: string };
export type Onde = { jeito: 'um' | 'lista' | 'componente' | 'regra' | 'uso'; frase: string; quantos: number };
export type Recado = { tom: 'ok' | 'atencao' | 'erro'; texto: string; /** A IA pode resolver. */ ia?: boolean };
export type Arquivo = { arquivo: string; linhas: LinhaCodigo[]; /** Posição em `linhas` do que interessa agora. */ foco: number; mudou: boolean };
export type Falta = { chave: string; props: string[]; motivo: string };
export type Vista = {
  fase: 'abrindo' | 'pronta' | 'salvando'; modo: 'editar' | 'usar'; el: NaTela | null; /** Procurando no código. */ achando: boolean; motivo: '' | 'nada' | 'varios' | 'outra-pasta';
  lugar: Lugar | null; /** O estilo do escolhido como a tela mostra agora. */ css: Valores; onde: Onde | null; paleta: Paleta | null; mudancas: number; /** Quantas o próprio trama sabe gravar. */ grava: number; /** Quantas são do lugar escolhido. */ aqui: number; desfaz: boolean; refaz: boolean;
  falta: Falta[]; codigo: Arquivo | null; arquivos: string[]; recado: Recado | null; /** Cresce cada vez que o código ao lado muda: acende o fio. */ pulso: number; /** A parte do elemento que a pessoa pegou por último. */ parte: string; /** Está mudando neste instante, com o mouse ou com as setas. */ mexendo: boolean; /** O botão do mouse está apertado numa alça ou numa faixa. */ puxando: boolean; escrevendo: boolean;
};
const NADA: Vista = { fase: 'abrindo', modo: 'editar', el: null, achando: false, motivo: '', lugar: null, css: {}, onde: null, paleta: null, mudancas: 0, grava: 0, aqui: 0, desfaz: false, refaz: false, falta: [], codigo: null, arquivos: [], recado: null, pulso: 0, parte: '', mexendo: false, puxando: false, escrevendo: false };

const nomeDo = (a: string) => a.split('/').pop() ?? a, pausa = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)), plural = (n: number, um: string, mais: string) => `${n} ${n === 1 ? um : mais}`;
/** Uma família de propriedades é uma mudança só para a pessoa: puxar o canto muda largura e altura. */
const familia = (p: string) => (/^(width|height|flex-grow|flex-basis)$/.test(p) ? 'tamanho' : /radius$/.test(p) ? 'cantos' : /^(padding|margin)-/.exec(p)?.[1] ?? (/^border-/.test(p) ? 'borda' : /gap$/.test(p) ? 'vão' : p));
const contar = (ops: Operacao[]) => somar(ops).reduce((n, o) => n + (o.tipo === 'texto' ? 1 : new Set(Object.keys(o.valores).map(familia)).size), 0);

/** Leituras repetidas em seguida não voltam ao disco. Antes de gravar, a leitura é sempre direta. */
function comMemoria(io: Io): Io & { limpar: () => void } {
  const l = new Map<string, { t: number; p: ReturnType<Io['ler']> }>(), b = new Map<string, { t: number; p: ReturnType<Io['buscar']> }>();
  const serve = <T,>(m: Map<string, { t: number; p: T }>, k: string, ms: number, f: () => T): T => { const x = m.get(k); if (x && Date.now() - x.t < ms) return x.p; const p = f(); m.set(k, { t: Date.now(), p }); return p; };
  return { root: io.root, ler: (a) => serve(l, a, 1200, () => io.ler(a)), buscar: (t) => serve(b, t, 20000, () => io.buscar(t)), gravar: (a, t, m) => { l.clear(); b.clear(); return io.gravar(a, t, m); }, ...(io.daPasta ? { daPasta: io.daPasta } : {}), limpar: () => { l.clear(); b.clear(); } };
}

export class Sessao {
  private v: Vista = NADA; private ouvintes = new Set<() => void>(); private io: ReturnType<typeof comMemoria>; private disco: Io; private op: Opcoes;
  private pagina: Pagina | null = null; private loc: Localizador; private escalaDa = 1; private vez = 0; private aberta = false; private g = 0;
  private passos: Passo[] = []; private refeitos: Passo[] = []; private salvos: { arquivos: { arquivo: string; antes: string; depois: string }[]; passos: Passo[] }[] = [];
  private vivos = new Map<string, Vivo>(); private vivo: Vivo | null = null; /** O texto de cada arquivo em que as mudanças foram pensadas. */ private arq = new Map<string, string>(); private folhas: Record<string, Lido> = {};
  private textosDe = new Map<string, { lido: Lido; em: Escrito }[]>(); private plano: Plano = { trocas: [], previas: [], nao: [] }; private paletaP: Promise<Paleta> | null = null; private usosP = new Map<string, Promise<Usos>>();
  private rascunho: { valores: Valores; gesto: string; fim: boolean } | null = null; private pintando = false; private denovo = false; private arquivoAberto = ''; private conferindo = false;

  constructor(io: Io, op: Opcoes = {}) { this.disco = io; this.io = comMemoria(io); this.op = op; this.loc = this.novoLocalizador(); }
  private servidor: Servidor = { vite: false, next: false, vivo: true }; private recadoEm = 0; /** Quem estava escolhido quando a página foi recarregada daqui. */ private volta: Vivo['visto'] | null = null;
  private novoLocalizador() { return new Localizador(this.io, (u, g) => this.api<string>('pegar', u, g), async (a) => (await this.api<string[]>('modulos', a)) ?? [], this.servidor); }

  /* ---------- quem olha ---------- */
  vista = () => this.v;
  assinar = (f: () => void) => { this.ouvintes.add(f); return () => { this.ouvintes.delete(f); }; };
  private por(p: Partial<Vista>) { if (p.recado) this.recadoEm = Date.now(); this.v = { ...this.v, ...p }; for (const f of this.ouvintes) f(); }
  /** O que ainda não foi salvo, em JSON: é o que a IA lê e o que ela devolve. */
  operacoes = (): Operacao[] => somar(this.passos.flatMap((p) => p.ops));

  /** Os arquivos que ganhariam texto novo se a pessoa salvasse agora. */
  porSalvar = (): string[] => this.plano.trocas.filter((t) => t.edicoes.length).map((t) => t.arquivo);

  /* ---------- a página ---------- */
  /** Sem página (a janela saiu da tela), o que não foi salvo fica guardado e volta quando ela abrir de novo. */
  ligar(p: Pagina | null) { this.pagina = p; if (!p) { this.aberta = false; this.vivo = null; this.por({ fase: 'abrindo', el: null, achando: false, motivo: '', lugar: null, css: {}, onde: null, mexendo: false, puxando: false, escrevendo: false }); } }
  private async rodar<T>(c: string): Promise<T | null> { try { return (await this.pagina?.rodar(c)) as T ?? null; } catch { return null; } }
  private api<T>(f: string, ...a: unknown[]): Promise<T | null> { return this.rodar<T>(`window.__telas?.${f}(${a.map((x) => JSON.stringify(x) ?? 'null').join(',')})`); }
  /** A página abriu, ou recarregou por inteiro. */
  async carregou() {
    this.vez++; this.aberta = false; this.io.limpar(); this.loc = this.novoLocalizador(); this.paletaP = null; this.usosP.clear();
    await this.rodar(roteiro(this.escalaDa, this.v.modo));
  }
  /** O mouse saiu da página no meio de um puxão: o trama conta onde ele está, e quando soltou. */
  arrasta(x: number, y: number, alt: boolean, shift: boolean, fim: boolean) { if (this.v.puxando) void this.api('arrasta', x, y, alt, shift, fim); }
  escala(n: number) { if (Math.abs(n - this.escalaDa) < 0.001) return; this.escalaDa = n; void this.api('escala', n); }
  modo(m: 'editar' | 'usar') { if (m === this.v.modo) return; this.por({ modo: m }); void (async () => { if (m === 'usar') await this.api('escolher', null); await this.api('modo', m); })(); }
  /** Uma tecla apertada fora da página, com o editor em foco. */
  tecla(e: { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) { void this.api('tecla', { key: e.key, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey }); }
  escolherPai(n = 1) { void this.api('subir', n); }
  soltar() { void this.api('escolher', null); }
  /** Escrever no lugar, sem os dois cliques. */
  escrever() { void this.api('querEscrever'); }
  /** De quem é a página que está aberta. Duas pastas podem usar a mesma porta, e só uma está no ar. */
  async deQuem(): Promise<'este' | 'outro' | ''> {
    const l = (await this.api<Curto[]>('chaves')) ?? []; let outro = false;
    for (const c of l.filter((x) => /^[SVP]\|/.test(x.chave)).slice(0, 14)) { const x = await this.loc.daChave(c.chave, ''); if (x && typeof x === 'object') return 'este'; if (x === 'outra-pasta') outro = true; }
    return outro ? 'outro' : '';
  }
  verArquivo(a: string) { this.arquivoAberto = a; this.mostrarCodigo(); }
  calar() { if (this.v.recado) this.por({ recado: null }); }
  sair() { void this.api('sair'); this.pagina = null; }

  /** Quantos avisos da página foram jogados fora por não terem a forma certa. */
  recusados = 0;
  /** O que a página avisa. Ela é o projeto da pessoa e o que ele carrega de fora: daqui só sai pedido, nunca gravação. */
  aviso(cru: unknown) {
    const o = avisoLimpo(cru); if (!o) { this.recusados++; console.warn(`[telas] aviso recusado: ${String((cru as { t?: unknown } | null)?.t ?? typeof cru).slice(0, 40)}`); return; }
    if (o.t === 'pronta') { void this.pronta(); return; }
    if (o.t === 'escolheu') { void this.escolheu(o.el); return; }
    if (o.t === 'nada') { this.vivo = null; this.rascunho = null; this.por({ el: null, achando: false, motivo: '', lugar: null, css: {}, onde: null, parte: '', mexendo: false, puxando: false, escrevendo: false }); this.mostrarCodigo(); return; }
    if (o.t === 'caixa') { if (this.v.el && o.caixa) this.por({ el: { ...this.v.el, caixa: o.caixa } }); return; }
    if (o.t === 'pega') { this.por({ parte: o.parte, puxando: true }); return; } if (o.t === 'larga') { this.por({ puxando: false }); return; }
    if (o.t === 'muda') { if (this.v.mexendo === o.fim) this.por({ mexendo: !o.fim }); this.mudar(o.valores, `p${this.vez}:${o.gesto}`, o.fim); return; }
    if (o.t === 'texto?') { void this.podeEscrever(o.de); return; }
    if (o.t === 'texto') { this.texto(o.de, o.para, o.fim); return; }
    if (o.t === 'mexeu') { void this.conferir(); return; }
    // gravar, desfazer e refazer mexem no disco: quem pede é a pessoa, e o trama vê o teclado dela por conta própria
    if (o.t === 'tecla' && o.k !== 'sair' && this.op.paginaNossa) void this.atalho(o.k);
  }
  /** Um atalho que veio mesmo da pessoa: do teclado dela, visto pelo trama, ou de um botão do trama. */
  atalho(k: 'desfazer' | 'refazer' | 'salvar'): Promise<boolean | void> { if (this.v.modo !== 'editar' || this.v.escrevendo) return Promise.resolve(false); return k === 'desfazer' ? this.desfazer() : k === 'refazer' ? this.refazer() : this.salvar(); }
  private async pronta() {
    this.servidor = (await this.api<Servidor>('servidor')) ?? this.servidor; this.loc = this.novoLocalizador(); this.aberta = true; if (this.v.fase === 'salvando') return;
    const visto = this.vivo?.visto ?? this.volta; this.vivo = null; this.volta = null; this.por({ fase: 'pronta', el: null, achando: false, lugar: null, onde: null, css: {} });
    if (this.passos.length || this.refeitos.length) await this.refazerVivos();
    if (visto && this.v.modo === 'editar') await this.api('escolher', visto.lugar);
    // a tela de um projeto monta depois de abrir: as cores mais usadas só aparecem aí
    const vez = this.vez; await pausa(700); if (vez === this.vez) void this.paleta();
  }
  private paleta(): Promise<Paleta> {
    return (this.paletaP ??= (async () => {
      const t = (await this.api<TemaDaPagina>('tema')) ?? { rem: 16, vars: {}, cores: [], nomes: [], sombras: [], raios: [], tw: '' as const, react: '', vue: false };
      const p = await montarPaleta(this.io, t, async (l) => (await this.api<string[]>('valores', l)) ?? l.map(() => '')); this.por({ paleta: p }); return p;
    })());
  }

  /* ---------- a escolha ---------- */
  private async escolheu(el: NaTela) { this.vivo = null; this.rascunho = null; this.por({ el, css: el.agora, achando: true, motivo: '', lugar: null, onde: null, parte: '', mexendo: false, puxando: false, escrevendo: false, recado: this.v.recado?.tom === 'erro' || Date.now() - this.recadoEm < 2500 ? this.v.recado : null }); await this.entender(el); }
  /** Acha o escolhido no código. Uma escolha nova no meio do caminho faz esta valer nada. */
  private async entender(el: NaTela) {
    const { vivo, motivo } = await this.localizar(el); if (this.v.el?.n !== el.n) return;
    this.vivo = vivo; this.vivos.set(chaveDe(vivo.lugar), vivo); this.arquivoAberto = ''; this.por({ achando: false, motivo, lugar: vivo.alvo ? vivo.lugar : null });
    const r = this.rascunho; this.rascunho = null; if (r) this.mudar(r.valores, r.gesto, r.fim); else this.mostrarCodigo();
    void this.contarOnde();
  }
  private async localizar(el: NaTela): Promise<{ vivo: Vivo; motivo: Vista['motivo'] }> {
    const paleta = await this.paleta(), url = this.pagina?.url() ?? ''; let r = await this.loc.achar(el, url);
    // nasceu numa biblioteca que veio no mesmo pacote do projeto (o <Link> do Next): sobe até quem usou
    for (let i = 0; i < 8 && !r.achado.ok && r.achado.sobe; i++) { await this.api('deFora', el.nasceu.chave); const f = await this.api<NaTela>('fichaDe', el.lugar, el.tag); if (!f || f.nasceu.chave === el.nasceu.chave) break; f.n = el.n; el = f; if (this.v.el?.n === f.n) this.por({ el: f }); r = await this.loc.achar(el, url); }
    const { achado, donos } = r;
    const vivo: Vivo = { lugar: { arquivo: '', linha: 0, coluna: 0, tag: el.tag, caso: el.nasceu.chave }, alvo: null, chaves: [el.nasceu.chave], donos: [], visto: { lugar: el.lugar, tag: el.tag }, iguais: el.iguais, classes: el.classes, css: el.css, componente: el.componente, nome: '' };
    if (!achado.ok) return { vivo, motivo: achado.motivo };
    const no = achado.ok, onde = lugarDe(no); vivo.nome = no.el.tag;
    // as mudanças pensadas em outra versão deste arquivo precisam ir para a de agora antes de somar com esta
    if ([no.lido, ...donos.map((d) => d.lido)].some((l) => this.velho(l))) await this.reancorar();
    const escolhe = classesEm(no.lido, atributo(no.el, 'className', 'class')).some((p) => !p.sempre && p.fichas.length); vivo.lugar = { ...onde, ...(escolhe ? { caso: [...el.classes].sort().join(' ') } : {}) };
    if (achado.como === 'unico') { const k = `F|${onde.arquivo}:${onde.linha}:${onde.coluna}`, l = this.loc.mesmos(no, (await this.api<Curto[]>('parecidos', el.tag)) ?? []); if (l.length) { await this.api('marcar', k, l); vivo.chaves = [k]; vivo.iguais = l.length; } }
    else for (const c of el.outras) { const x = await this.loc.daChave(c, el.nasceu.nome ? '' : el.tag); if (x && typeof x === 'object' && x.el.de === no.el.de && x.lido.arquivo === no.lido.arquivo) vivo.chaves.push(c); }
    // o arquivo de cada regra: a página só conhece a folha montada
    const vistas = new Map<string, Promise<string>>(), naPagina = no.lido.lingua === 'html' ? no.lido.arquivo : '', arquivoDa = (r: RegraVista) => { const k = JSON.stringify([r.folha, r.caminho]); let p = vistas.get(k); if (!p) vistas.set(k, (p = this.loc.regraNo(r.folha, r.caminho, naPagina))); return p; };
    const manda: Record<string, Manda> = {}; for (const [p, m] of Object.entries(el.manda)) manda[p] = m?.caminho ? { ...m, arquivo: await arquivoDa(m as RegraVista) } : m;
    const regras: RegraVista[] = []; for (const r of el.regras) regras.push({ ...r, arquivo: await arquivoDa(r) });
    for (const a of new Set([...Object.values(manda), ...regras].map((r) => r?.arquivo).filter((x): x is string => !!x))) { const r = await this.io.ler(a), l = r && ler(r.texto, a); if (l) { if (this.velho(l)) await this.reancorar(); this.folhas[a] = l; } }
    vivo.alvo = { ...no, donos, pagina: { classes: el.classes, ativas: el.ativas, css: el.css, manda, regras } }; vivo.donos = donos.map((d) => [el.donos[d.i].chave]); this.projeto = { tema: paleta.tema, vars: paleta.vars };
    return { vivo, motivo: '' };
  }
  private projeto: Pick<Paleta, 'tema' | 'vars'> = { tema: null, vars: [] };
  /** Este arquivo mudou no disco depois que as mudanças de agora foram pensadas. */
  private velho(l: Lido) { const a = this.arq.get(l.arquivo); return a !== undefined && a !== l.texto; }

  /** Onde a mudança vai valer. Vem do plano quando já há mudança; antes disso, do lugar em que o elemento está escrito. */
  private async contarOnde() {
    const v = this.vivo, el = this.v.el; if (!v?.alvo || !el) { this.por({ onde: null }); return; }
    // antes da primeira mudança vale um ensaio, com a propriedade que a pessoa mais mexe entre as que ele já define
    const k = chaveDe(v.lugar), feitas = this.passos.flatMap((s) => s.ops).filter((o) => chaveDe(o.em) === k), p0 = ['padding-left', 'background-color', 'font-size', 'width', 'color'].find((p) => v.alvo!.pagina.manda[p]) ?? 'padding-left', ensaio: Operacao[] = [{ tipo: 'estilo', em: v.lugar, valores: { [p0]: /color/.test(p0) ? '#010203' : `${Math.round(px(v.css[p0])) + 7}px` } }];
    const plano = feitas.length ? this.plano : this.planejar(ensaio), ops = feitas.length ? feitas : ensaio, doEl = plano.previas.filter((p) => p.em === k), regra = plano.previas.find((p) => p.pega.jeito === 'regra' && (!p.de || p.de.includes(k)) && Object.keys(p.por).some((x) => ops.some((o) => o.tipo === 'estilo' && x in o.valores)));
    const e = v.alvo.el, comp = e.componente && /^[A-Z]/.test(e.componente) ? e.componente : '', dono = doEl.length && doEl.every((p) => p.pega.jeito === 'fonte' && p.pega.dono !== undefined) ? v.alvo.donos[(doEl[0].pega as { dono: number }).dono] : null;
    let onde: Onde; const asVezes = doEl.find((p) => p.pega.jeito === 'fonte' && p.pega.asVezes), nesta = async (p: Plano['previas'][number]) => (await this.api<number>('quantos', this.daPrevia(p))) ?? 1;
    if (regra && regra.pega.jeito === 'regra') { const s = nomeNoArquivo(regra.pega.regra.seletor.replace(/:is\(([^()]*)\)/g, '$1')), q = await nesta(regra); onde = { jeito: 'regra', quantos: q, frase: `Vale para tudo que usa ${s}${q > 1 ? `: ${q} nesta tela` : ''}` }; }
    else if (dono) onde = { jeito: 'uso', quantos: 1, frase: `Muda só este ${dono.el.tag}` };
    else if (asVezes) { const q = await nesta(asVezes); onde = { jeito: e.lista ? 'lista' : 'componente', quantos: q, frase: e.lista ? `Vale para os desta lista que estão assim: ${q} agora` : comp ? `Muda todo ${comp} deste tipo: ${q} nesta tela` : `Muda os que estão assim: ${q} nesta tela` }; }
    else if (e.lista) onde = { jeito: 'lista', quantos: v.iguais, frase: v.iguais > 1 ? `Vale para os ${v.iguais} desta lista` : 'Vale para todos desta lista' };
    else {
      let u = 0, certo = false; if (comp) { const arq = v.alvo.lido.arquivo, ku = `${arq}|${comp}`; let p = this.usosP.get(ku); if (!p) this.usosP.set(ku, (p = this.loc.usos(comp, arq))); ({ quantos: u, certo } = await p); }
      // o número do projeto só é dito quando dá para afirmar. Na dúvida, a frase diz o que é certo, e o que a página mostra agora
      const n = Math.max(u, v.iguais), todo = `Muda todo lugar que usa ${comp}${v.iguais > 1 ? `: ${v.iguais} nesta tela` : ''}`;
      onde = comp && n > 1 ? { jeito: 'componente', quantos: n, frase: u < v.iguais ? `Muda os ${n} iguais nesta tela` : certo ? `Muda os ${u} lugares que usam ${comp}` : todo } : v.iguais > 1 ? { jeito: 'lista', quantos: v.iguais, frase: `Muda os ${v.iguais} iguais nesta tela` } : { jeito: 'um', quantos: 1, frase: 'Muda só este' };
    }
    if (this.vivo === v) this.por({ onde });
  }

  /* ---------- mudar ---------- */
  /** Uma mudança de estilo no escolhido: da mão, do teclado ou do painel. O mesmo `gesto` troca o que ele mesmo tinha posto. */
  mudar(pedidos: Valores, gesto = `m${++this.g}`, fim = true) { void this.mudarE(pedidos, gesto, fim); }
  /** O mesmo, para quem espera a tela responder antes de continuar (a IA). */
  private async mudarE(pedidos: Valores, gesto: string, fim: boolean): Promise<void> {
    // quem preenche o espaço que sobra ganha tamanho próprio junto com a medida: sem isso a largura escrita não muda nada
    const limpos = valoresLimpos(pedidos), el = this.v.el, valores = el ? comTamanhoProprio(limpos, el) : limpos;
    // o painel só pede o que dá para escrever. Se um valor não passa, ele não some calado: a pessoa fica sabendo
    if (fim && Object.keys(limpos).length < Object.keys(pedidos ?? {}).length) this.por({ recado: { tom: 'atencao', texto: 'Este valor não tem um jeito certo de escrever aqui.' } });
    if (!el || this.v.fase !== 'pronta' || !Object.keys(valores).length) return;
    if (!this.vivo) { this.rascunho = { valores: { ...(this.rascunho?.gesto === gesto ? {} : this.rascunho?.valores), ...valores }, gesto, fim }; await this.api('mostrar', [...this.previas(), { chaves: [el.nasceu.chave], tirar: [], por: this.rascunho.valores }]); return; }
    const por = new Map<string, Operacao & { tipo: 'estilo' }>(); for (const [p, x] of Object.entries(valores)) { const em = this.lugarPara(this.vivo, p), k = chaveDe(em), o = por.get(k) ?? { tipo: 'estilo' as const, em, valores: {} }; o.valores[p] = x; por.set(k, o); }
    this.passo(gesto, [...por.values()]); await this.atualizar(fim ? { em: this.vivo, valores, gesto } : undefined);
  }
  /**
   * Dois cartões da mesma linha do código podem estar em situações diferentes (um ativo, outro não). Se quem manda na
   * propriedade é o mesmo nos dois, é o mesmo lugar do código, e a mudança nova continua a anterior.
   */
  private lugarPara(v: Vivo, prop: string): Lugar {
    const usados = new Set(this.passos.flatMap((p) => p.ops.map((o) => chaveDe(o.em)))), k = `${v.lugar.arquivo}:${v.lugar.linha}:${v.lugar.coluna}`; if (!v.alvo || usados.has(chaveDe(v.lugar))) return v.lugar;
    for (const o of this.vivos.values()) if (o !== v && o.alvo && usados.has(chaveDe(o.lugar)) && `${o.lugar.arquivo}:${o.lugar.linha}:${o.lugar.coluna}` === k && JSON.stringify(o.alvo.pagina.manda[prop] ?? null) === JSON.stringify(v.alvo.pagina.manda[prop] ?? null)) return o.lugar;
    return v.lugar;
  }
  private passo(gesto: string, ops: Operacao[]) { const u = this.passos[this.passos.length - 1]; if (u?.gesto === gesto) u.ops = ops; else this.passos.push({ gesto, ops }); this.refeitos = []; for (const o of ops) this.guardar(o.em); }
  private guardar(em: Lugar) { const a = this.vivos.get(chaveDe(em))?.alvo; if (!a) return; for (const l of [a.lido, ...a.donos.map((d) => d.lido)]) if (!this.arq.has(l.arquivo)) this.arq.set(l.arquivo, l.texto); for (const r of [...Object.values(a.pagina.manda), ...a.pagina.regras]) if (r?.arquivo && this.folhas[r.arquivo] && !this.arq.has(r.arquivo)) this.arq.set(r.arquivo, this.folhas[r.arquivo].texto); }

  /** Dois cliques num texto: só escreve ali se ele está escrito num lugar só do código. */
  private async podeEscrever(de: string) {
    for (let i = 0; i < 40 && this.v.achando; i++) await pausa(50);
    const v = this.vivo; if (!v || this.v.fase !== 'pronta') return;
    if (v.alvo && !this.textosDe.has(de)) this.textosDe.set(de, await this.loc.textos(de)); if (this.vivo !== v) return;
    // o texto que já foi trocado antes continua com o de origem: a conta é sempre a partir do código
    const p = v.alvo ? this.planejar([{ tipo: 'texto', em: v.lugar, de, para: `${de} .` }]) : null;
    if (p && !p.nao.length) { this.por({ escrevendo: true, recado: null }); await this.api('escrever'); return; }
    this.por({ recado: { tom: 'atencao', texto: p?.nao[0]?.motivo ?? 'Não achei este texto no código.', ia: true } });
  }
  private texto(de: string, para: string, fim: '' | 'sim' | 'nao') {
    const v = this.vivo, gesto = `t${this.vez}:${de}`; if (!v) return; const novo = para.replace(/\s+/g, ' ').trim();
    if (novo) this.passo(gesto, [{ tipo: 'texto', em: v.lugar, de, para: novo }]); if (fim) { const u = this.passos[this.passos.length - 1]; if (u?.gesto === gesto) { if (fim === 'nao' || (novo === de && !this.trocado(v.lugar, de))) this.passos.pop(); else u.gesto = `m${++this.g}`; } this.por({ escrevendo: false }); }
    void this.atualizar();
  }
  /** Este texto já tinha sido trocado antes do último passo? Então escrever o original de novo é uma mudança: ela desfaz a troca. */
  private trocado(em: Lugar, de: string) { const l = (t: string) => t.replace(/\s+/g, ' ').trim(); return somar(this.passos.slice(0, -1).flatMap((p) => p.ops)).some((o) => o.tipo === 'texto' && chaveDe(o.em) === chaveDe(em) && l(o.de) === l(de)); }
  /** Operações prontas, da IA ou de um arquivo: entram como um passo só, com o mesmo cuidado das feitas à mão. */
  async aplicar(ops: Operacao[]): Promise<{ entrou: number; nao: string[] }> {
    const nao: string[] = [], boas: Operacao[] = [];
    for (const o of ops) {
      // o mesmo cuidado da porta da página: só propriedade conhecida, com texto de valor
      const limpa: Operacao | null = o.tipo === 'texto' ? (typeof o.de === 'string' && typeof o.para === 'string' ? o : null) : { ...o, valores: valoresLimpos(o.valores) };
      if (!limpa || (limpa.tipo === 'estilo' && Object.keys(limpa.valores).length < Object.keys((o as Operacao & { tipo: 'estilo' }).valores ?? {}).length)) nao.push('Este valor não tem um jeito certo de escrever aqui.');
      if (!limpa || (limpa.tipo === 'estilo' && !Object.keys(limpa.valores).length)) continue;
      const v = this.vivos.get(chaveDe(limpa.em)) ?? await this.naTela(limpa.em); if (!v) { nao.push('Este lugar do código não aparece nesta tela.'); continue; }
      if (limpa.tipo === 'texto' && !this.textosDe.has(limpa.de)) this.textosDe.set(limpa.de, await this.loc.textos(limpa.de)); boas.push({ ...limpa, em: v.lugar });
    }
    if (boas.length) { this.passo(`m${++this.g}`, boas); await this.atualizar(); } return { entrou: boas.length, nao: [...nao, ...this.plano.nao.map((x) => x.motivo)] };
  }

  /* ---------- do plano à tela ---------- */
  private planejar(ops: Operacao[]): Plano {
    return planejar(ops, (l) => this.vivos.get(chaveDe(l))?.alvo ?? null, { ...this.projeto, estilos: this.folhas, textos: (de) => (this.textosDe.get(de) ?? []).filter((x) => !this.velho(x.lido)) });
  }
  private daPrevia(p: Plano['previas'][number]): NaPrevia {
    if (p.pega.jeito === 'regra') return { chaves: [], regra: { folha: p.pega.regra.folha, caminho: p.pega.regra.caminho }, tirar: p.tirar, por: p.por };
    const v = this.vivos.get(p.em ?? ''), d = p.pega.dono; return { chaves: v?.chaves ?? [], tem: p.pega.tem, ...(d !== undefined && v?.alvo ? { dono: { i: v.alvo.donos[d].i, chaves: v.donos[d] } } : {}), tirar: p.tirar, por: p.por, ...(p.texto ? { texto: p.texto } : {}) };
  }
  /** O que a página mostra: o que vai ao código e, quando `tudo`, também o que só a IA sabe gravar. */
  private previas(tudo = true): NaPrevia[] {
    const l = this.plano.previas.map((p) => this.daPrevia(p)); if (!tudo) return l;
    for (const o of this.operacoes()) for (const n of this.plano.nao) if (n.em === chaveDe(o.em)) {
      const v = this.vivos.get(n.em); if (!v) continue;
      if (o.tipo === 'texto') { if (n.props.includes('texto')) l.push({ chaves: v.chaves, tirar: [], por: {}, texto: { de: o.de, para: o.para } }); } else { const por = Object.fromEntries(Object.entries(o.valores).filter(([p]) => n.props.includes(p))); if (Object.keys(por).length) l.push({ chaves: v.chaves, tirar: [], por }); }
    }
    return l;
  }
  private async atualizar(fim?: { em: Vivo; valores: Valores; gesto: string }) {
    this.plano = this.planejar(this.passos.flatMap((p) => p.ops)); const limpo = this.plano.trocas.some((t) => t.edicoes.length);
    this.por({ mudancas: contar(this.passos.flatMap((p) => p.ops)), grava: limpo ? this.contarGrava() : 0, desfaz: this.passos.length + this.salvos.length > 0, refaz: this.refeitos.length > 0, falta: this.plano.nao.filter((n) => n.em).map((n) => ({ chave: n.em!, props: n.props, motivo: n.motivo })), ...(this.v.recado?.tom === 'ok' && Date.now() - this.recadoEm > 2500 ? { recado: null } : {}) });
    this.mostrarCodigo(); const r = await this.pintar(); if (fim && r) await this.fezEfeito(fim, r.css); if (fim || !this.passos.length) void this.contarOnde();
  }
  private contarGrava() { const fora = this.plano.nao, l = this.operacoes().map((o) => (o.tipo === 'texto' ? (fora.some((n) => n.em === chaveDe(o.em) && n.props.includes('texto')) ? null : o) : { ...o, valores: Object.fromEntries(Object.entries(o.valores).filter(([p]) => !fora.some((n) => (n.em === undefined || n.em === chaveDe(o.em)) && n.props.includes(p)))) })).filter((o): o is Operacao => !!o && (o.tipo === 'texto' || Object.keys(o.valores).length > 0)); return contar(l); }
  /** Põe a prévia na página. Durante um arrasto chegam muitas: só a última importa. */
  private async pintar(): Promise<{ css: Valores } | null> {
    if (this.pintando) { this.denovo = true; return null; } this.pintando = true; let r: { css: Valores } | null = null;
    do { this.denovo = false; r = await this.api<{ css: Valores }>('mostrar', this.previas()); } while (this.denovo);
    this.pintando = false; if (r && this.v.el) this.por({ css: r.css }); return r;
  }
  /** Uma medida que o espaço em volta não deixa mudar não vira código: a pessoa fica sabendo, e o valor volta. */
  private async fezEfeito({ em, valores, gesto }: { em: Vivo; valores: Valores; gesto: string }, css: Valores) {
    const u = this.passos[this.passos.length - 1]; if (this.vivo !== em || u?.gesto !== gesto) return;
    const presos = Object.entries(valores).filter(([p, v]) => /^-?[\d.]+px$/.test(v) && !mesmoValor(p, css[p], v)); if (!presos.length) return;
    // o que fica tem que se sustentar: escrito no código, a tela mostra ele mesmo. Numa linha cheia, o tamanho que a tela
    // mostra com o pedido não é esse: guardá-lo faria o elemento encolher de novo. Quem acha o valor certo é a página
    const fica = new Map<string, string | null>();
    for (const [p, v] of presos) {
      const real = css[p], antes = em.css[p], anda = /px$/.test(real ?? '') && Math.abs(px(real) - px(antes)) > 1 && Math.abs(px(real) - px(v)) < Math.abs(px(antes) - px(v)); let f: string | null = null;
      if (anda) { const n = /px$/.test(antes ?? '') ? await this.api<number | null>('firme', p, px(antes), px(v)) : null; f = n === null || n === undefined ? `${Math.round(px(real))}px` : Math.abs(n - px(antes)) > 1 ? `${Math.round(n)}px` : null; }
      fica.set(p, f);
    }
    if (this.vivo !== em || this.passos[this.passos.length - 1] !== u) return;
    let volta = false; for (const o of u.ops) if (o.tipo === 'estilo') for (const [p, v] of presos) if (o.valores[p] === v) { const f = fica.get(p); if (f) o.valores[p] = f; else { delete o.valores[p]; volta = true; } }
    // a medida não ficou: o que entrou junto para ela valer também não fica
    if (volta && this.v.el) { const fica = semMedidaPresa(Object.assign({}, ...u.ops.map((o) => (o.tipo === 'estilo' ? o.valores : {}))) as Valores, this.v.el); for (const o of u.ops) if (o.tipo === 'estilo') for (const p of Object.keys(o.valores)) if (!(p in fica)) delete o.valores[p]; }
    u.ops = u.ops.filter((o) => o.tipo === 'texto' || Object.keys(o.valores).length); if (!u.ops.length) this.passos.pop();
    const medida = presos.some(([p]) => /^(width|height)$/.test(p));
    if (volta) this.por({ recado: { tom: 'atencao', texto: medida && css.display === 'inline' ? 'Este texto acompanha a linha: largura e altura não valem para ele. Mude a letra ou os espaços, ou escolha o elemento de fora.' : medida ? 'Quem decide este tamanho é o elemento de fora. Escolha ele, ou mude o espaço em volta.' : 'Esta mudança não teve efeito nesta tela, então não guardei.', ia: true } }); await this.atualizar();
  }

  /* ---------- o código ao lado ---------- */
  private textoDe(a: string): string | null { const t = this.arq.get(a); if (t !== undefined) return t; for (const v of this.vivos.values()) for (const l of v.alvo ? [v.alvo.lido, ...v.alvo.donos.map((d) => d.lido)] : []) if (l.arquivo === a) return l.texto; return this.folhas[a]?.texto ?? [...this.textosDe.values()].flat().find((x) => x.lido.arquivo === a)?.lido.texto ?? null; }
  private ultimo = '';
  private mostrarCodigo() {
    const aqui = this.vivo ? contar(this.daqui()) : 0; if (aqui !== this.v.aqui) this.por({ aqui });
    const mudados = this.plano.trocas.filter((t) => t.edicoes.length).map((t) => t.arquivo), k = this.vivo ? chaveDe(this.vivo.lugar) : '', deAgora = this.passos[this.passos.length - 1]?.ops.map((o) => chaveDe(o.em)).includes(k);
    // o arquivo em que a mudança deste elemento cai; sem mudança, o arquivo em que ele está escrito
    let a = this.arquivoAberto; if (!a && deAgora) { const p = this.planejar(this.passos[this.passos.length - 1].ops); a = p.trocas[0]?.arquivo ?? ''; } if (!a) a = this.vivo?.lugar.arquivo || mudados[mudados.length - 1] || '';
    const t = a ? this.textoDe(a) : null; if (!a || t === null) { this.por({ codigo: null, arquivos: mudados }); return; }
    const ed = this.plano.trocas.find((x) => x.arquivo === a)?.edicoes ?? [], linhas = linhasDe(t, ed), minha = this.vivo?.alvo && this.vivo.lugar.arquivo === a ? this.vivo.alvo.el : null;
    const alvo = deAgora || this.arquivoAberto ? this.edicaoDe(a) ?? ed[0]?.de : undefined, quer = alvo ?? minha?.de ?? ed[0]?.de ?? 0, nl = linhaDe(t, quer);
    let foco = linhas.findIndex((l) => l.jeito === 'sai' && l.n === nl); if (foco >= 0) while (linhas[foco + 1]?.jeito === 'sai') foco++; if (foco >= 0 && linhas[foco + 1]?.jeito === 'entra') foco++; if (foco < 0) foco = Math.max(0, linhas.findIndex((l) => l.jeito !== 'sai' && l.de >= quer - (l.texto.length + 1)));
    const cara = JSON.stringify([a, ed]), mudou = cara !== this.ultimo; this.ultimo = cara;
    this.por({ codigo: { arquivo: a, linhas, foco, mudou: ed.length > 0 }, arquivos: [...new Set([...(this.vivo?.lugar.arquivo ? [this.vivo.lugar.arquivo] : []), ...mudados, a])], pulso: this.v.pulso + (mudou && ed.length ? 1 : 0) });
  }
  /** A primeira troca que o último passo faz neste arquivo. */
  private edicaoDe(a: string): number | undefined { const p = this.passos[this.passos.length - 1]; return p && this.planejar(p.ops).trocas.find((t) => t.arquivo === a)?.edicoes.reduce<number | undefined>((m, e) => (m === undefined || e.de < m ? e.de : m), undefined); }

  /* ---------- desfazer ---------- */
  async desfazer() { if (this.v.fase !== 'pronta') return; const p = this.passos.pop(); if (p) { this.refeitos.push(p); await this.atualizar(); return; } if (this.salvos.length) await this.voltarSalvo(); }
  async refazer() {
    if (this.v.fase !== 'pronta') return; const p = this.refeitos.pop(); if (!p) return;
    for (const o of p.ops) if (!this.vivos.has(chaveDe(o.em))) await this.naTela(o.em); this.passos.push(p); for (const o of p.ops) this.guardar(o.em); await this.atualizar();
  }
  async desfazerTudo() { if (this.v.fase !== 'pronta') return; this.passos = []; this.refeitos = []; this.arq.clear(); await this.atualizar(); }
  /** Volta o que já foi salvo, byte por byte. Só se ninguém mexeu no arquivo depois. */
  private async voltarSalvo() {
    const s = this.salvos[this.salvos.length - 1], lidos: { arquivo: string; antes: string; depois: string; mtime: number }[] = []; if (!s) return;
    for (const f of s.arquivos) { const d = await this.disco.ler(f.arquivo); if (!d || d.texto !== f.depois) { this.salvos.pop(); this.por({ desfaz: this.salvos.length > 0, recado: { tom: 'atencao', texto: `${nomeDo(f.arquivo)} mudou depois que você salvou. Não mexi nele para não apagar o trabalho novo.` } }); return; } lidos.push({ ...f, mtime: d.mtime }); }
    const e = await this.gravarTodos(lidos.map((f) => ({ arquivo: f.arquivo, antes: f.depois, depois: f.antes, mtime: f.mtime }))); if (e) { this.por({ recado: { tom: 'erro', texto: e } }); return; }
    // o que já estava para refazer foi pensado no arquivo salvo: vai para o arquivo como era antes, e fica por baixo
    const antes = new Map(s.arquivos.map((f) => [f.arquivo, f])), velhos = this.refeitos.map((p) => ({ ...p, ops: p.ops.flatMap((o): Operacao[] => { const f = antes.get(o.em.arquivo), em = f ? this.levar(o.em, f.depois, f.antes, true) : o.em; return em ? [{ ...o, em }] : []; }) })).filter((p) => p.ops.length);
    const visto = this.vivo?.visto ?? null; this.salvos.pop(); this.esquecer(); this.refeitos = [...velhos, ...[...s.passos].reverse()]; this.por({ recado: { tom: 'ok', texto: `${s.arquivos.map((f) => nomeDo(f.arquivo)).join(' e ')} ${s.arquivos.length > 1 ? 'voltaram a ser como eram' : 'voltou a ser como era'} antes de salvar.` } });
    const r = this.v.recado; await this.atualizar(); this.por({ recado: r });
    // um servidor sem recarga automática não conta que o arquivo voltou: a página é recarregada daqui
    if (this.servidor.vivo) await this.reler(); else { this.volta = visto; this.aberta = false; this.pagina?.recarregar(); }
  }

  /* ---------- salvar ---------- */
  /** Grava tudo ou nada. Devolve o erro, já com o que tinha sido gravado de volta no lugar. */
  private async gravarTodos(l: { arquivo: string; antes: string; depois: string; mtime: number }[]): Promise<string> {
    const feitos: { arquivo: string; antes: string; mtime: number }[] = [];
    try { for (const f of l) { const r = await this.io.gravar(f.arquivo, f.depois, f.mtime); feitos.push({ arquivo: f.arquivo, antes: f.antes, mtime: r.mtime }); } return ''; }
    catch (e) { const presos: string[] = []; for (const f of feitos.reverse()) try { await this.io.gravar(f.arquivo, f.antes, f.mtime); } catch { presos.push(nomeDo(f.arquivo)); } return `${e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '') : 'Não consegui gravar.'}${presos.length ? ` Atenção: ${presos.join(' e ')} ficou com a mudança.` : ' Nada foi gravado.'}`; }
  }
  private esquecer() { this.vivos.clear(); this.vivo = null; this.arq.clear(); this.folhas = {}; this.textosDe.clear(); this.passos = []; this.refeitos = []; this.arquivoAberto = ''; this.io.limpar(); }
  async salvar(): Promise<boolean> {
    const trocas = this.plano.trocas.filter((t) => t.edicoes.length); if (this.v.fase !== 'pronta' || !trocas.length) return false;
    const nao = (texto: string, tom: Recado['tom'] = 'erro') => { this.por({ fase: 'pronta', recado: { tom, texto } }); return false; };
    this.por({ fase: 'salvando', recado: null });
    const presos = this.op.presos?.() ?? [], preso = trocas.find((t) => presos.includes(t.arquivo)); if (preso) return nao(`${nomeDo(preso.arquivo)} está aberto no Editor com texto por salvar. Salve lá primeiro, e depois salve aqui.`, 'atencao');
    const l: { arquivo: string; antes: string; depois: string; mtime: number; edicoes: Edicao[] }[] = [];
    for (const t of trocas) {
      const d = await this.disco.ler(t.arquivo), base = this.textoDe(t.arquivo); if (!d || base === null) return nao(`Não consegui abrir ${nomeDo(t.arquivo)}. Nada foi gravado.`);
      if (d.texto.includes('\ufffd')) return nao(`${nomeDo(t.arquivo)} não está em UTF-8. Gravar ia estragar os acentos, então parei.`);
      if (d.texto !== base) {
        // alguém mexeu no arquivo: as mudanças vão para a versão nova e aparecem na tela. Gravar, só quando a pessoa pedir de novo
        this.io.limpar(); const saiu = await this.reancorar(); this.por({ fase: 'pronta' }); await this.atualizar();
        return nao(saiu ? `${nomeDo(t.arquivo)} mudou enquanto você mexia, e ${plural(saiu, 'mudança perdeu', 'mudanças perderam')} o lugar. Confira a tela e salve de novo.` : `${nomeDo(t.arquivo)} mudou enquanto você mexia. Levei suas mudanças para o código novo: confira a tela e salve de novo.`, 'atencao');
      }
      try { l.push({ arquivo: t.arquivo, antes: d.texto, depois: resultado(d.texto, t.arquivo, t.edicoes), mtime: d.mtime, edicoes: t.edicoes }); } catch (e) { return nao(`${e instanceof Error ? e.message : 'A mudança não fecha.'} Parei antes de gravar ${nomeDo(t.arquivo)}.`); }
    }
    // só grava o que dá para conferir na tela depois (o arquivo que mudou por baixo já foi tratado acima)
    for (const o of this.operacoes()) { const v = this.vivos.get(chaveDe(o.em)); if (o.em.arquivo && (!v || !(await this.api<number>('quantos', { chaves: v.chaves, tirar: [], por: {} })))) return nao('Uma das mudanças é de uma parte que não aparece nesta tela agora. Volte a ela para salvar, ou desfaça.', 'atencao'); }
    // a página mostra só o que vai ao código: é com isso que ela vai ser comparada depois
    await this.api('mostrar', this.previas(false)); const espera = await this.api<Medida[]>('esperado'), passos = this.passos, resto = this.sobra(), visto = this.vivo?.visto ?? null;
    // sem saber como a tela tem de ficar, não há como conferir depois: melhor não gravar
    if (!espera) { void this.pintar(); return nao('A tela do projeto não respondeu agora, e sem ela não dá para conferir. Nada foi gravado: tente salvar de novo.', 'atencao'); }
    const erro = await this.gravarTodos(l); if (erro) { this.por({ fase: 'pronta', recado: { tom: 'erro', texto: erro } }); void this.pintar(); return false; }
    const r = await this.conferirNaPagina(espera);
    if (r === 'diferente' || r === 'quebrou') {
      const presas: string[] = []; for (const f of l) { const d = await this.disco.ler(f.arquivo); if (d?.texto === f.depois) { try { await this.io.gravar(f.arquivo, f.antes, d.mtime); } catch { presas.push(nomeDo(f.arquivo)); } } else presas.push(nomeDo(f.arquivo)); }
      const que = r === 'quebrou' ? 'O projeto parou de montar com esta mudança' : 'A tela não ficou como você pediu';
      this.por({ fase: 'pronta', recado: { tom: 'erro', texto: presas.length ? `${que}, e não consegui voltar ${presas.join(' e ')}. Confira o que mudou antes de continuar.` : `Gravei, e ${r === 'quebrou' ? 'o projeto parou de montar' : 'a tela não ficou como você pediu'}. Então voltei o código como estava. Suas mudanças continuam aqui.`, ia: true } }); this.io.limpar(); await pausa(400); await this.pintar(); return false;
    }
    const primeiro = l[0], linha = linhaDe(primeiro.depois, primeiro.edicoes.reduce((m, e) => Math.min(m, e.de), Infinity)); this.salvos.push({ arquivos: l.map(({ arquivo, antes, depois }) => ({ arquivo, antes, depois })), passos }); if (this.salvos.length > 30) this.salvos.shift();
    this.esquecer(); await this.api('mostrar', []); for (const f of l) this.op.gravou?.(f.arquivo, f === primeiro ? linha : linhaDe(f.depois, f.edicoes[0].de));
    // o que só a IA sabe gravar continua na tela, no lugar novo
    if (resto.length) { const novos = new Map(l.map((f) => [f.arquivo, { v: f.antes, n: f.depois }])); for (const o of resto) { const f = novos.get(o.em.arquivo), em = f ? this.levar(o.em, f.v, f.n, true) : o.em; if (!em) continue; const v = o.em.arquivo ? await this.naTela(em) : null; if (v) this.passos.push({ gesto: `m${++this.g}`, ops: [{ ...o, em: v.lugar }] }); } }
    const onde = l.length > 1 ? plural(l.length, 'arquivo', 'arquivos') : `${nomeDo(primeiro.arquivo)}, linha ${linha}`; this.por({ fase: 'pronta' }); await this.atualizar(); this.por({ recado: r === 'igual' ? { tom: 'ok', texto: `Salvo em ${onde}. A tela já mostra o código novo.` } : { tom: 'atencao', texto: `Salvo em ${onde}. ${r === 'calada' ? 'A tela do projeto não respondeu' : 'A tela mudou de lugar'} e não deu para conferir: olhe antes de continuar.` } });
    await this.reler(visto); return true;
  }
  /** As partes que ficaram de fora do plano. */
  private sobra(): Operacao[] { return this.operacoes().flatMap((o): Operacao[] => { const n = this.plano.nao.filter((x) => x.em === chaveDe(o.em)); if (o.tipo === 'texto') return n.some((x) => x.props.includes('texto')) ? [o] : []; const v = Object.fromEntries(Object.entries(o.valores).filter(([p]) => n.some((x) => x.props.includes(p)))); return Object.keys(v).length ? [{ ...o, valores: v }] : []; }); }
  /**
   * igual: ficou como a pessoa pediu. diferente: a tela mostra outra coisa. quebrou: o projeto parou de montar.
   * sumiu: o lugar não existe mais nesta tela. calada: a página não respondeu. Só "igual" é uma conferência feita.
   */
  private async conferirNaPagina(espera: Medida[]): Promise<'igual' | 'diferente' | 'quebrou' | 'sumiu' | 'calada'> {
    // nada para medir (só mudança em coisa que está animando, por exemplo) não é o mesmo que medido
    if (!espera.some((e) => Object.keys(e.css).length || e.texto !== undefined)) return 'sumiu';
    const k = this.op.pressa ?? 1, t0 = Date.now(), quer = espera.map((e) => ({ lugar: e.lugar, tag: e.tag, props: Object.keys(e.css) })); let recarregou = false, sumiu = false, respondeu = false, ultimo = 0, quebra = 0; this.conferindo = true;
    try {
      while (Date.now() - t0 < (recarregou ? 14000 : 9000) * k) {
        await pausa(Math.max(10, 140 * k)); if (!this.aberta) continue; const m = await this.api<({ css: Valores; texto: string } | null)[]>('medir', quer); if (!m) continue; respondeu = true;
        const tem = m.filter(Boolean).length; sumiu = !tem; const bons = espera.every((e, i) => { const x = m[i]; return !x || (Object.entries(e.css).every(([p, v]) => mesmoValor(p, x.css[p], v)) && (e.texto === undefined || e.texto === x.texto)); });
        // duas leituras boas seguidas: a primeira pode ser o meio de uma troca
        if (tem && bons) { if (++ultimo > 1) return 'igual'; continue; } ultimo = 0;
        // a página mostra o aviso de erro do servidor do projeto: o código gravado não monta
        if (await this.api<boolean>('quebrou')) { if (++quebra > 1) return 'quebrou'; } else quebra = 0;
        if (!recarregou && Date.now() - t0 > (this.servidor.vivo ? 3000 : 200) * k) { recarregou = true; this.aberta = false; this.pagina?.recarregar(); }
      }
    } finally { this.conferindo = false; }
    return !respondeu ? 'calada' : sumiu ? 'sumiu' : 'diferente';
  }

  /* ---------- o código mudou por baixo ---------- */
  /** O mesmo lugar em outra versão do arquivo. `nosso`: fomos nós que gravamos, e gravar aparência ou texto não troca a ordem dos elementos. */
  private levar(em: Lugar, antes: string, depois: string, nosso = false): Lugar | null {
    if (antes === depois) return em; const v = ler(antes, em.arquivo), i = v?.elementos.findIndex((e) => { const x = lugarDe({ lido: v, el: e }); return x.linha === em.linha && x.coluna === em.coluna; }) ?? -1; if (!v || i < 0) return null; 
    const n = ler(depois, em.arquivo), e = n && mesmoElemento(v, i, n, nosso); return n && e && e.tag === em.tag ? { ...lugarDe({ lido: n, el: e }), ...(em.caso ? { caso: em.caso } : {}) } : null;
  }
  /** Leva as mudanças para a versão do disco. Devolve quantas perderam o lugar. */
  private async reancorar(): Promise<number> {
    const novos = new Map<string, string>(); for (const a of this.arq.keys()) { const d = await this.disco.ler(a); if (d) novos.set(a, d.texto); } let saiu = 0; const mudou = [...this.arq].filter(([a, t]) => novos.get(a) !== t).map(([a]) => a); if (!mudou.length) return 0;
    const leva = (l: Passo[], conta: boolean) => l.map((p) => ({ ...p, ops: p.ops.flatMap((o): Operacao[] => { const n = novos.get(o.em.arquivo), em = n === undefined ? null : this.levar(o.em, this.arq.get(o.em.arquivo) ?? n, n); if (!em) { if (conta && o.em.arquivo) saiu++; return o.em.arquivo ? [] : [o]; } return [{ ...o, em }]; }) })).filter((p) => p.ops.length);
    const passos = leva(this.passos, true), refeitos = leva(this.refeitos, false); this.arq.clear(); for (const a of mudou) { delete this.folhas[a]; } this.textosDe.clear(); this.io.limpar(); this.passos = passos; this.refeitos = refeitos; this.vivos.clear();
    await this.refazerVivos(); return saiu;
  }
  /** As mudanças de uma página que recarregou, ou de um arquivo que mudou, voltam a ter um elemento na tela. */
  private async refazerVivos() {
    const alvos = new Map<string, Lugar>(), antes = new Map(this.vivos); for (const p of [...this.passos, ...this.refeitos]) for (const o of p.ops) alvos.set(chaveDe(o.em), o.em); this.vivos.clear(); this.curtos = null;
    // o que ficou em outra tela do projeto continua guardado, e volta a aparecer quando a pessoa volta para ela
    for (const em of alvos.values()) if (em.arquivo && !(await this.naTela(em))) { const v = antes.get(chaveDe(em)), d = v?.alvo && await this.io.ler(em.arquivo); if (v?.alvo && d && d.texto === v.alvo.lido.texto) this.vivos.set(chaveDe(em), v); } this.curtos = null; for (const p of this.passos) for (const o of p.ops) this.guardar(o.em); await this.atualizar();
  }
  private curtos: Curto[] | null = null; private curtosAte: ReturnType<typeof setTimeout> | undefined;
  /** O elemento desta tela que vem deste lugar do código. */
  private async naTela(em: Lugar): Promise<Vivo | null> {
    const l = this.curtos ?? (this.curtos = (await this.api<Curto[]>('chaves')) ?? []); clearTimeout(this.curtosAte); this.curtosAte = setTimeout(() => { this.curtos = null; }, 1500); const cand: Curto[] = [];
    for (const c of l) {
      if (!em.componente && /^[a-z]/.test(em.tag) && c.tag !== em.tag.toLowerCase()) continue; let x: Awaited<ReturnType<Localizador['daChave']>> = null;
      if (/^[SVP]\|/.test(c.chave)) x = await this.loc.daChave(c.chave, c.tag === em.tag.toLowerCase() ? c.tag : ''); else if (/^F\|/.test(c.chave)) { if (c.chave === `F|${em.arquivo}:${em.linha}:${em.coluna}`) { cand.push(c); continue; } } else if (c.tag === em.tag.toLowerCase()) { cand.push(c); continue; }
      if (x && typeof x === 'object') { const o = lugarDe(x); if (o.arquivo === em.arquivo && o.linha === em.linha && o.coluna === em.coluna) cand.push(c); }
    }
    // o mesmo lugar em situações diferentes: vale o que tinha as mesmas classes
    const certo = (c: Curto) => !em.caso || [...c.classes].sort().join(' ') === em.caso; for (const c of [...cand.filter(certo), ...cand.filter((x) => !certo(x))].slice(0, 25)) {
      const f = await this.api<NaTela>('fichaDe', c.lugar, c.tag); if (!f) continue; const { vivo } = await this.localizar(f); if (!vivo.alvo || vivo.lugar.arquivo !== em.arquivo || vivo.lugar.linha !== em.linha || vivo.lugar.coluna !== em.coluna) continue;
      vivo.lugar = em; this.vivos.set(chaveDe(em), vivo); return vivo;
    }
    return null;
  }
  /** Lê de novo o escolhido: a página ou o código mudaram. */
  private async reler(visto?: Vivo['visto'] | null) {
    if (!this.v.el && !visto) return; this.curtos = null; let f = await this.api<NaTela | null>('ficha'); if (!f && visto) { await this.api('escolher', visto.lugar); f = null; } if (!f) return;
    this.por({ el: f, css: f.agora, achando: !this.vivo }); await this.entender(f);
  }
  private relendo = false;
  /** A página mudou sozinha: recarregou um pedaço, um dado chegou, ou um agente mexeu no código. */
  private async conferir() {
    if (this.conferindo || this.relendo || this.v.fase !== 'pronta' || this.v.escrevendo) return; this.relendo = true;
    try {
      this.io.limpar(); const mudou = await this.mudouNoDisco(); if (mudou) { const n = await this.reancorar(); if (n) this.por({ recado: { tom: 'atencao', texto: `O código mudou por baixo, e ${plural(n, 'mudança perdeu', 'mudanças perderam')} o lugar.` } }); await this.atualizar(); }
      await this.reler();
    } finally { this.relendo = false; }
  }
  private async mudouNoDisco() { for (const [a, t] of this.arq) { const d = await this.disco.ler(a); if (!d || d.texto !== t) return true; } return false; }
  /** Um arquivo do projeto mudou no disco. */
  mexeuNoDisco() { if (this.v.fase === 'pronta' && this.aberta) void this.conferir(); }

  /* ---------- pedir à IA ---------- */
  /** As mudanças deste ponto do código, em qualquer situação dele (ativo, desligado). */
  private daqui(): Operacao[] { const k = (l: Lugar) => (l.arquivo ? `${l.arquivo}:${l.linha}:${l.coluna}` : chaveDe(l)), v = this.vivo; return v ? this.operacoes().filter((o) => k(o.em) === k(v.lugar)) : []; }
  /** Como dizer um lugar do código a quem vai ler: a tag, o componente, o arquivo e a linha. */
  private chamar(x: Lugar | null, viv: Vivo | null) { return x?.arquivo ? `<${x.tag}>${x.componente ? ` do componente ${x.componente}` : ''}, em ${x.arquivo}, linha ${x.linha}` : viv ? `<${viv.visto.tag}${viv.classes.length ? ` class="${viv.classes.join(' ').slice(0, 160)}"` : ''}>` : 'este elemento'; }
  /** O pedido com tudo o que o trama já sabe: lugar, valores e o que não pode mudar. */
  pedido(soAqui = false, livre = ''): string {
    const v = this.vivo, faltam = this.sobra(), l: string[] = [], nome = (x: Lugar | null, viv: Vivo | null) => this.chamar(x, viv);
    if (livre) l.push(`${livre.trim().replace(/[.\s]*$/, '')}.`, `O elemento é ${nome(v?.lugar ?? null, v)}.`);
    const ops = soAqui ? this.daqui() : faltam; if (ops.length) l.push(livre ? 'Junto com isso, deixe assim:' : 'Faça estas mudanças de aparência no código:');
    for (const o of ops) { const viv = this.vivos.get(chaveDe(o.em)) ?? null, onde = nome(o.em, viv); if (o.tipo === 'texto') l.push(`- ${onde}: troque o texto "${o.de}" por "${o.para}".`); else l.push(`- ${onde}: ${Object.entries(o.valores).map(([p, x]) => `${p}: ${x}${viv?.css[p] && viv.css[p] !== x ? ` (hoje ${viv.css[p]})` : ''}`).join('; ')}.`); }
    if (soAqui) l.push(`Vale só para este lugar. Os outros que usam o mesmo código continuam como estão.`); l.push('Use o jeito do projeto (as classes, as variáveis e os componentes que ele já tem) e não mude mais nada.'); return l.join('\n');
  }

  /* ---------- o caminho da IA (0.42.1) ---------- */
  /** A lista da tela que a IA leu por último: o número de um item vale para ela. */
  private listaIA: Coisa[] = [];
  private async ate(f: () => boolean, ms: number) { const t = Date.now(), k = this.op.pressa ?? 1; while (!f()) { if (Date.now() - t > ms * k) return false; await pausa(25); } return true; }
  /** Espera a tela ficar parada: aberta, com o escolhido achado no código e sem ninguém mexendo. Devolve o motivo, se não ficar. */
  private async parada(ms: number): Promise<string> {
    if (!this.pagina) return 'A tela do projeto não está aberta neste editor.';
    const v = () => this.v; if (await this.ate(() => v().fase === 'pronta' && this.aberta && !v().achando && !v().puxando && !v().mexendo && !v().escrevendo && !this.pintando, ms)) return '';
    return v().fase === 'salvando' ? 'O editor está salvando agora. Tente de novo em instantes.' : v().fase !== 'pronta' || !this.aberta ? 'A tela do projeto ainda está abrindo. Tente de novo em instantes.' : v().escrevendo ? 'A pessoa está escrevendo um texto na tela. Espere ela terminar.' : v().achando ? 'O editor ainda procura este elemento no código. Tente de novo em instantes.' : 'A pessoa está mexendo na tela agora. Espere ela soltar.';
  }
  /** A IA pediu para mexer com o editor no modo Usar: ele volta para Editar, e a resposta conta. */
  private async paraEditar(): Promise<boolean> { if (this.v.modo === 'editar') return false; this.por({ modo: 'editar' }); await this.api('modo', 'editar'); return true; }
  /**
   * A IA escolhe sem clicar: pelo texto que a pessoa vê, pela tag, pelo número da lista, ou subindo para o de fora.
   * Com mais de um candidato ela não chuta: devolve todos, e a IA escolhe pelo número.
   */
  private async escolherIA(e: Escolha): Promise<{ erro?: string; varios?: string[]; lista?: string[] }> {
    let lugar: number[], da: Coisa | null = null;
    if (e.subir) {
      const l = this.v.el?.lugar; if (!l) return { erro: 'Nada está escolhido para subir a partir dele.' };
      if (l.length - e.subir < 2) return { erro: 'Não há elemento mais de fora que este nesta tela.' }; lugar = l.slice(0, l.length - e.subir);
    } else {
      // pelo número vale a lista que a IA leu; pelo texto, a tela de agora
      if (e.item === undefined || !this.listaIA.length) this.listaIA = coisasLimpas(await this.api('coisas', 400));
      const r = acharCoisa(this.listaIA, e);
      if ('nenhum' in r) return { erro: e.item !== undefined ? 'Esse item não está na lista.' : `Não achei ${e.texto ? `“${e.texto}”` : `<${e.tag}>`} nesta tela.`, lista: linhasDaTela(this.listaIA).itens };
      if ('varios' in r) return { varios: linhasDaTela(this.listaIA, r.varios).itens };
      da = this.listaIA[r.um]; lugar = da.lugar;
    }
    const n = this.v.el?.n; if (!(await this.api<boolean>('escolher', lugar, true))) return { erro: 'Esse elemento não está mais na tela.', lista: linhasDaTela(this.listaIA = coisasLimpas(await this.api('coisas', 400))).itens };
    if (!(await this.ate(() => !!this.v.el && this.v.el.n !== n && !this.v.achando, 9000))) return { erro: 'O editor não conseguiu escolher este elemento agora. Tente de novo.' };
    // pelo número: a tela pode ter mudado desde que a IA leu a lista
    if (da && e.item !== undefined && this.v.el!.tag !== da.tag) return { erro: 'A tela mudou desde a lista.', lista: linhasDaTela(this.listaIA = coisasLimpas(await this.api('coisas', 400))).itens };
    await this.contarOnde(); return {};
  }
  /** O escolhido para a IA: medido como a tela mostra agora, com o caminho até ele e o lugar no código. */
  private async escolhidoIA(): Promise<Record<string, unknown> | string> {
    const el = this.v.el, v = this.vivo; if (!el) return 'Nada escolhido. Escolha pelo texto que aparece no elemento (escolher), ou peça para a pessoa clicar nele.';
    const a = agoraLimpo(await this.api('agora')), alcas = alcasLimpas(await this.api('alcas')), classe = (c: string) => { const p = c.split(/\s+/)[0] ?? ''; return p && p.length <= 28 ? `.${p}` : ''; };
    // o texto vem só da leitura de agora: num campo ela traz o rótulo, nunca o que foi digitado
    const o = resumoParaIA({ tag: el.tag, componente: el.componente, textos: a?.texto ? [a.texto] : [], caixa: a?.caixa ?? el.caixa, pai: el.pai, filhos: el.filhos, css: a?.css ?? this.v.css }, alcas);
    o.caminho = el.trilha.slice(-5).map((t) => `${t.tag}${classe(t.classes)}`).join(' > ');
    o.no_codigo = v?.alvo ? `${v.lugar.arquivo}, linha ${v.lugar.linha}` : this.v.motivo === 'varios' ? 'Mais de um lugar do código pode ser este elemento. O trama mostra a prévia, e quem grava é um agente de código.' : this.v.motivo === 'outra-pasta' ? 'Ele vem de fora da pasta do projeto. O trama mostra a prévia, mas não grava ali.' : 'O trama não achou este elemento no código. Ele mostra a prévia, e quem grava é um agente de código.';
    if (this.v.onde) o.vale_para = this.v.onde.frase;
    return o;
  }
  private porSalvarIA(): Record<string, unknown> | string {
    const ops = this.operacoes(); if (!ops.length) return 'nada';
    const lista = ops.slice(0, 20).map((o) => { const onde = this.chamar(o.em, this.vivos.get(chaveDe(o.em)) ?? null); return o.tipo === 'texto' ? `${onde}: texto “${o.de}” → “${o.para}”` : `${onde}: ${Object.entries(o.valores).map(([p, x]) => `${p}: ${x}`).join('; ')}`; });
    return { mudancas: this.v.mudancas, o_trama_grava: this.v.grava, lista, ...(this.v.falta.length ? { so_um_agente_grava: this.v.falta.map((f) => `${f.props.join(', ')}: ${f.motivo}`) } : {}) };
  }
  /** O que a IA lê do editor: o escolhido, o que está por salvar e, se ela pedir, o que há na tela. Com `escolher`, escolhe antes de ler. */
  async paraIA(op: { lista?: boolean; escolher?: Escolha | null } = {}): Promise<Record<string, unknown>> {
    const espera = await this.parada(5000); if (espera) return { situacao: espera };
    const o: Record<string, unknown> = {};
    if (op.escolher) {
      const voltou = await this.paraEditar(), r = await this.escolherIA(op.escolher);
      if (r.erro) { o.nao_escolhi = r.erro; if (r.lista) o.na_tela = r.lista; } else if (r.varios) { o.nao_escolhi = 'Há mais de um elemento assim. Escolha pelo número: escolher { "item": número }.'; o.candidatos = r.varios; }
      if (voltou) o.modo = 'O editor estava no modo Usar: voltei para Editar.';
    }
    o.modo ??= this.v.modo === 'editar' ? 'editar' : 'usar: a pessoa está usando a tela. Para mexer, o editor volta para editar.';
    o.escolhido = await this.escolhidoIA(); o.por_salvar = this.porSalvarIA();
    if (op.lista && !o.na_tela) { const l = linhasDaTela(this.listaIA = coisasLimpas(await this.api('coisas', 400))); o.na_tela = l.itens; if (l.mais) o.na_tela_mais = l.mais; }
    o.aviso = DA_TELA; return o;
  }
  /**
   * A IA muda o escolhido pelos mesmos passos da mão: prévia na tela, código ao lado e desfazer. A resposta diz o que
   * entrou, o que o espaço em volta segurou, o que não teve efeito e como o elemento ficou. Nunca grava: salvar, e
   * desfazer o que já foi salvo, é só da pessoa.
   */
  async mudarIA(p: PedidoIA): Promise<Record<string, unknown>> {
    const espera = await this.parada(8000); if (espera) throw new Error(espera);
    const o: Record<string, unknown> = {}, recusado: Recusa[] = [...p.recusados], mudou: string[] = [], fecha = async (nada = '') => {
      if (mudou.length) o.mudou = mudou; if (recusado.length) o.recusado = recusado; if (nada || !(mudou.length || o.ajustado || o.desfez)) o.nada_mudou = nada || 'Nada mudou na tela.';
      o.escolhido = await this.escolhidoIA(); o.por_salvar = this.porSalvarIA(); o.lembrete = 'É uma prévia: nada foi gravado no código. A pessoa confere na tela e salva (Ctrl+S) ou desfaz (Ctrl+Z).'; o.aviso = DA_TELA; return o;
    };
    if (await this.paraEditar()) o.modo = 'O editor estava no modo Usar: voltei para Editar.';
    if (p.desfazer) {
      // só o que ainda não foi salvo: voltar um arquivo gravado é decisão da pessoa
      const s = this.passos.pop(); if (!s) recusado.push({ o_que: 'desfazer', motivo: 'Não há mudança por salvar. O que já foi salvo, só a pessoa desfaz.' });
      else { this.refeitos.push(s); await this.atualizar(); o.desfez = s.ops.map((x) => (x.tipo === 'texto' ? `texto “${x.de}” → “${x.para}”` : Object.entries(x.valores).map(([k, y]) => `${k}: ${y}`).join('; '))).join('; '); }
    }
    if (p.escolher) {
      const r = await this.escolherIA(p.escolher);
      if (r.varios) { o.candidatos = r.varios; return fecha('Há mais de um elemento assim, então não mudei nada. Escolha pelo número: escolher { "item": número }.'); }
      if (r.erro) { if (r.lista) o.na_tela = r.lista; return fecha(`${r.erro} Não mudei nada.${r.lista ? ' Escolha pelo número da lista.' : ''}`); }
    }
    const el = this.v.el, v = this.vivo, quer = Object.keys(p.valores).length > 0 || !!p.texto;
    if (quer && (!el || !v)) return fecha('Nada está escolhido no editor. Mande escolher com o texto que aparece no elemento, ou peça para a pessoa clicar nele.');
    if (el && v && Object.keys(p.valores).length) {
      const gesto = `m${++this.g}`; await this.mudarE(p.valores, gesto, true);
      const u = this.passos[this.passos.length - 1], ficou: Valores = u?.gesto === gesto ? Object.assign({}, ...u.ops.map((x) => (x.tipo === 'estilo' ? x.valores : {}))) : {}, r = relato(p.valores, ficou);
      mudou.push(...r.mudou); if (r.ajustado.length) { o.ajustado = r.ajustado; o.ajustado_por_que = 'O espaço em volta não deixa passar disso.'; }
      if (r.sem_efeito.length) { o.sem_efeito = r.sem_efeito; o.por_que = `${this.v.recado?.tom === 'atencao' ? this.v.recado.texto : 'Esta mudança não teve efeito nesta tela.'}${r.sem_efeito.some((x) => /^(width|height):/.test(x)) ? ' Para escolher o elemento de fora: escolher { "subir": 1 }.' : ''}`; }
      if (r.junto.length) { o.junto = r.junto; o.junto_por_que = 'Ele preenchia o espaço que sobra: para a medida valer, passou a ter tamanho próprio.'; }
    }
    if (el && v && p.texto) {
      const textos = el.textos, de = p.texto.de || (textos.length === 1 ? textos[0] : ''), nao = (motivo: string) => { recusado.push({ o_que: 'texto', motivo }); }, a = agoraLimpo(await this.api('agora'));
      // o que está num campo é da pessoa: a IA não lê nem troca
      if (!a || a.campo || /^(input|select|textarea)$/.test(el.tag)) nao('O texto de um campo não muda por aqui. Mude o rótulo ao lado dele, ou o arquivo do projeto.');
      else if (!textos.length) nao('Este elemento não tem texto escrito direto nele. Escolha o elemento de dentro, que tem o texto.');
      else if (!textos.includes(de)) nao(`Diga em texto_atual qual texto trocar. Este elemento tem: ${textos.slice(0, 6).map((t) => `“${t.slice(0, 60)}”`).join(', ')}.`);
      else if (de === p.texto.para) nao('O texto já é este.');
      else {
        if (v.alvo && !this.textosDe.has(de)) this.textosDe.set(de, await this.loc.textos(de));
        // a mesma conta de quando a pessoa dá dois cliques: só escreve se o texto está num lugar só do código
        const plano = v.alvo ? this.planejar([{ tipo: 'texto', em: v.lugar, de, para: `${de} .` }]) : null;
        if (!plano || plano.nao.length) nao(`${plano?.nao[0]?.motivo ?? 'Não achei este texto no código.'} Para trocar, mude o arquivo do projeto.`);
        else { this.passo(`m${++this.g}`, [{ tipo: 'texto', em: v.lugar, de, para: p.texto.para }]); await this.atualizar(); mudou.push(`texto: “${de}” → “${p.texto.para}”`); }
      }
    }
    if (this.vivo) await this.contarOnde(); return fecha();
  }
}
