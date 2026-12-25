/**
 * A conferência da API (0.44): chama o que ela diz que busca dados, uma vez cada, e tira a conclusão. Quem chama de verdade é o
 * motor (electron/debug-api.cjs), e a resposta não sai de lá: daqui para a frente só se vê se respondeu, em quanto tempo, se bate
 * com a descrição e se estava fechada como devia.
 *
 * Só o que lê é chamado. O que grava, apaga, baixa ou encerra a sessão aparece na lista, e fica de fora.
 */
import { pareceLogin } from '../mapear.ts';
import { falhaDe, seg } from './achados.ts';
import { enderecoDa, maeDe, porqueNao, type Sabe } from './descricao.ts';
import type { Achado, ApiLigada, ChamadaApi, FimApi, Forma, Peso, RespostaApi, VeioApi } from './tipos.ts';

const LENTA = 2500, NOME_TIPO: Record<string, string> = { texto: 'texto', numero: 'número', logico: 'sim ou não', lista: 'lista', objeto: 'grupo de campos', nada: 'nada' };
/** A API pediu a entrada: recusou, ou mandou para a página de entrar. */
const pedeEntrada = (r: Pick<RespostaApi, 'status' | 'foi' | 'pede'>) => r.status === 401 || !!r.pede || (!!r.foi && pareceLogin(r.foi));

export function achadosApi(c: Pick<ChamadaApi, 'nome' | 'fechada'>, r: RespostaApi): Achado[] {
  if (r.recusa) return []; const out: Achado[] = [], s = r.status ?? 0, disse = `GET ${r.url} ${s ? `respondeu ${s} em ${seg(r.ms)}` : r.erro === 'SEM_RESPOSTA' ? `não respondeu em ${seg(r.ms)}` : `falhou: ${r.erro}`}`;
  const poe = (regra: string, peso: Peso, titulo: string, diz: string, mais: Partial<Achado> = {}) => { out.push({ id: `${regra}|${c.nome}`, regra, peso, titulo, diz, itens: [{ marca: `${regra}|${c.nome}`, t: c.nome }], api: c.nome, prova: [disse], ...mais }); };
  const que = pedeEntrada(r) ? 'permissao' : falhaDe({ metodo: 'GET', url: r.url, nome: c.nome, ms: r.ms, status: r.status, erro: r.erro });
  if (que === 'servidor') poe('api-servidor', 'quebra', `A API respondeu erro ${s}`, 'O defeito é no servidor: ele quebrou ao responder. O motivo está no registro dele.');
  else if (que === 'sem-resposta') poe('api-sem-resposta', 'quebra', 'A API não respondeu', 'O trama pediu, esperou e nada voltou.');
  else if (que === 'nao-conectou') poe('api-nao-conectou', 'quebra', 'A API não conectou', 'O pedido nem chegou ao servidor. Confira se a API está no ar e se o endereço dela está certo.');
  else if (que === 'permissao') poe('api-permissao', 'atencao', `A API recusou por falta de permissão (${s || 'entrada'})`, 'A conta em que você entrou não pode ver estes dados. Se devia poder, é um problema.');
  else if (que === 'nao-existe' && r.de === 'descricao') poe('api-exemplo', 'dica', 'O exemplo da descrição não existe mais', `A descrição sugere um registro que a API não acha (${s}). Um exemplo que existe ajuda quem for usar.`);
  else if (que === 'nao-existe' && !r.existe && (r.de === 'lista' || r.de === 'tela')) poe('api-registro', 'dica', `O registro que o trama usou não foi achado (${s})`, r.de === 'tela' ? 'Uma tela pediu este registro, e ele não existe mais. Cace de novo para o trama usar outro.' : 'A lista mostrou este registro, e ele não abriu. Se ele foi apagado há pouco, confira de novo: o trama lê a lista outra vez.');
  else if (que === 'nao-existe' || s === 405) poe('api-nao-existe', 'atencao', `Está na descrição, e a API não tem (${s})`, r.existe ? 'O registro existe, e esta chamada não achou nada dele. Ou ela mudou de endereço, ou ele não tem isso.' : 'A descrição promete esta chamada, e o servidor não a conhece. Uma das duas está velha.');
  else if (que === 'recusou') poe('api-pede-mais', 'dica', `A API pediu mais alguma coisa (${s})`, 'Só com o que a descrição diz não deu para chamar. Falta contar nela o que é preciso mandar.');
  if (que || s >= 400) return out;
  if (r.aberta) poe('api-aberta', 'quebra', 'A API entrega dados sem pedir entrada', 'A descrição diz que ela é fechada, e ela respondeu a um pedido sem entrada nenhuma. Quem tiver o endereço lê estes dados.', { prova: [disse, 'O mesmo pedido, sem entrada nenhuma, também foi atendido.'] });
  if (r.quebrada) poe('api-quebrada', 'quebra', 'A resposta veio quebrada', 'A API diz que manda dados, e eles não abrem: falta um pedaço, ou veio outra coisa junto. Quem pediu não consegue usar.');
  if (r.pagina) poe('api-pagina', 'quebra', 'Veio uma página no lugar dos dados', 'Quem pediu espera dados, e a API mandou uma página. Quase sempre o endereço mudou, ou o servidor esconde um erro.');
  if (r.difere?.length) poe('api-forma', 'atencao', 'A resposta não bate com a descrição', 'Quem usa esta API espera uma coisa e recebe outra. É daí que saem campos vazios e contas erradas na tela.', { itens: r.difere.slice(0, 12).map((d) => ({ marca: `api-forma|${c.nome}|${d.campo}`, t: d.que === 'falta' ? `${d.campo} não veio` : `${d.campo}: promete ${NOME_TIPO[d.promete] ?? d.promete}, veio ${NOME_TIPO[d.veio ?? ''] ?? d.veio}` })) });
  if (r.ms > LENTA) poe('api-lenta', 'atencao', `A API demorou ${seg(r.ms)}`, 'Funciona, mas quem usa espera. Tempo bom é abaixo de 1 segundo.');
  return out;
}

