/**
 * A conferência da API (0.44): chama o que ela diz que busca dados, uma vez cada, e tira a conclusão. Quem chama de verdade é o
 * motor (electron/debug-api.cjs), e a resposta não sai de lá: daqui para a frente só se vê se respondeu, em quanto tempo, se bate
 * com a descrição e se estava fechada como devia.
 *
 * Só o que lê é chamado. O que grava, apaga, baixa ou encerra a sessão aparece na lista, e fica de fora.
 */
import { pareceLogin } from '../mapear.ts';
import { falhaDe, seg } from './achados.ts';
import { enderecoDa, porqueNao, type Sabe } from './descricao.ts';
import type { Achado, ApiLigada, ChamadaApi, FimApi, Peso, RespostaApi, VeioApi } from './tipos.ts';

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
  else if (que === 'nao-existe' || s === 405) poe('api-nao-existe', 'atencao', `Está na descrição, e a API não tem (${s})`, 'A descrição promete esta chamada, e o servidor não a conhece. Uma das duas está velha.');
  else if (que === 'recusou') poe('api-pede-mais', 'dica', `A API pediu mais alguma coisa (${s})`, 'Só com o que a descrição diz não deu para chamar. Falta contar nela o que é preciso mandar.');
  if (que || s >= 400) return out;
  if (r.aberta) poe('api-aberta', 'quebra', 'A API entrega dados sem pedir entrada', 'A descrição diz que ela é fechada, e ela respondeu a um pedido sem entrada nenhuma. Quem tiver o endereço lê estes dados.', { prova: [disse, 'O mesmo pedido, sem entrada nenhuma, também foi atendido.'] });
  if (r.pagina) poe('api-pagina', 'quebra', 'Veio uma página no lugar dos dados', 'Quem pediu espera dados, e a API mandou uma página. Quase sempre o endereço mudou, ou o servidor esconde um erro.');
  if (r.difere?.length) poe('api-forma', 'atencao', 'A resposta não bate com a descrição', 'Quem usa esta API espera uma coisa e recebe outra. É daí que saem campos vazios e contas erradas na tela.', { itens: r.difere.slice(0, 12).map((d) => ({ marca: `api-forma|${c.nome}|${d.campo}`, t: d.que === 'falta' ? `${d.campo} não veio` : `${d.campo}: promete ${NOME_TIPO[d.promete] ?? d.promete}, veio ${NOME_TIPO[d.veio ?? ''] ?? d.veio}` })) });
  if (r.ms > LENTA) poe('api-lenta', 'atencao', `A API demorou ${seg(r.ms)}`, 'Funciona, mas quem usa espera. Tempo bom é abaixo de 1 segundo.');
  return out;
}

/** A API respondeu, bem ou mal. Sem rede, sem tempo ou com o porteiro dizendo que não há ninguém atrás, ela não disse nada. */
export const respondeuApi = (r: Pick<RespostaApi, 'recusa' | 'erro' | 'status'>) => !r.recusa && !r.erro && r.status !== 502 && r.status !== 503 && r.status !== 504;
/** Numa chamada sem problema, o que foi conferido. */
export function conferidoApi(c: Pick<ChamadaApi, 'forma'>, r: RespostaApi): string[] {
  return [`Respondeu ${r.status} em ${seg(r.ms)}.`, ...(c.forma && r.tamanho && !r.difere?.length ? ['Os campos batem com a descrição.'] : []), ...(r.aberta === false ? ['Sem entrada nenhuma ela recusa: está fechada, como devia.'] : [])];
}

export type JeitoApi = { /** Quantos pedidos ao mesmo tempo. */ vias: number; /** Descanso entre um e outro (ms). */ pausa?: number; vale: () => boolean; agora?: () => number; /** O motivo, na voz do trama. */ porque?: (e: unknown) => string };
const descansa = (ms: number) => new Promise((r) => { setTimeout(r, ms); }), encerrou = (e: unknown) => /A visita parou/.test(String((e as Error)?.message ?? e));
const graves = (l: Achado[]) => l.filter((a) => a.peso !== 'dica');

/**
 * Confere a API inteira, ou só estas chamadas. Primeiro as que não dependem de registro: a lista de clientes mostra um cliente, e
 * é ele que a ficha abre depois. Para quando ela cai, quando pede para esperar e quando nada abre sem entrar.
 */
