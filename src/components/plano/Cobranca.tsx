/** Carregando, pagamento, plano ativado, a janela que junta tudo e o "Meu plano" de Ajustes. */
import { useEffect, useRef, useState } from 'react';
import { PLANOS, abrirPlanos, definirAssinatura, fecharPlano, precoPorMes, useAssinatura, useJanelaPlano, type Assinatura, type PlanoId } from '../../data/planos';
import { abrirPreparo } from '../../data/preparoStore';
import { fraseDoErro } from '../../data/voz';
import { Estado, Ponto, TextoAnimado } from '../MarcaMotion';
import { Icon } from '../ui';
import { ConteudoBloqueio } from './Bloqueio';
import { PlanoDev } from './PlanoDev';
import { LogoDev } from '../LogoDev';
import { EscolherPlano } from './Planos';
import { Emblema, Guarda, IconePlano, Tecendo, type EstadoCadeado } from './desenhos';

/** Carregamento com o fio sendo tecido. `cheia` ocupa a tela; `progresso` (0 a 1) mostra quanto falta. */
export function CarregandoTrama({ texto = 'Tramando', detalhe, progresso, cheia }: { texto?: string; detalhe?: string; progresso?: number; cheia?: boolean }) {
  return (
    <div className={`kp-carregando${cheia ? ' cheia' : ''}`} role="status" aria-live="polite">
      <Tecendo progresso={progresso} tam={cheia ? 176 : 120} />
      <TextoAnimado key={texto} as="b" className="kp-carregando-tit" texto={progresso != null ? texto : `${texto}…`} />
      {(detalhe || progresso != null) && <span className="kp-carregando-det">{progresso != null && <b>{Math.round(progresso * 100)}%</b>}{detalhe}</span>}
    </div>
  );
}

/** Botão que troca o texto pelo ponto pulando, sem mudar de tamanho. */
export function BotaoCarregando({ carregando, children, className = 'btn p', ...p }: { carregando: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p} className={`${className} kp-bt${carregando ? ' indo' : ''}`} disabled={carregando || p.disabled} aria-busy={carregando}>
      <span className="kp-bt-txt">{children}</span>
      {carregando && <span className="kp-bt-ponto"><Ponto jeito="pula" tam={8} /></span>}
    </button>
  );
}

/** O momento bom: o cadeado abre e o ponto pula para fora. */
export function PlanoAtivado({ plano, continuar }: { plano: PlanoId; continuar: () => void }) {
  const [estado, setEstado] = useState<EstadoCadeado>('fechado');
  useEffect(() => { const t = window.setTimeout(() => setEstado('aberto'), 500); return () => window.clearTimeout(t); }, []);
  return (
    <div className="kp-bloqueio" role="status">
      <Guarda estado={estado} tam={208} />
      <TextoAnimado as="b" className="kp-titulo" texto="Tudo aberto." atraso={0.7} />
      <p className="kp-texto">O plano {PLANOS[plano].nome} está ativo. {plano === 'dev' ? 'Falta só preparar os agentes.' : 'Continue de onde parou.'}</p>
      <div className="kp-acoes"><button className="btn p kp-cta" onClick={continuar}>{plano === 'dev' ? 'Preparar os agentes' : 'Continuar'}</button></div>
    </div>
  );
}

type Passo = { em: 'inicio' } | { em: 'pagando' } | { em: 'ativado'; plano: PlanoId } | { em: 'erro'; texto: string; plano: PlanoId };
/**
 * Janela única dos planos. Coloque UMA vez, em App.tsx: <JanelaPlano assinar={...} />
 * `assinar` abre o pagamento de verdade e só termina quando ele é confirmado; devolve a assinatura nova.
 * Se der erro, lance a exceção: a janela mostra a frase e o botão de tentar de novo.
 */
