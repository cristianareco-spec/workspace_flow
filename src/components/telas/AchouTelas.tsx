/**
 * "As telas aparecem sozinhas" (0.43, parte 2 do Editor de telas): a pessoa traz um projeto e o trama já procura as telas dele,
 * sem ninguém pedir. Nas pastas, da primeira vez que acha alguma, avisa uma vez só: quem viu o aviso e saiu das pastas não o
 * encontra de novo na volta. Depois a aba Telas continua contando.
 *
 * No modo leve nada é lido sozinho: o aviso só aparece se o projeto já tiver sido lido por outro motivo.
 */
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { telasDe } from '../../data/telasProjeto';
import { useModoLeve } from '../../data/modoLeve';
import { useQuieto } from '../useQuieto';
import { useLidoUmaVez } from '../frota/lido';
import { Icon } from '../ui';
import { jaSabeDasTelas, marcarTelasVistas } from './guardado';

export function AchouTelas({ root, ver }: { root: string; ver: () => void }) {
  const leve = useModoLeve((s) => s.leve), quieto = useQuieto(), ix = useLidoUmaVez(root, !leve)?.ix;
  const n = useMemo(() => { if (!ix) return 0; const m = telasDe(ix); return m.telas.length + m.resto; }, [ix]);
  // quem usa dá uma chave por projeto: trocar de projeto começa de novo
  const [visto, setVisto] = useState(() => jaSabeDasTelas(root));
  const aparece = !!n && !visto;
  // ficou na tela tempo de ler: ao sair das pastas, conta como visto. Um aviso que só piscou aparece de novo
  useEffect(() => { if (!aparece) return; const desde = Date.now(); return () => { if (Date.now() - desde > 2500) marcarTelasVistas(root); }; }, [aparece, root]);
  if (!aparece) return null;
  const some = () => { marcarTelasVistas(root); setVisto(true); };
  return (
    <motion.div className="float tt-telas-aviso" role="status" initial={quieto ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}>
      <Icon name="monitor" size={14} />
      <span><b>{n === 1 ? 'Achei 1 tela neste projeto.' : `Achei ${n} telas neste projeto.`}</b> Cada tela vira um cartão com retrato.</span>
      <button className="btn sm p" onClick={() => { some(); ver(); }}>Ver as telas</button>
      <button className="btn sm i g" onClick={some} aria-label="Dispensar o aviso das telas" title="Dispensar"><Icon name="x" size={13} /></button>
    </motion.div>
  );
}
