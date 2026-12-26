/**
 * A linha do alto de um projeto por dentro (0.43): o caminho, os jeitos de ver (as pastas, o mapa, os dados e o que mudou), de quem é
 * o código (o projeto ou a cópia de um agente), a busca e em que pé está a leitura. Fora de um projeto, ela é só o caminho.
 */
import '../../styles/frota-por-dentro.css';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { TarefaFrota } from '../../platform';
import { AGENTES } from '../../screens/canvas/agentesInfo';
import { mesmaPasta } from '../../data/comecar';
import { desdeDe, type Olhar, type Vista } from '../../data/frotaPorDentro';
import { telasDe } from '../../data/telasProjeto';
import { useModoLeve } from '../../data/modoLeve';
import { novidades, procurar, rotulo, TIPO, type Indice } from '../../data/porDentro';
import type { IconName } from '../icons';
import { NovidadesRepo } from '../NovidadesRepo';
import { MotorLogo } from '../NoveloUI';
import { Icon } from '../ui';
import { copiaDe } from './Abertos';
import { leituras, leReal, useDaPasta, useVigia } from './lido';

const VISTAS: [Vista | undefined, string, IconName, string][] = [
  [undefined, 'Pastas', 'folder', 'As pastas do projeto, ligadas pelo que usam'], ['telas', 'Telas', 'monitor', 'Cada tela do projeto num cartão com retrato'], ['mapa', 'Mapa', 'rede', 'Que tela chama qual API, e em que dado ela mexe'],
  ['dados', 'Dados', 'grid', 'Quem lê e quem grava cada dado'], ['mudou', 'O que mudou', 'history', 'As telas, APIs e dados que entraram ou saíram'],
];
const haQuanto = (ms: number) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };

type Props = {
  /** O caminho até aqui, com a volta. */ children: ReactNode; /** Vazio fora de um projeto. */ root: string; nome: string; tarefas: TarefaFrota[]; olhar: Olhar; lente?: TarefaFrota; ir: (o: Olhar, troca?: boolean) => void; agora: number;
  /** O botão das propostas da IA, nas vistas em que ele fica nesta linha. */ propostas?: ReactNode;
};
export function TopoDentro({ children, root, nome, tarefas, olhar, lente, ir, agora, propostas }: Props) {
  const pasta = lente ? copiaDe(lente.id) : root, e = useDaPasta(olhar.ver ? pasta : ''), { leitura, ix } = e ?? {}, copias = useMemo(() => tarefas.filter((t) => !t.juntada), [tarefas]);
  const novas = useMemo(() => (ix && leitura?.mudou ? novidades(ix, leitura.mudou).length : 0), [ix, leitura]);
  // quantas telas o trama achou: aparece na aba assim que o projeto foi lido, em qualquer vista
  const lido = useDaPasta(root ? pasta : '')?.ix, telas = useMemo(() => { if (!lido) return 0; const m = telasDe(lido); return m.telas.length + m.resto; }, [lido]);
  return (
    <div className={`tt-topo${root ? ' com-abas' : ''}`}>
      {children}
      {root && <div className="float tt-abas" role="tablist" aria-label="Jeito de ver o projeto">{VISTAS.map(([v, n, icone, dica]) => (
        <button key={n} type="button" role="tab" aria-selected={olhar.ver === v} title={dica} onClick={() => { if (olhar.ver !== v) ir(v ? { ...olhar, ver: v } : {}); }}><Icon name={icone} size={13} /><span>{n}</span>{v === 'mudou' && novas > 0 && <em>{novas}</em>}{v === 'telas' && telas > 0 && <em aria-label={`${telas} ${telas === 1 ? 'tela achada' : 'telas achadas'}`}>{telas}</em>}</button>
      ))}</div>}
      {root && <NovidadesRepo key={root} root={root} nome={nome} />}
      {root && olhar.ver && <>
        <span className="grow" />
        {propostas}
        {copias.length > 0 && <Lente nome={nome} copias={copias} lente={lente} aoEscolher={(id) => ir({ ...olhar, lente: id, desde: undefined })} />}
        {ix && <Busca ix={ix} aoEscolher={(id) => ir({ ver: 'mapa', lente: olhar.lente, foco: id })} />}
        <EmDia pasta={pasta} root={root} copia={!!lente} desde={desdeDe(olhar, !!lente, leitura)} agora={agora} />
      </>}
    </div>
  );
}

