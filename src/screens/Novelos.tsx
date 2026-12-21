/**
 * Novelos (0.35): contratar, personalizar e acompanhar os bots de IA do trama.
 * Cada novelo tem ofício, avatar, motor (a assinatura logada no computador ou a chave do app),
 * alcance (onde pode trabalhar), permissões e orçamento. O trabalho em si acontece no card do quadro.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { PageHeader, Shell } from '../components/Shell';
import { Icon } from '../components/ui';
import { NoveloAvatar } from '../components/NoveloAvatar';
import { EditorAvatar, FaixaMotores, MOTOR_TXT, MotorLogo } from '../components/NoveloUI';
import { notify } from '../components/Notice';
import { useTrama } from '../data/store';
import { contratar, ficha, MARCA_BOT, MOTORES, oficio, OFICIOS, PASSOS, resumir, TODO_TRAMA, type Novelo } from '../data/novelos';
import { desfazerTrabalho } from '../ai/novelos';
import type { TramaNode } from '../data/types';

const uid = () => 'nv-' + Math.random().toString(36).slice(2, 9);
const STATUS: Record<string, string> = { rodando: 'Trabalhando', esperando: 'Esperando você', revisao: 'Para revisar', aprovado: 'Aprovado', desfeito: 'Desfeito', concluido: 'Concluído', falhou: 'Não deu certo', parado: 'Parado' };

/** Põe o card do novelo num espaço, à direita do que já existe, e abre o espaço. */
export function porNoQuadro(espaco: string, novelo: string): string {
  const st = useTrama.getState();
  const b = st.boards[espaco] ?? { nodes: [], edges: [] };
  const ja = b.nodes.find((n) => n.type === 'novelo' && (n.data as { novelo?: string }).novelo === novelo);
  if (ja) return ja.id;
  const soltos = b.nodes.filter((n) => !n.parentId);
  const x = soltos.length ? Math.max(...soltos.map((n) => n.position.x + (Number(n.width) || 300))) + 80 : 0;
  const y = soltos.length ? Math.min(...soltos.map((n) => n.position.y)) : 0;
  const id = 'n-' + Math.random().toString(36).slice(2, 8);
  const node = { id, type: 'novelo', position: { x, y }, width: 360, height: 460, data: { novelo } } as unknown as TramaNode;
  st.replaceBoard(espaco, { nodes: [...b.nodes, node], edges: b.edges });
  return id;
}

