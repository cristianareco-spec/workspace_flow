/**
 * As telas do projeto, cada uma num cartão (0.43, parte 2 do Editor de telas). O trama acha as telas lendo o código, e com o
 * projeto no ar uma janela que ninguém vê tira o retrato de cada uma (electron/retratos.cjs). Tocar num cartão abre o Editor de
 * telas naquela tela. Na versão web as telas são páginas prontas do próprio trama, mostradas em miniatura.
 */
import '../../styles/telas-projeto.css';
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { desktop, type Retrato, type TarefaFrota } from '../../platform';
import { AGENTES } from '../../screens/canvas/agentesInfo';
import { abrirTelas, useAbertos } from '../../data/frotaAbertos';
import { comPedido, desdeDe, fimDoTexto, pedidoAqui, quemMexe, type NaPeca, type Olhar } from '../../data/frotaPorDentro';
import { useModoLeve } from '../../data/modoLeve';
import { comPlano } from '../../data/planos';
import { guardarRascunho } from '../../data/rascunhos';
import { comecoDe, contagem, encerraSessao, enderecoDaTela, enderecoDe, exemploServe, exemplosDe, LARG_TELA, moldesDe, montarTelas, rodadaDevida, rotaDe, semComeco, telasDe, type ParaFoto, type TelaProj, type XY } from '../../data/telasProjeto';
import { abrirEditor, abrirTerminal, copiaDe } from '../frota/Abertos';
import { leituras, leReal, useDaPasta, useLido, useVigia, useVigiar } from '../frota/lido';
import { Pontas } from '../frota/Nos';
import { Palco, type FioPalco, type NoPalco } from '../frota/Palco';
import { Estado } from '../MarcaMotion';
import { MotorLogo } from '../NoveloUI';
import { notifyErro } from '../Notice';
import { CarregandoTrama } from '../plano/Cobranca';
import { situacaoDe } from '../pordentro/leituras';
import { Titulo } from '../Titulo';
import type { IconName } from '../icons';
import { Icon } from '../ui';
import { EXEMPLOS, LUGARES, ENDERECO, enderecoGuardado, exemplosGuardados, guardar, ler, marcarTelasVistas, soPontos, type Exemplos } from './guardado';
import { codigoDosRetratos, contaDe, esquecerRetratos, pararRetratos, retratosValem, temCamera, tirarRetratos, tirarUm, useRetratos, verRetratos } from './retratos';
import { enderecoTelaExemplo } from './sessoes';
import { aoProvar, liberou, origemDe, responde, useRodar } from './useRodar';

