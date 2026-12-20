/**
 * Conferência do manual vivo (0.32): compara cada explicação com o que existe HOJE na tela do sistema.
 * Regras puras (sem tela), para poder testar. Quem lê a página é o leitor do Electron (live:check).
 */
import type { Hotspot, Treino, WebTab } from './types';

/** O que o leitor devolve: para cada alvo, o nome real do elemento achado ('' = não achou), e os nomes de tudo que é clicável na página. */
export type Leitura = { url: string; achados: string[]; nomes: string[] };
export type Estado = 'ok' | 'mudou' | 'sumiu';
export type Achado = { id: string; st: Estado; nome?: string; sug?: string };
export type Conferencia = { inconclusivo: boolean; motivo?: string; itens: Achado[]; ok: number; mudou: number; sumiu: number };

export const normNome = (s: string) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
/** Igual sem contar números: "Pedidos (12)" e "Pedidos (15)" são o mesmo botão. */
const semNum = (s: string) => normNome(s).replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
export const mesmoNome = (a: string, b: string) => normNome(a) === normNome(b) || (!!semNum(a) && semNum(a) === semNum(b));

function distancia(a: string, b: string) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m || !n) return m + n;
  let ant = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    ant = cur;
  }
  return ant[n];
}
/** Parecença de 0 a 1 entre dois nomes: letras (erro de digitação, plural) e palavras em comum (nome que ganhou ou perdeu palavras). */
export function parecido(a: string, b: string) {
  const x = semNum(a), y = semNum(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const letras = 1 - distancia(x, y) / Math.max(x.length, y.length);
  const px = new Set(x.split(' ')), py = new Set(y.split(' '));
  const comuns = [...px].filter((p) => p.length > 2 && py.has(p)).length;
  const palavras = comuns / Math.max(px.size, py.size);
  return Math.max(letras, palavras);
}
/** O nome mais parecido na página, se for parecido o bastante para sugerir. */
export function sugerir(alvo: string, nomes: string[], usados: Set<string> = new Set()) {
  let melhor = '', nota = 0;
  for (const n of nomes) {
    if (!n || n.length > 80 || usados.has(normNome(n))) continue;
    const p = parecido(alvo, n);
    if (p > nota) { nota = p; melhor = n; }
  }
  return nota >= 0.5 ? melhor : '';
}

/** Explicações que entram na conferência: as que apontam para um elemento pelo nome e não foram marcadas como escondidas. */
export const conferiveis = (notes: Hotspot[]) => notes.filter((n) => !!n.target && !n.oculto);

/**
 * Decide o estado de cada explicação.
 * - achou e o nome é o mesmo da última conferência (ou é a primeira): ok
 * - achou, mas o nome mudou em relação ao guardado: mudou (sugere o nome novo)
 * - não achou e existe um nome parecido: mudou (sugere)
 * - não achou e nada parecido: sumiu
 * Se nenhuma explicação foi achada, não acusa nada: a tela pode não ter carregado ou a conta pode ter saído.
 */
export function avaliar(notes: Hotspot[], l: Leitura): Conferencia {
  const lista = conferiveis(notes);
  const vazio: Conferencia = { inconclusivo: false, itens: [], ok: 0, mudou: 0, sumiu: 0 };
  if (!lista.length) return vazio;
  const achados = lista.map((_, i) => l.achados[i] ?? '');
  if (!achados.some(Boolean) && (lista.length >= 2 || l.nomes.length < 3)) {
    return { ...vazio, inconclusivo: true, motivo: l.nomes.length < 3 ? 'A tela parece vazia ou ainda carregando.' : 'Nenhum botão explicado apareceu. A tela pode ser outra (login, erro) ou não ter carregado.' };
  }
  const usados = new Set(achados.filter(Boolean).map(normNome));
  const itens: Achado[] = lista.map((n, i) => {
    const nome = achados[i];
    if (nome) {
      const ref = n.ref || n.target!;
      // achado por parte do nome (o alvo é um pedaço): só é mudança se já havia um nome guardado diferente
      if (!n.ref || mesmoNome(nome, ref)) return { id: n.id, st: 'ok', nome };
      return { id: n.id, st: 'mudou', nome, sug: nome };
    }
    const sug = sugerir(n.ref || n.target!, l.nomes, usados);
    return sug ? { id: n.id, st: 'mudou', sug } : { id: n.id, st: 'sumiu' };
  });
  const conta = (s: Estado) => itens.filter((x) => x.st === s).length;
  return { inconclusivo: false, itens, ok: conta('ok'), mudou: conta('mudou'), sumiu: conta('sumiu') };
}

/** Grava o resultado nas explicações: guarda o nome visto (ref) quando está certo, e o aviso quando não está. */
export function aplicar(notes: Hotspot[], c: Conferencia, agora: number): Hotspot[] {
  if (c.inconclusivo) return notes;
  const por = new Map(c.itens.map((x) => [x.id, x]));
  return notes.map((n) => {
    const a = por.get(n.id);
    if (!a) return n;
    if (a.st === 'ok') { const { chk: _fora, ...resto } = n; void _fora; return { ...resto, ref: n.ref || a.nome || n.target }; }
    return { ...n, chk: { st: a.st, em: agora, ...(a.sug ? { sug: a.sug } : {}) } };
  });
}
/** Aceita a sugestão: a explicação passa a apontar para o nome novo. */
export function aceitar(n: Hotspot): Hotspot {
  if (!n.chk?.sug) return n;
  const { chk, ...resto } = n;
  return { ...resto, target: chk.sug, ref: chk.sug, title: mesmoNome(n.title, n.target ?? '') ? chk.sug! : n.title };
}
/** "Está certo, fica escondido": não confere mais esta explicação (botão dentro de menu, por exemplo). */
export function ignorar(n: Hotspot): Hotspot { const { chk: _fora, ...resto } = n; void _fora; return { ...resto, oculto: true }; }

/**
 * O que o sistema ganhou de novo: nomes clicáveis que não existiam na conferência anterior e ainda não têm explicação.
 * Na primeira conferência não há com o que comparar, então nada é novidade.
 */
export function novidades(vistos: string[] | undefined, nomes: string[], notes: Hotspot[], antigos: string[] = []): string[] {
  const agora = new Set(nomes.map(semNum));
  const explicados = new Set(notes.flatMap((n) => [n.target, n.ref]).filter(Boolean).map((x) => semNum(x!)));
  const antes = new Set((vistos ?? []).map(semNum));
  const out: string[] = []; const ja = new Set<string>();
  const entra = (n: string) => { const k = semNum(n); if (!k || ja.has(k) || explicados.has(k) || !agora.has(k)) return; ja.add(k); out.push(n); };
  antigos.forEach(entra);                                   // novidades de antes que continuam na tela e sem explicação
  if (vistos) nomes.forEach((n) => { if (!antes.has(semNum(n))) entra(n); });
  return out.slice(0, 20);
}
export const desatualizadas = (t: WebTab) => t.notes.filter((n) => n.chk && !n.oculto).length;
export const resumoConf = (tabs: WebTab[]) => ({ ruins: tabs.reduce((s, t) => s + desatualizadas(t), 0), em: Math.max(0, ...tabs.map((t) => t.conf?.em ?? 0)) });

export function haQuanto(em: number, agora: number) {
  if (!em) return 'nunca conferido';
  const min = Math.max(0, Math.round((agora - em) / 60000));
  if (min < 1) return 'conferido agora';
  if (min < 60) return `conferido há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `conferido há ${h} h`;
  const d = Math.round(h / 24);
  return `conferido há ${d} ${d === 1 ? 'dia' : 'dias'}`;
}

/* ---------------- Treinamento guiado ---------------- */
export type Acao = 'clicar' | 'preencher' | 'apontar' | 'ver';
/** O que a pessoa precisa fazer neste passo. Sem alvo não dá para exigir clique: vira leitura. */
export const acaoDe = (n: Hotspot): Acao => (!n.target && (n.x == null || n.y == null) ? 'ver' : n.acao ?? 'clicar');
export const ACOES: { v: Acao; t: string; d: string }[] = [
  { v: 'clicar', t: 'Clicar', d: 'A pessoa clica no lugar certo e o clique vale no sistema.' },
  { v: 'preencher', t: 'Preencher', d: 'A pessoa clica no campo, digita e avança.' },
  { v: 'apontar', t: 'Apontar (sem clicar)', d: 'A pessoa mostra onde é, mas o Trama não clica no sistema. Use em botões perigosos, como Excluir.' },
  { v: 'ver', t: 'Só ler', d: 'A pessoa lê a explicação e avança.' },
];
/** O ponto clicado (px da página) está dentro do alvo? Folga de 6 px. */
export const dentroDe = (p: { x: number; y: number }, b: { x: number; y: number; w: number; h: number } | null, folga = 6) =>
  !!b && p.x >= b.x - folga && p.x <= b.x + b.w + folga && p.y >= b.y - folga && p.y <= b.y + b.h + folga;

export type Andamento = { i: number; certos: number; erros: number; pulados: number; ajuda: number; errosNoPasso: number; t0: number };
export const comecar = (agora: number): Andamento => ({ i: 0, certos: 0, erros: 0, pulados: 0, ajuda: 0, errosNoPasso: 0, t0: agora });
export const errou = (a: Andamento): Andamento => ({ ...a, erros: a.erros + 1, errosNoPasso: a.errosNoPasso + 1 });
/** Na prova, a marca só aparece depois de 2 erros no mesmo passo (e conta como ajuda). */
export const mostraOnde = (modo: Treino['modo'], a: Andamento) => modo === 'guiado' || a.errosNoPasso >= 2;
export const avancar = (a: Andamento, como: 'certo' | 'pulou', modo: Treino['modo']): Andamento => ({
  ...a, i: a.i + 1, errosNoPasso: 0,
  certos: a.certos + (como === 'certo' ? 1 : 0), pulados: a.pulados + (como === 'pulou' ? 1 : 0),
  ajuda: a.ajuda + (como === 'certo' && modo === 'prova' && a.errosNoPasso >= 2 ? 1 : 0),
});
export function fechar(a: Andamento, total: number, quem: string, aba: string, modo: Treino['modo'], agora: number, id: string): Treino {
  return { id, quem: quem.slice(0, 60), aba, em: agora, seg: Math.max(1, Math.round((agora - a.t0) / 1000)), passos: total, certos: a.certos, erros: a.erros, pulados: a.pulados, ajuda: a.ajuda, modo };
}
/** Passou: fez todos os passos; na prova, sem pular e com no máximo 1 erro a cada 5 passos. */
export const passou = (t: Treino) => t.certos === t.passos && (t.modo === 'guiado' || t.erros <= Math.max(1, Math.floor(t.passos / 5)));
/** O melhor resultado de cada pessoa em cada aba (prova aprovada vale mais que guiado; depois, o mais recente). */
export function porPessoa(treinos: Treino[], aba?: string) {
  const nota = (t: Treino) => (passou(t) ? 2 : 0) + (t.modo === 'prova' ? 1 : 0);
  const m = new Map<string, Treino>();
  for (const t of treinos) {
    if (aba && t.aba !== aba) continue;
    const k = `${t.quem.toLowerCase()}|${t.aba}`, a = m.get(k);
    if (!a || nota(t) > nota(a) || (nota(t) === nota(a) && t.em > a.em)) m.set(k, t);
  }
  return [...m.values()].sort((a, b) => b.em - a.em);
}
export const guardar = (treinos: Treino[] | undefined, t: Treino) => [...(treinos ?? []), t].slice(-200);
export const tempo = (seg: number) => (seg < 60 ? `${seg} s` : `${Math.floor(seg / 60)} min ${seg % 60 ? `${seg % 60} s` : ''}`.trim());
