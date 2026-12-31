/**
 * Editor de telas (0.42): a tela de verdade do projeto, o painel do elemento escolhido e o código dele ao lado. A pessoa
 * puxa, escreve e troca a cor; o código muda junto e só é gravado no "Salvar no código".
 */
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { desktop, type RunCmd } from '../../platform';
import { nomeDaRaiz } from '../../data/comecar';
import { soltarCodigo, encaixarCodigo, useAbertos, type DadoCard } from '../../data/frotaAbertos';
import { enderecoLocal, type Aba } from '../../data/telas/gente';
import { enderecoDoProjeto, telaDoProjeto } from '../../data/telas/paginaRemota';
import type { Sessao } from '../../data/telas/sessao';
import { abrirEditor, abrirTerminal, IrCtx } from '../frota/Abertos';
import { Carregando, Estado } from '../MarcaMotion';
import { abrirLink } from '../NavDentro';
import { NovidadesRepo } from '../NovidadesRepo';
import { BotaoCarregando, CarregandoTrama } from '../plano';
import { limpo } from '../star/leitura';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';
import type { IconName } from '../icons';
import { PainelCodigo } from './Codigo';
import { Fio } from './Fio';
import { Painel } from './Painel';
import { usePedir } from './pedir';
import { Quadro } from './Quadro';
import { QuadroRemoto, useTelaRemota, type TelaRemota } from './Remoto';
import { sessaoAberta, sessaoDe, useVista, useVistaDe } from './sessoes';
import { origemDe, provado, useRodar } from './useRodar';
import '../../styles/telas.css';

type Aparelho = 'celular' | 'tablet' | 'computador';
const APARELHOS: { v: Aparelho; t: string; i: IconName; w: number; h: number }[] = [{ v: 'celular', t: 'Celular', i: 'phone', w: 390, h: 844 }, { v: 'tablet', t: 'Tablet', i: 'tablet', w: 820, h: 1180 }, { v: 'computador', t: 'Computador', i: 'monitor', w: 1280, h: 0 }];
/** Numa página do Chrome, o tamanho pedido vale lá. Num aparelho não há o que escolher: a tela é a dele. */
const NO_CHROME: Record<Aparelho, string> = { celular: 'Celular', tablet: 'Tablet', computador: 'Janela' };
/** O painel dos ajustes e a folga em volta dele. */
const LARG_PAINEL = 330;
const vezes = (n: number, um: string, mais: string) => `${n} ${n === 1 ? um : mais}`;
/** O arquivo no Editor do trama, na linha certa. Na web não há arquivo para abrir. */
const noEditor = (root: string, de: string) => (desktop?.proj ? (a: string, l: number) => abrirEditor(root, a, de, l) : undefined);
const soNeste = (s: Sessao, pedir: (t: string) => void) => () => pedir(s.pedido(true));