const editorAberto = (root: string) => useAbertos.getState().janelas.some((j) => j.c.k === 'card' && j.c.d.kind === 'telas' && !j.c.d.remoto && j.c.d.root === root);
/** A janela do trama está à vista? Com ela escondida, a câmera espera. */
function useVisivel(): boolean {
  const [v, setV] = useState(() => !document.hidden);
  useEffect(() => { const f = () => setV(!document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  return v;
}
const FASE = { lendo: 'Lendo os arquivos', ligando: 'Ligando telas, APIs e tabelas', comparando: 'Comparando o antes e o depois' };
const haQuanto = (ms: number) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 1 ? 'agora há pouco' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
const vezes = (n: number, um: string, mais: string) => `${n} ${n === 1 ? um : mais}`;

/* ---------- o que cada cartão precisa saber do projeto ---------- */
type Ctx = {
  demo: boolean; /** O projeto responde num endereço deste computador. */ noAr: boolean; /** Há uma rodada de retratos em curso. */ rodando: boolean;
  fotos: Record<string, Retrato>; agora: string; enderecos: Map<string, string>; valores: Map<string, Record<string, string>>;
  quem: Map<string, NaPeca[]>; /** Telas que só existem na cópia do agente: o projeto no ar ainda não as tem. */ novas: Set<string>; /** A vista mostra a cópia de um agente; o editor e os retratos são do projeto no ar. */ copia: boolean; /** O começo do endereço das telas, num projeto servido em /loja/. */ comeco: string;
  abrir: (t: TelaProj) => void; codigo?: (t: TelaProj) => void; mapa: (t: TelaProj) => void; pedir: (t: TelaProj) => void;
  exemplo: (t: TelaProj, v: Record<string, string>) => void; deNovo: (t: TelaProj) => void; verTarefa: (id: string) => void;
};
const TelasCtx = createContext<Ctx | null>(null);

type Props = { root: string; nome: string; tarefas: TarefaFrota[]; olhar: Olhar; lente?: TarefaFrota; ir: (o: Olhar, troca?: boolean) => void; verTarefa: (id: string) => void; /** A barra de pedir uma tarefa, ou o recado ao agente da cópia. */ children: ReactNode };
export function TelasDoProjeto({ root, nome, tarefas, olhar, lente, ir, verTarefa, children }: Props) {
  const pasta = lente ? copiaDe(lente.id) : root, demo = !desktop?.proj, leve = useModoLeve((s) => s.leve);
  // quem abriu esta vista já sabe das telas: o aviso das pastas não precisa aparecer
  useEffect(() => marcarTelasVistas(root), [root]);
  const vigia = useVigiar(lente ? '' : root), entrou = tarefas.filter((t) => t.juntada).length, desde = desdeDe(olhar, !!lente, useDaPasta(pasta)?.leitura);
  const e = useLido(pasta, lente ? lente.retrato ?? '' : `${vigia}:${entrou}`, desde), { leitura, ix } = e ?? {}, situacao = situacaoDe(pasta, e);
  const m = useMemo(() => (ix ? telasDe(ix) : null), [ix]), quem = useMemo(() => (ix ? quemMexe(ix, lente ? [lente] : tarefas) : new Map<string, NaPeca[]>()), [ix, lente, tarefas]);
  const novas = useMemo(() => new Set(lente ? leitura?.mudou?.pecas.entrou ?? [] : []), [lente, leitura]);

  /* o projeto no ar */
  const [ultimo] = useState(() => enderecoGuardado(root)), lembrar = useCallback((url: string) => guardar(ENDERECO, root, url), [root]);
  const r = useRodar('', root, nome, ultimo, lembrar), noAr = r.fase === 'no-ar' && !r.caiu, { ver: olhaDeNovo } = r, porta = r.cmd?.porta;
  // quem pôs o projeto no ar pode ter sido a janela do Editor de telas (o terminal dela aparece), ou a pessoa, num terminal dela
  const tinha = useRef(r.temTerminal);
  useEffect(() => { const antes = tinha.current; tinha.current = r.temTerminal; if (r.temTerminal && !antes && r.fase === 'parado') void olhaDeNovo(); }, [r.temTerminal, r.fase, olhaDeNovo]);
  useEffect(() => {
    if (r.fase !== 'parado' || (!porta && !r.deOutro)) return; let vale = true;
    const t = window.setInterval(async () => {
      if (document.hidden) return;
      // o endereço de sempre está com outro projeto: só vale olhar de novo quando ele ficar livre
      if (r.deOutro) { if (await liberou(root, r.deOutro) && vale) void olhaDeNovo(true); return; }
      if (await responde(`http://localhost:${porta}/`) && vale) void olhaDeNovo(true);
    }, 6000);
    return () => { vale = false; window.clearInterval(t); };
  }, [r.fase, r.deOutro, porta, root, olhaDeNovo]);

  /* o endereço de cada tela: o exemplo que a pessoa escolheu, ou um que o próprio código escreve */
  const [exemplos, setExemplos] = useState<Exemplos>(() => exemplosGuardados(root));
  const valores = useMemo(() => new Map((m?.telas ?? []).filter((t) => t.pedacos.length).map((t) => [t.id, { ...(ix ? exemplosDe(ix, t) : {}), ...exemplos[t.id] }])), [m, ix, exemplos]);
  // o projeto servido num caminho (/loja/): o começo vem da leitura do código, nunca do endereço que o terminal imprimiu
  const comeco = useMemo(() => comecoDe(leitura?.sistema), [leitura]);
  const enderecos = useMemo(() => new Map((m?.telas ?? []).map((t) => [t.id, demo ? enderecoTelaExemplo(t.rota) : noAr ? enderecoDe(r.url, t, valores.get(t.id), comeco) : ''])), [m, demo, noAr, r.url, valores, comeco]);

  /* os retratos */
  const { fotos, agora, rodada, parou, visto } = useRetratos(root), cam = temCamera && !demo;
  // a tela de sair fica de fora: a câmera usa a sessão do Editor de telas, e abrir essa tela tiraria a pessoa da conta dela
  const itens = useMemo(() => (cam && noAr && m ? m.telas.flatMap((t) => { const url = novas.has(t.id) ? '' : enderecos.get(t.id) ?? ''; return url && !encerraSessao(rotaDe(url)) ? [{ id: t.id, url }] : []; }) : []), [cam, noAr, m, enderecos, novas]);
  useEffect(() => { if (cam) void verRetratos(root); }, [cam, root]);
  // o Editor de telas provou que quem responde no endereço é outro projeto: as fotos tiradas dele não são deste
  useEffect(() => aoProvar((d) => { if (d.root === root && d.dono === 'outro') esquecerRetratos(root); }), [root]);
  // o código de agora, pela leitura do próprio projeto. A da cópia de um agente não conta: os retratos são do projeto no ar
  const codigo = lente ? '' : leitura?.assinatura ?? '', visual = useVigia((s) => s.visuais[root] ?? 0), visivel = useVisivel(), origem = noAr ? origemDe(r.url) : '';
  // o projeto voltou a responder, ou mudou de endereço: a câmera volta a tentar sozinha
  useEffect(() => { if (origem) contaDe(root).falhas = 0; }, [origem, root]);
  const pedir = useCallback((lista: ParaFoto[], inteira: boolean) => {
    const c = contaDe(root), v = visual; c.ultima = Date.now(); for (const x of lista) c.tentadas.add(x.id);
    void tirarRetratos(root, lista, (fim) => {
      if (fim === 'feita') { c.falhas = 0; if (inteira) { c.visual = v; if (codigo) retratosValem(root, codigo); } }
      else if (fim !== 'trocada') c.falhas++;
    });
  }, [root, visual, codigo]);
  /*
   * A câmera só trabalha sozinha quando há o que fotografar (data/telasProjeto.ts → rodadaDevida): as telas sem retrato, e tudo
   * de novo quando o código ou o estilo mudou desde a última rodada inteira. Voltar à aba não fotografa o projeto outra vez.
   * Com a janela escondida ou o projeto parado, o pedido não se perde: a conta é refeita quando a janela volta, e quando o
   * projeto volta. No modo leve, só quando a pessoa pede.
   */
  const mudouEm = useRef(0), jaVi = useRef('');
  useEffect(() => {
    const c = contaDe(root), k = codigo ? `${codigo}\n${visual}` : '';
    // a mudança vista acontecer com a vista aberta espera o projeto assentar; a que já estava feita ao abrir, não
    if (k && k !== jaVi.current) { if (jaVi.current) mudouEm.current = Date.now(); jaVi.current = k; }
    if (k && k !== c.desde.chave) c.desde = { chave: k, quando: Date.now() };
    c.visual ??= visual;
    if (!cam || !visto || !visivel || rodada || !itens.length) return;
    const devida = () => rodadaDevida({ itens, fotos, tentadas: c.tentadas, codigo, valeu: codigoDosRetratos(root), estilo: visual !== c.visual, desde: c.desde.quando, mudouEm: mudouEm.current, ultima: c.ultima, falhas: c.falhas, leve, agora: Date.now() });
    const p = devida(); if (!p) return;
    // nada ficou para trás desta mudança: os retratos que há já valem para o código de agora
    if (!p.itens.length) { c.visual = visual; if (codigo) retratosValem(root, codigo); return; }
    // a conta é refeita na hora de começar: o que mudou enquanto esperava (uma rodada pedida à mão, por exemplo) entra nela
    const t = window.setTimeout(() => { const q = devida(); if (q?.itens.length && q.em <= Date.now() + 50) pedir(q.itens, q.inteira); }, Math.max(0, p.em - Date.now()));
    return () => window.clearTimeout(t);
  }, [cam, visto, visivel, rodada, itens, fotos, codigo, visual, leve, root, pedir]);
  useEffect(() => () => { if (cam) pararRetratos(root); }, [cam, root]);
  const atualizar = () => { if (!itens.length) return; contaDe(root).falhas = 0; pedir(itens, true); };

  /* o quadro */
  const [movidos, setMovidos] = useState<Record<string, XY>>(() => soPontos(ler<Record<string, XY>>(LUGARES)[root]));
  const arrastar = useCallback((id: string, p: XY, fim: boolean) => setMovidos((a) => { const n = { ...a, [id]: p }; if (fim) guardar(LUGARES, root, n); return n; }), [root]);
  const montar = useCallback((alturas: Map<string, number>) => montarTelas(m?.telas ?? [], { alturas, movidos }) as unknown as { nos: NoPalco[]; fios: FioPalco[] }, [m, movidos]);
  const raiz = useRef<HTMLDivElement>(null), navigate = useNavigate();
  /** Caçar problemas em todas as telas deste projeto. Na versão web, o Debug mostra a loja de exemplo dele. */
  const cacar = () => { if (demo) { navigate('/debug'); return; } comPlano('dev', () => void import('../debug/ir').then((d) => d.doProjeto(root, nome, enderecoDaTela(r.url, '/', {}, comeco))).then((onde) => { if (onde) navigate(onde); }, (x) => notifyErro(x, 'abrir o Debug'))); };

  // a pessoa pediu uma tela com o projeto parado: o editor abre pedindo para rodar, e vai para a tela quando o projeto entra no ar
  const pedida = useRef('');
  useEffect(() => { const url = pedida.current && enderecos.get(pedida.current); if (!url) return; pedida.current = ''; if (editorAberto(root)) abrirTelas(root, nome, url); }, [enderecos, root, nome]);

  const ctx = useMemo<Ctx>(() => ({
    demo, noAr, rodando: !!rodada, fotos, agora, enderecos, valores, quem, novas, copia: !!lente, comeco, verTarefa,
    // a tela sem endereço próprio aparece por dentro do app: o editor abre na entrada do projeto, e a pessoa chega até ela
    // a tela que só existe na cópia do agente não abre no editor: o projeto no ar ainda não a tem
    abrir: (t) => { if (novas.has(t.id)) return; const url = t.solta ? (noAr ? enderecoDaTela(r.url, '/', {}, comeco) : '') : enderecos.get(t.id); pedida.current = url || t.solta ? '' : t.id; abrirTelas(root, nome, url || undefined); },
    codigo: leReal ? (t) => { if (t.arquivo) abrirEditor(pasta, t.arquivo, lente?.titulo ?? nome, t.linha ?? 1); } : undefined,
    mapa: (t) => ir({ ver: 'mapa', lente: olhar.lente, foco: t.id }),
    pedir: (t) => {
      guardarRascunho(lente ? `ajuste:${lente.id}` : 'barra', (antes) => comPedido(antes, pedidoAqui({ tipo: 'tela', nome: t.nome, arquivo: t.arquivo, linha: t.linha })));
      requestAnimationFrame(() => { const c = raiz.current?.querySelector<HTMLTextAreaElement>('.fr-comando textarea'); if (!c) return; c.focus(); const i = fimDoTexto(c.value); c.setSelectionRange(i, i); });
    },
    exemplo: (t, v) => {
      const limpo = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim().slice(0, 200)]).filter(([, x]) => x && exemploServe(x)));
      setExemplos((a) => { const n = { ...a }; if (Object.keys(limpo).length) n[t.id] = limpo; else delete n[t.id]; guardar(EXEMPLOS, root, Object.keys(n).length ? n : undefined); return n; });
      const url = noAr && cam ? enderecoDe(r.url, t, { ...(ix ? exemplosDe(ix, t) : {}), ...limpo }, comeco) : ''; if (url) tirarUm(root, t.id, url);
    },
    deNovo: (t) => { const url = enderecos.get(t.id); if (url && cam) tirarUm(root, t.id, url); },
  }), [demo, noAr, rodada, fotos, agora, enderecos, valores, quem, novas, comeco, verTarefa, root, nome, pasta, lente, ir, olhar.lente, cam, r.url, ix]);

  if (!ix || !leitura || !m) return (
    <div className="fr-ws fr-vazio">{
      situacao === 'erro' ? <Estado tipo="erro" titulo={lente ? 'Não li a cópia deste agente.' : 'Não li este projeto.'} texto={e?.erro ?? ''} acao={<button className="btn" onClick={() => leituras.ler(pasta, desde)}>Tentar de novo</button>} />
        : situacao === 'parada' && e?.parou ? <Estado tipo="vazio" titulo="A leitura parou." texto="O trama só lê os arquivos. Nada é alterado nem executado." acao={<button className="btn p" onClick={() => leituras.ler(pasta, desde)}>Ler o projeto</button>} />
          : <div className="pd-espera"><CarregandoTrama texto={FASE[e?.andou?.fase ?? 'lendo']} progresso={e?.andou?.total ? e.andou.feito / e.andou.total : undefined} detalhe="Procurando as telas do projeto" />{leReal && <button className="btn" onClick={() => leituras.parar(pasta)}>Parar</button>}</div>
    }</div>
  );
  if (!m.telas.length) return (
    <div className="fr-ws fr-vazio" ref={raiz}>
      <Estado tipo="vazio" titulo="Não achei telas neste projeto." texto="O trama procura páginas e rotas no código: Next, React Router, arquivos HTML e outros. Um projeto só de servidor, ou uma biblioteca, não tem telas." acao={<><button className="btn p" onClick={() => ir({})}><Icon name="folder" size={14} />Ver as pastas</button><button className="btn" onClick={() => ir({ ver: 'mapa', lente: olhar.lente })}><Icon name="rede" size={14} />Ver o mapa</button></>} />
      <div className="fr-livre">{children}</div>
    </div>
  );
  return (
    <div className="tq" ref={raiz}>
      <TelasCtx.Provider value={ctx}>
        <Palco montar={montar} tipos={TIPOS as never} larguras={largura} doAlto onArrastar={arrastar} movidos={Object.keys(movidos).length > 0} onArrumar={() => { setMovidos({}); guardar(LUGARES, root, undefined); }}>
          <Faixa conta={contagem(m)} demo={demo} r={r} noAr={noAr} rodada={rodada} parou={parou} leve={leve} fotos={itens.filter((x) => fotos[x.id]?.foto).length} podem={itens.length} copia={!!lente} atualizar={atualizar} abrirEditor={() => abrirTelas(root, nome)} terminal={() => abrirTerminal(root, nome)} cacar={cacar} />
          {children}
        </Palco>
      </TelasCtx.Provider>
    </div>
  );
}
const largura = () => LARG_TELA;

