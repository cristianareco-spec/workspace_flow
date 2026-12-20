/**
 * CRM vivo (0.32): não é um cadastro, é uma lista do que fazer para vender.
 * Todo negócio aberto precisa de um próximo passo com data. A tela "Hoje" ordena o que mexer primeiro.
 * Tudo fica no quadro, neste computador. Regras puras, sem tela.
 */
export type Etapa = { id: string; nome: string; prob: number; msg?: string };
export type Negocio = {
  id: string; nome: string; contato?: string; fone?: string; valor: number; etapa: string;
  st?: 'ganho' | 'perdido'; motivo?: string; origem?: string; dono?: string;
  /** Próximo passo combinado e a data (AAAA-MM-DD). */
  prox?: string; quando?: string;
  criado: number; mexido: number; etapaEm: number; fechado?: number;
  notas?: { em: number; t: string }[];
};
export type CrmData = { title: string; etapas: Etapa[]; negocios: Negocio[]; meta?: number; diasParado?: number; vista?: Vista; origens?: string[] };
export type Vista = 'hoje' | 'funil' | 'tabela' | 'numeros';
export const VISTAS: { v: Vista; t: string }[] = [{ v: 'hoje', t: 'Hoje' }, { v: 'funil', t: 'Funil' }, { v: 'tabela', t: 'Tabela' }, { v: 'numeros', t: 'Números' }];

const DIA = 86400000;
export const cid = (p = 'n') => `${p}-${Math.random().toString(36).slice(2, 9)}`;
export const ETAPAS_PADRAO: Etapa[] = [
  { id: 'novo', nome: 'Novo contato', prob: 10, msg: 'Oi {nome}, tudo bem? Vi seu interesse e queria entender melhor o que você precisa.' },
  { id: 'conversa', nome: 'Em conversa', prob: 30, msg: 'Oi {nome}! Passando para continuar nossa conversa. Ficou alguma dúvida?' },
  { id: 'proposta', nome: 'Proposta enviada', prob: 60, msg: 'Oi {nome}, conseguiu olhar a proposta? Posso ajustar o que for preciso.' },
  { id: 'negociacao', nome: 'Negociação', prob: 80, msg: 'Oi {nome}, falta algum detalhe para a gente fechar? Estou à disposição.' },
];
export const MOTIVOS = ['Preço', 'Sem resposta', 'Fechou com outro', 'Sem necessidade agora', 'Sem orçamento', 'Outro'];
export const novoCrm = (title = 'Vendas'): CrmData => ({ title, etapas: ETAPAS_PADRAO.map((e) => ({ ...e })), negocios: [], diasParado: 5, vista: 'hoje' });

export const hojeISO = (agora: number) => { const d = new Date(agora); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const diaDe = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, (m || 1) - 1, d || 1).getTime(); };
/** Dias entre hoje e a data marcada: negativo = atrasado. */
export const diasAte = (iso: string | undefined, agora: number) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? Math.round((diaDe(iso) - diaDe(hojeISO(agora))) / DIA) : null);
export const maisDias = (agora: number, n: number) => hojeISO(agora + n * DIA);

