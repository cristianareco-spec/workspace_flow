/**
 * As peças do painel do Editor de telas (0.42): número, cor e escolha. Cada gesto (segurar o +, arrastar o nome, girar a
 * cor) é uma mudança só, então um "desfazer" volta o gesto inteiro.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Valores } from '../../data/telas/css';
import { dizTodos, lerNumero, somarTodos } from '../../data/telas/gente';
import type { Amostra, Paleta } from '../../data/telas/tema';
import { alfa, hex, mesmoValor, num, px } from '../../data/telas/valores';
import { Rotulo } from '../Titulo';
import { Icon } from '../ui';
import type { IconName } from '../icons';

export type Por = (valores: Valores, gesto?: string, fim?: boolean) => void;
let conta = 0; const novoGesto = () => `k${++conta}`;
/** Sair do campo devolve o teclado à tela: as setas voltam a mexer no elemento. */
const largar = (x: HTMLElement) => { const c = x.closest<HTMLElement>('.tl'); if (c) c.focus({ preventScroll: true }); else x.blur(); };
const cabe = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(n * 100) / 100));

type PNumero = { nome: string; l: number[]; por: (l: number[], gesto: string, fim: boolean) => void; passo?: number; /** O primeiro passo cai na conta certa: 14 vira 16. */ redondo?: number; min?: number; max?: number; un?: string; /** Sem o nome escrito: ele já está em cima. */ mudo?: boolean; /** No lugar do número, enquanto a pessoa não mexe. */ em?: string };
/** Um número com − e +. Segurar repete, escrever também vale, e arrastar o nome para os lados corre o valor. */
export function Numero({ nome, l, por, passo = 1, redondo = 0, min = 0, max = 4000, un = '', mudo, em }: PNumero) {
  const [pedido, setPedido] = useState<number[] | null>(null), [texto, setTexto] = useState<string | null>(null), g = useRef(''), ult = useRef(l), relogio = useRef(0), volta = useRef(0), cara = l.join(), agora = pedido ?? l;
  // o número da tela chega um instante depois do pedido: até lá vale o que a pessoa pediu
  useEffect(() => { if (!g.current) setPedido(null); }, [cara]); useEffect(() => () => { window.clearTimeout(relogio.current); window.clearTimeout(volta.current); }, []);
  const dar = (x: number[], fim: boolean) => { g.current ||= novoGesto(); ult.current = x; setPedido(x); por(x, g.current, fim); window.clearTimeout(volta.current); if (fim) { g.current = ''; volta.current = window.setTimeout(() => setPedido(null), 500); } };
  const mais = (x: number[], sinal: number, p = passo, r = redondo) => somarTodos(x, sinal * p, min, max, r);
  const segurar = (sinal: number) => (e: React.PointerEvent<HTMLButtonElement>) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); let x = agora; const anda = () => { x = mais(x, sinal); dar(x, false); }; anda(); relogio.current = window.setTimeout(() => { relogio.current = window.setInterval(anda, 75); }, 360); };
  const soltar = () => { window.clearTimeout(relogio.current); if (g.current) dar(ult.current, true); };
  const botao = (sinal: number, n: string, t: string) => <button type="button" aria-label={`${n}: ${nome}`} onPointerDown={segurar(sinal)} onPointerUp={soltar} onPointerCancel={soltar} onLostPointerCapture={soltar} onClick={(e) => { if (!e.detail) dar(mais(agora, sinal), true); }}>{t}</button>;
  const arrastar = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button) return; const el = e.currentTarget, x0 = e.clientX, base = agora, por1 = passo < 1 ? 6 : 2; let mexeu = false; el.setPointerCapture(e.pointerId);
    const anda = (m: PointerEvent) => { const d = Math.trunc((m.clientX - x0) / por1) * Math.min(1, passo); if (!d && !mexeu) return; mexeu = true; dar(base.map((n) => cabe(n + d, min, max)), false); };
    const solta = () => { el.removeEventListener('pointermove', anda); el.removeEventListener('pointerup', solta); el.removeEventListener('pointercancel', solta); if (mexeu) dar(ult.current, true); };
    el.addEventListener('pointermove', anda); el.addEventListener('pointerup', solta); el.addEventListener('pointercancel', solta);
  };
  const aceitar = () => { const n = texto === null ? null : lerNumero(texto); setTexto(null); if (n !== null && dizTodos(agora) !== dizTodos([n])) dar(agora.map(() => cabe(n, min, max)), true); };
  const visto = em !== undefined && !pedido ? em : `${dizTodos(agora)}${un}`;
  return (
    <div className="tp-l" role="group" aria-label={nome}>
      {!mudo && <span className="tp-n corre" onPointerDown={arrastar} title="Arraste para os lados para mudar o valor">{nome}</span>}
      <span className="tp-num">{botao(-1, 'Diminuir', '−')}
        <input aria-label={nome} inputMode="decimal" value={texto ?? visto} size={5} onFocus={(e) => { setTexto(em !== undefined && !pedido ? '' : dizTodos(agora)); const x = e.currentTarget; requestAnimationFrame(() => x.select()); }} onChange={(e) => setTexto(e.target.value)} onBlur={aceitar}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); largar(e.currentTarget); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setTexto(null); const x = e.currentTarget; requestAnimationFrame(() => largar(x)); }
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const x = mais(agora, e.key === 'ArrowUp' ? 1 : -1, e.shiftKey ? 8 : Math.min(1, passo), 0); setTexto(dizTodos(x)); dar(x, false); window.clearTimeout(relogio.current); relogio.current = window.setTimeout(soltar, 450); }
          }} />
        {botao(1, 'Aumentar', '+')}</span>
    </div>
  );
}

