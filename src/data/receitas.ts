/**
 * Receitas (0.42): um mutirão que deu certo, guardado para usar de novo. Regras puras.
 * A receita não leva nada do quadro antigo: sem ids, sem resultados e sem o nome de quem fez. O que muda de uma vez
 * para outra vira um campo ({{cliente}}), que a pessoa preenche, ou o card que chegou (rituais.ts).
 * Usar uma receita não gasta IA para planejar: o plano já está pronto e passa pela mesma conferência do plano da IA.
 */
import { chaveDe, MAX_TAREFAS, normChecagem, ORCAMENTO, planoDe, podeReceber, type Checagem, type Tarefa } from './mutirao.ts';
import { oficio, type Novelo, type Trabalho } from './novelos.ts';

export const MAX_RECEITAS = 60;
export type CampoReceita = { chave: string; nome: string; exemplo?: string; /** Pode ficar em branco. */ opcional?: true };
export type TarefaReceita = { id: string; titulo: string; pedido: string; oficio: string; /** Quem fez da última vez: tem a preferência se ainda estiver na equipe. */ novelo?: string; depende: string[]; pronto?: string; conferir: Checagem[] };
export type Receita = {
  id: string; nome: string; descricao?: string; area?: string; objetivo: string; campos: CampoReceita[]; tarefas: TarefaReceita[];
  fiscal: boolean; orcamento: number;
  /** Veio pronta no trama ou foi salva pela pessoa. */
  origem: 'trama' | 'sua';
  criada: number;
  /** Sobe quando o plano muda: o que foi aprovado antes não vale para o plano novo. */
  versao: number;
  /** Entregas aprovadas com ela, nesta versão. A partir da primeira, um ritual pode usar sem perguntar de novo. */
  aprovadas: number;
  /** Quanto cada entrega aprovada gastou (as últimas): é daí que sai a previsão, nunca de chute. */
  gastos: number[];
};

const txt = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim().slice(0, n).trimEnd();
const linha = (v: unknown, n: number) => txt(v, n * 2).replace(/\s+/g, ' ').slice(0, n).trimEnd();
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
function semVazio<T extends object>(o: T): T { for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined) delete o[k]; return o; }

/* ---------- Campos ---------- */
const CAMPO = /\{\{\s*([\p{L}\p{N} _-]{1,60}?)\s*\}\}/gu;
/** "Nome do Cliente" → nome_do_cliente: o que se escreve entre chaves não depende de acento nem de maiúscula. */
export const chaveCampo = (v: unknown) => chaveDe(v).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
const nomeCampo = (chave: string) => { const s = chave.replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };
/** Troca os campos pelos valores, uma vez só: um valor que tenha chaves dentro não é lido de novo. */
export const preencher = (texto: string, valores: Record<string, string>) => texto.replace(CAMPO, (_t, k: string) => { const v = valores[chaveCampo(k)]; return v?.trim() ? v : '(não informado)'; });
const textosDaTarefa = (t: TarefaReceita) => [t.titulo, t.pedido, t.pronto ?? '', ...t.conferir.flatMap((c) => [c.fase ?? '', c.campo ?? '', c.contem ?? ''])];
/** Todo campo citado nos textos, na ordem em que aparece, com o nome bonito quando houver. */
function camposCitados(textos: string[], sabidos: CampoReceita[]): CampoReceita[] {
  const out: CampoReceita[] = [];
  for (const t of textos) for (const m of t.matchAll(CAMPO)) {
    const chave = chaveCampo(m[1]);
    if (chave && !out.some((c) => c.chave === chave)) out.push(sabidos.find((c) => c.chave === chave) ?? { chave, nome: nomeCampo(chave) });
  }
  return out;
}

/* ---------- Salvar ---------- */
/**
 * Guarda um mutirão que deu certo. `trocas` diz o que muda de uma vez para outra: o texto como está hoje e o nome do
 * campo ("Padaria da Ana" → Cliente). `nomes` traduz ids de elementos do quadro antigo, que não valem mais, para o título deles.
 */
