import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Activity, Board, Person, Space } from './types';
import { config, initials } from '../config';
import { SEED_ACTIVITY, SEED_BOARDS, SEED_ME, SEED_PEOPLE, SEED_SPACES } from '../demo/seed';

/**
 * Armazenamento local (localStorage) enquanto o backend não está ligado.
 * A forma dos dados (pessoas, espaços, quadro de cada espaço, atividade) é a mesma que vai para o banco.
 */
type State = {
  people: Record<string, Person>;
  me: string;
  spaces: Space[];
  boards: Record<string, Board>;
  activity: Activity[];
  saveBoard: (id: string, board: Board) => void;
  createSpace: () => string;
  renameSpace: (id: string, name: string) => void;
};

const me = initials(config.user.name) || 'EU';
const initial = config.demo
  ? { people: SEED_PEOPLE, me: SEED_ME, spaces: SEED_SPACES, boards: SEED_BOARDS, activity: SEED_ACTIVITY }
  : { people: { [me]: { name: config.user.name } }, me, spaces: [], boards: {}, activity: [] };

export const useTrama = create<State>()(
  persist(
    (set, get) => ({
      ...initial,
      saveBoard: (id, board) => set((s) => ({ boards: { ...s.boards, [id]: { ...s.boards[id], ...board } } })),
      createSpace: () => {
        const id = 'espaco-' + Math.random().toString(36).slice(2, 8);
        const first = config.phases[0];
        set((s) => ({
          spaces: [
            { id, name: 'Novo espaço', kind: 'Implantação', phase: first, health: 'No prazo', pct: 0, owner: get().me, meta: 'SEM DATA', sub: first ? `Fase ${first}` : '', thumb: config.phases.map(() => 1), current: 0 },
            ...s.spaces,
          ],
          boards: { ...s.boards, [id]: { nodes: [], edges: [] } },
        }));
        return id;
      },
      renameSpace: (id, name) => set((s) => ({ spaces: s.spaces.map((x) => (x.id === id ? { ...x, name } : x)) })),
    }),
    { name: `${config.name.toLowerCase().replace(/\W+/g, '-')}:v1` },
  ),
);

export const usePerson = (id: string) => useTrama((s) => s.people[id]);