const emPx = (props: readonly string[], x: number[]): Valores => Object.fromEntries(props.map((p, i) => [p, `${num(x[i])}px`]));
/**
 * Os quatro lados de uma vez, ou cada um. Um botão costuma ter um espaço dos lados e outro em cima e embaixo: com `pares`
 * são dois números, e não "8 a 16". Uma margem automática centraliza, então ela fica de fora do "de uma vez".
 */
export function Lados({ nome, cada, pares, props, nomes, css, por, solto = [], ...n }: Omit<PNumero, 'l' | 'por'> & { /** O nome do botão que abre um por um. Sem ele, só o número de todos. */ cada?: string; pares?: [string, string]; props: readonly string[]; nomes: string[]; css: Valores; por: Por; solto?: string[] }) {
  const v = props.map((p) => px(css[p])), juntos = props.filter((p) => !solto.includes(p)), todos = juntos.length ? juntos : props;
  // o jeito de mostrar é decidido quando a pessoa escolhe o elemento, e não muda com o dedo no "+"
  const [par] = useState(!!pares && !solto.length && v[0] === v[2] && v[1] === v[3] && v[0] !== v[1]), [abre, setAbre] = useState(!par && !!cada && new Set(todos.map((p) => css[p])).size > 1);
  const linha = (t: string, l: readonly string[]) => <Numero key={t} nome={t} l={l.map((p) => px(css[p]))} por={(x, g, f) => por(emPx(l, x), g, f)} {...n} />;
  return (
    <>
      {par && pares ? <>{linha(pares[0], [props[1], props[3]])}{linha(pares[1], [props[0], props[2]])}</> : linha(nome, todos)}
      {cada && <button type="button" className="tp-mais" aria-expanded={abre} onClick={() => setAbre(!abre)}>{cada}<Icon name={abre ? 'chevron-down' : 'chevron-right'} size={12} /></button>}
      {cada && abre && <div className="tp-dois">{props.map((p, i) => <Numero key={p} nome={nomes[i]} l={[v[i]]} em={solto.includes(p) ? 'auto' : undefined} por={(x, g, f) => por(emPx([p], x), g, f)} {...n} />)}</div>}
    </>
  );
}

/** Poucas opções lado a lado. */
export function Escolha({ nome, valor, opcoes, por, mudo }: { nome: string; valor: string; opcoes: { v: string; t: string; i?: IconName }[]; por: (v: string) => void; mudo?: boolean }) {
  return <div className="tp-l" role="radiogroup" aria-label={nome}>{!mudo && <span className="tp-n">{nome}</span>}<span className="seg">{opcoes.map((o) => <button key={o.v} type="button" role="radio" aria-checked={o.v === valor} className={o.v === valor ? 'on' : ''} aria-label={o.t} title={o.i ? o.t : undefined} onClick={() => por(o.v)}>{o.i ? <Icon name={o.i} size={15} /> : o.t}</button>)}</span></div>;
}

