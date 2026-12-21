/**
 * Criar um novelo (0.35): assistente em passos para montar um bot do zero (ou partir de um modelo).
 * 1 começo · 2 aparência · 3 quem é · 4 poderes (com o guia do que ele pode fazer no workspace) · 5 onde e quanto · 6 pronto.
 * Os mesmos passos servem para personalizar um novelo que já existe.
 */
import { useMemo, useState } from 'react';
import { motivoLimite, pedirVaga } from '../data/plano';
import { LimitePlano } from './LimitePlano';
import { motion, useReducedMotion } from 'motion/react';
import { Icon } from './ui';
import type { IconName } from './icons';
import { NoveloAvatar } from './NoveloAvatar';
import { EditorAvatar, MOTOR_TXT, MotorLogo } from './NoveloUI';
import { EscolhaModelo } from './EscolhaModelo';
import { ajustarAoMotor, nomeDoModelo } from '../data/modelosIA';
import { useTrama } from '../data/store';
import {
  BICHOS, PELO_COR, FORMAS, TEXTURAS, SOBRANCELHAS, aplicarPoderes, oficio, soLeitura, contratar, criarDoZero, guiaDe, MARCA_BOT, MOTORES, normAvatar, OFICIOS, OLHOS, PASSOS, PELOS, PODERES, poderesDe, TODO_TRAMA, TOPETES,
  type Avatar, type Novelo, type OficioId,
} from '../data/novelos';

const ETAPAS = ['Essencial', 'Aparência', 'Quem é', 'Poderes', 'Onde e quanto', 'Pronto'] as const;
const NIVEL_TXT = ['só lê', 'muda com prévia e desfazer', 'pede a sua confirmação'] as const;
const FUNCOES = ['Cuidar do meu pipe de vendas e cobrar o que falta', 'Organizar o quadro e resumir o que mudou na semana', 'Pesquisar concorrentes e trazer em cards com a fonte', 'Planejar as tarefas do projeto de código'];

const FORMATOS: Pick<Avatar, 'bicho' | 'forma' | 'textura'>[] = [
  { bicho: 'novelo', forma: 'bola', textura: 'pelucia' }, { bicho: 'novelo', forma: 'ovo', textura: 'longo' }, { bicho: 'novelo', forma: 'pera', textura: 'cacheado' }, { bicho: 'novelo', forma: 'almofada', textura: 'pelucia' },
  { bicho: 'gato', forma: 'ovo', textura: 'longo' }, { bicho: 'gato', forma: 'bola', textura: 'pelucia' }, { bicho: 'gato', forma: 'almofada', textura: 'cacheado' },
  { bicho: 'urso', forma: 'bola', textura: 'cacheado' }, { bicho: 'urso', forma: 'pera', textura: 'pelucia' }, { bicho: 'urso', forma: 'ovo', textura: 'longo' },
  { bicho: 'pato', forma: 'ovo', textura: 'pelucia' }, { bicho: 'pato', forma: 'bola', textura: 'longo' },
];
const sorteio = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
export const avatarSorteado = (): Avatar => normAvatar({ pelo: sorteio(PELOS), comprimento: sorteio([1, 2, 3]), olhos: sorteio(OLHOS), acessorio: 'nenhum', topete: sorteio(TOPETES), bochecha: Math.random() > 0.4, bicho: sorteio(BICHOS), forma: sorteio(FORMAS), textura: sorteio(TEXTURAS), sobrancelha: sorteio(SOBRANCELHAS), barriga: Math.random() > 0.5 });

/** Modelo pronto: o contrato do ofício com os poderes dele (sem criar espaços até a pessoa ligar). */
function doModelo(of: OficioId, id: string, por?: string): Novelo {
  const n = contratar(of, id, Date.now(), por);
  // 0.40.1 (QA): o novelo do modelo nasce com a descrição do modelo como função (antes ficava vazia)
  return aplicarPoderes({ ...n, funcao: n.funcao || oficio(of)?.faz }, poderesDe(n).filter((p) => p !== 'espacos'));
}

