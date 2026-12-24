/**
 * O painel do elemento escolhido (0.42). Primeiro as três ou quatro coisas que mais se mexem nele; o resto fica a um
 * clique, por assunto. As cores, os cantos e as sombras do projeto vêm antes dos valores livres.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Valores } from '../../data/telas/css';
import { abasDe, CANTOS, comAneis, DIRECOES, fundoDe, LADOS, lugarDoPainel, niveisDeSombra, NOME_PESO, organiza, quemE, rapidasDe, soSombra, temMedida, virarDegrade, type Aba, type Rapida } from '../../data/telas/gente';
import type { NaTela } from '../../data/telas/pagina';
import type { Sessao, Vista } from '../../data/telas/sessao';
import type { Paleta } from '../../data/telas/tema';
import { alfa, comAlfa, degradeCss, hex, lerDegrade, lerSombra, mesmoValor, num, px, sombraCss, type Camada } from '../../data/telas/valores';
import { Rotulo, Titulo } from '../Titulo';
import { Icon } from '../ui';
import type { IconName } from '../icons';
import { Cor, Escolha, Lados, Nota, Numero, type Por } from './Controles';

type P = { el: NaTela; css: Valores; paleta: Paleta | null; por: Por; /** Num assunto aberto cabe tudo; na primeira vista, só o principal. */ inteiro?: boolean };
const DENTRO = LADOS.map((l) => `padding-${l}`), FORA = LADOS.map((l) => `margin-${l}`), LINHAS = LADOS.map((l) => `border-${l}-width`), NOMES_LADO = ['Em cima', 'Na direita', 'Embaixo', 'Na esquerda'];
const um = (p: string, por: Por) => (x: number[], g: string, f: boolean) => por({ [p]: `${num(x[0])}px` }, g, f), cor = (p: string, por: Por) => (v: string, g?: string, f?: boolean) => por({ [p]: v }, g, f);

