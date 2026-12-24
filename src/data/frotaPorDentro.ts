/**
 * Por dentro de um projeto, na Frota (0.43): as contas que ligam o leitor do código (src/data/porDentro.ts) às tarefas dos
 * agentes. Só conta, sem React: quem desenha é src/components/frota/ProjetoPorDentro.tsx.
 */
import type { AgenteFrota, TarefaFrota } from '../platform';
import { mesmo, mexendoEm } from './frotaTeia.ts';
import { desdePadrao, type Indice, type Leitura, type Novidade, type Peca, type TipoPeca } from './porDentro.ts';

/* ---------- onde a pessoa está ---------- */
export type Vista = 'telas' | 'mapa' | 'dados' | 'mudou';
/** Sem `ver`, são as pastas do projeto. `lente`: a tarefa cuja cópia se vê; sem ela, o projeto. `desde`: com que ponto do git comparar. */
export type Olhar = { ver?: Vista; lente?: string; foco?: string; cena?: string; desde?: string };
const VISTAS: readonly string[] = ['telas', 'mapa', 'dados', 'mudou'];
/** Fica no endereço: dá para voltar, e o botão voltar do sistema também volta. O que não faz sentido é ignorado. */
export function lerOlhar(p: Pick<URLSearchParams, 'get'>): Olhar {
  const ver = p.get('ver') ?? ''; if (!VISTAS.includes(ver)) return {};
  const o: Olhar = { ver: ver as Vista }, lente = p.get('lente'), foco = p.get('foco'), cena = p.get('cena'), desde = p.get('desde');
  if (lente && /^[\w-]{1,40}$/.test(lente)) o.lente = lente;
  if (foco) { o.foco = foco; if (cena) o.cena = cena; }
  if (desde && /^(?:HEAD|[0-9a-f]{7,64})$/.test(desde)) o.desde = desde;
  return o;
}
export const escreverOlhar = (o: Olhar): Record<string, string> => Object.fromEntries((['ver', 'lente', 'foco', 'cena', 'desde'] as const).flatMap((k) => (o[k] ? [[k, o[k]!]] : [])));

/** O ponto de onde a cópia de um agente saiu do projeto. */
export const ORIGEM = 'origem';
/** Com que ponto do git a tela compara: a cópia de um agente, sempre com o começo dela; o projeto, só na vista "O que mudou". */
export const desdeDe = (o: Olhar, naCopia: boolean, l?: Leitura): string | undefined => (naCopia ? ORIGEM : o.ver === 'mudou' ? o.desde ?? (l && desdePadrao(l)) : undefined);