/** Aceita o que vier de um arquivo ou da IA e devolve um CRM válido. */
export function normCrm(d: Partial<CrmData> | Record<string, unknown> | undefined): CrmData {
  const s = (d ?? {}) as Partial<CrmData>;
  const base = novoCrm(typeof s.title === 'string' ? s.title.slice(0, 80) : 'Vendas');
  const etapas = (Array.isArray(s.etapas) ? s.etapas : []).filter((e) => e && typeof e.nome === 'string' && e.nome.trim()).slice(0, 8)
    .map((e) => ({ id: String(e.id || cid('e')), nome: e.nome.slice(0, 40), prob: Math.max(0, Math.min(100, Number(e.prob) || 0)), ...(typeof e.msg === 'string' ? { msg: e.msg.slice(0, 600) } : {}) }));
  const ets = etapas.length ? etapas : base.etapas;
  const ids = new Set(ets.map((e) => e.id));
  const num = (v: unknown, p: number) => (Number.isFinite(Number(v)) ? Number(v) : p);
  const txt = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : undefined);
  const negocios = (Array.isArray(s.negocios) ? s.negocios : []).filter((n) => n && typeof n.nome === 'string' && n.nome.trim()).slice(0, 2000).map((n) => {
    const criado = num(n.criado, Date.now());
    return {
      id: String(n.id || cid()), nome: n.nome.trim().slice(0, 80), valor: Math.max(0, num(n.valor, 0)), etapa: ids.has(n.etapa) ? n.etapa : ets[0].id,
      criado, mexido: num(n.mexido, criado), etapaEm: num(n.etapaEm, criado),
      ...(n.st === 'ganho' || n.st === 'perdido' ? { st: n.st, fechado: num(n.fechado, num(n.mexido, criado)) } : {}),
      ...Object.fromEntries(([['contato', 60], ['fone', 24], ['motivo', 60], ['origem', 40], ['dono', 40], ['prox', 140]] as const).map(([k, m]) => [k, txt(n[k], m)]).filter(([, v]) => v)),
      ...(typeof n.quando === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(n.quando) ? { quando: n.quando } : {}),
      ...(Array.isArray(n.notas) ? { notas: n.notas.filter((x) => x && typeof x.t === 'string').slice(-30).map((x) => ({ em: num(x.em, criado), t: x.t.slice(0, 400) })) } : {}),
    } as Negocio;
  });
  return { ...base, etapas: ets, negocios, meta: s.meta && Number(s.meta) > 0 ? Number(s.meta) : undefined, diasParado: Math.max(1, Math.min(60, num(s.diasParado, 5))), vista: VISTAS.some((v) => v.v === s.vista) ? s.vista : 'hoje', ...(Array.isArray(s.origens) ? { origens: s.origens.filter((o) => typeof o === 'string').slice(0, 12) } : {}) };
}

export const abertos = (d: CrmData) => d.negocios.filter((n) => !n.st);
export const etapaDe = (d: CrmData, n: Negocio) => d.etapas.find((e) => e.id === n.etapa) ?? d.etapas[0];
export const diasNaEtapa = (n: Negocio, agora: number) => Math.max(0, Math.floor((agora - n.etapaEm) / DIA));
export const diasSemMexer = (n: Negocio, agora: number) => Math.max(0, Math.floor((agora - n.mexido) / DIA));

/* ---------------- Hoje: o que fazer primeiro ---------------- */
export type Motivo = 'atrasado' | 'hoje' | 'sem-passo' | 'parado' | 'amanha';
export type Tarefa = { n: Negocio; motivo: Motivo; texto: string; peso: number; dias: number };
const ROTULO: Record<Motivo, string> = { atrasado: 'Atrasado', hoje: 'Para hoje', 'sem-passo': 'Sem próximo passo', parado: 'Parado', amanha: 'Amanhã' };
export const rotuloMotivo = (m: Motivo) => ROTULO[m];
/**
 * Lista do dia, em ordem: atrasados, de hoje, sem próximo passo, parados, e os de amanhã no fim.
 * Dentro de cada grupo, vem primeiro o que vale mais (valor × chance da etapa).
 */
export function hoje(d: CrmData, agora: number): Tarefa[] {
  const out: Tarefa[] = [];
  const limite = d.diasParado ?? 5;
  for (const n of abertos(d)) {
    const esperado = n.valor * (etapaDe(d, n).prob / 100);
    const ate = diasAte(n.quando, agora);
    const parado = diasSemMexer(n, agora);
    let motivo: Motivo | null = null, texto = '', base = 0, dias = 0;
    if (n.prox && ate != null && ate < 0) { motivo = 'atrasado'; dias = -ate; texto = `${n.prox} · atrasado ${dias} ${dias === 1 ? 'dia' : 'dias'}`; base = 5000 + Math.min(dias, 60) * 10; }
    else if (n.prox && ate === 0) { motivo = 'hoje'; texto = n.prox; base = 4000; }
    else if (!n.prox || ate == null) { motivo = 'sem-passo'; dias = parado; texto = n.prox ? `${n.prox} · sem data` : 'Combine o próximo passo com o cliente'; base = 3000; }
    else if (parado >= limite) { motivo = 'parado'; dias = parado; texto = `Sem contato há ${parado} dias`; base = 2000 + Math.min(parado, 60); }
    else if (ate === 1) { motivo = 'amanha'; texto = n.prox!; base = 1000; }
    if (motivo) out.push({ n, motivo, texto, dias, peso: base + Math.min(999, esperado / 1000) });
  }
  return out.sort((a, b) => b.peso - a.peso);
}

