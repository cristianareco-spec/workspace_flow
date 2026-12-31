/**
 * O que um novelo quer fazer, em palavras (0.42). É o que a pessoa lê antes de permitir, então vale uma regra só:
 * tudo o que vai ser gravado aparece. O que não couber é contado; nada some calado.
 *
 * O texto é um bloco por mudança. As linhas de dentro de um bloco começam com dois espaços.
 */
type Args = Record<string, unknown>;
type No = { id: string; type?: string; parentId?: string; data?: unknown };
/** Onde a ação vai acontecer: é daqui que saem os nomes no lugar dos códigos. */
export type OndeVai = {
  nos: No[]; setas?: { id: string; source: string; target: string }[];
  /** Nome do espaço. */
  espaco?: string;
  /** Quantos elementos há no quadro de dentro desta etapa. */
  dentro?: (etapa: string) => number;
  /** Nome de um novelo pelo id. */
  novelo?: (id: string) => string | undefined;
};

/** Um valor sozinho, um bloco e a lista inteira: daqui para cima, conta o que faltou. */
const MAX_VALOR = 800, MAX_BLOCO = 4000, MAX_BLOCOS = 40, MAX_TUDO = 9000, MAX_LINHAS = 120, NOME = 60;

const objeto = (v: unknown): v is Args => !!v && typeof v === 'object' && !Array.isArray(v);
const limpa = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim() : '');
const plural = (k: number, um: string, varios: string) => `${k} ${k === 1 ? um : varios}`;
const listar = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} e ${x.at(-1)}` : x[0] ?? '');
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Encurta com reticências, entre palavras quando dá. Uma palavra só, comprida, é cortada no meio: sumir inteira seria pior. */
export function encurta(x: string, n: number): string {
  if (x.length <= n) return x;
  const c = x.slice(0, n), e = /\s/.test(x[n]) ? n : c.search(/\s\S*$/);
  return `${(e > n - 20 ? c.slice(0, e) : c.replace(/[\uD800-\uDBFF]$/, '')).replace(/[,;:.·\s]+$/, '')}…`;
}
const inteiro = (x: string, max = MAX_VALOR) => (x.length <= max ? x : `${x.slice(0, max).replace(/[\uD800-\uDBFF]$/, '')}… (mais ${(x.length - max).toLocaleString('pt-BR')} letras)`);

/** O nome que está na tela: o primeiro campo com texto. Sem nenhum, vem vazio; o código do elemento nunca serve de nome. */
export function nomeDoElemento(n?: { data?: unknown } | null): string {
  const d = objeto(n?.data) ? n.data : {};
  return ['title', 'titulo', 'text', 'label', 'fase', 'name', 'nome'].map((k) => limpa(d[k])).find(Boolean) ?? '';
}

/** De quem é o endereço. O que vem antes de um @ e um subdomínio comprido podem fingir ser outro site; o fim do nome é que manda. */
export function siteDe(url: string): string {
  const u = limpa(url);
  if (!u) return '';
  try {
    const s = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(u) ? u : `https://${u}`).hostname.replace(/^www\./, '');
    return s.length > 40 ? `…${s.slice(-40)}` : s;
  } catch { return ''; }
}
/** Caminho comprido: fica o fim, onde está o nome do arquivo. */
export function arquivoCurto(caminho: string, max = 60): string {
  const c = limpa(caminho);
  if (c.length <= max) return c;
  const fim = c.slice(-max), b = fim.indexOf('/');
  return `…${b >= 0 && b < fim.lastIndexOf('/') ? fim.slice(b) : fim}`;
}

/** Quem está dentro (cards de uma fase, por exemplo) sai junto com quem o guarda. */
export function comOsDeDentro(ids: string[], nos: No[]): string[] {
  const filhos = new Map<string, string[]>();
  for (const n of nos) if (n.parentId) filhos.set(n.parentId, [...(filhos.get(n.parentId) ?? []), n.id]);
  const out = new Set<string>(), junta = (id: string) => { if (out.has(id)) return; out.add(id); filhos.get(id)?.forEach(junta); };
  ids.forEach(junta);
  return [...out];
}

