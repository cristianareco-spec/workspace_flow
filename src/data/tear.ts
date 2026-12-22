/**
 * Tear (0.42): como um mutirão vira desenho. Contas puras, sem tela.
 * Em tecelagem, "trama" é o fio que atravessa e "urdume" são os fios parados que ele cruza. Aqui cada novelo puxa o
 * fio dele da esquerda para a direita, cada tarefa é um nó no caminho, e o que uma tarefa entrega para outra é um fio
 * que desce (ou sobe) até ela. Dois nós na mesma coluna podem acontecer ao mesmo tempo. No fim dos fios fica a malha:
 * cada tarefa pronta é uma carreira na cor de quem fez.
 */
import { foiParada, podeReceber, type Mutirao, type Tarefa } from './mutirao.ts';
import { resumir, type Novelo, type Trabalho } from './novelos.ts';

/** Medidas do desenho, em px. O fio passa a `fio` do topo da faixa: em cima dele cabe a pelúcia, embaixo o texto. */
export const TEAR = { inicio: 156, fio: 74, passo: { min: 164, bom: 204, max: 264 }, nome: 206, raio: 18, pente: 34 } as const;

/** Altura de cada faixa: cabe a pelúcia, o nó, o nome inteiro da tarefa mais comprida e o que está acontecendo. */
function alturaDaFaixa(ts: Tarefa[], passo: number): number {
  const cabe = Math.floor((Math.min(passo - 22, TEAR.nome) - 12) / 7.7); // letras por linha, com folga
  const linhas = (nome: string) => { let l = 1, usou = 0; for (const p of nome.split(/\s+/)) { if (usou && usou + 1 + p.length > cabe) { l++; usou = 0; } usou += (usou ? 1 : 0) + p.length; while (usou > cabe) { l++; usou -= cabe; } } return l; };
  return TEAR.fio + 26 + 18 * Math.max(2, Math.min(6, ...[Math.max(0, ...ts.map((t) => linhas(t.titulo)))])) + 36;
}

/* ---------- Onde fica cada nó ---------- */
/** A coluna de cada tarefa: depois de tudo o que ela espera, e uma por vez para o mesmo novelo. */
export function colunas(ts: Tarefa[]): Map<string, number> {
  const nivel = new Map<string, number>();
  const fundo = (t: Tarefa): number => {
    const v = nivel.get(t.id);
    if (v !== undefined) return v;
    nivel.set(t.id, 0); // plano salvo com volta não trava o app
    const k = 1 + Math.max(-1, ...t.depende.map((d) => ts.find((x) => x.id === d)).filter((x): x is Tarefa => !!x).map(fundo));
    nivel.set(t.id, k);
    return k;
  };
  ts.forEach(fundo);
  const col = new Map<string, number>(), ultima = new Map<string, number>();
  for (const { t } of ts.map((t, i) => ({ t, i, n: nivel.get(t.id)! })).sort((a, b) => a.n - b.n || a.i - b.i)) {
    const c = Math.max(0, (ultima.get(t.novelo) ?? -1) + 1, ...t.depende.map((d) => (col.get(d) ?? -1) + 1));
    col.set(t.id, c); ultima.set(t.novelo, c);
  }
  // Na ordem do plano, para quem percorre.
  return new Map(ts.map((t) => [t.id, col.get(t.id)!]));
}

export type Estacao = { id: string; faixa: number; col: number; x: number; y: number };
export type Ponto = [number, number];
/** Um fio que passa de um novelo para outro: o resultado de `de` chegando em `para`. */
export type Ramal = { id: string; de: string; para: string; novelo: string; pontos: Ponto[] };
export type Faixa = { novelo: string; y: number; tarefas: string[] };
export type Desenho = { faixas: Faixa[]; /** Altura de cada faixa. */ faixa: number; cols: number; passo: number; /** Onde os fios acabam e entram na malha. */ fim: number; largura: number; altura: number; estacoes: Record<string, Estacao>; ramais: Ramal[] };

