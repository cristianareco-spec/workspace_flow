/**
 * A Jornada como a IA lê e escreve (0.48): fases, papéis, passos e ligações com nomes em português, e a mudança de uma parte só,
 * sem mandar tudo de novo. O que não deu para fazer volta em `naoDeu`, em palavras, para a IA corrigir ou contar à pessoa.
 * Puro. O que entra passa sempre por `normJornada`: texto continua texto, e nada passa dos tetos.
 */
import { CORES_JORNADA, TAMANHO, TETO, acrescentarFase, acrescentarPapel, acrescentarPasso, editar, inserirNaLiga, lerTexto, ligar, moverPasso, normJornada, reordenar, soltarLugar, tirar, type JornadaData, type ListaJornada, type TipoLiga } from './jornada.ts';

type Rec = Record<string, unknown>;
const obj = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? v as Rec : {});
const txt = (v: unknown): string | undefined => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : undefined);
/** Os itens de uma lista; um texto solto vale como o nome (ou o código) do item. */
const itens = (v: unknown, nome = 'nome'): Rec[] => (Array.isArray(v) ? v : []).slice(0, 2000).flatMap((x) => (typeof x === 'string' ? [{ [nome]: x }] : x && typeof x === 'object' && !Array.isArray(x) ? [x as Rec] : []));
const achata = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const curto = (s: unknown) => { const t = String(txt(s) ?? '').replace(/\s+/g, ' ').trim(); return t.length > 40 ? `${t.slice(0, 39)}…` : t || '(sem nome)'; };
const TIPOS_LIGA = ['principal', 'alternativo', 'erro'], SINGULAR: Record<ListaJornada, string> = { fases: 'a fase', papeis: 'o papel', passos: 'o passo', ligas: 'a ligação' };
const tipoLiga = (v: unknown) => (TIPOS_LIGA.includes(v as string) ? v as TipoLiga : undefined);
/** Cor ou tipo que não existe não apaga o que já estava. */
const corDe = (v: unknown) => (v === 'amarelo' ? 'ambar' : (CORES_JORNADA as readonly unknown[]).includes(v) ? v as string : undefined);
const semNada = (o: Rec) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

const faseDe = (x: Rec) => semNada({ t: txt(x.nome ?? x.titulo ?? x.t), certo: txt(x.certo) });
const papelDe = (x: Rec) => semNada({ t: txt(x.nome ?? x.titulo ?? x.t), sub: txt(x.detalhe ?? x.sub), cor: corDe(x.cor) });
const passoDe = (x: Rec) => semNada({ t: txt(x.texto ?? x.t), nome: txt(x.nome ?? x.titulo), sub: txt(x.detalhe ?? x.sub), tipo: ['passo', 'erro', 'fim'].includes(x.tipo as string) ? x.tipo : undefined });
const LIMITE = { fases: [['t', TAMANHO.fase], ['certo', TAMANHO.certo]], papeis: [['t', TAMANHO.papel], ['sub', TAMANHO.papelSub]], passos: [['t', TAMANHO.t], ['nome', TAMANHO.nome], ['sub', TAMANHO.passoSub]] } as const;

/** Qual fase, papel ou passo é este: pelo código ou pelo nome que está na tela. */
function achar(d: JornadaData, l: 'fases' | 'papeis' | 'passos', v: unknown): string | undefined {
  const s = txt(v)?.trim(); if (!s) return undefined;
  const lista = d[l] as { id: string; t: string; nome?: string }[], a = achata(s);
  return (lista.find((x) => x.id === s) ?? lista.find((x) => achata(x.t) === a || (!!x.nome && achata(x.nome) === a)))?.id;
}

/** A jornada no formato da IA (ler_quadro). O que sai daqui entra em `jornadaDeSpec` e dá a mesma jornada. */
export function specDaJornada(d: JornadaData): Rec {
  return semNada({
    subtitulo: d.sub, cor: d.cor, nome_certo: d.certo, legenda: d.legenda, numerar: d.numeros,
    fases: d.fases.map((f) => semNada({ id: f.id, nome: f.t, certo: f.certo })), papeis: d.papeis.map((p) => semNada({ id: p.id, nome: p.t, detalhe: p.sub, cor: p.cor })),
    passos: d.passos.map((p) => semNada({ id: p.id, fase: p.fase, papel: p.papel, nome: p.nome, texto: p.t, detalhe: p.sub, tipo: p.tipo, lugar_fixo: p.col !== undefined || p.lin !== undefined || undefined })),
    ligacoes: d.ligas.map((l) => semNada({ id: l.id, de: l.de, para: l.para, tipo: l.tipo, rotulo: l.rotulo })),
  });
}