export function CriarNovelo({ inicial, onClose, onSave }: { inicial: Novelo | { modelo?: OficioId; id: string }; onClose: () => void; onSave: (n: Novelo) => void }) {
  const editando = 'avatar' in inicial;
  const me = useTrama((s) => s.people[s.me]?.name ?? s.me);
  const spaces = useTrama((s) => s.spaces);
  const todos = useTrama((s) => s.novelos);
  const reduce = useReducedMotion();
  const [n, setN] = useState<Novelo>(() => (editando ? (inicial as Novelo) : (inicial as { modelo?: OficioId }).modelo ? doModelo((inicial as { modelo: OficioId }).modelo, inicial.id, me) : aplicarPoderes({ ...criarDoZero(inicial.id, Date.now(), me), avatar: avatarSorteado(), nome: '' }, ['construir', 'editar'])));
  const [etapa, setEtapa] = useState(0);
  const [longe, setLonge] = useState(ETAPAS.length - 1);
  const set = (p: Partial<Novelo>) => setN((x) => ({ ...x, ...p }));
  const ir = (e: number) => { setEtapa(e); setLonge((l) => Math.max(l, e)); };
  const on = useMemo(() => new Set(poderesDe(n)), [n]);
  const guia = useMemo(() => guiaDe(n), [n]);
  const alcance = n.espacos.includes(TODO_TRAMA) ? 'tudo' : n.espacos.length ? 'escolhidos' : 'chamado';
  const nomeOk = n.nome.trim().length > 0;
  const outros = todos.filter((x) => x.id !== n.id);
  const ajudantes = outros.filter((x) => !soLeitura(x.oficio));
  const fiscais = outros.filter((x) => x.oficio === 'fiscal');
  const equipe = n.equipe ?? [];
  const marcarEquipe = (id: string, liga: boolean) => set({ equipe: liga ? [...equipe, id].slice(0, 8) : equipe.filter((x) => x !== id) });
  const titulo = editando ? `Personalizar ${n.nome}` : `Criar um ${MARCA_BOT.um}`;
  // 0.41: contratar novo respeita o plano (quantos novelos; Plantonista só no Pro). Personalizar não trava.
  const [limite] = useState(() => (editando ? null : motivoLimite('novelo') ?? (n.oficio === 'plantonista' ? motivoLimite('plantonista') : null)));
  const salvar = () => {
    if (!editando && (!pedirVaga('novelo') || (n.oficio === 'plantonista' && !pedirVaga('plantonista')))) return;
    onSave({ ...n, nome: n.nome.trim() || `${MARCA_BOT.Um} sem nome` });
  };
  const trocar = (id: string, liga: boolean) => setN((x) => aplicarPoderes(x, [...poderesDe(x).filter((p) => p !== id), ...(liga ? [id] : [])]));

  if (limite) return (
    <motion.div className="nv-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="nv-jan nv-lim" role="dialog" aria-modal="true" aria-label={titulo} initial={{ scale: 0.97, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.98, opacity: 0 }}
        onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <LimitePlano motivo={limite} recurso={n.oficio === 'plantonista' && !/novelos/.test(limite) ? 'plantonista' : 'novelo'} onClose={onClose} />
      </motion.div>
    </motion.div>
  );

  return (
    <motion.div className="nv-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="nv-jan nv-cri" role="dialog" aria-modal="true" aria-label={titulo} initial={{ scale: 0.97, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.98, opacity: 0 }}
        onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <header className="nv-jan-hd">
          <h3>{titulo}</h3>
          <button className="btn s ghost" onClick={onClose} aria-label="Fechar"><Icon name="x" size={14} /></button>
        </header>
        <ol className="nv-etapas" aria-label="Passos">
          {ETAPAS.map((t, i) => (
            <li key={t}><button type="button" className={i === etapa ? 'on' : i <= longe ? 'feito' : ''} disabled={i > longe} aria-current={i === etapa ? 'step' : undefined} onClick={() => ir(i)}>
              <i>{i + 1}</i>{t}
            </button></li>))}
        </ol>

        <div className="nv-cri-corpo">
          <motion.div key={etapa} initial={reduce ? false : { opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18 }} className="nv-cri-etapa">
            {etapa === 0 && (
              <div className="nv-rapido">
                <NoveloAvatar a={n.avatar} tam={190} humor="parado" titulo={n.nome || MARCA_BOT.Um} />
                <div className="nv-cores centro" role="group" aria-label="Cor do pelo">
                  {PELOS.map((c) => <button key={c} type="button" className={`nv-cor${n.avatar.pelo === c ? ' on' : ''}`} aria-pressed={n.avatar.pelo === c} aria-label={PELO_COR[c].nome} title={PELO_COR[c].nome} onClick={() => set({ avatar: { ...n.avatar, pelo: c } })}><i style={{ background: PELO_COR[c].hex }} /></button>)}
                </div>
                <div className="nv-formatos" role="group" aria-label="Formato">
                  {FORMATOS.map((f, i) => {
                    const on = n.avatar.bicho === f.bicho && n.avatar.forma === f.forma && n.avatar.textura === f.textura;
                    return <button key={i} type="button" className={on ? 'on' : ''} aria-pressed={on} aria-label={`Formato ${i + 1}`} onClick={() => set({ avatar: { ...n.avatar, ...f } })}><NoveloAvatar a={{ ...n.avatar, ...f, acessorio: 'nenhum' }} tam={44} quieto /></button>;
                  })}
                </div>
                <div className="nv-contrato nv-rapido-campos">
                  <label className="nv-campo"><span>Nome <b className="nv-obrig">*</b></span><input value={n.nome} maxLength={40} placeholder={`Novo ${MARCA_BOT.um}`} onChange={(e) => set({ nome: e.target.value })} /></label>
                  <label className="nv-campo"><span>Em que este {MARCA_BOT.um} deve ajudar?</span>
                    <textarea rows={2} maxLength={400} placeholder="Cuidar do pipe de vendas, organizar o quadro ou pesquisar e trazer em cards." value={n.funcao ?? ''} onChange={(e) => set({ funcao: e.target.value })} />
                  </label>
                  <label className="nv-campo nv-linha"><span>Motor</span>
                    <span className="nv-motor-sel"><MotorLogo a={n.motor === 'auto' ? 'claude' : n.motor} size={14} />
                      <select value={n.motor} aria-label="Motor" onChange={(e) => { const motor = e.target.value as Novelo['motor']; set({ motor, modelo: ajustarAoMotor(n.modelo, motor) }); }}>{MOTORES.map((m) => <option key={m} value={m}>{MOTOR_TXT[m]}</option>)}</select>
                    </span>
                  </label>
                  <label className="nv-campo nv-linha"><span>Modelo</span>
                    <EscolhaModelo key={n.motor} compacto motor={n.motor} valor={n.modelo} onChange={(m) => set({ modelo: m })} />
                  </label>
                  <button type="button" className="btn p nv-criar" disabled={!nomeOk} onClick={salvar}>{editando ? 'Salvar' : `Criar ${MARCA_BOT.um}`}</button>
                  <div className="nv-rapido-mais">
                    <button type="button" className="nv-sug" onClick={() => ir(1)}><Icon name="palette" size={12} />Aparência completa</button>
                    <button type="button" className="nv-sug" onClick={() => ir(3)}><Icon name="lock" size={12} />Poderes: {guia.nomeNivel}</button>
                    <button type="button" className="nv-sug" onClick={() => ir(4)}><Icon name="grid" size={12} />Onde e quanto</button>
                  </div>
                </div>
                {!editando && <div className="nv-modelos-fila">
                  <small className="t3">Ou comece por uma sugestão</small>
                  <div>{OFICIOS.filter((o) => o.id !== 'proprio' && o.pronto).map((o) => (
                    <button key={o.id} type="button" className="nv-cri-modelo" aria-label={`Sugestão ${o.nome}`} onClick={() => setN({ ...doModelo(o.id, n.id, me), nome: n.nome.trim() || `${MARCA_BOT.Um} ${o.nome}`, funcao: o.faz })}>
                      <NoveloAvatar a={o.avatar} tam={36} quieto /><span><b>{o.nome}</b></span>
                    </button>
                  ))}</div>
                </div>}
              </div>
            )}

            {etapa === 1 && <>
              <div className="nv-cri-acao"><button type="button" className="btn s" onClick={() => set({ avatar: avatarSorteado() })}><Icon name="reload" size={13} />Sortear aparência</button></div>
              <EditorAvatar a={n.avatar} onChange={(avatar) => set({ avatar })} />
            </>}

            {etapa === 2 && (
              <div className="nv-cri-quem">
                <NoveloAvatar a={n.avatar} tam={120} humor="feliz" titulo={n.nome || MARCA_BOT.Um} />
                <div className="nv-contrato">
                  <label className="nv-campo"><span>Nome</span><input autoFocus value={n.nome} maxLength={40} placeholder="Ex.: Zé do Pipe" onChange={(e) => set({ nome: e.target.value })} /></label>
                  <label className="nv-campo"><span>Para que ele serve?</span>
                    <textarea rows={3} maxLength={400} placeholder="Ex.: Cuidar do meu pipe de vendas e cobrar o que falta em cada card." value={n.funcao ?? ''} onChange={(e) => set({ funcao: e.target.value })} />
                  </label>
                  <div className="nv-sugs">{FUNCOES.map((f) => <button key={f} type="button" className="nv-sug" onClick={() => set({ funcao: f })}>{f}</button>)}</div>
                  <label className="nv-campo"><span>Jeito da casa (opcional)</span><textarea rows={3} maxLength={1200} placeholder="Ex.: Sempre escreva valores em reais. Nunca mova card sem responsável." value={n.jeito ?? ''} onChange={(e) => set({ jeito: e.target.value })} /></label>
                </div>
              </div>
            )}

            {etapa === 3 && (
              <div className="nv-cri-poderes">
                <div className="nv-poderes" role="group" aria-label="Poderes">
                  {PODERES.map((p) => {
                    const ligado = on.has(p.id);
                    return (
                      <label key={p.id} className={`nv-poder n${p.nivel}${ligado ? ' on' : ''}${p.fixo ? ' fixo' : ''}`}>
                        <input type="checkbox" checked={ligado} disabled={p.fixo || (soLeitura(n.oficio) && p.nivel > 0)} onChange={(e) => trocar(p.id, e.target.checked)} />
                        <span className="nv-poder-ic"><Icon name={p.icone as IconName} size={16} /></span>
                        <span className="nv-poder-txt">
                          <b>{p.nome}{p.fixo && <small> · sempre</small>}</b>
                          <span>{p.faz}</span>
                          <small className="nv-poder-ex">“{p.exemplos[0]}”</small>
                          <small className="nv-poder-seg"><Icon name="lock" size={11} />{p.seguranca}</small>
                        </span>
                        <span className={`nv-nivel n${p.nivel}`}>{NIVEL_TXT[p.nivel]}</span>
                      </label>
                    );
                  })}
                </div>
                <GuiaNovelo n={n} guia={guia} />
              </div>
            )}

            {etapa === 4 && (
              <div className="nv-contrato">
                <fieldset className="nv-campo"><legend>Onde pode trabalhar</legend>
                  <div className="nv-seg" role="radiogroup">
                    <button type="button" role="radio" aria-checked={alcance === 'chamado'} className={alcance === 'chamado' ? 'on' : ''} onClick={() => set({ espacos: [] })}>Onde eu chamar</button>
                    <button type="button" role="radio" aria-checked={alcance === 'escolhidos'} className={alcance === 'escolhidos' ? 'on' : ''} onClick={() => set({ espacos: spaces.slice(0, 1).map((s) => s.id) })}>Espaços escolhidos</button>
                    <button type="button" role="radio" aria-checked={alcance === 'tudo'} className={alcance === 'tudo' ? 'on' : ''} onClick={() => set({ espacos: [TODO_TRAMA] })}>Todo o trama</button>
                  </div>
                  {alcance === 'escolhidos' && <div className="nv-esps">{spaces.map((s) => <label key={s.id} className="pp-chave"><input type="checkbox" checked={n.espacos.includes(s.id)} onChange={(e) => set({ espacos: e.target.checked ? [...n.espacos, s.id] : n.espacos.filter((x) => x !== s.id) })} /><span>{s.name}</span></label>)}</div>}
                  <small className="t3">Vale também para os workspaces das etapas, pipes e CRM desses espaços.{alcance === 'tudo' ? ' Com todo o trama, ele pode propor espaços novos (se você ligou esse poder), sempre com a sua confirmação.' : ''}</small>
                </fieldset>
                <fieldset className="nv-campo"><legend>Qual IA move ele</legend>
                  <div className="nv-motor-esc" role="radiogroup">
                    {MOTORES.map((m) => <button key={m} type="button" role="radio" aria-checked={n.motor === m} className={n.motor === m ? 'on' : ''} onClick={() => set({ motor: m, modelo: ajustarAoMotor(n.modelo, m) })}>
                      {m === 'auto' ? <Icon name="spark" size={14} /> : <MotorLogo a={m} size={14} />}<span>{MOTOR_TXT[m]}</span></button>)}
                  </div>
                  <small className="t3">No automático, ele usa a assinatura que já está logada no computador (Claude Code, Codex ou Gemini CLI) e só cai para a chave de API se nenhuma estiver.</small>
                </fieldset>
                <fieldset className="nv-campo"><legend>Modelo</legend>
                  <EscolhaModelo key={n.motor} motor={n.motor} valor={n.modelo} onChange={(m) => set({ modelo: m })} />
                </fieldset>
                {!soLeitura(n.oficio) && <fieldset className="nv-campo"><legend>Equipe (pode passar partes do trabalho)</legend>
                  {ajudantes.length ? <div className="nv-esps nv-equipe-esc">{ajudantes.map((o) => {
                    const on = equipe.includes(o.id);
                    return <label key={o.id} className="pp-chave"><input type="checkbox" checked={on} disabled={!on && equipe.length >= 8} onChange={(e) => marcarEquipe(o.id, e.target.checked)} />
                      <NoveloAvatar a={o.avatar} tam={24} quieto /><span>{o.nome}</span></label>;
                  })}</div> : <small className="t3">Crie outros {MARCA_BOT.uns} (que não sejam Fiscal) para montar uma equipe.</small>}
                  <small className="t3">O ajudante só faz o que os dois podem, no mesmo espaço, com o orçamento que sobrar. Tudo cai na mesma revisão.</small>
                </fieldset>}
                {!soLeitura(n.oficio) && <label className="nv-campo"><span>Revisor (Fiscal confere antes de você)</span>
                  <select value={n.revisor ?? ''} onChange={(e) => set({ revisor: e.target.value || undefined })} aria-label="Revisor">
                    <option value="">Sem revisor</option>
                    {fiscais.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                  </select>
                  <small className="t3">{fiscais.length ? 'O parecer do Fiscal aparece no card. Quem aprova é sempre você.' : `Crie um ${MARCA_BOT.um} Fiscal para ter revisor.`}</small>
                </label>}
                <label className="nv-campo"><span>Orçamento por trabalho: <b>{n.maxPassos} passos</b></span>
                  <input type="range" min={PASSOS.min} max={PASSOS.max} value={n.maxPassos} onChange={(e) => set({ maxPassos: Number(e.target.value) })} aria-label="Passos por trabalho" />
                  <small className="t3">Quando o orçamento acaba, ele para e conta o que fez.</small>
                </label>
              </div>
            )}

            {etapa === 5 && (
              <div className="nv-cri-pronto">
                <div className="nv-cri-retrato">
                  <NoveloAvatar a={n.avatar} tam={150} humor="feliz" titulo={n.nome} />
                  <b>{n.nome.trim() || `${MARCA_BOT.Um} sem nome`}</b>
                  <span className="t3">{n.funcao || 'Sem função escrita: ele faz o que você pedir no card.'}</span>
                  <span className="nv-motor-mini"><MotorLogo a={n.motor === 'auto' ? 'claude' : n.motor} size={13} />{MOTOR_TXT[n.motor]} · {nomeDoModelo(n.modelo)}</span>
                  <span className="t3">{alcance === 'tudo' ? 'Todo o trama' : alcance === 'escolhidos' ? `${n.espacos.length} espaços liberados` : 'Trabalha onde for chamado'} · até {n.maxPassos} passos</span>
                  {(equipe.length > 0 || n.revisor) && <span className="t3">{equipe.length ? `Equipe: ${equipe.map((id) => outros.find((x) => x.id === id)?.nome).filter(Boolean).join(', ')}` : ''}{equipe.length && n.revisor ? ' · ' : ''}{n.revisor ? `Revisor: ${fiscais.find((x) => x.id === n.revisor)?.nome ?? '–'}` : ''}</span>}
                </div>
                <GuiaNovelo n={n} guia={guia} />
              </div>
            )}
          </motion.div>
        </div>

        <footer className="nv-jan-pe">
          {etapa > 0 && <button className="btn s" onClick={() => ir(etapa - 1)}>Voltar</button>}
          <span style={{ flex: 1 }} />
          {etapa === 2 && !nomeOk && <small className="t3">Dê um nome para continuar.</small>}
          {etapa > 0 && etapa < ETAPAS.length - 1 && <button className="btn s" disabled={!nomeOk} onClick={salvar}>{editando ? 'Salvar' : `Criar ${MARCA_BOT.um}`}</button>}
          {etapa > 0 && etapa < ETAPAS.length - 1 && <button className="btn p s" disabled={etapa === 2 && !nomeOk} onClick={() => ir(etapa + 1)}>Continuar</button>}
          {etapa === ETAPAS.length - 1 && <button className="btn p s" disabled={!nomeOk} onClick={salvar}>{editando ? 'Salvar' : `Criar ${MARCA_BOT.um}`}</button>}
        </footer>
      </motion.div>
    </motion.div>
  );
}

/** O guia: em linguagem simples, o que o novelo faz sozinho, o que pede antes e o que nunca faz. */
export function GuiaNovelo({ n, guia }: { n: Novelo; guia: ReturnType<typeof guiaDe> }) {
  return (
    <aside className="nv-guia" aria-label={`Guia de ${n.nome || MARCA_BOT.um}`}>
      <header>
        <small className="t3">Nível de poder</small>
        <b>{guia.nomeNivel}</b>
        <div className="nv-medidor" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i <= guia.nivel ? 'on' : ''} />)}</div>
      </header>
      <section><h4><Icon name="ok" size={13} />Faz sozinho, com prévia e desfazer</h4><ul>{guia.pode.map((x) => <li key={x}>{x}</li>)}</ul></section>
      {guia.pede.length > 0 && <section className="pede"><h4><Icon name="alert" size={13} />Pede a sua confirmação</h4><ul>{guia.pede.map((x) => <li key={x}>{x}</li>)}</ul></section>}
      <section className="nunca"><h4><Icon name="lock" size={13} />Nunca faz</h4><ul>{guia.nunca.map((x) => <li key={x}>{x}</li>)}</ul></section>
    </aside>
  );
}
