/**
 * O código ao lado da tela (0.42), só para ler: a linha que sai em cima da que entra, com o pedaço exato que mudou, e
 * embaixo onde a mudança vale. O fio que vem da tela chega no `[data-fio]`.
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { highlightTree, tagHighlighter, tags as t } from '@lezer/highlight';
import { analisar } from '../../data/telas/codigo';
import { dobrar, type Dobra, type LinhaCodigo } from '../../data/telas/linhas';
import type { Arquivo, Vista } from '../../data/telas/sessao';
import { Carregando } from '../MarcaMotion';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';
import type { IconName } from '../icons';
import { useQuieto } from '../useQuieto';

const CORES = tagHighlighter([
  { tag: [t.keyword, t.modifier, t.self, t.null, t.bool, t.atom], class: 'k' }, { tag: [t.string, t.special(t.string), t.attributeValue, t.regexp, t.url, t.color], class: 's' }, { tag: [t.tagName, t.standard(t.tagName)], class: 't' },
  { tag: [t.attributeName, t.propertyName, t.className, t.labelName], class: 'a' }, { tag: [t.function(t.variableName), t.function(t.definition(t.variableName)), t.definition(t.function(t.variableName)), t.typeName], class: 'f' }, { tag: [t.number, t.unit], class: 'n' }, { tag: [t.comment, t.meta], class: 'c' }, { tag: [t.punctuation, t.operator, t.angleBracket], class: 'p' },
]);
type Cor = { de: number; ate: number; c: string };
/** As cores de cada linha. O texto antigo não muda enquanto a pessoa mexe, então vale guardar as últimas leituras. */
const guardadas = new Map<string, Cor[][]>();
function coresDe(texto: string, arquivo: string): Cor[][] {
  const k = `${arquivo}\n${texto}`, ja = guardadas.get(k); if (ja) { guardadas.delete(k); guardadas.set(k, ja); return ja; }
  const out: Cor[][] = [[]], cortes = [0]; for (let i = texto.indexOf('\n'); i >= 0; i = texto.indexOf('\n', i + 1)) { cortes.push(i + 1); out.push([]); }
  const a = texto.length < 300_000 ? analisar(texto, arquivo) : null; let l = 0;
  if (a) highlightTree(a.arvore, CORES, (de, ate, c) => {
    while (l + 1 < cortes.length && cortes[l + 1] <= de) l++;
    for (let i = l; i < cortes.length && cortes[i] < ate; i++) { const fim = (cortes[i + 1] ?? texto.length + 1) - 1, x = Math.max(de, cortes[i]) - cortes[i], y = Math.min(ate, fim) - cortes[i]; if (y > x) out[i].push({ de: x, ate: y, c }); }
  });
  guardadas.set(k, out); if (guardadas.size > 6) guardadas.delete(guardadas.keys().next().value!); return out;
}
/** Enquanto a pessoa puxa chegam dezenas de versões por segundo: aqui bastam umas quinze. */
function useDevagar<T>(valor: T, ms: number): T {
  const [x, setX] = useState(valor), ult = useRef(0);
  useEffect(() => { const h = window.setTimeout(() => { ult.current = performance.now(); setX(valor); }, Math.max(0, ult.current + ms - performance.now())); return () => window.clearTimeout(h); }, [valor, ms]);
  return x;
}

