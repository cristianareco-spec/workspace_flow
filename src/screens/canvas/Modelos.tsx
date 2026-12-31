/**
 * Modelos prontos (refeito na 0.42.1, pedido do dono): conjuntos de cards já ligados, no mesmo desenho do "Criar aqui".
 *
 * À esquerda, as categorias, cada uma com a sua marca; à direita, uma lista só, com o título marcado em cada categoria e
 * o retrato de cada modelo. A busca procura em todas. No pé, "Desenhar com IA", com exemplos que cabem inteiros.
 * O retrato só é montado quando o modelo chega perto da tela: abrir a janela não espera os mais de cem desenhos, e até
 * lá aparece o carregamento do kit. A troca "Peças / Modelos" leva ao "Criar aqui" e volta (TrocaCriar, no MenuCriar).
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Carregando } from '../../components/MarcaMotion';
import { Titulo } from '../../components/Titulo';
import type { IconName } from '../../components/icons';
import { Icon } from '../../components/ui';
import { useQuieto } from '../../components/useQuieto';
import { vizinho } from '../../data/criar';
import { projectTemplate } from '../../data/devProject';
import type { ColorName, TramaNode } from '../../data/types';
import { desktop, type ProjectScan } from '../../platform';
import { Thumb } from './extras';
import { TrocaCriar } from './MenuCriar';
import { TEMPLATES, TEMPLATE_CATS, buildTemplate, type Template } from './templates';
import '../../styles/menu-criar.css';
import '../../styles/modelos.css';

type Cat = (typeof TEMPLATE_CATS)[number];
/** A marca de cada categoria (ícone e cor) e uma linha do que tem dentro. */
const CATS: Record<Cat, { icone: IconName; cor: ColorName | 'acento'; diz: string }> = {
  'Elementos': { icone: 'shape', cor: 'cinza', diz: 'peças soltas, já no tamanho certo' },
  'Processos': { icone: 'route', cor: 'acento', diz: 'jornadas, raias, decisões e pipes' },
  'Arquitetura': { icone: 'stack', cor: 'azul', diz: 'como os sistemas se ligam' },
  'Painéis e IA': { icone: 'chart', cor: 'roxo', diz: 'painéis, mapa de projeto e agentes' },
  'Técnicos': { icone: 'hash', cor: 'cinza', diz: 'banco de dados, estados e sequência' },
  'Negócios': { icone: 'target', cor: 'verde', diz: 'organograma, mapa mental e SWOT' },
  'Imóveis': { icone: 'casa', cor: 'laranja', diz: 'plantas e ficha do imóvel' },
  '3D e orçamento': { icone: 'cube', cor: 'roxo', diz: 'com medidas, materiais e preço' },
  'Horta e sítio': { icone: 'leaf', cor: 'verde', diz: 'canteiros, estufas e construções' },
  'Dados e TI': { icone: 'cpu', cor: 'azul', diz: 'dados e data center em 3D' },
  'Energia solar': { icone: 'sun', cor: 'amarelo', diz: 'placas, baterias e rede em 3D' },
  'Logística': { icone: 'arrows2', cor: 'laranja', diz: 'operação e armazém em 3D' },
  'Dev e produto': { icone: 'terminal', cor: 'azul', diz: 'telas, arquitetura e o seu código' },
  'Marketing': { icone: 'flag', cor: 'rosa', diz: 'estratégia, funil e campanha' },
  'Gestão de projetos': { icone: 'cal', cor: 'amarelo', diz: 'da obra ao produto de software' },
  'Automações': { icone: 'conn', cor: 'rosa', diz: 'passos que rodam sozinhos' },
};
const tinta = (c: ColorName | 'acento') => ({ '--g': c === 'acento' ? 'var(--accent)' : `var(--c-${c}-ln)`, '--gb': c === 'acento' ? 'var(--accent-bg)' : `var(--c-${c}-bg)` }) as CSSProperties;
const simples = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Exemplos de pedido: o nome curto cabe no botão, o pedido inteiro vai para o campo. */
const IDEIAS: [string, string][] = [
  ['Loja virtual com pagamentos', 'Arquitetura de um e-commerce com pagamentos e filas'],
  ['Apartamento de 2 quartos', 'Planta de apartamento 2 quartos com 60 m²'],
  ['Jornada de contratação', 'Jornada de contratação com as fases da vaga e os papéis RH, gestor e candidato'],
  ['Banco de dados de clínica', 'Modelo de banco de dados de uma clínica'],
];

