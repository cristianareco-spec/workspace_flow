/**
 * A ficha de "Por dentro" (0.43): em palavras, o que o mapa mostra em linhas. Toda frase leva ao arquivo e à linha que a prova.
 * Sem nada escolhido, a conclusão primeiro: do que o sistema é feito, o que está no centro e o que vale conferir.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { No } from './No';
import { Icon } from '../ui';
import { MotorLogo } from '../NoveloUI';
import { Titulo } from '../Titulo';
import type { IconName } from '../icons';
import { pedidoAqui, type NaPeca } from '../../data/frotaPorDentro';
import { ERA, TIPO, VERBO, CABEM_CENAS, cenas, chaveDoFio, coluna, comeco, conferir, deCodigo, dizGatilho, lista, quemUsa, resumo, rotulo, semDestinoDe, verboDoTraco, type Aviso, type Fio, type Foco, type Gatilho, type Indice, type Lugar, type Parada, type Peca, type Prova, type SemDestino, type TipoFio, type TipoPeca, type Traco, type Uso } from '../../data/porDentro';

export type Fazer = {
  /** Abre o arquivo na linha. Sem ele (versão web), o lugar vira texto. */ abrir?: (arquivo: string, linha?: number) => void; focar: (f: Foco | undefined) => void; percorrer: (id: string, cena?: string) => void; copiar: (id: string) => void; apontar: (id?: string) => void;
  /** Põe o começo do pedido na caixa de comando, com o lugar certo. */ pedir: (comeco: string) => void;
};
const curto = (a: string) => a.split('/').pop() ?? a;
/** Endereço comprido quebra na barra, e não no meio da palavra. */
export const Quebra = ({ t }: { t: string }) => <>{t.split(/(?<=[/:._-])(?=[^/:._-])/).map((x, i) => <Fragment key={i}>{i > 0 && <wbr />}{x}</Fragment>)}</>;
export function LugarBtn({ l, abrir }: { l: Lugar; abrir: Fazer['abrir'] }) {
  const t = `${curto(l.arquivo)}:${l.linha}`;
  return abrir ? <button type="button" className="pd-lugar" title={`Abrir ${l.arquivo}:${l.linha}`} onClick={(e) => { e.stopPropagation(); abrir(l.arquivo, l.linha); }}>{t}</button> : <span className="pd-lugar so" title={`${l.arquivo}:${l.linha}`}>{t}</span>;
}
/** O trecho do código que prova a ligação. Quando ela passa por outros arquivos, o caminho aparece inteiro. */
export function ProvaDe({ p, abrir }: { p: Prova; abrir: Fazer['abrir'] }) {
  const via = (p.via ?? []).filter((v) => v.arquivo !== p.arquivo || v.linha !== p.linha);
  return (
    <div className="pd-prova">
      {via.length > 0 && <div className="pd-via">{via.map((v, i) => <span key={i}><LugarBtn l={v} abrir={abrir} /><i>→</i></span>)}<LugarBtn l={p} abrir={abrir} /></div>}
      <code>{p.trecho || 'Sem trecho para mostrar.'}</code>
    </div>
  );
}
export const chaveDoPasso = (f: Fio, cena?: string) => `${cena ?? ''}|${chaveDoFio(f)}`;
const TOM: Record<TipoFio, string> = { chama: 'chama', le: 'le', grava: 'grava', usa: 'usa', avisa: 'usa', abre: 'chama', aponta: 'chama' };
const DIZ: Record<TipoFio, string> = { ...VERBO, grava: 'grava' };
/** A marca de cada peça e de cada momento, no título (a mesma em todas as vistas). */
export const ICONE_PECA: Record<TipoPeca, IconName> = { tela: 'monitor', moldura: 'frame', acao: 'send', api: 'plug', tarefa: 'clock', rotina: 'cog', tabela: 'stack', armazem: 'folder', externo: 'globe', modulo: 'cube' };
const ICONE_GATILHO: Record<Gatilho['t'], IconName> = { abrir: 'open', clicar: 'cursor', enviar: 'send', mudar: 'pen' };

