/**
 * Estúdio do projeto de casa. Planta, 3D e orçamento olham para a mesma casa: mexer numa peça muda os três.
 * Edita uma cópia local com desfazer e refazer próprios, e devolve ao quadro a cada mudança.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../components/ui';
import { Select } from '../../components/Select';
import { Esqueleto3D } from '../../components/agentes/Esqueleto';
import { fetchRates, money } from '../../data/build';
import { fraseDoErro } from '../../data/voz';
import {
  acompanhar, acharPeca, apagarPeca, areasDaCasa, compDe, completarTelhado, JANELAS, MOVEIS, moverParede, mudarPeca, normCasa, novaCasa, novoId, novoPavimento, PAREDES, PILARES, PORTAS, posicaoLivre, removerPavimento, sugerirEstrutura, TELHADOS, TELHAS,
  type Abertura, type Casa, type ModeloJanela, type ModeloPilar, type ModeloPorta, type Movel, type Nivel, type Parede, type Pt, type Telha, type Telhado, type TipoMovel, type TipoParede, type TipoTelhado,
} from '../../data/casa';
import { apagarComodo, avisoDeJuncao, copiarComodo, empurrarComodo, girarComodo, porPronto, type Pronto } from '../../data/casaComodo';
import { lerPrecosCSV, orcamentoCSV, orcamentoNoQuadro, orcar, precosCSV, type AvisoCasa, type Etapa } from '../../data/casaCusto';
import { abrirTudo, cobrir, MODELOS_CASA, mobiliar, trocarPlanta } from '../../data/casaModelos';
import { levarPeca, type Pegada } from '../../data/casaMao';
import type { Arrasto, Viewer } from '../../three/engine';
import type { Vista } from '../../three/casa3d';
import { dicaDe, FERRAMENTAS, OCUPADO, Prancheta, type ControlePrancheta, type Ferramenta, type Opcoes } from './CasaPrancheta';
import { Catalogo, Orcamento, PainelPeca, PainelResumo, temCatalogo } from './CasaPainel';
import { EmblemaCasa, m2, PlantaMini, type Mostra } from './CasaPlanta';

export type AbaCasa = 'planta' | '3d' | 'lado' | 'orcamento';
const ops = <K extends string>(o: Record<K, { label: string } | string>) => (Object.keys(o) as K[]).map((v) => { const x = o[v] as { label: string } | string; return { value: v, label: typeof x === 'string' ? x : x.label }; });
const hora = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const baixar = (texto: string, nome: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + texto], { type: 'text/csv;charset=utf-8' })); a.download = nome; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
/** Primeiro ponto dado: o que falta fazer. */
const MEIO: Partial<Record<Ferramenta, string>> = { comodo: 'Agora clique no canto oposto. Pode digitar a medida por dentro: 4x3 e Enter.', telhado: 'Agora clique no canto oposto.', parede: 'Clique onde a parede termina. Digite o comprimento e Enter. Esc termina.', medir: 'Clique no outro ponto.' };
const comPlantaAba = (a: AbaCasa) => a === 'planta' || a === 'lado';
/** Toda gravação leva todas as chaves: o quadro soma o que chega ao que já tinha, e a que sumiu aqui (preço desfeito, terreno tirado) continuaria valendo lá. */
const LIMPA: Record<keyof Casa, undefined> = { title: undefined, niveis: undefined, fundacao: undefined, padrao: undefined, padraoMeu: undefined, regiao: undefined, lote: undefined, incl: undefined, labor: undefined, margin: undefined, currency: undefined, rates: undefined, ratesAt: undefined, prices: undefined, extras: undefined, preview: undefined };
const CHAVES = (Object.keys(LIMPA) as (keyof Casa)[]).filter((k) => k !== 'preview');
/** A mesma versão, sem olhar por dentro: as partes são os mesmos objetos. */
const mesma = (a: Partial<Casa>, b: Partial<Casa>) => CHAVES.every((k) => a[k] === b[k]);
/** O que pesa no desfazer, escrito por extenso. O nome fica de fora, porque desfazer não mexe nele. */
const conteudo = (c: Casa) => { const x = normCasa({ ...c }); return JSON.stringify(CHAVES.map((k) => (k === 'title' ? '' : x[k]))); };
/** O que aparece no 3D: enquanto não muda, a foto do card vale. */
const mesmoDesenho = (a: Casa, b: Casa) => a.niveis === b.niveis && a.lote === b.lote && a.padrao === b.padrao;
const emBranco = (c: Casa) => !c.lote && c.niveis.every((n) => !n.paredes.length);
const arquivo = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'casa';