const ALTURA = 20;
type Fila = Dobra & { l: LinhaCodigo; cores: Cor[]; primeira: boolean };
function Pedacos({ f }: { f: Fila }) {
  const { l, de, ate, cores } = f, cortes = new Set([de, ate]); for (const x of [...cores, ...l.marcas]) for (const p of [x.de, x.ate]) if (p > de && p < ate) cortes.add(p);
  const p = [...cortes].sort((a, b) => a - b), out: ReactNode[] = []; let marca: ReactNode[] | null = null;
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i], x = l.texto.slice(a, p[i + 1]), c = cores.find((y) => y.de <= a && y.ate > a)?.c, no = c ? <span key={a} className={`tk-${c}`}>{x}</span> : x, m = l.marcas.some((y) => y.de <= a && y.ate > a);
    if (m) { if (!marca) out.push(<mark key={`m${a}`}>{(marca = [])}</mark>); marca.push(no); } else { marca = null; out.push(no); }
  }
  return <>{out}</>;
}
/** As linhas do arquivo. Só as que aparecem existem na página, então um arquivo grande abre na hora. */
const Linhas = memo(function Linhas({ a, quieto }: { a: Arquivo; quieto: boolean }) {
  const caixa = useRef<HTMLDivElement>(null), regua = useRef<HTMLElement>(null), [tela, setTela] = useState({ topo: 0, alt: 400, col: 60 });
  useLayoutEffect(() => {
    const e = caixa.current!, mede = () => { const letra = (regua.current?.getBoundingClientRect().width ?? 288) / 40 / (e.getBoundingClientRect().width / (e.offsetWidth || 1) || 1); setTela((x) => { const n = { topo: e.scrollTop, alt: e.clientHeight, col: Math.max(16, Math.floor((e.clientWidth - 58) / letra)) }; return n.topo === x.topo && n.alt === x.alt && n.col === x.col ? x : n; }); };
    mede(); const o = new ResizeObserver(mede); o.observe(e); e.addEventListener('scroll', mede, { passive: true }); void document.fonts?.ready.then(mede); return () => { o.disconnect(); e.removeEventListener('scroll', mede); };
  }, []);
  const filas = useMemo(() => {
    const juntar = (sem: string) => a.linhas.filter((l) => l.jeito !== sem), novas = juntar('sai'), velhas = a.mudou ? juntar('entra') : [], cn = coresDe(novas.map((l) => l.texto).join('\n'), a.arquivo), cv = a.mudou ? coresDe(velhas.map((l) => l.texto).join('\n'), a.arquivo) : [];
    let n = 0, v = 0; return a.linhas.flatMap((l): Fila[] => { const cores = (l.jeito === 'sai' ? cv[v] : cn[n]) ?? []; if (l.jeito !== 'entra') v++; if (l.jeito !== 'sai') n++; return dobrar(l.texto, tela.col).map((d, i) => ({ ...d, l, cores, primeira: !i })); });
  }, [a, tela.col]);
  // o fio chega no pedaço que mudou, mesmo quando ele está na continuação da linha
  const foco = useMemo(() => { const l = a.linhas[a.foco], m = l?.marcas[0], i = filas.findIndex((f) => f.l === l && (!m || (m.de >= f.de && m.de < Math.max(f.ate, f.de + 1)))); return i < 0 ? Math.max(0, filas.findIndex((f) => f.l === l)) : i; }, [a, filas]);
  const visto = useRef(''); useLayoutEffect(() => {
    const e = caixa.current!, y = foco * ALTURA, fora = y < e.scrollTop + ALTURA || y > e.scrollTop + e.clientHeight - ALTURA * 3, outro = visto.current !== a.arquivo; visto.current = a.arquivo;
    if (fora || outro) e.scrollTo({ top: Math.max(0, y - e.clientHeight * 0.38), behavior: quieto || outro ? 'auto' : 'smooth' });
    // rola quando o ponto muda de lugar, nunca porque a pessoa rolou para ler
  }, [foco, a.arquivo, quieto]);
  const de = Math.max(0, Math.floor(tela.topo / ALTURA) - 10), ate = Math.min(filas.length, Math.ceil((tela.topo + tela.alt) / ALTURA) + 10);
  return (
    <div ref={caixa} className="tc-linhas nowheel" tabIndex={0} role="region" aria-label={`Código de ${a.arquivo}`}>
      <i ref={regua} className="tc-regua" aria-hidden>{'0'.repeat(40)}</i>
      <div className="tc-todas" style={{ height: filas.length * ALTURA }}>
        {filas.slice(de, ate).map((f, i) => <div key={de + i} className={`tc-l ${f.l.jeito}${de + i === foco ? ' foco' : ''}`} style={{ top: (de + i) * ALTURA }}><span className="tc-n" aria-label={f.primeira && f.l.jeito !== 'igual' ? (f.l.jeito === 'sai' ? 'Sai' : 'Entra') : undefined}>{!f.primeira ? '' : f.l.jeito === 'igual' ? f.l.n : f.l.jeito === 'sai' ? '−' : '+'}</span><code style={f.recuo ? { paddingLeft: `${f.recuo}ch` } : undefined}><Pedacos f={f} /></code></div>)}
        <i data-fio className={a.mudou ? 'mudou' : ''} style={{ top: foco * ALTURA + ALTURA / 2 }} aria-hidden />
      </div>
    </div>
  );
});

