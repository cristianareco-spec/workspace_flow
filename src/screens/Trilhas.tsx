import { useEspacosVisiveis } from '../data/account';
import { Link, useNavigate } from 'react-router-dom';
import { useTrama } from '../data/store';
import { PageHeader, Shell } from '../components/Shell';
import { Avatar, Icon, PersonName } from '../components/ui';
import type { StepData } from '../data/types';
import { comEspaco } from '../data/travas';

/** Todas as trilhas: espaços do tipo Trilha e o caminho de etapas de cada implantação. */
export default function Trilhas() {
  const spaces = useEspacosVisiveis();
  const boards = useTrama((s) => s.boards);
  const createSpace = useTrama((s) => s.createSpace);
  const ativos = useTrama((s) => s.spaces.filter((x) => !x.arquivado).length);
  const navigate = useNavigate();
  const rows = spaces.map((s) => {
    const steps = (boards[s.id]?.nodes ?? []).filter((n) => n.type === 'step');
    const done = steps.filter((n) => (n.data as StepData).done).length;
    const minutes = steps.reduce((m, n) => m + (Number((n.data as StepData).minutes) || 0), 0);
    return { s, steps: steps.length, done, minutes };
  }).sort((a, b) => (a.s.kind === 'Trilha' ? -1 : 0) - (b.s.kind === 'Trilha' ? -1 : 0));

  return (
    <Shell>
      <PageHeader title="Trilhas" icon="route" actions={
        <button className="btn p" onClick={() => comEspaco(ativos, () => navigate(`/espacos/${createSpace('Nova trilha', 'Trilha')}?view=trilha`))}><Icon name="plus" />Nova trilha</button>
      } />
      <div style={{ padding: '0 32px 24px', overflow: 'auto' }}>
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="trail-row mono t3" style={{ borderBottom: '1px solid var(--border)' }}>
            <span>TRILHA</span><span>TIPO</span><span>ETAPAS</span><span>DURAÇÃO</span><span>PROGRESSO</span><span>RESPONSÁVEL</span>
          </div>
          {rows.map(({ s, steps, done, minutes }) => (
            <Link key={s.id} to={`/espacos/${s.id}?view=trilha`} className="trail-row" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span className="row" style={{ gap: 8, fontWeight: 500 }}><Icon name="route" style={{ color: 'var(--accent)' }} />{s.name}</span>
              <span><span className="tag mono">{s.kind.toUpperCase()}</span></span>
              <span className="mono">{steps}</span>
              <span className="mono">{minutes} MIN</span>
              <span className="row" style={{ gap: 8 }}>
                <span style={{ flex: 1, height: 4, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: `${steps ? (done / steps) * 100 : 0}%`, background: 'var(--ok)' }} />
                </span>
                <span className="mono t3">{done}/{steps}</span>
              </span>
              <span className="row t2" style={{ gap: 6, fontSize: 13 }}><Avatar id={s.owner} sm /><PersonName id={s.owner} /></span>
            </Link>
          ))}
          {rows.length === 0 && <div className="t3" style={{ padding: 16 }}>Nenhuma trilha ainda. Crie uma ou peça para a IA montar.</div>}
        </div>
      </div>
    </Shell>
  );
}