/** Na versão web só valem as páginas do próprio trama. */
const daqui = (u?: string) => { try { return u && new URL(u).origin === window.location.origin ? u : ''; } catch { return ''; } };
/** As telas do projeto que dá para abrir pelo endereço. As que pedem um código no endereço ficam de fora. */
function useRotas(root: string) {
  const [l, setL] = useState<{ rota: string; nome: string }[]>([]);
  useEffect(() => { let vale = true; void desktop?.proj.scan(root).then((ix) => { if (vale) setL([...new Map(ix.screens.filter((x) => x.route.startsWith('/') && !/[:[*$]/.test(x.route)).map((x) => [x.route, { rota: x.route, nome: x.title || x.route }])).values()].slice(0, 60)); }, () => undefined); return () => { vale = false; }; }, [root]);
  return l;
}

type P = { id: string; d: DadoCard; de: string; mudar: (x: Partial<DadoCard>) => void };
type Rodando = ReturnType<typeof useRodar>;
export const Telas = (p: P) => (p.d.remoto ? <TelasAoVivo {...p} /> : <TelasDoPc {...p} />);
/** O projeto que roda neste computador, com a página dentro do trama. */
function TelasDoPc(p: P) {
  const { id, d, de, mudar } = p, lembrar = useCallback((url: string) => mudar({ url }), [mudar]), r = useRodar(id, d.root ?? '', de, d.url ?? '', lembrar);
  return <Mesa {...p} r={r} />;
}
/** Na tela que está em outro lugar não há projeto para rodar daqui: quem diz como ela está é a ligação (Remoto.tsx). */
const nada = () => undefined, NAO_RODA = { fase: 'no-ar', url: '', cmd: null, erro: '', achado: false, caiu: false, deOutro: '', rodar: async () => undefined, ver: async () => undefined, olhar: nada, usar: nada, verTerminal: nada, temTerminal: false } as unknown as Rodando, SEM_ORIGENS: string[] = [];
function TelasAoVivo(p: P) {
  const { id, d } = p, root = d.root ?? '', rem = useTelaRemota(sessaoDe(id, root), d.remoto!, d.origens ?? SEM_ORIGENS, root);
  return <Mesa {...p} r={NAO_RODA} rem={rem} />;
}

function Mesa({ id, d, de, mudar, r, rem }: P & { r: Rodando; rem?: TelaRemota }) {
  const root = d.root ?? '', s = useMemo(() => sessaoDe(id, root), [id, root]), v = useVista(s), pedir = usePedir(root), rotas = useRotas(root), todas = useContext(IrCtx).telas;
  const [aberta, setPagina] = useState(() => (desktop?.proj ? '' : daqui(d.url))), pagina = rem ? rem.url : aberta, [dono, setDono] = useState<'este' | 'outro' | ''>('');
  const [aparelho, setAparelho] = useState<Aparelho>('computador'), [aba, setAba] = useState<Aba | null>(null), [pedindo, setPedindo] = useState(false), [parte, setParte] = useState(0.32);
  // a página saiu do computador (um login, um link para fora): o editor espera ela voltar, sem mexer nem guardar o endereço
  const [fora, setFora] = useState(''), [volta, setVolta] = useState(0), voltar = () => { setFora(''); setVolta((n) => n + 1); };
  const casa = useRef<HTMLDivElement>(null), corpo = useRef<HTMLDivElement>(null), palco = useRef<HTMLDivElement>(null), folha = useRef<HTMLDivElement>(null), [area, setArea] = useState({ w: 0, h: 0, todo: 0 }), [quadroFr, setQuadroFr] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => { setQuadroFr(casa.current!.closest<HTMLElement>('.fr-area')); const p = palco.current!, c = corpo.current!, mede = () => setArea({ w: p.clientWidth, h: p.clientHeight, todo: c.clientWidth }); mede(); const o = new ResizeObserver(mede); o.observe(p); o.observe(c); return () => o.disconnect(); }, []);
  useEffect(() => { if (r.url) { setPagina((p) => { try { return p && new URL(p).origin === new URL(r.url).origin ? p : r.url; } catch { return r.url; } }); setDono(''); } }, [r.url]);
  // o cartão de uma tela pediu esta janela (vista Telas): ela vai para lá. O projeto que responde nesse endereço vale como no ar
  const pedido = useRef(d.vai);
  useEffect(() => { if (rem || !d.vai || d.vai === pedido.current) return; pedido.current = d.vai; const u = desktop?.proj ? enderecoLocal(d.url ?? '') : daqui(d.url); if (!u) return; setFora(''); if (r.fase !== 'no-ar') r.usar(u); setPagina(u); }, [d.vai]); // eslint-disable-line react-hooks/exhaustive-deps
  // a página abriu: confere se ela é mesmo deste projeto, porque duas pastas podem usar a mesma porta
  const lugar = rem ? (rem.url && origemDe(rem.url)) : r.url, noAparelho = !!rem;
  const conferida = useRef(''); useEffect(() => { if (r.fase !== 'no-ar') { conferida.current = ''; setDono(''); } }, [r.fase]); useEffect(() => { if (v.fase !== 'pronta' || !desktop?.proj || conferida.current === lugar) return; conferida.current = lugar; const url = lugar; void s.deQuem().then((x) => { setDono(x); if (!noAparelho) provado(root, url, x); }); }, [v.fase, lugar, s, root, noAparelho]);
  // quem mexe na página está mexendo nesta janela: ela vem para a frente
  const frente = useCallback(() => useAbertos.getState().frente(id), [id]); useEffect(() => { if (v.el) frente(); setPedindo(false); }, [v.el?.n, frente]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const olha = () => s.mexeuNoDisco(); window.addEventListener('focus', olha); window.addEventListener('trama:arquivo-gravado', olha); return () => { window.removeEventListener('focus', olha); window.removeEventListener('trama:arquivo-gravado', olha); }; }, [s]);
  useEffect(() => { if (v.recado?.tom !== 'ok') return; const t = window.setTimeout(() => s.calar(), 6000); return () => window.clearTimeout(t); }, [v.recado, s]);

  const a = APARELHOS.find((x) => x.v === aparelho)!, m = area.w < 560 ? 10 : 18, cabe = Math.max(80, area.w - 2 * m), alto = Math.max(120, area.h - 2 * m), largura = rem ? rem.m.w : aparelho === 'computador' ? Math.max(a.w, cabe) : a.w;
  // a tela de fora aparece inteira, porque o tamanho dela não é o trama quem decide. Ela é estreita: fica para o lado, e o painel cabe sem cobrir
  const e = !area.w ? 1 : rem ? Math.min(1, cabe / largura, alto / rem.m.h) : Math.min(1, cabe / largura), altura = rem ? rem.m.h : Math.round(a.h ? Math.min(a.h, alto / e) : alto / e), sobra = area.w - largura * e, pos = { x: Math.round(rem ? Math.max(m, Math.min(sobra / 2, sobra - LARG_PAINEL)) : sobra / 2), y: Math.round(m + (alto - altura * e) / 2), e };
  // onde a página começa e quanto ela está reduzida: a barra do navegador fica em cima dela, e a página pode ter o próprio zoom
  const naTela = rem ? { x: pos.x, y: pos.y + rem.m.topo * e, e: e * rem.m.zoom } : pos;
  const solto = !!d.par, larg = Math.round(Math.max(236, Math.min(area.todo - 340, area.todo * parte))), codigo = !solto && area.todo > 600, janela = useAbertos((x) => { const j = x.janelas.find((y) => y.id === id), c = x.janelas.find((y) => y.id === d.par); return Math.max(j?.z ?? 0, c?.z ?? 0); });
  const noAr = rem ? rem.jaLigou : r.fase === 'no-ar' && !!pagina, sobraIA = v.mudancas - v.grava, rota = (() => { try { return rem?.fora ? '' : new URL(pagina).pathname; } catch { return ''; } })();
  // a lista de telas parte do endereço do projeto. Com a tela de fora dele, parte de casa, e só se o trama consegue levar até lá
  const daCasa = rem ? (rem.fora ? (rem.leva ? rem.casa : '') : pagina) : pagina;

  const teclas = (k: React.KeyboardEvent) => {
    const x = k.target as HTMLElement; if (x.closest('input,textarea,select,[contenteditable]')) return; const c = k.ctrlKey || k.metaKey, l = k.key.toLowerCase(), pega = () => { k.preventDefault(); k.stopPropagation(); };
    if (k.key === 'Escape' && v.el) { pega(); s.soltar(); }
    // gravar, desfazer e refazer: o trama atende direto, sem passar pela página
    else if (v.modo === 'editar' && c && !k.altKey && /^[zys]$/.test(l)) { pega(); void s.atalho(l === 's' ? 'salvar' : l === 'y' || k.shiftKey ? 'refazer' : 'desfazer'); }
    else if (v.modo === 'editar' && /^Arrow/.test(k.key) && v.el && !x.closest('.tc-linhas')) { pega(); s.tecla(k); }
  };
  const dividir = (k: React.PointerEvent<HTMLElement>) => {
    if (k.button) return; const el = k.currentTarget, b = corpo.current!.getBoundingClientRect(); el.setPointerCapture(k.pointerId); k.preventDefault();
    const anda = (q: PointerEvent) => setParte(Math.max(0.16, Math.min(0.7, (b.right - q.clientX) / b.width))), solta = () => { el.removeEventListener('pointermove', anda); el.removeEventListener('pointerup', solta); el.removeEventListener('pointercancel', solta); };
    el.addEventListener('pointermove', anda); el.addEventListener('pointerup', solta); el.addEventListener('pointercancel', solta);
  };
  const avisoDeFora = rem && AvisoDaLigacao({ rem, guardou: v.mudancas > 0, outro: dono === 'outro' && !v.recado, minha: (o) => mudar({ origens: [...new Set([...(d.origens ?? []), o])] }) });
  const recadoIA = () => { if (v.falta.length) pedir(s.pedido()); else if (v.el) setPedindo(true); else pedir(''); s.calar(); };

  return (
    <div ref={casa} className="tl" tabIndex={-1} onKeyDown={teclas}>
      <div className="tl-ops">
        {rem && !rem.chrome ? <span className="tl-onde" title={nomeDoLugar(rem)}><Icon name="phone" size={14} /><b>{nomeDoLugar(rem)}</b></span>
          : <div className="seg" role="radiogroup" aria-label="Largura da tela">{APARELHOS.map((x) => <button key={x.v} role="radio" aria-checked={x.v === aparelho} className={x.v === aparelho ? 'on' : ''} disabled={!!rem && rem.fase !== 'ligada'} onClick={() => setAparelho(x.v)} title={rem && x.v === 'computador' ? 'Do tamanho da janela do Chrome' : `${x.t}, ${x.w} de largura`}><Icon name={x.i} size={14} /><span>{rem ? NO_CHROME[x.v] : x.t}</span></button>)}</div>}
        <div className="seg" role="radiogroup" aria-label="O que o clique faz">{([['editar', 'Editar', 'cursor', 'O clique escolhe uma parte da tela para mexer'], ['usar', 'Usar', 'hand', 'O clique usa a página: abre links, menus e telas']] as const).map(([x, t, i, q]) => <button key={x} role="radio" aria-checked={v.modo === x} className={v.modo === x ? 'on' : ''} title={q} disabled={!noAr} onClick={() => s.modo(x)}><Icon name={i} size={14} /><span>{t}</span></button>)}</div>
        {rotas.length > 1 && noAr && !!daCasa && (!rem || rem.fase === 'ligada') && <label className="tl-rota" title="Ir para outra tela"><Icon name="route" size={13} /><select aria-label="Tela aberta" value={rotas.some((x) => x.rota === rota) ? rota : ''} onChange={(x) => { if (rem) { const u = telaDoProjeto(x.target.value, daCasa, d.origens, !rem.chrome); if (u) rem.ir(u); return; } const u = enderecoLocal(new URL(x.target.value, pagina).href) || (desktop?.proj ? '' : new URL(x.target.value, pagina).href); if (!u) return; setPagina(u); mudar({ url: u }); }}>{!rotas.some((x) => x.rota === rota) && <option value="">{rem?.fora ? 'Ir para uma tela' : rota || '/'}</option>}{rotas.map((x) => <option key={x.rota} value={x.rota}>{x.nome}</option>)}</select></label>}
        {todas && root && <button className="btn i g tl-todas" onClick={() => todas(root)} aria-label="Ver todas as telas do projeto" title="Ver todas as telas do projeto, cada uma num cartão"><Icon name="grid" size={15} /></button>}
        {root && !root.startsWith('frota:') && <NovidadesRepo root={root} nome={nomeDaRaiz(root)} compacto />}
        <span className="tl-voltas"><button className="btn i g" disabled={!v.desfaz || v.fase !== 'pronta'} onClick={() => void s.desfazer()} aria-label="Desfazer" title="Desfazer (Ctrl+Z)"><Icon name="undo" size={15} /></button><button className="btn i g" disabled={!v.refaz || v.fase !== 'pronta'} onClick={() => void s.refazer()} aria-label="Refazer" title="Refazer (Ctrl+Shift+Z)"><Icon name="redo" size={15} /></button></span>
        <span className="grow" />
        {v.mudancas > 0 && <span className="tl-conta" aria-live="polite">{vezes(v.mudancas, 'mudança', 'mudanças')}</span>}
        {v.mudancas > 0 && <button className="btn tl-tudo" disabled={v.fase !== 'pronta'} onClick={() => void s.desfazerTudo()}>Desfazer tudo</button>}
        {sobraIA > 0 && <button className="btn" onClick={() => pedir(s.pedido())} title="O trama não tem certeza de onde escrever. Um agente escreve no lugar certo."><Icon name="spark" size={14} />{v.grava ? `Pedir ${sobraIA} à IA` : 'Pedir à IA'}</button>}
        <BotaoCarregando className="btn p" carregando={v.fase === 'salvando'} disabled={!v.grava || v.fase !== 'pronta'} onClick={() => { casa.current?.focus({ preventScroll: true }); void s.salvar(); }} title={v.grava ? `Grava em ${s.porSalvar().join(' e ')} (Ctrl+S)` : 'Nada para salvar ainda'}><Icon name="list" size={14} />Salvar no código</BotaoCarregando>
      </div>
      <div ref={corpo} className={`tl-corpo${solto || !codigo ? ' so' : ''}`} style={codigo ? { gridTemplateColumns: `minmax(0, 1fr) ${larg}px` } : undefined}>
        <div ref={palco} className={`tl-palco${v.modo === 'usar' ? ' usa' : ''}`}>
          {rem ? noAr && area.w > 0 && <div className={`tl-folha ${rem.chrome ? aparelho : 'celular'}`} style={{ left: pos.x, top: pos.y, width: largura * e, height: altura * e }} onPointerDownCapture={frente}><QuadroRemoto s={s} r={rem} w={largura * e} h={altura * e} cabe={{ w: Math.min(cabe, largura), h: Math.min(alto, altura) }} modo={v.modo} escrevendo={v.escrevendo} tamanho={rem.chrome && aparelho !== 'computador' ? { w: a.w, h: a.h } : null} /><i ref={folha} className="tl-pagina" style={{ top: rem.m.topo * e }} aria-hidden /></div>
            : noAr && area.w > 0 && <div ref={folha} className={`tl-folha ${aparelho}`} style={{ left: pos.x, top: pos.y, width: largura * e, height: altura * e }}><Quadro key={volta} s={s} url={pagina} largura={largura} altura={altura} escala={e} puxando={v.puxando} aoTocar={frente} aoFalhar={() => void r.ver()} aoNavegar={(u) => { setPagina(u); mudar({ url: u }); }} aoFora={setFora} /></div>}
          {!rem && noAr && v.fase === 'abrindo' && !r.caiu && !fora && <div className="tl-espera"><CarregandoTrama detalhe="Abrindo a tela do projeto" /></div>}
          {rem?.fase === 'escolher' && <QualPagina rem={rem} origens={d.origens} />}
          {!noAr && (rem ? rem.fase !== 'escolher' && <Ligando rem={rem} /> : <Parado r={r} root={root} de={de} />)}
          {noAr && v.el && v.modo === 'editar' && v.fase !== 'abrindo' && <Painel s={s} v={v} area={area} folha={naTela} aba={aba} aoAbrir={setAba} pedindo={pedindo} aoPedir={setPedindo} mandar={(t) => pedir(s.pedido(false, t))} />}
          {noAr && rem?.fase !== 'escolher' && (avisoDeFora ?? (fora ? <Faixa tom="atencao" acao={<button className="btn sm" onClick={voltar}>Voltar ao projeto</button>}>Esta página é de fora do projeto ({lugarDe(fora)}). Aqui o editor não mexe. {v.mudancas ? 'Suas mudanças continuam guardadas.' : ''}</Faixa>
            : r.caiu ? <Faixa tom="atencao" acao={<><button className="btn sm" onClick={() => void r.rodar()}>Rodar de novo</button>{r.temTerminal && <button className="btn sm" onClick={r.verTerminal}><Icon name="terminal" size={13} />Ver o terminal</button>}</>}>O servidor do projeto parou. {v.mudancas ? 'Suas mudanças continuam guardadas aqui.' : ''}</Faixa>
            : dono === 'outro' && !rem ? <Faixa tom="atencao" acao={<button className="btn sm" onClick={() => void r.rodar()}>Rodar este projeto</button>}>Quem está no ar neste endereço é outro projeto.</Faixa>
              : v.recado && <Faixa tom={v.recado.tom} acao={v.recado.ia ? <button className="btn sm" onClick={recadoIA}><Icon name="spark" size={13} />Pedir à IA</button> : null} fechar={() => s.calar()}>{v.recado.texto}</Faixa>))}
        </div>
        {codigo && <><i className="tl-divisa" style={{ right: larg - 4 }} role="separator" aria-orientation="vertical" aria-label="Largura do código" title="Arraste para dar mais espaço. Dois cliques voltam ao normal." onPointerDown={dividir} onDoubleClick={() => setParte(0.32)} />
          <PainelCodigo de={id} v={v} aoSoltar={() => soltarCodigo(id, larg)} aoVer={(x) => s.verArquivo(x)} aoAbrir={noEditor(root, de)} aoPedirSoAqui={soNeste(s, pedir)} /></>}
        {v.el && v.codigo && v.modo === 'editar' && noAr && (codigo || solto) && <Fio key={d.par ?? ''} id={id} s={s} folha={folha} palco={palco} escala={naTela.e} pulso={v.pulso} mudou={v.codigo.mudou} area={solto ? quadroFr : null} z={21 + janela} />}
      </div>
    </div>
  );
}