/** Retratos já montados: reabrir a janela não monta de novo. */
const RETRATOS = new Map<string, TramaNode[]>();
const montar = (t: Template) => { let n = RETRATOS.get(t.id); if (!n) { try { n = buildTemplate(t).nodes; } catch { n = []; } RETRATOS.set(t.id, n); } return n; };
const Retrato = memo(function Retrato({ t }: { t: Template }) {
  const el = useRef<HTMLSpanElement>(null), [nos, setNos] = useState<TramaNode[] | null>(() => RETRATOS.get(t.id) ?? null);
  useEffect(() => {
    const e = el.current; if (nos || !e) return;
    const io = new IntersectionObserver((l) => { if (l.some((x) => x.isIntersecting)) { io.disconnect(); setNos(montar(t)); } }, { root: e.closest('.mdl-lista'), rootMargin: '160px 0px' });
    io.observe(e);
    return () => io.disconnect();
  }, [nos, t]);
  return <span ref={el} className="mdl-retrato">{nos ? <Thumb nodes={nos} /> : <Carregando tam="p" />}</span>;
});

type Item = { id: string; t?: Template };
const Card = memo(function Card({ id, t, viva, aoApontar, aoUsar }: { id: string; t: Template; viva: boolean; aoApontar: (id: string) => void; aoUsar: (t: Template) => void }) {
  return (
    <button type="button" id={id} tabIndex={-1} className={`mdl-card${viva ? ' viva' : ''}`} aria-label={`Inserir modelo ${t.name}`} onPointerMove={() => { if (!viva) aoApontar(id); }} onFocus={() => aoApontar(id)} onClick={() => aoUsar(t)}>
      <Retrato t={t} />
      <b>{t.name}</b>
      <span className="mdl-diz">{t.desc}</span>
    </button>
  );
});

/** Modo desenvolvedor: escolhe a pasta do projeto e desenha telas, rotas, APIs e tabelas do código real. */
function CardProjeto({ id, viva, aoApontar, aoUsar, aoMapear }: { id: string; viva: boolean; aoApontar: (id: string) => void; aoUsar: (t: Template) => void; aoMapear: () => void }) {
  // Só no modo de desenvolvimento do Vite: os testes entregam um projeto já lido.
  const pronto = import.meta.env.DEV ? (window as unknown as { __tramaScan?: ProjectScan }).__tramaScan : undefined;
  return (
    <button type="button" id={id} tabIndex={-1} className={`mdl-card mdl-proj${viva ? ' viva' : ''}`} aria-label="Mapear projeto de código de uma pasta" onPointerMove={() => { if (!viva) aoApontar(id); }} onFocus={() => aoApontar(id)}
      onClick={() => { if (pronto) aoUsar(projectTemplate(pronto)); else aoMapear(); }}>
      <span className="mdl-retrato"><Icon name="folder" size={26} /><code>src/app/page.tsx</code></span>
      <b>Mapear meu projeto de código</b>
      <span className="mdl-diz">{desktop?.dev ? 'Escolha a pasta: o trama lê telas, rotas, links, APIs e tabelas e desenha o fluxo. Só leitura.' : 'Aqui monta um projeto de exemplo. No app de desktop, lê a sua pasta.'}</span>
    </button>
  );
}