/* ---------- quem mexe em quê ---------- */
const barras = (s: string) => s.replace(/\\/g, '/').replace(/\/+$/, '');
/** Os arquivos de uma tarefa contam do topo do git; os do leitor, da pasta do projeto. Fora dela, não é deste projeto. */
export function caminhoNoProjeto(t: Pick<TarefaFrota, 'root' | 'raiz'>, arquivo: string): string | null {
  const topo = barras(t.root), pasta = barras(t.raiz), pre = pasta.startsWith(`${topo}/`) ? `${pasta.slice(topo.length + 1)}/` : '';
  return !pre ? arquivo : arquivo.startsWith(pre) ? arquivo.slice(pre.length) : null;
}
const pasta = (a: string) => a.slice(0, a.lastIndexOf('/') + 1);
export type NaPeca = { id: string; agente: AgenteFrota; titulo: string; /** O arquivo desta peça é o que ele está editando agora. */ vivo: boolean };
/** Arquivo que define mais peças que isto (o esquema do banco, um servidor num arquivo só): não dá para saber em qual ele mexeu. */
const DEMAIS = 8;
/** Os agentes em cima das peças em que mexem: a definida no arquivo ou, se ele é só uma parte, a que passa por ele. */
export function quemMexe(ix: Indice, tarefas: TarefaFrota[]): Map<string, NaPeca[]> {
  const define = new Map<string, Set<string>>(), passa = new Map<string, Set<string>>(), out = new Map<string, NaPeca[]>();
  const poe = (m: Map<string, Set<string>>, arquivo: string, id: string) => { const s = m.get(arquivo); if (s) s.add(id); else m.set(arquivo, new Set([id])); };
  for (const p of ix.s.pecas) if (p.arquivo) poe(define, p.arquivo, p.id);
  for (const f of ix.s.fios) for (const p of f.provas) for (const l of [p, ...(p.via ?? [])]) poe(passa, l.arquivo, f.de);
  for (const t of tarefas) {
    if (t.juntada || !t.arquivos?.length) continue;
    const agora = mexendoEm(t), perto: NaPeca[] = []; let achou = !agora;
    for (const { arquivo } of t.arquivos) {
      const a = caminhoNoProjeto(t, arquivo), ids = a === null ? undefined : define.get(a) ?? passa.get(a); if (a === null || !ids || ids.size > DEMAIS) continue;
      const vivo = mesmo(arquivo, agora) || mesmo(a, agora); achou ||= vivo;
      for (const id of ids) {
        const l = out.get(id) ?? []; let eu = l.find((x) => x.id === t.id);
        if (eu) eu.vivo ||= vivo; else out.set(id, [...l, (eu = { id: t.id, agente: t.agente, titulo: t.titulo, vivo })]);
        if (pasta(arquivo) === pasta(agora)) perto.push(eu);
      }
    }
    // Está num arquivo novo, que o projeto ainda não tem: vale a peça da mesma pasta em que ele já mexeu.
    if (!achou && ![...define.keys(), ...passa.keys()].some((a) => mesmo(a, caminhoNoProjeto(t, agora) ?? ''))) for (const q of perto) q.vivo = true;
  }
  return out;
}

/** Das novidades de uma cópia, as que falam desta peça. */
export const daPeca = (l: Novidade[], id: string) => l.filter((n) => n.id === id || n.ids?.includes(id) || [n.texto, ...n.junto].some((t) => t.some((x) => typeof x !== 'string' && x.id === id)));

/* ---------- pedir mudança aqui ---------- */
const TIPO: Record<TipoPeca, string> = { tela: 'tela', moldura: 'moldura das telas', acao: 'ação do servidor', api: 'API', tarefa: 'tarefa com hora marcada', rotina: 'função do banco', tabela: 'tabela', armazem: 'lugar de guardar arquivos', externo: 'serviço de fora', modulo: 'parte do código' };
const LUGAR = new RegExp(`^Onde: (?:${Object.values(TIPO).join('|')}) .+$`), partes = (t: string) => { const l = t.split('\n'); return { texto: l.filter((x) => !LUGAR.test(x)).join('\n').trim(), lugares: l.filter((x) => LUGAR.test(x)) }; };
/** O lugar no código, para o agente não ter de procurar. */
export const pedidoAqui = (p: Pick<Peca, 'tipo' | 'nome' | 'arquivo' | 'linha'>) => `Onde: ${TIPO[p.tipo]} ${p.nome}${p.arquivo ? ` (${p.arquivo}:${p.linha ?? 1})` : ''}`;
/** Põe o lugar embaixo do que a pessoa escreveu. A primeira linha é dela: dá nome à tarefa. Sem nada escrito, o lugar novo entra no lugar do anterior; com o pedido já escrito, os dois ficam. */
export function comPedido(antes: string, onde: string): string {
  const { texto, lugares } = partes(antes);
  return [texto, ...(texto ? lugares.filter((x) => x !== onde) : []), onde].join('\n');
}
/** Até onde vai o que a pessoa escreveu: é ali que o cursor espera por ela. */
export const fimDoTexto = (t: string) => { const l = t.split('\n'), i = l.findIndex((x) => LUGAR.test(x)); return i < 0 ? t.length : Math.max(0, l.slice(0, i).join('\n').length); };
/** O pedido como ele sai: o que a pessoa escreveu e, embaixo, os lugares. Só os lugares, sem pedido nenhum: vazio. */
export const pedidoDe = (t: string) => { const { texto, lugares } = partes(t); return texto && [texto, ...lugares].join('\n'); };