/** Como a pessoa conhece o lugar em que a tela está. */
const nomeDoLugar = ({ onde }: TelaRemota) => ('porta' in onde ? 'Chrome deste computador' : [onde.nome, onde.pacote].filter(Boolean).join(' · ') || 'Aparelho');
/** O que há com a tela que está em outro lugar. Nulo: nada a dizer, e vale o recado do editor. */
function AvisoDaLigacao({ rem, guardou, outro, minha }: { rem: TelaRemota; guardou: boolean; outro: boolean; minha: (origem: string) => void }): ReactNode {
  const calma = guardou ? ' Suas mudanças continuam guardadas aqui.' : '';
  if (rem.fase === 'ligando') return <div className="tl-faixa" role="status"><Carregando texto="Ligando de novo" tam="p" /></div>;
  if (rem.fase !== 'ligada') return <Faixa tom="atencao" acao={<button className="btn sm" onClick={rem.ligar}><Icon name="reload" size={13} />Ligar de novo</button>}>{rem.erro || (rem.chrome ? 'A ligação com o Chrome caiu.' : 'A ligação com o aparelho caiu.')}{calma}</Faixa>;
  if (rem.aviso) return <Faixa tom="atencao">{rem.chrome ? 'A página abriu um aviso e espera a sua resposta. Responda na janela do Chrome.' : 'O app abriu um aviso e espera a sua resposta. Responda no aparelho.'}</Faixa>;
  if (rem.muda) return <Faixa tom="atencao">{rem.chrome ? 'O Chrome parou de mostrar esta página. Deixe ela na frente e visível, com as duas janelas lado a lado.' : 'O app não está na frente. Abra ele no aparelho para continuar.'}{calma}</Faixa>;
  if (rem.calada) return <Faixa tom="atencao" acao={<button className="btn sm" onClick={rem.denovo}><Icon name="reload" size={13} />Tentar de novo</button>}>{rem.chrome ? 'O projeto não abriu no Chrome. Veja se ele está rodando.' : 'O projeto não abriu no aparelho. Veja se ele está rodando e se o aparelho chega até ele.'}{calma}</Faixa>;
  if (rem.fora) {
    const ver = rem.tapada && !/^(?:about|chrome):/.test(rem.fora) && <button className="btn sm" onClick={rem.mostrar} title="O trama passa a mostrar esta página e a mandar o mouse e o teclado para ela">Ver assim mesmo</button>;
    if (rem.parece === 'pronto') return <Faixa tom="atencao" acao={ver}>Este app traz a tela dentro dele: dá para ver, mas não para editar. Para editar, abra nele o endereço em que o projeto roda.</Faixa>;
    if (rem.parece === 'talvez') { const { origin, host } = new URL(rem.fora); return <Faixa tom="atencao" acao={<><button className="btn sm" onClick={() => minha(origin)}>É o meu projeto</button>{ver}</>}>A tela está em {host}{enderecoLocal(rem.fora) ? ', um endereço do próprio aparelho' : ''}. Se for o endereço do seu projeto, o editor pode mexer nela.</Faixa>; }
    const volta = rem.naoFoi || !rem.leva ? (rem.casa ? ` Volte para o projeto ${rem.chrome ? 'no Chrome' : 'pelo aparelho'}.` : ' Abra nela o endereço em que o projeto roda.') : '';
    return <Faixa tom="atencao" acao={<>{rem.leva && !rem.naoFoi && <button className="btn sm" onClick={() => rem.ir(rem.casa)} title="Abre o projeto nesta mesma página">Ir para o projeto</button>}{ver}</>}>{/^https?:/.test(rem.fora) ? `Esta página é de fora do projeto (${lugarDe(rem.fora)}). Aqui o editor não mexe.` : 'Esta tela ainda não é do seu projeto.'}{volta}{calma}</Faixa>;
  }
  if (rem.naoFoi) return <Faixa tom="atencao" fechar={() => rem.sobre({ naoFoi: false })}>Não deu para levar a tela até lá. Abra o endereço direto {rem.chrome ? 'no Chrome' : 'no aparelho'}.</Faixa>;
  return outro ? <Faixa tom="atencao">Esta tela não é do projeto escolhido. Para trocar, feche a janela e escolha outra pasta no APK Star.</Faixa> : null;
}
/** A primeira ligação: a caminho, ou o que faltou para ela. */
const Ligando = ({ rem }: { rem: TelaRemota }) => <div className="tl-espera">{rem.fase === 'ligando' ? <CarregandoTrama detalhe={rem.chrome ? 'Ligando no Chrome' : 'Ligando na tela do aparelho'} /> : <Estado tipo="erro" titulo="A tela não abriu." texto={rem.erro} acao={<button className="btn p" onClick={rem.ligar}><Icon name="reload" size={14} />Tentar de novo</button>} />}</div>;

