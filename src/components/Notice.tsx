import { AnimatePresence, motion } from 'motion/react';
import { create } from 'zustand';
import { Ponto, TextoAnimado } from './MarcaMotion';
import { fraseDoErro, pontoFinal } from '../data/voz';

/**
 * Avisos curtos que aparecem embaixo, no meio da tela, de qualquer lugar do app (voz e movimento do kit).
 * - ok: o ponto coral cai e quica, como na abertura.
 * - erro: fundo rosa (#E11D48, nunca coral), fica mais tempo e é lido pelo leitor de tela na hora.
 * - info: ponto neutro.
 * Sem tom, o aviso descobre sozinho: frases que começam com "Não deu", "Não consegui"… são erro.
 */
export type TomAviso = 'ok' | 'erro' | 'info';
const ehErro = (t: string) => /^(Não deu|Não consegui|Não foi possível|Não conectou|Algo saiu do lugar|Sem conexão|Falhou|A conta ou a chave foi recusada)/i.test(t.trim());

const useNotice = create<{ text: string; tom: TomAviso; key: number }>(() => ({ text: '', tom: 'ok', key: 0 }));
let timer = 0;
export function notify(text: string, tom?: TomAviso) {
  const t = pontoFinal(text);
  const tm: TomAviso = tom ?? (ehErro(t) ? 'erro' : 'ok');
  useNotice.setState((s) => ({ text: t, tom: tm, key: s.key + 1 }));
  window.clearTimeout(timer);
  // Erro fica mais tempo: dá para ler o próximo passo com calma.
  timer = window.setTimeout(() => useNotice.setState({ text: '' }), tm === 'erro' ? 6000 : 3200);
}
/** Erro na voz do trama: "Não deu para salvar. Confira sua conexão e tente de novo." */
export function notifyErro(e: unknown, acao?: string) { notify(fraseDoErro(e, acao), 'erro'); }

export function Notice() {
  const { text, tom, key } = useNotice();
  return (
    <AnimatePresence>
      {text && (
        <motion.div key={key} className={`toast notice t-${tom}`} role={tom === 'erro' ? 'alert' : 'status'} initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ type: 'spring', stiffness: 460, damping: 34 }}>
          <Ponto jeito={tom === 'ok' ? 'cai' : 'parado'} tom={tom === 'erro' ? 'erro' : tom === 'info' ? 'neutro' : 'ok'} />
          <TextoAnimado texto={text} className="toast-txt" atraso={0.05} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
