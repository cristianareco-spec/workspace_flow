/**
 * Frota (0.41), modo Workspace. São três quadros com a mesma linguagem: a teia das tarefas, uma tarefa por dentro
 * (cada passo que o agente deu) e um projeto por dentro (as pastas ligadas pelo que usam). O endereço guarda onde
 * a pessoa está (`dentro=t:id` ou `dentro=p:pasta`), então dá para voltar e para abrir direto. Num projeto, `ver` troca as
 * pastas pelo mapa do código, os dados e o que mudou (ProjetoPorDentro.tsx).
 * As contas ficam em src/data/frotaTeia.ts e frotaDentro.ts; o movimento, em Palco.tsx, e a câmera, em useCamera.ts.
 * Com a conversa com a IA aberta, tudo se arruma na parte que ela não cobre (useCoberto.ts).
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { desktop, type ProjectIndex, type ProjProgress, type TarefaFrota } from '../../platform';
import { LARG, montarTeia, SEM_LUGARES, tamanhoAberto, type NoTeia, type XY } from '../../data/frotaTeia';
import { MEDIDA, montarProjeto, montarTarefa, PASTA_ABERTA, type NoDentro } from '../../data/frotaDentro';
import { idDe, useAbertos } from '../../data/frotaAbertos';
import { emAndamento, nomesDeProjeto, situacao } from '../../data/frota';
import { camadasDaTarefa, camadasDaTeia, camadasDasPropostas, camadasDoProjeto } from '../../data/frotaEspaco';
import { useFrotaIA, type PropostaFrota } from '../../data/frotaIA';
import { pedidoDe, type Olhar } from '../../data/frotaPorDentro';
import { lembrarProjetos, useProjetosFrota } from '../../data/frotaStore';
import { abrirPreparo } from '../../data/preparoStore';
import { DEMO_INDEX } from '../../data/projectBoard';
import { fraseDoErro } from '../../data/voz';
import { enviado, useRascunho } from '../../data/rascunhos';
import { Estado } from '../MarcaMotion';
import { CarregandoTrama } from '../plano';
import { Icon } from '../ui';
import { AbrirArquivo } from './PainelTarefa';
import { IrCtx, Janelas, type Ir } from './Abertos';
import { AchouTelas } from '../telas/AchouTelas';
import { CenaCtx, TIPOS_DENTRO, TIPOS_TEIA, type Cena } from './Nos';
import { Palco, type FioPalco, type NoPalco } from './Palco';
import type { Camadas } from './useCamera';
import { CobertoCtx, useCoberto } from './useCoberto';
import { useQuieto } from '../useQuieto';
import { esquecerCopias } from '../../data/porSalvar';
import { Comando, medeBarra, useAltura } from './Comando';
import { mandar, type Rascunho, passar } from './acoes';
import { SeletorAgente, useParaQuem } from './QuemFaz';
import { TopoDentro } from './TopoDentro';
import '../../styles/frota-teia.css';
import '../../styles/frota-dentro.css';

const ProjetoPorDentro = lazy(() => import('./ProjetoPorDentro').then((m) => ({ default: m.ProjetoPorDentro })));
const TelasDoProjeto = lazy(() => import('../telas/TelasDoProjeto').then((m) => ({ default: m.TelasDoProjeto })));

const CHAVE = 'trama.frota.teia';
const lerMovidos = (): Record<string, XY> => { try { const x = JSON.parse(localStorage.getItem(CHAVE) ?? '{}'); return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x as Record<string, XY>).filter(([, v]) => Number.isFinite(v?.x) && Number.isFinite(v?.y))) : {}; } catch { return {}; } };
const guardarMovidos = (m: Record<string, XY>) => { try { if (Object.keys(m).length) localStorage.setItem(CHAVE, JSON.stringify(m)); else localStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ } };

type Props = { lista: TarefaFrota[]; agora: number; /** Tarefa pedida pelo endereço (aviso, chat): abre no próprio quadro. */ aberta: string; arquivo: string; /** Onde a pessoa está: '' na teia, 't:id' ou 'p:pasta'. */ dentro: string; /** Dentro de um projeto: a vista, a cópia de que agente e a peça. */ olhar: Olhar; irPara: (dentro: string, olhar?: Olhar, troca?: boolean) => void; esquecer: () => void; nova: (r?: Rascunho) => void };
const GOTA = { inicio: { opacity: 0, scale: 0.96 }, fica: { opacity: 1, scale: 1 }, sai: { opacity: 0, scale: 1.05 } };