export async function andarApi(chamar: (c: ChamadaApi, url: string) => Promise<VeioApi>, comeco: ApiLigada, nomes: string[] | undefined, { vistos, ids = {} }: { vistos: string[]; /** Guarda aqui o que as listas mostram: quem continua depois não precisa pedir de novo. */ ids?: Sabe['ids'] }, j: JeitoApi, poe: (a: ApiLigada, chamando: string[], conta: { foram: number; de: number }) => void): Promise<ApiLigada> {
  const sabe: Sabe = { vistos, ids }, agora = j.agora ?? Date.now, quais = comeco.chamadas.filter((c) => !porqueNao(c) && (!nomes || nomes.includes(c.nome))), indo = new Set<string>(), foram = new Set<string>();
  let a: ApiLigada = { ...comeco, fim: '' }, fim: FimApi = '', caiu = 0, recusadas = 0, abriram = 0, de = quais.length;
  const diz = () => poe(a, [...indo], { foram: foram.size, de }), muda = (n: Partial<ApiLigada>) => { a = { ...a, ...n }; diz(); }, valores = (c: ChamadaApi) => (c.pede ?? []).filter((p) => p.em === 'caminho').length;
  const uma = async (c: ChamadaApi) => {
    const velha = comeco.respostas[c.nome], e = nomes && velha?.url ? { url: velha.url, de: velha.de } : enderecoDa(c, a, sabe); if ('falta' in e) { de--; return; }
    indo.add(c.nome); diz();
    try {
      const { ids, ...r } = await chamar(c, e.url); if (!j.vale() || fim) return;
      if (r.status === 429) { fim = 'limite'; return; }
      caiu = r.erro && r.erro !== 'SEM_RESPOSTA' ? caiu + 1 : 0; if (caiu >= 3) fim = 'caiu';
      if (c.fechada) { if (pedeEntrada(r)) recusadas++; else if ((r.status ?? 500) < 400) abriram++; }
      if (ids && !valores(c)) sabe.ids[c.caminho] = ids;
      const nova: RespostaApi = { ...r, quando: agora(), url: e.url, ...(e.de ? { de: e.de } : {}) }, antes = velha && !velha.recusa ? achadosApi(c, velha) : null, agoraTem = achadosApi(c, nova);
      const novos = antes ? agoraTem.filter((x) => !antes.some((y) => y.id === x.id)).map((x) => x.id) : [], resolvidos = antes ? graves(antes).filter((x) => !agoraTem.some((y) => y.regra === x.regra)).map((x) => x.titulo) : [];
      foram.add(c.nome); indo.delete(c.nome); muda({ respostas: { ...a.respostas, [c.nome]: { ...nova, ...(novos.length ? { novos } : {}), ...(resolvidos.length ? { resolvidos } : {}) } } });
    } catch (x) { if (encerrou(x)) fim ||= 'parada'; else if (j.vale()) { foram.add(c.nome); indo.delete(c.nome); muda({ respostas: { ...a.respostas, [c.nome]: { quando: agora(), url: e.url, ms: 0, recusa: j.porque?.(x) ?? String((x as Error)?.message ?? x) } } }); } }
    finally { indo.delete(c.nome); }
    if (j.pausa && !fim) await descansa(j.pausa);
  };
  // sem entrada nada fechado abre: três recusas seguidas já dizem tudo, e o resto não precisa ser chamado
  const trancada = () => !abriram && recusadas >= 3;
  for (const leva of [quais.filter((c) => !valores(c)), quais.filter((c) => valores(c)).sort((x, y) => valores(x) - valores(y))]) {
    const fila = [...leva], via = async () => { for (let c = fila.shift(); c && !fim && j.vale(); c = fila.shift()) { await uma(c); if (trancada()) fim ||= 'entrar'; } };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(j.vias, fila.length)) }, via));
  }
  if (!j.vale()) fim ||= 'parada'; if (!fim && recusadas && !abriram) fim = 'entrar';
  const r = { ...a.respostas };
  // parou porque falta a entrada, ou porque a API saiu do ar: é um aviso só, e não um defeito em cada chamada. O que já se sabia dela volta
  const daParada = (x?: RespostaApi) => !!x && (fim === 'entrar' ? pedeEntrada(x) : fim === 'caiu' && !!x.erro && x.erro !== 'SEM_RESPOSTA');
  for (const k of foram) if (daParada(r[k])) { const era = comeco.respostas[k]; if (era && !daParada(era)) r[k] = era; else delete r[k]; }
  if (!fim && !nomes) for (const k of Object.keys(r)) if (!foram.has(k)) delete r[k];
  // quem continua uma conferência parada fecha a conta quando não resta nada que dê para chamar
  const resta = () => comeco.chamadas.some((c) => !porqueNao(c) && !r[c.nome] && 'url' in enderecoDa(c, a, sabe));
  muda({ respostas: r, fim, ...(foram.size && !fim && (!nomes || (!comeco.conferida && !resta())) ? { conferida: agora() } : {}) }); return a;
}
