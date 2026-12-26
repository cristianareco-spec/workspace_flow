/** Peças pequenas que se repetem no Debug. */
import type { ReactNode } from 'react';
import type { QuemIA } from '../../data/debug/quem';
import { deVerdade, NOME_AMBIENTE } from '../../data/debug/sistema';
import type { Contas } from '../../data/debug/saude';
import type { Ambiente, Sistema } from '../../data/debug/tipos';
import { perguntar } from '../../data/pergunta';
import { temIcone } from '../AgenteIcone';
import { AgenteVivo } from '../AgenteVivo';
import type { IconName } from '../icons';
import { Icon } from '../ui';

export const vezes = (n: number, um: string, mais: string) => `${n} ${n === 1 ? um : mais}`;
/** "https://staging.loja.test/api/" para a pessoa ler: "staging.loja.test/api". */
export const semHttp = (u: string) => u.replace(/^https?:\/\//i, '').replace(/\/$/, '');
export const hostDe = (u?: string) => { try { return new URL(u ?? '').host; } catch { return u ?? ''; } };

/** De quem é o trabalho: o ícone real se mexendo, ou a faísca quando não se sabe quem foi, ou a marca não é conhecida. */
export const Marca = ({ a, size }: { a?: string; size: number }) => (a && temIcone(a) ? <AgenteVivo a={a} size={size} /> : <Icon name="spark" size={size - 3} />);
/** A IA que está conferindo. O nome vai escrito ao lado. */
export const LogoIA = ({ q, size }: { q: QuemIA; size: number }) => <Marca a={q.icone} size={size} />;

const ICONE_AMBIENTE: Record<Ambiente, IconName> = { maquina: 'monitor', teste: 'cube', producao: 'globe' };
export const SeloAmbiente = ({ a }: { a: Ambiente }) => <span className={`tag dg-selo a-${a}`} title={NOME_AMBIENTE[a]}><Icon name={ICONE_AMBIENTE[a]} size={12} /><span>{NOME_AMBIENTE[a]}</span></span>;

/** O sistema de verdade só é olhado com a palavra da pessoa, a cada vez. */
export const pedirPalavra = async (s: Sistema) => !deVerdade(s) || (s.ambiente !== 'producao' ? perguntar({ titulo: 'Olhar a API de verdade?', detalhe: `A API ligada a “${s.nome}” é a que os clientes usam. O trama faz um pedido por vez e só busca dados: não grava e não apaga nada.`, botao: 'Pode olhar', icone: 'globe' }) : perguntar({ titulo: 'Olhar o sistema de verdade?', detalhe: `“${s.nome}” é o que os clientes usam. O trama abre uma tela por vez e só olha: não aperta botão, não grava e não apaga nada.`, botao: 'Pode olhar', icone: 'globe' }));

type Partes = Pick<Contas, 'boa' | 'atencao' | 'quebrada' | 'fila'>;
const PARTES: [keyof Partes, string, string][] = [['boa', 'boa', 'boas'], ['atencao', 'com atenção', 'com atenção'], ['quebrada', 'quebrada', 'quebradas'], ['fila', 'na fila', 'na fila']];
/** Quantas telas (ou chamadas da API) estão em cada pé. A cor repete o que o número e a palavra já dizem. */
export function BarraSaude({ c, nome = 'Telas por saúde' }: { c: Partes; nome?: string }) {
  const l = PARTES.filter(([k]) => c[k]); if (!l.length) return null;
  return (
    <div className="dg-saude">
      <div className="dg-saude-b" aria-hidden>{l.map(([k]) => <i key={k} className={`p-${k}`} style={{ flexGrow: c[k] }} />)}</div>
      <ul aria-label={nome}>{l.map(([k, um, mais]) => <li key={k} className={`p-${k}`}><i /><b>{c[k]}</b> {c[k] === 1 ? um : mais}</li>)}</ul>
    </div>
  );
}

export function Chave({ ligada, rotulo, dica, onTroca, disabled }: { ligada: boolean; rotulo: string; dica?: ReactNode; onTroca: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={ligada} disabled={disabled} className={`dg-chave${ligada ? ' on' : ''}`} onClick={() => onTroca(!ligada)}>
      <span><b>{rotulo}</b>{dica && <small>{dica}</small>}</span><i aria-hidden />
    </button>
  );
}
/** Uma escolha entre poucas, com a explicação da que está marcada. */
export function Escolha<T extends string | number>({ nome, valor, opcoes, onTroca }: { nome: string; valor: T; opcoes: { v: T; t: string; dica?: string }[]; onTroca: (v: T) => void }) {
  const dica = opcoes.find((o) => o.v === valor)?.dica;
  return <><div className="seg dg-seg" role="radiogroup" aria-label={nome}>{opcoes.map((o) => <button key={o.v} type="button" role="radio" aria-checked={o.v === valor} className={o.v === valor ? 'on' : ''} onClick={() => onTroca(o.v)}>{o.t}</button>)}</div>{dica && <p className="fr-dica">{dica}</p>}</>;
}
