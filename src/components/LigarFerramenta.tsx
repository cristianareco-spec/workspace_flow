/** Janela "Conectar X ao trama": o que o trama passa a poder fazer, o que nunca faz e o passo para conectar. Usada em toda tela que mostra as ferramentas. */
import { useState } from 'react';
import { motion } from 'motion/react';
import { desktop } from '../platform';
import { live } from '../ai/live';
import type { Ferramenta } from '../data/ferramentas';
import { conferirFerramentas } from '../data/ferramentasStore';
import { comPlano } from '../data/planos';
import { fraseDoErro } from '../data/voz';
import { fioFirme, fioSolto } from '../data/tear';
import { FerramentaIcone } from './FerramentaIcone';
import { BrandLogo } from './Brand';
import { BotaoCarregando } from './plano';
import { Rotulo } from './Titulo';
import { Icon } from './ui';
import { useConversas } from './Conversas';
import { abrirLink } from './NavDentro';
import { useQuieto } from './useQuieto';
import '../styles/integrar.css';

const VERBO = { conta: 'Entrar pela página oficial', conversas: 'Abrir Conversas', ajustes: 'Abrir em Ajustes' } as const;

export function LigarFerramenta({ f, ligada, fechar, sair }: { f: Ferramenta; ligada: boolean; fechar: () => void; /** Vai para outra tela do app: quem abriu esta janela sai da frente. */ sair: () => void }) {
  const [chave, setChave] = useState(''), [endereco, setEndereco] = useState('');
  const [indo, setIndo] = useState(false), [aviso, setAviso] = useState<{ texto: string; tom?: 'ok' | 'erro' } | null>(null);
  const quieto = useQuieto();
  /** A chave só fica guardada se a ferramenta aceitar. Devolve o que ela respondeu ("12 negócios encontrados"). */
  const gravar = async (v: string | null) => {
    const d = desktop!, conferir = v !== null;
    if (f.id === 'notion') return d.notion.setToken(v ?? '', conferir);
    if (f.id === 'github') return d.github.setToken(v ?? '', conferir);
    if (f.id === 'n8n') return d.n8n.setKey(conferir ? endereco.trim() : '', v ?? '', conferir);
    return d.dados.setKey(f.id as 'meta' | 'clickup' | 'hubspot' | 'pipedrive', v === null ? null : { token: v }, conferir);
  };
  const pronto = f.via !== 'chave' || (!!chave.trim() && (!f.endereco || !!endereco.trim()));
  const ligar = async () => {
    if (!pronto || !desktop || indo) return;
    setAviso(null); setIndo(true);
    try {
      if (f.via === 'chave') { const achou = await gravar(chave.trim()); setChave(''); await conferirFerramentas(); setAviso({ texto: `Conectado. ${typeof achou === 'string' ? `${achou}. ` : ''}A chave ficou no cofre deste computador.`, tom: 'ok' }); }
      else if (f.via === 'conta') { await desktop.accounts.connect(f.id); setAviso({ texto: 'A página oficial abriu no navegador do trama. Entre por lá. Esta janela muda sozinha quando a conta entrar.' }); }
      else if (f.via === 'conversas') { sair(); useConversas.getState().toggle(true); }
      else { sair(); live.navigate?.(`/ajustes?secao=${f.secao}`); }
    } catch (e) { setAviso({ texto: fraseDoErro(e), tom: 'erro' }); }
    setIndo(false);
  };
  /** Ligação de um recurso pago passa antes pelo plano. Desligar nunca passa. */
  const conectar = () => { if (f.recurso) comPlano(f.recurso, () => void ligar()); else void ligar(); };
  const desligar = async () => { setIndo(true); try { await gravar(null); await conferirFerramentas(); setAviso({ texto: 'Desconectado. A chave foi apagada do cofre.' }); } catch (e) { setAviso({ texto: fraseDoErro(e), tom: 'erro' }); } setIndo(false); };
  return (
    <motion.div className="itg-pback" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <motion.div className="itg-permit" role="dialog" aria-label={`Conectar ${f.nome} ao trama`}
        initial={quieto ? false : { opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.96, transition: { duration: quieto ? 0 : 0.14 } }} transition={quieto ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 28 }}>
        <div className={`itg-par${ligada ? ' on' : ''}`} style={f.fio ? { '--c': f.fio } as React.CSSProperties : undefined}>
          <span className="itg-logo"><FerramentaIcone f={f.id} size={38} mudo anda={ligada ? 2 : 1} /></span>
          {/* o fio entre os dois: pendurado enquanto falta, esticado quando conecta */}
          <svg width="96" height="60" viewBox="0 0 96 60" aria-hidden><g transform="matrix(0 1 1 0 0 0)">
            <motion.path className="itg-fio" initial={false} animate={{ d: ligada ? fioFirme(30, 0, 96) : fioSolto(30, 0, 52, 0) }} transition={quieto ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 11 }} />
            {ligada && !quieto && <path className="tr-luz uma" pathLength={1} d={fioFirme(30, 0, 96)} />}
          </g></svg>
          <BrandLogo size={60} />
        </div>
        {/* a marca deste título são os dois logos logo acima */}
        <div className={`itg-tit${ligada ? ' ok' : ''}`}><h3>{ligada && <Icon name="ok" size={16} />}{ligada ? `${f.nome} está conectado` : `Conectar ${f.nome} ao trama`}</h3><small>{f.faz}</small></div>
        <div className="itg-perm">
          <Rotulo icone="check">O trama vai poder</Rotulo>
          <ul className="itg-pl sim">{f.pode.map((c) => <li key={c}><i><Icon name="ok" size={11} /></i>{c}</li>)}</ul>
          <Rotulo icone="lock">O trama nunca vai</Rotulo>
          <ul className="itg-pl nao">{f.nunca.map((c) => <li key={c}><i><Icon name="x" size={11} /></i>{c}</li>)}</ul>
        </div>
        {f.via === 'chave' && desktop && (
          <div className="itg-key">
            {f.endereco && <label><span>Endereço do seu n8n</span><input className="field" value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder={f.endereco} spellCheck={false} /></label>}
            <label><span>{f.rotulo}</span>
              <input className="field" type="password" autoComplete="off" value={chave} onChange={(e) => setChave(e.target.value)} placeholder={ligada ? 'Guardada no cofre (cole outra para trocar)' : f.dica} onKeyDown={(e) => { if (e.key === 'Enter') conectar(); }} /></label>
            {f.link && <button type="button" className="itg-lk" onClick={() => void abrirLink(f.link!)}>Onde pegar a chave</button>}
          </div>
        )}
        {!desktop && <div className="itg-msg">Esta é uma demonstração. As conexões funcionam no app para computador.</div>}
        {aviso && <motion.div className={`itg-msg ${aviso.tom ?? ''}`} role="status" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>{aviso.texto}</motion.div>}
        <div className="itg-pa">
          {ligada && f.via === 'chave' && desktop && <button className="btn g" disabled={indo} onClick={() => void desligar()}>Desconectar</button>}
          <span style={{ flex: 1 }} />
          <button className="btn" onClick={fechar}>{aviso?.tom === 'ok' || !desktop ? 'Fechar' : 'Cancelar'}</button>
          {desktop && <BotaoCarregando carregando={indo} disabled={!pronto} onClick={conectar}>{f.via === 'chave' ? (ligada ? 'Trocar a chave' : 'Permitir e conectar') : VERBO[f.via]}</BotaoCarregando>}
        </div>
      </motion.div>
    </motion.div>
  );
}
