/** A janela de uma conexão da IA: o que ela lê e muda, por onde entra, o nível que a pessoa escolhe uma vez e quem usa. */
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { desktop } from '../platform';
import { BOTAO_CX, DEU_CX, JEITO_CX, NIVEIS_CX, contaCx, ehDev, haQuanto, type Conexao, type JeitoCx, type NivelCx, type UsoCx } from '../data/conexoes';
import { cxReal, noExemplo, useConexoes } from '../data/conexoesStore';
import { comPlano } from '../data/planos';
import { fraseDoErro } from '../data/voz';
import { live } from '../ai/live';
import { LogoConexao } from './LogoConexao';
import { BrandLogo } from './Brand';
import { BotaoCarregando } from './plano';
import { Rotulo } from './Titulo';
import { Icon } from './ui';
import { abrirLink } from './NavDentro';
import { useQuieto } from './useQuieto';
import '../styles/integrar.css';
import '../styles/conexoes-ia.css';

type Aviso = { texto: string; tom?: 'ok' | 'erro' } | null;
const PASSO = { abrindo: 'Falando com o servidor', esperando: 'Termine a entrada no seu navegador. Esta janela muda sozinha.', conferindo: 'Fazendo uma leitura de verdade para conferir' };

function Janela({ rotulo, fechar, children }: { rotulo: string; fechar: () => void; children: React.ReactNode }) {
  const quieto = useQuieto();
  return (
    <motion.div className="itg-pback" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <motion.div className="itg-permit cx-jan" role="dialog" aria-label={rotulo} initial={quieto ? false : { opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.96, transition: { duration: quieto ? 0 : 0.14 } }} transition={quieto ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 28 }}>{children}</motion.div>
    </motion.div>
  );
}
const Lista = ({ l, tom, icone }: { l: string[]; tom: 'sim' | 'nao' | 'muda'; icone: 'ok' | 'pen' | 'alert' }) => <ul className={`itg-pl ${tom}`}>{l.map((x) => <li key={x}><i><Icon name={icone} size={11} /></i>{x}</li>)}</ul>;
/** Os três níveis. O de agora fica marcado, e a frase embaixo diz o que ele faz. */
function Nivel({ v, mudar, parado }: { v: NivelCx; mudar: (n: NivelCx) => void; parado?: boolean }) {
  return (
    <fieldset className="cx-nivel" disabled={parado}><Rotulo como="legend" icone="lock">O que a IA pode fazer</Rotulo>
      {NIVEIS_CX.map((n) => <label key={n.id} className={v === n.id ? 'on' : ''}><input type="radio" name="cx-nivel" checked={v === n.id} onChange={() => mudar(n.id)} /><span><b>{n.nome}</b><small>{n.dica}</small></span></label>)}
    </fieldset>
  );
}

