import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { SEED_SPACES } from '../demo/seed';
import { MiniBoard } from '../components/MiniBoard';
import { atalho } from '../data/atalho';
import { canEdit, canManageTeam, useEspacosVisiveis, useMyRole } from '../data/account';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Shell, PageHeader } from '../components/Shell';
import { COM_EXEMPLOS, useTrama } from '../data/store';
import { config } from '../config';
import { HEALTH, type Health, type Space } from '../data/types';
import { BotaoNavegador } from '../components/BotaoNavegador';
import { Titulo } from '../components/Titulo';
import { Avatar, HealthTag, Icon, PersonName } from '../components/ui';
import { Estado } from '../components/MarcaMotion';
import { Select } from '../components/Select';
import { NewSpaceDialog } from './NewSpace';
import { AvisoLimite, CardBloqueado } from '../components/plano';
import { perguntar } from '../data/pergunta';
import { useAssinatura } from '../data/planos';
import { comEspaco, ESPACOS_GRATIS } from '../data/travas';
import { importarEspaco } from '../components/TrocaEspaco';
import { EsqueletoEspacos, useDadosProntos } from '../components/agentes/Esqueleto';

export default function Espacos() {
  const spaces = useEspacosVisiveis();
  const activity = useTrama((s) => s.activity);
  const boards = useTrama((s) => s.boards);
  const createSpace = useTrama((s) => s.createSpace);
  const ativos = useTrama((s) => s.spaces.filter((x) => !x.arquivado).length);
  const plano = useAssinatura((s) => s.plano);
  const navigate = useNavigate();
  const role = useMyRole();
  const [type, setType] = useState<'Todos' | 'Implantação' | 'Trilha'>('Todos');
  const [phase, setPhase] = useState('');
  const [health, setHealth] = useState<Health | null>(null);
  const [q, setQ] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const [creating, setCreating] = useState(false);
  // "Novo espaço" pedido de outra tela (Ajuda, Jeitos de trabalhar)
  const [params, setParams] = useSearchParams(), novo = params.get('novo');
  useEffect(() => { if (!novo) return; setParams({}, { replace: true }); comEspaco(ativos, () => setCreating(true)); }, [novo]); // eslint-disable-line react-hooks/exhaustive-deps
  const [arq, setArq] = useState(false);
  const pronto = useDadosProntos();
  const nArq = spaces.filter((s) => s.arquivado).length;
  useEffect(() => { if (!nArq) setArq(false); }, [nArq]);

  const list = useMemo(() => spaces.filter((s) =>
    !!s.arquivado === arq &&
    (type === 'Todos' || s.kind === type) &&
    (!phase || s.phase === phase) &&
    (!health || s.health === health) &&
    (!q || matches(s.name, q) || (boards[s.id]?.nodes ?? []).some((n) => matches(String((n.data as { title?: string; text?: string }).title ?? (n.data as { titulo?: string }).titulo ?? (n.data as { text?: string }).text ?? ''), q)))), [spaces, boards, type, phase, health, q, arq]);

  return (
    <Shell onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.current?.focus(); } }}>
        <PageHeader title="Espaços" icon="grid" actions={<>
            <label className="busca esp-busca">
              <Icon name="search" />
              <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar espaços" placeholder="Buscar espaços e materiais" />
              {q ? <button type="button" className="busca-x" onClick={() => { setQ(''); search.current?.focus(); }} aria-label="Limpar busca"><Icon name="x" size={13} /></button>
                : <kbd className="busca-tecla" aria-hidden>{atalho('K')}</kbd>}
            </label>
            <BotaoNavegador />
            <button className="btn" aria-label="Nova trilha" title="Nova trilha" onClick={() => comEspaco(ativos, () => navigate(`/espacos/${createSpace('Nova trilha', 'Trilha')}?view=trilha`))}><Icon name="route" /><span className="esp-rot">Nova trilha</span></button>
            {canEdit(role) && <button className="btn" aria-label="Importar" title="Importar: abrir um manual .html ou um .trama.json recebido" onClick={async () => { const id = await importarEspaco((m, importante) => { if (importante) void perguntar({ aviso: true, titulo: 'Importar espaço', detalhe: m, icone: 'folder' }); }); if (id) navigate(`/espacos/${id}`); }}><Icon name="folder" /><span className="esp-rot">Importar</span></button>}
            {canEdit(role) && <button className="btn p" onClick={() => comEspaco(ativos, () => setCreating(true))}><Icon name="plus" />Novo espaço</button>}
        </>} />

        <div className="row esp-filtros">
          <div className="seg">
            {(['Todos', 'Implantação', 'Trilha'] as const).map((t) => (
              <button key={t} className={type === t ? 'on' : ''} onClick={() => setType(t)}>{t}</button>
            ))}
          </div>
          <Select value={phase} label="Fase" onChange={setPhase} style={{ width: 180, fontSize: 13 }}
            options={[{ value: '', label: 'Todas as fases' }, ...config.phases.map((p) => ({ value: p, label: p }))]} />
          <span className="divider-v" style={{ margin: '0 4px' }} />
          <div className="seg" role="group" aria-label="Filtrar pela saúde">
            <button className={health === null ? 'on' : ''} onClick={() => setHealth(null)} aria-pressed={health === null}>Qualquer saúde</button>
            {(Object.keys(HEALTH) as Health[]).map((h) => (
              <button key={h} className={`seg-saude${health === h ? ' on' : ''}`} style={{ '--saude': HEALTH[h].color } as CSSProperties} onClick={() => setHealth(health === h ? null : h)} aria-pressed={health === h}>{h}</button>
            ))}
          </div>
          {nArq > 0 && <button className={`chip ${arq ? 'on' : ''}`} aria-pressed={arq} onClick={() => setArq((v) => !v)} title="Espaços guardados fora da tela inicial"><Icon name="folder" />Arquivados {nArq}</button>}
          <span className="mono t3" style={{ marginLeft: 'auto' }}>{list.length} {list.length === 1 ? 'ESPAÇO' : 'ESPAÇOS'}</span>
        </div>

        {plano === 'semente' && <div style={{ padding: '0 32px 16px', maxWidth: 420 }}><AvisoLimite nome="Espaços" usado={ativos} limite={ESPACOS_GRATIS} recurso="espacos" /></div>}
        <div className={`esp-corpo${activity.length ? ' com-lado' : ''}`}>
          <div className="esp-cards">
            {!pronto && <EsqueletoEspacos />}
            {pronto && list.map((s) => <SpaceCard key={s.id} s={s} pode={canEdit(role)} />)}
            {pronto && !arq && !plano && <CardBloqueado recurso="espacos" />}
            {arq && list.length === 0 && <p className="t3" style={{ fontSize: 13 }}>Nenhum espaço arquivado com esses filtros.</p>}
            {pronto && !arq && list.length === 0 && (
              <div className="vazio-casa">
                {spaces.some((x) => !x.arquivado)
                  ? <Estado compacto tipo="vazio" titulo="Nada com esses filtros." texto="Troque ou limpe os filtros para ver os outros espaços." />
                  : <Estado tipo="vazio" titulo="Nenhum espaço ainda." texto="Comece pelo primeiro espaço. O resto se arruma."
                      acao={canEdit(role) && plano ? <div className="fr-botoes"><button className="btn" onClick={() => navigate('/ajuda#jeito-espaco-cliente')}><Icon name="route" />Ver por onde começar</button><button className="btn p" onClick={() => comEspaco(ativos, () => setCreating(true))}><Icon name="plus" />Criar o primeiro espaço</button></div> : undefined} />}
              </div>
            )}
          </div>
          {/* Atividade recente só quando existe atividade de verdade nesta conta. */}
          {activity.length > 0 && <aside className="card esp-lado">
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
              <Titulo n={2} icone="history" lado={<span className="mono t3">HOJE</span>}>Atividade recente</Titulo>
            </div>
            <ol style={{ listStyle: 'none', margin: 0, padding: '6px 8px', overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
              {activity.map((a, i) => (
                <li key={i} style={{ display: 'flex', gap: 10, padding: '10px 8px', borderRadius: 8, fontSize: 13, lineHeight: '18px' }}>
                  <Avatar id={a.who} />
                  <div style={{ minWidth: 0 }}>
                    <div><span style={{ fontWeight: 500 }}>{a.label}</span> <span className="t2">{a.what}</span> <span style={{ fontWeight: 500 }}>{a.obj}</span></div>
                    <div className="mono t3" style={{ marginTop: 2 }}>{a.where} · {a.when}</div>
                  </div>
                </li>
              ))}
            </ol>
          </aside>}
        </div>
    {creating && <NewSpaceDialog onClose={() => setCreating(false)} />}
    </Shell>
  );
}

