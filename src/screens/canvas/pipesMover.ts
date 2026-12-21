/**
 * Mover um card de pipe de fase, sem gravar: regra "exigir", histórico, regras de saída e de entrada,
 * cards ligados em outros pipes. Usado pela tela (arrastar, pop-up, tabela) e pela IA: as regras rodam igual.
 */
import type { TramaEdge, TramaNode } from '../../data/types';
import { aplicarRegras, cardsLigados, CARD_H, CARD_W, faltamParaEntrar, lugarLivre, moverCard, normCard, normPipe, type RegraAviso } from '../../data/pipes';

import { useTrama } from '../../data/store';
import { useAvisos } from '../../components/Avisos';

type Rec0 = Record<string, unknown>;
const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);

/** A fase cresce para caber os cards (nunca encolhe sozinha). */
export const cabe = (fase: TramaNode, filhos: TramaNode[]) => {
  const h0 = fase.height ?? fase.measured?.height ?? 380;
  const fundo = filhos.reduce((m, c) => Math.max(m, c.position.y + (c.height ?? c.measured?.height ?? CARD_H)), 0) + 72;
  return fundo > h0 ? { ...fase, height: fundo } : fase;
};
/** Move um card de fase sobre uma lista de nós (sem gravar): devolve a lista nova e o aviso. Encadeável. */
export const calcMover = (ns: TramaNode[], es: TramaEdge[], cardId: string, paraId: string, onde: { x: number; y: number } | undefined, agora: number, por?: string) => {
  const caixa = (n: TramaNode) => ({ x: n.position.x, y: n.position.y, w: n.width ?? n.measured?.width ?? CARD_W, h: n.height ?? n.measured?.height ?? CARD_H });
  const card = ns.find((n) => n.id === cardId), alvo = ns.find((n) => n.id === paraId);
  const de = card?.parentId ? ns.find((n) => n.id === card.parentId && n.type === 'pipe') : undefined;
  if (!card || card.type !== 'pipecard' || !alvo || alvo.type !== 'pipe' || de?.id === alvo.id) return null;
  const fa = normPipe(alvo.data as Rec0);
  const fd = de ? normPipe(de.data as Rec0) : { ...fa, fase: 'fora do pipe', regras: undefined };
  const c0 = normCard(card.data as Rec0, agora);
  // regra "exigir": o card só entra com os campos preenchidos
  const faltam = faltamParaEntrar(fa, c0);
  if (faltam.length) return { bloqueio: { card: card.id, titulo: c0.title, fase: fa.fase, faltam } };
  const r = moverCard(fd, fa, c0, agora, por);
  // regras automáticas: primeiro as de saída da fase de origem, depois as de entrada no destino
  const saiu = de ? aplicarRegras(fd, 'sair', r.card, agora) : { card: r.card, avisos: [], feitos: [] };
  const entrou = aplicarRegras(fa, 'entrar', saiu.card, agora);
  r.card = entrou.card;
  const avisos: { a: RegraAviso; titulo: string; onde: string }[] = [...saiu.avisos.map((a) => ({ a, titulo: c0.title, onde: `${fd.pipe} · ${fd.fase}` })), ...entrou.avisos.map((a) => ({ a, titulo: c0.title, onde: `${fa.pipe} · ${fa.fase}` }))];
  const feitos = [...saiu.feitos, ...entrou.feitos];
  const irmaos = ns.filter((n) => n.type === 'pipecard' && n.parentId === alvo.id);
  const pos = onde ?? lugarLivre(irmaos.map(caixa), alvo.width ?? alvo.measured?.width ?? 300);
  const { dragging: _d, ...base } = card as TramaNode & { dragging?: boolean };
  void _d;
  const movido: TramaNode = { ...base, parentId: alvo.id, position: pos, selected: true, data: r.card as unknown as TramaNode['data'] };
  const depois = ns.filter((n) => n.id !== card.id).map((n) => (de && n.id === de.id ? { ...n, data: { ...(n.data as object), stats: r.stats } as TramaNode['data'] } : n));
  const extra = cardsLigados([...depois, movido], es, alvo.id, card.id, r.card, agora);
  const novos: TramaNode[] = [];
  for (const x of extra) {
    const f = depois.find((n) => n.id === x.faseId)!;
    const ja = [...depois, ...novos].filter((n) => n.type === 'pipecard' && n.parentId === f.id);
    // o card que nasce no outro pipe também passa pelas regras de entrada da fase de lá
    const pf = normPipe(f.data as Rec0);
    const rr = aplicarRegras(pf, 'entrar', x.card, agora);
    for (const a of rr.avisos) avisos.push({ a, titulo: x.card.title, onde: `${pf.pipe} · ${pf.fase}` });
    novos.push({ id: uid(), type: 'pipecard', parentId: f.id, position: lugarLivre(ja.map(caixa), f.width ?? f.measured?.width ?? 300), width: CARD_W, height: CARD_H, data: rr.card as unknown as TramaNode['data'] });
  }
  // o filho vem depois do pai no array (regra do React Flow)
  let lista = [...depois.map((n) => (n.selected ? { ...n, selected: false } : n)), movido, ...novos];
  const crescer = new Set([alvo.id, ...extra.map((x) => x.faseId)]);
  lista = lista.map((n) => (crescer.has(n.id) ? cabe(n, lista.filter((c) => c.parentId === n.id)) : n));
  const outros = extra.map((x) => { const p = normPipe(depois.find((n) => n.id === x.faseId)!.data as Rec0); return `${p.pipe} · ${p.fase}`; });
  return { lista, avisos, msg: `"${r.card.title}" foi para ${fa.fase}${outros.length ? `. Card novo em ${outros.join(', ')}` : ''}${feitos.length ? `. Regras: ${feitos.slice(0, 3).join(', ')}${feitos.length > 3 ? ` e mais ${feitos.length - 3}` : ''}` : ''}` };
};
/** Regra "avisar": fica no registro de atividade; quem está usando o trama agora recebe o aviso na tela. */
export const darAvisos = (avisos: { a: RegraAviso; titulo: string; onde: string }[]) => {
  const st = useTrama.getState();
  for (const { a, titulo, onde } of avisos) {
    const nomes = a.pessoas.map((id) => st.people[id]?.name ?? id).filter(Boolean);
    if (!nomes.length) continue;
    st.log({ who: st.me, label: st.people[st.me]?.name ?? 'Alguém', what: `avisou ${nomes.join(', ')} sobre`, obj: titulo, where: onde });
    if (a.pessoas.includes(st.me)) useAvisos.getState().push({ svc: 'trama', title: onde, body: a.texto });
  }
};
