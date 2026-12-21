/**
 * Plantonista (0.37): faz a ronda nos quadros, sem IA e sem mudar nada. Com o trama aberto,
 * passa a cada 30 minutos; só avisa quando aparece algo novo desde a última ronda.
 */
import { useEffect } from 'react';
import { useTrama } from '../data/store';
import { marcaDaRonda, resumoDaRonda, ronda, temNovidade, textoDaRonda } from '../data/plantao';
import type { Trabalho } from '../data/novelos';
import { useAvisos } from '../components/Avisos';

const uid = () => Math.random().toString(36).slice(2, 10);
export const INTERVALO_RONDA = 30 * 60000;

/** Uma ronda agora. Automática: não grava nem avisa se nada mudou desde a última. */
export function fazerRonda(noveloId: string, auto = false): Trabalho | null {
  const st = useTrama.getState();
  const n = st.novelos.find((x) => x.id === noveloId);
  if (!n || n.oficio !== 'plantonista') return null;
  const agora = Date.now();
  const achados = ronda(st.boards, st.spaces, n.espacos, agora);
  const marca = marcaDaRonda(achados);
  const ultima = st.trabalhos.filter((t) => t.novelo === n.id && t.plantao).sort((a, b) => b.inicio - a.inicio)[0];
  // de hora em hora sem novidade: nada a registrar (a ronda pedida pela pessoa sempre fica)
  if (auto && ultima && ultima.marca === marca && agora - ultima.inicio < 6 * 3600000) return null;
  const resumo = resumoDaRonda(achados);
  const t: Trabalho = {
    id: 'tb-' + uid(), novelo: n.id, espaco: n.espacos.find((e) => e !== '*') ?? st.spaces[0]?.id ?? '',
    pedido: auto ? 'Ronda automática do plantão' : 'Ronda pedida por você', status: 'concluido', inicio: agora, fim: agora,
    passos: [{ at: agora, tipo: 'pensou', texto: resumo }], resposta: textoDaRonda(achados, agora),
    usados: { passos: 0, tokens: 0 }, reg: {}, motor: 'plantao', plantao: achados.slice(0, 60), marca,
  };
  st.salvarTrabalho(t);
  if (auto && temNovidade(ultima?.marca, marca)) {
    useAvisos.getState().push({ svc: 'trama', title: `Plantão · ${n.nome}`, body: resumo, rota: '/novelos', tone: achados.some((x) => x.tipo === 'atrasado' || x.tipo === 'problema') ? 'erro' : 'andamento' });
  }
  return t;
}

/** Liga o plantão enquanto o trama está aberto: primeira ronda logo depois de abrir, depois a cada 30 min. */
export function usePlantao() {
  useEffect(() => {
    const rodar = () => { for (const n of useTrama.getState().novelos) if (n.oficio === 'plantonista') { try { fazerRonda(n.id, true); } catch { /* uma ronda ruim não derruba o app */ } } };
    const t0 = window.setTimeout(rodar, 20000);
    const t1 = window.setInterval(rodar, INTERVALO_RONDA);
    // Plantonista recém-contratado: a primeira ronda sai logo, sem esperar a próxima meia hora.
    const vistos = new Set(useTrama.getState().novelos.filter((n) => n.oficio === 'plantonista').map((n) => n.id));
    const novos: number[] = [];
    const solta = useTrama.subscribe((st) => {
      for (const n of st.novelos) if (n.oficio === 'plantonista' && !vistos.has(n.id)) {
        vistos.add(n.id);
        novos.push(window.setTimeout(() => { try { fazerRonda(n.id, true); } catch { /* */ } }, 3000));
      }
    });
    return () => { window.clearTimeout(t0); window.clearInterval(t1); novos.forEach((t) => window.clearTimeout(t)); solta(); };
  }, []);
}
