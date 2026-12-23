/**
 * Um projeto por dentro (0.43): o mapa de quem chama quem, da tela até o dado, com os agentes em cima do que mexem; quem lê e
 * quem grava cada dado; e o que mudou no funcionamento. As pastas continuam sendo a primeira vista (Workspace.tsx).
 * Tudo sai do código de verdade, lido por electron/sistema. A tela se refaz sozinha enquanto o código muda.
 * O que se vê fica no endereço: a vista, a cópia de que agente, a peça e o momento. A linha do alto está em TopoDentro.tsx.
 */
import '../../styles/por-dentro.css';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { TarefaFrota } from '../../platform';
import { AGENTES } from '../../screens/canvas/agentesInfo';
import { comPedido, daPeca, desdeDe, fimDoTexto, quemMexe, type Olhar } from '../../data/frotaPorDentro';
import { caminho, cenas, emTexto, mapa, marcaDoTraco, mudancaEmTexto, novidades, paradas, uniao, type Andamento, type Linha } from '../../data/porDentro';
import { guardarRascunho } from '../../data/rascunhos';
import { Estado } from '../MarcaMotion';
import { MotorLogo } from '../NoveloUI';
import { notify } from '../Notice';
import { Titulo } from '../Titulo';
import { Dados } from '../pordentro/Dados';
import { chaveDoPasso, Ficha, Geral, Ligacao, type Fazer } from '../pordentro/Ficha';
import { Lado, useLado } from '../pordentro/Lado';
import { situacaoDe } from '../pordentro/leituras';
import { Mapa } from '../pordentro/Mapa';
import { Mudou, Novas } from '../pordentro/Mudou';
import { Percurso } from '../pordentro/Percurso';
import { CarregandoTrama } from '../plano/Cobranca';
import { useQuieto } from '../useQuieto';
import { abrirEditor, copiaDe } from './Abertos';
import { medeBarra } from './Comando';
import { leituras, leReal, useDaPasta, useLido, useVigiar } from './lido';

const FASE: Record<Andamento['fase'], string> = { lendo: 'Lendo os arquivos', ligando: 'Ligando telas, APIs e tabelas', comparando: 'Comparando o antes e o depois' };
const copiar = (t: string, ok: string) => { navigator.clipboard?.writeText(t).then(() => notify(ok), () => notify('Não deu para copiar agora.', 'erro')); };