/** Esperas que o desenho precisa mostrar: a que já se vê por um caminho mais comprido sai. */
function esperasDiretas(ts: Tarefa[]): { de: string; para: string }[] {
  const por = new Map(ts.map((t) => [t.id, t]));
  const alcanca = (de: string, alvo: string, visto: Set<string>): boolean => {
    if (visto.has(de)) return false;
    visto.add(de);
    return (por.get(de)?.depende ?? []).some((d) => d === alvo || alcanca(d, alvo, visto));
  };
  return ts.flatMap((t) => [...new Set(t.depende)].filter((d) => por.has(d) && d !== t.id && !t.depende.some((o) => o !== d && por.has(o) && alcanca(o, d, new Set([t.id])))).map((de) => ({ de, para: t.id })));
}

/** A ordem das faixas que faz os fios andarem menos. No empate, a ordem em que os novelos foram chamados. */
function ordenar(quem: string[], pares: [string, string][]): string[] {
  if (quem.length < 3 || quem.length > 6 || !pares.length) return quem;
  let melhor = quem, custo = Infinity;
  const ver = (feito: string[], falta: string[]) => {
    if (!falta.length) {
      const c = pares.reduce((s, [a, b]) => s + Math.abs(feito.indexOf(a) - feito.indexOf(b)), 0);
      if (c < custo) { custo = c; melhor = feito; }
      return;
    }
    falta.forEach((x, i) => ver([...feito, x], [...falta.slice(0, i), ...falta.slice(i + 1)]));
  };
  ver([], quem);
  return melhor;
}

/** Monta o desenho para uma largura. Com tarefas demais, a largura cresce: o texto nunca é espremido. */
export function desenharTear(ts: Tarefa[], participantes: string[], largura: number): Desenho {
  const col = colunas(ts), cols = ts.length ? Math.max(...col.values()) + 1 : 3;
  const passo = Math.round(Math.max(TEAR.passo.min, Math.min(TEAR.passo.max, (largura - TEAR.inicio - TEAR.pente) / cols)));
  const diretas = esperasDiretas(ts), dono = (id: string) => ts.find((t) => t.id === id)!.novelo;
  const entre = diretas.filter((d) => dono(d.de) !== dono(d.para));
  const com = ts.length ? [...participantes.filter((p) => ts.some((t) => t.novelo === p)), ...new Set(ts.map((t) => t.novelo).filter((n) => !participantes.includes(n)))] : participantes;
  const alt = alturaDaFaixa(ts, passo);
  const faixas: Faixa[] = ordenar(com, entre.map((d) => [dono(d.de), dono(d.para)])).map((novelo, i) => ({
    novelo, y: i * alt + TEAR.fio, tarefas: ts.filter((t) => t.novelo === novelo).map((t) => t.id).sort((a, b) => col.get(a)! - col.get(b)!),
  }));
  const estacoes: Record<string, Estacao> = {};
  for (const t of ts) {
    const faixa = faixas.findIndex((f) => f.novelo === t.novelo), c = col.get(t.id)!;
    estacoes[t.id] = { id: t.id, faixa, col: c, x: Math.round(TEAR.inicio + passo * (c + 0.5)), y: faixas[faixa].y };
  }
  // Com poucas tarefas, os fios esticam até a malha em vez de acabar no meio do caminho.
  const fim = Math.round(Math.max(TEAR.inicio + passo * cols, largura - TEAR.pente));
  return { faixas, faixa: alt, cols, passo, fim, largura: fim + TEAR.pente, altura: Math.max(1, faixas.length) * alt, estacoes, ramais: ligar(entre, estacoes, passo, alt, dono) };
}

