/**
 * Jeitos de trabalhar (0.41): cada estratégia é um fio que passa por poucos passos, e cada passo abre a tela dele.
 * O trecho do que já foi feito fica esticado e coral. O resto fica solto, e uma luz corre até o próximo passo.
 * O conteúdo e as regras estão em src/data/jeitos.ts; os fatos e os caminhos, em src/data/jeitosFatos.ts.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useBoasvindas } from '../screens/boasvindasLoja';
import { GUIA } from '../docs/guia';
import { BOTAO, FRENTES, JEITOS, andamento, jeitosDe, type Fatos, type Foto, type Ida, type Jeito } from '../data/jeitos';
import { useFatos, useIr } from '../data/jeitosFatos';
import { AgenteIcone } from './AgenteIcone';
import { FerramentaIcone } from './FerramentaIcone';
import { MiniCard } from './MiniCard';
import { Rotulo, Titulo } from './Titulo';
import { useQuieto } from './useQuieto';
import { Icon } from './ui';
import '../styles/jeitos.css';

/** Endereço de um jeito dentro da Ajuda: /ajuda#jeitos abre a lista, /ajuda#jeito-limite abre um deles. */
export const ehJeito = (hash: string) => hash === 'jeitos' || (hash.startsWith('jeito-') && JEITOS.some((j) => `jeito-${j.id}` === hash));

function Retrato({ foto }: { foto: Foto }) {
  if ('card' in foto) return <MiniCard k={foto.card} />;
  const logos: [string, ReactNode][] = 'agentes' in foto ? foto.agentes.map((a) => [a, <AgenteIcone key={a} a={a} size={24} mudo />]) : foto.ferramentas.map((f) => [f, <FerramentaIcone key={f} f={f} size={24} mudo />]);
  return <span className="jt-logos">{logos.map(([k, l]) => <i key={k}>{l}</i>)}</span>;
}

type Ponto = { x: number; y: number };
/** O fio entre dois nós: solto ele cede, esticado é reto. Serve deitado (lado a lado) e em pé (um embaixo do outro). */
const trecho = (a: Ponto, b: Ponto, folga: number) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y)
  ? `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + folga} ${b.x} ${b.y}` : `M${a.x} ${a.y}Q${(a.x + b.x) / 2 + folga} ${(a.y + b.y) / 2} ${b.x} ${b.y}`);

function Passos({ j, fatos, ir }: { j: Jeito; fatos: Fatos; ir: (x: Ida) => void }) {
  const lista = useRef<HTMLOListElement>(null), [m, setM] = useState<{ w: number; h: number; p: Ponto[] } | null>(null), [alvo, setAlvo] = useState(-1);
  const { feitos, proximo } = andamento(j, fatos), quieto = useQuieto();
  useLayoutEffect(() => {
    const el = lista.current!;
    const medir = () => { const c = el.getBoundingClientRect(); setM({ w: c.width, h: c.height, p: [...el.querySelectorAll('.jt-no')].map((n) => { const r = n.getBoundingClientRect(); return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2 }; }) }); };
    medir(); const ro = new ResizeObserver(medir); ro.observe(el);
    return () => ro.disconnect();
  }, [j]);
  const pontos = m?.p ?? [], deitado = pontos.length > 1 && Math.abs(pontos[1].x - pontos[0].x) > Math.abs(pontos[1].y - pontos[0].y);
  // a ponta que entra pela esquerda e a que sobra depois do último nó
  const nos = m && deitado ? [{ x: 0, y: pontos[0].y }, ...pontos, { x: m.w, y: pontos[0].y }] : pontos, antes = deitado ? 1 : 0, chega = (alvo >= 0 ? alvo : proximo) + antes - 1;
  return (
    <ol className="jt-passos" ref={lista}>
      {m && <svg className="jt-fios" width={m.w} height={m.h} aria-hidden>
        {nos.slice(0, -1).map((a, i) => { const k = i - antes, puxado = k >= 0 && k < j.passos.length ? feitos[k] : k < 0 && feitos[0]; return <path key={i} d={trecho(a, nos[i + 1], puxado ? 0 : 11)} pathLength={1} className={puxado ? 'puxado' : 'solto'} style={{ animationDelay: `${i * 90}ms` }} />; })}
        {!quieto && chega >= 0 && nos[chega + 1] && <path key={`luz${chega}`} d={trecho(nos[chega], nos[chega + 1], feitos[chega - antes] ? 0 : 11)} pathLength={100} className="jt-luz" />}
      </svg>}
      {j.passos.map((p, i) => (
        <li key={p.titulo} className={`jt-passo${feitos[i] ? ' feito' : ''}${i === proximo ? ' agora' : ''}`} aria-current={i === proximo ? 'step' : undefined} onPointerEnter={() => setAlvo(i)} onPointerLeave={() => setAlvo(-1)}>
          <span className="jt-no" aria-hidden>{feitos[i] ? <Icon name="ok" size={15} /> : i + 1}</span>
          <div className="jt-card">
            <div className={`jt-foto${alvo === i && !quieto ? ' viva' : ''}`} aria-hidden><Retrato foto={p.foto} /></div>
            <div className="jt-txt"><h3>{p.titulo}{feitos[i] && <span className="jt-lido">, feito</span>}</h3><p>{p.texto}</p></div>
            {p.ir && <button type="button" className={`btn sm${i === proximo ? ' p' : ''}`} onClick={() => ir(p.ir!)}>{BOTAO[p.ir]}<Icon name="fwd" size={13} /></button>}
          </div>
        </li>
      ))}
    </ol>
  );
}

