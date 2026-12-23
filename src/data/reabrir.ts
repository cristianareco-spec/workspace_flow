/**
 * O que fazer com os trabalhos dos novelos que estavam no meio quando o trama fechou (0.42). Regra pura.
 * - Trabalho comum não volta sozinho: vira revisão, se mudou algo, ou parado.
 * - Mutirão continua de onde parou, e só quando a pessoa disser: quem pausa e pergunta é o motor (mutiraoMotor.ts),
 *   ao ligar. Aqui a raiz só é conferida; as tarefas que rodavam viram trabalho parado, com o registro guardado para
 *   desfazer a tentativa antes de recomeçar.
 */
import { CONFERINDO, type Trabalho } from './novelos.ts';
import { normMutirao } from './mutirao.ts';

export function aoReabrir(trabalhos: Trabalho[], agora: number): Trabalho[] {
  // Um trabalho mudou o quadro se ele ou alguém que trabalhou para ele (em qualquer nível) mudou.
  const mudouAlgo = (id: string, fundo = 0): boolean => fundo < 8 && trabalhos.some((x) => x.pai === id && !x.fiscal && (Object.keys(x.reg ?? {}).length > 0 || mudouAlgo(x.id, fundo + 1)));
  return trabalhos.map((t0) => {
    let t = t0;
    if (t.mutirao) {
      const m = normMutirao(t.mutirao);
      if (m && m.fase !== 'fim') return { ...t, mutirao: m };
      if (!m) { const { mutirao: _m, ...resto } = t; void _m; t = resto; } // plano ilegível: sobra um trabalho comum, para revisar ou desfazer
    }
    if (t.status === 'rodando' || t.status === 'esperando') {
      const { pergunta: _p, ...resto } = t; void _p;
      const mudou = !t.fiscal && (Object.keys(t.reg ?? {}).length > 0 || mudouAlgo(t.id));
      t = { ...resto, status: mudou ? 'revisao' : 'parado', ...(mudou ? { acabou: 'fechou' as const } : {}), fim: t.fim ?? agora, resposta: t.resposta ?? 'O app foi fechado no meio deste trabalho.' };
    }
    // Parecer que ficou "conferindo": o Fiscal não terminou.
    if (t.parecer?.texto === CONFERINDO) t = { ...t, parecer: { ...t.parecer, ok: false, texto: 'O app foi fechado antes do Fiscal terminar. Confira você.' } };
    return t;
  });
}