export function receitaDe(t: Trabalho, p: { id: string; nome: string; descricao?: string; area?: string; trocas?: { texto: string; campo: string }[]; novelos: Novelo[]; nomes?: Record<string, string>; agora: number }): { ok: true; receita: Receita } | { ok: false; motivo: string } {
  const m = t.mutirao;
  if (!m || !m.tarefas.length) return { ok: false, motivo: 'Só dá para guardar um mutirão como receita.' };
  if (t.status !== 'aprovado' && t.status !== 'concluido') return { ok: false, motivo: 'Aprove a entrega primeiro. Receita é do que deu certo.' };
  if (m.tarefas.some((x) => x.estado !== 'pronta')) return { ok: false, motivo: 'Este mutirão teve tarefa que não terminou. Tente de novo a que faltou e guarde depois.' };
  if (!linha(p.nome, 80)) return { ok: false, motivo: 'Dê um nome para a receita.' };
  const trocas = (p.trocas ?? []).map((x) => ({ texto: x.texto.trim(), chave: chaveCampo(x.campo), nome: linha(x.campo, 60) })).filter((x) => x.texto.length > 1 && x.chave).sort((a, b) => b.texto.length - a.texto.length);
  const ids = Object.keys(p.nomes ?? {}).filter((id) => id.length > 1).sort((a, b) => b.length - a.length);
  const limpa = (s0: string) => {
    let s = s0;
    for (const id of ids) {
      if (!s.includes(id)) continue;
      const e = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      // "(id abc)" ao lado do nome só some; um id solto vira o nome do elemento.
      s = s.replace(new RegExp(`\\s*\\((?:[\\p{L}_]*id|elemento|fase|card)?\\s*:?\\s*${e}\\)`, 'giu'), '').replace(new RegExp(`(?<![\\p{L}\\p{N}_-])${e}(?![\\p{L}\\p{N}_-])`, 'gu'), () => `"${p.nomes![id]}"`);
    }
    for (const x of trocas) s = s.split(x.texto).join(`{{${x.chave}}}`);
    return s;
  };
  const tarefas = m.tarefas.map((x): TarefaReceita => semVazio({
    id: x.id, titulo: limpa(x.titulo), pedido: limpa(x.pedido), oficio: p.novelos.find((n) => n.id === x.novelo)?.oficio ?? 'proprio', novelo: x.novelo, depende: [...x.depende],
    pronto: x.pronto ? limpa(x.pronto) : undefined, conferir: x.conferir.map((c) => semVazio({ ...c, fase: c.fase && limpa(c.fase), campo: c.campo && limpa(c.campo), contem: c.contem && limpa(c.contem) })),
  } as TarefaReceita));
  const objetivo = limpa(m.objetivo);
  const receita = normReceita({
    id: p.id, nome: p.nome, descricao: p.descricao, area: p.area, objetivo, campos: camposCitados([objetivo, ...tarefas.flatMap(textosDaTarefa)], trocas.map((x) => ({ chave: x.chave, nome: x.nome }))), tarefas,
    fiscal: !!m.fiscal, orcamento: m.orcamento, origem: 'sua', criada: p.agora, versao: 1, aprovadas: 1, gastos: [m.usados],
  });
  return receita ? { ok: true, receita } : { ok: false, motivo: 'Este mutirão não tem o que guardar.' };
}

/* ---------- Usar ---------- */
/** O que ainda falta preencher. */
export const faltaPreencher = (r: Receita, valores: Record<string, string>) => r.campos.filter((c) => !c.opcional && !valores[c.chave]?.trim());
/** Valores com a chave certa e tamanho de gente. */
export const normValores = (v: Record<string, unknown> | undefined): Record<string, string> => Object.fromEntries(Object.entries(v ?? {}).map(([k, x]) => [chaveCampo(k), txt(x, 2000)]).filter(([k]) => k));