/** Há mais de uma página aberta lá. O trama não entra em nenhuma antes de a pessoa dizer qual. */
function QualPagina({ rem, origens }: { rem: TelaRemota; origens?: string[] }) {
  return (
    <div className="tl-espera"><section className="tl-paginas">
      <Titulo tom="atencao" icone="monitor" dica="O trama só liga na que você escolher. As outras ficam como estão." lado={<button className="btn g i" onClick={rem.ligar} aria-label="Ver as páginas de novo" title="Ver de novo"><Icon name="reload" size={14} /></button>}>Qual página é a do projeto?</Titulo>
      <ul>{rem.paginas.map((p) => { const nossa = !!enderecoDoProjeto(p.url, origens, !rem.chrome), url = limpo(p.url, 200); return <li key={p.id}><button onClick={() => rem.escolher(p)} title={url}><Icon name={nossa ? 'folder' : 'globe'} size={16} /><span><b>{limpo(p.titulo, 80) || 'Página sem título'}</b><small>{url.replace(/^https?:\/\//, '')}</small></span></button></li>; })}</ul>
    </section></div>
  );
}

/** O nome do site de um endereço, para mostrar à pessoa. */
const lugarDe = (u: string) => { try { return new URL(u).hostname; } catch { return 'outro endereço'; } };
/** Um recado em cima da página: o que aconteceu e o que dá para fazer. */
function Faixa({ tom, acao, fechar, children }: { tom: 'ok' | 'atencao' | 'erro'; acao?: ReactNode; fechar?: () => void; children: ReactNode }) {
  return <div className={`tl-faixa ${tom}`} role={tom === 'erro' ? 'alert' : 'status'}><Icon name={tom === 'ok' ? 'ok' : 'alert'} size={15} /><span>{children}</span>{acao}{fechar && <button className="tl-fecha" onClick={fechar} aria-label="Fechar o recado"><Icon name="x" size={13} /></button>}</div>;
}

/* ---------- o projeto ainda não está no ar ---------- */
function Parado({ r, root, de }: { r: Rodando; root: string; de: string }) {
  const [digitado, setDigitado] = useState(''), [erro, setErro] = useState(''), [demora, setDemora] = useState(false), cmd = r.cmd;
  useEffect(() => { setDemora(false); if (r.fase !== 'subindo') return; const t = window.setTimeout(() => setDemora(true), 9000); return () => window.clearTimeout(t); }, [r.fase]);
  const conta = (c: RunCmd | null) => c && <code className="tl-cmd">{[c.instalar, c.comando].filter(Boolean).join(' && ')}</code>, abrir = (e: React.FormEvent) => { e.preventDefault(); const u = enderecoLocal(digitado); if (u) r.usar(u); else setErro('Só abro endereços deste computador, como localhost:5173.'); };
  const endereco = <form className="tl-end" onSubmit={abrir}><label><span>Já está rodando? Escreva o endereço.</span><input className="field" value={digitado} onChange={(e) => { setDigitado(e.target.value); setErro(''); }} placeholder="localhost:5173" spellCheck={false} /></label><button className="btn" disabled={!digitado.trim()}>Abrir</button>{erro && <small role="alert">{erro}</small>}</form>;
  return (
    <div className="tl-espera">
      {r.fase === 'vendo' && <CarregandoTrama detalhe="Procurando o projeto no ar" />}
      {r.fase === 'subindo' && <><CarregandoTrama detalhe={demora ? 'A primeira vez demora mais: o projeto baixa o que precisa.' : 'Rodando o projeto neste computador'} />{conta(cmd)}{r.temTerminal && <button className="btn sm" onClick={r.verTerminal}><Icon name="terminal" size={13} />Ver o terminal</button>}{demora && endereco}</>}
      {r.fase === 'parado' && <><Estado tipo="vazio" titulo="O projeto está parado." texto={r.deOutro ? 'O endereço de sempre deste projeto está com outro projeto. Ao rodar, este pode abrir em outro endereço.' : 'Para mostrar a tela de verdade, o trama roda o projeto neste computador. É o mesmo comando que você usaria no terminal.'} acao={<><button className="btn p" onClick={() => void r.rodar()}><Icon name="play" size={14} />Rodar o projeto</button>{r.temTerminal && <button className="btn" onClick={r.verTerminal}><Icon name="terminal" size={13} />Ver o terminal</button>}</>} />{conta(cmd)}{endereco}</>}
      {r.fase === 'falta' && cmd && <Estado tipo="vazio" titulo={`Falta ${cmd.falta === 'node' ? 'o Node.js' : `o ${cmd.falta}`} neste computador.`} texto={cmd.falta === 'node' ? 'O projeto precisa dele para rodar. Instale e volte aqui.' : 'O projeto usa este programa para rodar. O trama instala, ou tenta com o npm.'} acao={cmd.falta === 'node' ? <><button className="btn p" onClick={() => void abrirLink('https://nodejs.org/pt/download')}>Baixar o Node.js</button><button className="btn" onClick={() => void r.ver()}>Já instalei</button></> : <>{cmd.instalarGerenciador && <button className="btn p" onClick={() => void r.rodar('instalar')} title={cmd.instalarGerenciador}>Instalar e rodar</button>}{cmd.alternativa && <button className="btn" onClick={() => void r.rodar('npm')} title={cmd.alternativa.comando}>Rodar com o npm</button>}</>} />}
      {r.fase === 'falhou' && <Estado tipo="erro" titulo="O projeto não subiu." texto="O motivo está no terminal. Se for um erro do código, um agente conserta." acao={<><button className="btn p" onClick={() => void r.rodar()}>Tentar de novo</button><button className="btn" onClick={r.verTerminal}><Icon name="terminal" size={13} />Ver o terminal</button></>} />}
      {r.fase === 'sem-comando' && <><Estado tipo="vazio" titulo="Não achei como rodar este projeto." texto={r.erro || 'Rode do seu jeito no terminal e escreva o endereço aqui.'} acao={<button className="btn p" onClick={() => abrirTerminal(root, de)}><Icon name="terminal" size={13} />Abrir o terminal</button>} />{endereco}</>}
    </div>
  );
}

/** O código da tela numa janela própria. O fio continua ligando as duas. */
export function CodigoSolto({ id, d, de }: { id: string; d: DadoCard; de: string }) {
  const par = d.par ?? '', s = sessaoAberta(par), v = useVistaDe(s), root = d.root ?? '', pedir = usePedir(root);
  if (!s || !v) return <p className="fr-dica">A tela deste código foi fechada.</p>;
  return <PainelCodigo de={par} v={v} solto aoSoltar={() => encaixarCodigo(id)} aoVer={(x) => s.verArquivo(x)} aoAbrir={noEditor(root, de)} aoPedirSoAqui={soNeste(s, pedir)} />;
}
