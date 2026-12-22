/**
 * Boas-vindas (primeira abertura): fluxo de 4 passos (seu espaço, conectar ferramentas, convidar pessoas,
 * primeiro Novelo) e a lista "Primeiros passos", que dá para pular e retomar depois.
 * Autossuficiente: <Boasvindas /> decide sozinho se aparece (depois do login, na primeira vez ou sem espaços).
 * Reabrir: abrirBoasvindas() de ./boasvindasLoja (botão "Primeiros passos" na Ajuda). Regras em src/data/boasvindas.ts.
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '../components/ui';
import { useTrama } from '../data/store';
import { desktop } from '../platform';
import { useConversas } from '../components/Conversas';
import { NoveloAvatarSvg } from '../components/NoveloAvatar';
import { CriarNovelo } from '../components/CriarNovelo';
import { notify } from '../components/Notice';
import { VeuPlano } from '../components/plano';
import { comEspaco } from '../data/travas';
import { OFICIOS, type OficioId } from '../data/novelos';
import { PASSOS_BV, concluir, deveAbrir, esconderLista, mostraLista, progresso, pular, pularTudo, retomar, sincronizar, type EstadoBV } from '../data/boasvindas';
import { abrirBoasvindas, gravar, useBoasvindas } from './boasvindasLoja';

const uid = () => 'nv-' + Math.random().toString(36).slice(2, 10);

function PassoEspaco({ feito }: { feito: () => void }) {
  const espacos = useTrama((s) => s.spaces.filter((x) => !x.arquivado).length);
  const criar = useTrama((s) => s.createSpace);
  const [nome, setNome] = useState('');
  const salvar = () => { const n = nome.trim(); if (!n) return; comEspaco(espacos, () => { criar(n); notify(`Espaço "${n}" criado.`); feito(); }); };
  return (
    <div className="bv-corpo">
      <h2 id="bv-titulo">Como se chama o seu espaço?</h2>
      <p className="bv-lead">Um espaço é o quadro de um projeto, cliente ou time. Dá para criar outros depois.</p>
      <label className="bv-campo">
        <span>Nome do espaço</span>
        <input className="field" autoFocus value={nome} maxLength={60} placeholder="Ex.: Loja da Ana, Implantação Acme" onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') salvar(); }} />
      </label>
      <div className="bv-linha">
        <button type="button" className="btn p" disabled={!nome.trim()} onClick={salvar}><Icon name="plus" size={14} />Criar espaço</button>
        {espacos > 0 && <button type="button" className="btn" onClick={feito}>Já tenho {espacos === 1 ? 'um espaço' : `${espacos} espaços`}</button>}
      </div>
    </div>
  );
}

function PassoFerramentas({ feito, ir }: { feito: () => void; ir: (rota: string) => void }) {
  const [ia, setIa] = useState<boolean | null>(null);
  useEffect(() => { let vivo = true; void desktop?.ai?.status?.().then((s) => { if (vivo) setIa(!!s && Object.values(s).some(Boolean)); }).catch(() => {}); return () => { vivo = false; }; }, []);
  const atalhos: { id: string; icone: 'cpu' | 'conn' | 'chat'; titulo: string; texto: string; feito?: boolean; abrir: () => void }[] = [
    { id: 'ia', icone: 'cpu', titulo: 'IA ou assinatura', texto: 'Use sua conta do Claude, Codex ou Gemini, ou cole uma chave de API.', feito: !!ia, abrir: () => ir('/ajustes?secao=ia') },
    { id: 'github', icone: 'conn', titulo: 'GitHub', texto: 'Para ver ramos, commits e abrir pull requests dos agentes.', abrir: () => ir('/ajustes?secao=contas') },
    { id: 'conversas', icone: 'chat', titulo: 'Conversas', texto: 'WhatsApp, Slack e outras conversas ao lado do quadro.', abrir: () => { useConversas.getState().toggle(true); useBoasvindas.getState().fechar(); } },
  ];
  return (
    <div className="bv-corpo">
      <h2 id="bv-titulo">Conecte o que você já usa</h2>
      <p className="bv-lead">Cada atalho abre a tela certa do trama. Nada é ligado sem você confirmar lá.</p>
      <div className="bv-cards">
        {atalhos.map((a) => (
          <button key={a.id} type="button" className={`bv-card${a.feito ? ' ok' : ''}`} onClick={a.abrir}>
            <span className="bv-card-ic"><Icon name={a.icone} size={16} /></span>
            <span className="bv-card-t"><b>{a.titulo}{a.feito && <em>ligado</em>}</b><small>{a.texto}</small></span>
            <Icon name="chevron-right" size={14} />
          </button>
        ))}
      </div>
      <div className="bv-linha"><button type="button" className="btn p" onClick={feito}><Icon name="ok" size={14} />Pronto, continuar</button></div>
    </div>
  );
}

function PassoPessoas({ feito, ir }: { feito: () => void; ir: (rota: string) => void }) {
  const people = useTrama((s) => s.people);
  const me = useTrama((s) => s.me);
  const add = useTrama((s) => s.addPerson);
  const [nome, setNome] = useState('');
  const lista = Object.entries(people);
  const salvar = () => { const n = nome.trim(); if (!n) return; add(n); setNome(''); notify(`${n} entrou na equipe.`); };
  return (
    <div className="bv-corpo">
      <h2 id="bv-titulo">Quem trabalha com você?</h2>
      <p className="bv-lead">As pessoas daqui aparecem nos espaços, nas tarefas e nas conversas. Por enquanto ninguém recebe convite: o trama só registra a equipe neste computador.</p>
      <ul className="bv-pessoas">
        {lista.slice(0, 8).map(([id, p]) => (
          <li key={id}>
            <span className="bv-av" aria-hidden="true">{p.foto ? <img src={p.foto} alt="" /> : (p.name || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()}</span>
            <span className="bv-p-t"><b className="ell">{p.name}{id === me && <em>você</em>}</b>{(p.cargo || p.role) && <small className="ell">{p.cargo || p.role}</small>}</span>
          </li>
        ))}
        {lista.length > 8 && <li className="bv-mais">e mais {lista.length - 8}</li>}
      </ul>
      <div className="bv-linha">
        <input className="field" value={nome} maxLength={60} placeholder="Nome de quem vai entrar" aria-label="Nome da pessoa" onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') salvar(); }} />
        <button type="button" className="btn" disabled={!nome.trim()} onClick={salvar}><Icon name="plus" size={14} />Adicionar</button>
      </div>
      <div className="bv-linha">
        <button type="button" className="btn p" onClick={feito}><Icon name="ok" size={14} />Continuar</button>
        <button type="button" className="btn g" onClick={() => ir('/pessoas')}>Abrir Pessoas</button>
      </div>
    </div>
  );
}

function PassoNovelo({ feito }: { feito: () => void }) {
  const salvarNovelo = useTrama((s) => s.salvarNovelo);
  const [escolha, setEscolha] = useState<{ modelo: OficioId; id: string } | null>(null);
  const oficios = OFICIOS.filter((o) => o.pronto && o.id !== 'fiscal');
  return (
    <div className="bv-corpo">
      <h2 id="bv-titulo">Contrate seu primeiro Novelo</h2>
      <p className="bv-lead">Um Novelo é um ajudante de IA com um ofício. Ele só faz o que você liberar, e tudo que mexe aparece para você aprovar.</p>
      <VeuPlano recurso="novelos"><div className="bv-oficios" role="list">
        {oficios.map((o) => (
          <button key={o.id} type="button" role="listitem" className="bv-oficio" onClick={() => setEscolha({ modelo: o.id, id: uid() })}>
            <NoveloAvatarSvg a={o.avatar} tam={44} />
            <b>{o.nome}</b>
            <small>{o.faz}</small>
          </button>
        ))}
      </div></VeuPlano>
      {escolha && <CriarNovelo inicial={escolha} onClose={() => setEscolha(null)} onSave={(n) => { salvarNovelo(n); setEscolha(null); notify(`${n.nome} nasceu e está na equipe.`); feito(); }} />}
    </div>
  );
}

/** Lista "Primeiros passos": fica no canto até tudo estar feito; cada item reabre o passo. */
function Lista({ e }: { e: EstadoBV }) {
  const [aberta, setAberta] = useState(false);
  const mudar = useBoasvindas((s) => s.mudar);
  const pr = progresso(e);
  const R = 9, C = 2 * Math.PI * R;
  return (
    <div className={`bv-lista${aberta ? ' aberta' : ''}`}>
      <button type="button" className="bv-lista-b" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r={R} className="trk" /><circle cx="12" cy="12" r={R} className="val" style={{ strokeDasharray: `${(pr.feitos / pr.total) * C} ${C}` }} transform="rotate(-90 12 12)" /></svg>
        <span>Primeiros passos</span><small>{pr.feitos}/{pr.total}</small>
      </button>
      {aberta && (
        <div className="bv-lista-p" role="region" aria-label="Primeiros passos">
          <ol>
            {PASSOS_BV.map((p) => {
              const ok = e.concluidos.includes(p.id);
              return (
                <li key={p.id} className={ok ? 'ok' : ''}>
                  <button type="button" onClick={() => abrirBoasvindas(p.id)} disabled={ok}>
                    <span className="bv-chk">{ok ? <Icon name="ok" size={11} /> : <Icon name={p.icone} size={11} />}</span>
                    <span className="bv-l-t"><b>{p.titulo}</b><small>{ok ? 'Feito' : p.resumo}</small></span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="bv-lista-ft">
            <button type="button" className="btn sm p" onClick={() => abrirBoasvindas()}>Continuar</button>
            <button type="button" className="btn sm g" onClick={() => { mudar(esconderLista); notify('Lista escondida. Ela volta em Ajuda → Primeiros passos.'); }}>Esconder</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Boasvindas() {
  const logado = useTrama((s) => !(s.signedOut || (!!desktop && !s.welcomed && !s.owner)));
  const espacos = useTrama((s) => s.spaces.filter((x) => !x.arquivado).length);
  const pessoas = useTrama((s) => Object.keys(s.people).length);
  const novelos = useTrama((s) => s.novelos.length);
  const { estado, aberto, mudar, fechar } = useBoasvindas();
  const navigate = useNavigate();
  const reduzir = useReducedMotion();
  const decidiu = useRef(false);
  // primeira abertura depois do login: decide uma vez só
  useEffect(() => {
    if (!logado || decidiu.current) return;
    decidiu.current = true;
    if (deveAbrir(estado, { logado, espacos })) { const e = sincronizar(retomar(estado), { espacos, pessoas, novelos }); gravar(e); useBoasvindas.setState({ estado: e, aberto: !e.terminado }); }
  }, [logado]); // eslint-disable-line react-hooks/exhaustive-deps
  // o que a pessoa fez fora do fluxo conta como feito
  useEffect(() => { if (estado) { const n = sincronizar(estado, { espacos, pessoas, novelos }); if (n !== estado) mudar(() => n); } }, [espacos, pessoas, novelos]); // eslint-disable-line react-hooks/exhaustive-deps
  // Esc: sai do fluxo e deixa a lista
  useEffect(() => {
    if (!aberto) return;
    const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape' && !document.querySelector('.nv-fundo')) { ev.stopPropagation(); mudar(pularTudo); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [aberto, mudar]);
  if (!logado) return null;
  const e = estado;
  const ir = (rota: string) => { fechar(); navigate(rota); };
  const passo = e?.atual ?? 'espaco';
  const idx = PASSOS_BV.findIndex((p) => p.id === passo);
  const feito = () => mudar((x) => concluir(x, passo));
  return (
    <>
      <AnimatePresence>
        {aberto && e && (
          <motion.div className="bv-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduzir ? 0 : 0.2 }}>
            <motion.div className="bv" role="dialog" aria-modal="true" aria-labelledby="bv-titulo"
              initial={reduzir ? false : { opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduzir ? { opacity: 0 } : { opacity: 0, y: 8 }} transition={{ duration: reduzir ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}>
              <aside className="bv-lado">
                <span className="bv-marca">Boas-vindas ao trama</span>
                <ol className="bv-passos">
                  {PASSOS_BV.map((p, i) => {
                    const ok = e.concluidos.includes(p.id), on = p.id === passo;
                    return (
                      <li key={p.id} className={`${ok ? 'ok' : ''}${on ? ' on' : ''}${e.pulados.includes(p.id) ? ' pulou' : ''}`}>
                        <button type="button" onClick={() => mudar((x) => ({ ...x, atual: p.id }))} aria-current={on ? 'step' : undefined}>
                          <span className="bv-n">{ok ? <Icon name="ok" size={12} /> : i + 1}</span>
                          <span className="bv-p"><b>{p.titulo}</b><small>{e.pulados.includes(p.id) && !ok ? 'Pulado, dá para voltar' : p.resumo}</small></span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                <div className="bv-prog" aria-hidden="true"><i style={{ width: `${progresso(e).pct}%` }} /></div>
              </aside>
              <div className="bv-main">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={passo} className="bv-anim" initial={reduzir ? false : { opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={reduzir ? { opacity: 0 } : { opacity: 0, x: -12 }} transition={{ duration: reduzir ? 0 : 0.2 }}>
                    <span className="bv-etapa mono">PASSO {idx + 1} DE {PASSOS_BV.length}</span>
                    {passo === 'espaco' && <PassoEspaco feito={feito} />}
                    {passo === 'ferramentas' && <PassoFerramentas feito={feito} ir={ir} />}
                    {passo === 'pessoas' && <PassoPessoas feito={feito} ir={ir} />}
                    {passo === 'novelo' && <PassoNovelo feito={feito} />}
                  </motion.div>
                </AnimatePresence>
                <div className="bv-ft">
                  <button type="button" className="btn g" onClick={() => mudar(pularTudo)} title="Fecha agora; a lista Primeiros passos fica no canto para continuar depois">Continuar depois</button>
                  <span className="grow" />
                  {idx > 0 && <button type="button" className="btn g" onClick={() => mudar((x) => ({ ...x, atual: PASSOS_BV[idx - 1].id }))}>Voltar</button>}
                  <button type="button" className="btn" onClick={() => mudar((x) => pular(x, passo))}>{idx === PASSOS_BV.length - 1 ? 'Pular e terminar' : 'Pular este passo'}</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {e && mostraLista(e, aberto) && <Lista e={e} />}
    </>
  );
}

export default Boasvindas;