/** O caminho de cada fio entre faixas. Desce ou sobe no vão entre as colunas; se pula colunas, anda entre as faixas. */
function ligar(entre: { de: string; para: string }[], est: Record<string, Estacao>, passo: number, alt: number, dono: (id: string) => string): Ramal[] {
  // Cada vão e cada corredor guarda quem passa nele: assim dois fios nunca ficam um em cima do outro.
  const vaos = new Map<number, string[]>(), corredores = new Map<number, string[]>();
  const poe = (m: Map<number, string[]>, k: number, id: string) => { const l = m.get(k); if (l) l.push(id); else m.set(k, [id]); };
  const ordem = [...entre].sort((p, q) => est[p.de].col - est[q.de].col || est[p.de].y - est[q.de].y || est[p.para].col - est[q.para].col || est[p.para].y - est[q.para].y);
  for (const e of ordem) {
    const a = est[e.de], b = est[e.para], id = `${e.de}>${e.para}`;
    if (b.col <= a.col) continue; // só em plano estragado
    poe(vaos, a.col, id + '|s');
    if (b.col > a.col + 1) { poe(vaos, b.col - 1, id + '|c'); poe(corredores, b.y > a.y ? b.faixa : b.faixa + 1, id); }
  }
  const lugar = (m: Map<number, string[]>, k: number, id: string, d: number) => { const l = m.get(k)!; return (l.indexOf(id) - (l.length - 1) / 2) * Math.min(d, (passo * 0.42) / l.length); };
  return ordem.flatMap((e): Ramal[] => {
    const a = est[e.de], b = est[e.para], id = `${e.de}>${e.para}`;
    if (b.col <= a.col) return [];
    const meio = (c: number) => TEAR.inicio + passo * (c + 1);
    const x1 = Math.round(meio(a.col) + lugar(vaos, a.col, id + '|s', 13));
    let pontos: Ponto[];
    if (b.col === a.col + 1) pontos = [[a.x, a.y], [x1, a.y], [x1, b.y], [b.x, b.y]];
    else {
      const x2 = Math.round(meio(b.col - 1) + lugar(vaos, b.col - 1, id + '|c', 13)), k = b.y > a.y ? b.faixa : b.faixa + 1;
      const yc = Math.round(k * alt + lugar(corredores, k, id, 9));
      pontos = [[a.x, a.y], [x1, a.y], [x1, yc], [x2, yc], [x2, b.y], [b.x, b.y]];
    }
    return [{ id, de: e.de, para: e.para, novelo: dono(e.de), pontos }];
  });
}

/* ---------- O fio como desenho ---------- */
type Trecho = { n: number; em: (s: number) => { x: number; y: number; a: number }; d: string };
/** Parte uma linha quebrada em retas e cantos redondos. */
function trechos(p: Ponto[], raio: number): Trecho[] {
  const out: Trecho[] = [];
  let de = p[0];
  const reta = (a: Ponto, b: Ponto) => {
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (n < 0.01) return;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    out.push({ n, d: `L${b[0]} ${b[1]}`, em: (s) => ({ x: a[0] + Math.cos(ang) * s, y: a[1] + Math.sin(ang) * s, a: ang }) });
  };
  for (let i = 1; i < p.length - 1; i++) {
    const c = p[i], u = [c[0] - p[i - 1][0], c[1] - p[i - 1][1]], v = [p[i + 1][0] - c[0], p[i + 1][1] - c[1]], lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]);
    if (lu < 0.01 || lv < 0.01) continue;
    const r = Math.min(raio, lu / 2, lv / 2), d1 = [u[0] / lu, u[1] / lu], d2 = [v[0] / lv, v[1] / lv], gira = d1[0] * d2[1] - d1[1] * d2[0];
    if (Math.abs(gira) < 0.01) continue;
    const a: Ponto = [c[0] - d1[0] * r, c[1] - d1[1] * r], b: Ponto = [c[0] + d2[0] * r, c[1] + d2[1] * r], o = [a[0] + d2[0] * r, a[1] + d2[1] * r], ini = Math.atan2(a[1] - o[1], a[0] - o[0]), sinal = Math.sign(gira);
    reta(de, a);
    out.push({ n: (r * Math.PI) / 2, d: `A${r} ${r} 0 0 ${sinal > 0 ? 1 : 0} ${b[0]} ${b[1]}`, em: (s) => { const t = ini + (sinal * s) / r; return { x: o[0] + Math.cos(t) * r, y: o[1] + Math.sin(t) * r, a: t + (sinal * Math.PI) / 2 }; } });
    de = b;
  }
  reta(de, p[p.length - 1]);
  return out;
}
export const caminhoDo = (p: Ponto[], raio: number = TEAR.raio) => `M${p[0][0]} ${p[0][1]}${trechos(p, raio).map((t) => t.d).join('')}`;
export const medirFio = (p: Ponto[], raio: number = TEAR.raio) => trechos(p, raio).reduce((s, t) => s + t.n, 0);
/** As marcas da torção da lã ao longo do fio: risquinhos inclinados, um a cada `cada` px. */
export function torcao(p: Ponto[], raio: number = TEAR.raio, cada = 6, grosso = 7): string {
  const f = (v: number) => Math.round(v * 10) / 10;
  let resto = cada / 2, d = '';
  for (const t of trechos(p, raio)) {
    let s = resto;
    for (; s <= t.n; s += cada) {
      const q = t.em(s), cx = Math.cos(q.a), cy = Math.sin(q.a), n = grosso / 2, k = grosso * 0.22;
      d += `M${f(q.x + cy * n - cx * k)} ${f(q.y - cx * n - cy * k)}L${f(q.x - cy * n + cx * k)} ${f(q.y + cx * n + cy * k)}`;
    }
    resto = s - t.n;
  }
  return d;
}