export function Workspace({ lista, agora, aberta, arquivo, dentro, olhar, irPara, esquecer, nova }: Props) {
  const [area, setArea] = useState<HTMLElement | null>(null), [tudo, setTudo] = useState(false), quieto = useQuieto(), cob = useCoberto(area);
  // de dentro de uma tarefa ou de um projeto, o botão das propostas volta à teia e a câmera vai até elas
  const [ver, setVer] = useState(false), viu = useCallback(() => setVer(false), []);
  const ir = useMemo<Ir>(() => ({ naTeia: !dentro, dentroTarefa: (id) => { useAbertos.getState().fechar(idDe({ k: 'tarefa', id })); irPara(`t:${id}`); }, dentroProjeto: (r) => irPara(`p:${r}`), mudou: (x) => irPara(`p:${x.raiz}`, { ver: 'mudou', lente: x.id }), telas: (r) => irPara(`p:${r}`, { ver: 'telas' }) }), [irPara, dentro]);
  const cena = useMemo<Cena>(() => ({ agora, lista, nova, tudo: () => setTudo(true) }), [agora, lista, nova]);
  const abrirArquivo = useCallback((t: TarefaFrota, a: string) => { useAbertos.getState().janela({ k: 'arquivo', id: t.id, arquivo: a }); }, []);
  useEffect(() => { const copias = new Set(lista.filter((t) => !t.juntada).map((t) => t.id)); useAbertos.getState().limpar(new Set(lista.map((t) => t.id)), copias); esquecerCopias(copias); }, [lista]);
  useEffect(() => { setTudo(false); }, [dentro]);
  const t = dentro.startsWith('t:') ? lista.find((x) => x.id === dentro.slice(2)) : undefined, root = dentro.startsWith('p:') ? dentro.slice(2) : '';
  const nomeProj = root ? lista.find((x) => x.raiz === root)?.projeto ?? (root === 'exemplo' ? LOJA.name : root.split(/[\\/]/).filter(Boolean).pop() ?? root) : t?.projeto ?? '';
  const trazidos = useProjetosFrota(), propostas = useFrotaIA((s) => s.propostas.length), vazia = !propostas && !lista.length && !trazidos.length;
  const doProjeto = useMemo(() => (root ? lista.filter((x) => x.raiz === root || (root === 'exemplo' && x.exemplo)) : []), [lista, root]), noProjeto = useCallback((o: Olhar, troca?: boolean) => irPara(`p:${root}`, o, troca), [irPara, root]);
  // `lente`: a tarefa cuja cópia se vê no lugar do projeto. Depois que ela entra no projeto ou é descartada, a cópia não existe mais
  const lente = olhar.lente ? doProjeto.find((x) => x.id === olhar.lente && !x.juntada) : undefined, porDentro = !!root && !!olhar.ver, telas = porDentro && olhar.ver === 'telas';
  const onde = t ? dentro : root ? `${dentro}${telas ? '|telas' : porDentro ? '|codigo' : ''}` : 'teia', avisos = propostas ? 1 : 0, verPropostas = () => { setVer(true); irPara(''); };
  return (
    <IrCtx.Provider value={ir}><CenaCtx.Provider value={cena}><AbrirArquivo.Provider value={abrirArquivo}><CobertoCtx.Provider value={cob}>
      <div className="fr-area" ref={setArea} style={{ '--cob-e': `${cob.esq}px`, '--cob-d': `${cob.dir}px` } as React.CSSProperties}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={onde} className="fr-cena" variants={GOTA} initial={quieto ? false : 'inicio'} animate="fica" exit={quieto ? undefined : 'sai'} transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}>
            {t ? <Tarefa t={t} agora={agora} tudo={tudo} avisos={avisos} /> : telas ? <Suspense fallback={<div className="fr-ws fr-vazio"><CarregandoTrama /></div>}><TelasDoProjeto key={root} root={root} nome={nomeProj} tarefas={doProjeto} olhar={olhar} lente={lente} ir={noProjeto} verTarefa={ir.dentroTarefa}>{lente ? <Recado t={lente} agora={agora} /> : <Comando projeto={root} onAjustar={nova} onCriada={() => {}} />}</TelasDoProjeto></Suspense> : porDentro ? <Suspense fallback={<div className="fr-ws fr-vazio"><CarregandoTrama /></div>}><ProjetoPorDentro key={root} root={root} nome={nomeProj} tarefas={doProjeto} olhar={olhar} lente={lente} ir={noProjeto} verTarefa={ir.dentroTarefa}>{lente ? <Recado t={lente} agora={agora} /> : <Comando projeto={root} onAjustar={nova} onCriada={() => {}} />}</ProjetoPorDentro></Suspense>
              : root ? <Projeto key={root} root={root} tarefas={doProjeto} nova={nova} avisos={avisos} /> : <Teia lista={lista} agora={agora} aberta={aberta} arquivo={arquivo} esquecer={esquecer} nova={nova} irPara={irPara} ver={ver} viu={viu} />}
          </motion.div>
        </AnimatePresence>
        <div className="fr-livre">
          <TopoDentro root={root} nome={nomeProj} tarefas={doProjeto} olhar={olhar} lente={lente} ir={noProjeto} agora={agora} propostas={porDentro && propostas > 0 && <VerPropostas n={propostas} ver={verPropostas} />}>{!(onde === 'teia' && vazia) && <nav className="float cv-float tt-onde" aria-label="Onde você está">
            {t || root ? <>
              <button className="btn g sm" onClick={() => irPara('')}><Icon name="back" size={13} />Frota</button>
              {t && <><i>/</i><button className="btn g sm ell" onClick={() => irPara(`p:${t.raiz}`)}>{nomeProj}</button></>}
              <i>/</i><b className="ell" title={t?.titulo ?? root}>{t?.titulo ?? nomeProj}</b>
            </> : <AbrirProjeto lista={lista} irPara={irPara} />}
          </nav>}</TopoDentro>
          {(t || (root && !porDentro)) && propostas > 0 && <div className="tt-avisos"><VerPropostas n={propostas} ver={verPropostas} /></div>}
          {root && !porDentro && <AchouTelas key={root} root={root} ver={() => noProjeto({ ver: 'telas' })} />}
        </div>
        <Janelas lista={lista} agora={agora} area={area} />
      </div>
    </CobertoCtx.Provider></AbrirArquivo.Provider></CenaCtx.Provider></IrCtx.Provider>
  );
}
/** `de`: quantas são ao todo. Quando só algumas cabem ao lado da conversa, o botão conta as outras. */
const VerPropostas = ({ n, de = n, ver }: { n: number; de?: number; ver: () => void }) => <button className="float tt-ir ia" onClick={ver}><Icon name="spark" size={13} /><span>{n === 1 ? `Ver a ${n < de ? 'outra ' : ''}proposta da IA` : `Ver as ${n < de ? 'outras ' : ''}${n} propostas da IA`}</span><Icon name="arrow" size={13} /></button>;

