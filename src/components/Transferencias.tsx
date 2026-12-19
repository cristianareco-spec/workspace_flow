/**
 * Transferências (0.24): cartões no canto da tela mostrando cada arquivo que entra (envio) ou sai
 * (exportação), com barra de progresso, tamanho e o estado final.
 *
 * O progresso é o que de fato aconteceu: bytes lidos do arquivo no envio, etapas concluídas na
 * exportação. Quando não dá para medir, a barra fica em modo "andando" em vez de inventar um número.
 */
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { create } from 'zustand';
import { Icon } from './ui';

export type Transf = {
  id: string; nome: string; sentido: 'envio' | 'saida';
  /** bytes (ou passos) feitos e total; total 0 = não dá para medir */
  feito: number; total: number; unidade: 'bytes' | 'passos';
  fase: string; estado: 'andando' | 'ok' | 'erro'; detalhe?: string;
};
const useTransf = create<{ itens: Transf[]; por: (t: Transf) => void; mudar: (id: string, p: Partial<Transf>) => void; tirar: (id: string) => void }>((set) => ({
  itens: [],
  por: (t) => set((s) => ({ itens: [...s.itens.slice(-5), t] })),
  mudar: (id, p) => set((s) => ({ itens: s.itens.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
  tirar: (id) => set((s) => ({ itens: s.itens.filter((x) => x.id !== id) })),
}));

export const tamanho = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`);
let seq = 0;

/** Começa a acompanhar um arquivo. Devolve como avisar o andamento e o fim. */
export function acompanhar(nome: string, sentido: Transf['sentido'], total = 0, unidade: Transf['unidade'] = 'bytes') {
  const id = `t${++seq}`;
  const { por, mudar, tirar } = useTransf.getState();
  por({ id, nome, sentido, feito: 0, total, unidade, fase: sentido === 'envio' ? 'Lendo o arquivo' : 'Preparando', estado: 'andando' });
  return {
    passo: (feito: number, fase?: string, novoTotal?: number) => mudar(id, { feito, ...(fase ? { fase } : {}), ...(novoTotal != null ? { total: novoTotal } : {}) }),
    fim: (detalhe?: string) => { const t = useTransf.getState().itens.find((x) => x.id === id); mudar(id, { estado: 'ok', feito: t?.total || t?.feito || 0, fase: 'Concluído', detalhe }); window.setTimeout(() => tirar(id), 7000); },
    erro: (detalhe: string) => mudar(id, { estado: 'erro', fase: 'Não deu certo', detalhe }),
    cancelar: () => tirar(id),
  };
}

const ext = (nome: string) => (/\.([a-z0-9]{1,5})$/i.exec(nome)?.[1] ?? 'arq').toUpperCase().slice(0, 4);

export function Transferencias() {
  const itens = useTransf((s) => s.itens);
  const tirar = useTransf((s) => s.tirar);
  const reduce = useReducedMotion();
  return (
    <div className="transf" aria-live="polite">
      <AnimatePresence initial={false}>
        {itens.map((t) => {
          const pct = t.total ? Math.min(100, Math.round((t.feito / t.total) * 100)) : t.estado === 'ok' ? 100 : 0;
          return (
            <motion.div key={t.id} layout={!reduce} className={`transf-card float e-${t.estado}`} role="status"
              initial={reduce ? false : { opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 24 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
              <span className="transf-ic" aria-hidden="true"><i>{ext(t.nome)}</i></span>
              <div className="transf-meio">
                <div className="transf-l1">
                  <b className="ell" title={t.nome}>{t.nome}</b>
                  {t.estado === 'ok' ? <span className="transf-ok"><Icon name="check" size={13} />Concluído</span>
                    : t.estado === 'erro' ? <span className="transf-er">Erro</span>
                    : <span className="mono t3">{t.total ? `${pct}%` : ''}</span>}
                </div>
                <div className={`transf-bar${t.estado === 'andando' && !t.total ? ' wait' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={t.total || t.estado === 'ok' ? pct : undefined} aria-label={`${t.sentido === 'envio' ? 'Enviando' : 'Exportando'} ${t.nome}`}><i style={{ width: `${pct}%` }} /></div>
                <div className="transf-l3 t2">
                  <span className="ell">{t.detalhe ?? (t.unidade === 'bytes' && t.total ? `${tamanho(t.feito)} de ${tamanho(t.total)}` : t.fase)}</span>
                  {t.estado === 'andando' && t.unidade === 'bytes' && t.total > 0 && <span className="t3">{t.fase}</span>}
                </div>
              </div>
              {t.estado !== 'andando' && <button className="btn g i sm" aria-label={`Fechar aviso de ${t.nome}`} onClick={() => tirar(t.id)}><Icon name="x" size={13} /></button>}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