/* ---------------- Ações ---------------- */
const troca = (d: CrmData, id: string, f: (n: Negocio) => Negocio): CrmData => ({ ...d, negocios: d.negocios.map((n) => (n.id === id ? f(n) : n)) });
export const criar = (d: CrmData, p: Partial<Negocio> & { nome: string }, agora: number): CrmData => ({ ...d, negocios: [...d.negocios, { id: cid(), valor: 0, etapa: d.etapas[0].id, criado: agora, mexido: agora, etapaEm: agora, ...p, nome: p.nome.trim().slice(0, 80) }] });
/** Fez o que estava combinado: registra e já exige o próximo passo com data. */
export function feito(d: CrmData, id: string, prox: string, quando: string, agora: number, nota?: string): CrmData {
  return troca(d, id, (n) => ({ ...n, mexido: agora, prox: prox.trim().slice(0, 140) || undefined, quando: /^\d{4}-\d{2}-\d{2}$/.test(quando) ? quando : undefined,
    notas: [...(n.notas ?? []), { em: agora, t: (nota?.trim() || (n.prox ? `Feito: ${n.prox}` : 'Contato feito')).slice(0, 400) }].slice(-30) }));
}
export const adiar = (d: CrmData, id: string, dias: number, agora: number): CrmData => troca(d, id, (n) => ({ ...n, quando: maisDias(agora, dias) }));
export function mover(d: CrmData, id: string, etapa: string, agora: number): CrmData {
  if (!d.etapas.some((e) => e.id === etapa)) return d;
  return troca(d, id, (n) => (n.etapa === etapa && !n.st ? n : { ...n, etapa, st: undefined, motivo: undefined, fechado: undefined, etapaEm: agora, mexido: agora }));
}
export const ganhar = (d: CrmData, id: string, agora: number): CrmData => troca(d, id, (n) => ({ ...n, st: 'ganho', fechado: agora, mexido: agora, motivo: undefined, prox: undefined, quando: undefined }));
export const perder = (d: CrmData, id: string, motivo: string, agora: number): CrmData => troca(d, id, (n) => ({ ...n, st: 'perdido', fechado: agora, mexido: agora, motivo: motivo.slice(0, 60) || 'Outro', prox: undefined, quando: undefined }));
export const editar = (d: CrmData, id: string, p: Partial<Negocio>): CrmData => troca(d, id, (n) => ({ ...n, ...p, id: n.id }));
export const apagar = (d: CrmData, id: string): CrmData => ({ ...d, negocios: d.negocios.filter((n) => n.id !== id) });

/* ---------------- WhatsApp: só abre a conversa já escrita; quem envia é a pessoa ---------------- */
/** Telefone só com números, com 55 na frente quando vier no formato brasileiro sem país. Inválido devolve ''. */
export function foneLimpo(f: string | undefined) {
  const n = String(f ?? '').replace(/\D/g, '');
  if (n.length < 10 || n.length > 15) return '';
  return n.length <= 11 ? `55${n}` : n;
}
export const mensagem = (d: CrmData, n: Negocio) => (etapaDe(d, n).msg || 'Oi {nome}, tudo bem?').replace(/\{nome\}/g, (n.contato || n.nome).split(' ')[0]).replace(/\{empresa\}/g, n.nome).replace(/\{passo\}/g, n.prox || '');
export function linkWhats(d: CrmData, n: Negocio) {
  const f = foneLimpo(n.fone);
  return f ? `https://web.whatsapp.com/send?phone=${f}&text=${encodeURIComponent(mensagem(d, n))}` : '';
}