/* ---------- Onde cada novelo está ---------- */
/** Quanto ele fica ao lado de um nó que já terminou, para não tapar. */
const AO_LADO = 46;
/** `x`: onde o novelo está. `ate`: até onde o fio dele já chegou (voltar para arrumar não desmancha o que foi feito). */
export function lugarDoNovelo(d: Desenho, ts: Tarefa[], novelo: string): { x: number; tarefa?: string; ate: number } {
  const suas = ts.filter((t) => t.novelo === novelo && d.estacoes[t.id]).sort((a, b) => d.estacoes[a.id].x - d.estacoes[b.id].x);
  const passou = suas.filter((t) => t.estado === 'pronta' || t.estado === 'falhou' || t.estado === 'fazendo'), ultima = passou[passou.length - 1];
  if (!ultima) return { x: TEAR.inicio - 34, ate: TEAR.inicio - 34 };
  const xu = d.estacoes[ultima.id].x, faz = suas.find((t) => t.estado === 'fazendo');
  if (faz) return { x: d.estacoes[faz.id].x, tarefa: faz.id, ate: xu };
  // Terminou tudo: leva o fio até a malha e fica ali, olhando.
  if (suas.every((t) => t.estado === 'pronta')) return { x: d.fim - 6, tarefa: ultima.id, ate: d.fim };
  // O fio partiu na frente dele: fica em cima do que restou.
  if (ultima.estado === 'falhou') return { x: xu - AO_LADO, tarefa: ultima.id, ate: xu };
  return { x: xu + AO_LADO, tarefa: ultima.id, ate: xu + AO_LADO };
}

/* ---------- A malha da entrega ---------- */
export type LinhaDoPano = { id: string; novelo: string; como: 'tecida' | 'frouxa' | 'partida' | 'tecendo' | 'vazia' };
/** Uma carreira por tarefa, na ordem do tempo, na cor de quem fez: a malha de cada mutirão é só dele. */
export function linhasDoPano(ts: Tarefa[]): LinhaDoPano[] {
  const col = colunas(ts);
  return ts.map((t, i) => ({ t, i })).sort((a, b) => col.get(a.t.id)! - col.get(b.t.id)! || a.i - b.i).map(({ t }) => ({
    id: t.id, novelo: t.novelo, como: t.estado === 'pronta' ? (t.ressalvas?.length ? 'frouxa' : 'tecida') : t.estado === 'falhou' && !foiParada(t) ? 'partida' : t.estado === 'fazendo' ? 'tecendo' : 'vazia',
  }));
}

