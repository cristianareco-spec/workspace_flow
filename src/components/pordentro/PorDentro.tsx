/**
 * Por dentro (0.43): como um sistema funciona, em nível de engenharia, a partir do código de verdade.
 * Três jeitos de olhar: o mapa (quem chama quem), os dados (quem lê e quem grava) e o que mudou (antes e depois, pelo git).
 * Esta casca não sabe de onde vem a leitura: quem a usa entrega os dados e o que fazer com cada toque.
 */
import '../../styles/por-dentro.css';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../ui';
import { Estado } from '../MarcaMotion';
import { TIPO, caminho, cenas, mapa, paradas, procurar, rotulo, type Andamento, type Foco, type Indice, type Leitura, type Linha, type Parada, type Traco } from '../../data/porDentro';
import { Dados, No } from './Dados';
import { Ficha, Geral, Ligacao, chaveDoPasso, type Fazer } from './Ficha';
import { Mapa } from './Mapa';
import { Mudou, desdePadrao } from './Mudou';
import { Percurso } from './Percurso';
import { CarregandoTrama } from '../plano/Cobranca';

export type Aba = 'mapa' | 'dados' | 'mudou';
export type Vista = { aba?: Aba; foco?: Foco; desde?: string };
export type Situacao = 'sem-pasta' | 'parada' | 'lendo' | 'pronta' | 'erro';
type Props = {
  nome: string; pasta?: string; exemplo?: boolean; situacao: Situacao; leitura?: Leitura; ix?: Indice; andou?: Andamento; erro?: string; vista: Vista; aoVer: (v: Vista) => void;
  abrir: Fazer['abrir']; copiar: (o: { peca: string } | 'mudanca') => void; escolher: () => void; ler: (desde?: string) => void; parar: () => void; /** Botões do card (abrir no espaço). */ children?: ReactNode;
  /** Aberto direto no espaço, sem moldura: o topo é o do próprio espaço, com o caminho de volta. */ tela?: { de: string; sair: () => void };
};
const ABAS: [Aba, string][] = [['mapa', 'Mapa'], ['dados', 'Dados'], ['mudou', 'O que mudou']];
const FASE: Record<Andamento['fase'], string> = { lendo: 'Lendo os arquivos', ligando: 'Ligando telas, APIs e tabelas', comparando: 'Comparando o antes e o depois' };
const quando = (t: number) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };

