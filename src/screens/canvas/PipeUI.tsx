/**
 * Peças dos pipes (0.34): avatar de pessoa (conta do trama ou nome escrito), paleta da marca
 * (cores com nome, sem editor genérico) e etiquetas de opção.
 */
import { Avatar } from '../../components/ui';
import { useTrama } from '../../data/store';
import { PALETA, type PipeOpcao } from '../../data/pipes';

export const abrirCard = (id: string) => window.dispatchEvent(new CustomEvent('trama:pipecard', { detail: { id } }));

const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';

/** Nome de quem: conta do trama pelo id, senão o próprio texto. */
export function useNomePessoa() {
  const people = useTrama((s) => s.people);
  return (id: string) => people[id]?.name ?? id;
}

export function PessoaAv({ id, sm }: { id: string; sm?: boolean }) {
  const p = useTrama((s) => s.people[id]);
  if (p) return <Avatar id={id} sm={sm} />;
  return <span className={`av${sm ? ' sm' : ''} av-nome`} title={id}>{iniciais(id)}</span>;
}

/** Pilha de avatares (até 3, depois "+n"). */
export function Pessoas({ ids, max = 3 }: { ids: string[]; max?: number }) {
  if (!ids.length) return null;
  return (
    <span className="pp-pessoas" aria-label={`Responsáveis: ${ids.length}`}>
      {ids.slice(0, max).map((id) => <PessoaAv key={id} id={id} sm />)}
      {ids.length > max && <span className="av sm pp-mais">+{ids.length - max}</span>}
    </span>
  );
}

/** Escolha de cor pela paleta da marca: amostras com nome, uma marcada. */
export function Paleta({ valor, onEscolher, rotulo }: { valor?: string; onEscolher: (cor: string) => void; rotulo: string }) {
  return (
    <div className="pp-paleta" role="radiogroup" aria-label={rotulo}>
      {PALETA.map((c) => (
        <button key={c.id} type="button" role="radio" aria-checked={valor === c.id} className={`pp-amostra pc-${c.id}${valor === c.id ? ' on' : ''}`} title={c.nome} onClick={() => onEscolher(c.id)}>
          <i />
          <span>{c.nome}</span>
        </button>
      ))}
    </div>
  );
}

export function Opcao({ o, onTirar }: { o: PipeOpcao; onTirar?: () => void }) {
  return (
    <span className={`pp-op pc-${o.cor}`}>
      {o.t}
      {onTirar && <button type="button" aria-label={`Tirar ${o.t}`} onClick={(e) => { e.stopPropagation(); onTirar(); }}>×</button>}
    </span>
  );
}