export function JanelaPlano({ assinar, avisar }: { assinar: (p: PlanoId) => Promise<Assinatura>; avisar?: (p: PlanoId) => void }) {
  const janela = useJanelaPlano((s) => s.janela);
  const atual = useAssinatura((s) => s.plano);
  const ref = useRef<HTMLDialogElement>(null);
  const [passo, setPasso] = useState<Passo>({ em: 'inicio' });
  const aberta = !!janela;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberta && !d.open) d.showModal();
    if (!aberta && d.open) d.close();
  }, [aberta]);
  const fechar = () => { if (passo.em === 'pagando') return; setPasso({ em: 'inicio' }); fecharPlano(); };
  // No segundo Esc o navegador fecha a janela mesmo sem deixar. Pagando, ela volta; senão, fecha de verdade.
  const aoFechar = () => { if (!useJanelaPlano.getState().janela) return; if (passo.em === 'pagando') ref.current?.showModal(); else fechar(); };
  const pagar = async (p: PlanoId) => {
    // O plano grátis não passa por pagamento.
    if (PLANOS[p].centavos === 0) { definirAssinatura({ plano: p, situacao: 'ativa' }); fecharPlano(); return; }
    setPasso({ em: 'pagando' });
    try { definirAssinatura(await assinar(p)); setPasso({ em: 'ativado', plano: p }); } catch (e) { setPasso({ em: 'erro', texto: fraseDoErro(e), plano: p }); }
  };
  const larga = passo.em === 'inicio' && janela?.tela === 'planos';
  // o que é de desenvolvimento não mostra o cadeado: abre direto o plano dele, com tudo o que inclui
  const dev = passo.em === 'inicio' && (janela?.tela === 'dev' || (janela?.tela === 'bloqueio' && janela.recurso === 'dev'));
  /** Assinou (ou a cobrança ainda não existe): o próximo passo é preparar os agentes. */
  const preparar = () => { fechar(); abrirPreparo(); };
  return (
    <dialog ref={ref} className={`kp-janela${larga ? ' larga' : ''}${dev ? ' dev' : ''}`} aria-label="Planos do trama" onCancel={(e) => { e.preventDefault(); fechar(); }} onClose={aoFechar} onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      {janela && (
        <div className="kp-janela-corpo">
          {passo.em !== 'pagando' && <button className="btn g i kp-fechar" onClick={fechar} aria-label="Fechar"><Icon name="x" /></button>}
          {passo.em === 'pagando' && <CarregandoTrama texto="Conferindo o pagamento" detalhe="Leva só alguns segundos." />}
          {passo.em === 'ativado' && <PlanoAtivado plano={passo.plano} continuar={passo.plano === 'dev' ? preparar : fechar} />}
          {passo.em === 'erro' && <Estado tipo="erro" titulo="O pagamento não passou." texto={passo.texto} acao={<><button className="btn p" onClick={() => void pagar(passo.plano)}>Tentar de novo</button><button className="btn" onClick={() => setPasso({ em: 'inicio' })}>Voltar</button></>} />}
          {passo.em === 'inicio' && janela.tela === 'planos' && <EscolherPlano atual={atual} assinar={(p) => void pagar(p)} avisar={avisar} />}
          {dev && <PlanoDev assinar={() => void pagar('dev')} comecar={preparar} />}
          {passo.em === 'inicio' && janela.tela === 'bloqueio' && !dev && <ConteudoBloqueio key={janela.recurso} recurso={janela.recurso} voltar={fechar} />}
        </div>
      )}
    </dialog>
  );
}

const dataCurta = (iso?: string) => { if (!iso) return ''; const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }); };
/** Seção "Meu plano" de Ajustes. */
export function MeuPlano({ trocarPagamento, cancelar, recibos }: { trocarPagamento?: () => void; cancelar?: () => void; recibos?: () => void }) {
  const a = useAssinatura();
  const p = a.plano ? PLANOS[a.plano] : null;
  const ate = dataCurta(a.ate);
  const linha = !p ? 'Você ainda não tem um plano.'
    : a.situacao === 'atrasada' ? 'O último pagamento não passou. Atualize o cartão para não perder o acesso.'
    : a.situacao === 'cancelada' ? `Cancelado.${ate ? ` Você usa até ${ate}.` : ''}`
    : a.situacao === 'teste' ? `Em teste.${ate ? ` A primeira cobrança é em ${ate}.` : ''}`
    : p.centavos ? `Ativo.${ate ? ` Renova em ${ate}.` : ''}` : 'Ativo.';
  return (
    <section className={`kp-meu s-${p ? a.situacao : 'sem'}`}>
      <span className="kp-meu-arte">{a.plano === 'dev' ? <LogoDev altura={34} /> : <Emblema plano={a.plano ?? 'semente'} tam={88} />}</span>
      <div className="kp-meu-txt">
        <h3>{p ? <>Plano {p.nome}</> : 'Sem plano'}</h3>
        <p>{linha}</p>
      </div>
      {p && <b className="kp-meu-preco">{precoPorMes(p.id)}</b>}
      <div className="kp-meu-acoes">
        {(!p || a.situacao === 'cancelada' || p.centavos === 0) && <button className="btn p" onClick={abrirPlanos}>{a.situacao === 'cancelada' ? <><IconePlano nome="renovar" tam={16} />Reativar</> : 'Ver planos'}</button>}
        {!!p?.centavos && trocarPagamento && a.situacao !== 'cancelada' && <button className={`btn${a.situacao === 'atrasada' ? ' p' : ''}`} onClick={trocarPagamento}><IconePlano nome="cartao" tam={16} />Trocar o cartão</button>}
        {!!p?.centavos && recibos && <button className="btn" onClick={recibos}><IconePlano nome="recibo" tam={16} />Recibos</button>}
        {!!p?.centavos && cancelar && a.situacao !== 'cancelada' && <button className="btn g" onClick={cancelar}>Cancelar plano</button>}
      </div>
    </section>
  );
}