export function LigarConexao({ c, fechar, sair }: { c: Conexao; fechar: () => void; /** Vai para outra tela do app. */ sair: () => void }) {
  const l = useConexoes((s) => s.e.ligadas[c.id]), passo = useConexoes((s) => s.e.ligando[c.id]), api = desktop?.conexoes;
  const [jeito, setJeito] = useState<JeitoCx | undefined>(l && c.jeitos.includes(l.jeito) ? l.jeito : c.jeitos[0]), [nivel, setNivel] = useState<NivelCx>(l?.nivel ?? 'ler'), [chave, setChave] = useState(''), [endereco, setEndereco] = useState(''), [opcao, setOpcao] = useState(0);
  const [indo, setIndo] = useState(false), [aviso, setAviso] = useState<Aviso>(null), [usos, setUsos] = useState<UsoCx[]>([]), [trocar, setTrocar] = useState(false), [desligar, setDesligar] = useState(false);
  const entrar = !l || l.estado === 'entrar' || trocar, pronto = !!jeito && (jeito !== 'chave' || !!chave.trim()) && (!c.seuEndereco || c.seuEndereco.opcional || !!endereco.trim());
  useEffect(() => { if (l && api) void api.usos(c.id).then(setUsos).catch(() => {}); }, [l, api, c.id]);
  const faz = async (f: () => Promise<Aviso | void>) => { setAviso(null); setIndo(true); try { const a = await f(); if (a) setAviso(a); } catch (e) { setAviso({ texto: fraseDoErro(e), tom: 'erro' }); } setIndo(false); };
  const ligar = () => void faz(async () => {
    const r = await api!.ligar(c.id, { jeito: jeito!, nivel, ...(jeito === 'chave' && { chave: chave.trim() }), ...(endereco.trim() && { endereco: endereco.trim() }), ...(c.opcoes && { opcao }) }); setChave('');
    if (r.ok) { setTrocar(false); return { tom: 'ok', texto: `Ligada, e respondeu. ${r.ferramentas ? `Encontrei ${contaCx(r.ferramentas)}.` : ''}` }; }
    return r.cancelado ? { texto: 'Cancelado. Nada foi ligado.' } : { tom: 'erro', texto: r.erro ?? 'Não deu certo. Tente de novo.' };
  });
  const conectar = () => { if (indo || !pronto) return; if (ehDev(c)) comPlano('dev', ligar); else ligar(); };
  /** Ligada, o nível vale na hora. Quem confirma "sem perguntar" é a janela protegida do app. */
  const mudarNivel = (n: NivelCx) => { if (entrar) { setNivel(n); return; } if (!cxReal) { setNivel(n); noExemplo(c.id, { nivel: n }); return; } void faz(async () => { const r = await api!.nivel(c.id, n); if (!r.ok) return { tom: 'erro', texto: r.erro ?? 'Não deu certo.' }; if (r.entrar) { setNivel(n); setTrocar(true); return { texto: `A entrada de agora só dá para ler. Entre de novo para usar "${NIVEIS_CX.find((x) => x.id === n)!.nome}".` }; } setNivel(r.nivel ?? l!.nivel); }); };
  const usa = (onde: 'chat' | 'frota', sim: boolean) => { if (!cxReal) { noExemplo(c.id, { usa: { ...l!.usa, [onde]: sim } }); return; } void api!.usa(c.id, onde, sim).catch((e) => setAviso({ texto: fraseDoErro(e), tom: 'erro' })); };
  const naoLiga = !c.jeitos.length;
  return (
    <Janela rotulo={`Conexão ${c.nome}`} fechar={fechar}>
      <div className={`itg-par${l && !entrar ? ' on' : ''}`}><span className="itg-logo"><LogoConexao id={c.id} size={36} /></span><span className="cx-elo" aria-hidden /><BrandLogo size={60} /></div>
      <div className={`itg-tit${l?.estado === 'ligada' ? ' ok' : ''}`}><h3>{l?.estado === 'ligada' && <Icon name="ok" size={16} />}{l ? (l.estado === 'entrar' ? `${c.nome} pede que você entre de novo` : `${c.nome} está ligada`) : naoLiga ? `${c.nome} ainda não liga aqui` : `Ligar ${c.nome} à IA`}</h3>
        {l?.estado === 'ligada' && <small>{l.provou ? 'Testada com uma leitura de verdade. ' : ''}{contaCx(l.ferramentas)}{l.endereco ? `, em ${l.endereco}` : ''}</small>}</div>
      {naoLiga ? <div className="itg-msg">{c.porque}</div> : <>
        {(!l || trocar) && <div className="itg-perm">
          {!!c.le?.length && <><Rotulo icone="search">Lê</Rotulo><Lista l={c.le} tom="sim" icone="ok" /></>}
          {!!c.muda?.length && <><Rotulo icone="pen">Muda, se você deixar</Rotulo><Lista l={c.muda} tom="muda" icone="pen" /></>}
          {!!c.grave?.length && <><Rotulo icone="alert">Sempre pergunta antes</Rotulo><Lista l={c.grave} tom="nao" icone="alert" /></>}
        </div>}
        {(c.muda?.length || c.grave?.length || c.minha) ? <Nivel v={nivel} mudar={mudarNivel} parado={indo} /> : null}
        {l && !trocar && <div className="cx-usa"><Rotulo icone="users">Quem usa</Rotulo>{([['chat', 'Chat'], ['frota', 'Frota']] as const).map(([k, t]) => <label key={k}><input type="checkbox" checked={l.usa[k]} onChange={(e) => usa(k, e.target.checked)} />{t}</label>)}</div>}
        {entrar && <div className="itg-key cx-key">
          {c.jeitos.length > 1 && <div className="seg" role="group" aria-label="Por onde entrar">{c.jeitos.map((j) => <button key={j} type="button" className={j === jeito ? 'on' : ''} aria-pressed={j === jeito} onClick={() => setJeito(j)}>{JEITO_CX[j]}</button>)}</div>}
          {c.seuEndereco && <label><span>{c.seuEndereco.nome}{c.seuEndereco.opcional ? ' (só se for próprio)' : ''}</span><input className="field" value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder={c.seuEndereco.exemplo} spellCheck={false} /></label>}
          {c.opcoes && <label><span>{c.opcoes.nome}</span><select className="field" value={opcao} onChange={(e) => setOpcao(Number(e.target.value))}>{c.opcoes.lista.map(([t], i) => <option key={t} value={i}>{t}</option>)}</select></label>}
          {jeito === 'chave' && <>
            {!!c.chave?.passos?.length && <ol className="cx-passos">{c.chave.passos.map((p) => <li key={p}>{p}</li>)}</ol>}
            {c.chave?.onde && <button type="button" className="itg-lk" onClick={() => { sair(); abrirLink(c.chave!.onde!); }}>Abrir a página da chave</button>}
            <label><span>{c.chave?.nome ?? 'Chave de acesso'}</span><input className="field" type="password" autoComplete="off" value={chave} onChange={(e) => setChave(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && cxReal) conectar(); }} /></label></>}
          {jeito === 'conta' && !passo && <p className="cx-dica">A página oficial abre no navegador que você já usa. O trama não vê a sua senha.</p>}
          {jeito === 'programa' && c.programa && <p className="cx-dica">Usa o programa oficial de {c.programa.de}. Você vê o comando inteiro antes de ele abrir.</p>}
        </div>}
        {c.aviso && entrar && <div className="itg-msg">{c.aviso}</div>}{c.incerto && entrar && jeito === 'conta' && <div className="itg-msg">{c.nome} só aceita programas que já aprovou. Pode recusar o trama por enquanto.</div>}
        {!!usos.length && !entrar && <details className="cx-usos"><summary>Últimos usos</summary><ul>{usos.slice(0, 8).map((u, i) => <li key={i}><b>{u.ferramenta}</b><span>{u.quem}</span><small className={u.deu}>{DEU_CX[u.deu]}, {haQuanto(u.quando)}</small></li>)}</ul></details>}
      </>}
      {passo && <div className="itg-msg cx-anda" role="status"><i />{PASSO[passo]}</div>}
      {aviso && !passo && <div className={`itg-msg ${aviso.tom ?? ''}`} role="status">{aviso.texto}</div>}
      <div className="itg-pa">
        {l && cxReal && !desligar && !passo && <button className="btn g" disabled={indo} onClick={() => setDesligar(true)}>Desligar</button>}
        {desligar && <><span className="cx-certeza">Desligar e apagar o acesso?</span><button className="btn d" onClick={() => void faz(async () => { await api!.tirar(c.id); fechar(); })}>Desligar</button><button className="btn" onClick={() => setDesligar(false)}>Manter</button></>}
        <span style={{ flex: 1 }} />
        {!desligar && <>
          {passo ? <button className="btn" onClick={() => void api?.cancelar(c.id)}>Cancelar</button> : <button className="btn" onClick={trocar ? () => { setTrocar(false); setNivel(l!.nivel); setAviso(null); } : fechar}>{trocar ? 'Voltar' : l && !entrar ? 'Pronto' : 'Fechar'}</button>}
          {naoLiga ? c.docs && <button className="btn" onClick={() => { sair(); abrirLink(c.docs!); }}>Ver a documentação</button>
            : l && !entrar ? <><button className="btn" disabled={indo} onClick={() => { setNivel(l.nivel); if (!cxReal) return; void faz(async () => { const r = await api!.testar(c.id); return r.ok ? { tom: 'ok', texto: `Funciona. ${r.ferramentas ? contaCx(r.ferramentas) : ''}` } : { tom: 'erro', texto: r.erro ?? 'Não respondeu.' }; }); }}>Testar</button><button className="btn p" onClick={() => { sair(); live.navigate?.('/frota'); }}>Usar na Frota</button></>
            : cxReal ? <BotaoCarregando carregando={indo || !!passo} disabled={!pronto} onClick={conectar}>{BOTAO_CX[jeito!]}</BotaoCarregando> : null}
        </>}
      </div>
    </Janela>
  );
}

