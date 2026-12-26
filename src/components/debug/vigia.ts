/**
 * O trama confere sozinho (0.45). A pessoa junta ao projeto um conserto que saiu do Debug, e ele espera o projeto recarregar, abre
 * as mesmas telas outra vez e diz se o problema sumiu. Antes de dizer que não, olha mais uma vez.
 *
 * Só a tela e a chamada que moram neste computador: em outro endereço o conserto só chega depois de publicado, e quem sabe disso é
 * a pessoa. Com o sistema ou a API de verdade, nada: ali é a palavra dela, a cada vez. Não liga o projeto, não abre a janela de
 * entrar e não começa tarefa nenhuma: mandar de novo é um clique dela.
 */
import { mesmaPasta } from '../../data/comecar';
import { confereSozinho, dizVeredito, ESPERAS, olhaDeNovo, paraOlhar, vereditoDe, type Conserto } from '../../data/debug/conserto';
import type { Sistema } from '../../data/debug/tipos';
import { liberado } from '../../data/travas';
import type { TarefaFrota } from '../../platform';
import { useAvisos } from '../Avisos';
import { haAlvo, sozinho } from './consertos';
import { abrirDebug, conferir, contar, corridaDe, debugReal, entrouNoProjeto, juntados, lerCorrida, naTela, olharMaisUma, sistemaDe, temConserto, useDebug, vespera, type AvisoDebug, type Vespera } from './corrida';
import { EXEMPLO } from './motorExemplo';

/** Até quando esperar, e por quais tarefas, em cada sistema. Outro conserto que entra no meio empurra a hora, e vai na mesma olhada. `olhando`: a visita dele está andando agora. */
const vigias = new Map<string, { ate: number; tarefas: Set<string>; olhando?: boolean }>();
const dorme = (ms: number) => new Promise<void>((ok) => { window.setTimeout(ok, ms); });
/** A visita que já estava andando acaba primeiro. */
const livre = (id: string) => new Promise<void>((ok) => { const parado = () => !corridaDe(id).andando; if (parado()) { ok(); return; } const sai = useDebug.subscribe(() => { if (parado()) { sai(); ok(); } }); });
/** O que ele abre e chama sem ninguém pedir. `tudo`: também o que já foi olhado depois do conserto. */
const daqui = (s: Sistema, l: Conserto[], d: Vespera, tudo: boolean) => sozinho(s, paraOlhar(l, d.telas, d.api, tudo), d.telas, d.api);
/** Destes consertos, há alguma coisa para ele olhar? O que mora em outro endereço, ou é de verdade, espera a pessoa, com o botão na faixa. */
const podeOlhar = (s: Sistema, l: Conserto[], d = vespera(s)) => (haAlvo(paraOlhar(l, d.telas, d.api, true)) ? haAlvo(daqui(s, l, d, true)) : s.id === EXEMPLO || confereSozinho(s));