/** Projetos que a pessoa já usou aqui, ou uma pasta nova do computador. */
export function AbrirProjeto({ lista, irPara }: { lista: TarefaFrota[]; irPara: (d: string) => void }) {
  const [abre, setAbre] = useState(false), caixa = useRef<HTMLDivElement>(null);
  const trazidos = useProjetosFrota(), l = nomesDeProjeto(desktop?.frota ? trazidos : lista.length ? [[lista[0].raiz, lista[0].projeto]] : [['exemplo', LOJA.name]]);
  useEffect(() => { if (!abre) return; const f = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAbre(false); }; window.addEventListener('pointerdown', f, true); return () => window.removeEventListener('pointerdown', f, true); }, [abre]);
  const pasta = async () => { setAbre(false); const r = await desktop?.proj?.pick(); if (r) { if (desktop?.frota) lembrarProjetos([r]); irPara(`p:${r}`); } };
  if (!l.length) return <button className="btn" onClick={() => abrirPreparo('comecar')}><Icon name="folder" size={14} />Trazer um projeto</button>;
  return (
    <div className="tt-proj" ref={caixa} onKeyDown={(e) => { if (e.key === 'Escape') setAbre(false); }}>
      <button className="btn g sm" aria-expanded={abre} aria-haspopup="menu" onClick={() => setAbre(!abre)}><Icon name="folder" size={13} />Abrir um projeto<Icon name="chev-d" size={12} /></button>
      {abre && <div className="tt-menu" role="menu">{l.map(([r, n]) => <button key={r} role="menuitem" title={r} onClick={() => { setAbre(false); irPara(`p:${r}`); }}><Icon name="folder" size={13} /><span className="ell">{n}</span></button>)}<button role="menuitem" disabled={!desktop?.proj} onClick={() => void pasta()}><Icon name="open" size={13} />Escolher uma pasta</button><button role="menuitem" onClick={() => { setAbre(false); abrirPreparo('comecar'); }}><Icon name="plus" size={13} />Novo projeto</button></div>}
    </div>
  );
}