/** A API respondeu, bem ou mal. Sem rede, sem tempo ou com o porteiro dizendo que não há ninguém atrás, ela não disse nada. */
export const respondeuApi = (r: Pick<RespostaApi, 'recusa' | 'erro' | 'status'>) => !r.recusa && !r.erro && r.status !== 502 && r.status !== 503 && r.status !== 504;
/** A descrição diz algum campo? "É um objeto" sozinho não diz nada que dê para conferir. */
const prometeCampos = (f?: Forma): boolean => !!f && (f.t === 'lista' ? prometeCampos(f.i) : !!(f.c || f.r));
/** Numa chamada sem problema, o que foi conferido. */
export function conferidoApi(c: Pick<ChamadaApi, 'forma'>, r: RespostaApi): string[] {
  const campos = !prometeCampos(c.forma) || !r.tamanho || r.difere?.length ? '' : r.comparou ? 'Os campos batem com a descrição.' : r.comparou === false ? 'Uma parte veio vazia, e não deu para comparar tudo com a descrição.' : r.grande ? 'A resposta é grande demais para comparar com a descrição.' : 'Não veio em JSON, e não deu para comparar com a descrição.';
  return [`Respondeu ${r.status} em ${seg(r.ms)}.`, ...(campos ? [campos] : []), ...(r.aberta === false ? ['Sem entrada nenhuma ela recusa: está fechada, como devia.'] : [])];
}

export type JeitoApi = { /** Quantos pedidos ao mesmo tempo. */ vias: number; /** Descanso entre um e outro (ms). */ pausa?: number; /** Descanso depois que ela pede para esperar (ms). */ espera?: number; vale: () => boolean; agora?: () => number; /** O motivo, na voz do trama. */ porque?: (e: unknown) => string };
const descansa = (ms: number) => new Promise((r) => { setTimeout(r, ms); }), encerrou = (e: unknown) => /A visita parou/.test(String((e as Error)?.message ?? e));
const graves = (l: Achado[]) => l.filter((a) => a.peso !== 'dica');