/* ---------------- Números ---------------- */
export const brl = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;
export const curto = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', ',')} mi` : v >= 1e4 ? `${Math.round(v / 1000)} mil` : Math.round(v).toLocaleString('pt-BR'));
const inicioMes = (agora: number) => { const d = new Date(agora); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
export type Numeros = {
  aberto: number; qtdAberto: number; previsao: number;
  ganhoMes: number; qtdGanhoMes: number; perdidoMes: number; meta: number; faltaMeta: number; ritmo: number;
  taxa: number | null; ticket: number; ciclo: number | null;
  funil: { id: string; nome: string; qtd: number; valor: number; passou: number; conv: number | null; dias: number | null }[];
  motivos: { nome: string; qtd: number; valor: number }[];
  origens: { nome: string; ganho: number; aberto: number; qtd: number }[];
  semanas: { rotulo: string; ganho: number; criado: number }[];
};
export function numeros(d: CrmData, agora: number): Numeros {
  const ab = abertos(d), ini = inicioMes(agora);
  const ganhos = d.negocios.filter((n) => n.st === 'ganho'), perdidos = d.negocios.filter((n) => n.st === 'perdido');
  const gm = ganhos.filter((n) => (n.fechado ?? 0) >= ini), pm = perdidos.filter((n) => (n.fechado ?? 0) >= ini);
  const soma = (l: Negocio[]) => l.reduce((s, n) => s + n.valor, 0);
  const ordem = new Map(d.etapas.map((e, i) => [e.id, i]));
  // quantos chegaram pelo menos até cada etapa (fechados contam pela etapa em que pararam; ganhos passaram por todas)
  const alcance = (n: Negocio) => (n.st === 'ganho' ? d.etapas.length : ordem.get(n.etapa) ?? 0);
  const funil = d.etapas.map((e, i) => {
    const aqui = ab.filter((n) => n.etapa === e.id);
    const passou = d.negocios.filter((n) => alcance(n) >= i).length;
    const seguiu = d.negocios.filter((n) => alcance(n) > i).length;
    const decididos = passou - aqui.length;   // quem já saiu desta etapa (para frente ou perdido)
    return { id: e.id, nome: e.nome, qtd: aqui.length, valor: soma(aqui), passou, conv: decididos > 0 ? Math.round((seguiu / decididos) * 100) : null, dias: aqui.length ? Math.round(aqui.reduce((s, n) => s + diasNaEtapa(n, agora), 0) / aqui.length) : null };
  });
  const fechados = ganhos.length + perdidos.length;
  const mot = new Map<string, { qtd: number; valor: number }>();
  for (const n of perdidos) { const k = n.motivo || 'Outro'; const a = mot.get(k) ?? { qtd: 0, valor: 0 }; mot.set(k, { qtd: a.qtd + 1, valor: a.valor + n.valor }); }
  const ori = new Map<string, { ganho: number; aberto: number; qtd: number }>();
  for (const n of d.negocios) { const k = n.origem || 'Sem origem'; const a = ori.get(k) ?? { ganho: 0, aberto: 0, qtd: 0 }; ori.set(k, { ganho: a.ganho + (n.st === 'ganho' ? n.valor : 0), aberto: a.aberto + (!n.st ? n.valor : 0), qtd: a.qtd + 1 }); }
  const meta = d.meta ?? 0, ganhoMes = soma(gm);
  const hj = new Date(agora), diasMes = new Date(hj.getFullYear(), hj.getMonth() + 1, 0).getDate();
  const semanas = Array.from({ length: 8 }, (_, k) => {
    const fim = agora - (7 - k) * 7 * DIA + 7 * DIA, com = fim - 7 * DIA;
    const dt = new Date(com);
    return { rotulo: `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`, ganho: soma(ganhos.filter((n) => (n.fechado ?? 0) > com && (n.fechado ?? 0) <= fim)), criado: d.negocios.filter((n) => n.criado > com && n.criado <= fim).length };
  });
  return {
    aberto: soma(ab), qtdAberto: ab.length, previsao: ab.reduce((s, n) => s + n.valor * (etapaDe(d, n).prob / 100), 0),
    ganhoMes, qtdGanhoMes: gm.length, perdidoMes: soma(pm), meta, faltaMeta: Math.max(0, meta - ganhoMes),
    ritmo: meta ? Math.round((ganhoMes / meta) * 100 - (hj.getDate() / diasMes) * 100) : 0,
    taxa: fechados ? Math.round((ganhos.length / fechados) * 100) : null, ticket: ganhos.length ? soma(ganhos) / ganhos.length : 0,
    ciclo: ganhos.length ? Math.round(ganhos.reduce((s, n) => s + Math.max(0, (n.fechado ?? n.mexido) - n.criado), 0) / ganhos.length / DIA) : null,
    funil, motivos: [...mot].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.qtd - a.qtd),
    origens: [...ori].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.ganho + b.aberto - (a.ganho + a.aberto)).slice(0, 6), semanas,
  };
}
/** Uma frase que diz onde o funil está travando, para a pessoa saber onde agir. Sem dados suficientes, não inventa. */
export function gargalo(nm: Numeros): string {
  const com = nm.funil.filter((f) => f.conv != null && f.passou >= 4);
  if (!com.length) return '';
  const pior = com.reduce((a, b) => (b.conv! < a.conv! ? b : a));
  return pior.conv! < 50 ? `De cada 10 negócios que chegam em “${pior.nome}”, ${Math.round(pior.conv! / 10)} seguem em frente. É onde mais se perde.` : '';
}
export const resumoCrm = (d: CrmData, agora: number) => { const nm = numeros(d, agora), h = hoje(d, agora).filter((t) => t.motivo !== 'amanha'); return { fazer: h.length, atrasados: h.filter((t) => t.motivo === 'atrasado').length, nm }; };