type Props = {
  root: string; nome: string; /** As tarefas deste projeto. */ tarefas: TarefaFrota[]; olhar: Olhar; /** A tarefa cuja cópia se vê; sem ela, o projeto. */ lente?: TarefaFrota;
  /** Muda o endereço. `troca`: no lugar do atual, sem criar um passo para o botão voltar. */ ir: (o: Olhar, troca?: boolean) => void; verTarefa: (id: string) => void;
  /** A caixa de pedir, embaixo. */ children: ReactNode;
};
export function ProjetoPorDentro({ root, nome, tarefas, olhar, lente, ir, verTarefa, children }: Props) {
  const ver = olhar.ver ?? 'mapa', pasta = lente ? copiaDe(lente.id) : root, quieto = useQuieto(), ficha = useLado((s) => s.escolha), raiz = useRef<HTMLDivElement>(null);
  /* ---------- a leitura ---------- */
  // A cópia de um agente a Frota já acompanha (`retrato`); do projeto quem cuida é o vigia. Uma tarefa que entrou também muda o projeto.
  const vigia = useVigiar(lente ? '' : root), entrou = tarefas.filter((t) => t.juntada).length, desde = desdeDe(olhar, !!lente, useDaPasta(pasta)?.leitura);
  const e = useLido(pasta, lente ? lente.retrato ?? '' : `${vigia}:${entrou}`, desde), { leitura, ix } = e ?? {}, situacao = situacaoDe(pasta, e);
  // A tarefa entrou no projeto ou foi descartada: a cópia não existe mais, e a tela volta para o projeto.
  const sumiu = !!olhar.lente && !lente;
  useEffect(() => { if (sumiu) ir({ ...olhar, lente: undefined, desde: undefined }, true); }, [sumiu]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- onde a pessoa está ---------- */
  const foco = useMemo(() => {
    if (ver !== 'mapa' || !olhar.foco || !ix?.peca.has(olhar.foco)) return undefined;
    return { id: olhar.foco, ...(olhar.cena && cenas(ix, olhar.foco).some((x) => x.id === olhar.cena) ? { cena: olhar.cena } : {}) };
  }, [ix, ver, olhar.foco, olhar.cena]);
  // O passo a passo e a ligação aberta valem só para o lugar em que nasceram. O mapa se refez no meio? Continuam, se ainda existirem.
  const onde = (o: { ver: string; foco?: string; cena?: string }) => [o.ver, lente?.id, o.foco, o.cena].join('|'), aqui = onde({ ver, foco: foco?.id, cena: foco?.cena });
  const [perc, setPerc] = useState<{ onde: string; i: number; toca: boolean } | null>(null), [lig, setLig] = useState<{ onde: string; id: string } | null>(null);
  const [abertos, setAbertos] = useState<Set<string>>(new Set()), [aceso, setAceso] = useState<string>(), [zoom, setZoom] = useState<number | null>(null);
  useEffect(() => { setAceso(undefined); setAbertos(new Set()); }, [foco?.id, pasta]);

  const m = useMemo(() => ix && mapa(ix, foco ? { foco, so: caminho(ix, foco.id, foco.cena).pecas, abertos } : { abertos }), [ix, foco, abertos]);
  const mudou = lente ? leitura?.mudou : undefined, u = useMemo(() => (ix && mudou ? uniao(ix, mudou) : undefined), [ix, mudou]), novas = useMemo(() => (ix && mudou ? novidades(ix, mudou) : []), [ix, mudou]);
  const quem = useMemo(() => (ix ? quemMexe(ix, lente ? [lente] : tarefas) : undefined), [ix, lente, tarefas]);
  const passos = useMemo(() => (ix && foco && perc?.onde === aqui ? paradas(ix, foco.id, cenas(ix, foco.id).find((x) => x.id === foco.cena)) : []), [ix, foco, perc?.onde === aqui]); // eslint-disable-line react-hooks/exhaustive-deps
  const i = Math.min(perc?.i ?? 0, passos.length - 1), agora = passos[i];
  const passo = useMemo(() => (agora ? { fio: agora.fio, cena: agora.cena, n: i } : undefined), [agora, i]), passados = useMemo(() => (passos.length ? passos.slice(0, i).map((p) => p.fio) : undefined), [passos, i]), foram = useMemo(() => new Set(passos.slice(0, i).map((p) => chaveDoPasso(p.fio, p.cena))), [passos, i]);
  const traco = lig?.onde === aqui && !agora ? m?.tracos.find((t) => t.id === lig.id) : undefined;

  /* ---------- o que cada toque faz ---------- */
  const fica = { ver: olhar.ver, lente: olhar.lente };
  const fz: Fazer = {
    abrir: leReal ? (arquivo, linha) => abrirEditor(pasta, arquivo, lente?.titulo ?? nome, linha) : undefined,
    focar: (f) => { setPerc(null); setLig(null); ir({ ...fica, ver: 'mapa', foco: f?.id, cena: f?.cena }, !!f && f.id === foco?.id); },
    apontar: setAceso,
    copiar: (id) => { if (ix) copiar(emTexto(ix, id), 'Explicação copiada.'); },
    percorrer: (id, cena) => {
      if (!ix || !paradas(ix, id, cenas(ix, id).find((x) => x.id === cena)).length) return;
      setLig(null); setPerc({ onde: onde({ ver: 'mapa', foco: id, cena }), i: 0, toca: !quieto }); raiz.current?.focus({ preventScroll: true });
      if (ver !== 'mapa' || foco?.id !== id || foco.cena !== cena) ir({ ...fica, ver: 'mapa', foco: id, cena }, foco?.id === id);
    },
    pedir: (comeco) => {
      setPerc(null); guardarRascunho(lente ? `ajuste:${lente.id}` : 'barra', (antes) => comPedido(antes, comeco));
      // A caixa pode estar voltando para a tela agora, no lugar do passo a passo.
      requestAnimationFrame(() => { const c = raiz.current?.querySelector<HTMLTextAreaElement>('.fr-comando textarea'); if (!c) return; c.focus(); const i = fimDoTexto(c.value); c.setSelectionRange(i, i); });
    },
  };
  const toca = (l: Linha) => {
    setLig(null);
    if (l.k === 'grupo') setAbertos((s) => { const n = new Set(s); if (n.has(l.id)) n.delete(l.id); else n.add(l.id); return n; });
    else if (l.k === 'cena' && foco) fz.focar(foco.cena === l.id.slice(5) ? { id: foco.id } : { id: foco.id, cena: l.id.slice(5) });
    else if (l.k === 'peca') fz.focar(foco?.id === l.id && !foco.cena ? undefined : { id: l.id });
  };
  const anda = useCallback((d: number) => setPerc((x) => x && { ...x, toca: false, i: Math.max(0, Math.min(passos.length - 1, i + d)) }), [passos.length, i]);

  /* ---------- teclas: só quando a pessoa está no mapa ou nas vistas do alto, e não numa janela, num campo ou na conversa ---------- */
  const tecla = (ev: KeyboardEvent) => {
    const alvo = ev.target as HTMLElement; if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || (alvo !== document.body && !raiz.current?.contains(alvo) && !alvo.matches('.tt-abas button')) || alvo.matches('input, select, textarea')) return;
    const feito = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (ev.key === 'Escape') { if (lig && (traco || ver === 'mudou')) { feito(); setLig(null); } else if (agora) { feito(); setPerc(null); } else if (foco) { feito(); fz.focar(undefined); } }
    else if (ev.key === '/' && ix) { feito(); raiz.current?.closest('.fr-area')?.querySelector<HTMLElement>('.tt-busca input')?.focus(); }
    else if (agora && (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft')) { feito(); anda(ev.key === 'ArrowRight' ? 1 : -1); }
    else if (agora && ev.key === ' ' && !alvo.matches('button')) { feito(); setPerc((x) => x && { ...x, toca: !x.toca }); }
  };
  const teclar = useRef(tecla); teclar.current = tecla;
  useEffect(() => { const f = (ev: KeyboardEvent) => teclar.current(ev); window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);

  /* ---------- o desenho ---------- */
  const lendo = !!e?.lendo && e.lendo.desde === desde, p = foco && ix?.peca.get(foco.id), daqui = p ? daPeca(novas, p.id) : [], nomeNoMapa = (id: string) => m?.colunas.flat().find((l) => l.id === id)?.nome ?? ix?.peca.get(id)?.nome ?? '';
  if (!ix || !leitura || !m) return (
    <div className="fr-ws fr-vazio">
      {situacao === 'erro' ? <Estado tipo="erro" titulo={lente ? 'Não li a cópia deste agente.' : 'Não li este projeto.'} texto={e?.erro ?? ''} acao={<button type="button" className="btn" onClick={() => leituras.ler(pasta, desde)}>Tentar de novo</button>} />
        : situacao === 'parada' && e?.parou ? <Estado tipo="vazio" titulo="A leitura parou." texto="O trama só lê os arquivos. Nada é alterado nem executado." acao={<button type="button" className="btn p" onClick={() => leituras.ler(pasta, desde)}>Ler o projeto</button>} />
          : <div className="pd-espera"><CarregandoTrama texto={FASE[e?.andou?.fase ?? 'lendo']} progresso={e?.andou?.total ? e.andou.feito / e.andou.total : undefined} detalhe={e?.andou?.total ? `${e.andou.feito.toLocaleString('pt-BR')} de ${e.andou.total.toLocaleString('pt-BR')}` : 'Só leitura: nada é alterado nem executado'} />{leReal && <button type="button" className="btn" onClick={() => leituras.parar(pasta)}>Parar</button>}</div>}
    </div>
  );
  return (
    <div className="pd pd-frota" data-ficha={ficha} ref={raiz} tabIndex={-1}>
      <div className="pd-corpo">
        {ver === 'dados' ? <Dados ix={ix} fz={fz} /> : ver === 'mudou' ? (
          <Mudou ix={ix} leitura={leitura} desde={desde ?? 'HEAD'} lendo={lendo} copia={lente && { agente: AGENTES[lente.agente].nome, abrir: () => verTarefa(lente.id) }} quem={quem} fz={fz} zoom={zoom} aoZoom={setZoom}
            aoEscolher={(d) => ir({ ...olhar, desde: d }, true)} aoCopiar={() => { if (leitura.mudou) copiar(mudancaEmTexto(ix, leitura.mudou), 'Resumo copiado.'); }} aberta={lig?.onde === aqui ? lig.id : undefined} aoTocarNo={(id) => setLig(id ? { onde: aqui, id } : null)} />
        ) : <>
          <Mapa ix={ix} m={m} foco={foco} passo={passo} passados={passados} marcaDaPeca={u && ((id) => u.pecas.get(id))} marcaDoFio={u && ((t) => marcaDoTraco(t, u.fios))} quem={quem} aceso={aceso} aberta={traco?.id} zoom={zoom} aoZoom={setZoom}
            aoTocarNo={agora ? undefined : (t) => setLig(traco?.id === t.id ? null : { onde: aqui, id: t.id })} aoTocar={toca} aoVoltar={traco ? () => setLig(null) : foco ? () => fz.focar(undefined) : undefined} />
          <Lado geral={!traco && !p} chave={traco?.id ?? foco?.id ?? ''}>
            {traco ? <Ligacao ix={ix} t={traco} nome={nomeNoMapa} aoFechar={() => setLig(null)} fz={fz} /> : p && foco ? (
              <Ficha ix={ix} foco={foco} passo={agora} foram={foram} fz={fz} quem={lente ? undefined : quem?.get(p.id)} aoAgente={(id) => ir({ ver: 'mapa', lente: id, foco: p.id })}
                mudou={lente && daqui.length > 0 && <section className="pd-sec"><Titulo n={4} tom="agente" marca={<MotorLogo a={lente.agente} size={13} />}>O que mudou aqui</Titulo><Novas l={daqui} fz={fz} /></section>} />
            ) : <Geral ix={ix} nome={nome} fz={fz} />}
          </Lado>
        </>}
        <div className="fr-livre">
          {agora && perc ? <Percurso mede={medeBarra} l={passos} i={i} toca={perc.toca} ir={(n) => setPerc({ ...perc, i: n })} tocar={(v) => setPerc({ ...perc, i, toca: v })} sair={() => setPerc(null)} abrir={fz.abrir} /> : children}
        </div>
      </div>
    </div>
  );
}