const EXEMPLOS = new Set(COM_EXEMPLOS ? SEED_SPACES.map((x) => x.id) : []);
const matches = (t: string, q: string) => t.toLowerCase().includes(q.toLowerCase());

function SpaceCard({ s, pode }: { s: Space; pode: boolean }) {
  const archiveSpace = useTrama((st) => st.archiveSpace);
  const deleteSpace = useTrama((st) => st.deleteSpace);
  const updateSpace = useTrama((st) => st.updateSpace);
  const eu = useTrama((st) => st.me);
  const board = useTrama((st) => st.boards[s.id]);
  const papel = useMyRole();
  const podeReservar = s.owner === eu || canManageTeam(papel);
  const [menu, setMenu] = useState(false);
  const caixa = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!menu) return;
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('pointerdown', fora, true); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fora, true); window.removeEventListener('keydown', esc); };
  }, [menu]);
  const agir = (e: React.MouseEvent, f: () => void) => { e.preventDefault(); e.stopPropagation(); setMenu(false); f(); };
  const hc = s.health ? HEALTH[s.health].color : 'var(--text)';
  const isTrail = s.kind === 'Trilha';
  const to = isTrail ? `/espacos/${s.id}?view=trilha` : `/espacos/${s.id}`;
  return (
    <Link className={`card sp${s.arquivado ? ' arq' : ''}`} to={to} data-espaco={s.id}>
      {pode && (
        <span className="sp-acoes" ref={caixa}>
          <button className="btn g i sm" aria-label={`Ações de ${s.name}`} aria-haspopup="menu" aria-expanded={menu} title="Arquivar ou excluir" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMenu((v) => !v); }}><Icon name="more" /></button>
          {menu && (
            <span className="sp-menu float" role="menu">
              <button role="menuitem" onClick={(e) => agir(e, () => archiveSpace(s.id, !s.arquivado))}><Icon name="folder" />{s.arquivado ? 'Desarquivar' : 'Arquivar'}</button>
              {podeReservar && <button role="menuitem" onClick={(e) => agir(e, () => updateSpace(s.id, { reservado: !s.reservado }))} title="Reservado: só você, o Dono e os Admins veem este espaço neste computador"><Icon name="lock" />{s.reservado ? 'Liberar para a equipe' : 'Reservar'}</button>}
              <button role="menuitem" className="perigo" onClick={(e) => agir(e, () => { void perguntar({ titulo: `Excluir o espaço “${s.name}”?`, detalhe: 'Ele sai deste computador, e não dá para desfazer. Para só tirar da frente, use Arquivar.', botao: 'Excluir', perigo: true, icone: 'trash' }).then((sim) => { if (sim) deleteSpace(s.id); }); })}><Icon name="trash" />Excluir</button>
            </span>
          )}
        </span>
      )}
      <MiniBoard board={board} cores={s.cores} />
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <span style={{ fontWeight: 600, fontSize: 15, lineHeight: '20px' }}>{s.name}</span>
          {s.health && <span style={{ flex: 'none' }}><HealthTag health={s.health} /></span>}
          {s.arquivado && <span className="tag mono sp-ex" style={{ flex: 'none' }}>ARQUIVADO</span>}
          {s.reservado && <span className="tag mono sp-ex sp-res" style={{ flex: 'none' }} title="Só o dono do espaço, o Dono e os Admins veem">RESERVADO</span>}
          {s.draft && <span className="tag mono" style={{ flex: 'none', border: '1px dashed rgb(var(--fg-rgb) / .3)', background: 'transparent' }}>RASCUNHO</span>}
        </div>
        <div className="row t2" style={{ gap: 8, fontSize: 13 }}><span className="tag mono">{(s.tipo ?? s.kind).toUpperCase()}</span>{EXEMPLOS.has(s.id) && <span className="tag mono sp-ex" title="Espaço de demonstração. Para tirar todos: Ajustes, Espaços de exemplo.">EXEMPLO</span>}<span>{s.sub}</span></div>
        {s.pct != null && (
          <div className="row" style={{ gap: 10 }}>
            <div style={{ flex: 1, height: 4, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${s.pct}%`, background: hc }} />
            </div>
            <span className="mono">{s.pct}%</span>
          </div>
        )}
        <div className="row t3" style={{ justifyContent: 'space-between', marginTop: 'auto', fontSize: 12, lineHeight: '16px' }}>
          <span className="row" style={{ gap: 6 }}><Avatar id={s.owner} sm /><PersonName id={s.owner} /></span>
          <span className="mono">{s.meta}</span>
        </div>
      </div>
    </Link>
  );
}