/** Uma ligação em palavras. Tocar mostra o trecho; o nome leva até a peça. */
function Elo({ f, alvo, verbo, nota, dentro, agora, foi, fz }: { f: Fio; alvo: Peca; verbo?: string; nota?: string; dentro?: boolean; agora?: boolean; foi?: boolean; fz: Fazer }) {
  const [aberto, setAberto] = useState(false), eu = useRef<HTMLLIElement>(null), p = f.provas[0], r = rotulo(alvo), via = p?.via?.[0] ?? p;
  useEffect(() => { if (agora) eu.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [agora]);
  return (
    <li ref={eu} className={`pd-elo${dentro ? ' dentro' : ''}${agora ? ' agora' : ''}${foi ? ' foi' : ''}`} onPointerEnter={() => fz.apontar(alvo.id)} onPointerLeave={() => fz.apontar(undefined)}>
      <div className="pd-elo-l">
        <button type="button" className="pd-elo-b" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}><i className={`pd-v ${TOM[f.tipo]}`}>{verbo ?? DIZ[f.tipo]}</i></button>
        <button type="button" className={`pd-ir${r.mono ? ' pd-mono' : ''}`} title={`Ver ${alvo.nome} no mapa`} onClick={() => fz.focar({ id: alvo.id })}>{r.metodo && <i className="pd-met">{r.metodo}</i>}<span><Quebra t={r.nome} /></span></button>
        {via && <LugarBtn l={via} abrir={fz.abrir} />}
      </div>
      {(nota || f.selo === 'suposicao') && <small className="pd-nota">{[nota, f.selo === 'suposicao' ? 'pelo que dá para ver no código' : ''].filter(Boolean).join(' · ')}</small>}
      {(aberto || agora) && p && <ProvaDe p={p} abrir={fz.abrir} />}
    </li>
  );
}
function Guarda({ p, fz }: { p: Peca; fz: Fazer }) {
  return p.guarda ? <li className="pd-elo dentro"><div className="pd-elo-l"><i className="pd-v guarda"><Icon name="lock" size={10} /></i><span className="pd-ir so">confere {p.guarda.jeito === 'login' ? 'o login' : 'uma chave secreta'}</span><LugarBtn l={p.guarda} abrir={fz.abrir} /></div></li> : null;
}
function Lista({ titulo, icone, n, children }: { titulo: string; icone: IconName; n: number; children: ReactNode }) { return <section className="pd-sec"><Titulo n={4} icone={icone}>{titulo}<Quantos n={n} /></Titulo><ul>{children}</ul></section>; }
const Quantos = ({ n }: { n: number }) => <span className="tit-n">{n}</span>;
/** Lista longa começa curta. */
function Alguns<T>({ l, max = 30, faz }: { l: T[]; max?: number; faz: (x: T, i: number) => ReactNode }) {
  const [tudo, setTudo] = useState(false);
  return <>{(tudo ? l : l.slice(0, max)).map(faz)}{l.length > max && !tudo && <li><button type="button" className="pd-mais" onClick={() => setTudo(true)}>Mostrar mais {l.length - max}</button></li>}</>;
}

/* ---------- Sem nada escolhido ---------- */
export function Geral({ ix, nome, fz }: { ix: Indice; nome: string; fz: Fazer }) {
  const r = resumo(ix), av = conferir(ix), c = comeco(ix);
  return (
    <div className="pd-ficha">
      <header><Titulo tom="codigo" icone="xray" dica="Projeto">{nome}</Titulo></header>
      <p className="pd-frase">{r.contagem}.</p>
      {r.centro && <p className="pd-frase">No centro está <button type="button" className={`pd-ficha-b${deCodigo(r.centro.peca.tipo) ? ' pd-mono' : ''}`} onClick={() => fz.focar({ id: r.centro!.peca.id })} onPointerEnter={() => fz.apontar(r.centro!.peca.id)} onPointerLeave={() => fz.apontar(undefined)}>{r.centro.peca.nome}</button>: {r.centro.n} de {r.centro.de} {r.centro.quem[1]}.</p>}
      {c && <div className="pd-atos"><button type="button" className="pd-bt forte" onClick={() => fz.percorrer(c.id)}><Icon name="play" size={12} />Percorrer {coluna(c) === 0 ? c.nome : rotulo(c).nome}</button></div>}
      {av.length > 0 && <section className="pd-sec"><Titulo n={4} tom="atencao" icone="alert">Vale conferir<Quantos n={av.length} /></Titulo>{av.map((a) => <AvisoDe key={a.id} a={a} fz={fz} />)}</section>}
      {!ix.s.pecas.length && <p className="pd-frase fraca">Não reconheci telas, APIs nem tabelas nesta pasta. Confira se é a pasta certa do projeto.</p>}
      {ix.s.modo === 'sistema' && ix.s.pecas.length > 0 && <section className="pd-sec"><Titulo n={4} icone="book">Como ler o mapa</Titulo><ul className="pd-legenda"><li><No le />lê o dado</li><li><No grava />grava o dado</li><li><i className="ponto" />chama</li><li><i className="tracejado" />não deu para ter certeza</li></ul></section>}
    </div>
  );
}
function AvisoDe({ a, fz }: { a: Aviso; fz: Fazer }) {
  const [aberto, setAberto] = useState(a.tom === 'risco');
  return (
    <div className={`pd-aviso ${a.tom}`}>
      <button type="button" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}><i /><span>{a.titulo}</span><Icon name={aberto ? 'chev-d' : 'chev-r'} size={11} /></button>
      {aberto && <div><p>{a.texto}</p><ul><Alguns l={a.itens} max={8} faz={(x, i) => <li key={i} className="pd-elo"><div className="pd-elo-l">{x.peca ? <button type="button" className="pd-ir pd-mono" onClick={() => fz.focar({ id: x.peca! })} onPointerEnter={() => fz.apontar(x.peca)} onPointerLeave={() => fz.apontar(undefined)}><span>{x.nome}</span></button> : <span className="pd-ir pd-mono so"><span>{x.nome}</span></span>}{x.lugar && <LugarBtn l={x.lugar} abrir={fz.abrir} />}</div></li>} /></ul></div>}
    </div>
  );
}