/** Desenho da planta em PNG: copia os estilos calculados para dentro do SVG e passa por um canvas. */
async function plantaPng(svg: SVGSVGElement, fundo: string): Promise<string> {
  const c = svg.cloneNode(true) as SVGSVGElement, de = svg.querySelectorAll('*'), para = c.querySelectorAll('*');
  de.forEach((e, i) => { const s = getComputedStyle(e), t = para[i] as SVGElement; for (const k of ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-weight', 'paint-order', 'vector-effect', 'display']) t.style.setProperty(k, s.getPropertyValue(k)); });
  c.querySelectorAll('[data-guia],[data-fundo],.cp-pega').forEach((e) => e.remove());
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const w = svg.clientWidth, h = svg.clientHeight, img = new Image();
  await new Promise<void>((ok, erro) => { img.onload = () => ok(); img.onerror = () => erro(new Error('Não deu para gerar a imagem da planta.')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c)); });
  const cv = document.createElement('canvas'), k = Math.max(1, 1800 / w); cv.width = w * k; cv.height = h * k;
  const g = cv.getContext('2d')!; g.fillStyle = fundo; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/png');
}

/** A casa em 3D. Clicar numa peça escolhe a mesma peça da planta; puxar a escolhida leva a peça. `rascunho`: há uma peça na mão, aqui ou na planta. */
function Casa3D({ casa, rascunho, vista, sel, horaDia, escuro, visor, arrasto, balao, onSel }: { casa: Casa; rascunho: boolean; vista: Vista; sel: string | null; horaDia: number; escuro: boolean; visor: { current: Viewer | null }; arrasto: Arrasto; balao: { x: number; y: number; t: string } | null; onSel: (id: string | null) => void }) {
  const host = useRef<HTMLDivElement>(null), [pronto, setPronto] = useState(false), [erro, setErro] = useState(''), monta = useRef<typeof import('../../three/casa3d').montarCasa | null>(null), escolhe = useRef(onSel), mao = useRef(arrasto);
  escolhe.current = onSel; mao.current = arrasto;
  useEffect(() => {
    // Os botões ficam por cima do 3D (três linhas no celular): a casa é enquadrada no que sobra.
    const margem = () => { const e = host.current!, r = e.getBoundingClientRect(), b = e.closest('.cs-meia')?.querySelector('.cs-opbar')?.getBoundingClientRect(), n = e.closest('.cs')?.querySelector('.cs-niveis')?.getBoundingClientRect(); return { topo: b && b.height < r.height * 0.45 ? b.bottom - r.top : 0, base: n && Math.min(n.right, r.right) - Math.max(n.left, r.left) > r.width * 0.4 ? r.bottom - n.top : 0 }; };
    let fim = false, v: Viewer | null = null;
    Promise.all([import('../../three/engine'), import('../../three/casa3d')]).then(([e, c]) => {
      if (fim || !host.current) return;
      try { v = e.createViewer(host.current, { dark: escuro, margem }); v.onPeca((id) => escolhe.current(id)); v.onArrasto({ pode: (id) => mao.current.pode(id), parede: (...a) => mao.current.parede(...a), anda: (...a) => mao.current.anda(...a), fim: (v) => mao.current.fim(v) }); monta.current = c.montarCasa; visor.current = v; setPronto(true); }
      catch { setErro('O 3D não abriu neste computador. A planta e o orçamento seguem funcionando.'); }
    }).catch(() => { if (!fim) setErro('O 3D não carregou. Feche e abra o projeto de novo.'); });
    return () => { fim = true; setPronto(false); v?.dispose(); if (visor.current === v) visor.current = null; };
  }, [escuro, visor]);
  // Com a peça na mão chega uma casa por passo: remonta só se algo saiu do lugar e, em máquina lenta, pula passos para a mão não esperar.
  const ultima = useRef({ desenho: '', vista, rascunho: false, fim: 0, gasto: 0 });
  useEffect(() => {
    if (!pronto) return;
    const faz = () => {
      const v = visor.current, u = ultima.current, desenho = rascunho ? JSON.stringify(casa.niveis) : ''; if (!v || !monta.current || (rascunho && u.rascunho && u.desenho === desenho && u.vista === vista)) return;
      const t = performance.now(); v.setGrupo({ ...monta.current(casa, vista), rascunho }); v.setLamps(0.8); const fim = performance.now(); ultima.current = { desenho, vista, rascunho, fim, gasto: fim - t };
    };
    const espera = rascunho ? ultima.current.fim + ultima.current.gasto * 2 - performance.now() : 0; if (espera < 4) { faz(); return; }
    const t = window.setTimeout(faz, espera); return () => window.clearTimeout(t);
  }, [pronto, casa, rascunho, vista, visor]);
  useEffect(() => { if (pronto) visor.current?.setTime(horaDia); }, [pronto, horaDia, visor]);
  useEffect(() => { if (pronto) visor.current?.destacar(sel); }, [pronto, sel, visor]);
  return <div className="cs-3d"><div ref={host} className="bs-gl" />{balao && <div className="cs-balao txt" style={{ left: Math.min((host.current?.clientWidth ?? 400) - 90, Math.max(90, balao.x)), top: balao.y > 70 ? balao.y - 46 : balao.y + 24 }}>{balao.t}</div>}{!pronto && !erro && <Esqueleto3D texto="Levantando as paredes" />}{erro && <div className="bs-err" role="alert">{erro}</div>}</div>;
}

function Comeco({ atual, doQuadro, onEscolha, onVolta }: { /** já há uma casa: dá para voltar a ela sem trocar */ onVolta?: (e: React.MouseEvent) => void; /** o preço do cartão já sai com a região, os preços e a margem dela */ atual: Casa; doQuadro: Casa | null; onEscolha: (c: Casa | null, teclado: boolean) => void }) {
  const prontas = useMemo(() => MODELOS_CASA.map((m) => ({ m, casa: m.faz() })), []), modelos = useMemo(() => prontas.map(({ m, casa }) => { const c = trocarPlanta(atual, casa); return { m, casa, c, o: orcar(c) }; }), [prontas, atual]);
  // Aberta por um botão que saiu da tela: o foco vem para o título, e o leitor de tela diz onde a pessoa está.
  const titulo = useRef<HTMLHeadingElement>(null), troca = useRef(!!onVolta);
  useEffect(() => { if (troca.current) titulo.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="cs-comeco"><div>
      {onVolta && <button className="btn g sm cs-volta" onClick={onVolta}><Icon name="chev-l" size={14} />Voltar para a casa</button>}<h2 ref={titulo} tabIndex={-1}>Por onde começar</h2><p>Toda casa pronta abre inteira para editar, peça por peça.{onVolta && ' Escolher uma troca a casa de agora.'}</p>
      <div className="cs-cards">
        <button className="cs-card novo" onClick={(e) => onEscolha(null, !e.detail)}><span className="cs-card-i"><EmblemaCasa tam={92} /></span><b>Do zero</b><small>Desenhe o primeiro cômodo</small></button>
        {doQuadro && <button className="cs-card" onClick={(e) => onEscolha(doQuadro, !e.detail)}><span className="cs-card-i"><PlantaMini casa={doQuadro} w={200} h={128} nomes={false} /></span><b>A planta do quadro</b><small>{doQuadro.niveis[0].comodos.length === 1 ? '1 cômodo já desenhado' : `${doQuadro.niveis[0].comodos.length} cômodos já desenhados`}</small></button>}
        {modelos.map(({ m, casa, c, o }) => <button key={m.id} className="cs-card" onClick={(e) => onEscolha(casa, !e.detail)}><span className="cs-card-i"><PlantaMini casa={casa} w={200} h={128} nomes={false} /></span><b>{m.nome}</b><small>{m2(o.area, 0)} m² · {money(c, o.total, 0)}</small></button>)}
      </div>
    </div></div>
  );
}

export function CasaStudio({ data, abaInicial = 'planta', escuro, soVer = false, doQuadro, onChange, onClose, onImagem, onPlanilha, say }: {
  data: Partial<Casa>; abaInicial?: AbaCasa; escuro: boolean; /** quem só lê: olha a planta, o 3D e o custo, e nada muda */ soVer?: boolean; /** planta desenhada no quadro, se houver */ doQuadro: () => Casa | null;
  onChange: (c: Partial<Casa>) => void; onClose: (foto?: string) => void; onImagem: (png: string, titulo: string) => void; onPlanilha: (conteudo: string, titulo: string) => void; say: (t: string) => void;
}) {
  const [casa, setCasa] = useState<Casa>(() => normCasa(data));
  const passado = useRef<Casa[]>([]), futuro = useRef<Casa[]>([]), atual = useRef(casa), enviados = useRef<Partial<Casa>[]>([data]), [, bate] = useState(0);
  const [aba, setAba] = useState<AbaCasa>(abaInicial), [ni0, setNi] = useState(0), [ferr0, setFerr] = useState<Ferramenta>('sel'), ferr = soVer ? 'sel' : ferr0, [sel, setSel] = useState<string | null>(null), [foco, setFoco] = useState<Etapa | null>(null);
  const [op, setOp] = useState<Opcoes>({ parede: 'bloco14', porta: 'interna', janela: 'correr2', movel: 'cama', escada: 'reta', pilar: 'p14x26', telhado: 'duas', telha: 'ceramica' });
  const [mostra, setMostra] = useState<Mostra>({ moveis: true, nomes: true, cotas: true, abaixo: true }), [mapa, setMapa] = useState(false), [cam, setCam] = useState(false), [meio, setMeio] = useState(false);
  const [modo, setModo] = useState<Vista['modo']>('pilha'), [telhado, setTelhado] = useState(true), [estrutura, setEstrutura] = useState(false), [horaDia, setHora] = useState(14);
  const [dica, setDica] = useState(''), [vez, setVez] = useState(0), [painel, setPainel] = useState(false), [estreito, setEstreito] = useState(() => window.innerWidth < 860);
  const vazia = emBranco(casa), [comeco0, setComeco] = useState(vazia), comeco = comeco0 && !soVer;
  const prancheta = useRef<ControlePrancheta | null>(null), visor = useRef<Viewer | null>(null), foto = useRef<string | undefined>(undefined), raiz = useRef<HTMLDivElement>(null);
  const ni = Math.min(ni0, casa.niveis.length - 1), n = casa.niveis[ni], o = orcar(casa), [rasc, setRasc] = useState<Casa | null>(null), [troco, setTroco] = useState<{ v: number; k: number } | null>(null), quadro = useMemo(() => (comeco ? doQuadro() : null), [comeco]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { const r = () => setEstreito(window.innerWidth < 860); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r); }, []);
  useEffect(() => { if (estreito && aba === 'lado') setAba('planta'); }, [estreito, aba]);
  useEffect(() => { if (!dica) return; const t = window.setTimeout(() => setDica(''), Math.max(3200, dica.length * 65)); return () => window.clearTimeout(t); }, [dica, vez]);
  /** Recado que vale até a próxima mudança dar certo ou a ferramenta trocar: o que não deu para fazer, ou o passo que falta. Depois disso ele diria o que já não é verdade. O mesmo recado de novo recomeça o tempo na tela (`vez`). */
  const porOra = useRef<{ t: string; f: Ferramenta } | null>(null), avisar = (t: string, f = ferr) => { porOra.current = { t, f }; setDica(t); setVez((n) => n + 1); }, passou = () => { const r = porOra.current; porOra.current = null; if (r) setDica((d) => (d === r.t ? '' : d)); };
  useEffect(() => { if (porOra.current && porOra.current.f !== ferr) passou(); }, [ferr]);
  const guardar = (c: Casa) => { passado.current.push(c); if (passado.current.length > 120) passado.current.shift(); futuro.current = []; };
  // O quadro mudou por fora (a IA, outra pessoa): entra a versão de lá, e a daqui fica no desfazer. O que saiu daqui também volta,
  // às vezes atrasado, de um retrato velho do quadro: esse não entra, e a casa de agora é mandada de novo.
  useEffect(() => {
    const aqui = atual.current;
    if (mesma(data, aqui)) return;
    if (enviados.current.some((c) => mesma(data, c))) { if (enviados.current.includes(aqui) && !soVer) onChange({ ...LIMPA, ...aqui }); return; }
    const vem = normCasa(data), igual = conteudo(vem) === conteudo(aqui);
    if (igual && vem.title === aqui.title) { enviados.current.push(data); return; }
    if (!igual) guardar(aqui);
    enviados.current = [data]; foto.current = undefined; atual.current = vem;
    setCasa(vem); setComeco((c) => c && emBranco(vem));
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const envia = (c: Casa) => {
    if (!mesmoDesenho(c, atual.current)) foto.current = undefined;
    enviados.current.push(c); if (enviados.current.length > 120) enviados.current.shift();
    atual.current = c; setCasa(c); onChange({ ...LIMPA, ...c }); bate((x) => x + 1);
  };
  /** Mostra por uns segundos quanto a última mudança somou ou tirou do custo. */
  const contar = (de: Casa, para: Casa) => { const d = orcar(para).total - orcar(de).total; setTroco(Math.abs(d) >= 0.5 ? { v: d, k: Date.now() } : null); };
  useEffect(() => { if (!troco) return; const t = window.setTimeout(() => setTroco(null), 4000); return () => window.clearTimeout(t); }, [troco]);
  // Para quem ouve a tela: uma frase por mudança que ficou, venha de onde vier. Arrastar e desenhar não falam.
  const [fala, setFala] = useState(''), dito = useRef(o.total);
  useEffect(() => { const d = o.total - dito.current; dito.current = o.total; if (Math.abs(d) >= 0.5) setFala(`Total da obra: ${money(casa, o.total, 0)}. ${money(casa, Math.abs(d), 0)} a ${d > 0 ? 'mais' : 'menos'}.`); }, [o.total]); // eslint-disable-line react-hooks/exhaustive-deps
  const sinal = (v: number) => `${v < 0 ? '−' : '+'} ${money(casa, Math.abs(v), 0)}`;
  /**
   * `de`: a casa em que `nova` foi feita. Quem esperou um arquivo ou a internet passa a de agora: a pessoa pode ter mexido nesse meio tempo.
   * `tirado`: o cômodo que a pessoa apagou, ou '*' quando a planta inteira é outra. Cômodo que some sem ela pedir vira recado, venha a mudança de onde vier.
   */
  const aplicar = (nova: Casa, de = casa, tirado?: string) => {
    if (soVer || nova === de) return; passou(); const c = acompanhar(de, nova); contar(de, c); guardar(de); envia(mesmoDesenho(c, de) ? c : { ...c, preview: undefined });
    if (tirado !== '*') for (const m of c.niveis) { const a = de.niveis.find((x) => x.id === m.id), diz = a && avisoDeJuncao(a, m, tirado); if (diz) { setDica(diz); break; } }
  };
  /** Desfazer e refazer trocam a casa, nunca o nome do projeto. */
  const trocar = (de: Casa[], para: Casa[]) => { const c = de.pop(); if (!c) return; para.push(casa); contar(casa, c); envia({ ...c, title: casa.title }); };
  const voltar = () => trocar(passado.current, futuro.current), refazer = () => trocar(futuro.current, passado.current);
  // Peça que sumiu (apagada ou desfeita) deixa de estar escolhida.
  useEffect(() => { if (sel && !acharPeca(casa, sel) && !o.porPeca.has(sel)) setSel(null); }, [casa, sel, o]);
  const escolher = (id: string | null) => { setSel(id); const a = acharPeca(casa, id); if (a && a.ni !== ni) setNi(a.ni); };
  const usar = (f: Ferramenta) => { setFerr(f); if (f !== 'sel') setSel(null); if (aba === '3d' || aba === 'orcamento') setAba('planta'); if (f === 'telhado') setMostra((m) => ({ ...m, telhado: true })); };
  const noNivel = (k: number, m: Nivel): Casa => ({ ...casa, niveis: casa.niveis.map((x, i) => (i === k ? m : x)) });
  const apagar = () => { const a = acharPeca(casa, sel); if (!a || !sel) return; const x = casa.niveis[a.ni], comodo = a.lista === 'comodos'; aplicar(noNivel(a.ni, comodo ? apagarComodo(x, sel) : apagarPeca(x, sel)), casa, comodo ? sel : undefined); setSel(null); };
  const duplicar = () => {
    const a = acharPeca(casa, sel); if (!a || !sel) return; const x = casa.niveis[a.ni];
    if (a.lista === 'comodos') { const r = copiarComodo(x, sel); if (r) { aplicar(noNivel(a.ni, r.n)); setSel(r.id); } return; }
    if (a.lista === 'aberturas') { const q = a.peca as Abertura, pos = posicaoLivre(x, q.parede, q.pos + q.w + 0.3, q.w); if (pos == null) { avisar('Não cabe outra nesta parede.'); return; } const novo = { ...q, id: novoId(q.tipo === 'janela' ? 'j' : 'o'), pos }; aplicar(noNivel(a.ni, { ...x, aberturas: [...x.aberturas, novo] })); setSel(novo.id); return; }
    if (a.lista !== 'moveis' && a.lista !== 'pilares' && a.lista !== 'escadas') return;
    const m = a.peca as Movel, d = a.lista === 'escadas' ? 1.2 : 0.3, novo = { ...m, id: novoId(a.lista[0]), p: [m.p[0] + d, m.p[1] + d] as Pt, auto: undefined }; aplicar(noNivel(a.ni, { ...x, [a.lista]: [...x[a.lista], novo] })); setSel(novo.id);
  };
  const girar = () => {
    const a = acharPeca(casa, sel); if (!a || !sel) return; const x = casa.niveis[a.ni];
    if (a.lista === 'comodos') { const m = girarComodo(x, sel); if (m) aplicar(noNivel(a.ni, m)); else avisar('Girado, este cômodo não cabe aqui. Leve para um lugar livre antes.'); }
    else if (a.lista === 'moveis' || a.lista === 'escadas') aplicar(noNivel(a.ni, mudarPeca(x, sel, { rot: ((a.peca as Movel).rot + 90) % 360 })));
  };
  /** Setas do teclado: qualquer peça anda 5 cm; com Shift, 50 cm. */
  const empurrar = (d: Pt) => {
    const a = acharPeca(casa, sel); if (!a || !sel) return; const x = casa.niveis[a.ni], r = (v: number) => Math.round(v * 1000) / 1000; let m: Nivel | null = null;
    if (a.lista === 'comodos') { m = empurrarComodo(x, sel, d); if (!m) { avisar(OCUPADO); return; } }
    else if (a.lista === 'paredes') m = moverParede(x, sel, d);
    else if (a.lista === 'aberturas') { const q = a.peca as Abertura, w = x.paredes.find((p) => p.id === q.parede) as Parede, L = compDe(w), t = ((w.b[0] - w.a[0]) * d[0] + (w.b[1] - w.a[1]) * d[1]) / L, pos = Math.abs(t) > 1e-6 ? posicaoLivre(x, w.id, q.pos + t, q.w, q.id) : null; if (pos != null) m = mudarPeca(x, sel, { pos }); }
    else if (a.lista === 'telhados') { const t = a.peca as Telhado; m = mudarPeca(x, sel, { x: r(t.x + d[0]), y: r(t.y + d[1]) }); }
    else if (a.lista !== 'vigas') { const p = (a.peca as Movel).p; m = mudarPeca(x, sel, { p: [r(p[0] + d[0]), r(p[1] + d[1])], ...(a.lista === 'pilares' ? { auto: undefined } : {}) }); }
    if (m && m !== x) aplicar(noNivel(a.ni, m));
  };
  /* A mão no 3D: o mesmo gesto da planta, com o ponto do chão que ela aponta. Cômodo e telhado enchem a tela, então só saem pela alça. */
  const mao3 = useRef<{ g: Pegada; p: Pt; solto: boolean; raio: number; de: Casa; casa: Casa; ocupado: boolean } | null>(null), [no3, setNo3] = useState<{ x: number; y: number; ocupado: boolean } | null>(null), ensinou = useRef(false);
  const arrasto: Arrasto = {
    pode: (id) => { const l = soVer ? null : acharPeca(casa, id)?.lista; return !l || l === 'vigas' ? null : l === 'comodos' || l === 'telhados' ? 'alca' : 'peca'; },
    parede: (id, outra) => {
      const k = acharPeca(casa, id), w = k?.lista === 'aberturas' ? casa.niveis[k.ni].paredes.find((x) => x.id === (outra ?? (k.peca as Abertura).parede)) : null;
      if (!w || w.tipo === 'aberto') return null; const L = compDe(w) || 1; return { id: w.id, u: [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L] };
    },
    anda: ({ id, pega, ini, sobe, na }, p, { solto, raio, tela: [x, y] }) => {
      const g = { id, pega, ini, sobe, na } as Pegada, r = levarPeca(casa, g, p, solto, raio); if (!r) return;
      mao3.current = { g, p, solto, raio, de: casa, casa: r.casa, ocupado: !!r.sombra }; setNo3({ x, y, ocupado: !!r.sombra }); setRasc(r.casa === casa ? null : r.casa);
    },
    fim: (valeu) => {
      const m = mao3.current; mao3.current = null; setNo3(null); setRasc(null); if (!m || !valeu) return;
      if (m.ocupado) { avisar(OCUPADO); return; }
      // A casa mudou por fora durante o gesto (a IA, outra pessoa): refaz o movimento sobre a de agora.
      const f = m.de === casa ? m.casa : levarPeca(casa, m.g, m.p, m.solto, m.raio)?.casa; if (f) aplicar(f);
    },
  };
  const escolher3 = (id: string | null) => { escolher(id); if (id && !ensinou.current && arrasto.pode(id)) { ensinou.current = true; setDica(arrasto.pode(id) === 'alca' ? 'Puxe pelas bolinhas. Fora delas, a câmera gira.' : 'Arraste a peça para mover. Fora dela, a câmera gira.'); } };
  /** Cômodo pronto: encosta na casa e fica escolhido, para a pessoa levar ou medir. */
  const comPronto = (t: Pronto) => { const r = porPronto(casa, ni, t, { parede: op.parede }); if (!r) return; aplicar(noNivel(ni, r.n)); setFerr('sel'); setSel(r.id); setPainel(false); if (aba === '3d' || aba === 'orcamento') setAba('planta'); };
  const telhadoTodo = (t: Pick<Telhado, 'tipo'> & Partial<Telhado>, k = ni) => {
    const n = casa.niveis[k], cima = casa.niveis[k + 1], antes = n.telhados[0], laje = t.tipo === 'laje', telha = t.telha ?? (antes && antes.tipo !== 'laje' ? antes.telha : op.telha);
    const novo = cobrir(n, { tipo: t.tipo, ...(laje ? {} : { telha, ...(t.incl ? { incl: t.incl } : {}), ...(t.beiral != null ? { beiral: t.beiral } : {}) }) }, cima);
    if (cima && !novo.telhados.length) { avisar('O pavimento de cima já cobre este inteiro.'); return; }
    aplicar(noNivel(k, novo));
    setMostra((m) => ({ ...m, telhado: true }));
  };
  const resolver = (a: AvisoCasa) => {
    setNi(a.ni);
    if (a.acao === 'ver') escolher(a.peca ?? null);
    else if (a.acao === 'abrir') aplicar(abrirTudo(casa));
    else if (a.acao === 'telhado') { if (casa.niveis[a.ni].telhados.length) aplicar(noNivel(a.ni, completarTelhado(casa.niveis[a.ni], casa.niveis[a.ni + 1]))); else telhadoTodo({ tipo: op.telhado }, a.ni); }
    else if (a.acao === 'laje') aplicar(noNivel(a.ni, { ...casa.niveis[a.ni], laje: 'trelicada' }));
    else if (a.acao === 'estrutura') {
      const era = casa.niveis[a.ni], x = sugerirEstrutura(era), np = x.pilares.length - era.pilares.length, nv = x.vigas.length - era.vigas.length, conte = (k: number, um: string, mais: string) => (k > 0 ? [`${k} ${k === 1 ? um : mais}`] : []);
      aplicar(noNivel(a.ni, x)); setMostra((m) => ({ ...m, estrutura: true })); setDica(`${np + nv === 1 ? 'Entrou' : 'Entraram'} ${[...conte(np, 'pilar', 'pilares'), ...conte(nv, 'viga', 'vigas')].join(' e ')}.`);
    }
    else if (a.acao === 'escada') { usar('escada'); avisar('Escolha a escada e clique na planta. Ela já abre o vão no pavimento de cima.', 'escada'); }
    else if (a.acao === 'telha') aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === a.ni ? { ...x, telhados: x.telhados.map((t) => (t.tipo === 'laje' ? t : { ...t, incl: Math.max(t.incl, TELHAS[t.telha].min) })) } : x)) });
  };
  /** Sai de "Por onde começar" sem trocar nada. Pelo teclado, o foco volta ao botão que abriu a tela. */
  const voltarACasa = (teclado: boolean) => { setComeco(false); if (teclado) requestAnimationFrame(() => raiz.current?.querySelector<HTMLElement>('.cs-trocar')?.focus({ preventScroll: true })); };
  const comecar = (c: Casa | null, teclado = false) => { if (c || !vazia) aplicar(trocarPlanta(casa, c ?? novaCasa()), casa, '*'); if (!vazia) setDica('Casa trocada. Desfazer traz a de antes de volta.'); setTroco(null); if (!c) setAba('planta'); setComeco(false); setNi(0); setFerr(c ? 'sel' : 'comodo'); if (teclado) requestAnimationFrame(() => (raiz.current?.querySelector<HTMLElement>('.cs-ferr .on') ?? raiz.current?.querySelector<HTMLElement>('[role="tab"].on'))?.focus({ preventScroll: true })); };
  /** Ao sair do 3D, guarda a vista para ser a foto do card. */
  const fotografar = () => { const v = visor.current; if (v && !vazia && !soVer) { v.destacar(null); foto.current = v.snapshot(760, true); } };
  const fechar = () => { fotografar(); onClose(foto.current); };
  const mudaAba = (a: AbaCasa) => { if (a === 'planta' || a === 'orcamento') fotografar(); setAba(a); if (a !== 'orcamento') setFoco(null); };

  const teclas = useRef<(e: KeyboardEvent) => void>(() => {}), focado = useRef<HTMLElement | null>(null);
  teclas.current = (e) => {
    const r = raiz.current, alvo = (e.target instanceof Element ? e.target : document.body) as HTMLElement; if (!r) return;
    if (e.type === 'keyup') { prancheta.current?.tecla(e); return; }
    const aqui = r.contains(alvo), k = e.key?.toLowerCase(), ctrl = e.ctrlKey || e.metaKey, aperta = e.key === 'Enter' || e.key === ' ';
    // O que está fora do quadro (o chat ao lado) cuida das próprias teclas. Ctrl+J abre e fecha o chat.
    if ((alvo !== document.body && !r.parentElement?.contains(alvo)) || (ctrl && k === 'j')) return;
    const menu = r.querySelector('.sel[aria-expanded="true"]');
    if (menu) { if (alvo !== menu) e.stopImmediatePropagation(); return; }
    if (aqui && alvo.matches('[role="tab"]') && /^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) {
      const i = abas.findIndex(([id]) => id === aba), j = e.key === 'Home' ? 0 : e.key === 'End' ? abas.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + abas.length) % abas.length;
      e.stopImmediatePropagation(); e.preventDefault(); mudaAba(abas[j][0]); r.querySelectorAll<HTMLElement>('.cs-top [role="tab"]')[j]?.focus();
      return;
    }
    if (e.key === 'Tab') {
      // Dá a volta no que está à vista aqui: o foco não cai no quadro escondido atrás. Segue do último campo ou botão,
      // mesmo que ele já tenha soltado o foco (gravou no Enter, foi clicado com o mouse).
      const fs = [...r.querySelectorAll<HTMLElement>('button:enabled, input:enabled, [tabindex="0"]')].filter((x) => x.tabIndex >= 0 && x.offsetParent && !(comeco && x.matches('.cs-palco > :not(.cs-comeco) *')));
      const de = (alvo === document.body || alvo === r ? focado.current : null) ?? alvo, i = fs.indexOf(de), d = e.shiftKey ? -1 : 1;
      // O botão usado saiu da tela (pôs a peça, abriu os modelos): segue no que apareceu no lugar dele.
      const novo = i < 0 && de === focado.current ? fs.findIndex((x) => x.closest(comeco ? '.cs-comeco' : '.cs-painel')) : -1;
      e.stopImmediatePropagation(); e.preventDefault(); (novo >= 0 && d > 0 ? fs[novo] : fs.at(novo > 0 ? novo - 1 : i < 0 ? Math.min(0, d) : (i + d) % fs.length))?.focus();
      return;
    }
    if (aqui && (alvo.matches('input:not([type="range"]), textarea, select') || (alvo.matches('.sel') && (aperta || e.key === 'ArrowUp' || e.key === 'ArrowDown')))) return;
    // Daqui para baixo nada chega ao quadro, venha de onde vier o foco (o botão do card continua lá atrás).
    e.stopImmediatePropagation();
    if (alvo.matches('input') && /^(Arrow|Page|Home|End)/.test(e.key)) return;
    const usa = () => e.preventDefault();
    if (aperta && alvo.closest('button')) { if (!aqui) usa(); return; }
    if (comeco) { if (e.key === 'Escape') { usa(); if (vazia) fechar(); else voltarACasa(true); } return; }
    if (ctrl && !soVer && (k === 'z' || k === 'y')) { usa(); if (k === 'y' || e.shiftKey) refazer(); else voltar(); return; }
    // No orçamento a peça escolhida não está à vista: tecla nenhuma mexe nela.
    const s = aba === 'orcamento' || soVer ? null : sel, a = acharPeca(casa, s);
    if (ctrl && (k === 'd' || k === 'a')) { usa(); if (s && k === 'd') duplicar(); return; }
    if (ctrl || e.altKey) return;
    if (e.key === 'Escape' && visor.current?.largar()) { usa(); return; }
    if (prancheta.current?.tecla(e)) { usa(); return; }
    if (e.key === 'Escape') { usa(); if (cam) { setCam(false); if (alvo.closest('.cs-camadas')) r.querySelector<HTMLElement>('.cs-niveis .ver')?.focus(); } else if (ferr !== 'sel') setFerr('sel'); else if (sel) setSel(null); /* sem fechar: no desenho, Esc é tecla de cancelar e se aperta várias vezes */ return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { usa(); if (s) apagar(); return; }
    if (k === 'r' && a && ['moveis', 'escadas', 'comodos'].includes(a.lista)) { usa(); girar(); return; }
    if (e.key.startsWith('Arrow') && a) { const d = e.shiftKey ? 0.5 : 0.05, q = ({ ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] } as Record<string, Pt>)[e.key]; if (q) { usa(); empurrar(q); return; } }
    const f = !soVer && FERRAMENTAS.find((x) => x.tecla.toLowerCase() === k);
    if (f) { usa(); usar(f.id); }
  };
  useEffect(() => { const h = (e: KeyboardEvent) => teclas.current(e); window.addEventListener('keydown', h, true); window.addEventListener('keyup', h, true); return () => { window.removeEventListener('keydown', h, true); window.removeEventListener('keyup', h, true); }; }, []);
  // Ao abrir, o foco vem para cá. Ao fechar, volta para onde estava, a não ser que a pessoa já esteja em outro lugar (no chat).
  const [antes] = useState(() => document.activeElement as HTMLElement | null);
  // O quadro atrás fica inerte: some para o leitor de tela e volta ao fechar. O chat, que mora fora dele, continua valendo.
  useEffect(() => {
    const r = raiz.current; if (!r) return;
    const atras = [...(r.parentElement?.children ?? [])].filter((x): x is HTMLElement => x instanceof HTMLElement && x !== r && !x.inert);
    atras.forEach((x) => { x.inert = true; }); r.focus({ preventScroll: true });
    return () => { atras.forEach((x) => { x.inert = false; }); if (!document.activeElement || document.activeElement === document.body) antes?.focus({ preventScroll: true }); };
  }, [antes]);

  /** Clicou num botão ou numa opção de menu com o mouse: o teclado volta a ser do desenho, e espaço ou Enter não apertam o botão de novo. */
  const soltaBotao = (e: React.MouseEvent) => { if (e.detail && (e.target as Element).closest('button:not(.sel), .sel-menu')) raiz.current?.focus({ preventScroll: true }); };

  /** Pega uma peça do catálogo e leva até a planta; solta onde o dedo ou o mouse soltar. */
  // Outra peça ou outro catálogo: o painel volta ao começo.
  const rolagem = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { rolagem.current?.scrollTo(0, 0); }, [sel, ferr, aba, painel]);
  const levou = useRef(false), pego = useRef(false); // o clique que vem depois de um arrasto não conta
  /** Leva um cartão do catálogo até a planta. No dedo, passar por cima rola a lista: pega quem segura um instante ou puxa de lado. */
  const pegar = (e: React.PointerEvent) => {
    const x = e.clientX, y = e.clientY, id = e.pointerId, alvo = e.currentTarget as HTMLElement, dedo = e.pointerType !== 'mouse'; let saiu = false;
    const pega = () => { pego.current = true; if (dedo) alvo.classList.add('pego'); };
    pego.current = levou.current = false; if (!dedo) pega();
    const espera = dedo ? window.setTimeout(pega, 240) : 0;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      const dx = Math.abs(ev.clientX - x), dy = Math.abs(ev.clientY - y);
      if (!pego.current && Math.max(dx, dy) > 8) { window.clearTimeout(espera); if (dx > dy) pega(); }
      if (!pego.current || (!saiu && Math.hypot(dx, dy) < 8)) return;
      saiu = levou.current = true; document.body.classList.add('cs-levando'); prancheta.current?.passar(ev);
    };
    const fim = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.clearTimeout(espera); pego.current = false; alvo.classList.remove('pego'); document.body.classList.remove('cs-levando');
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', fim); window.removeEventListener('pointercancel', fim);
      if (saiu && ev.type === 'pointerup' && prancheta.current?.soltar(ev)) { setFerr('sel'); setPainel(false); }
    };
    try { alvo.releasePointerCapture(id); } catch { /* sem captura para soltar */ }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', fim); window.addEventListener('pointercancel', fim);
  };
  // Com o cartão na mão, a lista não rola junto. Precisa estar de pé antes do toque: o navegador decide a rolagem no começo dele.
  useEffect(() => {
    const e = rolagem.current; if (!e) return;
    const f = (ev: TouchEvent) => { if (pego.current && ev.cancelable) ev.preventDefault(); };
    e.addEventListener('touchmove', f, { passive: false });
    return () => e.removeEventListener('touchmove', f);
  }, [comeco, aba]);
  const viva = rasc ?? casa, oV = orcar(viva), catalogo = comPlantaAba(aba) && !sel && temCatalogo(ferr);
  const muda = rasc ? oV.total - o.total : troco?.v ?? 0, diferenca = (rasc || troco) && <em key={rasc ? 'r' : troco!.k} className={muda < 0 ? 'desce' : 'sobe'}>{sinal(muda)}</em>;
  const custo = useMemo(() => {
    if (!mapa) return undefined;
    const ids = [...n.paredes, ...n.aberturas, ...n.comodos].map((x) => [x.id, o.porPeca.get(x.id)?.total ?? 0] as const), max = Math.max(1, ...ids.map((x) => x[1]));
    return new Map(ids.map(([id, v]) => [id, v / max]));
  }, [mapa, n, o]);
  const vista = useMemo<Vista>(() => ({ modo, nivel: modo === 'so' ? ni : 0, telhado, estrutura, moveis: !!mostra.moveis }), [modo, ni, telhado, estrutura, mostra.moveis]);
  const imagem = async () => {
    try {
      if (aba === 'planta') { const s = prancheta.current?.svg(); if (!s) return; prancheta.current?.enquadrar(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); onImagem(await plantaPng(s, escuro ? '#17171A' : '#FFFFFF'), `${casa.title} · ${n.nome}`); }
      else { visor.current?.destacar(null); const f = visor.current?.snapshot(1600); visor.current?.destacar(sel); if (f) onImagem(f, `${casa.title} · 3D`); }
    } catch (e) { setDica((e as Error).message); }
  };
  const planilha = () => onPlanilha(orcamentoNoQuadro(casa), `Orçamento · ${casa.title}`);
  const lerPrecos = async (f: File) => { const t = await f.text(), c = atual.current, r = lerPrecosCSV(t, c); if (r.mudou) aplicar({ ...c, prices: r.prices }, c); setDica(r.mudou ? `${r.mudou} ${r.mudou === 1 ? 'preço trocado' : 'preços trocados'}.` : r.lidos ? 'Nenhum preço diferente nesse arquivo.' : 'Este arquivo não é a tabela. Baixe em Tabela de preços, mude, salve como CSV e traga de volta.'); };
  const cotacao = async () => { try { const r = await fetchRates(), c = atual.current; aplicar({ ...c, rates: { ...c.rates, ...r }, ratesAt: Date.now() }, c); setDica('Cotação do dia aplicada.'); } catch (e) { setDica(`${fraseDoErro(e, 'buscar a cotação')} Ou digite o valor à mão.`); } };

  const tirarNivel = !soVer && casa.niveis.length > 1 && ni === casa.niveis.length - 1 ? () => { aplicar(removerPavimento(casa)); setNi(ni - 1); setSel(null); say(`${n.nome} saiu. Desfazer traz de volta.`); } : undefined;
  const F = FERRAMENTAS.find((f) => f.id === ferr)!, comPlanta = aba === 'planta' || aba === 'lado', com3d = aba === '3d' || aba === 'lado', ar = areasDaCasa(viva);
  const abas: [AbaCasa, string, 'comodo' | 'cube' | 'camadas' | 'list'][] = [['planta', 'Planta', 'comodo'], ['3d', '3D', 'cube'], ...(estreito ? [] : [['lado', 'Lado a lado', 'camadas'] as [AbaCasa, string, 'camadas']]), ['orcamento', 'Orçamento', 'list']];
  return (
    <motion.div ref={raiz} tabIndex={-1} className={`v3d cs aba-${aba}${estreito ? ' estreito' : ''}${painel ? ' painel' : ''}${soVer ? ' so-ver' : ''}`} role="dialog" aria-label="Projeto de casa" onClick={soltaBotao} onFocus={(e) => { if (e.target !== raiz.current) focado.current = e.target; }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
      <div className="v3-top cs-top">
        <div className="v3-title">{soVer ? <b className="ell">{casa.title}</b> : <input className="bs-title" value={casa.title} aria-label="Nome do projeto" onChange={(e) => envia({ ...casa, title: e.target.value })} onKeyDown={(e) => e.stopPropagation()} />}<span>{ar.construida > 0 ? `${m2(ar.construida)} m² · ${money(casa, oV.total, 0)}` : 'Projeto em branco'}</span></div>
        <div className="v3-tabs" role="tablist" aria-label="Como ver o projeto">{abas.map(([id, t, i]) => <button key={id} role="tab" aria-selected={aba === id} aria-label={t} tabIndex={aba === id ? 0 : -1} disabled={comeco} className={aba === id ? 'on' : ''} onClick={() => mudaAba(id)}><Icon name={i} size={14} /><span>{t}</span></button>)}</div>
        <div className="v3-acts">
          {soVer ? <span className="cs-leitor"><Icon name="lock" size={13} />Só leitura</span> : <>
            <button className="btn g i" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" disabled={comeco || !passado.current.length} onClick={voltar}><Icon name="undo" size={15} /></button>
            <button className="btn g i" aria-label="Refazer" title="Refazer (Ctrl+Y)" disabled={comeco || !futuro.current.length} onClick={refazer}><Icon name="redo" size={15} /></button></>}
          {!soVer && !comeco && aba !== 'orcamento' && !vazia && <button className="btn cs-img" aria-label="Pôr imagem no quadro" title={aba === 'planta' ? 'Põe a planta no quadro como imagem' : 'Põe o 3D no quadro como imagem'} onClick={imagem}><Icon name="img" size={14} /><span className="lbl">Pôr no quadro</span></button>}
          <button className="btn g i" aria-label="Fechar o projeto" title="Fechar" onClick={fechar}><Icon name="x" /></button>
        </div>
      </div>
      <div className="cs-corpo">
        {comPlanta && !soVer && <nav className="cs-ferr" aria-label="Ferramentas">{FERRAMENTAS.map((f) => <button key={f.id} className={ferr === f.id ? 'on' : ''} aria-pressed={ferr === f.id} title={`${f.t} (${f.tecla})`} disabled={comeco} onClick={() => usar(f.id)}><Icon name={f.icon} size={18} /><span>{f.t}</span></button>)}</nav>}
        <main className="cs-palco">
          {comPlanta && <div className="cs-meia">
            <Prancheta casa={casa} fora={no3 && rasc} ni={ni} ferr={ferr} op={op} sel={sel} soVer={soVer} mostra={{ ...mostra, estrutura: mostra.estrutura || ferr === 'pilar', telhado: mostra.telhado || ferr === 'telhado' }} custo={custo} controle={prancheta} delta={rasc ? sinal(oV.total - o.total) : undefined} onRascunho={setRasc} onSel={escolher} onCasa={(c, tirado) => aplicar(c, casa, tirado)} onDica={avisar} onMeio={setMeio} />
            <div className="cs-opbar"><div className="cs-ops">
              {(ferr === 'parede' || ferr === 'comodo') && <Select label="Tipo de parede" value={op.parede} options={ops<TipoParede>(PAREDES)} onChange={(parede) => setOp({ ...op, parede })} minWidth={230} />}
              {ferr === 'porta' && <Select label="Modelo de porta" value={op.porta} options={ops<ModeloPorta>(PORTAS)} onChange={(porta) => setOp({ ...op, porta })} minWidth={230} />}
              {ferr === 'janela' && <Select label="Modelo de janela" value={op.janela} options={ops<ModeloJanela>(JANELAS)} onChange={(janela) => setOp({ ...op, janela })} minWidth={230} />}
              {ferr === 'movel' && <Select label="Móvel" value={op.movel} options={ops<TipoMovel>(MOVEIS)} onChange={(movel) => setOp({ ...op, movel })} minWidth={200} />}
              {ferr === 'escada' && <Select label="Formato da escada" value={op.escada} options={[{ value: 'reta', label: 'Escada reta' }, { value: 'U', label: 'Escada em U' }]} onChange={(escada) => setOp({ ...op, escada })} minWidth={180} />}
              {ferr === 'telhado' && <><Select label="Formato do telhado" value={op.telhado} options={ops<TipoTelhado>(TELHADOS)} onChange={(t) => setOp({ ...op, telhado: t })} minWidth={200} />{op.telhado !== 'laje' && <Select label="Telha" value={op.telha} options={ops<Telha>(TELHAS)} onChange={(telha) => setOp({ ...op, telha })} minWidth={200} />}<button className="btn sm" onClick={() => telhadoTodo({ tipo: op.telhado, telha: op.telha })}>Cobrir a casa toda</button></>}
              {ferr === 'pilar' && <Select label="Medida do pilar" value={op.pilar} options={ops<ModeloPilar>(PILARES)} onChange={(pilar) => setOp({ ...op, pilar })} minWidth={180} />}
              {ferr === 'pilar' && <button className="btn sm" onClick={() => aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? sugerirEstrutura(x) : x)) })}>Sugerir pilares e vigas</button>}
              {(ferr === 'porta' || ferr === 'janela') && <button className="btn sm" onClick={() => aplicar(abrirTudo(casa))}>Pôr as que faltam</button>}
              {ferr === 'movel' && <button className="btn sm" onClick={() => aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? mobiliar(casa, ni) : x)) })}>Mobiliar tudo</button>}
              {estreito && !painel && catalogo && <button className="btn sm cs-ver" onClick={() => setPainel(true)}><Icon name="list" size={13} />Ver peças e preços</button>}</div>
              <span className={`cs-dica${dica ? ' agora' : ''}`} role="status">{dicaDe(dica || (!soVer ? (acharPeca(casa, sel)?.lista === 'comodos' ? 'Arraste para levar o cômodo inteiro. R gira.' : (meio && MEIO[ferr]) || F.dica) : vazia ? 'Nada desenhado ainda.' : 'Clique numa peça para ver o custo.'))}</span>
            </div>
            {!estreito && mapa && <div className="cs-leg"><span>Custa menos</span><i /><span>Custa mais</span></div>}
          </div>}
          {com3d && <div className="cs-meia">
            <Casa3D casa={viva} rascunho={!!rasc} vista={vista} sel={sel} horaDia={horaDia} escuro={escuro} visor={visor} arrasto={arrasto} balao={no3 && (rasc || no3.ocupado) ? { ...no3, t: no3.ocupado ? 'Lugar ocupado' : sinal(oV.total - o.total) } : null} onSel={escolher3} />
            <div className="cs-opbar v3">
              {casa.niveis.length > 1 && <div className="v3-mode" role="group" aria-label="Pavimentos no 3D">{([['pilha', 'Casa'], ['separado', 'Separada'], ['so', n.nome]] as const).map(([k, t]) => <button key={k} className={modo === k ? 'on' : ''} aria-pressed={modo === k} onClick={() => setModo(k)}>{t}</button>)}</div>}
              <button className={`sp-tg${telhado ? ' on' : ''}`} role="switch" aria-checked={telhado} onClick={() => setTelhado((v) => !v)}><i />Telhado</button>
              <button className={`sp-tg${estrutura ? ' on' : ''}`} role="switch" aria-checked={estrutura} onClick={() => setEstrutura((v) => !v)}><i />Estrutura</button>
              <div className="v3-mode" role="group" aria-label="Ponto de vista">{([['iso', 'Canto'], ['front', 'Frente'], ['planta', 'De cima']] as const).map(([k, t]) => <button key={k} onClick={() => visor.current?.view(k)}>{t}</button>)}</div>
              <label className="bs-time" title="Hora do dia"><Icon name="sun" size={14} /><input type="range" min={6} max={20} step={0.5} value={horaDia} onChange={(e) => setHora(Number(e.target.value))} aria-label="Hora do dia" /><span className="mono">{hora(horaDia)}</span></label>
            </div>
          </div>}
          {aba === 'orcamento' && <Orcamento casa={casa} foco={foco} soVer={soVer} onCasa={aplicar} onSel={(id) => { escolher(id); mudaAba('planta'); setPainel(true); }} onInserir={planilha} onCsv={() => baixar(orcamentoCSV(casa), `orcamento-${arquivo(casa.title)}.csv`)} onPrecosBaixar={() => baixar(precosCSV(casa), 'tabela-de-precos.csv')} onPrecosLer={lerPrecos} onCotacao={cotacao} />}
          {aba !== 'orcamento' && <div className={`cs-niveis${casa.niveis.length > 1 ? ' varios' : ''}`} role="group" aria-label="Pavimentos">
            {[...casa.niveis].map((x, i) => ({ x, i })).reverse().map(({ x, i }) => <button key={x.id} className={i === ni ? 'on' : ''} aria-pressed={i === ni} onClick={() => { setNi(i); setSel(null); }}>{x.nome}</button>)}
            {!soVer && !vazia && casa.niveis.length < 6 && <button className="mais" title="Novo pavimento em cima" aria-label="Pavimento" onClick={() => { const k = casa.niveis.length; aplicar(novoPavimento(casa)); setNi(k); setSel(null); }}><Icon name="plus" size={13} /><span>Pavimento</span></button>}
            {tirarNivel && <button className="mais tirar" title={`Tirar ${n.nome}`} aria-label={`Tirar ${n.nome}`} onClick={tirarNivel}><Icon name="trash" size={13} /><span>Tirar</span></button>}
            {comPlanta && <button className={`mais ver${cam ? ' on' : ''}`} aria-label="Mostrar" title="O que aparece na planta" aria-expanded={cam} onClick={() => setCam((v) => !v)}><Icon name="camadas" size={13} /><span>Mostrar</span></button>}
            {comPlanta && cam && <div className="cs-camadas">{([['moveis', 'Móveis'], ['nomes', 'Nomes'], ['cotas', 'Cotas'], ['estrutura', 'Pilares e vigas'], ['telhado', 'Telhado'], ['abaixo', 'Pavimento de baixo']] as const).map(([k, t]) => <button key={k} className={`sp-tg${mostra[k] ? ' on' : ''}`} role="switch" aria-checked={!!mostra[k]} onClick={() => setMostra((m) => ({ ...m, [k]: !m[k] }))}><i />{t}</button>)}<button className={`sp-tg${mapa ? ' on' : ''}`} role="switch" aria-checked={mapa} onClick={() => setMapa((v) => !v)}><i />Mapa de custo</button></div>}
          </div>}
          {comeco && <Comeco atual={casa} doQuadro={quadro} onEscolha={comecar} onVolta={vazia ? undefined : (e) => voltarACasa(!e.detail)} />}
        </main>
        {!comeco && aba !== 'orcamento' && <aside className="cs-painel" aria-label="Custo e medidas">
          <button className="cs-puxa" aria-expanded={painel} onClick={() => setPainel((v) => !v)}><span>Total da obra</span><b>{money(casa, oV.total, 0)}</b>{diferenca}<Icon name="chev-d" size={15} /></button>
          <div className={`cs-obra${!sel && !catalogo ? ' repete' : ''}`}><span>Total da obra</span><b>{money(casa, oV.total, 0)}</b>{diferenca}</div>
          <div className="cs-painel-c" ref={rolagem}>
            {soVer && sel && <button className="btn g sm cs-volta" onClick={() => setSel(null)}><Icon name="chev-l" size={14} />Voltar ao resumo</button>}
            <fieldset className="cs-trava" disabled={soVer}>{catalogo ? <Catalogo casa={casa} ni={ni} ferr={ferr} op={op} onOp={setOp} onPegar={pegar} onPronto={(t) => { if (!levou.current) comPronto(t); }} onCasa={aplicar} /> : sel ? <PainelPeca casa={viva} id={sel} onCasa={aplicar} onApagar={apagar} onSel={escolher} onDuplicar={duplicar} onGirar={girar} onTelhadoTodo={(t) => { const a = acharPeca(casa, t.id); telhadoTodo(t, a?.ni); }} />
              : <PainelResumo casa={viva} ni={ni} diferenca={diferenca} soVer={soVer} onCasa={aplicar} onAviso={resolver} onEtapa={(e) => { setFoco(e); mudaAba('orcamento'); }} onOrcamento={() => mudaAba('orcamento')} onTelhadoTodo={(tipo) => telhadoTodo({ tipo })} onTirar={tirarNivel} />}</fieldset>
            {!soVer && !sel && !catalogo && !vazia && <button className="btn sm cs-trocar" onClick={() => setComeco(true)}>Começar de outro modelo</button>}
          </div>
        </aside>}
      </div>
      {(aba === 'orcamento' || aba === '3d') && dica && <div className="cs-aviso" role="status">{dicaDe(dica)}</div>}
      <div className="cs-voz" aria-live="polite">{fala}</div>
    </motion.div>
  );
}