/* ---------- a faixa do alto: em que pé está o projeto e os retratos ---------- */
type FaixaProps = { conta: string; demo: boolean; r: ReturnType<typeof useRodar>; noAr: boolean; rodada: { total: number; feitos: number } | null; parou: '' | 'calado' | 'recusou'; leve: boolean; fotos: number; podem: number; copia: boolean; atualizar: () => void; abrirEditor: () => void; terminal: () => void; /** Leva o projeto para o Debug. */ cacar: () => void };
function Faixa({ conta, demo, r, noAr, rodada, parou, leve, fotos, podem, copia, atualizar, abrirEditor, terminal, cacar }: FaixaProps) {
  const lugar = (() => { try { return new URL(r.url).host; } catch { return ''; } })(), vivo = !demo && r.fase === 'no-ar' && !r.caiu;
  // rodando há um tempo sem o terminal contar o endereço: o projeto pode já estar no ar, e a pessoa escreve onde
  const [demora, setDemora] = useState(false);
  useEffect(() => { setDemora(false); if (r.fase !== 'subindo') return; const t = window.setTimeout(() => setDemora(true), 9000); return () => window.clearTimeout(t); }, [r.fase]);
  // o botão clicado some quando a fase muda: o foco fica na faixa, em vez de cair no começo da página
  const raiz = useRef<HTMLDivElement>(null), devolve = useRef(false), agir = (f: () => void) => () => { devolve.current = true; f(); }, tirando = !!rodada;
  useEffect(() => { if (!devolve.current) return; devolve.current = false; const a = document.activeElement; if (!a || a === document.body) raiz.current?.focus(); }, [r.fase, r.caiu, r.deOutro, tirando]);
  const [ponto, frase]: [string, string] = demo ? ['', 'Exemplo. No app, as telas são as do seu projeto.']
    : r.fase === 'vendo' ? ['vivo', 'Procurando o projeto no ar.']
      : r.fase === 'subindo' ? ['vivo', 'Rodando o projeto neste computador.']
        : r.fase === 'falhou' ? ['erro', 'O projeto não subiu. O motivo está no terminal.']
          : r.fase === 'falta' ? ['parado', 'Falta um programa para rodar o projeto.']
            : r.fase === 'sem-comando' ? ['parado', 'Não achei como rodar este projeto.']
              : r.fase === 'parado' ? ['parado', r.deOutro ? 'Projeto parado. O endereço dele está com outro projeto.' : 'Projeto parado. Com ele no ar, as telas ganham retrato.']
                : r.caiu ? ['erro', 'O projeto parou de responder.']
                  : ['ok', `No ar em ${lugar}.`];
  // cada botão tem o nome dele: ao trocar de fase, o botão clicado some de verdade, em vez de virar outro com o foco em cima
  const verTerminal = r.temTerminal && <button key="terminal" className="btn sm" onClick={r.verTerminal}><Icon name="terminal" size={13} />Ver o terminal</button>;
  const acoes = demo || r.fase === 'vendo' ? null
    : r.fase === 'subindo' ? <>{verTerminal}{demora && <button key="endereco" className="btn sm" onClick={abrirEditor} title="Se o projeto já está no ar, abra o Editor de telas e escreva o endereço dele.">Escrever o endereço</button>}</>
      : r.fase === 'falhou' ? <><button key="tentar" className="btn sm p" onClick={agir(() => void r.rodar())}>Tentar de novo</button>{verTerminal}</>
        : r.fase === 'falta' ? <button className="btn sm p" onClick={abrirEditor}>Ver o que falta</button>
          : r.fase === 'sem-comando' ? <><button key="abrir-terminal" className="btn sm" onClick={terminal}><Icon name="terminal" size={13} />Abrir o terminal</button><button key="endereco" className="btn sm" onClick={abrirEditor}>Escrever o endereço</button></>
            : r.fase === 'parado' ? <><button key="rodar" className="btn sm p" onClick={agir(() => void r.rodar())} title={r.deOutro ? 'Roda este projeto. Com o endereço de sempre ocupado, ele pode abrir em outro.' : undefined}><Icon name="play" size={13} />Rodar o projeto</button>{r.deOutro && <button key="olhar" className="btn sm" onClick={agir(r.olhar)} title="Confere de novo quem está neste endereço.">Olhar de novo</button>}{verTerminal}</>
              : r.caiu ? <><button key="rodar-de-novo" className="btn sm p" onClick={agir(() => void r.rodar())}>Rodar de novo</button>{verTerminal}</>
                : null;
  // a rodada que parou no meio fala dos retratos, e não do projeto: a faixa acabou de dizer que ele está no ar
  const retratos = rodada ? `Tirando os retratos: ${Math.min(rodada.total, rodada.feitos + 1)} de ${rodada.total}.`
    : parou === 'calado' ? 'Os retratos pararam no meio. O projeto demorou a responder.' : parou === 'recusou' ? 'Não deu para tirar os retratos.'
      : podem > 0 ? (fotos === podem ? vezes(fotos, 'retrato', 'retratos') : `${fotos} de ${vezes(podem, 'retrato', 'retratos')}`) : '';
  return (
    // o número é a folga que o quadro deixa embaixo da faixa: os fios que dão a volta por cima da primeira fila passam ali
    <div ref={raiz} className="float tq-faixa" data-faixa-do-alto="40" role="group" aria-label="As telas do projeto" tabIndex={-1}>
      <b className="tq-f-n"><Icon name="monitor" size={13} />{conta}</b>
      {/* sempre na tela: quem usa leitor de tela ouve cada mudança de fase */}
      <span className={`tq-f-t${ponto === 'erro' ? ' erro' : ''}`} role="status">{ponto && <i className={`tq-ponto${ponto === 'parado' ? '' : ` ${ponto}`}`} />}{frase}</span>
      {acoes}
      {vivo && <>
        {r.achado && <span className="tq-f-t fraco" title="Já havia um programa neste endereço quando o trama olhou. Se as fotos forem de outro projeto, pare o outro e rode este.">já estava rodando<span className="tq-so-leitor">. Já havia um programa neste endereço quando o trama olhou. Se as fotos forem de outro projeto, pare o outro e rode este.</span></span>}
        <span className={`tq-f-t${rodada ? '' : parou ? ' erro' : ' fraco'}`} role="status">{rodada && <i className="tq-ponto vivo" />}{retratos}</span>
        {!rodada && podem > 0 && <button className="btn sm" onClick={agir(atualizar)} title={leve ? 'No modo leve, o trama só tira os retratos quando você pede.' : 'Fotografar todas as telas de novo'}><Icon name="reload" size={13} />{leve && !fotos ? 'Tirar os retratos' : 'Atualizar'}</button>}
        {r.temTerminal && <button className="btn sm i" onClick={r.verTerminal} title="Ver o terminal que roda o projeto. Se você fechar o terminal, o projeto para." aria-label="Ver o terminal do projeto"><Icon name="terminal" size={13} /></button>}
      </>}
      {(demo || vivo) && <button className="btn sm tq-f-debug" onClick={cacar} title="Debug: abre cada tela e procura o que está quebrado."><Icon name="debug" size={14} /><span>Debug</span></button>}
      {copia && noAr && <span className="tq-f-t fraco">Os retratos são do projeto no ar, não da cópia do agente.</span>}
    </div>
  );
}