export type PedidoDeReceita = { objetivo: string; tarefas: Tarefa[]; lider: string; participantes: string[]; fiscal?: string; orcamento: number };
/** Monta o mutirão a partir da receita: escolhe quem faz, preenche os campos e confere o plano. */
export function montarReceita(r: Receita, p: { valores?: Record<string, unknown>; novelos: Novelo[] }): { ok: true; pedido: PedidoDeReceita } | { ok: false; erros: string[] } {
  const valores = normValores(p.valores), erros: string[] = [];
  const falta = faltaPreencher(r, valores);
  if (falta.length) erros.push(`Falta preencher: ${falta.map((c) => c.nome).join(', ')}.`);
  const carga = new Map<string, number>(), quem = new Map<string, string>();
  // Quem não existe mais dá lugar a outro do mesmo ofício; entre iguais, o que está com menos tarefas.
  for (const t of r.tarefas) {
    const antigo = p.novelos.find((n) => n.id === t.novelo && podeReceber(n));
    const n = antigo ?? p.novelos.filter((x) => x.oficio === t.oficio && podeReceber(x)).sort((a, b) => (carga.get(a.id) ?? 0) - (carga.get(b.id) ?? 0))[0];
    if (!n) { erros.push(t.oficio === 'proprio' ? `O novelo que fazia "${t.titulo}" não está mais na equipe.` : `Esta receita precisa de um novelo ${oficio(t.oficio)?.nome ?? t.oficio}. Crie um e tente de novo.`); continue; }
    carga.set(n.id, (carga.get(n.id) ?? 0) + 1); quem.set(t.id, n.id);
  }
  if (erros.length) return { ok: false, erros: [...new Set(erros)] };
  const participantes = [...new Set(r.tarefas.map((t) => quem.get(t.id)!))];
  const cheio = (s?: string) => (s ? preencher(s, valores) : s);
  const plano = planoDe({ tarefas: r.tarefas.map((t) => ({ id: t.id, titulo: cheio(t.titulo), pedido: cheio(t.pedido), novelo_id: quem.get(t.id), depende: t.depende, pronto: cheio(t.pronto), conferir: t.conferir.map((c) => ({ ...c, fase: cheio(c.fase), campo: cheio(c.campo), contem: cheio(c.contem) })) })) }, { novelos: p.novelos, participantes });
  if (plano.erros.length) return { ok: false, erros: plano.erros };
  const fiscal = r.fiscal ? p.novelos.find((n) => n.oficio === 'fiscal')?.id : undefined;
  // Lidera quem faz mais tarefas: é a cara da entrega. Sem plano para montar, liderar não custa nada.
  const lider = [...participantes].sort((a, b) => (carga.get(b) ?? 0) - (carga.get(a) ?? 0))[0];
  return { ok: true, pedido: semVazio({ objetivo: preencher(r.objetivo, valores), tarefas: plano.tarefas, lider, participantes, fiscal, orcamento: r.orcamento }) };
}
/** Quanto costuma gastar, pelo que já foi medido (o valor do meio). Sem medida, não chuta. */
export function gastoDaReceita(r: Receita): number | null {
  const g = [...r.gastos].sort((a, b) => a - b);
  return g.length ? Math.round(g.length % 2 ? g[(g.length - 1) / 2] : (g[g.length / 2 - 1] + g[g.length / 2]) / 2) : null;
}
/** Salvar uma mudança: se o plano mudou, ninguém aprovou ainda este plano, e o gasto medido era do outro. */
export function mudarReceita(antes: Receita | undefined, r: Receita): Receita {
  if (!antes) return r;
  const plano = (x: Receita) => JSON.stringify([x.objetivo, x.tarefas.map(({ novelo: _n, ...t }) => t)]);
  if (plano(antes) !== plano(r)) return { ...r, origem: 'sua', versao: antes.versao + 1, aprovadas: 0, gastos: [] };
  const igual: Receita = { ...r, origem: antes.origem, versao: antes.versao, aprovadas: antes.aprovadas, gastos: antes.gastos };
  // Qualquer edição numa pronta (até só o nome) faz dela a versão da pessoa: senão a edição seria coberta pela do app.
  return JSON.stringify(normReceita(igual)) === JSON.stringify(normReceita(antes)) ? antes : { ...igual, origem: 'sua' };
}
/** Uma entrega feita com a receita foi aprovada. */
export const receitaAprovada = (r: Receita, tokens: number): Receita => ({ ...r, aprovadas: r.aprovadas + 1, gastos: tokens > 0 ? [...r.gastos, Math.round(tokens)].slice(-20) : r.gastos });

