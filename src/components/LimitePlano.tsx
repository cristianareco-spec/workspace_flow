import { motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Icon } from './ui';
import { Ponto, TextoAnimado } from './MarcaMotion';
import { NoveloAvatar } from './NoveloAvatar';
import { OFICIOS } from '../data/novelos';
import type { Recurso } from '../data/planos';

/** Quem aparece em cada limite: o novelo do assunto, triste, segurando o cadeado. */
const QUEM: Record<Recurso, string> = { espaco: 'despachante', novelo: 'fiscal', equipe: 'corretor', plantonista: 'plantonista' };

/**
 * Aviso de limite do plano (0.41), no lugar do conteúdo que ia ser criado. Usa o kit da marca:
 * o novelo triste com o cadeado que cai e quica, o texto que sobe palavra por palavra e o ponto
 * que assenta no fim do título. Com "reduzir movimento", tudo aparece parado.
 * Diz o limite, o caminho que resolve sem pagar (arquivar, demitir) e leva aos planos.
 */
export function LimitePlano({ motivo, recurso = 'espaco', onClose }: { motivo: string; recurso?: Recurso; onClose?: () => void }) {
  const reduz = useReducedMotion();
  const a = (OFICIOS.find((o) => o.id === QUEM[recurso]) ?? OFICIOS[0]).avatar;
  return (
    <div className="lim-plano" role="status">
      <div className="lim-bicho">
        <motion.div initial={reduz ? false : { y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
          <NoveloAvatar a={a} tam={92} humor="triste" titulo="Novelo triste: chegou ao limite" />
        </motion.div>
        <motion.span className="lim-cadeado" aria-hidden
          initial={reduz ? false : { y: -26, scale: 0.6, opacity: 0 }}
          animate={reduz ? undefined : { y: [-26, 0, -6, 0], scale: [0.6, 1, 1, 1], opacity: 1, rotate: [0, 0, -12, 8, 0] }}
          transition={{ duration: 0.9, delay: 0.35, ease: 'easeOut' }}>
          <Icon name="lock" size={15} />
        </motion.span>
      </div>
      <span className="lim-tit"><TextoAnimado as="b" texto="Chegou ao limite do plano" atraso={0.2} /><Ponto jeito={reduz ? 'parado' : 'cai'} tam={7} /></span>
      <TextoAnimado as="p" texto={motivo} atraso={0.36} />
      <motion.div className="row lim-bt" initial={reduz ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.6 }}>
        {onClose && <button className="btn" onClick={onClose}>Fechar</button>}
        <Link className="btn p" to="/ajustes?secao=plano" onClick={onClose}><Icon name="star" size={14} />Ver os planos</Link>
      </motion.div>
    </div>
  );
}