/* ---------- o cartão de uma tela ---------- */
const NoTela = memo(function NoTela({ data: { t } }: { data: { t: TelaProj } }) {
  const c = useContext(TelasCtx)!, quem = c.quem.get(t.id) ?? [], f = c.fotos[t.id], url = c.enderecos.get(t.id) ?? '', nova = c.novas.has(t.id), vivo = quem.some((x) => x.vivo);
  const [trocando, setTrocando] = useState(false), pede = t.pedacos.length > 0, valores = c.valores.get(t.id) ?? {}, falta = pede && !c.demo && c.noAr && !url;
  const fatos = [t.leva.length ? `abre ${vezes(t.leva.length, 'tela', 'telas')}` : '', t.apis ? vezes(t.apis, 'API', 'APIs') : '', t.tabelas ? vezes(t.tabelas, 'tabela', 'tabelas') : ''].filter(Boolean);
  return (
    <section className={`tq-card${vivo ? ' vivo' : ''}`} aria-label={`Tela ${t.nome}`}>
      <Pontas />
      <header className="tq-alto">
        {t.solta ? <Selo dica="O código não dá um endereço a esta tela: ela aparece por dentro do app, depois de um clique. O Editor de telas abre na entrada do projeto.">sem endereço</Selo>
          : <code className="tq-rota" title={t.rota}>{t.rota}</code>}
        {t.login && <Selo dica="O código confere o login antes de mostrar esta tela."><Icon name="lock" size={11} />login</Selo>}
        {t.noMenu && <Selo dica="Está no menu que aparece em todas as telas.">menu</Selo>}
        {!!f?.status && <Selo tom="erro" dica={`O projeto respondeu ${f.status} para este endereço.`}>{f.status}</Selo>}
        {quem.length > 0 && <span className="tq-quem nodrag">{quem.slice(0, 3).map((x) => <button key={x.id} type="button" className={x.vivo ? 'vivo' : ''} onClick={() => c.verTarefa(x.id)} title={`${AGENTES[x.agente].nome} ${x.vivo ? 'está mexendo nesta tela agora' : 'mexeu nesta tela'}: ${x.titulo}`} aria-label={`Ver a tarefa do ${AGENTES[x.agente].nome}: ${x.titulo}`}><MotorLogo a={x.agente} size={13} /></button>)}</span>}
      </header>
      {trocando || falta
        ? <Exemplo t={t} valores={valores} obrigatorio={falta} aoUsar={(v) => { c.exemplo(t, v); setTrocando(false); }} aoFechar={falta ? undefined : () => setTrocando(false)} />
        : <Foto t={t} f={f} url={url} nova={nova} c={c} />}
      <Titulo tom="voce" icone="monitor" title={t.nome}>{t.nome}</Titulo>
      {t.arquivo && <p className="tq-arq" title={t.arquivo}>{t.arquivo}</p>}
      {(fatos.length > 0 || (pede && !falta)) && <p className="tq-fatos">{fatos.join(' · ')}{pede && !falta && !c.demo && <button type="button" className="tq-ex nodrag" onClick={() => setTrocando(!trocando)} title="O endereço desta tela tem um pedaço que muda. Toque para trocar o exemplo." aria-label={`Exemplo usado no endereço: ${Object.values(valores).filter(Boolean).join(' / ') || 'nenhum'}. Trocar`}>{Object.values(valores).filter(Boolean).join(' / ') || 'sem exemplo'}<Icon name="pen" size={10} /></button>}</p>}
      <div className="tq-acoes nodrag">
        <button className="btn sm p" onClick={() => c.abrir(t)} disabled={nova} title={nova ? 'Esta tela só existe na cópia do agente. Dá para editar depois de juntar.' : t.solta ? 'Abrir o projeto no Editor de telas, na entrada. Chegue até esta tela no modo Usar.' : c.copia ? 'Abrir esta tela no Editor de telas. O editor mostra o projeto no ar, e não a cópia do agente.' : 'Abrir esta tela no Editor de telas, mexer nela e ver o código mudar.'}><Icon name="cursor" size={13} />Editar</button>
        {c.codigo && t.arquivo && <button className="btn sm" onClick={() => c.codigo!(t)} title={c.copia ? `Abrir ${t.arquivo}, na cópia do agente.` : `Abrir ${t.arquivo}.`}><Icon name="doc" size={13} />Código</button>}
        <button className="btn sm" onClick={() => c.mapa(t)} title="Ver no mapa o que esta tela chama e em que dado ela mexe."><Icon name="rede" size={13} />Mapa</button>
        <button className="btn sm i" onClick={() => c.pedir(t)} title="Pedir uma mudança nesta tela a um agente." aria-label={`Pedir uma mudança na tela ${t.nome}`}><Icon name="spark" size={13} /></button>
      </div>
    </section>
  );
});
const TIPOS = { tela: NoTela };
/** Um selo curto, com a explicação para quem passa o mouse e para quem usa leitor de tela. */
function Selo({ dica, tom, children }: { dica: string; tom?: 'erro'; children: ReactNode }) {
  return <span className={`tq-selo${tom ? ` ${tom}` : ''}`} title={dica}>{children}<span className="tq-so-leitor">. {dica}</span></span>;
}