/** `tarefa`: a que acabou de entrar no projeto. Um vigia por sistema: a segunda entra na espera da primeira. */
export async function vigiar(id: string, tarefa: string, esperas = ESPERAS) {
  const s0 = sistemaDe(id); if (!s0 || !podeOlhar(s0, juntados(id, new Set([tarefa])))) return;
  // sem a espera e sem visita dele, aquele vigia já desistiu: a pessoa parou, ou tomou a vez. O conserto novo ganha o seu
  const ja = vigias.get(id); if (ja && (ja.olhando || corridaDe(id).esperando)) { ja.ate = Math.max(ja.ate, Date.now() + esperas[0]); ja.tarefas.add(tarefa); return; }
  const eu: NonNullable<typeof ja> = { ate: Date.now() + esperas[0], tarefas: new Set([tarefa]) }; vigias.set(id, eu);
  try {
    const antes = vespera(s0), quais = new Set<string>();
    for (let vez = 0; ; vez++) {
      if (vez) eu.ate = Date.now() + esperas[vez]; contar(id, { esperando: vez ? 2 : 1 });
      do { while (eu.ate > Date.now()) await dorme(eu.ate - Date.now()); await livre(id); } while (eu.ate > Date.now());
      // sem a marca, a pessoa mandou conferir, caçar ou parar enquanto ele esperava: a vez é dela
      const s = sistemaDe(id); if (!s || vigias.get(id) !== eu || !corridaDe(id).esperando) return;
      const quantas = eu.tarefas.size, agora = vespera(s), eram = quais.size; for (const t of [...eu.tarefas, ...agora.esperam.map((x) => x.tarefa)]) quais.add(t); if (quais.size > eram) vez = 0; const l = juntados(id, quais);
      if (!podeOlhar(s, l, agora)) return; // o endereço dele, ou o da API, mudou enquanto ele esperava
      // uma caçada que já andava pode ter aberto as telas depois do conserto: então a resposta já está ali
      const abre = daqui(s, l, agora, vez > 0); let aviso: AvisoDebug | undefined;
      if (haAlvo(abre)) { eu.olhando = true; const r = await conferir(id, abre.telas, { apis: abre.apis, sozinho: true, outraVez: vez > 0 }).finally(() => { eu.olhando = false; }); if (r.nada) return; aviso = r.aviso; }
      if (eu.tarefas.size > quantas) { vez = -1; continue; }
      const d = vespera(s), v = vereditoDe(l, d.telas, d.api, antes), semResposta = !!aviso && v.semVer === v.pedidos; if (!v.pedidos) return;
      // sem a chave da API, esperar não muda nada: quem resolve é a pessoa
      if (haAlvo(daqui(s, l, d, true)) && olhaDeNovo(aviso?.faz === 'ligar' ? { ...v, semVer: 0 } : semResposta ? null : v, vez, esperas.length)) { olharMaisUma(id, quais); continue; }
      // o que impediu de ver vem antes do que se viu, com o botão dele. Sem nada visto, não há veredito
      const parou = v.semVer ? aviso : undefined; contar(id, { ...(parou ? { aviso: parou } : {}), ...(semResposta ? {} : { veredito: v }) }); if (naTela(id)) return;
      const { tom, texto } = dizVeredito(v), body = [semResposta ? 'O conserto entrou no projeto.' : /^O conserto/.test(texto) ? texto : `Conferi o conserto. ${texto}`, parou?.diz].filter(Boolean).join(' ');
      useAvisos.getState().push({ svc: 'debug', title: s.nome, body, tone: tom === 'ok' ? 'ok' : v.fora && !v.ficou && !v.semVer && !v.novos.length ? undefined : 'erro', rota: `/debug?s=${id}` });
      return;
    }
  } finally { if (vigias.get(id) === eu) { vigias.delete(id); if (corridaDe(id).esperando) contar(id, { esperando: undefined }); } }
}

/** A Frota acabou de juntar esta tarefa ao projeto. Se ela conserta alguma coisa do Debug, o trama vai ver se deu certo. */
export async function juntou(t: TarefaFrota) {
  if (!debugReal || !t.juntada || !liberado('dev')) return; await abrirDebug();
  // quase sempre é o sistema da mesma pasta: ele é olhado primeiro
  const daPasta = (s: Sistema) => Number(!!s.root && mesmaPasta(s.root, t.raiz)), l = useDebug.getState().sistemas.filter((s) => s.id !== EXEMPLO).sort((a, b) => daPasta(b) - daPasta(a));
  for (const s of l) if (await temConserto(s.id, t.id)) { await lerCorrida(s.id); entrouNoProjeto(s.id, t.id, t.juntada, t.agente); await vigiar(s.id, t.id); return; }
}

/** Quanto o agente de mentira leva, e a espera curta depois: no exemplo não há projeto para recarregar. */
const LEVA = 5200, JA = [1500];
/** No exemplo o conserto entra sozinho, e o ciclo se fecha na frente de quem olha. */
export async function juntaExemplo(id: string, tarefa: string) { await dorme(LEVA); if (!corridaDe(id).consertos.some((x) => x.tarefa === tarefa)) return; entrouNoProjeto(id, tarefa, { em: Date.now(), commit: '' }); await vigiar(id, tarefa, JA); }