/* ---------- Uma ligação ---------- */
/** Quando se compara o antes e o depois: o projeto de agora, e o que houve com cada ligação (se a chamada continua lá, ela vem inteira). */
export type Compara = { ix: Indice; fio: (f: Fio) => 'entrou' | 'saiu' | SemDestino | undefined; verbo: (t: Traco) => string };
/** O que um nó do mapa é, com o código que o prova. Num grupo, cada ligação de dentro dele. */
export function Ligacao({ ix, t, nome, compara, aoFechar, fz }: { ix: Indice; t: Traco; nome: (id: string) => string; compara?: Compara; aoFechar: () => void; fz: Fazer }) {
  const um = t.fios.length === 1, tem = (compara?.ix ?? ix).peca, houve = (f: Fio) => compara?.fio(f);
  const peca = (id: string) => { const p = ix.peca.get(id)!, r = rotulo(p), txt = `${r.metodo ? `${r.metodo} ` : ''}${r.nome}`; return tem.has(id) ? <button type="button" className={`pd-ficha-b${r.mono ? ' pd-mono' : ''}`} onClick={() => fz.focar({ id })}>{txt}</button> : <b className={r.mono ? 'pd-mono' : ''}>{txt}</b>; };
  // Uma ligação de antes é contada no passado, e o lugar não abre: a linha já é outra.
  const frase = (f: Fio) => { const h = houve(f), x = typeof h === 'object' ? h : undefined; return { x, foi: h === 'saiu', verbo: x ? `ainda ${VERBO[f.tipo]}` : h === 'saiu' ? ERA[f.tipo] : VERBO[f.tipo], fim: x ? ', que não achei mais.' : '', provas: x ? [x.prova] : f.provas, abrir: h === 'saiu' ? undefined : fz.abrir }; };
  const h1 = um ? houve(t.fios[0]) : undefined;
  return (
    <div className="pd-ficha">
      <header><button type="button" className="pd-volta" onClick={aoFechar}><Icon name="back" size={12} />Voltar</button>{um ? <small>{typeof h1 === 'object' ? 'Chamada sem destino' : h1 === 'saiu' ? 'Ligação que saiu' : h1 === 'entrou' ? 'Ligação nova' : 'Ligação'}</small> : <Titulo tom="codigo" icone="conn" dica={`${t.fios.length} ligações`}>{nome(t.de)} {(compara?.verbo ?? verboDoTraco)(t)} {nome(t.para)}</Titulo>}</header>
      <ul className="pd-ligs"><Alguns l={t.fios} max={14} faz={(f) => { const d = frase(f); return (
        <li key={chaveDoFio(f)} className={d.foi ? 'foi' : ''}><p className={um ? 'grande' : ''}>{peca(f.de)} {d.verbo} {peca(f.para)}{d.fim}</p>
          {(f.gatilho || f.selo === 'suposicao') && <small className="pd-nota">{[f.gatilho ? dizGatilho(f.gatilho) : '', f.selo === 'suposicao' ? 'pelo que dá para ver no código' : ''].filter(Boolean).join(' · ')}</small>}
          {d.provas.slice(0, um ? 8 : 2).map((p, i) => <div key={i}>{!p.via?.some((v) => v.arquivo !== p.arquivo || v.linha !== p.linha) && (d.foi ? <small className="pd-estava">estava em <LugarBtn l={p} abrir={undefined} /></small> : <LugarBtn l={p} abrir={d.abrir} />)}<ProvaDe p={p} abrir={d.abrir} /></div>)}
          {d.provas.length > (um ? 8 : 2) && <small className="pd-nota">e em mais {d.provas.length - (um ? 8 : 2)} {d.provas.length - (um ? 8 : 2) === 1 ? 'lugar' : 'lugares'}</small>}
        </li>); }} /></ul>
    </div>
  );
}

