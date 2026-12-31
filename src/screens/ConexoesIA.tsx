/**
 * Conexões da IA (0.49): as ferramentas de fora que a IA usa pelo caminho oficial do fabricante. Fica em Integrações, na segunda aba.
 * Cada cartão abre a janela da conexão (LigarConexao): o que ela lê, o que muda, o nível e quem usa.
 */
import { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Icon } from '../components/ui';
import { Titulo } from '../components/Titulo';
import { LogoConexao } from '../components/LogoConexao';
import { SeloPlano } from '../components/plano';
import { LigarConexao, NovaConexao } from '../components/LigarConexao';
import { CONEXOES, ehDev, gruposDe, seloCx, type Conexao } from '../data/conexoes';
import { cxReal, ouvirConexoes, useConexoes } from '../data/conexoesStore';
import { temAcesso, useAssinatura } from '../data/planos';
import '../styles/conexoes-ia.css';

function Cartao({ c, abrir }: { c: Conexao; abrir: () => void }) {
  const e = useConexoes((s) => s.e), travada = useAssinatura((s) => ehDev(c) && !temAcesso('dev', s)), s = seloCx(c, e), l = e.ligadas[c.id];
  return (
    <button type="button" className={`cx-card fi-toca${l ? ' on' : ''}${c.jeitos.length ? '' : ' nao'}`} data-cx={c.id} onClick={abrir}>
      <span className="cx-ic"><LogoConexao id={c.id} /></span>
      <span className="cx-tx"><b>{c.nome}</b>{travada && !l ? <SeloPlano recurso="dev" /> : <small className={`cx-selo ${s.tom}`}>{s.tom === 'ok' && <i />}{s.texto}</small>}</span>
    </button>
  );
}

export function ConexoesIA({ q, sair }: { q: string; sair: () => void }) {
  const e = useConexoes((s) => s.e), [qual, setQual] = useState<Conexao | null>(null), [nova, setNova] = useState(false), grupos = gruposDe(q, e), n = Object.keys(e.ligadas).length;
  useEffect(ouvirConexoes, []);
  // Esc fecha primeiro a janela de cima. A tela inteira espera (Integrar.tsx)
  const aberta = !!qual || nova;
  useEffect(() => { if (!aberta) return; const k = (x: KeyboardEvent) => { if (x.key === 'Escape') { x.stopPropagation(); setQual(null); setNova(false); } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); }, [aberta]);
  return (
    <>
      <div className="itg-list cx-lista">
        {!cxReal && <div className="itg-note"><Icon name="lock" size={15} />Isto é um exemplo. As conexões ligam de verdade no app para computador.</div>}
        <p className="cx-frase">{n ? `${n} de ${CONEXOES.length + e.proprias.length} ligadas.` : 'Ligue uma vez, e o chat e a Frota usam.'} A chave fica no cofre deste computador e nunca vai para o agente.</p>
        {grupos.map((g) => (
          <section key={g.id} aria-label={g.nome}>
            <Titulo n={3} icone={g.icone} className="itg-g">{g.nome}</Titulo>
            <div className="cx-grade">{g.itens.map((c) => <Cartao key={c.id} c={c} abrir={() => setQual(c)} />)}</div>
          </section>
        ))}
        {!grupos.length && <div className="itg-note">Nada com esse nome no catálogo. Se a ferramenta tem um servidor MCP, traga pelo endereço dela.</div>}
        <button type="button" className="cx-nova" onClick={() => setNova(true)}><Icon name="plus" size={16} /><span><b>Trazer outra pelo endereço</b><small>Qualquer servidor MCP que comece com https.</small></span></button>
      </div>
      <AnimatePresence>
        {qual && <LigarConexao key={qual.id} c={qual} fechar={() => setQual(null)} sair={sair} />}
        {nova && <NovaConexao key="nova" fechar={() => setNova(false)} pronta={(c) => { setNova(false); setQual(c); }} />}
      </AnimatePresence>
    </>
  );
}