// o endereço pode ter levado à tela de entrar, ou a outro lugar que o próprio projeto escolhe: o selo não adivinha qual
const ABRIU_EM = 'Ao abrir este endereço, o projeto levou para outro. Pode ser a tela de entrar, ou um desvio do próprio projeto. Se for a de entrar, entre pelo Editor de telas, no modo Usar, e clique em Atualizar.';
const SAI_PARA = 'A tela tentou sair deste computador. O trama não deixou.';
/** O retrato, ou o motivo de ainda não haver um. Tocar abre a tela no editor. */
function Foto({ t, f, url, nova, c }: { t: TelaProj; f?: Retrato; url: string; nova: boolean; c: Ctx }) {
  const agora = c.agora === t.id, [pulsa, setPulsa] = useState(false), sai = !c.demo && !t.solta && encerraSessao(url ? rotaDe(url) : `${c.comeco}${t.rota}`);
  // a foto ficou diferente da anterior: o cartão acende um instante
  useEffect(() => { if (!f?.mudou) return; setPulsa(true); const h = window.setTimeout(() => setPulsa(false), 1600); return () => window.clearTimeout(h); }, [f?.quando, f?.mudou]);
  const motivo: [IconName, string] | null = c.demo ? null
    : t.solta ? ['monitor', 'Sem endereço próprio. O trama não tem como abrir esta tela sozinho, e por isso ela fica sem retrato.']
    : nova ? ['spark', 'Tela nova, só na cópia do agente. O retrato vem depois de juntar.']
      : sai ? ['lock', 'Tela de sair. Fica sem retrato, para não encerrar a sua sessão no projeto.']
      : f?.fora && !f.foto ? ['lock', `Esta tela leva para fora do projeto (${f.fora}). Se for um login, entre pelo Editor de telas.`]
        : f?.erro && !f.foto ? ['alert', f.erro]
          : f?.foto ? null
            : !c.noAr ? ['monitor', 'O retrato aparece com o projeto no ar.']
              : !url ? ['monitor', 'Sem endereço para abrir.']
                : agora ? null : c.rodando ? ['clock', 'Na fila do retrato.'] : ['camera', 'Sem retrato ainda.'];
  const dica = nova ? 'Esta tela só existe na cópia do agente. O retrato vem depois de juntar.' : f?.foto ? `Retrato ${haQuanto(Date.now() - f.quando)}${f.foi ? `. Abriu em ${semComeco(f.foi, c.comeco)}` : ''}${f.fora ? `. Tenta sair para ${f.fora}` : ''}${f.erro ? `. Da última vez: ${f.erro.replace(/[.\s]+$/, '')}` : ''}. Toque para editar esta tela.` : sai ? 'Toque para abrir no Editor de telas. Abrir esta tela encerra a sua sessão no projeto.' : t.solta ? 'Toque para abrir o projeto no Editor de telas, na entrada.' : 'Toque para abrir esta tela no Editor de telas.';
  const falhou = !agora && !c.demo && !!f?.erro && !f.foto && !!url;
  return (
    <div className={`tq-foto${pulsa ? ' mudou' : ''}${agora ? ' agora' : ''}`}>
      <button type="button" className="tq-foto-b nodrag" onClick={() => c.abrir(t)} disabled={nova} title={dica} aria-label={nova ? `Tela ${t.nome}, só na cópia do agente` : t.solta ? `Abrir o projeto no Editor de telas, para chegar na tela ${t.nome}` : `Editar a tela ${t.nome}`}>
        {c.demo && url ? <iframe src={url} title="" tabIndex={-1} aria-hidden loading="lazy" sandbox="allow-same-origin" />
          : f?.foto && !motivo ? <img src={f.foto} alt="" draggable={false} /> : null}
        {motivo && <span className={`tq-vazio${falhou ? ' com-botao' : ''}`}><Icon name={motivo[0]} size={18} /><span>{motivo[1]}</span></span>}
        {!motivo && !f?.foto && !c.demo && <span className="tq-vazio espera" />}
      </button>
      {agora && <span className="tq-selo-foto"><i />Fotografando</span>}
      {!agora && !!f?.foto && !!f.foi && <span className="tq-selo-foto" title={ABRIU_EM}>abriu em {semComeco(f.foi, c.comeco)}<span className="tq-so-leitor">. {ABRIU_EM}</span></span>}
      {!agora && !!f?.foto && !!f.fora && <span className="tq-selo-foto" title={SAI_PARA}>sai para {f.fora}<span className="tq-so-leitor">. {SAI_PARA}</span></span>}
      {falhou && <button type="button" className="btn sm tq-de-novo nodrag" onClick={() => c.deNovo(t)}>Tentar de novo</button>}
    </div>
  );
}