/* ---------- O que não tem destino ---------- */
type Solta = ReturnType<typeof semDestinoDe>[number];
function Chamada({ x, fz }: { x: Solta; fz: Fazer }) {
  const [aberto, setAberto] = useState(false), [, metodo, rota] = /^(?:([A-Z]+) )?(.*)$/.exec(x.endereco)!;
  return (
    <li className="pd-elo">
      <div className="pd-elo-l"><button type="button" className="pd-elo-b" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}><i className="pd-v chama">{VERBO[x.tela ? 'abre' : 'chama']}</i></button><span className="pd-ir pd-mono so">{metodo && <i className="pd-met">{metodo}</i>}<span><Quebra t={rota} /></span></span><LugarBtn l={x.prova} abrir={fz.abrir} /></div>
      {x.gatilhos.length > 0 && <small className="pd-nota">{lista(x.gatilhos.map((g, i) => (i ? dizGatilho(g).replace(/^./, (c) => c.toLowerCase()) : dizGatilho(g))))}</small>}
      {aberto && <ProvaDe p={x.prova} abrir={fz.abrir} />}
    </li>
  );
}
/** O que esta peça chama e o leitor não achou: o endereço, o momento e a linha. Sem alarme, porque pode ser outro sistema. */
function SemDestinoAqui({ l, fz }: { l: Solta[]; fz: Fazer }) {
  return <section className="pd-sec pd-sem"><Titulo n={4} tom="atencao" icone="alert">Sem destino<Quantos n={l.length} /></Titulo><p>{l.length === 1 ? 'Não achei este endereço' : 'Não achei estes endereços'} neste projeto. Pode ser outro sistema, ou uma API que ainda não existe.</p><ul><Alguns l={l} max={8} faz={(x) => <Chamada key={`${x.endereco}|${x.prova.arquivo}:${x.prova.linha}`} x={x} fz={fz} />} /></ul></section>;
}