export function PorDentro({ nome, pasta, exemplo, situacao, leitura, ix, andou, erro, vista, aoVer, abrir, copiar, escolher, ler, parar, children, tela }: Props) {
  const aba = vista.aba ?? 'mapa', foco = vista.foco && ix?.peca.has(vista.foco.id) ? vista.foco : undefined, desde = vista.desde ?? (leitura ? desdePadrao(leitura) : 'HEAD'), lendo = situacao === 'lendo';
  const [abertos, setAbertos] = useState<Set<string>>(new Set()), [aceso, setAceso] = useState<string>(), [perc, setPerc] = useState<{ l: Parada[]; i: number; toca: boolean } | null>(null), [lig, setLig] = useState<Traco | null>(null), [zoom, setZoom] = useState<number | null>(null), raiz = useRef<HTMLDivElement>(null);
  const m = useMemo(() => ix && mapa(ix, foco ? { foco, so: caminho(ix, foco.id, foco.cena).pecas, abertos } : { abertos }), [ix, foco?.id, foco?.cena, abertos]); // eslint-disable-line react-hooks/exhaustive-deps
  const sair = () => { setPerc(null); setLig(null); }, focar = (f?: Foco) => { sair(); setAceso(undefined); setAbertos(new Set()); aoVer({ ...vista, aba: 'mapa', foco: f }); };
  const fz: Fazer = {
    abrir, focar, apontar: setAceso, copiar: (peca) => copiar({ peca }),
    percorrer: (id, cena) => { if (!ix) return; const c = cena !== undefined ? cenas(ix, id).find((x) => x.id === cena) : undefined, l = paradas(ix, id, c); if (!l.length) return; setLig(null); setAceso(undefined); setAbertos(new Set()); aoVer({ ...vista, aba: 'mapa', foco: { id, ...(c ? { cena: c.id } : {}) } }); setPerc({ l, i: 0, toca: !window.matchMedia('(prefers-reduced-motion: reduce)').matches }); raiz.current?.focus({ preventScroll: true }); },
  };
  const toca = (l: Linha) => {
    setLig(null);
    if (l.k === 'grupo') setAbertos((s) => { const n = new Set(s); if (n.has(l.id)) n.delete(l.id); else n.add(l.id); return n; });
    else if (l.k === 'cena' && foco) focar(foco.cena === l.id.slice(5) ? { id: foco.id } : { id: foco.id, cena: l.id.slice(5) });
    else if (l.k === 'peca') focar(foco?.id === l.id && !foco.cena ? undefined : { id: l.id });
  };
  // Leu de novo e o que estava em foco sumiu, ou trocou de projeto: o passo a passo antigo não vale mais.
  useEffect(() => { setPerc(null); setLig(null); }, [ix]);
  // A aba "O que mudou" pede a comparação que ainda não foi feita.
  const falta = aba === 'mudou' && situacao === 'pronta' && !!leitura?.git && leitura.mudou?.desde !== desde;
  useEffect(() => { if (falta) ler(desde); }, [falta, desde]); // eslint-disable-line react-hooks/exhaustive-deps
  const foram = useMemo(() => new Set(perc?.l.slice(0, perc.i).map((p) => chaveDoPasso(p.fio, p.cena)) ?? []), [perc]), passados = useMemo(() => perc?.l.slice(0, perc.i).map((p) => p.fio), [perc]), agora = perc?.l[perc.i];
  const passo = useMemo(() => (agora ? { fio: agora.fio, cena: agora.cena, n: perc!.i } : undefined), [agora]); // eslint-disable-line react-hooks/exhaustive-deps
  const tecla = (e: React.KeyboardEvent) => {
    const escreve = (e.target as HTMLElement).matches('input, select, textarea'), feito = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.key === 'Escape' && !escreve) { if (lig) { feito(); setLig(null); } else if (perc) { feito(); sair(); } else if (foco && aba === 'mapa') { feito(); focar(undefined); } else if (tela) { feito(); tela.sair(); } return; }
    if (escreve) return;
    if (ix && (e.key === '/' || (tela && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'))) { feito(); raiz.current?.querySelector<HTMLInputElement>('.pd-busca input')?.focus(); }
    if (perc && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { feito(); setPerc({ ...perc, toca: false, i: Math.min(perc.l.length - 1, Math.max(0, perc.i + (e.key === 'ArrowRight' ? 1 : -1))) }); }
    if (perc && e.key === ' ' && !(e.target as HTMLElement).matches('button')) { feito(); setPerc({ ...perc, toca: !perc.toca }); }
  };
  // Aberto no espaço, as teclas são daqui mesmo sem foco em nada: o quadro que ficou atrás não pode se mexer.
  const teclar = useRef(tecla); teclar.current = tecla;
  useEffect(() => {
    if (!tela) return;
    raiz.current?.focus({ preventScroll: true });
    const f = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (raiz.current?.contains(t) || (t !== document.body && !t.closest?.('.canvas-root'))) return; teclar.current(e as unknown as React.KeyboardEvent); e.stopImmediatePropagation(); };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [!tela]); // eslint-disable-line react-hooks/exhaustive-deps
  const nomeNoMapa = (id: string) => m?.colunas.flat().find((l) => l.id === id)?.nome ?? ix?.peca.get(id)?.nome ?? '';
  const p = foco && ix?.peca.get(foco.id), n = leitura?.arquivos ?? 0;
  const verAba = (k: Aba) => { sair(); aoVer({ ...vista, aba: k }); }, onde = exemplo ? 'Projeto de exemplo' : pasta ? pasta.split(/[\\/]/).slice(-2).join('/') : 'Como o sistema funciona';
  const botao = tela ? 'btn g i' : 'cd-btn', acoes = (
    <>
      {ix && <Busca ix={ix} aoEscolher={(id) => focar({ id })} />}
      {!exemplo && <button type="button" className={botao} title={pasta ? 'Trocar a pasta do projeto' : 'Escolher a pasta do projeto'} aria-label="Escolher a pasta do projeto" onClick={escolher}><Icon name="folder" size={14} /></button>}
      {!exemplo && pasta && <button type="button" className={botao} title="Ler o projeto de novo" aria-label="Ler o projeto de novo" disabled={lendo} onClick={() => ler(aba === 'mudou' ? desde : undefined)}><Icon name="reload" size={14} className={lendo ? 'spin' : ''} /></button>}
      {children}
    </>
  );
  const leu = <span>{leitura ? <>{n.toLocaleString('pt-BR')} {n === 1 ? 'arquivo lido' : 'arquivos lidos'} em {(leitura.ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s{!exemplo && ` · ${quando(leitura.quando)}`}{leitura.git?.ramo ? ` · ramo ${leitura.git.ramo}` : ''}{leitura.cortado ? ' · projeto grande: li só uma parte' : ''}</> : 'Só leitura: nada é alterado nem executado'}</span>;
  const legenda = ix && ix.s.modo === 'sistema' && aba !== 'dados' && <span className="pd-legenda"><b><No le />lê</b><b><No grava />grava</b><b><i className="ponto" />chama</b><b><i className="tracejado" />não deu para ter certeza</b></span>;
  return (
    <div className={`pd${tela ? ' pd-tela grid-bg' : ''}`} ref={raiz} tabIndex={-1} onKeyDownCapture={tecla} onKeyDown={tela ? (e) => e.stopPropagation() : undefined}>
      {tela ? (
        <header className="cv-header pd-topo">
          <div className="row">
            <button type="button" className="btn pd-sai" onClick={tela.sair} title={`Voltar para ${tela.de} (Esc)`}><Icon name="back" /><span className="ell">{tela.de}</span></button>
            <span className="pd-marca"><Icon name="xray" size={15} /></span>
            <span className="pd-titulo"><b className="ell">{nome}</b><small className="ell" title={pasta}>{onde}</small></span>
          </div>
          <div className="center">{ix && <div className="seg" role="tablist">{ABAS.map(([k, t]) => <button key={k} type="button" role="tab" className={aba === k ? 'on' : ''} aria-selected={aba === k} onClick={() => verAba(k)}>{t}</button>)}</div>}</div>
          <div className="row pd-acoes">{acoes}</div>
        </header>
      ) : (
        <div className="cd-hd">
          <span className="pd-marca"><Icon name="xray" size={15} /></span>
          <span className="cd-name"><b className="ell">{nome}</b><small className="ell" title={pasta}>{onde}</small></span>
          {ix && <div className="pd-abas nodrag" role="tablist">{ABAS.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={aba === k} onClick={() => verAba(k)}>{t}</button>)}</div>}
          <span className="pd-acoes nodrag">{acoes}</span>
        </div>
      )}
      {lendo && <div className="pd-prog" role="progressbar" aria-label="Lendo o projeto" aria-valuenow={andou?.feito} aria-valuemax={andou?.total}><i style={{ width: `${andou?.total ? Math.round((andou.feito / andou.total) * 100) : 4}%` }} /></div>}
      {erro && <div className="pd-erro" role="alert">{erro}</div>}
      <div className="pd-corpo nodrag">
        {!ix || !leitura || !m ? (
          <div className="pd-vazio">
            {lendo ? <><CarregandoTrama texto={FASE[andou?.fase ?? 'lendo']} progresso={andou?.total ? andou.feito / andou.total : undefined} detalhe={andou?.total ? `${andou.feito.toLocaleString('pt-BR')} de ${andou.total.toLocaleString('pt-BR')}` : 'Só leitura: nada é alterado nem executado'} /><button type="button" className="btn" onClick={parar}>Parar</button></>
              : <Estado tipo="vazio" titulo={situacao === 'sem-pasta' ? 'Veja como um sistema funciona por dentro.' : 'Pronto para ler o projeto.'} texto={situacao === 'sem-pasta' ? 'Escolha a pasta do código. O trama lê os arquivos e mostra o que cada tela chama, onde cada dado é lido e gravado e o que mudou.' : 'O trama lê os arquivos desta pasta e mostra o caminho de cada tela até o dado.'} acao={<button type="button" className="btn p" onClick={() => (situacao === 'sem-pasta' ? escolher() : ler())}>{situacao === 'sem-pasta' ? 'Escolher a pasta' : 'Ler o projeto'}</button>} />}
          </div>
        ) : aba === 'dados' ? <Dados ix={ix} fz={fz} /> : aba === 'mudou' ? <Mudou ix={ix} leitura={leitura} desde={desde} lendo={lendo || falta} aoEscolher={(d) => aoVer({ ...vista, desde: d })} aoCopiar={() => copiar('mudanca')} lig={lig} aoTocarNo={setLig} fz={fz} {...(tela ? { zoom, aoZoom: setZoom } : {})} /> : (
          <>
            <div className="pd-esq">
              <Mapa ix={ix} m={m} foco={foco} passo={passo} passados={passados} aceso={aceso} aberta={lig?.id} aoTocarNo={perc ? undefined : (t) => setLig((x) => (x?.id === t.id ? null : t))} aoTocar={toca} aoVoltar={lig ? () => setLig(null) : foco ? () => focar(undefined) : undefined} {...(tela ? { zoom, aoZoom: setZoom } : {})} />
              {perc && <Percurso l={perc.l} i={perc.i} toca={perc.toca} ir={(i) => setPerc((x) => x && { ...x, i })} tocar={(v) => setPerc((x) => x && { ...x, toca: v })} sair={sair} abrir={abrir} />}
            </div>
            <aside className="pd-lado nowheel" key={lig ? lig.id : foco ? foco.id : ''}>{lig ? <Ligacao ix={ix} t={lig} nome={nomeNoMapa} aoFechar={() => setLig(null)} fz={fz} /> : p && foco ? <Ficha ix={ix} foco={foco} passo={agora} foram={foram} fz={fz} /> : <Geral ix={ix} nome={nome} fz={fz} />}</aside>
          </>
        )}
      </div>
      <div className={tela ? 'pd-rodape' : 'cd-ft pd-pe'}>{leu}{legenda}</div>
    </div>
  );
}

function Busca({ ix, aoEscolher }: { ix: Indice; aoEscolher: (id: string) => void }) {
  const [q, setQ] = useState(''), [i, setI] = useState(0), [on, setOn] = useState(false), l = useMemo(() => procurar(ix, q, 12), [ix, q]), vai = (id: string) => { setQ(''); setOn(false); aoEscolher(id); };
  return (
    <div className="pd-busca" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOn(false); }}>
      <Icon name="search" size={12} /><input value={q} placeholder="Achar tela, API ou tabela" aria-label="Achar tela, API ou tabela" onFocus={() => setOn(true)} onChange={(e) => { setQ(e.target.value); setI(0); setOn(true); }}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(l.length - 1, x + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } else if (e.key === 'Enter' && l[i]) vai(l[i].id); else if (e.key === 'Escape') { setQ(''); setOn(false); e.currentTarget.blur(); } }} />
      {on && q.trim() && <div className="pd-achou nowheel" role="listbox">{l.map((p, k) => { const r = rotulo(p); return <button key={p.id} type="button" role="option" aria-selected={k === i} onPointerEnter={() => setI(k)} onMouseDown={(e) => e.preventDefault()} onClick={() => vai(p.id)}>{r.metodo && <i className="pd-met">{r.metodo}</i>}<span className={r.mono ? 'pd-mono' : ''}>{r.nome}</span><small>{TIPO[p.tipo][0]}</small></button>; })}{!l.length && <p>Nada com esse nome.</p>}</div>}
    </div>
  );
}
