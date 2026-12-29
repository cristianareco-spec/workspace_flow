/**
 * Os painéis da Jornada (0.48): as linhas no painel de estilo, os botões na barra do card e o painel de Texto e IA, que mostra
 * no próprio quadro como a jornada fica antes de aplicar.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNodesStore, useReactFlow } from '@xyflow/react';
import { notify } from '../../components/Notice';
import { Rotulo, Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { montarJornada, pararJornada, TEXTO_MAX } from '../../ai/jornada';
import { iaDoMontador } from '../../ai/processos';
import { CERTO_PADRAO, lerTexto, normJornada, TAMANHO, TETO, textoDaJornada, type JornadaData } from '../../data/jornada';
import { CoresJornada } from './JornadaPeca';
import { SaidasJornada } from './SaidasJornada';
import { abrirTexto, desenhoDe, escalaDe, lerCard, rascunhar, useJornada, useJornadaUI } from './jornadaEstado';

const useDadoDoCard = (id: string) => { const data = useNodesStore((s) => { const n = s.nodeLookup.get(id)?.internals.userNode; return n?.type === 'jornada' ? n.data : null; }); return data && lerCard(data); };
const conta = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Botões da jornada na barra que aparece sobre o card escolhido. */
export function BarraJornada({ id }: { id: string }) {
  const { pecas } = useJornada(id);
  return <><button className="btn g" title="Ver e mudar a jornada inteira como texto" onClick={() => abrirTexto(id)}><Icon name="list" />Texto</button><button className="btn g" title="Descrever e deixar a IA montar" onClick={() => abrirTexto(id, 'ia')}><Icon name="spark" />Montar com IA</button><button className="btn g" title="Vira formas, textos e ligações comuns do quadro. Dá para desfazer." onClick={pecas}><Icon name="ungroup" />Soltar em peças</button></>;
}