/* ---------- Guardar no arquivo ---------- */
/** Conserta o que vier do arquivo ou de quem editou. null quando não sobra plano que funcione. */
export function normReceita(r0: unknown): Receita | null {
  const r = (r0 && typeof r0 === 'object' ? r0 : {}) as Record<string, unknown>;
  const id = linha(r.id, 60), nome = linha(r.nome, 80);
  const tarefas = lista(r.tarefas).map((x0): TarefaReceita => {
    const x = (x0 && typeof x0 === 'object' ? x0 : {}) as Record<string, unknown>;
    return semVazio({ id: linha(x.id, 40), titulo: linha(x.titulo, 80), pedido: txt(x.pedido, 4000), oficio: oficio(linha(x.oficio, 40)) ? linha(x.oficio, 40) : 'proprio', novelo: linha(x.novelo, 60) || undefined, depende: lista(x.depende).map((d) => linha(d, 40)).filter(Boolean), pronto: txt(x.pronto, 400) || undefined, conferir: lista(x.conferir).map(normChecagem).filter((c): c is Checagem => !!c).slice(0, 6) } as TarefaReceita);
  }).filter((x) => x.id && x.titulo && x.pedido).slice(0, MAX_TAREFAS);
  const objetivo = txt(r.objetivo, 4000);
  if (!id || !nome || !tarefas.length || !objetivo) return null;
  const vivos = new Set(tarefas.map((t) => t.id));
  for (const t of tarefas) t.depende = t.depende.filter((d) => vivos.has(d) && d !== t.id);
  const sabidos = lista(r.campos).map((c0): CampoReceita => { const c = (c0 && typeof c0 === 'object' ? c0 : {}) as Record<string, unknown>; const chave = chaveCampo(c.chave ?? c.nome); return semVazio({ chave, nome: linha(c.nome, 60) || nomeCampo(chave), exemplo: linha(c.exemplo, 120) || undefined, opcional: c.opcional === true || undefined } as CampoReceita); });
  const n = (v: unknown, a: number, b: number, d: number) => { const x = Math.round(Number(v)); return v != null && Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : d; };
  return semVazio({
    id, nome, descricao: txt(r.descricao, 400) || undefined, area: linha(r.area, 40) || undefined, objetivo, campos: camposCitados([objetivo, ...tarefas.flatMap(textosDaTarefa)], sabidos), tarefas,
    fiscal: r.fiscal === true, orcamento: n(r.orcamento, ORCAMENTO.min, ORCAMENTO.max, ORCAMENTO.padrao), origem: r.origem === 'trama' ? 'trama' : 'sua', criada: n(r.criada, 0, Number.MAX_SAFE_INTEGER, 0),
    versao: n(r.versao, 1, 1e9, 1), aprovadas: n(r.aprovadas, 0, 1e6, 0), gastos: lista(r.gastos).map(Number).filter((x) => Number.isFinite(x) && x > 0).slice(-20),
  } as Receita);
}

