/**
 * O trama confere sozinho (0.45). A pessoa junta ao projeto um conserto que saiu do Debug, e ele espera o projeto recarregar, abre
 * as mesmas telas outra vez e diz se o problema sumiu. Antes de dizer que não, olha mais uma vez.
 *
 * Só no sistema que roda neste computador: nos outros, o conserto só chega depois de publicado, e quem sabe disso é a pessoa. Não
 * liga o projeto, não abre a janela de entrar e não começa tarefa nenhuma: mandar de novo é um clique dela.
 */
import { mesmaPasta } from '../../data/comecar';
import { confereSozinho, dizVeredito, ESPERAS, olhaDeNovo, paraOlhar, vereditoDe, type Conserto } from '../../data/debug/conserto';
import type { Sistema } from '../../data/debug/tipos';
import { liberado } from '../../data/travas';
import type { TarefaFrota } from '../../platform';
import { useAvisos } from '../Avisos';
import { abrirDebug, conferir, contar, corridaDe, debugReal, entrouNoProjeto, juntados, lerCorrida, naTela, sistemaDe, temConserto, useDebug, vespera, type AvisoParou } from './corrida';
import { EXEMPLO } from './motorExemplo';

/** Até quando esperar, e por quais tarefas, em cada sistema. Outro conserto que entra no meio empurra a hora, e vai na mesma olhada. */
const vigias = new Map<string, { ate: number; tarefas: Set<string> }>();
const dorme = (ms: number) => new Promise<void>((ok) => { window.setTimeout(ok, ms); });
/** A visita que já estava andando acaba primeiro. */
const livre = (id: string) => new Promise<void>((ok) => { const parado = () => !corridaDe(id).andando; if (parado()) { ok(); return; } const sai = useDebug.subscribe(() => { if (parado()) { sai(); ok(); } }); });
const somar = (l: Conserto[], mais: Conserto[]) => [...l, ...mais.filter((x) => !l.some((y) => y.tarefa === x.tarefa))];

/** `tarefa`: a que acabou de entrar no projeto. Um vigia por sistema: a segunda entra na espera da primeira. */
export async function vigiar(id: string, tarefa: string, esperas = ESPERAS) {
  const ja = vigias.get(id); if (ja) { ja.ate = Math.max(ja.ate, Date.now() + esperas[0]); ja.tarefas.add(tarefa); return; }
  const eu = { ate: Date.now() + esperas[0], tarefas: new Set([tarefa]) }; vigias.set(id, eu);
  try {
    const s0 = sistemaDe(id); if (!s0) return; const antes = vespera(s0); let l: Conserto[] = [];
    for (let vez = 0; ; vez++) {
      if (vez) eu.ate = Date.now() + esperas[vez]; contar(id, { esperando: vez ? 2 : 1 });
      do { while (eu.ate > Date.now()) await dorme(eu.ate - Date.now()); await livre(id); } while (eu.ate > Date.now());
      // sem a marca, a pessoa mandou conferir, caçar ou parar enquanto ele esperava: a vez é dela
      const s = sistemaDe(id); if (!s || !corridaDe(id).esperando) return;
      const quantas = eu.tarefas.size, agora = vespera(s), mais = somar(somar(l, juntados(id, eu.tarefas)), agora.esperam); if (mais.length > l.length) vez = 0; l = mais;
      // uma caçada que já andava pode ter aberto as telas depois do conserto: então a resposta já está ali
      const abre = paraOlhar(l, agora.telas, agora.api, vez > 0); let aviso: AvisoParou | undefined;
      if (abre.telas.length || abre.apis.length) { const r = await conferir(id, abre.telas, { apis: abre.apis, sozinho: true, outraVez: vez > 0 }); if (r.nada) return; aviso = r.aviso; }
      if (eu.tarefas.size > quantas) { vez = -1; continue; }
      const d = vespera(s), v = vereditoDe(l, d.telas, d.api, antes), semResposta = !!aviso && v.semVer === v.pedidos, ha = paraOlhar(l, d.telas, d.api, true); if (!v.pedidos) return;
      if ((ha.telas.length || ha.apis.length) && olhaDeNovo(semResposta ? null : v, vez, esperas.length)) continue;
      contar(id, semResposta ? { aviso } : { veredito: v }); if (naTela(id)) return;
      const { tom, texto } = dizVeredito(v), body = semResposta ? `O conserto entrou no projeto. ${aviso!.diz}` : /^O conserto/.test(texto) ? texto : `Conferi o conserto. ${texto}`;
      useAvisos.getState().push({ svc: 'debug', title: s.nome, body, tone: tom === 'ok' ? 'ok' : 'erro', rota: `/debug?s=${id}` });
      return;
    }
  } finally { vigias.delete(id); if (corridaDe(id).esperando) contar(id, { esperando: undefined }); }
}

/** A Frota acabou de juntar esta tarefa ao projeto. Se ela conserta alguma coisa do Debug, o trama vai ver se deu certo. */
export async function juntou(t: TarefaFrota) {
  if (!debugReal || !t.juntada || !liberado('dev')) return; await abrirDebug();
  // quase sempre é o sistema da mesma pasta: ele é olhado primeiro
  const daPasta = (s: Sistema) => Number(!!s.root && mesmaPasta(s.root, t.raiz)), l = useDebug.getState().sistemas.filter((s) => s.id !== EXEMPLO).sort((a, b) => daPasta(b) - daPasta(a));
  for (const s of l) if (await temConserto(s.id, t.id)) { await lerCorrida(s.id); entrouNoProjeto(s.id, t.id, t.juntada); if (confereSozinho(s)) await vigiar(s.id, t.id); return; }
}

/** Quanto o agente de mentira leva, e a espera curta depois: no exemplo não há projeto para recarregar. */
const LEVA = 5200, JA = [1500];
/** No exemplo o conserto entra sozinho, e o ciclo se fecha na frente de quem olha. */
export async function juntaExemplo(id: string, tarefa: string) { await dorme(LEVA); if (!corridaDe(id).consertos.some((x) => x.tarefa === tarefa)) return; entrouNoProjeto(id, tarefa, { em: Date.now(), commit: '' }); await vigiar(id, tarefa, JA); }