/** Sumiu desta resposta: foi resolvido? Só com a prova. A que não chegou, a vazia e a que não foi comparada não dizem nada. */
export const provou = (regra: string, r: RespostaApi) => !r.erro && (r.status ?? 500) < 400 && (regra === 'api-aberta' ? r.aberta === false : regra === 'api-forma' ? r.comparou === true : true);
const semRegistro = (r: Pick<RespostaApi, 'status' | 'de'>) => (r.status === 404 || r.status === 410) && (r.de === 'lista' || r.de === 'tela'), semBusca = (u: string) => u.replace(/[?#].*$/s, '').replace(/\/+$/, '');

/**
 * Confere a API inteira, ou só estas chamadas. Primeiro as que não dependem de registro: a lista de clientes mostra um cliente, e
 * é ele que a ficha abre depois. Para quando ela cai, quando pede para esperar e quando nada abre sem entrar. Uma chamada que
 * derruba a conexão, ou que tem um limite só dela, não para as outras.
 */
export async function andarApi(chamar: (c: ChamadaApi, url: string) => Promise<VeioApi>, comeco: ApiLigada, nomes: string[] | undefined, { vistos, ids = {} }: { vistos: string[]; /** Guarda aqui o que as listas mostram: quem continua depois não precisa pedir de novo. */ ids?: Sabe['ids'] }, j: JeitoApi, poe: (a: ApiLigada, chamando: string[], conta: { foram: number; de: number }) => void): Promise<ApiLigada> {
  const sabe: Sabe = { vistos, ids }, outros: Sabe['ids'] = {}, agora = j.agora ?? Date.now, lista = (c: ChamadaApi) => { const p = (c.pede ?? []).find((x) => x.em === 'caminho'); return p ? maeDe(c.caminho, p.nome) : semBusca(c.caminho); }, valores = (c: ChamadaApi) => (c.pede ?? []).filter((p) => p.em === 'caminho').length;
  // o registro da outra vez não existia: a lista é lida de novo, para o trama usar um que existe
  const reler = new Set(nomes ? comeco.chamadas.filter((c) => { const v = comeco.respostas[c.nome]; return nomes.includes(c.nome) && !!v && v.de === 'lista' && semRegistro(v); }).map(lista) : []), quais = comeco.chamadas.filter((c) => !porqueNao(c) && (!nomes || nomes.includes(c.nome) || (!valores(c) && reler.has(lista(c)))));
  // sem a descrição dizer quais pedem entrada, quem diz é a resposta de todas
  const diz401 = comeco.chamadas.some((c) => c.fechada), indo = new Set<string>(), foram = new Set<string>(), adiadas = new Set<ChamadaApi>();
  let a: ApiLigada = { ...comeco, fim: '' }, fim: FimApi = '', caiu = 0, esperas = 0, recusadas = 0, abriram = 0, de = quais.length, boa: { c: ChamadaApi; url: string } | undefined;
  const dantes = comeco.chamadas.find((c) => { const r = comeco.respostas[c.nome]; return !porqueNao(c) && !!r?.url && respondeuApi(r) && (r.status ?? 500) < 500; });
  const diz = () => poe(a, [...indo], { foram: foram.size, de }), muda = (n: Partial<ApiLigada>) => { a = { ...a, ...n }; diz(); }, semRede = (r: Pick<VeioApi, 'erro'>) => !!r.erro && r.erro !== 'SEM_RESPOSTA';
  const guarda = (c: ChamadaApi, nova: RespostaApi) => {
    const velha = comeco.respostas[c.nome], antes = velha && !velha.recusa ? achadosApi(c, velha) : null, tem = achadosApi(c, nova), novos = antes ? tem.filter((x) => !antes.some((y) => y.id === x.id)).map((x) => x.id) : [], resolvidos = antes ? graves(antes).filter((x) => !tem.some((y) => y.regra === x.regra) && provou(x.regra, nova)).map((x) => x.titulo) : [];
    muda({ respostas: { ...a.respostas, [c.nome]: { ...nova, ...(novos.length ? { novos } : {}), ...(resolvidos.length ? { resolvidos } : {}) } } });
  };
  // três que não conectam, uma atrás da outra: ou a API saiu do ar, ou o defeito é só delas. Quem diz é uma que já respondeu
  const noAr = async () => { const q = boa ?? (dantes && { c: dantes, url: comeco.respostas[dantes.nome].url }); return !!q && !semRede(await chamar(q.c, q.url)); };
  /** Faz uma chamada. `adia`: ela pediu para esperar, e volta para o fim da fila. */
  const uma = async (c: ChamadaApi): Promise<'adia' | void> => {
    const velha = comeco.respostas[c.nome], e = nomes && velha?.url && !semRegistro(velha) ? { url: velha.url, de: velha.de } : enderecoDa(c, a, sabe); if ('falta' in e) { de--; return; }
    indo.add(c.nome); diz();
    try {
      let { ids: um, outro, ...r } = await chamar(c, e.url), { url } = e, existe = false; if (!j.vale() || fim) return;
      // a lista mostrou este registro, e ele não abriu. Antes de dizer que a API não tem a chamada, o trama tenta com o outro da mesma lista
      const mae = lista(c), dois = r.status === 404 && e.de === 'lista' && outros[mae] ? enderecoDa(c, a, { vistos: [], ids: outros }) : null;
      if (dois && 'url' in dois && dois.url !== url) {
        if (j.pausa) await descansa(j.pausa); const { ids: _i, outro: _o, ...r2 } = await chamar(c, dois.url); if (!j.vale() || fim) return;
        if (r2.status === 404) existe = true; else if (r2.status !== 429 && !r2.erro) { r = r2; url = dois.url; sabe.ids[mae] = outros[mae]; delete outros[mae]; }
      }
      if (r.status === 429) { if (++esperas >= 3) fim = 'limite'; else { if (j.espera !== 0) await descansa(j.espera ?? 1500); if (!adiadas.has(c)) { adiadas.add(c); return 'adia'; } } return; }
      esperas = 0; if (!semRede(r)) { caiu = 0; if ((r.status ?? 500) < 500) boa ??= { c, url }; } else if (++caiu >= 3) { if (await noAr()) caiu = 0; else fim ||= 'caiu'; if (!j.vale()) return; }
      const conta = c.fechada || !diz401; if (pedeEntrada(r)) { if (conta || (velha && !velha.recusa && !pedeEntrada(velha))) recusadas++; } else if (conta && (r.status ?? 500) < 400) abriram++;
      if (um && !valores(c)) { sabe.ids[mae] = um; if (outro) outros[mae] = outro; }
      foram.add(c.nome); indo.delete(c.nome); guarda(c, { ...r, quando: agora(), url, ...(e.de ? { de: e.de } : {}), ...(existe ? { existe } : {}) });
    } catch (x) { if (encerrou(x)) fim ||= 'parada'; else if (j.vale()) { foram.add(c.nome); indo.delete(c.nome); muda({ respostas: { ...a.respostas, [c.nome]: { quando: agora(), url: e.url, ms: 0, recusa: j.porque?.(x) ?? String((x as Error)?.message ?? x) } } }); } }
    finally { indo.delete(c.nome); }
    if (j.pausa && !fim) await descansa(j.pausa);
  };
  // sem entrada nada fechado abre: três recusas seguidas já dizem tudo, e o resto não precisa ser chamado
  const trancada = () => !abriram && recusadas >= 3;
  for (const leva of [quais.filter((c) => !valores(c)), quais.filter((c) => valores(c)).sort((x, y) => valores(x) - valores(y) || x.caminho.length - y.caminho.length)]) {
    const fila = [...leva], via = async () => { for (let c = fila.shift(); c && !fim && j.vale(); c = fila.shift()) { if (await uma(c) === 'adia') fila.push(c); if (trancada()) fim ||= 'entrar'; } };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(j.vias, fila.length)) }, via));
  }
  if (!j.vale()) fim ||= 'parada'; if (!fim && recusadas && (!abriram || (!diz401 && recusadas >= 3 && recusadas > abriram))) fim = 'entrar'; if (!fim && [...adiadas].some((c) => !foram.has(c.nome))) fim = 'limite';
  // o registro abriu por outra chamada: ele existe, e esta é que a API não tem
  const abertas = comeco.chamadas.flatMap((c) => { const x = a.respostas[c.nome]; return valores(c) && x?.url && !x.recusa && !x.erro && (x.status ?? 500) < 400 ? [semBusca(x.url)] : []; });
  for (const c of quais) { const x = a.respostas[c.nome]; if (x && foram.has(c.nome) && semRegistro(x) && !x.existe && abertas.some((u) => semBusca(x.url).startsWith(`${u}/`))) { const { novos: _n, resolvidos: _r, ...y } = x; guarda(c, { ...y, existe: true }); } }
  const r = { ...a.respostas };
  // parou porque falta a entrada, ou porque a API saiu do ar: é um aviso só, e não um defeito em cada chamada. O que já se sabia dela volta
  const daParada = (x?: RespostaApi) => !!x && (fim === 'entrar' ? pedeEntrada(x) : fim === 'caiu' && !!x.erro && x.erro !== 'SEM_RESPOSTA');
  for (const k of foram) if (daParada(r[k])) { const era = comeco.respostas[k]; if (era && !daParada(era)) r[k] = era; else delete r[k]; }
  if (!fim && !nomes) for (const k of Object.keys(r)) if (!foram.has(k)) delete r[k];
  // quem continua uma conferência parada fecha a conta quando não resta nada que dê para chamar
  const resta = () => comeco.chamadas.some((c) => !porqueNao(c) && !r[c.nome] && 'url' in enderecoDa(c, a, sabe));
  muda({ respostas: r, fim, ...(foram.size && !fim && (!nomes || (!comeco.conferida && !resta())) ? { conferida: agora() } : {}) }); return a;
}
