/**
 * Novo espaço (0.13): a pessoa escolhe a área do projeto e o trama recomenda os modelos que fazem sentido
 * (dev e software, imóvel e construção, energia solar, logística, dados e TI, horta e sítio, projetos gerais).
 * O modelo escolhido entra no quadro já na abertura (?modelo=id); "Começar em branco" cria vazio.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/ui';
import type { IconName } from '../components/icons';
import { COM_EXEMPLOS, useTrama } from '../data/store';
import { desktop } from '../platform';
import { TEMPLATES, buildTemplate } from './canvas/templates';
import { Thumb } from './canvas/extras';
import { MarketingWizard } from './MarketingWizard';
import { estrategia, guardarEstrategia } from '../data/marketing';
import type { TramaNode } from '../data/types';
import { MontarProcessos } from '../components/MontarProcessos';
import { guardarMontado } from '../data/processos';
import { cardsLiberados, comEspaco, liberado } from '../data/travas';

type Area = { id: string; t: string; s: string; icon: IconName; color: string; tpl: string[] };
export const AREAS: Area[] = [
  { id: 'dev', t: 'Dev e software', s: 'Telas, fluxos, agentes de IA e o código real', icon: 'monitor', color: '#7C4DFF', tpl: ['sw-central-ia', 'sw-financeiro', 'dv-estacao', 'dv-app', 'dv-cadastro', 'dv-pipeline', 'dv-player', 'a-web'] },
  { id: 'processos', t: 'Processos e pipes', s: 'Monte o processo da empresa: comercial, implantação, CS, diretoria, dev…', icon: 'route', color: '#F0603C', tpl: ['pp-vendas-implantacao', 'pp-desenvolvimento', 'pp-compras'] },
  { id: 'automacoes', t: 'Automações', s: 'Fluxos do n8n: leads, atendimento com IA, chamados, deploys e relatórios', icon: 'conn', color: '#EA4B71', tpl: ['au-lead', 'au-atendimento-ia', 'au-chamado', 'au-deploy', 'au-relatorio'] },
  { id: 'vendas', t: 'Vendas e criação', s: 'CRM com funil e valores, direção de arte e painel do dia', icon: 'flag', color: '#F0603C', tpl: ['vd-crm', 'op-painel', 'cr-direcao', 'dd-meudia', 'mk-funil'] },
  { id: 'gestao', t: 'Gestão de projetos', s: 'Condomínio, obra, escritório de arquitetura e software', icon: 'check', color: '#0F766E', tpl: ['gp-condominio', 'gp-obra', 'gp-arquitetura', 'gp-software', 'd-proj', 'n-time'] },
  { id: 'imovel', t: 'Imóvel e construção', s: 'Projeto de casa com custo, plantas, casa inteligente e obra', icon: 'frame', color: '#F26B1D', tpl: ['casa-tres', 'casa-sobrado', 'i-apto', 'i-casa', 'i-smart', 'i-ficha', 'b-galpao', 'c3-torre'] },
  { id: 'solar', t: 'Energia solar', s: 'Usinas, baterias, rede e proposta comercial', icon: 'sun', color: '#2E9E4F', tpl: ['c3-solar', 'c3-pv', 'c3-bess', 'c3-comunidade', 'hud-cartaz-solar', 'b-solar'] },
  { id: 'marketing', t: 'Marketing', s: 'Estratégia, time, funil, conteúdo e automações', icon: 'target', color: '#C2185B', tpl: ['mk-estrategia', 'mk-estrutura', 'mk-funil', 'mk-automacao', 'mk-plano', 'mk-personas', 'mk-campanha', 'mk-painel'] },
  { id: 'logistica', t: 'Logística', s: 'Armazém, rotas, frota e operação', icon: 'route', color: '#E8590C', tpl: ['c3-logistica', 'c3-armazem', 'hud-implantacao', 'p-atend', 'p-compras'] },
  { id: 'dados', t: 'Dados e TI', s: 'Arquitetura, data center, linhagem e observabilidade', icon: 'stack', color: '#1E88E5', tpl: ['c3-dados', 'c3-datacenter', 'dv-linhagem', 'a-data', 'd-obs', 'dv-tokens'] },
  { id: 'horta', t: 'Horta e sítio', s: 'Canteiros, estufas, água e construções de madeira', icon: 'leaf', color: '#43A047', tpl: ['hs-horta-urbana', 'hs-sitio', 'hs-horta-familiar', 'hs-chuva', 'hs-estufa-vidro'] },
  { id: 'geral', t: 'Projetos gerais', s: 'Cronograma, mapa do projeto, decisões e equipe', icon: 'flag', color: '#546E7A', tpl: ['d-proj', 'n-time', 'p-flow', 'n-mind', 'n-swot', 'dv-roadmap'] },
];

export function NewSpaceDialog({ onClose }: { onClose: () => void }) {
  const createSpace = useTrama((s) => s.createSpace);
  const ativos = useTrama((s) => s.spaces.filter((x) => !x.arquivado).length);
  const navigate = useNavigate();
  const [area, setArea] = useState(AREAS[0].id);
  const [name, setName] = useState('');
  const [wizard, setWizard] = useState(false);
  const a = AREAS.find((x) => x.id === area)!;
  const list = useMemo(() => a.tpl.map((id) => TEMPLATES.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t), [a]);
  const thumbs = useMemo(() => new Map(list.map((t) => { try { return [t.id, buildTemplate(t).nodes] as const; } catch { return [t.id, [] as TramaNode[]] as const; } })), [list]);
  const go = (tpl?: string, dev?: boolean) => comEspaco(ativos, () => {
    // O modelo pode ter cards de um recurso pago: confere antes, para não gastar o espaço com um quadro vazio.
    if (tpl ? !cardsLiberados(thumbs.get(tpl) ?? []) : dev && !liberado('dev')) return;
    const id = createSpace(name.trim() || (tpl ? TEMPLATES.find((t) => t.id === tpl)?.name : undefined) || 'Novo espaço', undefined, a.t);
    navigate(`/espacos/${id}${tpl ? `?modelo=${tpl}` : dev ? '?modelo=projeto' : ''}`);
    onClose();
  });
  return (
    <div className="dialog-back" onMouseDown={onClose}>
      <div className="dialog float pop ns-dlg" role="dialog" aria-label="Novo espaço" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <div className="row" style={{ padding: '16px 18px 12px', gap: 12, borderBottom: '1px solid var(--border)' }}>
          <span className="row" style={{ fontWeight: 650, gap: 8, fontSize: 15 }}><Icon name="plus" />Novo espaço</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do projeto (opcional)" aria-label="Nome do espaço" style={{ marginLeft: 'auto', width: 260 }}
            onKeyDown={(e) => { if (e.key === 'Enter') go(); }} />
          <button className="btn g i" aria-label="Fechar" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="ns-body">
          <nav className="ns-areas" aria-label="Área do projeto">
            <div className="mono t3" style={{ padding: '2px 8px 6px' }}>QUAL É O PROJETO?</div>
            {AREAS.map((x) => (
              <button key={x.id} className={`ns-area${x.id === area ? ' on' : ''}`} aria-pressed={x.id === area} onClick={() => { setArea(x.id); setWizard(false); }} style={{ ['--ac' as string]: x.color }}>
                <span className="ns-ic"><Icon name={x.icon} size={16} /></span>
                <span><b>{x.t}</b><small>{x.s}</small></span>
              </button>
            ))}
          </nav>
          {wizard ? (
            <MarketingWizard initialName={name} onBack={() => setWizard(false)} onDone={(b) => comEspaco(ativos, () => {
              if (!cardsLiberados(buildTemplate({ id: 'mk', cat: 'Marketing', ...estrategia(b) }).nodes)) return;
              const id = createSpace(name.trim() || `Marketing · ${b.negocio}`, undefined, a.t);
              navigate(`/espacos/${id}?modelo=${guardarEstrategia(b)}`);
              onClose();
            })} />
          ) : a.id === 'processos' ? (
            <div className="ns-main">
              <MontarProcessos
                onConstruir={(r) => comEspaco(ativos, () => {
                  if (!liberado('pipes')) return;
                  const id = createSpace(name.trim() || r.processos.map((p) => p.nome).slice(0, 3).join(' · ') || 'Processos', undefined, a.t);
                  navigate(`/espacos/${id}?modelo=${guardarMontado(r)}`);
                  onClose();
                })}
                exemplos={(
                  <details className="pm-exemplos">
                    <summary>{COM_EXEMPLOS ? 'Ver exemplos prontos (com cards de demonstração)' : 'Ver modelos prontos'}</summary>
                    <div className="ns-grid">
                      {list.map((t) => (
                        <button key={t.id} className="tpl-card" onClick={() => go(t.id)} aria-label={`Começar com ${t.name}`}>
                          <span className="tpl-thumb"><Thumb nodes={thumbs.get(t.id) ?? []} /></span>
                          <b>{t.name}</b>
                          <span className="t3">{t.desc}</span>
                        </button>
                      ))}
                    </div>
                  </details>
                )} />
            </div>
          ) : <div className="ns-main">
            <div className="row" style={{ justifyContent: 'space-between', gap: 10 }}>
              <span><b style={{ fontSize: 14 }}>Recomendados para {a.t.toLowerCase()}</b><span className="t3" style={{ display: 'block', fontSize: 12 }}>Comece por um modelo pronto e troque o que quiser. A IA também monta a partir deles.</span></span>
              <button className="btn" onClick={() => go()} autoFocus><Icon name="plus" />Começar em branco</button>
            </div>
            <div className="ns-grid">
              {a.id === 'marketing' && (
                <button className="tpl-card tpl-proj tpl-mk" onClick={() => setWizard(true)} aria-label="Montar minha estratégia de marketing">
                  <span className="tpl-thumb tpl-proj-art"><Icon name="spark" size={26} /><code>assistente</code></span>
                  <b>Montar minha estratégia (assistente)</b>
                  <span className="t3">Responda 8 perguntas e o trama desenha metas, time, público, plano, calendário, automações e painel.</span>
                </button>
              )}
              {a.id === 'dev' && (
                <button className="tpl-card tpl-proj" onClick={() => go(undefined, true)} aria-label="Começar mapeando meu projeto de código">
                  <span className="tpl-thumb tpl-proj-art"><Icon name="folder" size={26} /><code>minha-pasta/</code></span>
                  <b>Abrir meu projeto de código</b>
                  <span className="t3">{desktop?.dev ? 'Escolha a pasta uma vez: o trama monta arquivos, editor, terminal, interface e Raio-X já ligados, mais a arquitetura e as telas.' : 'Veja com um projeto de exemplo. No app de desktop, lê a sua pasta de verdade.'}</span>
                </button>
              )}
              {list.map((t) => (
                <button key={t.id} className="tpl-card" onClick={() => go(t.id)} aria-label={`Começar com ${t.name}`}>
                  <span className="tpl-thumb"><Thumb nodes={thumbs.get(t.id) ?? []} /></span>
                  <b>{t.name}</b>
                  <span className="t3">{t.desc}</span>
                </button>
              ))}
            </div>
          </div>}
        </div>
      </div>
    </div>
  );
}