/* ---------- Campos e valores ---------- */
/** Nomes que não saem sozinhos do nome da ferramenta (acento ou outra palavra). */
const CAMPO: Record<string, string> = {
  titulo: 'Título', url: 'Endereço', rotulo: 'Etiqueta', conteudo: 'Conteúdo', responsavel: 'Responsável', situacao: 'Situação', comentarios: 'Comentários', minimo: 'Mínimo', maximo: 'Máximo',
  conclusao: 'Conclusão', explicacoes: 'Explicações', visualizacao: 'Visualização', saude: 'Saúde', evidencias: 'Evidências', duvidas: 'Dúvidas', sugestao: 'Sugestão', negocio: 'Negócio', publico: 'Público',
  orcamento: 'Orçamento', repositorio: 'Repositório', parametros: 'Parâmetros', area: 'Área', saidas: 'Saídas', titulo_aba: 'Título da aba', cards_pipe: 'Cards', limite_dias: 'Limite de dias', extras: 'Outros', papeis: 'Papéis', ligacoes: 'Ligações',
};
const TIPO: Record<string, string> = { card_pipe: 'card do pipe', fase_pipe: 'fase do pipe', decisao: 'decisão', comodo: 'cômodo', codigo: 'código', agente_ia: 'agente de IA', tela_app: 'tela de app', automacao: 'automação', automacao_n8n: 'automação do n8n', video: 'vídeo' };
/** Só mudam a cara ou o lugar do elemento: entram pelo nome, sem o valor. */
const APARENCIA = new Set(['x', 'y', 'largura', 'altura', 'cor', 'forma', 'tamanho', 'traco_a_mao', 'contorno', 'traco', 'preenchimento', 'espessura', 'estilo_traco', 'rugosidade', 'cantos', 'opacidade', 'alinhamento', 'pontos',
  'ponta_inicio', 'ponta_fim', 'formato_seta', 'icone', 'acabamento', 'padrao_acabamento', 'cor_situacao', 'escuro', 'recolhido', 'formato_hub', 'brilho', 'vertical', 'rotacao', 'inverter', 'estilo', 'destaque']);
/** Dinheiro, conta, endereço e gente vêm primeiro: é o que mais dói se estiver errado. */
const PESA = /pix|chave|senha|token|conta|banco|ag[eê]ncia|cart[aã]o|cpf|cnpj|url|link|endere|site|e-?mail|telefone|whats|celular|valor|pre[cç]o|custo|total|sal[aá]rio|multa|desconto|pagamento|respons|permiss|acesso/i;
/** Diz onde é, não o que muda. */
const LUGAR = new Set(['id', 'ref', 'espaco_id', 'etapa_id', 'elemento_id', 'novelo_id']);
const nomeDoCampo = (k: string) => (Object.hasOwn(CAMPO, k) ? CAMPO[k] : maiuscula(k.replace(/_/g, ' ').trim()));

function valor(v: unknown, fundo = 0): string {
  if (v === null || v === undefined || v === '') return 'vazio';
  if (typeof v === 'boolean') return v ? 'sim' : 'não';
  if (typeof v !== 'object') return String(v).replace(/\s+/g, ' ').trim() || 'vazio';
  if (fundo > 5) return JSON.stringify(v);
  if (Array.isArray(v)) return v.map((x) => valor(x, fundo + 1)).join(', ') || 'vazio';
  // Item de lista tem um texto que é ele mesmo ("Assinar"); o resto explica ("feito").
  const e = v as Args, eu = fundo ? ['texto', 'titulo', 'nome', 't'].find((k) => limpa(e[k])) : undefined;
  const resto = Object.entries(e).filter(([k, x]) => k !== eu && !(k === 'feito' && x === false)).map(([k, x]) => (k === 'feito' && x === true ? k : `${k.replace(/_/g, ' ')} ${valor(x, fundo + 1)}`)).join(', ');
  return eu ? `${valor(e[eu])}${resto ? ` (${resto})` : ''}` : resto || 'vazio';
}