type Props = {
  onInsert: (t: Template) => void; onClose: () => void;
  /** Pede o desenho para a IA do trama (só no app de desktop). */ onAsk?: (text: string) => void;
  /** Troca para o "Criar aqui". */ aoPecas?: () => void;
  /** Lê a pasta do projeto e monta o quadro. A janela fecha antes: o carregamento do trama ocupa a tela toda. */ aoProjeto: () => void;
};
export function TemplatesDialog({ onInsert, onClose, onAsk, aoPecas, aoProjeto }: Props) {
  const quieto = useQuieto(), janela = useRef<HTMLDialogElement>(null), lista = useRef<HTMLDivElement>(null), busca = useRef<HTMLInputElement>(null), trilhoEl = useRef<HTMLElement>(null), travado = useRef(0);
  const [q, setQ] = useState(''), [pedido, setPedido] = useState(''), [apontado, setApontado] = useState<string | null>(null), [atual, setAtual] = useState<string>(TEMPLATE_CATS[0]);
  const termo = simples(q.trim());
  const secoes = useMemo(() => TEMPLATE_CATS.map((c) => {
    const itens: Item[] = TEMPLATES.filter((t) => t.cat === c && (!termo || simples(`${t.name} ${t.desc} ${t.cat}`).includes(termo))).map((t) => ({ id: `mdl-${t.id}`, t }));
    // o card de mapear o projeto mora em "Dev e produto" e some quando a busca não fala dele
    if (c === 'Dev e produto' && (!termo || simples('mapear meu projeto de código pasta').includes(termo))) itens.unshift({ id: 'mdl-projeto' });
    return { c, ...CATS[c], itens };
  }).filter((s) => s.itens.length), [termo]);
  const itens = useMemo(() => secoes.flatMap((s) => s.itens.map((i) => ({ ...i, s: s.c }))), [secoes]);
  const vivo = itens.find((i) => i.id === apontado) ?? (termo ? itens[0] : undefined);
  const grupoAtual = secoes.some((s) => s.c === atual) ? atual : secoes[0]?.c;

  // janela de verdade (showModal): fica por cima de tudo, inclusive da conversa com a IA, e o resto da tela espera
  useLayoutEffect(() => { const d = janela.current; if (d && !d.open) d.showModal(); busca.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { lista.current?.scrollTo({ top: 0 }); }, [termo]);
  const usar = useCallback((t: Template) => { onInsert(t); onClose(); }, [onInsert, onClose]);
  const mapear = useCallback(() => { onClose(); aoProjeto(); }, [onClose, aoProjeto]);
  const pedir = (texto: string) => { const t = texto.trim(); if (!t || !onAsk) return; onAsk(t); onClose(); };

  /* ---------- trilho das categorias: segue a rolagem, e o toque leva até a categoria ---------- */
  const rolou = () => {
    const el = lista.current; if (!el || performance.now() < travado.current) return;
    const fim = el.scrollTop + el.clientHeight >= el.scrollHeight - 2, l = [...el.querySelectorAll<HTMLElement>('section')];
    const s = fim ? l[l.length - 1] : l.filter((x) => x.offsetTop <= el.scrollTop + 40).pop() ?? l[0];
    if (s?.dataset.g) setAtual(s.dataset.g);
  };
  const irPara = (c: string) => {
    const l = lista.current, el = l && [...l.querySelectorAll<HTMLElement>('section')].find((x) => x.dataset.g === c); if (!l || !el) return;
    travado.current = performance.now() + (quieto ? 80 : 700); setAtual(c); setApontado(null);
    const falta = el.offsetTop - l.scrollTop;
    if (Math.abs(falta) > 900) l.scrollTop = el.offsetTop - Math.sign(falta) * 480; // categoria distante: chega perto de uma vez e desliza só o fim
    l.scrollTo({ top: el.offsetTop, behavior: quieto ? 'auto' : 'smooth' });
  };
  const nesse = Math.max(0, secoes.findIndex((s) => s.c === grupoAtual));
  useEffect(() => { trilhoEl.current?.children[nesse]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [nesse]);

  /* ---------- teclado: o foco fica na busca, as setas andam pelos modelos ---------- */
  const andou = useRef(false);
  const levar = (i: number) => {
    const it = itens[i]; if (!it) return;
    andou.current = true; travado.current = performance.now() + 120; setApontado(it.id); setAtual(it.s);
    document.getElementById(it.id)?.scrollIntoView({ block: 'nearest' });
  };
  const tecla = (e: React.KeyboardEvent<HTMLElement>) => {
    e.stopPropagation(); // nenhuma tecla da janela é atalho do quadro
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
    if (e.key === 'Tab') { // o foco dá a volta dentro da janela
      const l = [...e.currentTarget.querySelectorAll<HTMLElement>('input, button:not([tabindex="-1"]):not(:disabled)')], prox = l[(l.indexOf(document.activeElement as HTMLElement) + (e.shiftKey ? -1 : 1) + l.length) % l.length];
      e.preventDefault(); prox?.focus(); return;
    }
    if ((e.target as HTMLElement).closest('.mdl-ia')) return; // no pedido para a IA, as teclas são do texto
    const i = vivo ? itens.findIndex((x) => x.id === vivo.id) : -1, naBusca = e.target === busca.current, lado = !naBusca || !q || andou.current;
    const para = e.key === 'ArrowDown' ? 'baixo' : e.key === 'ArrowUp' ? 'cima' : lado && e.key === 'ArrowRight' ? 'direita' : lado && e.key === 'ArrowLeft' ? 'esquerda' : null;
    if (para && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      if (i < 0) { levar(0); return; }
      levar(vizinho(itens.map((x) => { const el = document.getElementById(x.id); return el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : { x: 0, y: 0, w: 0, h: 0 }; }), i, para));
    } else if (e.key === 'Enter' && naBusca) {
      e.preventDefault();
      if (vivo) document.getElementById(vivo.id)?.click(); else if (termo) pedir(`Desenhe no quadro: ${q.trim()}`);
    }
  };

  return (
    <dialog ref={janela} className="float mdl" aria-label="Modelos prontos" onKeyDown={tecla} onCancel={(e) => { e.preventDefault(); onClose(); }} onClose={onClose}
      onMouseDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); /* clique no fundo */ }}>
      <header className="mdl-topo">
        <Titulo n={2} tom="voce" icone="library" dica="Vários cards já ligados. Clique para colocar no quadro.">Modelos prontos</Titulo>
        {aoPecas && <TrocaCriar aqui="modelos" aoTrocar={aoPecas} />}
        <div className="mcr-busca">
          <Icon name="search" />
          <input ref={busca} className="qmenu-busca" value={q} placeholder="Buscar modelo: planta, funil…" aria-label="Buscar modelo" spellCheck={false} autoComplete="off" onChange={(e) => { andou.current = false; setApontado(null); setQ(e.target.value); }} />
          {q && <button type="button" className="btn g i" aria-label="Limpar busca" tabIndex={-1} onClick={() => { setQ(''); setApontado(null); busca.current?.focus(); }}><Icon name="x" /></button>}
        </div>
        <button type="button" className="btn g i mdl-x" aria-label="Fechar" onClick={onClose}><Icon name="x" /></button>
      </header>
      <div className="mdl-corpo">
        <nav className="mcr-trilho tpl-cats" aria-label="Categorias" ref={trilhoEl} style={{ '--i': nesse, '--n': secoes.length, '--alt': '32px' } as CSSProperties} onMouseDown={(e) => e.preventDefault()}>
          {secoes.map((s) => (
            <button key={s.c} type="button" tabIndex={-1} className="mcr-t" style={tinta(s.cor)} aria-current={s.c === grupoAtual || undefined} onClick={() => irPara(s.c)}>
              <span className="mcr-m"><Icon name={s.icone} /></span><span className="mcr-tn">{s.c}</span><i>{s.itens.length}</i>
            </button>
          ))}
        </nav>
        <div ref={lista} className="mdl-lista" onScroll={rolou}>
          {secoes.map((s) => (
            <section key={s.c} data-g={s.c} aria-label={s.c} style={tinta(s.cor)}>
              <div className="qmenu-h"><span className="mcr-m"><Icon name={s.icone} /></span><h3>{s.c}</h3><small>{s.diz}</small></div>
              <div className="mdl-grade">
                {s.itens.map((i) => (i.t
                  ? <Card key={i.id} id={i.id} t={i.t} viva={vivo?.id === i.id} aoApontar={setApontado} aoUsar={usar} />
                  : <CardProjeto key={i.id} id={i.id} viva={vivo?.id === i.id} aoApontar={setApontado} aoUsar={usar} aoMapear={mapear} />))}
              </div>
            </section>
          ))}
          {!itens.length && (
            <div className="mcr-nada mdl-nada">
              <Titulo tom="ia" icone="spark" dica={onAsk ? 'Descreva do seu jeito e ela desenha no quadro.' : 'Tente outra palavra, como processo, planta ou funil.'}>Nenhum modelo com “{q.trim()}”</Titulo>
              {onAsk && <button type="button" className="btn p" onClick={() => pedir(`Desenhe no quadro: ${q.trim()}`)}><Icon name="spark" />Pedir para a IA do trama</button>}
            </div>
          )}
        </div>
      </div>
      {onAsk && (
        <footer className="mdl-ia">
          <Titulo tom="ia" icone="spark">Desenhar com IA</Titulo>
          <div className="mdl-pedido">
            <input className="field" value={pedido} placeholder="Não achou? Descreva o que quer desenhar" aria-label="Descreva o que quer desenhar" spellCheck={false} autoComplete="off" onChange={(e) => setPedido(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); pedir(pedido); } }} />
            <button type="button" className="btn p" disabled={!pedido.trim()} onClick={() => pedir(pedido)}><Icon name="spark" />Desenhar</button>
          </div>
          <div className="mdl-ideias" aria-label="Exemplos de pedido">{IDEIAS.map(([nome, texto]) => <button key={nome} type="button" className="mdl-ideia" title={texto} onClick={() => setPedido(texto)}>{nome}</button>)}</div>
        </footer>
      )}
    </dialog>
  );
}