/** Exemplo para a pessoa ver funcionando (datas relativas a hoje). */
export function exemplo(agora: number): CrmData {
  const d = novoCrm('Vendas'); d.meta = 60000;
  const L: [string, string, string, number, string, number, string | null, number | null, string, ('ganho' | 'perdido')?, string?][] = [
    ['Padaria Trigo Bom', 'Marina', '11987654321', 4800, 'proposta', 6, 'Ligar para saber da proposta', -2, 'Indicação'],
    ['Clínica Vida', 'Dr. Paulo', '21999887766', 18500, 'negociacao', 3, 'Enviar contrato revisado', 0, 'Instagram'],
    ['Mercado Bela Vista', 'Rogério', '31988776655', 9200, 'conversa', 9, null, null, 'Site'],
    ['Auto Peças Norte', 'Sandra', '', 3100, 'novo', 1, 'Primeira ligação', 1, 'Site'],
    ['Escola Pequeno Sábio', 'Helena', '41977665544', 12600, 'proposta', 12, 'Reunião com a direção', 4, 'Indicação'],
    ['Studio Fit', 'Caio', '51966554433', 2400, 'conversa', 7, 'Mandar vídeo de demonstração', 5, 'Instagram'],
    ['Loja Casa & Cor', 'Bianca', '11955443322', 7700, 'novo', 2, 'Entender a necessidade', 0, 'Feira'],
    ['Transportes Rota Sul', 'Marcos', '47944332211', 22000, 'negociacao', 14, 'Aprovação do financeiro', 6, 'Indicação', 'ganho'],
    ['Pet Shop Amigo', 'Lúcia', '11933221100', 3900, 'proposta', 20, null, null, 'Instagram', 'ganho'],
    ['Restaurante Sabor', 'André', '', 6400, 'proposta', 25, null, null, 'Site', 'perdido', 'Preço'],
    ['Ótica Visão', 'Carla', '', 5200, 'conversa', 18, null, null, 'Feira', 'perdido', 'Sem resposta'],
    ['Gráfica Ponto', 'Jorge', '', 2800, 'conversa', 30, null, null, 'Site', 'perdido', 'Sem resposta'],
  ];
  d.negocios = L.map(([nome, contato, fone, valor, etapa, dias, prox, quando, origem, st, motivo], i) => ({
    id: `ex${i}`, nome, contato, fone: fone || undefined, valor, etapa, origem, criado: agora - (dias + 8) * DIA, mexido: agora - dias * DIA, etapaEm: agora - dias * DIA,
    ...(prox ? { prox } : {}), ...(quando != null ? { quando: maisDias(agora, quando) } : {}), ...(st ? { st, fechado: agora - Math.min(dias, 10) * DIA, ...(motivo ? { motivo } : {}) } : {}),
  }));
  return d;
}