/** O exemplo para um endereço que muda: `/pedidos/[id]` só abre com um `id` de verdade. Fica guardado neste computador. */
function Exemplo({ t, valores, obrigatorio, aoUsar, aoFechar }: { t: TelaProj; valores: Record<string, string>; obrigatorio: boolean; aoUsar: (v: Record<string, string>) => void; aoFechar?: () => void }) {
  const moldes = useMemo(() => moldesDe(t.rota), [t.rota]), [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(moldes.map((x) => [x.nome, valores[x.nome] ?? ''])));
  const tem = (n: string) => !!v[n]?.trim(), cheio = moldes.some((x) => tem(x.nome)), faltam = moldes.filter((x) => !x.opcional && !tem(x.nome)).map((x) => x.nome), ruim = moldes.some((x) => !exemploServe(v[x.nome] ?? ''));
  // com tudo vazio, quem já tinha um exemplo pode tirar o dela; fora isso, cada pedaço que o endereço exige precisa de um valor
  const pode = !ruim && (!faltam.length || (!obrigatorio && !cheio));
  const aviso = ruim ? 'Um ponto sozinho não serve de exemplo: no endereço, ele troca de pasta.' : cheio && faltam.length ? `Falta ${faltam.length > 1 ? 'os valores de' : 'o valor de'} ${faltam.join(', ')}.` : '';
  return (
    <form className="tq-exemplo nodrag nopan" onSubmit={(e) => { e.preventDefault(); if (pode) aoUsar(v); }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') aoFechar?.(); }}>
      <p>{obrigatorio ? 'O endereço desta tela tem um pedaço que muda. Escreva um valor que exista no projeto.' : 'O exemplo usado no endereço desta tela.'}</p>
      {moldes.map((x, i) => <label key={x.nome}><span title={x.nome}>{x.nome}</span><input className="field" value={v[x.nome] ?? ''} onChange={(e) => setV({ ...v, [x.nome]: e.target.value })} placeholder={x.opcional ? 'pode ficar vazio' : /id$|^n$|num(?:ero)?$|cod(?:igo|e)$/i.test(x.nome) ? 'ex.: 12' : 'ex.: um que exista'} maxLength={200} spellCheck={false} autoFocus={i === 0 && !obrigatorio} /></label>)}
      {/* sempre na tela: quem usa leitor de tela ouve o motivo de o botão não aceitar */}
      <p className="tq-exemplo-aviso" role="status">{aviso}</p>
      <div><button className="btn sm p" disabled={!pode}>Usar</button>{aoFechar && <button type="button" className="btn sm" onClick={aoFechar}>Cancelar</button>}</div>
    </form>
  );
}
