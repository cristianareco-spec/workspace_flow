/**
 * Painéis do projeto de casa: a peça escolhida (medidas e custo), o resumo da obra (total, etapas, régua de
 * referência, avisos) e a tabela de orçamento com preços editáveis.
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent as KE, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { IconName } from '../../components/icons';
import { Rotulo, Titulo, type TomTitulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { Select } from '../../components/Select';
import { money, CURRENCIES, type BudgetExtra, type Currency } from '../../data/build';
import {
  ACABAMENTOS, acompanhar, acharPeca, alturaDaEscada, alturaTelhado, ambientes, areaTelhado, areasDaCasa, comLaje, compDe, comNome, contornoAcima, escadaMedidas, FORROS, FUNDACOES, JANELAS, LAJES, loteDaCasa, medirParede, MOVEIS, mudarPeca, PADROES, PRECO_MAX, PAREDES, PILARES, PISOS, PORTAS, REGIOES, semTeto, TELHADOS, TELHAS, USOS,
  type Abertura, type Acabamento, type Casa, type Comodo, type Escada, type Forro, type Fundacao, type Laje, type ModeloJanela, type ModeloPilar, type ModeloPorta, type Movel, type Nivel, type Padrao, type Parede, type Pilar, type Piso, type Regiao, type Telha, type Telhado, type TipoMovel, type TipoParede, type TipoTelhado, type Uso, type Viga,
} from '../../data/casa';
import { apagarComodo, medidaLivre, medirComodo, porPronto, PRONTOS, trocarUso, type Pronto } from '../../data/casaComodo';
import { avisosDaCasa, CUB, custoDaPeca, ETAPAS, nomeDerivado, ondeDoAviso, orcar, precoPeca, qtdTexto, SINAPI, type AvisoCasa, type Etapa, type GrupoPeca } from '../../data/casaCusto';
import { EscadaPlanta, m2, metros, SimboloAbertura } from './CasaPlanta';
import { MovelPlanta } from './furnish';
import { dicaDe, type Ferramenta, type Opcoes } from './CasaPrancheta';

const ops = <K extends string>(o: Record<K, { label: string } | string>) => (Object.keys(o) as K[]).map((v) => { const x = o[v] as { label: string } | string; return { value: v, label: typeof x === 'string' ? x : x.label }; });
/** "R$ 3,50" → 3.5. "4x3" e "8m70" não são um número só: melhor não gravar nada do que gravar 43 ou 870. */
const ler = (t: string) => { if (/\d\s*[^\d.,\s]+\s*\d/.test(t)) return null; let s = t.replace(/[^\d.,-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = Number(s); return s && Number.isFinite(n) ? n : null; };

/** Campo que grava ao sair ou no Enter, e só se a pessoa escreveu outra coisa. Esc desiste. */
function useCampo(atual: string, gravar: (t: string) => void) {
  const ref = useRef<HTMLInputElement>(null), [t, setT] = useState<string | null>(null), aberto = t != null;
  // A planta e o 3D agem ao encostar, antes de o campo perder o foco: sem isto o valor cairia na próxima peça escolhida.
  useEffect(() => {
    if (!aberto) return;
    const f = (e: PointerEvent) => { if ((e.target as Element).closest('.cs-svg, canvas')) flushSync(() => ref.current?.blur()); };
    window.addEventListener('pointerdown', f, true);
    return () => window.removeEventListener('pointerdown', f, true);
  }, [aberto]);
  return [{
    ref, value: t ?? atual, onChange: (e: ChangeEvent<HTMLInputElement>) => setT(e.target.value), onBlur: () => { if (t != null && t !== atual) gravar(t); setT(null); },
    onKeyDown: (e: KE<HTMLInputElement>) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') setT(null); },
  }, setT] as const;
}
/** Campo numérico: aceita vírgula, setas mudam de passo em passo. */
export function Numero({ label, valor, un, min = 0, max = 999, passo = 0.05, casas = 2, onChange, dica }: { label: string; valor: number; un?: string; min?: number; max?: number; passo?: number; casas?: number; onChange: (v: number) => void; dica?: string }) {
  const poe = (v: number | null) => { if (v == null) return; const n = Math.round(Math.max(min, Math.min(max, v)) * 1000) / 1000; if (Math.abs(n - valor) > 1e-6) onChange(n); };
  const [c, setT] = useCampo(valor.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas, useGrouping: false }), (t) => poe(ler(t)));
  return (
    <label className="cs-num" title={dica}>
      <span>{label}</span>
      <span className="cs-inp"><input {...c} inputMode="decimal" aria-label={un ? `${label} (${un})` : label} onFocus={(e) => e.target.select()}
        onKeyDown={(e) => { c.onKeyDown(e); if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); poe((ler(c.value) ?? valor) + (e.key === 'ArrowUp' ? passo : -passo)); setT(null); } }} />{un && <small>{un}</small>}</span>
    </label>
  );
}
function Nome({ label, valor, onChange }: { label: string; valor: string; onChange: (v: string) => void }) {
  const [c] = useCampo(valor, (t) => { const v = t.trim(); if (v && v !== valor) onChange(v); });
  return <input {...c} className="tx" aria-label={label} />;
}
export const Texto = (p: { label: string; valor: string; onChange: (v: string) => void }) => <label className="cs-num"><span>{p.label}</span><span className="cs-inp"><Nome {...p} /></span></label>;
function Lista<K extends string>({ label, valor, opcoes, onChange }: { label: string; valor: K; opcoes: { value: K; label: string }[]; onChange: (v: K) => void }) {
  return <div className="cs-num lista"><span>{label}</span><Select label={label} value={valor} options={opcoes} onChange={onChange} minWidth={210} className="cs-sel" /></div>;
}
const Liga = ({ on, t, onChange }: { on: boolean; t: string; onChange: (v: boolean) => void }) => <button className={`sp-tg${on ? ' on' : ''}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}><i />{t}</button>;
const Grupo = ({ t, ic, tom, children, acao }: { t: string; ic: IconName; tom?: TomTitulo; children: ReactNode; acao?: ReactNode }) => <section className="cs-grupo"><Titulo icone={ic} tom={tom} lado={acao}>{t}</Titulo>{children}</section>;

/** Nome curto de qualquer peça, para o painel e para as listas. */
export function nomeDaPeca(casa: Casa, id: string): { t: string; s: string } {
  const a = acharPeca(casa, id);
  if (!a) return { t: nomeDerivado(id, casa), s: '' };
  const n = casa.niveis[a.ni], onde = casa.niveis.length > 1 ? n.nome : '';
  switch (a.lista) {
    case 'paredes': { const p = a.peca as Parede; return { t: PAREDES[p.tipo].label, s: [`${metros(compDe(p))} m`, onde].filter(Boolean).join(' · ') }; }
    case 'aberturas': { const o = a.peca as Abertura; return { t: (o.tipo === 'janela' ? JANELAS[o.modelo as ModeloJanela] : PORTAS[o.modelo as ModeloPorta]).label, s: [`${metros(o.w)} × ${metros(o.h)} m`, onde].filter(Boolean).join(' · ') }; }
    case 'comodos': { const c = a.peca as Comodo, f = ambientes(n).find((x) => x.c.id === id)?.f; return { t: c.nome, s: [f ? `${m2(f.area)} m²` : '', onde].filter(Boolean).join(' · ') }; }
    case 'pilares': return { t: 'Pilar de concreto', s: onde }; case 'vigas': return { t: 'Viga de concreto', s: [`${metros(compDe(a.peca as Viga))} m`, onde].filter(Boolean).join(' · ') };
    case 'escadas': return { t: 'Escada', s: onde }; case 'moveis': return { t: MOVEIS[(a.peca as Movel).tipo].label, s: onde };
    default: return { t: `Telhado: ${TELHADOS[(a.peca as Telhado).tipo].toLowerCase()}`, s: onde };
  }
}

const CORES = ['', '#F0ECE4', '#D8CFC0', '#C9D3C4', '#BFCCD6', '#D9A98C', '#A9614A', '#5C636B'];

/** Acabamento que cada uso costuma levar. */
/** Quanto a obra muda sem este cômodo: as paredes só dele, o piso, o teto, a luz e o que mais vai junto. */
function SemEle({ casa, id }: { casa: Casa; id: string }) {
  const adiada = useDeferredValue(casa), v = useMemo(() => { const a = acharPeca(adiada, id); return a?.lista === 'comodos' ? orcar(adiada).total - orcar(acompanhar(adiada, { ...adiada, niveis: adiada.niveis.map((x, i) => (i === a.ni ? apagarComodo(x, id) : x)) })).total : 0; }, [adiada, id]);
  return v > 1 ? <p className="cs-dado">Piso, teto, luz e acabamento. Sem o cômodo inteiro, com as paredes, a obra cai <b>{money(casa, v, 0)}</b>.</p> : null;
}

export function PainelPeca({ casa, id, onCasa, onApagar, onSel, onDuplicar, onGirar, onTelhadoTodo }: {
  casa: Casa; id: string; onCasa: (c: Casa) => void; onApagar: () => void; onSel: (id: string | null) => void; onDuplicar: () => void; onGirar: () => void; onTelhadoTodo: (t: Telhado) => void;
}) {
  const a = acharPeca(casa, id), o = orcar(casa), custo = custoDaPeca(o, id), nome = nomeDaPeca(casa, id), $ = (v: number) => money(casa, v, v < 100 ? 2 : 0);
  const nivel = (m: Nivel, ni: number) => { if (m !== casa.niveis[ni]) onCasa({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? m : x)) }); };
  const muda = (p: Record<string, unknown>) => { if (a) nivel(mudarPeca(casa.niveis[a.ni], id, p), a.ni); };
  const duplica = <button className="btn sm" onClick={onDuplicar}><Icon name="copy" size={13} />Duplicar</button>;
  let campos: ReactNode = null, dados: string[] = [];
  if (a) {
    const n = casa.niveis[a.ni];
    if (a.lista === 'paredes') {
      const p = a.peca as Parede;
      campos = <>
        <Lista label="Material" valor={p.tipo} opcoes={ops<TipoParede>(PAREDES)} onChange={(tipo) => muda({ tipo, ...(tipo === 'aberto' ? { h: undefined } : {}) })} />
        <Numero label="Comprimento" un="m" valor={compDe(p)} min={0.2} max={80} onChange={(v) => nivel(medirParede(n, id, v), a.ni)} />
        {p.tipo !== 'aberto' && <Numero label="Altura" un="m" valor={p.h ?? (p.tipo === 'muro' ? 2 : n.h)} min={0.2} max={12} onChange={(v) => muda({ h: Math.abs(v - n.h) < 0.005 && p.tipo !== 'muro' ? undefined : v })} />}
        {p.tipo !== 'aberto' && p.tipo !== 'vidro' && <div className="cs-num"><span>Cor</span><span className="cs-cores">{CORES.map((c) => <button key={c || 'x'} className={(p.cor ?? '') === c ? 'on' : ''} style={{ background: c || undefined }} aria-label={c ? `Cor ${c}` : 'Cor do material'} title={c ? undefined : 'Cor do material'} onClick={() => muda({ cor: c || undefined })}>{!c && <Icon name="x" size={11} />}</button>)}</span></div>}
      </>;
      dados = [PAREDES[p.tipo].uso];
    } else if (a.lista === 'aberturas') {
      const q = a.peca as Abertura, jan = q.tipo === 'janela';
      campos = <>
        {jan ? <Lista label="Modelo" valor={q.modelo as ModeloJanela} opcoes={ops<ModeloJanela>(JANELAS)} onChange={(modelo) => { const m = JANELAS[modelo]; muda({ modelo, w: m.w, h: m.h, peit: m.peit }); }} /> : <Lista label="Modelo" valor={q.modelo as ModeloPorta} opcoes={ops<ModeloPorta>(PORTAS)} onChange={(modelo) => { const m = PORTAS[modelo]; muda({ modelo, w: m.w, h: m.h }); }} />}
        <Numero label="Largura" un="m" valor={q.w} min={0.4} max={8} onChange={(w) => muda({ w })} />
        <Numero label="Altura" un="m" valor={q.h} min={0.3} max={5} onChange={(h) => muda({ h })} />
        {jan && <Numero label="Peitoril" un="m" valor={q.peit} min={0} max={3} dica="Altura do piso até a janela" onChange={(peit) => muda({ peit })} />}
        <div className="cs-linha">{!jan && !['correr', 'portao', 'vao'].includes(q.modelo) && <><button className="btn sm" onClick={() => muda({ lado: !q.lado })}>Abrir para o outro lado</button><button className="btn sm" onClick={() => muda({ inv: !q.inv })}>Trocar a dobradiça</button></>}{duplica}</div>
      </>;
    } else if (a.lista === 'comodos') {
      const c = a.peca as Comodo, f = ambientes(n).find((x) => x.c.id === id)?.f, L = f && medidaLivre(f);
      campos = <>
        <Texto label="Nome" valor={c.nome} onChange={(v) => muda(comNome(c, v))} />
        {L && <><Numero label="Largura por dentro" un="m" valor={L.w} min={0.6} max={40} onChange={(w) => nivel(medirComodo(n, id, { w }), a.ni)} /><Numero label="Fundo por dentro" un="m" valor={L.d} min={0.6} max={40} onChange={(d) => nivel(medirComodo(n, id, { d }), a.ni)} /></>}
        <Lista label="Uso" valor={c.uso} opcoes={ops<Uso>(USOS)} onChange={(uso) => muda(trocarUso(c, uso, n.comodos.filter((x) => x.id !== id).map((x) => x.nome)))} />
        <Lista label="Piso" valor={c.piso} opcoes={ops<Piso>(PISOS)} onChange={(v) => muda({ piso: v })} />
        <Lista label="Paredes" valor={c.parede} opcoes={ops<Acabamento>(ACABAMENTOS)} onChange={(v) => muda({ parede: v })} />
        {/* Teto de laje só onde há laje; sem ela, a conta usa gesso. */}<Lista label="Teto" valor={n.laje === 'nenhuma' && c.forro === 'laje' ? 'auto' : c.forro} opcoes={ops<Forro>(FORROS).filter((x) => x.value !== 'laje' || n.laje !== 'nenhuma')} onChange={(v) => muda({ forro: v })} />
        <div className="cs-linha"><button className="btn sm" onClick={onGirar}><Icon name="girar" size={13} />Girar</button>{duplica}</div>
      </>;
      if (f) dados = [`${m2(f.area, 2)} m² de piso, ${m2(f.per, 2)} m em volta.`];
    } else if (a.lista === 'pilares') { const p = a.peca as Pilar; campos = <><Numero label="Largura" un="m" valor={p.w} min={0.1} max={1.5} onChange={(w) => muda({ w, auto: undefined })} /><Numero label="Fundo" un="m" valor={p.d} min={0.1} max={1.5} onChange={(d) => muda({ d, auto: undefined })} /><div className="cs-linha">{duplica}</div></>; dados = ['Medida de estudo. O engenheiro define a seção e a armação.']; }
    else if (a.lista === 'vigas') { const p = a.peca as Viga; campos = <Numero label="Altura" un="m" valor={p.h} min={0.15} max={1.2} onChange={(h) => muda({ h, auto: undefined })} />; dados = ['Medida de estudo. O engenheiro define a seção e a armação.']; }
    else if (a.lista === 'escadas') {
      const e = a.peca as Escada, m = escadaMedidas(e, alturaDaEscada(casa, a.ni));
      campos = <><Lista label="Formato" valor={e.tipo} opcoes={[{ value: 'reta', label: 'Reta' }, { value: 'U', label: 'Em U, com patamar' }]} onChange={(tipo) => muda({ tipo })} /><Numero label="Largura" un="m" valor={e.w} min={0.6} max={3} onChange={(w) => muda({ w })} /><div className="cs-linha"><button className="btn sm" onClick={() => muda({ rot: (e.rot + 90) % 360 })}><Icon name="girar" size={13} />Girar</button></div></>;
      dados = [`${m.degraus} degraus de ${m2(m.espelho * 100)} cm, piso de ${m2(m.piso * 100)} cm. Ocupa ${metros(m.larg)} × ${metros(m.comp)} m.`];
    } else if (a.lista === 'moveis') { const m = a.peca as Movel; campos = <><Lista label="Móvel" valor={m.tipo} opcoes={ops<TipoMovel>(MOVEIS)} onChange={(tipo) => muda({ tipo, w: MOVEIS[tipo].w, d: MOVEIS[tipo].d })} /><Numero label="Largura" un="m" valor={m.w} min={0.2} max={20} onChange={(w) => muda({ w })} /><Numero label="Fundo" un="m" valor={m.d} min={0.2} max={30} onChange={(d) => muda({ d })} /><div className="cs-linha"><button className="btn sm" onClick={() => muda({ rot: (m.rot + 90) % 360 })}><Icon name="girar" size={13} />Girar</button>{duplica}</div></>; if (custo.total === 0) dados = [naHidraulica(m.tipo) ? casa.incl.hidraulica ? 'O custo já está na hidráulica do cômodo.' : 'A hidráulica está fora do orçamento. Ligue em Obra, no resumo.' : m.tipo === 'carro' ? 'Serve para conferir a vaga. Não entra no orçamento.' : 'Os móveis estão fora do orçamento. Ligue em Obra, no resumo.']; }
    else if (a.lista === 'telhados') {
      const t = a.peca as Telhado, ar = areaTelhado(n.telhados, contornoAcima(casa, a.ni)).porPeca.get(id);
      campos = <>
        <Lista label="Formato" valor={t.tipo} opcoes={ops<TipoTelhado>(TELHADOS)} onChange={(tipo) => muda({ tipo, incl: tipo === 'laje' ? 2 : Math.max(t.incl, TELHAS[t.telha].min), beiral: tipo === 'laje' ? 0 : t.beiral || 0.6 })} />
        {t.tipo !== 'laje' && <><Lista label="Telha" valor={t.telha} opcoes={ops<Telha>(TELHAS)} onChange={(telha) => muda({ telha, incl: Math.max(t.incl, TELHAS[telha].min) })} />
          <Numero label="Inclinação" un="%" casas={0} passo={1} valor={t.incl} min={3} max={120} onChange={(incl) => muda({ incl })} />
          <Numero label="Beiral" un="m" valor={t.beiral} min={0} max={2} onChange={(beiral) => muda({ beiral })} /></>}
        <div className="cs-linha">{t.tipo !== 'laje' && <button className="btn sm" onClick={() => muda({ eixo: t.eixo === 'x' ? 'y' : 'x' })}><Icon name="girar" size={13} />Virar a cumeeira</button>}<button className="btn sm" onClick={() => onTelhadoTodo(t)}>Usar na casa toda</button></div>
      </>;
      if (ar) dados = [`${m2(ar.inclinada)} m² de cobertura${t.tipo === 'laje' ? '' : `, ${metros(alturaTelhado(t))} m de altura`}.`];
    }
  } else if (id.startsWith('laje:')) { const ni = casa.niveis.findIndex((n) => 'laje:' + n.id === id); if (ni >= 0) campos = <Lista label="Tipo" valor={casa.niveis[ni].laje} opcoes={ops<Laje>(LAJES)} onChange={(laje) => nivel(comLaje(casa.niveis[ni], laje), ni)} />; }
  else if (id === 'radier') campos = <Lista label="Fundação" valor={casa.fundacao} opcoes={ops<Fundacao>(FUNDACOES)} onChange={(fundacao) => onCasa({ ...casa, fundacao })} />;
  const eComodo = a?.lista === 'comodos', pct = o.total > 0 ? (custo.total / o.total) * 100 : 0;
  return (
    <div className="cs-peca" key={id}>
      <header className="cs-peca-hd"><button className="btn g i sm" aria-label="Voltar ao resumo" title="Voltar ao resumo (Esc)" onClick={() => onSel(null)}><Icon name="chev-l" size={15} /></button><Titulo n={2} icone={marcaDaPeca(a)} dica={nome.s}>{nome.t}</Titulo>{a && <button className="btn g i sm" aria-label={eComodo ? 'Apagar cômodo' : 'Apagar peça'} title="Apagar (Delete)" onClick={onApagar}><Icon name="trash" size={14} /></button>}</header>
      <div className="cs-valor"><small>{eComodo ? 'Por dentro, este cômodo custa' : 'Esta peça custa'}</small><b className="cs-gr">{$(custo.total)}</b><span>{pct >= 0.05 ? `${m2(pct)}% da obra` : 'Quase nada no total'}{custo.mo > 0 && custo.mat > 0 ? ` · material ${$(custo.mat)} · mão de obra ${$(custo.mo)}` : ''}</span></div>
      {eComodo && <SemEle casa={casa} id={id} />}{dados.map((d) => <p key={d} className="cs-dado">{d}</p>)}
      {campos && <Grupo t="Medidas e material" ic="regua">{campos}</Grupo>}
      {custo.linhas.length > 0 && <Grupo t="De onde vem o custo" ic="coin"><ul className="cs-linhas">{[...custo.linhas].sort((x, y) => y.total - x.total).map((l) => <li key={l.id}><span>{l.t}<small>{qtdTexto(l)} {l.un} · {l.etapa}</small></span><b>{$(l.total)}</b></li>)}</ul></Grupo>}
    </div>
  );
}

/** Pia e vaso não têm preço próprio: vêm com as louças e os metais do cômodo. */
const naHidraulica = (t: string) => t === 'pia' || t === 'vaso';
/** O ícone da peça escolhida, o mesmo da ferramenta que a desenha. Laje e fundação não têm ferramenta. */
const MARCA: Record<string, IconName> = { paredes: 'parede', comodos: 'comodo', pilares: 'pilar', vigas: 'pilar', escadas: 'escada', moveis: 'movel', telhados: 'telhado' };
const marcaDaPeca = (a: ReturnType<typeof acharPeca>): IconName => (a?.lista === 'aberturas' ? (a.peca as Abertura).tipo : MARCA[a?.lista ?? ''] ?? 'camadas');

/** Catálogo da ferramenta em uso: cada peça com desenho e preço. Clique escolhe; arrastar leva a peça até a planta. */
const CATALOGO: Partial<Record<Ferramenta, { t: string; s: string; grupo: GrupoPeca; op: keyof Opcoes; itens: () => { v: string; t: string; s?: string }[]; solta?: boolean }[]>> = (() => {
  const de = (o: Record<string, { label: string; uso?: string } | string>) => () => Object.entries(o).map(([v, x]) => (typeof x === 'string' ? { v, t: x } : { v, t: x.label, s: x.uso }));
  const paredes = { t: 'Paredes', s: 'Escolha o material e desenhe na planta.', grupo: 'parede' as const, op: 'parede' as const, itens: de(PAREDES) };
  return {
    parede: [paredes], comodo: [paredes],
    porta: [{ t: 'Portas', s: 'Arraste até uma parede, ou escolha e clique na planta. O total sobe menos que o preço, porque o vão tira parede.', grupo: 'porta', op: 'porta', itens: de(PORTAS), solta: true }],
    janela: [{ t: 'Janelas', s: 'Arraste até uma parede, ou escolha e clique na planta. O total sobe menos que o preço, porque o vão tira parede.', grupo: 'janela', op: 'janela', itens: de(JANELAS), solta: true }],
    movel: [{ t: 'Móveis', s: 'Arraste até o cômodo, ou escolha e clique na planta.', grupo: 'movel', op: 'movel', itens: de(MOVEIS), solta: true }],
    escada: [{ t: 'Escadas', s: 'Arraste até o lugar, ou escolha e clique na planta.', grupo: 'escada', op: 'escada', itens: () => [{ v: 'reta', t: 'Escada reta' }, { v: 'U', t: 'Escada em U' }], solta: true }],
    pilar: [{ t: 'Pilares', s: 'Arraste até o lugar, ou escolha e clique na planta. Em cima de uma parede, ele entra nela.', grupo: 'pilar', op: 'pilar', itens: de(PILARES), solta: true }],
    telhado: [{ t: 'Formato', s: 'Escolha e marque a área na planta.', grupo: 'telhado', op: 'telhado', itens: de(TELHADOS) }, { t: 'Telha', s: '', grupo: 'telhado', op: 'telha', itens: de(TELHAS) }],
  };
})();
export const temCatalogo = (f: Ferramenta) => f in CATALOGO;
/** O telhado visto de cima: a borda, a cumeeira e os espigões. Em uma água, a seta diz para onde a chuva corre. */
const DE_CIMA: Record<TipoTelhado, string> = { duas: 'M-32 0H32', quatro: 'M-32 -18L-14 0H14L32 -18M-32 18L-14 0M14 0L32 18', uma: 'M0 -9V9M-5 4L0 9L5 4', laje: 'M-27 -13H27V13H-27Z' };
function Figura({ grupo, v }: { grupo: GrupoPeca; v: string }) {
  if (grupo === 'porta' || grupo === 'janela') {
    const jan = grupo === 'janela', m = jan ? JANELAS[v as ModeloJanela] : PORTAS[v as ModeloPorta], k = Math.min(46 / m.w, 34), o: Abertura = { id: '', parede: '', pos: 0, tipo: jan ? 'janela' : 'porta', modelo: v as ModeloPorta, w: m.w, h: m.h, peit: 0 };
    return <svg className="cp cs-fig" width={76} height={48} viewBox="-38 -24 76 48" aria-hidden><g transform={`translate(0 ${jan || ['correr', 'portao', 'vao'].includes(v) ? 0 : -14}) scale(${k})`}><rect className="cs-fig-p" x={-38 / k} y={-0.075} width={76 / k} height={0.15} /><SimboloAbertura o={o} esp={0.15} /></g></svg>;
  }
  if (grupo === 'movel') { const m = MOVEIS[v as TipoMovel], k = Math.min(66 / (m.w + (v === 'mesa' ? 1 : 0)), 42 / (m.d + (v === 'mesa' ? 1 : 0))); return <svg className="cs-fig" width={76} height={48} viewBox="-38 -24 76 48" aria-hidden><g transform={`scale(${k})`}><MovelPlanta tipo={v} w={m.w} d={m.d} /></g></svg>; }
  if (grupo === 'telhado' && v in DE_CIMA) return <svg className="cp cs-fig" width={76} height={48} viewBox="-38 -24 76 48" aria-hidden><path className="cs-fig-t" d={`M-32 -18H32V18H-32Z${DE_CIMA[v as TipoTelhado]}`} /></svg>;
  if (grupo === 'escada') return <svg className="cp cs-fig" width={76} height={48} viewBox="-38 -24 76 48" aria-hidden><g transform="rotate(90) scale(16)"><EscadaPlanta e={{ id: '', p: [0, 0], w: 0.9, tipo: v as Escada['tipo'], rot: 0 }} H={2.95} /></g></svg>;
  if (grupo === 'pilar') { const { w, d } = PILARES[v as ModeloPilar], k = 90; return <svg className="cp cs-fig" width={76} height={48} viewBox="-38 -24 76 48" aria-hidden><rect className="cp-pilar" x={(-d * k) / 2} y={(-w * k) / 2} width={d * k} height={w * k} /></svg>; }
  if (grupo === 'parede') { const e = Math.max(3, PAREDES[v as TipoParede].esp * 90); return <svg className={`cp cs-fig cp-par ${v}`} width={76} height={24} viewBox="-38 -12 76 24" aria-hidden>{v === 'aberto' ? <path className="c" d="M-32 0H32" /> : <rect className="c" x={-32} y={-e / 2} width={64} height={e} />}</svg>; }
  return null;
}
/** Cômodos prontos: o preço é o que ele soma nesta casa, encostado onde o clique o colocaria. */
function Prontos({ casa, ni, op, onOp, onPegar, onPronto }: { casa: Casa; ni: number; op: Opcoes; onOp: (o: Opcoes) => void; onPegar: (e: React.PointerEvent) => void; onPronto: (t: Pronto) => void }) {
  const [v, setV] = useState<Partial<Record<Pronto, number>>>({});
  // Um preço de cada vez, nos intervalos: numa casa grande, os dez juntos travariam o desenho.
  useEffect(() => {
    if (!casa.niveis[ni]) return;
    const antes = orcar(casa).total, fila = Object.keys(PRONTOS) as Pronto[]; let h = 0;
    const um = () => {
      const t = fila.shift(); if (!t) return;
      const r = porPronto(casa, ni, t, { parede: op.parede }), x = r ? orcar(acompanhar(casa, { ...casa, niveis: casa.niveis.map((y, i) => (i === ni ? r.n : y)) })).total - antes : 0;
      setV((a) => (a[t] === x ? a : { ...a, [t]: x })); h = window.setTimeout(um, 0);
    };
    h = window.setTimeout(um, 20);
    return () => window.clearTimeout(h);
  }, [casa, ni, op.parede]);
  return (
    <section><Titulo n={2} icone="comodo">Cômodos prontos</Titulo><p className="cs-dado">{dicaDe('Clique para encostar na casa, ou arraste até a planta.')}</p>
      <div className="cs-cat-g">{(Object.keys(PRONTOS) as Pronto[]).map((t) => { const x = PRONTOS[t], e = 44 / 5.5, custo = v[t]; return (
        <button key={t} className="cs-pc solta" onClick={() => onPronto(t)} onPointerDown={(ev) => { if (ev.button === 0) { onOp({ ...op, pronto: t }); onPegar(ev); } }}>
          <svg className="cs-fig cs-fig-c" width={76} height={48} viewBox="-38 -24 76 48" aria-hidden><rect className={t === 'varanda' ? 'ab' : ''} x={(-x.w * e) / 2} y={(-x.d * e) / 2} width={x.w * e} height={x.d * e} style={{ '--cor': USOS[x.uso].cor } as React.CSSProperties} /></svg>
          <span>{x.label}<small>{metros(x.w)} × {metros(x.d)} m</small></span><b>{custo == null ? '…' : `+ ${money(casa, custo, 0)}`}</b>
        </button>); })}</div></section>
  );
}
export function Catalogo({ casa, ni, ferr, op, onOp, onPegar, onPronto, onCasa }: { onCasa: (c: Casa) => void; casa: Casa; ni: number; ferr: Ferramenta; op: Opcoes; onOp: (o: Opcoes) => void; onPegar: (e: React.PointerEvent) => void; onPronto: (t: Pronto) => void }) {
  return (
    <div className="cs-cat">
      {ferr === 'comodo' && <Prontos casa={casa} ni={ni} op={op} onOp={onOp} onPegar={onPegar} onPronto={onPronto} />}
      {(CATALOGO[ferr] ?? []).map((g) => (
        <section key={g.op}><Titulo n={2} icone={g.grupo}>{g.t}</Titulo>{g.s && <p className="cs-dado">{dicaDe(g.s)}</p>}
          {g.grupo === 'movel' && <div className="cs-ligas"><Liga on={casa.incl.moveis} t="Somar os móveis no orçamento" onChange={(moveis) => onCasa({ ...casa, incl: { ...casa.incl, moveis } })} /></div>}
          <div className="cs-cat-g" role="radiogroup" aria-label={g.t}>
            {g.itens().map((i) => { const p = g.op === 'telhado' && i.v !== 'laje' ? null : precoPeca(casa, g.grupo, i.v, ni), on = op[g.op] === i.v; return (
              <button key={i.v} role="radio" aria-checked={on} className={`cs-pc${on ? ' on' : ''}${g.solta ? ' solta' : ''}`} title={i.s} onClick={() => onOp({ ...op, [g.op]: i.v })} onPointerDown={(e) => { if (g.solta && e.button === 0) { onOp({ ...op, [g.op]: i.v }); onPegar(e); } }}>
                <Figura grupo={g.grupo} v={i.v} /><span>{i.t}</span>{p && <b>{p.v > 0 ? `${money(casa, p.v, 0)}` : naHidraulica(i.v) ? 'Já na hidráulica' : 'Sem custo'}{p.v > 0 && <small> {p.un === 'm²' ? 'por m²' : 'cada'}</small>}</b>}
              </button>); })}
          </div></section>
      ))}
    </div>
  );
}

/** A marca de cada etapa no orçamento: o título de um grupo nunca vem pelado (regra do dono). */
const MARCA_ETAPA: Record<Etapa, IconName> = { 'Fundação': 'alicerce', Estrutura: 'pilar', Alvenaria: 'parede', Cobertura: 'telhado', Esquadrias: 'porta', Revestimentos: 'grid', 'Pisos e forros': 'camadas', 'Elétrica': 'plug', 'Hidráulica': 'gota', Pintura: 'palette', 'Móveis': 'movel', Geral: 'list' };
const TituloEtapa = ({ ic, meu, children }: { ic: IconName; meu?: boolean; children: ReactNode }) => <span className={`tit${meu ? ' t-voce' : ''}`}><span className="tit-m" aria-hidden><Icon name={ic} /></span>{children}</span>;
/** Barras por etapa: uma cor só, porque o que se compara é o tamanho. */
export function BarrasEtapas({ casa, onEtapa }: { casa: Casa; onEtapa?: (e: Etapa) => void }) {
  const o = orcar(casa), max = Math.max(1, ...o.etapas.map((e) => e.total)), lista = [...o.etapas].sort((a, b) => b.total - a.total);
  return (
    <ul className="cs-barras">
      {lista.map((e) => <li key={e.etapa}><button onClick={() => onEtapa?.(e.etapa)} title={`Material ${money(casa, e.mat, 0)} · Mão de obra ${money(casa, e.mo, 0)}`}><span>{e.etapa}</span><b>{money(casa, e.total, 0)}</b><small>{m2((e.total / o.total) * 100, 0)}%</small><i><em style={{ width: `${Math.max(1, (e.total / max) * 100)}%` }} /></i></button></li>)}
    </ul>
  );
}
/** Régua: onde o preço por m² desta casa cai entre as referências públicas. */
export function ReguaM2({ casa }: { casa: Casa }) {
  const o = orcar(casa), s = SINAPI.m2[casa.regiao], [c0, c1] = CUB[casa.padrao], v = o.m2eq;
  if (!v) return null;
  const lo = Math.min(v, s, c0) * 0.85, hi = Math.max(v, s, c1) * 1.08, x = (n: number) => ((n - lo) / (hi - lo)) * 100, $ = (n: number) => money(casa, n, 0);
  const onde = v < Math.min(s, c0) * 0.98 ? 'Abaixo das referências. Confira se falta alguma peça.' : v > c1 * 1.02 ? 'Acima das referências para este padrão.' : 'Dentro do que as referências mostram.';
  return (
    <div className="cs-regua">
      <div className="cs-regua-l" role="img" aria-label={`Esta casa: ${$(v)} por m². SINAPI: ${$(s)}. CUB: de ${$(c0)} a ${$(c1)}.`}>
        <i className="faixa" style={{ left: `${x(c0)}%`, width: `${x(c1) - x(c0)}%` }} title={`CUB ${PADROES[casa.padrao].toLowerCase()} (${CUB.mes}): ${$(c0)} a ${$(c1)} por m²`} />
        <i className="ref" style={{ left: `${x(s)}%` }} title={`SINAPI ${REGIOES[casa.regiao]} (${SINAPI.mes}): ${$(s)} por m²`} />
        <i className="eu" style={{ left: `${x(v)}%` }} title={`Esta casa: ${$(v)} por m²`} />
      </div>
      <ul><li className="eu"><i />Esta casa<b>{$(v)}/m²</b></li><li className="ref"><i />SINAPI, {casa.regiao === 'brasil' ? 'média do Brasil' : REGIOES[casa.regiao]}<b>{$(s)}/m²</b></li><li className="faixa"><i />CUB, padrão {PADROES[casa.padrao].toLowerCase()}<b>{$(c0)} a {$(c1)}</b></li></ul>
      <p>{onde} SINAPI é a média do IBGE. CUB é a tabela dos sindicatos da construção. Varanda e garagem contam pela metade, como no CUB.</p>
    </div>
  );
}

export function PainelResumo({ casa, ni, diferenca, soVer, onCasa, onAviso, onEtapa, onOrcamento, onTelhadoTodo, onTirar }: { casa: Casa; ni: number; /** quanto a última mudança somou ou tirou */ diferenca?: ReactNode; soVer?: boolean; onCasa: (c: Casa) => void; onAviso: (a: AvisoCasa) => void; onEtapa: (e: Etapa) => void; onOrcamento: () => void; onTelhadoTodo: (tipo: TipoTelhado) => void; /** só no celular: no computador, o Tirar fica no menu de pavimentos */ onTirar?: () => void }) {
  const o = orcar(casa), ar = areasDaCasa(casa), avisos = useMemo(() => avisosDaCasa(casa), [casa]), n = casa.niveis[ni], cima = casa.niveis[ni + 1], coberto = useMemo(() => !!cima && !n.telhados.length && n.paredes.length > 0 && !semTeto(n, cima).length, [n, cima]), $ = (v: number) => money(casa, v, 0);
  const set = (p: Partial<Casa>) => onCasa({ ...casa, ...p }), setN = (p: Partial<Nivel>) => set({ niveis: casa.niveis.map((x, i) => (i === ni ? { ...x, ...p } : x)) });
  return (
    <div className="cs-resumo">
      <div className="cs-total"><small>Custo estimado da obra{diferenca}</small><b className="cs-gr">{$(o.total)}</b><span>{ar.construida > 0 ? `${$(o.m2)} por m² · ${m2(ar.construida)} m² construídos` : soVer ? 'Nada desenhado ainda' : 'Desenhe um cômodo para começar a conta'}</span>
        {o.total > 0 && <dl><div><Rotulo como="dt" icone="cube">Material</Rotulo><dd>{$(o.mat)}</dd></div><div><Rotulo como="dt" icone="users">Mão de obra</Rotulo><dd>{$(o.mo)}</dd></div>{o.margem > 0 && <div><Rotulo como="dt" icone="coin">Margem</Rotulo><dd>{$(o.margem)}</dd></div>}</dl>}</div>
      {avisos.length > 0 && <Grupo t="Falta conferir" ic="alert" tom="atencao"><ul className="cs-avisos">{avisos.map((a) => <li key={a.id + a.ni}><Icon name="alert" size={14} /><span>{a.t}{ondeDoAviso(casa, a) && <small>{ondeDoAviso(casa, a)}</small>}</span>{a.acao && <button className="btn sm" onClick={() => onAviso(a)}>{a.acao === 'telha' ? 'Corrigir' : a.acao === 'ver' ? 'Ver' : a.acao === 'escada' ? 'Pôr' : 'Resolver'}</button>}</li>)}</ul></Grupo>}
      {o.total > 0 && <Grupo t="Para onde vai o dinheiro" ic="chart" acao={<button className="btn g sm" onClick={onOrcamento}>Ver itens</button>}><BarrasEtapas casa={casa} onEtapa={onEtapa} /></Grupo>}
      {ar.construida > 5 && casa.labor && <Grupo t="Preço por m²" ic="coin"><ReguaM2 casa={casa} /></Grupo>}
      <Grupo t="Obra" ic="cog">
        <Lista label="Padrão" valor={casa.padrao} opcoes={ops<Padrao>(PADROES)} onChange={(padrao) => set({ padrao, padraoMeu: true })} />
        <Lista label="Região" valor={casa.regiao} opcoes={ops<Regiao>(REGIOES)} onChange={(regiao) => set({ regiao })} />
        <Lista label="Fundação" valor={casa.fundacao} opcoes={ops<Fundacao>(FUNDACOES)} onChange={(fundacao) => set({ fundacao })} />
        <Numero label="Margem" un="%" casas={1} passo={1} valor={casa.margin} max={200} dica="Folga para imprevistos ou lucro" onChange={(margin) => set({ margin })} />
        <div className="cs-ligas"><Liga on={casa.labor} t="Mão de obra" onChange={(labor) => set({ labor })} />{([['eletrica', 'Elétrica'], ['hidraulica', 'Hidráulica'], ['pintura', 'Pintura'], ['moveis', 'Móveis']] as const).map(([k, t]) => <Liga key={k} on={casa.incl[k]} t={t} onChange={(v) => set({ incl: { ...casa.incl, [k]: v } })} />)}</div>
      </Grupo>
      <Grupo t={`Pavimento: ${n.nome}`} ic="camadas" acao={onTirar && <button className="btn g sm cs-tira" aria-label={`Tirar ${n.nome}`} onClick={onTirar}>Tirar</button>}>
        <Texto label="Nome" valor={n.nome} onChange={(nome) => setN({ nome })} />
        <Numero label="Pé-direito" un="m" valor={n.h} min={2.2} max={8} dica="Do piso ao teto" onChange={(h) => setN({ h })} />
        <Lista label="Laje de cima" valor={n.laje} opcoes={ops<Laje>(LAJES)} onChange={(laje) => setN({ laje, lajeAuto: undefined })} />
        {coberto ? <p className="cs-dado">Coberto pelo pavimento de cima.</p> : <Lista label="Telhado" valor={(n.telhados[0]?.tipo ?? '') as TipoTelhado} opcoes={ops<TipoTelhado>(TELHADOS)} onChange={onTelhadoTodo} />}
      </Grupo>
      <Grupo t="Terreno" ic="leaf" acao={casa.lote ? <button className="btn g sm" onClick={() => set({ lote: undefined })}>Tirar</button> : <button className="btn sm" onClick={() => set({ lote: loteDaCasa(casa.niveis[0]) })}>Marcar o terreno</button>}>
        {casa.lote ? <><Numero label="Largura" un="m" valor={casa.lote.w} min={2} max={500} passo={0.5} onChange={(w) => set({ lote: { ...casa.lote!, w } })} /><Numero label="Fundo" un="m" valor={casa.lote.d} min={2} max={500} passo={0.5} onChange={(d) => set({ lote: { ...casa.lote!, d, y: casa.lote!.y + casa.lote!.d - d } })} />
          <Recuos casa={casa} onCasa={onCasa} /><p className="cs-dado">A casa ocupa {m2(ar.ocupacao * 100, 0)}% do terreno. O limite muda em cada prefeitura.</p></> : <p className="cs-dado">Mostra o recuo e quanto a casa ocupa. A limpeza do terreno entra no custo.</p>}
      </Grupo>
      <p className="cs-rodape">Estimativa para estudo, com preços de referência de {SINAPI.mes}. Não substitui o projeto de um arquiteto ou engenheiro.</p>
    </div>
  );
}
function Recuos({ casa, onCasa }: { casa: Casa; onCasa: (c: Casa) => void }) {
  const l = casa.lote!, ps = casa.niveis[0].paredes.filter((p) => p.tipo !== 'muro').flatMap((p) => [p.a, p.b]);
  if (!ps.length) return null;
  const x0 = Math.min(...ps.map((p) => p[0])), y1 = Math.max(...ps.map((p) => p[1])), r = (v: number) => Math.round(v * 100) / 100;
  return <><Numero label="Recuo da frente" un="m" valor={r(l.y + l.d - y1)} min={-200} max={200} dica="A frente é o lado de baixo da planta" onChange={(v) => onCasa({ ...casa, lote: { ...l, y: r(y1 + v - l.d) } })} /><Numero label="Recuo da esquerda" un="m" valor={r(x0 - l.x)} min={-200} max={200} onChange={(v) => onCasa({ ...casa, lote: { ...l, x: r(x0 - v) } })} /></>;
}

/* ================= orçamento ================= */

function Preco({ valor, mudou, label, onChange, onVolta }: { valor: number; mudou: boolean; label: string; onChange: (v: number) => void; onVolta: () => void }) {
  // Em preço, "1.500" é mil e quinhentos.
  const [c] = useCampo(valor.toFixed(2).replace('.', ','), (t) => { const v = ler(/^\D*[1-9]\d{0,2}(\.\d{3})+\D*$/.test(t) ? t.replace(/\./g, '') : t); if (v != null && v >= 0 && v <= PRECO_MAX && Math.abs(v - valor) > 0.004) onChange(v); });
  return <span className="cs-preco"><input {...c} className={mudou ? 'mudou' : ''} inputMode="decimal" aria-label={label} onFocus={(e) => e.target.select()} />{mudou && <button aria-label="Voltar ao preço de referência" title="Voltar ao preço de referência" onClick={onVolta}><Icon name="undo" size={12} /></button>}</span>;
}
export function Orcamento({ casa, foco, soVer = false, onCasa, onSel, onInserir, onCsv, onPrecosBaixar, onPrecosLer, onCotacao }: {
  casa: Casa; foco: Etapa | null; /** quem só lê troca a vista e baixa a planilha */ soVer?: boolean; onCasa: (c: Casa) => void; onSel: (id: string) => void; onInserir: () => void; onCsv: () => void; onPrecosBaixar: () => void; onPrecosLer: (f: File) => void; onCotacao: () => void;
}) {
  const o = orcar(casa), [ver, setVer] = useState<'itens' | 'pecas'>('itens'), alvo = useRef<HTMLDivElement>(null), arq = useRef<HTMLInputElement>(null), $ = (v: number, d = 0) => money(casa, v, d), extras = casa.extras ?? [], prices = casa.prices ?? {};
  useEffect(() => { if (foco) alvo.current?.querySelector(`[data-etapa="${foco}"]`)?.scrollIntoView({ block: 'start' }); }, [foco]);
  const trocaVista = (v: typeof ver) => { setVer(v); alvo.current?.scrollTo(0, 0); };
  const preco = (k: string, v: number | null) => { const p = { ...prices }; if (v == null) delete p[k]; else p[k] = v; onCasa({ ...casa, prices: p }); };
  const extra = (i: number, p: Partial<BudgetExtra>) => onCasa({ ...casa, extras: extras.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const pecas = useMemo(() => [...o.porPeca].filter(([, c]) => c.total > 0).sort((a, b) => b[1].total - a[1].total), [o]), maxP = pecas[0]?.[1].total ?? 1;
  return (
    <div className="cs-orc">
      <header className="cs-orc-hd">
        <div className="v3-mode" role="group" aria-label="Como ver"><button className={ver === 'itens' ? 'on' : ''} aria-pressed={ver === 'itens'} onClick={() => trocaVista('itens')}>Por material</button><button className={ver === 'pecas' ? 'on' : ''} aria-pressed={ver === 'pecas'} onClick={() => trocaVista('pecas')}>Por peça</button></div>
        {!soVer && <><div className="v3-mode" role="group" aria-label="Moeda">{(Object.keys(CURRENCIES) as Currency[]).map((c) => <button key={c} className={casa.currency === c ? 'on' : ''} aria-pressed={casa.currency === c} onClick={() => onCasa({ ...casa, currency: c })}>{c}</button>)}</div>
        {casa.currency !== 'BRL' && <span className="cs-cambio"><Numero label={`1 ${casa.currency} em reais`} valor={casa.rates[casa.currency]} min={0.01} passo={0.01} casas={4} onChange={(v) => onCasa({ ...casa, rates: { ...casa.rates, [casa.currency]: v } })} /><button className="btn sm" onClick={onCotacao}>Buscar cotação</button></span>}</>}
        <span className="cs-orc-ac">{!soVer && <><button className="btn sm" onClick={onPrecosBaixar} title="Baixa a tabela para editar no Excel. Na hora de salvar, mantenha CSV"><Icon name="download" size={13} />Tabela de preços</button><button className="btn sm" onClick={() => arq.current?.click()} title="Traz de volta a tabela com os seus preços, salva como CSV"><Icon name="upload" size={13} />Trazer preços</button></>}<button className="btn sm" onClick={onCsv}><Icon name="download" size={13} />CSV</button>{!soVer && <button className="btn sm p" onClick={onInserir} disabled={!o.linhas.length}>Pôr no quadro</button>}</span>
        <input ref={arq} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onPrecosLer(f); e.target.value = ''; }} />
      </header>
      <div className="cs-tab" ref={alvo} tabIndex={0} role="region" aria-label="Itens do orçamento">
        {ver === 'pecas' ? (pecas.length ? <ul className="cs-pecas">{pecas.map(([id, c]) => { const n = nomeDaPeca(casa, id); return <li key={id}><button onClick={() => onSel(id)}><span>{n.t}<small>{n.s}</small></span><i><em style={{ width: `${Math.max(1, (c.total / maxP) * 100)}%` }} /></i><b>{$(c.total)}</b></button></li>; })}</ul> : <p className="cs-vazio">Nenhuma peça com custo ainda.</p>) : <fieldset className="cs-trava" disabled={soVer}>
          <table>
            <thead><tr><th>Item</th><th className="n">Quantidade</th><th className="n">Material (R$)</th><th className="n">Mão de obra (R$)</th><th className="n">Total</th></tr></thead>
            {ETAPAS.map((e) => { const ls = o.linhas.filter((l) => l.etapa === e && !l.id.startsWith('extra:')); if (!ls.length) return null; const tot = ls.reduce((s, l) => s + l.total, 0); return (
              <tbody key={e} data-etapa={e}><tr className="et"><th colSpan={4} scope="rowgroup"><TituloEtapa ic={MARCA_ETAPA[e]}>{e}</TituloEtapa></th><td className="n">{$(tot)}</td></tr>
                {ls.map((l) => <tr key={l.id}><td>{l.t}{(l.nota || l.perda) && <small>{[l.nota, l.perda ? `perda de ${m2(l.perda * 100, 0)}% já somada` : ''].filter(Boolean).join(' · ')}</small>}</td><td className="n">{qtdTexto(l)} <small className="un">{l.un}</small></td>
                  <td className="n"><Preco label={`Material de ${l.t}`} valor={l.mat} mudou={l.id in prices} onChange={(v) => preco(l.id, v)} onVolta={() => preco(l.id, null)} /></td><td className="n">{casa.labor ? <Preco label={`Mão de obra de ${l.t}`} valor={l.mo} mudou={l.id + ':mo' in prices} onChange={(v) => preco(l.id + ':mo', v)} onVolta={() => preco(l.id + ':mo', null)} /> : '—'}</td><td className="n t">{$(l.total, l.total < 100 ? 2 : 0)}</td></tr>)}</tbody>); })}
            <tbody><tr className="et"><th colSpan={5} scope="rowgroup"><TituloEtapa ic="user" meu>Seus itens</TituloEtapa></th></tr>
              {extras.map((x, i) => <tr key={i}><td><span className="cs-extra"><Nome label="Nome do item" valor={x.t} onChange={(t) => extra(i, { t })} /><button className="btn g i sm" aria-label={`Tirar ${x.t}`} title="Tirar item" onClick={() => onCasa({ ...casa, extras: extras.filter((_, j) => j !== i) })}><Icon name="trash" size={13} /></button></span></td><td className="n"><Preco label={`Quantidade de ${x.t}`} valor={x.qty} mudou={false} onChange={(qty) => extra(i, { qty })} onVolta={() => {}} /></td><td className="n"><Preco label={`Preço de ${x.t}`} valor={x.price} mudou={false} onChange={(price) => extra(i, { price })} onVolta={() => {}} /></td><td className="n">—</td><td className="n t">{$(x.qty * x.price)}</td></tr>)}
              <tr><td colSpan={5}><button className="btn sm" onClick={() => onCasa({ ...casa, extras: [...extras, { t: 'Projeto e aprovação', qty: 1, unit: 'vb', price: 0 }] })}><Icon name="plus" size={13} />Adicionar item</button></td></tr></tbody>
          </table>
        </fieldset>}
      </div>
      <footer className="cs-orc-ft"><span>Material <b>{$(o.mat)}</b></span><span>Mão de obra <b>{$(o.mo)}</b></span>{o.margem > 0 && <span>Margem de {m2(casa.margin)}% <b>{$(o.margem)}</b></span>}<span className="tot">Total <b className="cs-gr">{$(o.total)}</b></span></footer>
      {casa.currency !== 'BRL' && <p className="cs-dado">Os preços unitários ficam em reais. Os totais usam 1 {casa.currency} = R$ {m2(casa.rates[casa.currency], 4)}.</p>}
    </div>
  );
}