/** De quem é o código que está na tela: o projeto, com o que já foi aprovado, ou a cópia em que um agente trabalha. */
function Lente({ nome, copias, lente, aoEscolher }: { nome: string; copias: TarefaFrota[]; lente?: TarefaFrota; aoEscolher: (id: string | undefined) => void }) {
  const [abre, setAbre] = useState(false), caixa = useRef<HTMLDivElement>(null), vai = (id?: string) => { setAbre(false); if (id !== lente?.id) aoEscolher(id); };
  useEffect(() => { if (!abre) return; const f = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAbre(false); }; window.addEventListener('pointerdown', f, true); return () => window.removeEventListener('pointerdown', f, true); }, [abre]);
  const arquivos = (t: TarefaFrota) => { const n = Math.max(t.arquivos?.length ?? 0, t.mudou.arquivos); return n ? `${n} ${n === 1 ? 'arquivo mudado' : 'arquivos mudados'}` : 'nada mudou ainda'; };
  return (
    <div className="tt-proj tt-lente" ref={caixa} onKeyDown={(e) => { if (e.key === 'Escape' && abre) { e.stopPropagation(); setAbre(false); } }}>
      <button type="button" className={`float${lente ? ' copia' : ''}`} aria-haspopup="menu" aria-expanded={abre} aria-label={`De quem é o código: ${lente ? `cópia do ${AGENTES[lente.agente].nome}, ${lente.titulo}` : 'projeto'}`} title={lente?.titulo ?? 'Ver o código do projeto ou a cópia de um agente'} onClick={() => setAbre(!abre)}>
        {lente ? <MotorLogo a={lente.agente} size={14} /> : <Icon name="folder" size={13} />}<span>{lente ? `Cópia do ${AGENTES[lente.agente].nome}` : 'Código do projeto'}</span><Icon name="chev-d" size={12} />
      </button>
      {abre && <div className="tt-menu" role="menu">
        <button type="button" role="menuitemradio" aria-checked={!lente} onClick={() => vai()}><Icon name="folder" size={14} /><span className="tt-lente-t"><b className="ell">{nome}</b><small>O que já foi aprovado</small></span></button>
        {copias.map((t) => <button key={t.id} type="button" role="menuitemradio" aria-checked={t.id === lente?.id} title={t.titulo} onClick={() => vai(t.id)}><MotorLogo a={t.agente} size={14} /><span className="tt-lente-t"><b className="ell">{t.titulo}</b><small>Cópia do {AGENTES[t.agente].nome} · {arquivos(t)}</small></span></button>)}
      </div>}
    </div>
  );
}

/** Em que pé está a leitura. Tocar lê de novo; enquanto lê, para. No navegador não há pasta para ler, e a faixa "Exemplo" já diz isso. */
function EmDia({ pasta, root, copia, desde, agora }: { pasta: string; root: string; copia: boolean; desde?: string; agora: number }) {
  const e = useDaPasta(pasta), leve = useModoLeve((s) => s.leve), vigiado = useVigia((s) => s.ok && mesmaPasta(s.root, root)), l = e?.leitura;
  if (!leReal || !e || !l) return null;
  const lendo = !!e.lendo && !e.lendo.sozinho, vivo = !leve && !e.parou && (copia || vigiado), ha = haQuanto(Math.max(agora, Date.now()) - l.quando), n = l.arquivos;
  const conta = `${n.toLocaleString('pt-BR')} ${n === 1 ? 'arquivo lido' : 'arquivos lidos'} em ${(l.ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s, ${ha}${l.git?.ramo ? `, no ramo ${l.git.ramo}` : ''}.${l.cortado ? ' Projeto muito grande: o trama leu uma parte.' : ''}`;
  const [jeito, texto, dica] = lendo ? ['lendo', 'Lendo…', 'Tocar para a leitura'] : e.erro ? ['erro', 'Não atualizou', `${e.erro} Toque para tentar de novo.`] : vivo ? [`vivo${e.lendo ? ' relendo' : ''}`, 'Ao vivo', `Quando o código muda, o mapa muda junto. ${conta}`] : e.novo ? ['novo', 'O código mudou', `Toque para ler de novo. ${conta}`] : ['', `Lido ${ha}`, `${conta} Toque para ler de novo.`];
  return <button type="button" className={`float tt-leu ${jeito}`} title={dica} aria-label={`${texto}. ${dica}`} onClick={() => (lendo ? leituras.parar(pasta) : void leituras.ler(pasta, desde))}><i /><span>{texto}</span></button>;
}

function Busca({ ix, aoEscolher }: { ix: Indice; aoEscolher: (id: string) => void }) {
  const [q, setQ] = useState(''), [i, setI] = useState(0), [on, setOn] = useState(false), l = useMemo(() => procurar(ix, q, 12), [ix, q]), campo = useRef<HTMLInputElement>(null), vai = (id: string) => { setQ(''); setOn(false); campo.current?.blur(); aoEscolher(id); };
  return (
    <div className="tt-busca" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOn(false); }}>
      <label className="float" data-caixa-foco><Icon name="search" size={13} /><input ref={campo} value={q} placeholder="Achar tela, API ou tabela" aria-label="Achar tela, API ou tabela" title="Achar tela, API ou tabela ( / )" onFocus={() => setOn(true)} onChange={(e) => { setQ(e.target.value); setI(0); setOn(true); }}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(l.length - 1, x + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } else if (e.key === 'Enter' && l[i]) vai(l[i].id); else if (e.key === 'Escape') { setQ(''); setOn(false); e.currentTarget.blur(); } }} /></label>
      {on && q.trim() && <div className="tt-menu tt-achou" role="listbox" aria-label="O que achei">{l.map((p, k) => { const r = rotulo(p); return <button key={p.id} type="button" role="option" aria-selected={k === i} onPointerEnter={() => setI(k)} onMouseDown={(e) => e.preventDefault()} onClick={() => vai(p.id)}>{r.metodo && <i className="tt-met">{r.metodo}</i>}<span className={`ell${r.mono ? ' tt-mono' : ''}`}>{r.nome}</span><small>{TIPO[p.tipo][0]}</small></button>; })}{!l.length && <p>Nada com esse nome.</p>}</div>}
    </div>
  );
}