/* ---------- Uma peça ---------- */
export function Ficha({ ix, foco, passo, foram, quem, aoAgente, mudou, fz }: { ix: Indice; foco: Foco; passo?: Parada; foram: Set<string>; /** Os agentes que estão mexendo nesta peça. */ quem?: NaPeca[]; aoAgente: (id: string) => void; /** O que a cópia que está na tela mudou nela. */ mudou?: ReactNode; fz: Fazer }) {
  const p = ix.peca.get(foco.id)!, r = rotulo(p), agora = passo && chaveDoPasso(passo.fio, passo.cena), daTela = coluna(p) === 0, cs = daTela ? cenas(ix, p.id) : [], grande = cs.length > CABEM_CENAS;
  const elo = (f: Fio, alvo: Peca, x: { verbo?: string; nota?: string; dentro?: boolean; cena?: string } = {}) => { const k = chaveDoPasso(f, x.cena); return <Elo key={k} f={f} alvo={alvo} verbo={x.verbo} nota={x.nota} dentro={x.dentro} agora={k === agora} foi={foram.has(k)} fz={fz} />; };
  const usos = daTela ? { direto: [], telas: [] } : quemUsa(ix, p.id), sai = (ix.sai.get(p.id) ?? []).filter((f) => f.tipo !== 'aponta' && f.tipo !== 'abre'), aponta = [...(ix.sai.get(p.id) ?? []).filter((f) => f.tipo === 'aponta').map((f) => ({ f, id: f.para })), ...(ix.chega.get(p.id) ?? []).filter((f) => f.tipo === 'aponta').map((f) => ({ f, id: f.de }))];
  const abre = (ix.sai.get(p.id) ?? []).filter((f) => f.tipo === 'abre'), porOnde = [...new Map(usos.telas.filter((u) => u.por).map((u) => [u.peca.id, u])).values()], quando = (u: Uso) => (u.gatilhos.length ? lista([...new Set(u.gatilhos.map((g) => dizGatilho(g).replace(/^./, (x) => x.toLowerCase())))], 2) : undefined);
  const grupos: [string, IconName, Uso[]][] = p.tipo === 'tabela' || p.tipo === 'armazem' ? [['Quem grava', 'pen', usos.direto.filter((u) => u.tipo === 'grava')], ['Quem lê', 'book', usos.direto.filter((u) => u.tipo !== 'grava')]] : p.tipo === 'externo' || p.tipo === 'modulo' ? [['Quem usa', 'conn', usos.direto]] : [['Quem chama', 'conn', usos.direto]];
  const faltam = semDestinoDe(ix, p.id), campos = p.campos ?? [], semRls = p.tipo === 'tabela' && !p.rls && /(?:^|\/)supabase\/.*\.sql$/.test(p.arquivo ?? '');
  return (
    <div className="pd-ficha">
      <header><button type="button" className="pd-volta" onClick={() => fz.focar(undefined)}><Icon name="back" size={12} />Mapa inteiro</button>
        <Titulo tom="codigo" icone={ICONE_PECA[p.tipo]} dica={TIPO[p.tipo][0].charAt(0).toUpperCase() + TIPO[p.tipo][0].slice(1)}>{r.metodo && <i className="pd-met forte">{r.metodo}</i>}<span className={r.mono ? 'pd-mono' : ''}><Quebra t={r.nome} /></span></Titulo>
        <div className="pd-sub">{p.rota && p.tipo === 'tela' && !p.suposta && <code>{p.rota}</code>}{p.hora && <span>{p.hora}</span>}{p.arquivo && <LugarBtn l={{ arquivo: p.arquivo, linha: p.linha ?? 1 }} abrir={fz.abrir} />}</div>
      </header>
      <div className="pd-atos">
        {!grande && (cs.length > 0 || usos.direto.length + sai.length > 0) && <button type="button" className="pd-bt forte" onClick={() => fz.percorrer(p.id, foco.cena)}><Icon name="play" size={12} />Percorrer</button>}
        <button type="button" className="pd-bt" title="Começa o pedido na caixa de baixo, já com o arquivo e a linha" onClick={() => fz.pedir(pedidoAqui(p))}><Icon name="pen" size={12} />Pedir mudança aqui</button>
        <button type="button" className="pd-bt so" aria-label="Copiar a explicação" title="Copiar esta explicação em texto, com arquivo e linha" onClick={() => fz.copiar(p.id)}><Icon name="copy" size={12} /></button>
      </div>
      {!!quem?.length && <section className="pd-sec"><Titulo n={4} tom="agente" marca={<MotorLogo a={quem[0].agente} size={13} />}>{quem.some((q) => q.vivo) ? 'Mexendo aqui agora' : 'Quem mexeu aqui'}</Titulo><ul>{quem.map((q) => <li key={q.id}><button type="button" className="pd-agente" title="Ver esta peça na cópia dele, com o que mudou" onClick={() => aoAgente(q.id)}><MotorLogo a={q.agente} size={14} /><span className="ell">{q.titulo}</span>{q.vivo && <i>editando</i>}<Icon name="chev-r" size={11} /></button></li>)}</ul></section>}
      {mudou}
      {grande && <p className="pd-frase fraca">São {cs.length} momentos nesta tela. Escolha um para ver só o caminho dele.</p>}
      {p.env && p.env.length > 0 && <p className="pd-frase fraca">Chaves no ambiente: {p.env.map((e) => <code key={e}>{e}</code>)}</p>}
      {(p.rls || semRls) && <p className={`pd-frase${semRls ? ' alerta' : ' fraca'}`}>{p.rls ? `Regras de acesso (RLS) ligadas${p.regras ? `: ${p.regras}` : ''}.` : 'Não achei regras de acesso (RLS) no código.'}</p>}
      {campos.length > 0 && <section className="pd-sec"><Titulo n={4} icone="list">Colunas<Quantos n={campos.length} /></Titulo><div className="pd-campos">{campos.slice(0, 24).map((c) => <code key={c.nome}>{c.nome}</code>)}{campos.length > 24 && <span>mais {campos.length - 24}</span>}</div></section>}

      {cs.map((c) => <Momento key={c.id} titulo={dizGatilho(c.gatilho)} icone={c.gatilho ? ICONE_GATILHO[c.gatilho.t] : 'clock'} n={c.passos.length} fechado={grande && foco.cena !== c.id} so={foco.cena === c.id} aoEscolher={() => fz.focar(foco.cena === c.id ? { id: p.id } : { id: p.id, cena: c.id })} aoPercorrer={() => fz.percorrer(p.id, c.id)}>
        {c.passos.map((x) => <div key={chaveDoPasso(x.fio, c.id)} className="pd-passo">{elo(x.fio, x.alvo, { cena: c.id })}{x.fio.tipo === 'chama' && <Guarda p={x.alvo} fz={fz} />}{x.depois.map((f) => elo(f, ix.peca.get(f.para)!, { dentro: true, cena: c.id }))}</div>)}
      </Momento>)}
      {faltam.length > 0 && !foco.cena && <SemDestinoAqui l={faltam} fz={fz} />}
      {!daTela && grupos.map(([t, icone, l]) => l.length > 0 && <Lista key={t} titulo={t} icone={icone} n={l.length}><Alguns l={l} faz={(u) => elo(u.fio, u.peca, { verbo: u.tipo === 'chama' ? 'chama' : undefined, nota: quando(u) })} /></Lista>)}
      {!daTela && (sai.length > 0 || p.guarda) && <Lista titulo="O que faz" icone="cog" n={sai.length}><Guarda p={p} fz={fz} /><Alguns l={sai} faz={(f) => elo(f, ix.peca.get(f.para)!)} /></Lista>}
      {porOnde.length > 0 && <Lista titulo="Telas que chegam aqui" icone="monitor" n={porOnde.length}><Alguns l={porOnde} max={12} faz={(u) => <li key={u.peca.id} className="pd-elo" onPointerEnter={() => fz.apontar(u.peca.id)} onPointerLeave={() => fz.apontar(undefined)}><div className="pd-elo-l"><button type="button" className="pd-ir" onClick={() => fz.focar({ id: u.peca.id })}><span>{u.peca.nome}</span></button><small className="pd-por">por {rotulo(u.por!).nome}</small></div></li>} /></Lista>}
      {aponta.length > 0 && <Lista titulo="Ligada a" icone="rede" n={aponta.length}><Alguns l={aponta} max={12} faz={(a) => elo(a.f, ix.peca.get(a.id)!, { verbo: a.id === a.f.para ? 'aponta para' : 'vem de' })} /></Lista>}
      {abre.length > 0 && !foco.cena && <Lista titulo="Leva para" icone="route" n={abre.length}><Alguns l={abre} max={12} faz={(f) => elo(f, ix.peca.get(f.para)!)} /></Lista>}
      {!cs.length && !sai.length && !usos.direto.length && !abre.length && !aponta.length && !faltam.length && <p className="pd-frase fraca">{daTela ? 'Não achei nada que esta tela chame ou guarde. Pode ser uma página só de leitura.' : 'Não achei quem mexe aqui. Pode ser usada por outro sistema ou por uma biblioteca.'}</p>}
    </div>
  );
}
function Momento({ titulo, icone, n, fechado, so, aoEscolher, aoPercorrer, children }: { titulo: string; icone: IconName; n: number; fechado: boolean; so: boolean; aoEscolher: () => void; aoPercorrer: () => void; children: ReactNode }) {
  return (
    <section className={`pd-sec pd-mom${so ? ' so' : ''}`}>
      <Titulo n={4} tom={so ? 'codigo' : 'neutro'} icone={icone} lado={<button type="button" className="pd-play" aria-label={`Percorrer: ${titulo}`} title="Percorrer este caminho" onClick={aoPercorrer}><Icon name="play" size={10} /></button>}><button type="button" onClick={aoEscolher} aria-pressed={so} title={so ? 'Mostrar a tela inteira' : 'Ver só este caminho no mapa'}>{titulo}</button><Quantos n={n} /></Titulo>
      {!fechado && <ul>{children}</ul>}
    </section>
  );
}