type Campo = [nome: string, valor: string];
const pesa = ([k, v]: Campo) => PESA.test(k) || /https?:|@/.test(v);
/** Os campos mandados que a frase ainda não contou. `campos` se abre: cada um tem o nome que a pessoa deu. */
function camposDe(e: Args, contados: string[], nome: (v: unknown) => string): { campos: Campo[]; aparencia: string[] } {
  const campos: Campo[] = [], aparencia: string[] = [];
  for (const [k, v] of Object.entries(e)) {
    if (LUGAR.has(k) || contados.includes(k) || v === undefined) continue;
    if (k === 'campos' && objeto(v)) for (const [c, x] of Object.entries(v)) campos.push([limpa(c) || 'Sem nome', valor(x)]);
    // a jornada se abre: fases, papéis, passos e o que muda, soma ou sai têm cada um a sua linha
    else if (k === 'jornada' && objeto(v)) for (const [c, x] of Object.entries(v)) campos.push([nomeDoCampo(c), valor(x)]);
    else if (APARENCIA.has(k)) aparencia.push(k.replace(/_/g, ' '));
    else if ((k === 'fase' || k === 'fase_pipe' || k === 'de' || k === 'para') && limpa(v)) campos.push([nomeDoCampo(k), nome(v)]);
    else campos.push([nomeDoCampo(k), k === 'andamento' ? `${valor(v)}%` : valor(v)]);
  }
  return { campos: [...campos.filter(pesa), ...campos.filter((c) => !pesa(c))], aparencia };
}
/** A frase e, embaixo, um campo por linha. Os que não couberem entram pelo nome. */
function bloco(frase: string, campos: Campo[], tambem: string[] = []): string {
  const linhas: string[] = [], resto: string[] = [];
  let letras = 0;
  for (const [k, v] of campos) {
    const l = `  ${inteiro(k, NOME)}: ${inteiro(v)}`;
    if (letras + l.length > MAX_BLOCO) resto.push(inteiro(k, NOME)); else { linhas.push(l); letras += l.length; }
  }
  const nomes = [...resto, ...tambem];
  return [frase, ...linhas, ...(nomes.length ? [`  Também muda: ${inteiro(listar(nomes), 2000)}`] : [])].join('\n');
}
function juntar(blocos: string[]): string {
  let k = 0, letras = 0;
  while (k < blocos.length && k < MAX_BLOCOS && (!k || letras + blocos[k].length <= MAX_TUDO)) letras += blocos[k++].length;
  const falta = blocos.length - k;
  return [...blocos.slice(0, k), ...(falta ? [`E mais ${falta} que não ${falta === 1 ? 'coube' : 'couberam'} aqui`] : [])].join('\n');
}

