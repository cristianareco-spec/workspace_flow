import { useEspacosVisiveis } from '../data/account';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTrama } from '../data/store';
import { PageHeader, Shell } from '../components/Shell';
import { Icon } from '../components/ui';
import { KIND, type TramaNode } from '../data/types';

const KINDS = ['doc', 'image', 'media', 'link', 'checklist', 'note'] as const;

/** Todos os materiais (documentos, imagens, mídias, links, checklists e notas) de todos os espaços. */
export default function Materiais() {
  const spaces = useEspacosVisiveis();
  const boards = useTrama((s) => s.boards);
  const [kind, setKind] = useState<string>('');
  const [q, setQ] = useState('');
  const list = useMemo(() => spaces.flatMap((s) => (boards[s.id]?.nodes ?? [])
    .filter((n) => (KINDS as readonly string[]).includes(n.type!) && (!kind || n.type === kind))
    .map((n) => ({ s, n, title: titleOf(n) })))
    .filter((r) => !q || r.title.toLowerCase().includes(q.toLowerCase()) || r.s.name.toLowerCase().includes(q.toLowerCase())), [spaces, boards, kind, q]);

  return (
    <Shell>
      <PageHeader title="Materiais" icon="folder" actions={
        <label className="row t3" style={{ width: 280, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', gap: 8 }}>
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar materiais" placeholder="Buscar materiais"
            style={{ flex: 1, border: 0, outline: 0, font: '400 14px var(--font)', background: 'transparent', minWidth: 0, color: 'var(--text)' }} />
        </label>
      } />
      <div className="row" style={{ padding: '4px 32px 16px', gap: 8 }}>
        <div className="seg">
          <button className={!kind ? 'on' : ''} onClick={() => setKind('')}>Todos</button>
          {KINDS.map((k) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{KIND[k].label}</button>)}
        </div>
        <span className="mono t3" style={{ marginLeft: 'auto' }}>{list.length} {list.length === 1 ? 'MATERIAL' : 'MATERIAIS'}</span>
      </div>
      <div style={{ padding: '0 32px 24px', overflow: 'auto' }}>
        <div className="card" style={{ overflow: 'hidden' }}>
          {list.map(({ s, n, title }) => (
            <Link key={s.id + n.id} to={`/espacos/${s.id}?node=${n.id}`} className="mat-row">
              <Icon name={KIND[n.type as keyof typeof KIND].icon} style={{ color: KIND[n.type as keyof typeof KIND].color }} />
              <span className="ell" style={{ fontWeight: 500 }}>{title}</span>
              <span className="mono t3">{metaOf(n)}</span>
              <span className="t2 ell" style={{ fontSize: 13 }}>{s.name}</span>
            </Link>
          ))}
          {list.length === 0 && <div className="t3" style={{ padding: 16 }}>Nenhum material. Cole ou solte arquivos dentro de um espaço.</div>}
        </div>
      </div>
    </Shell>
  );
}

function titleOf(n: TramaNode) {
  const d = n.data as Record<string, unknown>;
  return String(d.title ?? (d.text ? String(d.text).slice(0, 60) : 'Sem título'));
}
function metaOf(n: TramaNode) {
  const d = n.data as Record<string, unknown>;
  if (n.type === 'doc') return `${d.pages ?? 1} PÁG.`;
  if (n.type === 'media') return `${d.minutes ?? 0} MIN`;
  if (n.type === 'checklist') return `${(d.items as unknown[] | undefined)?.length ?? 0} ITENS`;
  return KIND[n.type as keyof typeof KIND].label.toUpperCase();
}