/* ---------- Prontas, por área ---------- */
const pronta = (x: Omit<Receita, 'campos' | 'fiscal' | 'orcamento' | 'origem' | 'criada' | 'versao' | 'aprovadas' | 'gastos'> & { campos?: CampoReceita[] }): Receita => normReceita({ campos: [], fiscal: true, orcamento: 800_000, ...x, origem: 'trama', criada: 0, versao: 1, aprovadas: 0, gastos: [] })!;
const c = (nome: string, exemplo: string, opcional?: true): CampoReceita => ({ chave: chaveCampo(nome), nome, exemplo, ...(opcional ? { opcional } : {}) });
const NOTA = (minimo = 1): Checagem => ({ o_que: 'criou', minimo });
/** Poucas e úteis: cada uma só lê e escreve no quadro, nada sai do computador e nada é enviado para ninguém. */
export const RECEITAS_PRONTAS: Receita[] = [
  pronta({
    id: 'r-primeiro-contato', nome: 'Primeiro contato com um cliente', area: 'Vendas', descricao: 'Junta o que já se sabe do cliente e deixa a mensagem e as perguntas prontas para você enviar.',
    objetivo: 'Preparar o primeiro contato com {{cliente}}, com base só no que está no quadro.', campos: [c('Cliente', 'Padaria da Ana')],
    tarefas: [
      { id: 'levantar', titulo: 'Juntar o que já se sabe', oficio: 'corretor', depende: [], conferir: [NOTA()], pedido: 'Leia o quadro e junte numa nota tudo o que já se sabe sobre {{cliente}}: o que pediu, em que fase está, valores e datas. Separe o que está escrito no quadro do que falta descobrir. Não invente nada.', pronto: 'Uma nota com o que se sabe e o que falta saber.' },
      { id: 'mensagem', titulo: 'Escrever a mensagem', oficio: 'corretor', depende: ['levantar'], conferir: [NOTA()], pedido: 'Escreva numa nota um rascunho curto de mensagem para {{cliente}}, usando só o que foi levantado, e de 3 a 5 perguntas para a primeira conversa. É um rascunho para a pessoa ler e enviar: não mande nada para ninguém.', pronto: 'Um rascunho curto e as perguntas da primeira conversa.' },
    ],
  }),
  pronta({
    id: 'r-pipe-em-dia', nome: 'Colocar o pipe em dia', area: 'Processos', descricao: 'Acha o que está parado ou sem informação e diz o próximo passo de cada card.',
    objetivo: 'Deixar claro o que trava cada card do pipe {{pipe}} e qual é o próximo passo.', campos: [c('Pipe', 'Vendas')],
    tarefas: [
      { id: 'travas', titulo: 'Achar o que está travado', oficio: 'despachante', depende: [], conferir: [NOTA()], pedido: 'Leia o pipe {{pipe}} fase por fase. Numa nota, liste os cards parados, atrasados ou com campo obrigatório vazio, com o motivo de cada um. Não mova nem apague nenhum card.', pronto: 'Uma lista com card, fase e motivo.' },
      { id: 'passos', titulo: 'Propor o próximo passo', oficio: 'despachante', depende: ['travas'], conferir: [{ o_que: 'criou', tipo: 'checklist', minimo: 1 }], pedido: 'Com base na lista do que está travado no pipe {{pipe}}, crie um checklist com o próximo passo de cada card, do mais urgente ao menos. Cada item começa com o nome do card. Não mova nenhum card.', pronto: 'Um checklist em ordem de urgência.' },
    ],
  }),
  pronta({
    id: 'r-semana-conteudo', nome: 'Semana de conteúdo', area: 'Marketing', descricao: 'Tira temas dos seus materiais e deixa um rascunho para cada dia.',
    objetivo: 'Montar uma semana de conteúdo sobre {{assunto}} para {{publico}}.', campos: [c('Assunto', 'pão de fermentação natural'), c('Público', 'quem mora no bairro')],
    tarefas: [
      { id: 'temas', titulo: 'Escolher os temas', oficio: 'garimpeiro', depende: [], conferir: [NOTA()], pedido: 'Leia os materiais e o quadro deste espaço e escolha 5 temas sobre {{assunto}} que interessem a {{publico}}. Numa nota, escreva cada tema em uma linha e diga de onde ele saiu. Se não houver material, diga isso na nota e proponha os temas como sugestão.', pronto: 'Cinco temas, cada um com a origem.' },
      { id: 'rascunhos', titulo: 'Escrever os rascunhos', oficio: 'corretor', depende: ['temas'], conferir: [{ o_que: 'criou', tipo: 'nota', minimo: 5 }], pedido: 'Para cada um dos 5 temas escolhidos, crie uma nota com um rascunho de publicação para {{publico}}: a primeira frase, o texto e o convite final. Não invente número, preço nem depoimento: onde faltar, escreva "completar".', pronto: 'Cinco notas, uma para cada tema.' },
    ],
  }),
  pronta({
    id: 'r-comparar', nome: 'Comparar antes de decidir', area: 'Gestão', descricao: 'Põe as opções lado a lado, com prós, contras e o que falta saber.',
    objetivo: 'Ajudar a decidir sobre {{decisao}}, comparando as opções que estão nos materiais e no quadro.', campos: [c('Decisão', 'qual sistema de caixa usar')],
    tarefas: [
      { id: 'levantar', titulo: 'Levantar as opções', oficio: 'garimpeiro', depende: [], conferir: [NOTA()], pedido: 'Leia os materiais e o quadro e levante as opções para decidir {{decisao}}. Numa nota para cada opção, escreva o que ela oferece, o custo e a fonte de cada informação. O que não estiver escrito em lugar nenhum fica como "não informado".', pronto: 'Uma nota por opção, com a fonte.' },
      { id: 'comparar', titulo: 'Comparar lado a lado', oficio: 'garimpeiro', depende: ['levantar'], conferir: [NOTA()], pedido: 'Com as opções levantadas sobre {{decisao}}, crie um card com a comparação lado a lado, os pontos fortes e fracos de cada uma e as perguntas que ainda precisam de resposta. Diga qual parece melhor e por quê, deixando claro que a decisão é da pessoa.', pronto: 'Uma comparação com o que falta saber.' },
    ],
  }),
  pronta({
    id: 'r-resumo-semana', nome: 'Resumo da semana', area: 'Gestão', descricao: 'O que andou, o que travou e o que vem agora, para a reunião.',
    objetivo: 'Preparar o resumo da semana deste espaço para a reunião da equipe.',
    tarefas: [
      { id: 'andou', titulo: 'Ver o que andou e o que travou', oficio: 'despachante', depende: [], conferir: [NOTA()], pedido: 'Leia os pipes e as etapas deste espaço. Numa nota, escreva o que está pronto, o que está andando e o que está travado, com o nome de cada card. Use só o que está no quadro.', pronto: 'Uma nota com três partes: pronto, andando e travado.' },
      { id: 'pauta', titulo: 'Montar a pauta', oficio: 'despachante', depende: ['andou'], conferir: [{ o_que: 'criou', tipo: 'checklist', minimo: 1 }], pedido: 'Com base no resumo da semana, crie um checklist com a pauta da reunião: de 3 a 7 assuntos, começando pelo que está travado, cada um com a decisão que precisa sair.', pronto: 'Uma pauta de 3 a 7 assuntos.' },
    ],
  }),
  pronta({
    id: 'r-planejar-obra', nome: 'Planejar uma mudança no sistema', area: 'Desenvolvimento', descricao: 'Lê o projeto e entrega o plano em cards. Não edita código.',
    objetivo: 'Planejar esta mudança no projeto de código do quadro: {{mudanca}}', campos: [c('Mudança', 'permitir login por link no e-mail')],
    tarefas: [
      { id: 'ler', titulo: 'Entender onde mexer', oficio: 'mestre', depende: [], conferir: [NOTA()], pedido: 'Leia o projeto de código e descubra quais arquivos e fluxos participam desta mudança: {{mudanca}}. Numa nota, liste os arquivos com o papel de cada um e os riscos. Não edite nenhum código.', pronto: 'Uma nota com arquivos, papéis e riscos.' },
      { id: 'plano', titulo: 'Desenhar o plano', oficio: 'mestre', depende: ['ler'], conferir: [{ o_que: 'criou', minimo: 3 }], pedido: 'Desenhe no quadro o plano desta mudança: {{mudanca}}. Um card para cada passo, ligados na ordem, com o que muda, como testar e como voltar atrás. Não edite nenhum código.', pronto: 'Pelo menos 3 cards ligados na ordem.' },
    ],
  }),
];

/** As da pessoa e as prontas do trama, com o que já se mediu de cada uma. O texto das prontas é sempre o desta versão do app. */
export function todasAsReceitas(guardadas: Receita[]): Receita[] {
  const prontas = RECEITAS_PRONTAS.map((r) => { const g = guardadas.find((x) => x.id === r.id); return g && g.origem === 'trama' && g.versao === r.versao ? { ...r, aprovadas: g.aprovadas, gastos: g.gastos } : r; });
  const suas = guardadas.filter((r) => r.origem === 'sua');
  return [...suas, ...prontas.filter((r) => !suas.some((x) => x.id === r.id))];
}