/* ---------- Cada ferramenta ---------- */
/** A mudança de código inteira, linha por linha e sem corte: é o que a pessoa lê quando a conversa já leu algo de fora. */
export function mudancaInteira(arquivo: string, p: { trocas?: { de?: unknown; por?: unknown }[]; conteudo?: unknown }): string {
  const linhas = (x: unknown, sinal: string) => String(x ?? '').replace(/\r/g, '').split('\n').map((l) => `${sinal} ${l}`);
  return [arquivo, ...(p.trocas ?? []).flatMap((t) => ['', ...linhas(t.de, '-'), ...linhas(t.por, '+')]), ...(p.conteudo == null ? [] : ['', ...linhas(p.conteudo, '+')])].join('\n');
}
export function emPalavras(ferramenta: string, args: Args, q: OndeVai): string {
  const itens = (k: string) => (Array.isArray(args[k]) ? (args[k] as unknown[]) : []).filter(objeto), textos = (k: string) => (Array.isArray(args[k]) ? (args[k] as unknown[]) : []).map((x) => limpa(x)).filter(Boolean);
  // Quem nasce nesta mesma chamada é ligado pela `ref`.
  const nasce = new Map(itens('elementos').filter((e) => limpa(e.ref)).map((e) => [limpa(e.ref), [e.titulo, e.texto, e.nome, e.rotulo].map(limpa).find(Boolean) ?? '']));
  const nome = (v: unknown): string => {
    const id = limpa(v), n = q.nos.find((x) => x.id === id) ?? q.nos.find((x) => x.id === id.replace(/#\d+$/, '')), nova = nasce.get(id) ?? nasce.get(id.replace(/#\d+$/, ''));
    if (!n && nova === undefined) return 'um elemento que não está neste quadro';
    const t = nomeDoElemento(n) || nova;
    return t ? `“${encurta(t, NOME)}”` : 'um elemento sem nome';
  };
  const campos = (e: Args, ...contados: string[]) => camposDe(e, contados, nome);
  const ligar = (e: Args) => bloco(`Ligar ${nome(e.de)} a ${nome(e.para)}${limpa(e.rotulo) ? `, com a etiqueta “${inteiro(limpa(e.rotulo))}”` : ''}`, []);

  switch (ferramenta) {
    case 'criar_elementos': return juntar([...itens('elementos').map((e) => {
      const fase = ['fase_pipe', 'fase'].find((k) => limpa(e[k])), eu = ['titulo', 'texto', 'nome', 'rotulo'].find((k) => limpa(e[k])), t = limpa(e.tipo);
      const oQue = (Object.hasOwn(TIPO, t) ? TIPO[t] : t.replace(/_/g, ' ')) || 'elemento';
      return bloco(`Criar ${oQue}${fase ? ` em ${nome(e[fase])}` : ''}${eu ? `: ${inteiro(limpa(e[eu]))}` : ''}`, campos(e, 'tipo', fase ?? '', eu ?? '').campos);
    }), ...itens('ligacoes').map(ligar)]);
    case 'editar_elementos': return juntar(itens('mudancas').map((e) => {
      const fase = limpa(e.fase_pipe) ? 'fase_pipe' : '', eu = ['titulo', 'nome'].find((k) => limpa(e[k])) ?? '', r = campos(e, fase, eu);
      const diz = [fase && `vai para ${nome(e[fase])}`, eu && `passa a ser “${inteiro(limpa(e[eu]))}”`].filter(Boolean).join(' e ');
      return bloco(`Mudar ${nome(e.id)}${diz ? `: ${diz}` : r.campos.length || r.aparencia.length ? '' : ', sem dizer o quê'}`, r.campos, r.aparencia);
    }));
    case 'ligar_elementos': return juntar(itens('ligacoes').map(ligar));
    case 'contar_historia': return bloco(`Escrever a história “${inteiro(limpa(args.nome)) || 'História'}”, com ${plural(itens('passos').length, 'passo', 'passos')}`, itens('passos').map((p, i): Campo => [`${i + 1}. ${nome(p.elemento_id)}`, inteiro([limpa(p.titulo), limpa(p.texto)].filter(Boolean).join('. '))]));
    case 'organizar': return `Arrumar a posição de ${textos('ids').length ? plural(textos('ids').length, 'elemento', 'elementos') : 'tudo neste quadro'}`;
    case 'excluir_elementos': {
      const ids = textos('ids'), vai = new Set(ids), pai = (id: string) => q.nos.find((x) => x.id === id)?.parentId;
      const dentro = (id: string): number => q.nos.filter((x) => x.parentId === id && vai.has(x.id)).reduce((s, x) => s + 1 + dentro(x.id), 0);
      return juntar([...ids.filter((id) => !vai.has(pai(id) ?? '')).map((id) => {
        const n = q.nos.find((x) => x.id === id), k = dentro(id), la = q.dentro?.(id) ?? 0;
        return `${n ? encurta(nomeDoElemento(n), 120) || 'Um elemento sem nome' : 'Um elemento que não está neste quadro'}${k ? `, com ${plural(k, ...(n?.type === 'pipe' ? ['card', 'cards'] : ['elemento', 'elementos']) as [string, string])} dentro` : ''}${la ? `, com o quadro de dentro (${plural(la, 'elemento', 'elementos')})` : ''}`;
      }), ...textos('ligacoes').map((id) => { const s = q.setas?.find((x) => x.id === id); return s ? `Ligação de ${nome(s.source)} a ${nome(s.target)}` : 'Ligação que não está neste quadro'; })]);
    }
    case 'editar_espaco': return bloco(`Mudar o espaço${q.espaco ? ` “${encurta(q.espaco, NOME)}”` : ''}${limpa(args.nome) ? `: passa a ser “${inteiro(limpa(args.nome))}”` : ''}`, campos(args, 'nome').campos);
    case 'criar_espaco': return bloco(`Criar o espaço “${inteiro(limpa(args.nome)) || 'Novo espaço'}”`, campos(args, 'nome').campos);
    case 'passar_para_novelo': return `Para ${q.novelo?.(limpa(args.novelo_id)) ?? 'um novelo que não encontrei'}: ${inteiro(String(args.pedido ?? '').trim(), 4000).replace(/\s*\n\s*/g, '\n  ')}`;
    case 'mostrar_na_tela': return `Levar a sua tela até ${limpa(args.elemento_id) ? nome(args.elemento_id) : 'este quadro'}`;
    case 'desenhar_mapa': {
      const m = objeto(args.mapa) ? args.mapa : {}, fases = (Array.isArray(m.phases) ? m.phases : []).filter(objeto), de = (f: Args) => (Array.isArray(f.items) ? f.items : []).filter(objeto).map((x) => limpa(x.title) || 'sem nome');
      return bloco(`Desenhar o mapa${limpa(m.title) ? ` “${encurta(limpa(m.title), NOME)}”` : ''}, com ${plural(fases.length, 'fase', 'fases')} e ${plural(fases.reduce((s, f) => s + de(f).length, 0), 'item', 'itens')}, em rascunho`, fases.map((f) => [limpa(f.title) || 'Sem nome', de(f).join(', ') || 'vazia']));
    }
    case 'registrar_achado_qa': return bloco(`Gravar no relatório de QA: ${inteiro(limpa(args.titulo)) || 'sem título'}`, campos(args, 'titulo').campos);
    case 'registrar_investigacao': return bloco(`Gravar no Raio-X: ${inteiro(limpa(args.titulo ?? args.pergunta)) || 'sem título'}`, campos(args, limpa(args.titulo) ? 'titulo' : 'pergunta').campos);
    case 'montar_estrategia_marketing': return bloco('Montar a estratégia de marketing neste quadro', campos(args).campos);
    case 'capturar_pagina': case 'ler_tela': case 'explicar_tela': return bloco(inteiro(limpa(args.url), 8000) || `A tela ${limpa(args.id) ? nome(args.id) : 'aberta'}`, campos(args, 'url', 'x', 'y').campos);
    case 'rodar_projeto': return limpa(args.elemento_id) ? `O projeto de ${nome(args.elemento_id)}` : '';
    case 'editar_codigo': {
      const trocas = itens('trocas'), linhas = (x: unknown, sinal: string) => String(x ?? '').replace(/\r/g, '').split('\n').map((l) => `  ${sinal} ${inteiro(l, 300)}`), novo = args.conteudo == null ? undefined : String(args.conteudo);
      const l = [...trocas.flatMap((t) => [...linhas(t.de, '-'), ...linhas(t.por, '+')]), ...(novo === undefined ? [] : linhas(novo, '+'))];
      const frase = trocas.length ? `Trocar ${plural(trocas.length, 'trecho', 'trechos')}` : novo === undefined ? '' : `Gravar o arquivo inteiro, com ${plural(novo.split('\n').length, 'linha', 'linhas')}`;
      const caminho = limpa(args.arquivo), curto = arquivoCurto(caminho) === caminho;
      return [frase || (curto ? '' : 'Mudar o arquivo'), ...(curto ? [] : [`  ${caminho}`]), ...l.slice(0, MAX_LINHAS), ...(l.length > MAX_LINHAS ? [`  … mais ${plural(l.length - MAX_LINHAS, 'linha', 'linhas')}`] : [])].filter(Boolean).join('\n');
    }
    default: { const r = campos(args); return r.campos.length ? bloco(maiuscula(ferramenta.replace(/_/g, ' ')), r.campos, r.aparencia) : ''; }
  }
}

/** Para quando a linha não cabe inteira: o que pesa vem logo depois do nome, e não é ele que fica de fora. */
function pesadoAntes(b: string): string {
  const [frase, ...campos] = b.split(/\s*\n\s*/), pesado = campos.filter((c) => pesa(c.split(/: ([^]*)/) as unknown as Campo)), m = pesado.length ? /^(Mudar (?:“.*?”|um elemento [^:]*)): (.*)$/.exec(frase) : null;
  return [...(m ? [m[1], ...pesado, m[2]] : [frase, ...pesado]), ...campos.filter((c) => !pesado.includes(c))].join(' · ');
}
/**
 * O mesmo texto numa linha só, para o aviso fechado: a primeira mudança e quantas faltam ler.
 * O segundo valor diz se coube tudo.
 */
export function numaLinha(ferramenta: string, texto: string, max: number): [string, boolean] {
  const blocos = texto.trim().split(/\n(?! )/), sobrou = /^E mais (\d+) que não /.exec(blocos.at(-1) ?? ''), fora = sobrou ? Number(sobrou[1]) : 0;
  if (sobrou) blocos.pop();
  // Código não se lê numa linha: aqui vai só quantos trechos mudam.
  if (ferramenta === 'editar_codigo') return [encurta(texto.split('\n')[0], max), !texto.includes('\n')];
  const linhas = blocos.map((b) => b.replace(/\s*\n\s*/g, ' · ')), apaga = ferramenta === 'excluir_elementos', total = linhas.length + fora;
  const falta = (k: number) => (k ? ` e mais ${apaga ? k : plural(k, 'mudança', 'mudanças')}` : '');
  if (!apaga && !['criar_elementos', 'editar_elementos', 'ligar_elementos'].includes(ferramenta)) { const t = linhas.join(' · '); return [encurta(t, max), t.length <= max]; }
  let k = 1, t = linhas[0] ?? '';
  // Nomes do que some: quantos couberem. Mudanças: só a primeira, por inteiro sempre que der.
  while (apaga && k < linhas.length && `${t} · ${linhas[k]}${falta(total - k - 1)}`.length <= max) t += ` · ${linhas[k++]}`;
  const cabe = t.length + falta(total - k).length <= max;
  if (!cabe && !apaga) t = pesadoAntes(blocos[0]);
  return [`${encurta(t, max - falta(total - k).length - (cabe ? 0 : 1))}${falta(total - k)}`, cabe && total === k];
}