const chamar = (a: Amostra) => a.nome.replace(/^var\(--(.*)\)$/, '$1').replace(/-/g, ' ') || a.valor;
function Bolinha({ a, on, por, mini }: { a: Amostra; on: boolean; por: (v: string) => void; mini?: boolean }) { return <button type="button" role="radio" aria-checked={on} aria-label={`Cor ${chamar(a)}`} title={a.nome ? `${chamar(a)}  ${a.valor}` : a.valor} className={`tp-cor${on ? ' on' : ''}${mini ? ' mini' : ''}`} style={{ background: a.valor }} onClick={() => por(a.valor)} />; }
/** Uma cor: as mais usadas do projeto à mão, e a um clique todas as dele e uma livre. */
export function Cor({ nome, valor, paleta, por, sem }: { nome: string; valor: string; paleta: Paleta | null; por: (v: string, gesto?: string, fim?: boolean) => void; /** O nome de "nenhuma", quando dá para tirar a cor. */ sem?: string }) {
  const [abre, setAbre] = useState(false), [escrito, setEscrito] = useState<string | null>(null), g = useRef(''), relogio = useRef(0), h = hex(valor), nada = !h || alfa(h) < 0.02, cheia = nada ? '#ffffff' : h.slice(0, 7), lista = paleta?.cores ?? [], e = (a: Amostra) => !nada && mesmoValor('color', a.valor, h);
  useEffect(() => () => window.clearTimeout(relogio.current), []);
  const base = lista.slice(0, 4), fora = !nada && !base.some(e), atual: Amostra = lista.find(e) ?? { nome: '', valor: h };
  // girar a cor no seletor manda um valor atrás do outro: tudo isso é um gesto só
  const girar = (v: string) => { g.current ||= novoGesto(); const x = g.current; por(v, x, false); window.clearTimeout(relogio.current); relogio.current = window.setTimeout(() => { g.current = ''; por(v, x, true); }, 450); };
  const aceitar = () => { const c = hex(/^[\da-f]{3,8}$/i.test(escrito?.trim() ?? '') ? `#${escrito!.trim()}` : escrito ?? ''); setEscrito(null); if (c && c !== h) por(c); };
  return (
    <div className="tp-corl">
      <div className="tp-l" role="radiogroup" aria-label={nome}>
        <span className="tp-n">{nome}</span>
        <span className="tp-cores">{fora && <Bolinha a={atual} on por={() => undefined} />}{base.map((a) => <Bolinha key={a.valor} a={a} on={e(a)} por={por} />)}
          <button type="button" className="tp-abre" aria-expanded={abre} aria-label={`Mais cores: ${nome}`} title="Mais cores" onClick={() => setAbre(!abre)}><Icon name={abre ? 'chevron-down' : 'palette'} size={14} /></button></span>
      </div>
      {abre && (
        <div className="tp-paleta">
          {lista.length > 0 && <><Rotulo icone="star">Do seu projeto</Rotulo><div className="tp-grade" role="radiogroup" aria-label={`${nome}: do seu projeto`}>{lista.map((a) => <Bolinha key={a.valor} a={a} on={e(a)} por={por} />)}</div></>}
          {!!paleta?.familias.length && <><Rotulo icone="palette">Outras que combinam com ele</Rotulo><div className="tp-fam nowheel" role="radiogroup" aria-label={`${nome}: outras`}>{paleta.familias.map((f) => <span key={f.nome}>{f.cores.map((a) => <Bolinha key={a.nome} a={a} on={e(a)} por={por} mini />)}</span>)}</div></>}
          <div className="tp-livre">
            <label className="tp-pega" style={{ background: nada ? undefined : cheia }} title="Escolher outra cor"><input type="color" aria-label={`${nome}: outra cor`} value={cheia} onChange={(x) => girar(x.target.value)} /></label>
            <input className="tp-hex" aria-label={`${nome}: código da cor`} value={escrito ?? (nada ? '' : h)} placeholder="#ff5a36" spellCheck={false} onFocus={(x) => { setEscrito(nada ? '' : h); x.currentTarget.select(); }} onChange={(x) => setEscrito(x.target.value)} onBlur={aceitar} onKeyDown={(x) => { if (x.key === 'Enter') { x.preventDefault(); largar(x.currentTarget); } if (x.key === 'Escape') { x.preventDefault(); x.stopPropagation(); const i = x.currentTarget; setEscrito(null); requestAnimationFrame(() => largar(i)); } }} />
            {sem && <button type="button" className="btn sm" disabled={nada} onClick={() => por('#00000000')}>{sem}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
export const Nota = ({ children }: { children: ReactNode }) => <p className="tp-nota">{children}</p>;
