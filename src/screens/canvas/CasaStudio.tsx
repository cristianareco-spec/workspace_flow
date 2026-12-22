/**
 * Estúdio do projeto de casa. Planta, 3D e orçamento olham para a mesma casa: mexer numa peça muda os três.
 * Edita uma cópia local com desfazer e refazer próprios, e devolve ao quadro a cada mudança.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../components/ui';
import { Select } from '../../components/Select';
import { Esqueleto3D } from '../../components/agentes/Esqueleto';
import { fetchRates, money } from '../../data/build';
import {
  acompanhar, acharPeca, apagarPeca, areasDaCasa, JANELAS, MOVEIS, mudarPeca, normCasa, novaCasa, novoId, novoPavimento, PAREDES, PORTAS, sugerirEstrutura, telhadoAutomatico, TELHADOS, TELHAS, abrirAutomatico,
  type Casa, type ModeloJanela, type ModeloPorta, type Movel, type Telha, type Telhado, type TipoMovel, type TipoParede, type TipoTelhado,
} from '../../data/casa';
import { lerPrecosCSV, orcamentoCSV, orcar, precosCSV, type AvisoCasa, type Etapa } from '../../data/casaCusto';
import { MODELOS_CASA, mobiliar } from '../../data/casaModelos';
import type { Viewer } from '../../three/engine';
import type { Vista } from '../../three/casa3d';
import { dicaDe, FERRAMENTAS, Prancheta, type ControlePrancheta, type Ferramenta, type Opcoes } from './CasaPrancheta';
import { Catalogo, Orcamento, PainelPeca, PainelResumo, temCatalogo } from './CasaPainel';
import { EmblemaCasa, m2, PlantaMini, type Mostra } from './CasaPlanta';

export type AbaCasa = 'planta' | '3d' | 'lado' | 'orcamento';
const ops = <K extends string>(o: Record<K, { label: string } | string>) => (Object.keys(o) as K[]).map((v) => { const x = o[v] as { label: string } | string; return { value: v, label: typeof x === 'string' ? x : x.label }; });
const hora = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const baixar = (texto: string, nome: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + texto], { type: 'text/csv;charset=utf-8' })); a.download = nome; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const comPlantaAba = (a: AbaCasa) => a === 'planta' || a === 'lado';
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

/** A casa em 3D. Clicar numa peça escolhe a mesma peça da planta. */
function Casa3D({ casa, vista, sel, horaDia, escuro, visor, onSel }: { casa: Casa; vista: Vista; sel: string | null; horaDia: number; escuro: boolean; visor: { current: Viewer | null }; onSel: (id: string | null) => void }) {
  const host = useRef<HTMLDivElement>(null), [pronto, setPronto] = useState(false), [erro, setErro] = useState(''), monta = useRef<typeof import('../../three/casa3d').montarCasa | null>(null), escolhe = useRef(onSel);
  escolhe.current = onSel;
  useEffect(() => {
    let fim = false, v: Viewer | null = null;
    Promise.all([import('../../three/engine'), import('../../three/casa3d')]).then(([e, c]) => {
      if (fim || !host.current) return;
      try { v = e.createViewer(host.current, { dark: escuro }); v.onPeca((id) => escolhe.current(id)); monta.current = c.montarCasa; visor.current = v; setPronto(true); }
      catch { setErro('O 3D não abriu neste computador. A planta e o orçamento seguem funcionando.'); }
    }).catch(() => { if (!fim) setErro('O 3D não carregou. Feche e abra o projeto de novo.'); });
    return () => { fim = true; setPronto(false); v?.dispose(); if (visor.current === v) visor.current = null; };
  }, [escuro, visor]);
  useEffect(() => { if (pronto && visor.current && monta.current) visor.current.setGrupo(monta.current(casa, vista)); }, [pronto, casa, vista, visor]);
  useEffect(() => { if (pronto) visor.current?.setTime(horaDia); }, [pronto, horaDia, visor]);
  useEffect(() => { if (pronto) visor.current?.setLamps(0.8); }, [pronto, casa, vista, visor]);
  useEffect(() => { if (pronto) visor.current?.destacar(sel); }, [pronto, sel, visor]);
  return <div className="cs-3d"><div ref={host} className="bs-gl" />{!pronto && !erro && <Esqueleto3D texto="Levantando as paredes" />}{erro && <div className="bs-err" role="alert">{erro}</div>}</div>;
}