/** Linhas da jornada no painel de estilo. */
export function LinhasJornada({ id }: { id: string }) {
  const d = useDadoDoCard(id), { agora, gravar, arrumar } = useJornada(id); if (!d) return null;
  const muda = (p: Partial<JornadaData>) => { const a = agora(); if (a) gravar(normJornada({ ...a.d, ...p })); }, fixos = d.passos.filter((p) => p.col !== undefined || p.lin !== undefined).length;
  const linha = (nome: string, k: 'titulo' | 'sub' | 'certo', valor: string, max: number, dica: string) => <div className="sp-row"><div className="sp-lb">{nome}</div><input key={`${id}-${k}-${valor}`} className="sp-input" aria-label={nome} defaultValue={valor} maxLength={max} placeholder={dica} onBlur={(e) => { if (e.target.value !== valor) muda({ [k]: e.target.value }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></div>;
  const chave = (nome: string, v: boolean, k: 'numeros' | 'legenda') => <label className="jn-chave"><input type="checkbox" checked={v} onChange={(e) => muda({ [k]: e.target.checked })} />{nome}</label>;
  return (
    <>
      {linha('Título da jornada', 'titulo', d.titulo, TAMANHO.titulo, 'Nome da jornada')}
      {linha('Subtítulo', 'sub', d.sub ?? '', TAMANHO.sub, 'Uma linha de contexto')}
      <div className="sp-row"><div className="sp-lb">Cor das fases</div><CoresJornada valor={d.cor ?? 'azul'} onde={(cor) => muda({ cor })} /></div>
      {linha('Nome da linha do certo', 'certo', d.certo ?? CERTO_PADRAO, TAMANHO.nomeCerto, 'Vazio esconde a linha')}
      <div className="sp-row"><div className="sp-lb">Mostrar</div>{chave('Número das fases', d.numeros !== false, 'numeros')}{chave('Legenda das setas', d.legenda !== false, 'legenda')}</div>
      {fixos > 0 && <div className="sp-row"><div className="sp-lb">{conta(fixos, 'passo com lugar fixo', 'passos com lugar fixo')}</div><button className="btn sm" onClick={arrumar}><Icon name="magnet" />Tudo no lugar automático</button></div>}
      <SaidasJornada d={d} />
    </>
  );
}

/** Painel ao lado do quadro: a jornada como texto, ou um texto livre para a IA montar. */
export function PainelJornada() { const t = useJornadaUI((s) => s.texto); return t ? <Painel key={t.id} id={t.id} aba={t.aba} /> : null; }
function Painel({ id, aba }: { id: string; aba: 'texto' | 'ia' }) {
  const d = useDadoDoCard(id), { gravar } = useJornada(id), base = useMemo(() => (d ? textoDaJornada(d) : ''), [d]), rasc = useJornadaUI((s) => s.rascunhos[id]), texto = rasc?.texto ?? null, livre = rasc?.livre ?? '', rf = useReactFlow(), [partir, setPartir] = useState(true);
  const [avisos, setAvisos] = useState<string[]>([]), [dito, setDito] = useState(''), [ocupado, setOcupado] = useState(false), [ia, setIa] = useState<{ nome: string } | { erro: string } | null>(null), vivo = useRef(true), espera = useRef(0);
  const setTexto = (t: string | null) => rascunhar(id, { texto: t ?? undefined, sobre: t === null ? undefined : rasc?.sobre ?? base }), setLivre = (t: string) => rascunhar(id, { livre: t });
  const v = texto ?? base, mudou = texto !== null && texto !== base, lido = useJornadaUI((s) => (s.previa?.id === id ? s.previa.dados : null)), raiz = useRef<HTMLElement>(null);
  useEffect(() => { raiz.current?.querySelector('textarea')?.focus({ preventScroll: true }); }, [aba]);
  useEffect(() => { vivo.current = true; iaDoMontador().then((x) => vivo.current && setIa(x)).catch(() => {}); return () => { vivo.current = false; window.clearTimeout(espera.current); pararJornada(); }; }, []);
  const fechar = () => { window.clearTimeout(espera.current); useJornadaUI.setState({ texto: null, previa: null }); if (d && (mudou || livre.trim())) notify('O que você escreveu ficou guardado. Abra Texto ou Montar com IA para continuar.'); };
  /** Põe o card na área livre à esquerda do painel, só quando ele está coberto ou fora da tela. */
  const enquadrar = (dados: JornadaData) => requestAnimationFrame(() => {
    const n = rf.getInternalNode(id), tela = document.querySelector('.react-flow')?.getBoundingClientRect(), eu = raiz.current?.getBoundingClientRect(); if (!n || !tela || !eu) return;
    const u = n.internals.userNode, k = escalaDe(u.width, u.height, desenhoDe(lerCard(u.data))), z = desenhoDe(dados), { x, y, zoom } = rf.getViewport(), p = n.internals.positionAbsolute, w = z.w * k, h = z.h * k;
    const lista = document.querySelector('.structure-panel')?.getBoundingClientRect(), a = { x: lista?.width ? lista.right - tela.left + 16 : 24, y: 108, r: eu.left - tela.left - 28, b: tela.height - 96 }, X = p.x * zoom + x, Y = p.y * zoom + y;
    if (X >= a.x - 16 && X + w * zoom <= a.r + 12 && Y >= 56 && Y + h * zoom <= a.b + 16) return;
    const Z = Math.max(0.1, Math.min(zoom, (a.r - a.x) / w, (a.b - a.y) / h)); void rf.setViewport({ zoom: Z, x: a.x + Math.max(0, (a.r - a.x - w * Z) / 2) - p.x * Z, y: a.y + Math.min(24, Math.max(0, (a.b - a.y - h * Z) / 2)) - p.y * Z }, { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260 });
  });
  const colou = useRef(false);
  const sumiu = !d; useEffect(() => { if (sumiu) fechar(); }, [sumiu]); // o card foi apagado, ou outro quadro abriu
  // Esc só vale com o cursor no painel: o primeiro tira o cursor do texto, o segundo fecha
  const esc = (e: React.KeyboardEvent) => { if (e.key !== 'Escape' || e.nativeEvent.isComposing) return; e.preventDefault(); e.stopPropagation(); if ((e.target as HTMLElement).tagName === 'TEXTAREA') raiz.current?.focus({ preventScroll: true }); else fechar(); };
  useEffect(() => { // ao abrir: o rascunho volta para a prévia, e o card aparece inteiro ao lado
    if (!d) return; const r = texto !== null && texto !== base ? ler(texto) : null; enquadrar(r ?? d);
    if (r && rasc?.sobre && rasc.sobre !== base) setDito('A jornada mudou depois deste rascunho. Aplicar põe no quadro o que está escrito aqui.');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return null;
  function ler(t: string) { const r = lerTexto(t, d!); setAvisos(r.avisos); useJornadaUI.setState({ previa: { id, dados: r.dados } }); if (colou.current) { colou.current = false; enquadrar(r.dados); } return r.dados; }
  const mudar = (t: string) => {
    setTexto(t === base ? null : t); setDito(''); window.clearTimeout(espera.current);
    if (t === base || !t.trim()) { setAvisos([]); useJornadaUI.setState({ previa: null }); return; } espera.current = window.setTimeout(() => ler(t), 140);
  };
  const aplicar = () => { if (!mudou || !v.trim()) return; window.clearTimeout(espera.current); const n = ler(v); gravar(n); setTexto(null); setAvisos([]); enquadrar(n); setDito('Aplicado no quadro.'); };
  const montar = async () => {
    if (!livre.trim() || ocupado) return; setOcupado(true); setDito('');
    const r = await montarJornada(livre, partir ? d : undefined); if (!vivo.current) return; setOcupado(false);
    if ('erro' in r) { setDito(r.erro); return; }
    // cai na aba de texto, com a prévia no quadro: nada foi gravado ainda
    const t = textoDaJornada(r.dados), n = lerTexto(t, d).dados; setTexto(t); setAvisos(r.avisos); useJornadaUI.setState({ previa: { id, dados: n }, texto: { id, aba: 'texto' } }); enquadrar(n);
    setDito(`${r.ia} montou ${conta(r.dados.passos.length, 'passo', 'passos')} em ${conta(r.dados.fases.length, 'fase', 'fases')}. Confira no quadro e aplique.`);
  };
  const m = lido && mudou ? lido : d, pronta = !!ia && 'nome' in ia, ir = (a: 'texto' | 'ia') => useJornadaUI.setState({ texto: { id, aba: a } });
  return (
    <motion.aside ref={raiz} tabIndex={-1} onKeyDown={esc} className="float jn-painel nodrag nopan nowheel" aria-label="Jornada em texto" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 460, damping: 36 }}>
      <Titulo n={2} tom="ia" icone="route" grande lado={<button className="btn g i" aria-label="Fechar o painel da jornada" onClick={fechar}><Icon name="x" /></button>}>Jornada em texto</Titulo>
      <div className="seg" role="tablist" aria-label="Como montar"><button role="tab" aria-selected={aba === 'texto'} className={aba === 'texto' ? 'on' : ''} onClick={() => ir('texto')}><Icon name="list" size={14} />Texto</button><button role="tab" aria-selected={aba === 'ia'} className={aba === 'ia' ? 'on' : ''} onClick={() => ir('ia')}><Icon name="spark" size={14} />Montar com IA</button></div>
      {aba === 'texto' ? <>
        <textarea className="jn-texto" aria-label="A jornada como texto" spellCheck={false} wrap="soft" value={v} onPaste={() => { colou.current = true; }} onChange={(e) => mudar(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); aplicar(); } }} />
        <details className="jn-ajuda"><summary>Como escrever</summary><ul><li><code>## Pedido</code> é uma fase</li><li><code>- a1 [Loja] Recebe o pedido // pelo site</code> é um passo, com o código, o papel e a letra miúda</li><li><code>(erro)</code> e <code>(fim)</code> depois do papel mudam o tipo</li><li><code>{'a1 -> a2: rótulo'}</code> liga; <code>{'~>'}</code> é alternativo e <code>{'x>'}</code> é recusa</li></ul></details>
        {avisos.length > 0 && <div className="jn-avisos" role="alert"><Rotulo icone="alert">{conta(avisos.length, 'linha para conferir', 'linhas para conferir')}</Rotulo><ul>{avisos.slice(0, 6).map((a, i) => <li key={i}>{a}</li>)}</ul></div>}
      </> : <>
        <label className="jn-livre"><Rotulo icone="pen">Conte como funciona</Rotulo><textarea aria-label="Conte como funciona" value={livre} maxLength={TEXTO_MAX} placeholder={'Ex.: o cliente pede pelo site, a loja confere o estoque.\nSe não tem, avisa o cliente. Se tem, separa e entrega.'} onChange={(e) => setLivre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (pronta) void montar(); } }} /></label>
        <label className="jn-chave"><input type="checkbox" checked={partir} onChange={(e) => setPartir(e.target.checked)} />Partir da jornada que está no quadro</label>
        {ia && 'erro' in ia && <p className="jn-dito">{ia.erro}</p>}
      </>}
      {ocupado ? <p className="jn-dito" role="status"><span className="pm-gira" aria-hidden />Montando a jornada…</p> : dito && <p className="jn-dito" role="status">{dito}</p>}
      <div className="jn-pe"><small>{conta(m.fases.length, 'fase', 'fases')} · {conta(m.papeis.length, 'papel', 'papéis')} · {conta(m.passos.length, 'passo', 'passos')}{m.passos.length >= TETO.passos ? ' (máximo)' : ''}</small>
        {aba === 'texto' ? <><button className="btn" disabled={!mudou} onClick={() => { mudar(base); setTexto(null); }}>Descartar</button><button className="btn p" disabled={!mudou || !v.trim()} title="Ctrl+Enter" onClick={aplicar}>Aplicar</button></>
          : ocupado ? <button className="btn" onClick={pararJornada}><Icon name="x" size={14} />Parar</button> : <button className="btn p" disabled={!livre.trim() || !pronta} onClick={() => void montar()}><Icon name="spark" size={14} />{pronta ? `Montar com ${(ia as { nome: string }).nome}` : 'Montar com IA'}</button>}</div>
    </motion.aside>
  );
}