/* ---------- as linhas ---------- */
const Dentro = ({ css, por, inteiro }: P) => <Lados nome="Espaço por dentro" pares={['Espaço dos lados', 'Em cima e embaixo']} cada={inteiro ? 'Cada lado' : undefined} props={DENTRO} nomes={NOMES_LADO} css={css} por={por} passo={4} redondo={4} max={400} />;
const Vao = ({ css, por }: P) => <Numero nome="Vão entre os itens" l={['row-gap', 'column-gap'].map((p) => px(css[p]))} por={(x, g, f) => por({ 'row-gap': `${num(x[0])}px`, 'column-gap': `${num(x[1])}px` }, g, f)} passo={4} redondo={4} max={400} />;
const Cantos = ({ css, por, paleta, inteiro }: P) => {
  const l = CANTOS.map((c) => px(css[c])), prontos = [...new Set(paleta?.raios ?? [])].sort((a, b) => a - b).slice(0, 5), todos = (n: number) => por(Object.fromEntries(CANTOS.map((c) => [c, `${num(n)}px`])));
  return <><Lados nome="Cantos" cada={inteiro ? 'Cada canto' : undefined} props={CANTOS} nomes={['Cima, esq.', 'Cima, dir.', 'Baixo, dir.', 'Baixo, esq.']} css={css} por={por} passo={2} redondo={2} max={200} />{inteiro && prontos.length > 1 && <div className="tp-prontos" role="radiogroup" aria-label="Cantos do projeto">{prontos.map((n) => { const on = l.every((x) => Math.abs(x - n) < 0.6); return <button key={n} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => todos(n)} title={`Cantos de ${num(n)}`}><i style={{ borderTopLeftRadius: Math.min(12, n) }} />{num(n)}</button>; })}</div>}</>;
};
const Tamanho = ({ css, por }: P) => <Numero nome="Tamanho da letra" l={[px(css['font-size'])]} por={um('font-size', por)} min={6} max={200} />;
const Peso = ({ css, por }: P) => { const v = css['font-weight'] ?? '400'; return <label className="tp-l"><span className="tp-n">Peso da letra</span><select className="tp-sel" value={v} onChange={(e) => por({ 'font-weight': e.target.value })}>{!NOME_PESO.some(([x]) => x === v) && <option value={v}>{v}</option>}{NOME_PESO.map(([x, n]) => <option key={x} value={x}>{n}</option>)}</select></label>; };
const Letra = ({ el, css, por, paleta }: P) => <Cor nome={quemE(el).tipo === 'icone' ? 'Cor do ícone' : 'Cor da letra'} valor={css.color} paleta={paleta} por={cor('color', por)} />;
const Medida = ({ el, css, por }: P) => !temMedida(el) ? <Nota>Largura e altura não valem para um texto no meio da linha. Escolha o que está em volta dele.</Nota> : (
  <>
    <Numero nome="Largura" l={[Math.round(px(css.width))]} por={um('width', por)} passo={4} redondo={4} /><Numero nome="Altura" l={[Math.round(px(css.height))]} por={um('height', por)} passo={4} redondo={4} />
    <div className="tp-prontos"><button type="button" onClick={() => por({ width: 'fit-content', height: 'auto' })}>Do tamanho do conteúdo</button><button type="button" onClick={() => por({ width: '100%' })}>Toda a largura</button></div>
  </>
);
function Fundo({ css, paleta, por, inteiro }: P) {
  const f = fundoDe(css), d = lerDegrade(css['background-image']), liso = (v: string, g?: string, fim?: boolean) => por({ 'background-color': v, ...(f === 'degrade' ? { 'background-image': 'none' } : {}) }, g, fim);
  if (f === 'outro') return <Nota>O fundo é uma imagem ou um desenho especial. Peça a mudança à IA.</Nota>;
  if (!inteiro && f === 'liso') return <Cor nome="Cor do fundo" valor={css['background-color']} paleta={paleta} por={liso} sem="Sem fundo" />;
  return (
    <>
      <Escolha nome="Fundo" valor={f} opcoes={[{ v: 'liso', t: 'Liso' }, { v: 'degrade', t: 'Degradê' }]} por={(v) => { if (v === f) return; if (v === 'liso') por({ 'background-image': 'none', ...(alfa(hex(css['background-color'])) < 0.05 && d ? { 'background-color': d.cores[0].cor } : {}) }); else por({ 'background-image': virarDegrade(css, paleta?.cores.find((c) => !/^#(..)\1\1$/.test(c.valor))?.valor ?? '') }); }} />
      {f === 'liso' ? <Cor nome="Cor do fundo" valor={css['background-color']} paleta={paleta} por={liso} sem="Sem fundo" /> : d && <>
        {d.cores.map((c, i) => <Cor key={i} nome={i === 0 ? 'Começa em' : i === d.cores.length - 1 ? 'Termina em' : 'No meio'} valor={c.cor} paleta={paleta} por={(v, g, fim) => por({ 'background-image': degradeCss({ ...d, cores: d.cores.map((x, k) => (k === i ? { ...x, cor: v } : x)) }) }, g, fim)} />)}
        <div className="tp-l" role="radiogroup" aria-label="Direção do degradê"><span className="tp-n">Direção</span><span className="tp-setas">{DIRECOES.map(([v, t, g]) => <button key={v} type="button" role="radio" aria-checked={d.para === v} aria-label={t} title={t} className={d.para === v ? 'on' : ''} onClick={() => por({ 'background-image': degradeCss({ ...d, para: v }) })}><Icon name="arrow" size={12} style={{ transform: `rotate(${g + 45}deg)` }} /></button>)}</span></div>
      </>}
    </>
  );
}
function Sombra({ css, paleta, por, inteiro }: P) {
  const agora = soSombra(css['box-shadow']), prontos = niveisDeSombra(paleta?.tema?.sombras), minhas = (paleta?.sombras ?? []).filter((x) => !prontos.some((n) => mesmoValor('box-shadow', n.valor, x.valor))), esta = sombraCss(agora), [abre, setAbre] = useState(false);
  const trocar = (l: Camada[], g?: string, f?: boolean) => por({ 'box-shadow': comAneis(l, css['box-shadow']) }, g, f), a = agora[0] ?? { x: 0, y: 4, borrao: 12, abre: 0, cor: '#00000026', dentro: false }, uma = (m: Partial<Camada>, g?: string, f?: boolean) => trocar([{ ...a, ...m }, ...agora.slice(1)], g, f), forca = Math.round(alfa(a.cor) * 100);
  const opcao = (n: string, v: string) => { const on = mesmoValor('box-shadow', esta, v); return <button key={v} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => trocar(lerSombra(v))}><i style={{ boxShadow: v }} />{n}</button>; };
  return (
    <>
      {!inteiro && <span className="tp-n">Sombra</span>}
      <div className="tp-sombras" role="radiogroup" aria-label="Sombra">{prontos.map((n) => opcao(n.nome, n.valor))}</div>
      {inteiro && minhas.length > 0 && <><Rotulo icone="star">Do seu projeto</Rotulo><div className="tp-sombras" role="radiogroup" aria-label="Sombras do seu projeto">{minhas.slice(0, 5).map((x, i) => opcao(x.nome || `Sombra ${i + 1}`, x.valor))}</div></>}
      {inteiro && <button type="button" className="tp-mais" aria-expanded={abre} onClick={() => setAbre(!abre)}>Ajuste fino<Icon name={abre ? 'chevron-down' : 'chevron-right'} size={12} /></button>}
      {inteiro && abre && <>
        <Numero nome="Para baixo" l={[a.y]} por={(x, g, f) => uma({ y: x[0] }, g, f)} min={-80} max={80} /><Numero nome="Para o lado" l={[a.x]} por={(x, g, f) => uma({ x: x[0] }, g, f)} min={-80} max={80} />
        <Numero nome="Desfoque" l={[a.borrao]} por={(x, g, f) => uma({ borrao: x[0] }, g, f)} passo={2} max={160} /><Numero nome="Tamanho" l={[a.abre]} por={(x, g, f) => uma({ abre: x[0] }, g, f)} min={-60} max={60} />
        <Cor nome="Cor da sombra" valor={a.cor.slice(0, 7)} paleta={paleta} por={(v, g, f) => uma({ cor: comAlfa(v, forca / 100) }, g, f)} /><Numero nome="Força" l={[forca]} por={(x, g, f) => uma({ cor: comAlfa(a.cor, x[0] / 100) }, g, f)} passo={5} redondo={5} min={5} max={100} un="%" />
      </>}
    </>
  );
}
function Texto(p: P) {
  const { css, por } = p, tam = px(css['font-size']) || 16, lh = css['line-height'], linha = !lh || lh === 'normal' ? 1.2 : /px$/.test(lh) ? Math.round((px(lh) / tam) * 100) / 100 : Number(lh), al = (css['text-align'] ?? 'left').replace('start', 'left').replace('end', 'right');
  return <><Tamanho {...p} /><Peso {...p} /><Escolha nome="Alinhar o texto" valor={al} opcoes={[{ v: 'left', t: 'À esquerda', i: 'align-l' }, { v: 'center', t: 'No meio', i: 'align-ch' }, { v: 'right', t: 'À direita', i: 'align-r' }]} por={(v) => por({ 'text-align': v })} />
    <Numero nome="Altura da linha" l={[linha]} por={(x, g, f) => por({ 'line-height': num(x[0]) }, g, f)} passo={0.1} redondo={0.1} min={0.8} max={4} /><Numero nome="Espaço entre letras" l={[px(css['letter-spacing'])]} por={um('letter-spacing', por)} passo={0.25} min={-5} max={40} /><Letra {...p} /></>;
}
function Borda(p: P) {
  const { css, por, paleta } = p, l = LINHAS.map((x) => px(css[x])), tem = l.some((x) => x > 0) && css['border-style'] !== 'none';
  // uma borda que ainda não existe nasce lisa: só a grossura não apareceria. Isso é decidido no começo do gesto, porque no meio dele a prévia já pôs a borda na tela
  const nasce = useRef(''), mais = (v: Valores, g = ''): Valores => { const sem = css['border-style'] === 'none' || !css['border-style']; if (!g) return sem ? { ...v, 'border-style': 'solid' } : v; if (sem) nasce.current = g; return nasce.current === g ? { ...v, 'border-style': 'solid' } : v; };
  return <><Cantos {...p} /><Lados nome="Grossura da borda" cada="Cada lado" props={LINHAS} nomes={NOMES_LADO} css={css['border-style'] === 'none' ? {} : css} por={(v, g, f) => por(mais(v, g), g, f)} max={40} />
    {tem && <><Cor nome="Cor da borda" valor={css['border-color']} paleta={paleta} por={cor('border-color', por)} /><Escolha nome="Jeito" valor={css['border-style']} opcoes={[{ v: 'solid', t: 'Lisa' }, { v: 'dashed', t: 'Tracejada' }, { v: 'dotted', t: 'Pontos' }]} por={(v) => por({ 'border-style': v })} /></>}</>;
}
type Op = { v: string; t: string; i: IconName };
function Alinhar(p: P) {
  const { css, por } = p, grade = organiza(css) === 'grid', col = /column/.test(css['flex-direction'] ?? ''), a = grade ? 'start' : 'flex-start', z = grade ? 'end' : 'flex-end';
  const lado: Op[] = [{ v: a, t: 'Na esquerda', i: 'align-l' }, { v: 'center', t: 'No meio', i: 'align-ch' }, { v: z, t: 'Na direita', i: 'align-r' }], alto: Op[] = [{ v: a, t: 'Em cima', i: 'align-t' }, { v: 'center', t: 'No meio', i: 'align-cv' }, { v: z, t: 'Embaixo', i: 'align-b' }], cheio: Op = { v: 'stretch', t: 'Esticar para preencher', i: 'expand' }, longe: Op = { v: 'space-between', t: 'Espalhar', i: col ? 'dist-v' : 'dist-h' };
  const agora = (q: string, l: Op[]) => l.find((o) => mesmoValor(q, css[q], o.v))?.v ?? (/^(normal|)$/.test(css[q] ?? '') ? (q === 'justify-content' ? a : 'stretch') : ''), linha = (nome: string, q: string, l: Op[]) => <Escolha nome={nome} valor={agora(q, l)} opcoes={l} por={(v) => por({ [q]: v })} />;
  if (grade) return <>{linha('De lado a lado', 'justify-items', [...lado, cheio])}{linha('De cima a baixo', 'align-items', [...alto, cheio])}<Vao {...p} /></>;
  return <><Escolha nome="Os itens ficam" valor={col ? 'column' : 'row'} opcoes={[{ v: 'row', t: 'Lado a lado' }, { v: 'column', t: 'Empilhados' }]} por={(v) => por({ 'flex-direction': v })} />
    {col ? linha('De lado a lado', 'align-items', [...lado, cheio]) : linha('De lado a lado', 'justify-content', [...lado, longe])}{col ? linha('De cima a baixo', 'justify-content', [...alto, longe]) : linha('De cima a baixo', 'align-items', [...alto, cheio])}<Vao {...p} /></>;
}
const Medidas = (p: P) => <><Medida {...p} /><Dentro {...p} /><Lados nome="Espaço por fora" cada="Cada lado" props={FORA} nomes={NOMES_LADO} css={p.css} por={p.por} solto={FORA.filter((m) => p.el.manda[m]?.auto)} passo={4} redondo={4} min={-200} max={400} />{organiza(p.css) && p.el.filhos > 1 && <Vao {...p} />}</>;
const Cores = (p: P) => <><Fundo {...p} /><Letra {...p} /><Numero nome="Opacidade" l={[Math.round(Number(p.css.opacity ?? 1) * 100)]} por={(x, g, f) => p.por({ opacity: num(x[0] / 100) }, g, f)} passo={5} redondo={5} max={100} un="%" /></>;

const RAPIDAS: Record<Rapida, (p: P) => React.ReactNode> = { dentro: Dentro, vao: Vao, cantos: Cantos, fundo: Fundo, letra: Letra, tamanho: Tamanho, peso: Peso, medida: Medida, sombra: Sombra };
const ABAS: Record<Aba, { t: string; i: IconName; C: (p: P) => React.ReactNode }> = { medidas: { t: 'Medidas', i: 'frame', C: Medidas }, cores: { t: 'Cores', i: 'palette', C: Cores }, texto: { t: 'Texto', i: 'text', C: Texto }, borda: { t: 'Borda', i: 'shape', C: Borda }, sombra: { t: 'Sombra', i: 'front', C: Sombra }, alinhar: { t: 'Alinhar', i: 'align-cv', C: Alinhar } };

type Props = { s: Sessao; v: Vista; /** O tamanho da página reduzida e onde ela fica na área. */ area: { w: number; h: number }; folha: { x: number; y: number; e: number }; aba: Aba | null; aoAbrir: (a: Aba | null) => void; pedindo: boolean; aoPedir: (sim: boolean) => void; mandar: (texto: string) => void };
export function Painel({ s, v, area, folha, aba, aoAbrir, pedindo, aoPedir, mandar }: Props) {
  const el = v.el!, quem = quemE(el), abas = abasDe(el), aberta = aba && abas.includes(aba) ? aba : null, p: P = { el, css: v.css, paleta: v.paleta, por: (x, g, f) => s.mudar(x, g, f) };
  const caixa = useRef<HTMLElement>(null), [tam, setTam] = useState({ w: 312, h: 300 }), [lugar, setLugar] = useState<{ x: number; y: number } | null>(null), dentro = useRef(false), preso = useRef<{ x: number; y: number } | null>(null), espera = useRef(0), visto = useRef(-1), devendo = useRef<(() => void) | null>(null), [texto, setTexto] = useState('');
  useLayoutEffect(() => { const e = caixa.current!, mede = () => setTam((t) => (t.w === e.offsetWidth && t.h === e.offsetHeight ? t : { w: e.offsetWidth, h: e.offsetHeight })); mede(); const o = new ResizeObserver(mede); o.observe(e); return () => { o.disconnect(); window.clearTimeout(espera.current); }; }, []);
  const c = el.caixa, x0 = folha.x + c.x * folha.e, y0 = folha.y + c.y * folha.e, w = c.w * folha.e, h = c.h * folha.e, cabe = (q: { x: number; y: number }) => ({ x: Math.max(8, Math.min(area.w - tam.w - 8, q.x)), y: Math.max(8, Math.min(area.h - tam.h - 8, q.y)) });
  /** Fica onde está, a não ser que não caiba: aí anda só o que falta para caber. */
  const ajusta = (l: { x: number; y: number } | null) => { if (!l) return l; const n = cabe(l); return n.x === l.x && n.y === l.y ? l : n; };
  // perto do elemento, e parado enquanto a pessoa mexe: ninguém acerta um botão que foge
  useLayoutEffect(() => {
    window.clearTimeout(espera.current); const novo = visto.current !== el.n, por = () => { devendo.current = null; visto.current = el.n; setLugar(preso.current ? cabe(preso.current) : lugarDoPainel({ x: x0, y: y0, w, h }, area, tam)); };
    // com o mouse em cima, o painel fica devendo a mudança de lugar. Ele paga quando o mouse sair, e só se estiver tampando o elemento (que pode ter crescido por baixo)
    if (novo) por(); else { devendo.current = por; if (dentro.current || v.mexendo) setLugar(ajusta); else espera.current = window.setTimeout(por, 160); }
    // a posição só depende de onde o elemento está, do espaço e do tamanho do painel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [el.n, x0, y0, w, h, area.w, area.h, tam.w, tam.h, v.mexendo]);
  useEffect(() => { setTexto(''); }, [el.n]);
  const mover = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button || (e.target as HTMLElement).closest('button') || !lugar) return; const alvo = e.currentTarget, a = lugar, sx = e.clientX, sy = e.clientY; alvo.setPointerCapture(e.pointerId);
    const anda = (m: PointerEvent) => { preso.current = cabe({ x: a.x + m.clientX - sx, y: a.y + m.clientY - sy }); setLugar(preso.current); }, solta = () => { alvo.removeEventListener('pointermove', anda); alvo.removeEventListener('pointerup', solta); alvo.removeEventListener('pointercancel', solta); };
    alvo.addEventListener('pointermove', anda); alvo.addEventListener('pointerup', solta); alvo.addEventListener('pointercancel', solta);
  };
  const pai = el.trilha[el.trilha.length - 2], temPai = !!pai && !/^(body|html)$/.test(pai.tag), C = aberta ? ABAS[aberta].C : null;
  const enviar = () => { if (texto.trim()) { mandar(texto.trim()); setTexto(''); aoPedir(false); } };
  return (
    <section ref={caixa} className={`tp float${v.puxando ? ' longe' : ''}`} aria-label={`Ajustes: ${quem.nome}`} style={{ maxHeight: Math.max(180, area.h - 16), transform: `translate(${Math.round(lugar?.x ?? -999)}px, ${Math.round(lugar?.y ?? 0)}px)` }}
      onPointerEnter={() => { dentro.current = true; window.clearTimeout(espera.current); setLugar(ajusta); }} onPointerLeave={() => { dentro.current = false; const por = devendo.current, tampa = !!lugar && lugar.x < x0 + w && x0 < lugar.x + tam.w && lugar.y < y0 + h && y0 < lugar.y + tam.h; if (por && tampa && !v.mexendo) { window.clearTimeout(espera.current); espera.current = window.setTimeout(por, 160); } }}>
      <header className="tp-hd" onPointerDown={mover} onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('button')) { preso.current = null; visto.current = -1; setLugar(lugarDoPainel({ x: x0, y: y0, w, h }, area, tam)); } }}>
        <Titulo n={3} tom="ia" icone="target" lado={<>{temPai && <button type="button" className="tp-pai" onClick={() => s.escolherPai(1)} title="Escolher o que está em volta desta parte"><Icon name="group" size={13} />Em volta</button>}<button type="button" className="tp-x" onClick={() => s.soltar()} aria-label="Fechar os ajustes" title="Fechar (Esc)"><Icon name="x" size={14} /></button></>}>{quem.nome}</Titulo>
      </header>
      <nav className="tp-abas" role="tablist" aria-label="O que ajustar">{[null, ...abas].map((a) => <button key={a ?? 'basico'} type="button" role="tab" aria-selected={a === aberta} className={a === aberta ? 'on' : ''} onClick={() => aoAbrir(a)}><Icon name={a ? ABAS[a].i : 'star'} size={16} />{a ? ABAS[a].t : 'Básico'}</button>)}</nav>
      <div className="tp-corpo nowheel" key={`${el.n}:${aberta ?? ''}`}>{C ? <C {...p} inteiro /> : rapidasDe(el).map((r) => { const R = RAPIDAS[r]; return <R key={r} {...p} />; })}</div>
      {pedindo ? (
        <form className="tp-pedido" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
          <textarea autoFocus rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="O que a IA deve fazer aqui" placeholder="Ex.: troque por um botão com ícone de carrinho." onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); aoPedir(false); } }} />
          <div><button type="button" className="btn sm" onClick={() => aoPedir(false)}>Cancelar</button><button className="btn p sm" disabled={!texto.trim()}><Icon name="spark" size={13} />Mandar para a IA</button></div>
        </form>
      ) : (
        <footer className="tp-ft">{el.textos.length > 0 && <button type="button" className="btn sm" disabled={v.achando} onClick={() => s.escrever()}><Icon name="text" size={14} />Trocar o texto</button>}<button type="button" className="btn sm" onClick={() => aoPedir(true)}><Icon name="spark" size={14} />Pedir à IA</button></footer>
      )}
    </section>
  );
}