function Comeco({ doQuadro, onEscolha }: { doQuadro: Casa | null; onEscolha: (c: Casa | null) => void }) {
  const modelos = useMemo(() => MODELOS_CASA.map((m) => { const c = m.faz(); return { m, c, o: orcar(c) }; }), []);
  return (
    <div className="cs-comeco"><div>
      <h2>Por onde começar</h2><p>Toda casa pronta abre inteira para editar, peça por peça.</p>
      <div className="cs-cards">
        <button className="cs-card novo" onClick={() => onEscolha(null)}><span className="cs-card-i"><EmblemaCasa tam={92} /></span><b>Do zero</b><small>Desenhe o primeiro cômodo</small></button>
        {doQuadro && <button className="cs-card" onClick={() => onEscolha(doQuadro)}><span className="cs-card-i"><PlantaMini casa={doQuadro} w={200} h={128} nomes={false} /></span><b>A planta do quadro</b><small>{doQuadro.niveis[0].comodos.length === 1 ? '1 cômodo já desenhado' : `${doQuadro.niveis[0].comodos.length} cômodos já desenhados`}</small></button>}
        {modelos.map(({ m, c, o }) => <button key={m.id} className="cs-card" onClick={() => onEscolha(c)}><span className="cs-card-i"><PlantaMini casa={c} w={200} h={128} nomes={false} /></span><b>{m.nome}</b><small>{m2(o.area, 0)} m² · {money(c, o.total, 0)}</small></button>)}
      </div>
    </div></div>
  );
}