const Lista = ({ itens }: { itens: string[] }) => <ul>{itens.map((x) => <li key={x}>{x}</li>)}</ul>;

export function Jeitos({ aberto, abrir }: { /** O que vem depois de # no endereço. */ aberto: string; abrir: (hash: string) => void }) {
  const fatos = useFatos(), ir = useIr(), quieto = useQuieto(), preferida = useBoasvindas((s) => s.estado?.caminho) ?? 'trabalho';
  const pedido = JEITOS.find((x) => `jeito-${x.id}` === aberto), j = pedido ?? jeitosDe(preferida)[0], painel = useRef<HTMLElement>(null), tocou = useRef(false);
  // numa janela baixa, os passos ficam abaixo da lista: quem escolhe um jeito tem de ver os passos dele
  useEffect(() => { if (tocou.current) painel.current?.scrollIntoView({ block: 'nearest', behavior: quieto ? 'auto' : 'smooth' }); tocou.current = false; }, [j.id, quieto]);
  const escolher = (id: string) => { tocou.current = true; abrir(`jeito-${id}`); };
  return (
    <div className="jt">
      <div className="guia-hero">
        <span className="guia-ic"><Icon name="route" className="lg" /></span>
        <div><h2 className="guia-titulo">Jeitos de trabalhar</h2><p className="guia-lead">Escolha o que está apertando hoje. Cada jeito tem poucos passos, e cada passo abre a tela certa.</p></div>
      </div>
      <div className="jt-frentes" role="tablist" aria-label="As duas frentes do trama">{FRENTES.map((f) => (
        <button key={f.id} type="button" role="tab" aria-selected={f.id === j.frente} onClick={() => abrir(`jeito-${jeitosDe(f.id)[0].id}`)}>
          <Retrato foto={f.id === 'software' ? { agentes: ['claude', 'codex', 'cursor'] } : { ferramentas: ['notion', 'google', 'whatsapp'] }} /><b>{f.nome}</b>
        </button>
      ))}</div>
      <div className="jt-lista">{jeitosDe(j.frente).map((x) => (
        <button key={x.id} type="button" className={x.id === j.id ? 'on' : ''} aria-current={x.id === j.id ? 'true' : undefined} onClick={() => escolher(x.id)}>
          <span className="jt-ic"><Icon name={x.icone} size={17} /></span><span><b>{x.nome}</b><small>{x.quando}</small></span>
        </button>
      ))}</div>
      <motion.section key={j.id} ref={painel} className="card jt-painel" aria-label={j.nome} initial={quieto ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <Titulo n={2} grande tom="ia" icone={j.icone} dica={j.quando}>{j.nome}</Titulo>
        <Passos j={j} fatos={fatos} ir={ir} />
        {j.exemplo && <div className="jt-dicas jt-exemplo">
          <section><Titulo tom="erro" icone="x">Assim ele adivinha</Titulo><p className="jt-pedido">{j.exemplo.ruim}</p></section>
          <section><Titulo tom="ok" icone="ok">Assim ele acerta</Titulo><p className="jt-pedido">{j.exemplo.bom.map(([r, t]) => <span key={r}><b>{r}:</b> {t}</span>)}</p></section>
        </div>}
        <div className="jt-dicas">
          <section><Titulo tom="ok" icone="ok">Faça</Titulo><Lista itens={j.faca} /></section>
          <section><Titulo tom="erro" icone="x">Evite</Titulo><Lista itens={j.evite} /></section>
        </div>
        <footer className="jt-pe">
          <Rotulo icone="book">No guia</Rotulo>
          {j.guia.map((id) => { const t = GUIA.find((x) => x.id === id); return t && <button key={id} type="button" className="btn sm" title={t.title} onClick={() => abrir(id)}><Icon name={t.icon} size={13} /><span className="ell">{t.title.split(':')[0]}</span></button>; })}
          {j.fonte && <a href={j.fonte.url} target="_blank" rel="noreferrer"><Icon name="open" size={12} />{j.fonte.nome}</a>}
        </footer>
      </motion.section>
    </div>
  );
}
