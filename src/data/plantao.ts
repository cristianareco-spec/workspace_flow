/**
 * Plantão (0.37): a ronda do novelo Plantonista. Só lê o quadro, nunca muda nada, e roda sem IA:
 * cards atrasados, com problema, parados além do limite da fase e prazos de hoje e amanhã.
 * Regras puras: o mesmo quadro e a mesma hora dão sempre a mesma ronda.
 */
import { DIA, diasNaFase, normCard, normPipe, parado, prazoDe } from './pipes.ts';

export type TipoAchado = 'atrasado' | 'problema' | 'parado' | 'hoje' | 'amanha';
export type Achado = { tipo: TipoAchado; espaco: string; espacoNome: string; card: string; titulo: string; pipe: string; fase: string; detalhe: string };

type No = { id: string; type?: string; parentId?: string; data?: Record<string, unknown> };
type Quadro = { nodes: No[] };

/** Ordem de gravidade: o que já passou do prazo vem primeiro. */
export const PESO: Record<TipoAchado, number> = { atrasado: 0, problema: 1, parado: 2, hoje: 3, amanha: 4 };
export const NOME_ACHADO: Record<TipoAchado, string> = { atrasado: 'Atrasado', problema: 'Com problema', parado: 'Parado', hoje: 'Vence hoje', amanha: 'Vence amanhã' };

const diaLocal = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dataBr = (iso: string) => iso.split('-').reverse().join('/');

/** A ronda em todos os espaços do escopo. ['*'] ou vazio = todo o trama. Um achado por card (o mais grave). */
export function ronda(boards: Record<string, Quadro | undefined>, spaces: { id: string; name: string }[], escopo: string[], agora = Date.now()): Achado[] {
  const todos = !escopo.length || escopo.includes('*');
  const hoje = diaLocal(agora), amanha = diaLocal(agora + DIA);
  const out: Achado[] = [];
  for (const s of spaces) {
    if (!todos && !escopo.includes(s.id)) continue;
    // o quadro do espaço e os de dentro das etapas (chave "espaço~etapa")
    const nodes = Object.keys(boards).filter((k) => k === s.id || k.startsWith(s.id + '~')).flatMap((k) => boards[k]?.nodes ?? []);
    const fases = new Map(nodes.filter((n) => n.type === 'pipe').map((n) => [n.id, normPipe(n.data ?? {})]));
    for (const n of nodes) {
      if (n.type !== 'pipecard' || !n.parentId) continue;
      const f = fases.get(n.parentId);
      if (!f || f.final) continue;
      const c = normCard(n.data ?? {}, agora);
      const p = prazoDe(c);
      const dias = diasNaFase(c, agora);
      let tipo: TipoAchado | null = null, detalhe = '';
      if (p && p < hoje) { tipo = 'atrasado'; const d = Math.round((new Date(hoje + 'T12:00:00').getTime() - new Date(p + 'T12:00:00').getTime()) / DIA); detalhe = `prazo era ${dataBr(p)} (${d} ${d === 1 ? 'dia' : 'dias'} atrás)`; }
      else if (c.estado === 'problema') { tipo = 'problema'; detalhe = 'marcado com problema'; }
      else if (parado(f, c, agora)) { tipo = 'parado'; detalhe = `${dias} dias na fase (limite de ${f.limite})`; }
      else if (p === hoje) { tipo = 'hoje'; detalhe = `prazo hoje, ${dataBr(p)}`; }
      else if (p === amanha) { tipo = 'amanha'; detalhe = `prazo amanhã, ${dataBr(p)}`; }
      if (!tipo) continue;
      out.push({ tipo, espaco: s.id, espacoNome: s.name, card: n.id, titulo: String(c.title || 'Card sem nome').slice(0, 80), pipe: f.pipe, fase: f.fase, detalhe });
    }
  }
  return out.sort((a, b) => PESO[a.tipo] - PESO[b.tipo] || a.espacoNome.localeCompare(b.espacoNome) || a.titulo.localeCompare(b.titulo));
}

/** Uma linha para o aviso: "2 atrasados · 1 parado · 3 vencem amanhã". */
export function resumoDaRonda(a: Achado[]): string {
  if (!a.length) return 'Tudo em dia: nada atrasado, parado ou vencendo.';
  const n = (t: TipoAchado) => a.filter((x) => x.tipo === t).length;
  const partes: string[] = [];
  const pl = (k: number, um: string, varios: string) => (k ? partes.push(`${k} ${k === 1 ? um : varios}`) : 0);
  pl(n('atrasado'), 'atrasado', 'atrasados');
  pl(n('problema'), 'com problema', 'com problema');
  pl(n('parado'), 'parado', 'parados');
  pl(n('hoje'), 'vence hoje', 'vencem hoje');
  pl(n('amanha'), 'vence amanhã', 'vencem amanhã');
  return partes.join(' · ');
}

/** O boletim do plantão, por espaço, como texto (fica no histórico do novelo). */
export function textoDaRonda(a: Achado[], agora = Date.now()): string {
  const quando = new Date(agora).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  if (!a.length) return `Ronda de ${quando}: ${resumoDaRonda(a)}`;
  const linhas = [`Ronda de ${quando}: ${resumoDaRonda(a)}.`];
  let esp = '';
  for (const x of a.slice(0, 60)) {
    if (x.espacoNome !== esp) { esp = x.espacoNome; linhas.push('', `${esp}:`); }
    linhas.push(`- ${NOME_ACHADO[x.tipo]}: "${x.titulo}" em ${x.pipe} › ${x.fase} — ${x.detalhe}`);
  }
  if (a.length > 60) linhas.push('', `E mais ${a.length - 60}.`);
  return linhas.join('\n');
}

/** Impressão digital da ronda: o aviso só sai quando há algo novo desde a última. */
export const marcaDaRonda = (a: Achado[]) => a.filter((x) => x.tipo !== 'amanha').map((x) => `${x.tipo}:${x.card}`).sort().join('|');
/** Tem algo que não estava na ronda anterior? (um card resolvido não é novidade) */
export const temNovidade = (antes: string | undefined, agora: string) => { const a = new Set((antes ?? '').split('|').filter(Boolean)); return agora.split('|').filter(Boolean).some((k) => !a.has(k)); };