/** Altura de cada carreira da malha, em pontos inteiros (o desenho do ponto nunca é cortado no meio). */
export function alturaDaCarreira(n: number, cabe: number, ponto = 10): number {
  return Math.max(2, Math.min(5, Math.floor(cabe / Math.max(1, n) / ponto))) * ponto;
}

/* ---------- Palavras ---------- */
export const juntar = (l: string[]) => (l.length < 2 ? l[0] ?? '' : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
/** 312000 → "312 mil"; 1500000 → "1,5 milhão". */
export function numeroCurto(n: number): string {
  if (n < 1000) return String(Math.round(n));
  if (n < 999_500) return `${Math.round(n / 1000)} mil`;
  const m = Math.round(n / 100_000) / 10;
  return `${m.toLocaleString('pt-BR')} ${m < 2 ? 'milhão' : 'milhões'}`;
}
export function duracao(ms: number): string {
  const m = Math.floor(ms / 60_000), h = Math.floor(m / 60);
  return m < 1 ? 'menos de 1 min' : h < 1 ? `${m} min` : m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}
const horaDe = (t: number, agora: number) => {
  const d = new Date(t), hoje = d.toDateString() === new Date(agora).toDateString();
  return `${hoje ? '' : `${d.toLocaleDateString('pt-BR', { weekday: 'long' })}, `}às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ponto = (s: string) => { const t = s.trim(); return !t || /[.?!…:]$/.test(t) ? t : `${t}.`; };
const conta = (n: number, um: string, uns: string) => `${n} ${n === 1 ? um : uns}`;

/* ---------- Chamar a turma ---------- */
/** Quem já vem marcado ao abrir: quem faz tarefa, até quatro, com quem tem equipe na frente. É ele que lidera. */
export function turmaInicial(novelos: Novelo[]): { lider?: string; participantes: string[]; fiscal?: string } {
  const faz = novelos.map((n, i) => ({ n, i, eq: n.equipe?.length ?? 0 })).filter((x) => podeReceber(x.n)).sort((a, b) => b.eq - a.eq || a.i - b.i).map((x) => x.n.id);
  return { lider: faz[0], participantes: faz.slice(0, 4), fiscal: novelos.find((n) => n.oficio === 'fiscal')?.id };
}
/** O que cada novelo já gastou em trabalhos parecidos com uma tarefa: sem planos, conferências, rondas nem o total de um mutirão. */
export const historicoDeGasto = (trabalhos: Trabalho[]) => trabalhos
  .filter((t) => (t.status === 'concluido' || t.status === 'aprovado' || t.status === 'revisao') && !t.mutirao && !t.planeja && !t.fiscal && !t.plantao && t.usados.tokens > 0)
  .map((t) => ({ novelo: t.novelo, tokens: t.usados.tokens }));

/* ---------- O que a pessoa precisa saber agora ---------- */
export type Momento = 'planejando' | 'aprovar' | 'rodando' | 'pergunta' | 'pausado' | 'conferindo' | 'revisar' | 'aprovado' | 'desfeito' | 'falhou' | 'parado' | 'pronto';
/** Alguém parou e espera a resposta da pessoa. */
export type Pedido = { trabalho: string; novelo: string; tarefa?: string; texto: string; ferramenta: string; detalhe?: string; em: number };
export type SituacaoDoTear = { momento: Momento; titulo: string; texto?: string; /** Quem está em cena (ids). */ quem: string[]; pedidos: Pedido[] };

/** As perguntas abertas de quem trabalha neste mutirão, inclusive ajudantes. Quem perguntou primeiro vem primeiro. */
export function pedidosDo(raiz: Trabalho, todos: Trabalho[]): Pedido[] {
  const por = new Map(todos.map((t) => [t.id, t])), ts = raiz.mutirao?.tarefas ?? [], out: Pedido[] = [];
  for (const t of todos) {
    if (t.id === raiz.id || t.status !== 'esperando' || !t.pergunta) continue;
    let r: Trabalho | undefined = t, topo = t.id;
    for (let i = 0; i < 8 && r?.pai && r.pai !== raiz.id; i++) { r = por.get(r.pai); topo = r?.id ?? topo; }
    if (r?.pai !== raiz.id) continue;
    out.push({
      trabalho: t.id, novelo: t.novelo, tarefa: ts.find((x) => x.trabalho === topo)?.id, texto: t.pergunta.texto, ferramenta: t.pergunta.ferramenta, detalhe: t.pergunta.detalhe,
      // O instante da pergunta é o do último passo de quem perguntou.
      em: t.passos.length ? Math.max(...t.passos.map((p) => p.at)) : t.inicio,
    });
  }
  return out.sort((a, b) => a.em - b.em);
}

const nomeDe = (novelos: Pick<Novelo, 'id' | 'nome'>[]) => (id: string) => novelos.find((n) => n.id === id)?.nome ?? 'Um novelo dispensado';
const ultimoPasso = (t?: Trabalho) => t?.passos.filter((p) => p.tipo !== 'pensou').sort((a, b) => b.at - a.at)[0]?.texto;

/** A frase do topo: o que está acontecendo, em palavras de gente. Só diz o que é verdade agora. */
export function situacaoDo(raiz: Trabalho, todos: Trabalho[], novelos: Pick<Novelo, 'id' | 'nome'>[], agora: number): SituacaoDoTear {
  const m = raiz.mutirao!, nome = nomeDe(novelos), ts = m.tarefas, pedidos = pedidosDo(raiz, todos);
  const diz = (momento: Momento, titulo: string, texto?: string, quem: string[] = []): SituacaoDoTear => ({ momento, titulo, texto, quem, pedidos });
  if (raiz.status === 'aprovado') return diz('aprovado', 'Aprovado.');
  if (raiz.status === 'desfeito') return diz('desfeito', 'Tudo foi desfeito.');
  if (raiz.status === 'falhou') return diz('falhou', 'Não deu certo.', ponto((raiz.resposta ?? '').split('\n')[0]) || undefined, [m.lider]);
  if (raiz.status === 'revisao') {
    const k = ts.filter((t) => t.estado === 'pronta').length;
    return diz('revisar', k === ts.length ? 'Pronto para você revisar.' : k ? `${k === 1 ? 'Ficou pronta' : 'Ficaram prontas'} ${k} de ${ts.length} tarefas.` : 'Nenhuma tarefa ficou pronta.');
  }
  if (raiz.status === 'parado') return diz('parado', 'Você parou este mutirão.');
  if (raiz.status === 'concluido' || m.fase === 'fim') return diz('pronto', 'Pronto.');
  if (pedidos.length) return diz('pergunta', `${nome(pedidos[0].novelo)} precisa de você.`, ponto(pedidos[0].texto), [pedidos[0].novelo]);
  const fazendo = ts.filter((t) => t.estado === 'fazendo'), quem = [...new Set(fazendo.map((t) => t.novelo))];
  if (m.pausa) {
    const p = m.pausa, volta = p.volta && p.volta > agora ? `Volta ${horaDe(p.volta, agora)} e o trabalho continua sozinho.` : undefined;
    const titulo = { voce: 'Pausado por você.', limite: 'A sua assinatura chegou no limite.', conta: 'A IA está desconectada.', orcamento: 'O gasto combinado acabou.', fechou: 'O trama fechou no meio do trabalho.' }[p.motivo];
    const texto = quem.length ? `${juntar(quem.map(nome))} ${quem.length === 1 ? 'termina o que começou' : 'terminam o que começaram'} e nada novo começa.` : p.motivo === 'limite' ? volta ?? 'O trabalho espera por você para continuar.' : undefined;
    return diz('pausado', titulo, texto, quem);
  }
  if (m.fase === 'planejando') {
    const f = todos.filter((t) => t.pai === raiz.id && t.planeja).sort((a, b) => b.inicio - a.inicio)[0];
    return diz('planejando', `${nome(m.lider)} está montando o plano.`, ponto(ultimoPasso(f) ?? '') || undefined, [m.lider]);
  }
  if (m.fase === 'aprovar') {
    const donos = [...new Set(ts.map((t) => t.novelo))].sort((a, b) => ordemDe(m, a) - ordemDe(m, b));
    return diz('aprovar', 'O plano está pronto para você ver.', `${conta(ts.length, 'tarefa', 'tarefas')} para ${juntar(donos.map(nome))}. Nada começa antes do seu sim.`, donos);
  }
  if (m.fase === 'conferindo') return diz('conferindo', `${nome(m.fiscal ?? '')} está conferindo a entrega.`, undefined, m.fiscal ? [m.fiscal] : []);
  if (quem.length) return diz('rodando', `${juntar(quem.map(nome))} ${quem.length === 1 ? 'está' : 'estão'} trabalhando.`, `${juntar(fazendo.map((t) => t.titulo))}.`, quem);
  const espera = ts.filter((t) => t.estado === 'esperando' && (t.depoisDe ?? 0) > agora).map((t) => t.depoisDe!);
  if (espera.length) return diz('rodando', 'Uma pausa curta antes de tentar de novo.', `${maiuscula(horaDe(Math.min(...espera), agora))}.`);
  return diz('rodando', 'Esperando um novelo ficar livre.');
}
const ordemDe = (m: Mutirao, id: string) => { const i = m.participantes.indexOf(id); return i < 0 ? 99 : i; };

export type TomDaLinha = 'calmo' | 'agora' | 'pede' | 'ok' | 'aviso' | 'erro';
/** A linha embaixo do título de cada tarefa. `trabalhos`: os que rodaram ou rodam para ela. */
export function linhaDaTarefa(m: Mutirao, t: Tarefa, trabalhos: Trabalho[], novelos: Pick<Novelo, 'id' | 'nome'>[], agora: number): { texto: string; tom: TomDaLinha } {
  if (t.estado === 'falhou') return foiParada(t) ? { texto: 'Parada', tom: 'calmo' } : { texto: 'Não deu certo', tom: 'erro' };
  if (t.estado === 'pulada') return { texto: 'Não rodou', tom: 'calmo' };
  if (t.estado === 'fazendo') {
    const f = trabalhos.find((x) => x.id === t.trabalho);
    return f?.status === 'esperando' && f.pergunta ? { texto: 'Esperando você', tom: 'pede' } : { texto: ultimoPasso(f) ?? 'Começando', tom: 'agora' };
  }
  if (t.estado === 'pronta') {
    if (t.ressalvas?.length) return { texto: `Faltou arrumar ${conta(t.ressalvas.length, 'ponto', 'pontos')}`, tom: 'aviso' };
    const r = trabalhos.filter((x) => t.trabalhos.includes(x.id) && x.status !== 'desfeito').map((x) => resumir(x.reg)).reduce((a, x) => ({ c: a.c + x.criados, m: a.m + x.mudados, x: a.x + x.apagados }), { c: 0, m: 0, x: 0 });
    const partes = [r.c && conta(r.c, 'criado', 'criados'), r.m && conta(r.m, 'mudado', 'mudados'), r.x && conta(r.x, 'apagado', 'apagados')].filter((x): x is string => !!x);
    return { texto: juntar(partes) || 'Pronta', tom: 'ok' };
  }
  if (t.consertar?.length) return { texto: 'Vai voltar para arrumar', tom: 'calmo' };
  if ((t.depoisDe ?? 0) > agora) return { texto: `Tenta de novo ${horaDe(t.depoisDe!, agora)}`, tom: 'aviso' };
  const falta = t.depende.map((d) => m.tarefas.find((x) => x.id === d)).filter((x): x is Tarefa => !!x && x.estado !== 'pronta');
  if (!falta.length) return { texto: 'Na vez', tom: 'calmo' };
  const outros = [...new Set(falta.filter((x) => x.novelo !== t.novelo).map((x) => x.novelo))].map(nomeDe(novelos));
  return { texto: outros.length ? `Espera ${juntar(outros)}` : 'Em seguida', tom: 'calmo' };
}