export default function Novelos() {
  const novelos = useTrama((s) => s.novelos);
  const trabalhos = useTrama((s) => s.trabalhos);
  const spaces = useTrama((s) => s.spaces);
  const me = useTrama((s) => s.me);
  const nome = useTrama((s) => s.people[s.me]?.name);
  const salvar = useTrama((s) => s.salvarNovelo);
  const demitir = useTrama((s) => s.demitirNovelo);
  const [edit, setEdit] = useState<Novelo | null>(null);
  const [levar, setLevar] = useState<string | null>(null);
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const recentes = useMemo(() => trabalhos.slice(0, 12), [trabalhos]);

  const novo = (of: (typeof OFICIOS)[number]['id']) => {
    const n = contratar(of, uid(), Date.now(), nome ?? me);
    const iguais = novelos.filter((x) => x.oficio === of).length;
    setEdit(iguais ? { ...n, nome: `${n.nome} ${iguais + 1}` } : n);
  };

  return (
    <Shell>
      <PageHeader title={MARCA_BOT.Uns} />
      <div className="nv-pg">
        <p className="nv-intro">Bots de IA que trabalham no trama com a sua assinatura do Claude, do Codex ou do Gemini. Tudo o que um {MARCA_BOT.um} muda aparece tracejado no quadro, e você aprova ou desfaz o trabalho inteiro.</p>
        <FaixaMotores />

        {novelos.length > 0 && <>
          <h2 className="nv-h2">Sua equipe</h2>
          <div className="nv-equipe">
            {novelos.map((n) => {
              const f = ficha(trabalhos, n.id);
              const o = oficio(n.oficio)!;
              const ativo = trabalhos.find((t) => t.novelo === n.id && (t.status === 'rodando' || t.status === 'esperando'));
              return (
                <article key={n.id} className="nv-membro">
                  <NoveloAvatar a={n.avatar} tam={76} humor={ativo ? 'trabalhando' : 'parado'} titulo={n.nome} />
                  <div className="nv-membro-txt">
                    <b>{n.nome}</b>
                    <span className="t3">{o.nome} · {n.espacos.includes(TODO_TRAMA) ? 'todo o trama' : n.espacos.length ? `${n.espacos.length} espaços liberados` : 'onde for chamado'}</span>
                    <span className="nv-motor-mini"><MotorLogo a={n.motor === 'auto' ? 'claude' : n.motor} size={13} />{MOTOR_TXT[n.motor]}</span>
                    <dl className="nv-ficha">
                      <div><dt>Trabalhos</dt><dd>{f.trabalhos}</dd></div>
                      <div><dt>Aprovados</dt><dd>{f.taxa == null ? '–' : `${f.taxa}%`}</dd></div>
                      <div><dt>Mudanças</dt><dd>{f.mudancas}</dd></div>
                      <div><dt>Tokens</dt><dd>{f.tokens ? `${Math.round(f.tokens / 1000)} mil` : '–'}</dd></div>
                    </dl>
                    {ativo && <span className="nv-ativo"><i />{STATUS[ativo.status]}</span>}
                  </div>
                  <div className="nv-membro-acoes">
                    <button className="btn p s" onClick={() => setLevar(n.id)}><Icon name="plus" size={13} />Chamar num espaço</button>
                    <button className="btn s" onClick={() => setEdit(n)}><Icon name="palette" size={13} />Personalizar</button>
                    <button className="btn s ghost" onClick={() => { if (window.confirm(`Dispensar ${n.nome}? O histórico dos trabalhos fica guardado.`)) demitir(n.id); }}>Dispensar</button>
                  </div>
                </article>
              );
            })}
          </div>
        </>}

        <h2 className="nv-h2">Contratar</h2>
        <div className="nv-oficios">
          {OFICIOS.map((o, i) => (
            <motion.article key={o.id} className={`nv-oficio${o.pronto ? '' : ' breve'}`} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }}>
              <NoveloAvatar a={o.avatar} tam={88} humor={o.pronto ? 'parado' : 'esperando'} titulo={`${MARCA_BOT.Um} ${o.nome}`} />
              <b>{MARCA_BOT.Um} {o.nome}</b>
              <p>{o.faz}</p>
              {o.pronto ? <button className="btn p s" onClick={() => novo(o.id)}>Contratar</button> : <span className="tag mono">EM BREVE</span>}
            </motion.article>
          ))}
        </div>

        {recentes.length > 0 && <>
          <h2 className="nv-h2">Últimos trabalhos</h2>
          <div className="card nv-trabs">
            {recentes.map((t) => {
              const n = novelos.find((x) => x.id === t.novelo);
              const r = resumir(t.reg);
              const sp = spaces.find((s) => s.id === t.espaco);
              const podeDesfazer = (t.status === 'revisao' || t.status === 'aprovado') && r.criados + r.mudados + r.apagados > 0;
              return (
                <div key={t.id} className="nv-trab">
                  {n ? <NoveloAvatar a={n.avatar} tam={30} /> : <span style={{ width: 30 }} />}
                  <span className="nv-trab-txt"><b className="ell">{t.pedido}</b><small className="t3">{n?.nome ?? 'Dispensado'} · {sp?.name ?? 'espaço removido'} · {r.criados} criados, {r.mudados} mudados, {r.apagados} apagados</small></span>
                  <span className={`nv-st st-${t.status}`}>{STATUS[t.status]}</span>
                  {sp && <button className="btn s ghost" onClick={() => navigate(`/espacos/${sp.id}`)}>Abrir</button>}
                  {podeDesfazer && <button className="btn s" onClick={() => { const x = desfazerTrabalho(t.id); notify(x.mantidos ? `Desfeito. ${x.mantidos} itens que você mexeu depois ficaram como estão.` : 'Trabalho desfeito.'); }}><Icon name="undo" size={13} />Desfazer</button>}
                </div>
              );
            })}
          </div>
        </>}
      </div>

      <AnimatePresence>
        {edit && <EditarNovelo key={edit.id} n={edit} novo={!novelos.some((x) => x.id === edit.id)} onClose={() => setEdit(null)} onSave={(n) => { salvar(n); setEdit(null); notify(`${n.nome} está na equipe.`); }} />}
        {levar && (
          <motion.div className="nv-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setLevar(null)}>
            <motion.div className="nv-jan pequena" role="dialog" aria-modal="true" aria-label="Escolher o espaço" initial={{ scale: 0.96 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') setLevar(null); }}>
              <h3>Em qual espaço?</h3>
              <div className="nv-lista-esp">
                {spaces.filter((s) => !(s as { arquivado?: boolean }).arquivado).map((s) => <button key={s.id} className="nv-esp" onClick={() => { porNoQuadro(s.id, levar); setLevar(null); navigate(`/espacos/${s.id}`); }}>{s.name}</button>)}
                {!spaces.length && <p className="t3">Crie um espaço primeiro.</p>}
              </div>
              <div className="nv-jan-pe"><button className="btn s" onClick={() => setLevar(null)}>Cancelar</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Shell>
  );
}

function EditarNovelo({ n: n0, novo, onClose, onSave }: { n: Novelo; novo: boolean; onClose: () => void; onSave: (n: Novelo) => void }) {
  const [n, setN] = useState(n0);
  const spaces = useTrama((s) => s.spaces);
  const o = oficio(n.oficio)!;
  const set = (p: Partial<Novelo>) => setN((x) => ({ ...x, ...p }));
  const perm = (p: Partial<Novelo['perm']>) => setN((x) => ({ ...x, perm: { ...x.perm, ...p } }));
  const alcance = n.espacos.includes(TODO_TRAMA) ? 'tudo' : n.espacos.length ? 'escolhidos' : 'chamado';
  const temWeb = o.ferramentas.includes('capturar_pagina');
  const temCodigo = o.ferramentas.includes('editar_codigo');
  return (
    <motion.div className="nv-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="nv-jan" role="dialog" aria-modal="true" aria-label={novo ? `Contratar ${n.nome}` : `Personalizar ${n.nome}`} initial={{ scale: 0.96, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.97, opacity: 0 }}
        onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <header className="nv-jan-hd"><h3>{novo ? `Contratar ${MARCA_BOT.um} ${o.nome}` : `Personalizar ${n.nome}`}</h3><button className="btn s ghost" onClick={onClose} aria-label="Fechar"><Icon name="x" size={14} /></button></header>
        <div className="nv-jan-corpo">
          <EditorAvatar a={n.avatar} onChange={(avatar) => set({ avatar })} />
          <div className="nv-contrato">
            <label className="nv-campo"><span>Nome</span><input value={n.nome} maxLength={40} onChange={(e) => set({ nome: e.target.value })} /></label>
            <fieldset className="nv-campo"><legend>Motor</legend>
              <div className="nv-motor-esc" role="radiogroup">
                {MOTORES.map((m) => <button key={m} type="button" role="radio" aria-checked={n.motor === m} className={n.motor === m ? 'on' : ''} onClick={() => set({ motor: m })}>
                  {m === 'auto' ? <Icon name="spark" size={14} /> : <MotorLogo a={m} size={14} />}<span>{MOTOR_TXT[m]}</span></button>)}
              </div>
            </fieldset>
            <fieldset className="nv-campo"><legend>Onde pode trabalhar</legend>
              <div className="nv-seg" role="radiogroup">
                <button type="button" role="radio" aria-checked={alcance === 'chamado'} className={alcance === 'chamado' ? 'on' : ''} onClick={() => set({ espacos: [] })}>Onde eu chamar</button>
                <button type="button" role="radio" aria-checked={alcance === 'escolhidos'} className={alcance === 'escolhidos' ? 'on' : ''} onClick={() => set({ espacos: spaces.slice(0, 1).map((s) => s.id) })}>Espaços escolhidos</button>
                <button type="button" role="radio" aria-checked={alcance === 'tudo'} className={alcance === 'tudo' ? 'on' : ''} onClick={() => set({ espacos: [TODO_TRAMA] })}>Todo o trama</button>
              </div>
              {alcance === 'escolhidos' && <div className="nv-esps">{spaces.map((s) => <label key={s.id} className="pp-chave"><input type="checkbox" checked={n.espacos.includes(s.id)} onChange={(e) => set({ espacos: e.target.checked ? [...n.espacos, s.id] : n.espacos.filter((x) => x !== s.id) })} /><span>{s.name}</span></label>)}</div>}
              <small className="t3">Vale também para os workspaces das etapas, pipes e CRM desses espaços.{alcance === 'tudo' ? ' Com todo o trama, ele pode propor espaços novos, sempre com a sua confirmação.' : ''}</small>
            </fieldset>
            <fieldset className="nv-campo"><legend>O que ele pode fazer</legend>
              <label className="pp-chave"><input type="checkbox" checked readOnly disabled /><span>Ler o quadro (sempre)</span></label>
              <label className="pp-chave"><input type="checkbox" checked={n.perm.escrever} onChange={(e) => perm({ escrever: e.target.checked })} /><span>Criar e editar, com prévia tracejada e desfazer</span></label>
              {o.ferramentas.includes('excluir_elementos') && <label className="pp-chave"><input type="checkbox" checked={n.perm.apagar === 'perguntar'} onChange={(e) => perm({ apagar: e.target.checked ? 'perguntar' : 'nunca' })} /><span>Apagar, perguntando item por item</span></label>}
              {temWeb && <label className="pp-chave"><input type="checkbox" checked={n.perm.web} onChange={(e) => perm({ web: e.target.checked })} /><span>Ler páginas da internet (depois disso, cada mudança pede confirmação)</span></label>}
              {temCodigo && <label className="pp-chave"><input type="checkbox" checked={n.perm.codigo === 'perguntar'} onChange={(e) => perm({ codigo: e.target.checked ? 'perguntar' : 'nunca' })} /><span>Editar código e rodar o projeto, perguntando sempre</span></label>}
            </fieldset>
            <label className="nv-campo"><span>Orçamento por trabalho: <b>{n.maxPassos} passos</b></span>
              <input type="range" min={PASSOS.min} max={PASSOS.max} value={n.maxPassos} onChange={(e) => set({ maxPassos: Number(e.target.value) })} aria-label="Passos por trabalho" />
            </label>
            <label className="nv-campo"><span>Jeito da casa (opcional)</span><textarea rows={3} maxLength={1200} placeholder="Ex.: Sempre escreva valores em reais. Nunca mova card sem responsável." value={n.jeito ?? ''} onChange={(e) => set({ jeito: e.target.value })} /></label>
          </div>
        </div>
        <footer className="nv-jan-pe"><button className="btn s" onClick={onClose}>Cancelar</button><button className="btn p s" onClick={() => onSave({ ...n, nome: n.nome.trim() || `${MARCA_BOT.Um} ${o.nome}` })}>{novo ? 'Contratar' : 'Salvar'}</button></footer>
      </motion.div>
    </motion.div>
  );
}