/* ---------- a teia das tarefas ---------- */
function Teia({ lista, agora, aberta, arquivo, esquecer, nova, irPara, ver, viu }: Pick<Props, 'lista' | 'agora' | 'aberta' | 'arquivo' | 'esquecer' | 'nova' | 'irPara'> & { /** Pediram para ver as propostas da IA. */ ver: boolean; viu: () => void }) {
  const propostas = useFrotaIA((s) => s.propostas), aqui = useAbertos((s) => s.aqui), tamanhos = useAbertos((s) => s.tam), projetos = useProjetosFrota();
  const [movidos, setMovidos] = useState(lerMovidos), [mostrar, setMostrar] = useState<{ id: string; vez: number } | null>(null);
  const lugares = useRef(SEM_LUGARES), vez = useRef(0); // onde cada cartão está: ninguém troca de lugar porque outro mudou
  const montar = useCallback((alturas: Map<string, number>) => { const x = montarTeia(lista, { propostas, agora, alturas, movidos, abertos: aqui, tamanhos, lugares: lugares.current, projetos }); lugares.current = x.lugares; return x as unknown as { nos: NoPalco[]; fios: FioPalco[] }; }, [lista, propostas, agora, movidos, aqui, tamanhos, projetos]);
  // aberto, vale a largura que a pessoa deu ao cartão
  const largTeia = useCallback((n: NoPalco) => (n.data.aberto ? tamanhoAberto(n.id, tamanhos).w : LARG[n.type as NoTeia['type']]), [tamanhos]);
  const levar = useCallback((id: string) => setMostrar({ id, vez: ++vez.current }), []);
  // a IA propôs: a câmera traz as propostas e o projeto delas. Fora da vista, um botão espera a pessoa
  const [juntos, setJuntos] = useState<{ quais: Camadas; vez: number; so?: boolean } | null>(null), [longe, setLonge] = useState<string[]>([]), vistas = useRef<Set<string> | null>(null);
  const juntar = useCallback((l: PropostaFrota[], so: boolean, todas = l) => { const [a, b] = [l, todas].map((x) => x.map((p) => `i:${p.id}`)); setJuntos((j) => ({ quais: (nos) => camadasDasPropostas(nos as unknown as NoTeia[], a, b), vez: (j?.vez ?? 0) + 1, so })); }, []);
  useEffect(() => {
    const antes = vistas.current, novas = propostas.filter((p) => antes && !antes.has(p.id)); vistas.current = new Set(propostas.map((p) => p.id)); if (novas.length) juntar(novas, true);
  }, [propostas, juntar]);
  useEffect(() => { if (ver) { juntar(propostas, false); viu(); } }, [ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const vigia = useMemo(() => ({ ids: propostas.map((p) => `i:${p.id}`), longe: (l: string[]) => setLonge((a) => (a.join() === l.join() ? a : l)) }), [propostas]), fora = propostas.filter((p) => longe.includes(`i:${p.id}`));
  const camadas = useCallback<Camadas>((nos) => camadasDaTeia(nos as unknown as NoTeia[], agora), [agora]);
  // veio de um aviso ou do chat: abre a tarefa pedida, uma vez
  useEffect(() => { if (!aberta) return; if (arquivo) useAbertos.getState().janela({ k: 'tarefa', id: aberta, arquivo }); else useAbertos.getState().abrirAqui(`t:${aberta}`); levar(`t:${aberta}`); esquecer(); }, [aberta, arquivo, esquecer, levar]);
  // posição guardada de cartão que não existe mais vai embora
  useEffect(() => { if (!lista.length) return; setMovidos((m) => { const v = new Set(montarTeia(lista, { propostas, agora, alturas: new Map(), movidos: {}, projetos }).nos.map((n) => n.id)), n = Object.fromEntries(Object.entries(m).filter(([id]) => v.has(id))); if (Object.keys(n).length === Object.keys(m).length) return m; guardarMovidos(n); return n; }); }, [lista.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const arrastar = useCallback((id: string, p: XY, fim: boolean) => setMovidos((m) => { const n = { ...m, [id]: p }; if (fim) guardarMovidos(n); return n; }), []);
  const precisam = lista.filter((t) => { const s = situacao(t, agora); return s.precisa && !t.juntada; });
  const tocar = useCallback((alvo: string) => { useAbertos.getState().abrirAqui(alvo); levar(alvo); }, [levar]);
  if (!lista.length && !propostas.length && !projetos.length) return <div className="fr-ws fr-vazio"><Estado tipo="vazio" titulo="A teia começa com um projeto." texto="Traga um projeto para ver as pastas ligadas, ou descreva a primeira tarefa e veja o agente trabalhar." acao={<div className="fr-botoes"><button className="btn p" disabled={!desktop?.frota} onClick={() => nova()}><Icon name="plus" size={14} />Nova tarefa</button><AbrirProjeto lista={lista} irPara={irPara} /></div>} /></div>;
  return (
    <Palco montar={montar} tipos={TIPOS_TEIA as never} larguras={largTeia} mostrar={mostrar} juntos={juntos} camadas={camadas} vigia={vigia} onArrastar={arrastar} movidos={Object.keys(movidos).length > 0} onArrumar={() => { lugares.current = SEM_LUGARES; setMovidos({}); guardarMovidos({}); }} tocarFio={tocar} parada={lista.some((t) => t.permissao && !t.juntada)}>
      <div className="tt-avisos">
        {precisam.length > 0 && <button className="float tt-ir" onClick={() => levar(`t:${precisam[vez.current % precisam.length].id}`)}><i />{precisam.length === 1 ? 'Ver quem espera você' : `Ver quem espera você (${precisam.length})`}<Icon name="arrow" size={13} /></button>}
        {fora.length > 0 && <VerPropostas n={fora.length} de={propostas.length} ver={() => juntar(fora, false, propostas)} />}
      </div>
      <Comando projeto="" onAjustar={nova} onCriada={(id) => window.setTimeout(() => levar(`t:${id}`), 700)} />
    </Palco>
  );
}

/* ---------- uma tarefa por dentro ---------- */
const largDentro = (n: NoPalco) => (n.data.aberto ? PASTA_ABERTA.w : MEDIDA[n.type as NoDentro['type']]);
function Tarefa({ t, agora, tudo, avisos }: { t: TarefaFrota; agora: number; tudo: boolean; avisos: number }) {
  const montar = useCallback((alturas: Map<string, number>) => montarTarefa(t, { agora, alturas, tudo }) as unknown as { nos: NoPalco[]; fios: FioPalco[] }, [t, agora, tudo]);
  // tocar no fio arrebentado abre o que deu errado; no fio que espera, a tarefa com a decisão
  const tocar = useCallback((alvo: string, id: string, jeito: 'erro' | 'espera') => { const n = Number(/^p:(\d+)$/.exec(alvo)?.[1]); useAbertos.getState().janela(n && jeito === 'erro' ? { k: 'passo', id, n } : { k: 'tarefa', id }); }, []);
  const trabalha = emAndamento(t), camadas = useCallback<Camadas>((nos) => camadasDaTarefa(nos as unknown as NoDentro[], trabalha), [trabalha]);
  return <Palco montar={montar} tipos={TIPOS_DENTRO as never} larguras={largDentro} camadas={camadas} avisos={avisos} tocarFio={tocar}><Recado t={t} agora={agora} /></Palco>;
}
/** Falar com o agente sem sair do quadro. */
function Recado({ t, agora }: { t: TarefaFrota; agora: number }) {
  const chave = `ajuste:${t.id}`, [texto, setTexto] = useRascunho(chave), [indo, setIndo] = useState(false), s = situacao(t, agora), livre = s.coluna === 'revisao' && !t.exemplo, { para, setPara, passa } = useParaQuem(t);
  const dica = passa ? 'Quer dizer alguma coisa para ele? Se quiser, escreva aqui.' : livre ? 'Quer algum ajuste? Escreva aqui.' : 'Escreva o próximo ajuste enquanto o agente termina.', campo = useAltura(texto || dica);
  if (t.juntada) return null;
  const x = pedidoDe(texto), enviar = async () => { if (!(x || passa) || !livre || indo) return; setIndo(true); if (await (passa ? passar(t, para, x) : mandar(t, x))) enviado(chave, texto); setIndo(false); };
  return (
    <form ref={medeBarra} className="float cv-float fr-comando" data-caixa-foco onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
      <textarea ref={campo} rows={1} value={texto} maxLength={40000} onChange={(e) => setTexto(e.target.value)} placeholder={dica} aria-label="Pedir ajuste ao agente" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar(); } }} />
      <div className="fr-comando-pe">{livre && <SeletorAgente agente={para} onEscolher={setPara} label="Quem continua a tarefa" disabled={indo} />}<span className="fr-dica">{t.exemplo ? 'Exemplo: os agentes rodam no app para computador.' : passa ? 'Ele lê o pedido e o que já foi feito, e continua daqui.' : livre ? 'O agente continua na mesma conversa.' : 'Dá para mandar quando ele terminar a vez.'}</span><span className="grow" /><button className="btn sm p" disabled={!(x || passa) || !livre || indo}><Icon name={passa ? 'arrow' : 'send'} size={13} />{indo ? 'Um instante…' : passa ? 'Passar tarefa' : 'Pedir ajuste'}</button></div>
    </form>
  );
}

/* ---------- um projeto por dentro ---------- */
/** O projeto da demonstração, com as pastas em que os agentes de exemplo mexem. */
const pastaEx = (nome: string, arquivos: number, linhas: number, area: ProjectIndex['modulos'][number]['area']) => ({ nome, arquivos, linhas, area, linguagem: 'TypeScript (React)' });
const LOJA: ProjectIndex = {
  ...DEMO_INDEX, name: 'loja',
  modulos: [pastaEx('src/checkout', 38, 9800, 'front'), pastaEx('src/ui', 64, 12400, 'front'), pastaEx('src/clientes', 26, 6100, 'front'), pastaEx('src/relatorio', 18, 4300, 'front'), pastaEx('src/login', 9, 2100, 'front'), pastaEx('server', 48, 8900, 'back'), pastaEx('prisma', 14, 1700, 'dados'), pastaEx('tests', 38, 2910, 'testes')],
  ligacoes: [['src/checkout', 'src/ui', 61], ['src/clientes', 'src/ui', 44], ['src/relatorio', 'src/ui', 21], ['src/login', 'src/ui', 12], ['src/checkout', 'server', 33], ['src/clientes', 'server', 18], ['src/relatorio', 'server', 14], ['server', 'prisma', 27], ['tests', 'src/checkout', 9]].map(([de, para, n]) => ({ de, para, n }) as ProjectIndex['ligacoes'][number]),
};
const LIDOS = new Map<string, ProjectIndex>(); // já lido nesta sessão: volta na hora, e relê por trás
function Projeto({ root, tarefas, nova, avisos }: { root: string; /** As deste projeto. */ tarefas: TarefaFrota[]; nova: Props['nova']; avisos: number }) {
  const [ix, setIx] = useState<ProjectIndex | null>(LIDOS.get(root) ?? null), [erro, setErro] = useState(''), [vez, setVez] = useState(0), [p, setP] = useState<ProjProgress | null>(null);
  const aqui = useAbertos((s) => s.aqui), entrou = tarefas.filter((t) => t.juntada).length;
  useEffect(() => {
    let vale = true; setErro('');
    if (!desktop?.proj) { const h = window.setTimeout(() => setIx(LOJA), 1100); return () => window.clearTimeout(h); }
    const off = desktop.proj.onProgress((r, x) => { if (vale && (r === root || r.replace(/[\\/]+$/, '') === root.replace(/[\\/]+$/, ''))) setP(x); });
    desktop.proj.scan(root).then((x) => { LIDOS.set(root, x); if (vale) setIx(x); }, (e) => { if (vale && !LIDOS.has(root)) setErro(fraseDoErro(e, 'ler o projeto')); }).finally(off);
    return () => { vale = false; off(); };
  }, [root, vez, entrou]);
  const montar = useCallback((alturas: Map<string, number>) => montarProjeto(ix!, root, tarefas, { alturas, abertos: aqui }) as unknown as { nos: NoPalco[]; fios: FioPalco[] }, [ix, root, tarefas, aqui]);
  if (erro) return <div className="fr-ws fr-vazio"><Estado tipo="erro" titulo="Não abri este projeto." texto={erro} acao={<button className="btn" onClick={() => setVez(vez + 1)}>Tentar de novo</button>} /></div>;
  if (!ix) return <div className="fr-ws fr-vazio"><CarregandoTrama texto="Tramando o projeto" progresso={p?.total ? p.feito / p.total : undefined} detalhe={p?.total ? `${p.feito.toLocaleString('pt-BR')} de ${p.total.toLocaleString('pt-BR')} arquivos` : p?.fase ?? 'Lendo as pastas'} /></div>;
  return <Palco montar={montar} tipos={TIPOS_DENTRO as never} larguras={largDentro} camadas={camadasDoProjeto as unknown as Camadas} avisos={avisos}><Comando projeto={root} onAjustar={nova} onCriada={() => {}} /></Palco>;
}