export function CasaStudio({ data, abaInicial = 'planta', escuro, doQuadro, onChange, onClose, onImagem, onPlanilha, say }: {
  data: Partial<Casa>; abaInicial?: AbaCasa; escuro: boolean; /** planta desenhada no quadro, se houver */ doQuadro: () => Casa | null;
  onChange: (c: Partial<Casa>) => void; onClose: (foto?: string) => void; onImagem: (png: string, titulo: string) => void; onPlanilha: (conteudo: string, titulo: string) => void; say: (t: string) => void;
}) {
  const [casa, setCasa] = useState<Casa>(() => normCasa(data));
  const passado = useRef<Casa[]>([]), futuro = useRef<Casa[]>([]), enviados = useRef(new WeakSet<object>(data.niveis ? [data.niveis] : [])), [, bate] = useState(0);
  const [aba, setAba] = useState<AbaCasa>(abaInicial), [ni0, setNi] = useState(0), [ferr, setFerr] = useState<Ferramenta>('sel'), [sel, setSel] = useState<string | null>(null), [foco, setFoco] = useState<Etapa | null>(null);
  const [op, setOp] = useState<Opcoes>({ parede: 'bloco14', porta: 'interna', janela: 'correr2', movel: 'cama', escada: 'reta', telhado: 'duas', telha: 'ceramica' });
  const [mostra, setMostra] = useState<Mostra>({ moveis: true, nomes: true, cotas: true, abaixo: true }), [mapa, setMapa] = useState(false), [cam, setCam] = useState(false);
  const [modo, setModo] = useState<Vista['modo']>('pilha'), [telhado, setTelhado] = useState(true), [estrutura, setEstrutura] = useState(false), [horaDia, setHora] = useState(14);
  const [dica, setDica] = useState(''), [painel, setPainel] = useState(false), [estreito, setEstreito] = useState(() => window.innerWidth < 860);
  const vazia = !casa.lote && casa.niveis.every((n) => !n.paredes.length), [comeco, setComeco] = useState(vazia);
  const prancheta = useRef<ControlePrancheta | null>(null), visor = useRef<Viewer | null>(null), foto = useRef<string | undefined>(undefined), raiz = useRef<HTMLDivElement>(null);
  const ni = Math.min(ni0, casa.niveis.length - 1), n = casa.niveis[ni], o = orcar(casa), [rasc, setRasc] = useState<Casa | null>(null), [troco, setTroco] = useState<{ v: number; k: number } | null>(null), quadro = useMemo(() => (comeco ? doQuadro() : null), [comeco]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { const r = () => setEstreito(window.innerWidth < 860); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r); }, []);
  useEffect(() => { if (estreito && aba === 'lado') setAba('planta'); }, [estreito, aba]);
  useEffect(() => { if (!dica) return; const t = window.setTimeout(() => setDica(''), 3200); return () => window.clearTimeout(t); }, [dica]);
  // O quadro mudou por fora (a IA, por exemplo): entra a versão de lá. O que saiu daqui volta com atraso em máquina lenta
  // e pode chegar depois de outra mudança: por isso guarda tudo o que já enviou, não só o último.
  useEffect(() => { if (data.niveis && !enviados.current.has(data.niveis)) { enviados.current.add(data.niveis); passado.current.push(casa); setCasa(normCasa(data)); setComeco(false); } }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const envia = useCallback((c: Casa) => { foto.current = undefined; enviados.current.add(c.niveis); setCasa(c); onChange({ ...c, preview: undefined }); bate((x) => x + 1); }, [onChange]);
  /** Mostra por uns segundos quanto a última mudança somou ou tirou do custo. */
  const contar = (de: Casa, para: Casa) => { const d = orcar(para).total - orcar(de).total; setTroco(Math.abs(d) >= 0.5 ? { v: d, k: Date.now() } : null); };
  useEffect(() => { if (!troco) return; const t = window.setTimeout(() => setTroco(null), 4000); return () => window.clearTimeout(t); }, [troco]);
  const sinal = (v: number) => `${v < 0 ? '−' : '+'} ${money(casa, Math.abs(v), 0)}`;
  const aplicar = (nova: Casa) => { if (nova === casa) return; const c = acompanhar(casa, nova); contar(casa, c); passado.current.push(casa); if (passado.current.length > 120) passado.current.shift(); futuro.current = []; envia(c); };
  const voltar = () => { const c = passado.current.pop(); if (!c) return; futuro.current.push(casa); contar(casa, c); envia(c); };
  const refazer = () => { const c = futuro.current.pop(); if (!c) return; passado.current.push(casa); contar(casa, c); envia(c); };
  // Peça que sumiu (apagada ou desfeita) deixa de estar escolhida.
  useEffect(() => { if (sel && !acharPeca(casa, sel) && !o.porPeca.has(sel)) setSel(null); }, [casa, sel, o]);
  const escolher = (id: string | null) => { setSel(id); const a = acharPeca(casa, id); if (a && a.ni !== ni) setNi(a.ni); };
  const usar = (f: Ferramenta) => { setFerr(f); if (f !== 'sel') setSel(null); if (aba === '3d' || aba === 'orcamento') setAba('planta'); if (f === 'telhado') setMostra((m) => ({ ...m, telhado: true })); };
  const apagar = () => { const a = acharPeca(casa, sel); if (!a || !sel) return; if (a.lista === 'comodos') { setDica('Para tirar o cômodo, apague uma parede dele.'); return; } aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === a.ni ? apagarPeca(x, sel) : x)) }); setSel(null); };
  const duplicar = () => { const a = acharPeca(casa, sel); if (a?.lista !== 'moveis') return; const m = a.peca as Movel, novo: Movel = { ...m, id: novoId('m'), p: [m.p[0] + 0.3, m.p[1] + 0.3] }; aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === a.ni ? { ...x, moveis: [...x.moveis, novo] } : x)) }); setSel(novo.id); };
  const telhadoTodo = (t: Pick<Telhado, 'tipo'> & Partial<Telhado>, k = ni) => {
    const antes = casa.niveis[k].telhados[0], laje = t.tipo === 'laje', telha = t.telha ?? (antes && antes.tipo !== 'laje' ? antes.telha : op.telha);
    aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === k ? telhadoAutomatico({ ...x, telhados: [] }, { tipo: t.tipo, ...(laje ? {} : { telha, ...(t.incl ? { incl: t.incl } : {}), ...(t.beiral != null ? { beiral: t.beiral } : {}) }) }, casa.niveis[k + 1]) : x)) });
    setMostra((m) => ({ ...m, telhado: true }));
  };
  const resolver = (a: AvisoCasa) => {
    setNi(a.ni);
    if (a.acao === 'abrir') aplicar(abrirAutomatico(casa));
    else if (a.acao === 'telhado') telhadoTodo({ tipo: op.telhado }, a.ni);
    else if (a.acao === 'estrutura') aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === a.ni ? sugerirEstrutura(x) : x)) });
    else if (a.acao === 'telha') aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === a.ni ? { ...x, telhados: x.telhados.map((t) => (t.tipo === 'laje' ? t : { ...t, incl: Math.max(t.incl, TELHAS[t.telha].min) })) } : x)) });
  };
  const comecar = (c: Casa | null) => { const base = c ?? novaCasa(casa.title); aplicar({ ...base, title: casa.title && casa.title !== novaCasa().title ? casa.title : c?.title ?? casa.title }); setTroco(null); setComeco(false); setNi(0); setFerr(c ? 'sel' : 'comodo'); };
  const fechar = () => { const v = visor.current; let f = foto.current; if (v && !vazia) { v.destacar(null); f = v.snapshot(760); } onClose(f); };
  const mudaAba = (a: AbaCasa) => { if (visor.current && (a === 'planta' || a === 'orcamento') && !vazia) { visor.current.destacar(null); foto.current = visor.current.snapshot(760); } setAba(a); if (a !== 'orcamento') setFoco(null); };

  const teclas = useRef<(e: KeyboardEvent) => void>(() => {});
  teclas.current = (e) => {
    const alvo = e.target as HTMLElement | null;
    if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return;
    if (alvo && !raiz.current?.contains(alvo) && alvo !== document.body) return;
    const come = () => { e.preventDefault(); e.stopImmediatePropagation(); }, k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
    if (e.type === 'keyup') { prancheta.current?.tecla(e); return; }
    if (comeco) { if (e.key === 'Escape') { come(); if (vazia) fechar(); else setComeco(false); } return; }
    if (ctrl && k === 'z') { come(); if (e.shiftKey) refazer(); else voltar(); return; }
    if (ctrl && k === 'y') { come(); refazer(); return; }
    if (ctrl && k === 'd') { come(); duplicar(); return; }
    if (ctrl || e.altKey) { e.stopImmediatePropagation(); return; }
    if ((e.key === ' ' || e.key === 'Enter') && alvo?.closest('button')) return;
    if (prancheta.current?.tecla(e)) { come(); return; }
    if (e.key === 'Escape') { come(); if (cam) setCam(false); else if (ferr !== 'sel') setFerr('sel'); else if (sel) setSel(null); /* sem fechar: no desenho, Esc é tecla de cancelar e se aperta várias vezes */ return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { come(); apagar(); return; }
    const a = acharPeca(casa, sel);
    if (k === 'r' && a && (a.lista === 'moveis' || a.lista === 'escadas')) { come(); aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === a.ni ? mudarPeca(x, sel!, { rot: ((a.peca as Movel).rot + 90) % 360 }) : x)) }); return; }
    if (e.key.startsWith('Arrow') && a && ['moveis', 'escadas', 'pilares'].includes(a.lista)) { come(); const p = (a.peca as Movel).p, d = e.shiftKey ? 0.5 : 0.05, q = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key] ?? [0, 0]; aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === a.ni ? mudarPeca(x, sel!, { p: [Math.round((p[0] + q[0]) * 100) / 100, Math.round((p[1] + q[1]) * 100) / 100] }) : x)) }); return; }
    const f = FERRAMENTAS.find((x) => x.tecla.toLowerCase() === k);
    if (f) { come(); usar(f.id); return; }
    if (e.key.length === 1) e.stopImmediatePropagation();
  };
  useEffect(() => { const h = (e: KeyboardEvent) => teclas.current(e); window.addEventListener('keydown', h, true); window.addEventListener('keyup', h, true); return () => { window.removeEventListener('keydown', h, true); window.removeEventListener('keyup', h, true); }; }, []);

  /** Pega uma peça do catálogo e leva até a planta; solta onde o dedo ou o mouse soltar. */
  const pegar = (e: React.PointerEvent) => {
    const x = e.clientX, y = e.clientY, id = e.pointerId, alvo = e.currentTarget as HTMLElement; let saiu = false;
    const move = (ev: PointerEvent) => { if (ev.pointerId !== id) return; if (!saiu && Math.hypot(ev.clientX - x, ev.clientY - y) < 8) return; saiu = true; document.body.classList.add('cs-levando'); prancheta.current?.passar(ev); };
    const fim = (ev: PointerEvent) => { if (ev.pointerId !== id) return; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', fim); window.removeEventListener('pointercancel', fim); document.body.classList.remove('cs-levando'); if (saiu && ev.type === 'pointerup') prancheta.current?.soltar(ev); };
    try { alvo.releasePointerCapture(id); } catch { /* sem captura para soltar */ }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', fim); window.addEventListener('pointercancel', fim);
  };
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
  const planilha = () => { const f = (v: number) => money(casa, v).replace(/[^\d.,-]/g, ''), cel = (t: string) => t.replace(/;/g, ','); onPlanilha(['Etapa;Item;Qtd;Unid.;Total', ...o.linhas.map((l) => `${l.etapa};${cel(l.t)};${m2(l.qtd, 2)};${l.un};${f(l.total)}`), ...(o.margem > 0 ? [`;Margem ${m2(casa.margin)}%;;;${f(o.margem)}`] : []), `*Total (${casa.currency});;;;*${f(o.total)}`].join('\n'), `Orçamento · ${casa.title}`); };
  const lerPrecos = async (f: File) => { const r = lerPrecosCSV(await f.text(), casa); if (r.mudou) aplicar({ ...casa, prices: r.prices }); setDica(r.mudou ? `${r.mudou} ${r.mudou === 1 ? 'preço trocado' : 'preços trocados'}.` : 'Nenhum preço diferente nesse arquivo.'); };
  const cotacao = async () => { try { const r = await fetchRates(); aplicar({ ...casa, rates: { ...casa.rates, ...r }, ratesAt: Date.now() }); setDica('Cotação do dia aplicada.'); } catch (e) { setDica(`${(e as Error).message} Digite a cotação à mão.`); } };

  const F = FERRAMENTAS.find((f) => f.id === ferr)!, comPlanta = aba === 'planta' || aba === 'lado', com3d = aba === '3d' || aba === 'lado', ar = areasDaCasa(viva);
  const abas: [AbaCasa, string, 'comodo' | 'cube' | 'camadas' | 'list'][] = [['planta', 'Planta', 'comodo'], ['3d', '3D', 'cube'], ...(estreito ? [] : [['lado', 'Lado a lado', 'camadas'] as [AbaCasa, string, 'camadas']]), ['orcamento', 'Orçamento', 'list']];
  return (
    <motion.div ref={raiz} className={`v3d cs aba-${aba}${estreito ? ' estreito' : ''}${painel ? ' painel' : ''}`} role="dialog" aria-label="Projeto de casa" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
      <div className="v3-top cs-top">
        <div className="v3-title"><input className="bs-title" value={casa.title} aria-label="Nome do projeto" onChange={(e) => envia({ ...casa, title: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /><span>{ar.construida > 0 ? `${m2(ar.construida)} m² · ${money(casa, oV.total, 0)}` : 'Projeto em branco'}</span></div>
        <div className="v3-tabs" role="tablist">{abas.map(([id, t, i]) => <button key={id} role="tab" aria-selected={aba === id} aria-label={t} className={aba === id ? 'on' : ''} onClick={() => mudaAba(id)}><Icon name={i} size={14} /><span>{t}</span></button>)}</div>
        <div className="v3-acts">
          <button className="btn g i" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" disabled={!passado.current.length} onClick={voltar}><Icon name="undo" size={15} /></button>
          <button className="btn g i" aria-label="Refazer" title="Refazer (Ctrl+Y)" disabled={!futuro.current.length} onClick={refazer}><Icon name="redo" size={15} /></button>
          {aba !== 'orcamento' && !vazia && <button className="btn cs-img" aria-label="Pôr imagem no quadro" title={aba === 'planta' ? 'Põe a planta no quadro como imagem' : 'Põe o 3D no quadro como imagem'} onClick={imagem}><Icon name="img" size={14} /><span className="lbl">Pôr no quadro</span></button>}
          <button className="btn g i" aria-label="Fechar o projeto" title="Fechar (Esc)" onClick={fechar}><Icon name="x" /></button>
        </div>
      </div>
      <div className="cs-corpo">
        {comPlanta && <nav className="cs-ferr" aria-label="Ferramentas">{FERRAMENTAS.map((f) => <button key={f.id} className={ferr === f.id ? 'on' : ''} aria-pressed={ferr === f.id} title={`${f.t} (${f.tecla})`} onClick={() => usar(f.id)}><Icon name={f.icon} size={18} /><span>{f.t}</span></button>)}</nav>}
        <main className="cs-palco">
          {comPlanta && <div className="cs-meia">
            <Prancheta casa={casa} ni={ni} ferr={ferr} op={op} sel={sel} mostra={{ ...mostra, estrutura: mostra.estrutura || ferr === 'pilar', telhado: mostra.telhado || ferr === 'telhado' }} custo={custo} controle={prancheta} delta={rasc ? sinal(oV.total - o.total) : undefined} onRascunho={setRasc} onSel={escolher} onCasa={aplicar} onDica={setDica} />
            <div className="cs-opbar">
              {(ferr === 'parede' || ferr === 'comodo') && <Select label="Tipo de parede" value={op.parede} options={ops<TipoParede>(PAREDES)} onChange={(parede) => setOp({ ...op, parede })} minWidth={230} />}
              {ferr === 'porta' && <Select label="Modelo de porta" value={op.porta} options={ops<ModeloPorta>(PORTAS)} onChange={(porta) => setOp({ ...op, porta })} minWidth={230} />}
              {ferr === 'janela' && <Select label="Modelo de janela" value={op.janela} options={ops<ModeloJanela>(JANELAS)} onChange={(janela) => setOp({ ...op, janela })} minWidth={230} />}
              {ferr === 'movel' && <Select label="Móvel" value={op.movel} options={ops<TipoMovel>(MOVEIS)} onChange={(movel) => setOp({ ...op, movel })} minWidth={200} />}
              {ferr === 'escada' && <Select label="Formato da escada" value={op.escada} options={[{ value: 'reta', label: 'Escada reta' }, { value: 'U', label: 'Escada em U' }]} onChange={(escada) => setOp({ ...op, escada })} minWidth={180} />}
              {ferr === 'telhado' && <><Select label="Formato do telhado" value={op.telhado} options={ops<TipoTelhado>(TELHADOS)} onChange={(t) => setOp({ ...op, telhado: t })} minWidth={200} />{op.telhado !== 'laje' && <Select label="Telha" value={op.telha} options={ops<Telha>(TELHAS)} onChange={(telha) => setOp({ ...op, telha })} minWidth={200} />}<button className="btn sm" onClick={() => telhadoTodo({ tipo: op.telhado, telha: op.telha })}>Cobrir a casa toda</button></>}
              {ferr === 'pilar' && <button className="btn sm" onClick={() => aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? sugerirEstrutura(x) : x)) })}>Sugerir pilares e vigas</button>}
              {(ferr === 'porta' || ferr === 'janela') && <button className="btn sm" onClick={() => aplicar(abrirAutomatico(casa))}>Pôr as que faltam</button>}
              {ferr === 'movel' && <button className="btn sm" onClick={() => aplicar({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? mobiliar(casa, ni) : x)) })}>Mobiliar tudo</button>}
              <span className="cs-dica" role="status">{dicaDe(dica || F.dica)}</span>
            </div>
            {!estreito && mapa && <div className="cs-leg"><span>Custa menos</span><i /><span>Custa mais</span></div>}
          </div>}
          {com3d && <div className="cs-meia">
            <Casa3D casa={casa} vista={vista} sel={sel} horaDia={horaDia} escuro={escuro} visor={visor} onSel={escolher} />
            <div className="cs-opbar v3">
              {casa.niveis.length > 1 && <div className="v3-mode" role="group" aria-label="Pavimentos no 3D">{([['pilha', 'Casa'], ['separado', 'Separada'], ['so', n.nome]] as const).map(([k, t]) => <button key={k} className={modo === k ? 'on' : ''} aria-pressed={modo === k} onClick={() => setModo(k)}>{t}</button>)}</div>}
              <button className={`sp-tg${telhado ? ' on' : ''}`} role="switch" aria-checked={telhado} onClick={() => setTelhado((v) => !v)}><i />Telhado</button>
              <button className={`sp-tg${estrutura ? ' on' : ''}`} role="switch" aria-checked={estrutura} onClick={() => setEstrutura((v) => !v)}><i />Estrutura</button>
              <div className="v3-mode" role="group" aria-label="Ponto de vista">{([['iso', 'Canto'], ['front', 'Frente'], ['planta', 'De cima']] as const).map(([k, t]) => <button key={k} onClick={() => visor.current?.view(k)}>{t}</button>)}</div>
              <label className="bs-time" title="Hora do dia"><Icon name="sun" size={14} /><input type="range" min={6} max={20} step={0.5} value={horaDia} onChange={(e) => setHora(Number(e.target.value))} aria-label="Hora do dia" /><span className="mono">{hora(horaDia)}</span></label>
            </div>
          </div>}
          {aba === 'orcamento' && <Orcamento casa={casa} foco={foco} onCasa={aplicar} onSel={(id) => { escolher(id); mudaAba('planta'); setPainel(true); }} onInserir={planilha} onCsv={() => baixar(orcamentoCSV(casa), `orcamento-${arquivo(casa.title)}.csv`)} onPrecosBaixar={() => baixar(precosCSV(casa), 'tabela-de-precos.csv')} onPrecosLer={lerPrecos} onCotacao={cotacao} />}
          {aba !== 'orcamento' && <div className="cs-niveis" role="group" aria-label="Pavimentos">
            {[...casa.niveis].map((x, i) => ({ x, i })).reverse().map(({ x, i }) => <button key={x.id} className={i === ni ? 'on' : ''} aria-pressed={i === ni} onClick={() => { setNi(i); setSel(null); }}>{x.nome}</button>)}
            {!vazia && casa.niveis.length < 6 && <button className="mais" title="Novo pavimento em cima" onClick={() => { const k = casa.niveis.length; aplicar(novoPavimento(casa)); setNi(k); setSel(null); }}><Icon name="plus" size={13} />Pavimento</button>}
            {casa.niveis.length > 1 && ni === casa.niveis.length - 1 && <button className="mais" title={`Tirar ${n.nome}`} aria-label={`Tirar ${n.nome}`} onClick={() => { aplicar({ ...casa, niveis: casa.niveis.slice(0, -1) }); setNi(ni - 1); setSel(null); say(`${n.nome} saiu. Ctrl+Z traz de volta.`); }}><Icon name="trash" size={13} />Tirar</button>}
            {comPlanta && <button className={`mais${cam ? ' on' : ''}`} aria-expanded={cam} onClick={() => setCam((v) => !v)}><Icon name="camadas" size={13} />Mostrar</button>}
            {comPlanta && cam && <div className="cs-camadas">{([['moveis', 'Móveis'], ['nomes', 'Nomes'], ['cotas', 'Cotas'], ['estrutura', 'Pilares e vigas'], ['telhado', 'Telhado'], ['abaixo', 'Pavimento de baixo']] as const).map(([k, t]) => <button key={k} className={`sp-tg${mostra[k] ? ' on' : ''}`} role="switch" aria-checked={!!mostra[k]} onClick={() => setMostra((m) => ({ ...m, [k]: !m[k] }))}><i />{t}</button>)}<button className={`sp-tg${mapa ? ' on' : ''}`} role="switch" aria-checked={mapa} onClick={() => setMapa((v) => !v)}><i />Mapa de custo</button></div>}
          </div>}
          {comeco && <Comeco doQuadro={quadro} onEscolha={comecar} />}
        </main>
        {!comeco && aba !== 'orcamento' && <aside className="cs-painel" aria-label="Custo e medidas">
          <button className="cs-puxa" aria-expanded={painel} onClick={() => setPainel((v) => !v)}><span>Total da obra</span><b>{money(casa, oV.total, 0)}</b>{diferenca}<Icon name="chev-d" size={15} /></button>
          <div className="cs-obra" aria-live="polite"><span>Total da obra</span><b>{money(casa, oV.total, 0)}</b>{diferenca}</div>
          <div className="cs-painel-c">
            {catalogo ? <Catalogo casa={casa} ferr={ferr} op={op} onOp={setOp} onPegar={pegar} /> : sel ? <PainelPeca casa={viva} id={sel} onCasa={aplicar} onApagar={apagar} onSel={escolher} onDuplicar={duplicar} onTelhadoTodo={(t) => { const a = acharPeca(casa, t.id); telhadoTodo(t, a?.ni); }} />
              : <PainelResumo casa={viva} ni={ni} onCasa={aplicar} onAviso={resolver} onEtapa={(e) => { setFoco(e); mudaAba('orcamento'); }} onOrcamento={() => mudaAba('orcamento')} onTelhadoTodo={(tipo) => telhadoTodo({ tipo })} />}
            {!sel && !catalogo && !vazia && <button className="btn sm cs-trocar" onClick={() => setComeco(true)}>Começar de outro modelo</button>}
          </div>
        </aside>}
      </div>
      {aba === 'orcamento' && dica && <div className="cs-aviso" role="status">{dicaDe(dica)}</div>}
    </motion.div>
  );
}