/** Troca o código que o motor deu pelo que a IA escolheu, quando ele está livre: é por ele que as ligações da mesma chamada apontam. */
function comCodigo(d: JornadaData, id: string, quer: unknown): { d: JornadaData; id: string } {
  const novo = txt(quer)?.trim() ?? ''; if (!/^[\w-]{1,40}$/.test(novo) || novo.startsWith('-') || novo.endsWith('-') || d.passos.some((p) => p.id === novo)) return { d, id };
  return { d: normJornada({ ...d, passos: d.passos.map((p) => (p.id === id ? { ...p, id: novo } : p)), ligas: d.ligas.map((l) => ({ ...l, de: l.de === id ? novo : l.de, para: l.para === id ? novo : l.para })) }), id: novo };
}

/** A lista inteira que a IA mandou. Fase ou papel que só aparece num passo também nasce: nada do pedido some calado. */
function inteira(q: Rec, antes: JornadaData | undefined, diz: (m: string) => void): JornadaData {
  // sem a lista, valem as de antes; com ela, quem tem o mesmo nome continua com o mesmo código
  const lista = (l: 'fases' | 'papeis', de: (x: Rec) => Rec) => {
    if (!Array.isArray(q[l]) || !(q[l] as unknown[]).length) return (antes?.[l] ?? []).map((x) => ({ ...x }) as Rec);
    const usados = new Set<string>();
    return itens(q[l]).map((x) => { const y = de(x), id = txt(x.id) ?? (antes && achar(antes, l, y.t)); const bom = id && !usados.has(id) ? id : undefined; if (bom) usados.add(bom); return semNada({ ...y, id: bom }); });
  };
  const fases = lista('fases', faseDe), papeis = lista('papeis', papelDe), nasce = (l: Rec[], v: unknown, pre: string) => {
    const s = txt(v)?.trim(); if (!s) return l[0]?.id ?? undefined;
    const ja = l.find((x) => x.id === s) ?? l.find((x) => achata(String(x.t ?? '')) === achata(s)); if (ja) return (ja.id as string | undefined) ?? s;
    l.push({ id: `${pre}-${l.length + 1}-${achata(s).replace(/[^\w]+/g, '-').slice(0, 24)}`, t: s }); return l.at(-1)!.id as string;
  };
  const codigos = new Set<string>(), novos = Array.isArray(q.passos), passos = novos ? itens(q.passos, 'texto').map((x) => {
    const id = txt(x.id ?? x.ref), fase = nasce(fases, x.fase, 'f'), papel = nasce(papeis, x.papel, 'r'), a = antes?.passos.find((p) => p.id === id);
    if (id && codigos.has(id)) diz(`O código "${curto(id)}" está em mais de um passo; as ligações foram para o primeiro.`); if (id) codigos.add(id);
    // o lugar que a pessoa fixou continua, se o passo segue na mesma fase e no mesmo papel
    return { ...passoDe(x), id, fase, papel, ...(a && a.fase === fase && a.papel === papel ? { col: a.col, lin: a.lin } : {}) };
  }) : (antes?.passos ?? []).map((x) => ({ ...x }) as Rec);
  for (const [l, v, nome] of [['fases', fases, 'fases'], ['papeis', papeis, 'papéis'], ['passos', passos, 'passos']] as const) if (v.length > TETO[l]) diz(`São até ${TETO[l]} ${nome}: ${v.length - TETO[l]} ${v.length - TETO[l] === 1 ? 'ficou' : 'ficaram'} de fora.`);
  const longos = (['fases', 'papeis', 'passos'] as const).reduce((n, l) => n + ({ fases, papeis, passos })[l].filter((x) => LIMITE[l].some(([k, max]) => String(x[k] ?? '').trim().length > max)).length, 0);
  if (longos) diz(`${longos} ${longos === 1 ? 'texto comprido foi cortado' : 'textos compridos foram cortados'}. O texto de um passo vai até ${TAMANHO.t} letras, o nome até ${TAMANHO.nome} e o "certo" até ${TAMANHO.certo}.`);
  const d = normJornada({ ...antes, fases, papeis, passos, ligas: Array.isArray(q.ligacoes) ? [] : antes?.ligas ?? [] });
  if (Array.isArray(q.ligacoes)) return comLigas(d, itens(q.ligacoes), diz);
  // jornada nova sem dizer as ligações: os passos seguem na ordem da lista
  return antes || !novos ? d : normJornada({ ...d, ligas: d.passos.slice(1).map((p, i) => ({ de: d.passos[i].id, para: p.id, tipo: p.tipo === 'erro' ? 'erro' : undefined })) });
}
function comLigas(d: JornadaData, l: Rec[], diz: (m: string) => void): JornadaData {
  for (const x of l) {
    const de = achar(d, 'passos', x.de), para = achar(d, 'passos', x.para);
    if (!de || !para) { diz(`Não liguei "${curto(x.de)}" a "${curto(x.para)}": não achei o passo "${curto(de ? x.para : x.de)}".`); continue; }
    const r = ligar(d, de, para, tipoLiga(x.tipo), txt(x.rotulo)); if (!r.id) { diz(de === para ? `O passo "${curto(x.de)}" não liga nele mesmo.` : `São até ${TETO.ligas} ligações.`); continue; } d = r.dados;
  }
  return d;
}