const SEM_CODIGO: Record<Exclude<Vista['motivo'], ''>, [string, string]> = {
  nada: ['Não achei esta parte no código', 'Ela pode vir de uma biblioteca ou ser montada enquanto o projeto roda. Ajuste na tela e peça para a IA escrever no lugar certo.'],
  varios: ['Pode vir de mais de um lugar', 'Achei mais de um trecho igual, e eu não chuto. Ajuste na tela e peça para a IA escrever no lugar certo.'],
  'outra-pasta': ['Esta página é de outro projeto', 'O endereço aberto está rodando outra pasta. Rode este projeto para mexer nele.'],
};
const Vazio = ({ icone, titulo, children }: { icone: IconName; titulo: string; children: ReactNode }) => <div className="tc-vazio"><Titulo n={3} icone={icone} tom={icone === 'search' ? 'atencao' : 'codigo'}>{titulo}</Titulo><p>{children}</p></div>;

type Props = { /** A janela Telas deste código. */ de: string; v: Vista; solto?: boolean; aoSoltar: () => void; aoVer: (arquivo: string) => void; /** Abrir no Editor do trama. */ aoAbrir?: (arquivo: string, linha: number) => void; aoPedirSoAqui: () => void };
export function PainelCodigo({ de, v, solto, aoSoltar, aoVer, aoAbrir, aoPedirSoAqui }: Props) {
  const a = useDevagar(v.codigo, 70), quieto = useQuieto(), i = (a?.arquivo.lastIndexOf('/') ?? -1) + 1, nome = a?.arquivo.slice(i) ?? 'Código', pasta = a?.arquivo.slice(0, Math.max(0, i - 1)) ?? '', falta = v.motivo && !v.achando ? SEM_CODIGO[v.motivo] : null;
  return (
    <aside className="tc" data-theme="dark" data-codigo-de={de} aria-label="O código desta parte da tela">
      <header className="tc-hd">
        <Titulo n={3} tom="codigo" icone="doc" title={a?.arquivo} lado={<>
          {a && aoAbrir && <button className="tc-b" onClick={() => aoAbrir(a.arquivo, a.linhas[a.foco]?.n ?? 1)} aria-label="Abrir no Editor" title="Abrir no Editor"><Icon name="pen" size={14} /></button>}
          <button className="tc-b" onClick={aoSoltar} aria-label={solto ? 'Encaixar na tela' : 'Soltar numa janela'} title={solto ? 'Encaixar o código ao lado da tela' : 'Soltar o código numa janela própria'}><Icon name={solto ? 'back' : 'open'} size={14} /></button>
        </>}>{nome}{pasta && <span className="tc-pasta">{pasta}</span>}</Titulo>
        {v.arquivos.length > 1 && <div className="tc-abas" role="tablist" aria-label="Arquivos que mudam">{v.arquivos.map((x) => <button key={x} role="tab" aria-selected={x === a?.arquivo} className={x === a?.arquivo ? 'on' : ''} title={x} onClick={() => aoVer(x)}>{x.split('/').pop()}</button>)}</div>}
      </header>
      {v.achando ? <div className="tc-vazio meio"><Carregando texto="Procurando no código" tam="p" /></div>
        : falta ? <Vazio icone="search" titulo={falta[0]}>{falta[1]}</Vazio>
          : a ? <Linhas a={a} quieto={quieto} />
            : <Vazio icone="cursor" titulo="Clique em qualquer parte da tela">O código dela aparece aqui e muda junto com o que você fizer. Nada é gravado antes de você salvar.</Vazio>}
      {v.onde && !falta && (
        <section className="tc-onde">
          <Titulo n={3} tom="codigo" icone="rede">Onde isso vale</Titulo>
          <p className="tc-vale on"><Icon name="ok" size={14} />{v.onde.frase}</p>
          {v.onde.quantos > 1 && <button className="tc-vale" disabled={!v.aqui} onClick={aoPedirSoAqui} title={v.aqui ? undefined : 'Mude alguma coisa primeiro'}><Icon name="spark" size={14} />Só neste, com a IA</button>}
        </section>
      )}
    </aside>
  );
}