/** Um servidor MCP de fora do catálogo: nome e endereço. Depois ele abre a mesma janela das outras. */
export function NovaConexao({ fechar, pronta }: { fechar: () => void; pronta: (c: Conexao) => void }) {
  const [nome, setNome] = useState(''), [endereco, setEndereco] = useState(''), [aviso, setAviso] = useState(''), [indo, setIndo] = useState(false);
  const criar = async () => {
    if (indo || !nome.trim() || !endereco.trim()) return; setIndo(true); setAviso('');
    try { const r = await desktop!.conexoes!.propria({ nome: nome.trim(), endereco: endereco.trim() }); if (r.ok && r.id) { pronta({ id: r.id, nome: nome.trim(), grupo: 'minhas', jeitos: ['conta', 'chave', 'livre'], minha: true, le: ['O que este servidor oferecer'], muda: ['O que ele oferecer, no nível que você escolher'], grave: [] }); return; } setAviso(r.erro ?? 'Não deu certo.'); } catch (e) { setAviso(fraseDoErro(e)); }
    setIndo(false);
  };
  return (
    <Janela rotulo="Trazer outra conexão" fechar={fechar}>
      <div className="itg-tit"><h3><Icon name="plug" size={16} />Trazer pelo endereço</h3><small>Use só servidores em que você confia: a IA vai ler o que eles mandarem.</small></div>
      <div className="itg-key"><label><span>Nome</span><input className="field" autoFocus value={nome} maxLength={40} onChange={(e) => setNome(e.target.value)} placeholder="Estoque da loja" /></label>
        <label><span>Endereço do servidor MCP</span><input className="field" value={endereco} spellCheck={false} onChange={(e) => setEndereco(e.target.value)} placeholder="https://exemplo.com/mcp" onKeyDown={(e) => { if (e.key === 'Enter' && cxReal) void criar(); }} /></label></div>
      {!cxReal && <div className="itg-msg">Isto é um exemplo. As conexões ligam de verdade no app para computador.</div>}
      {aviso && <div className="itg-msg erro" role="status">{aviso}</div>}
      <div className="itg-pa"><span style={{ flex: 1 }} /><button className="btn" onClick={fechar}>Cancelar</button>{cxReal && <BotaoCarregando carregando={indo} disabled={!nome.trim() || !endereco.trim()} onClick={() => void criar()}>Continuar</BotaoCarregando>}</div>
    </Janela>
  );
}