/**
 * Aplica o pedido da IA. Sem `antes`, é jornada nova. Com `antes`, `mudar`, `somar` e `tirar` mexem numa parte só, `texto` ou a
 * lista de passos inteira redesenham, e o que não veio fica como está.
 */
export function jornadaDeSpec(spec: unknown, antes?: JornadaData, naoDeu: string[] = []): JornadaData {
  const q = obj(spec), diz = (m: string) => { if (naoDeu.length < 30 && !naoDeu.includes(m)) naoDeu.push(m); };
  let mudar = obj(q.mudar); const somar = obj(q.somar), sai = obj(q.tirar);
  let d: JornadaData | undefined = antes;
  if (txt(q.texto)?.trim()) { const r = lerTexto(txt(q.texto)!, antes); r.avisos.forEach(diz); d = antes && !r.dados.titulo ? { ...r.dados, titulo: antes.titulo } : r.dados; }
  else {
    const lp = itens(q.passos, 'texto');
    // só alguns passos, já conhecidos e sem o resto: é mudança, e não a lista inteira. Tirar os outros seria perder o trabalho da pessoa
    if (antes && lp.length && !q.fases && !q.papeis && lp.every((x) => antes.passos.some((p) => p.id === txt(x.id))) && lp.some((x) => x.fase === undefined || x.papel === undefined || (x.texto === undefined && x.nome === undefined))) mudar = { ...mudar, passos: [...itens(mudar.passos), ...lp], ...(Array.isArray(q.ligacoes) && !mudar.ligacoes ? { ligacoes: q.ligacoes } : {}) };
    else if (antes && !Array.isArray(q.passos) && (q.fases || q.papeis)) diz('Numa jornada que já existe, mude fases e papéis por mudar, somar ou tirar. A lista inteira só vale junto com os passos.');
    else if (!antes || Array.isArray(q.passos) || Array.isArray(q.ligacoes)) d = inteira(q, antes, diz);
  }
  let j = normJornada(d ?? {});
  const titulo = txt(q.titulo), sub = txt(q.subtitulo ?? q.sub), nomeCerto = txt(q.nome_certo), cor = corDe(q.cor);
  j = normJornada({ ...j, ...semNada({ titulo, sub, certo: nomeCerto, cor, legenda: typeof q.legenda === 'boolean' ? q.legenda : undefined, numeros: typeof q.numerar === 'boolean' ? q.numerar : undefined }) });

  const nao = (l: ListaJornada, v: unknown) => diz(`Não achei ${SINGULAR[l]} "${curto(v)}".`);
  const liga = (x: Rec) => { const id = txt(x.id ?? x.nome); if (id !== undefined) return j.ligas.find((l) => l.id === id)?.id; const de = achar(j, 'passos', x.de), para = achar(j, 'passos', x.para); return j.ligas.find((l) => l.de === de && l.para === para)?.id; };
  const qual = (x: Rec) => (x.de !== undefined || x.para !== undefined ? `${curto(x.de)} para ${curto(x.para)}` : x.id ?? x.nome);
  for (const x of itens(sai.ligacoes, 'id')) { const id = liga(x); if (id) j = tirar(j, 'ligas', id); else nao('ligas', qual(x)); }
  for (const x of itens(somar.fases)) { const f = faseDe(x), r = acrescentarFase(j, f.t as string, achar(j, 'fases', x.depois_de)); if (!r.id) { diz(`São até ${TETO.fases} fases.`); break; } j = f.certo ? editar(r.dados, 'fases', r.id, { certo: f.certo as string }) : r.dados; }
  for (const x of itens(somar.papeis)) { const p = papelDe(x), r = acrescentarPapel(j, p.t as string, achar(j, 'papeis', x.depois_de)); if (!r.id) { diz(`São até ${TETO.papeis} papéis.`); break; } j = editar(r.dados, 'papeis', r.id, semNada({ sub: p.sub, cor: p.cor })); }
  /** A fase e o papel ditos no pedido; o que não existe é avisado e fica de fora. */
  const onde = (x: Rec) => { const o: { fase?: string; papel?: string } = {}; for (const [k, l] of [['fase', 'fases'], ['papel', 'papeis']] as const) if (x[k] !== undefined) { const id = achar(j, l, x[k]); if (id) o[k] = id; else nao(l, x[k]); } return o; };
  for (const x of itens(somar.passos, 'texto')) {
    const novo = { ...passoDe(x), ...onde(x) } as Parameters<typeof acrescentarPasso>[1], meio = itens(x.entre, 'id').map((e) => achar(j, 'passos', e.id)), de = achar(j, 'passos', x.depois_de);
    const l = meio.length === 2 ? j.ligas.find((y) => y.de === meio[0] && y.para === meio[1]) : undefined; if (x.entre !== undefined && !l) diz(`Não achei a ligação para pôr "${curto(x.texto ?? x.nome)}" no meio: o passo entrou solto.`);
    if (x.depois_de !== undefined && !de) nao('passos', x.depois_de);
    const r = l ? inserirNaLiga(j, l.id, novo) : acrescentarPasso(j, novo, de, tipoLiga(x.tipo_ligacao)); if (!r.id) { diz(`São até ${TETO.passos} passos.`); break; }
    j = comCodigo(r.dados, r.id, x.id ?? x.ref).d;
  }
  for (const l of ['fases', 'papeis'] as const) for (const x of itens(mudar[l], 'id')) {
    const id = achar(j, l, x.id); if (!id) { nao(l, x.id ?? x.nome); continue; }
    const { t, ...resto } = (l === 'fases' ? faseDe(x) : papelDe(x)) as { t?: string }; j = editar(j, l, id, { ...resto, ...(t?.trim() ? { t } : {}) });
    const p = Number(x.posicao); if (x.posicao !== undefined && Number.isFinite(p)) j = reordenar(j, l, id, p - 1);
  }
  for (const x of itens(mudar.passos, 'id')) {
    const id = achar(j, 'passos', x.id); if (!id) { nao('passos', x.id ?? x.nome ?? x.texto); continue; }
    const o = onde(x), p = j.passos.find((y) => y.id === id)!; if ((o.fase && o.fase !== p.fase) || (o.papel && o.papel !== p.papel)) j = moverPasso(j, id, o);
    j = editar(j, 'passos', id, passoDe(x));
  }
  for (const x of itens(mudar.ligacoes, 'id')) { const id = liga(x); if (id) j = editar(j, 'ligas', id, semNada({ tipo: tipoLiga(x.tipo), rotulo: txt(x.rotulo) })); else nao('ligas', qual(x)); }
  if (Array.isArray(somar.ligacoes)) j = comLigas(j, itens(somar.ligacoes), diz);
  for (const l of ['passos', 'papeis', 'fases'] as const) for (const x of itens(sai[l], 'id')) {
    const id = achar(j, l, x.id ?? x.nome); if (!id) { nao(l, x.id ?? x.nome); continue; }
    if (l !== 'passos' && j[l].length === 1) { diz(`A jornada precisa de pelo menos ${l === 'fases' ? 'uma fase' : 'um papel'}.`); continue; }
    j = tirar(j, l, id);
  }
  return q.arrumar === true ? soltarLugar(j) : j;
}

/** O pedido diz alguma coisa para desenhar? Uma jornada nova só com o título nasceria vazia. */
export const temJornada = (spec: unknown): boolean => { const q = obj(spec); return !!txt(q.texto)?.trim() || (Array.isArray(q.passos) && q.passos.length > 0) || (Array.isArray(q.fases) && q.fases.length > 0); };

/** Todos os textos da jornada, na ordem de leitura: para a busca, para a página em HTML e para quem só lista palavras. */
export function textosDaJornada(v: unknown): string[] {
  const d = normJornada(v), papel = new Map(d.papeis.map((p) => [p.id, p.t]));
  return [d.sub, ...d.fases.flatMap((f) => [f.t, ...d.passos.filter((p) => p.fase === f.id).map((p) => `${papel.get(p.papel)}: ${[p.nome, p.t, p.sub].filter(Boolean).join(' · ')}`), f.certo && `${d.certo || 'Está certo quando'}: ${f.certo}`])].filter((x): x is string => !!x);
}
