/**
 * Da prova aos achados: o que está errado numa tela, em palavras de quem usa. Um problema, um achado: o que aparece de dois
 * jeitos na prova (a API que falhou e a reclamação dela no console) vira uma linha só.
 *
 * Aviso falso faz a pessoa parar de ler os verdadeiros. Por isso o que pode ser culpa da própria visita não conta: a tela que
 * reclama depois que o trama segurou um pedido ganha um aviso só, com o jeito de liberar.
 */
import type { Achado, Ambiente, Caixa, ErroNaTela, Item, Lugar, Pedido, Peso, Prova, Queixa } from './tipos.ts';

export type Conta = { ambiente: Ambiente; /** A origem do sistema: "https://staging.exemplo.com". */ casa: string };
export const PESO: Record<Peso, number> = { quebra: 0, atencao: 1, dica: 2 };
/** Acima disto a tela, ou a API, demora. Neste computador o servidor ainda monta o programa na primeira visita. */
const LENTA: Record<Ambiente, number> = { maquina: 8000, teste: 4000, producao: 4000 }, API_LENTA = 2500;

export const seg = (ms: number) => (ms < 950 ? `${Math.max(1, Math.round(ms / 10)) * 10} ms` : `${(ms / 1000).toFixed(ms < 9950 ? 1 : 0).replace('.', ',')} s`);
const qtd = (n: number, um: string, mais: string) => (n === 1 ? um : `${n} ${mais}`);
/** O mesmo texto com outro número é o mesmo problema: "Pedido 12" e "Pedido 13". */
export const marca = (regra: string, t: string) => `${regra}|${t.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 140)}`;
const caixa = ({ x, y, w, h }: Caixa): Caixa => ({ x, y, w, h });
const origemDe = (u: string) => { try { return new URL(u).origin; } catch { return ''; } };
const hostDe = (u: string) => { try { return new URL(u).host; } catch { return ''; } };
/** O caminho curto de um arquivo que o navegador recebeu: "/src/telas/Pedidos.tsx". */
export const arquivoCurto = (u: string) => { try { return new URL(u).pathname; } catch { return u; } };
export const lugarCurto = (l: Lugar) => `${arquivoCurto(l.arquivo)}:${l.linha}${l.em ? ` (${l.em})` : ''}`;
const DE_FORA = /\/(node_modules|@vite|@react-refresh|vendor[^/]*|chunk-[^/]*)(\/|$)|\/vendor[-.]/;
/** Lugares em que cada endereço é de um dono diferente: "loja.vercel.app" e "outra.vercel.app" não têm nada em comum. */
const HOSPEDA = /(^|\.)(vercel\.app|netlify\.app|github\.io|gitlab\.io|herokuapp\.com|web\.app|firebaseapp\.com|pages\.dev|workers\.dev|azurewebsites\.net|onrender\.com|fly\.dev|railway\.app|cloudfront\.net|amazonaws\.com|ngrok\.io|ngrok-free\.app|trycloudflare\.com)$/;
/** De quem é este endereço. O programa do sistema pode vir de "cdn.loja.com.br", ou de outra porta deste computador, e continua sendo dele. */
export function donoDe(u: string): string {
  let h = ''; try { h = new URL(u).hostname.toLowerCase(); } catch { return ''; }
  if (/^(([a-z0-9-]+\.)*localhost|127(\.\d{1,3}){3}|\[::1\])$/.test(h)) return 'aqui'; if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.startsWith('[')) return h;
  const p = h.split('.'); return p.slice(HOSPEDA.test(h) || (p.length > 2 && /^(com|net|org|gov|edu|co)$/.test(p[p.length - 2])) ? -3 : -2).join('.');
}
const nosso = (u: string, casa: string) => donoDe(u) === donoDe(casa);
/** De toda a pilha, a primeira linha que é do sistema, e não de uma biblioteca. */
const nossoLugar = (p: Lugar[], casa: string) => p.find((l) => nosso(l.arquivo, casa) && !DE_FORA.test(l.arquivo)) ?? p.find((l) => nosso(l.arquivo, casa)) ?? p[0];
/** O programa é de outro dono (anúncio, chat, medidor): o defeito não é deste sistema. */
const programaDeFora = (q: Queixa, casa: string) => q.pilha.length > 0 && q.pilha.every((l) => !nosso(l.arquivo, casa));
/**
 * A ferramenta que serve o projeto enquanto alguém programa (Vite, webpack, Next) abre uma conexão ao vivo só dela, para a tela se refazer
 * a cada mudança no código. Quem usa o sistema nunca a tem: se ela falha, nada para. Só vale o sinal que não pode ser de outra coisa, o
 * programa da própria ferramenta ou um endereço que só ela usa. Na dúvida ("/ws", "/"), a conexão é do sistema.
 */
const FERRAMENTA = /\/@vite\/client(\?|$)|\/node_modules\/(webpack-dev-server|@rspack\/dev-server)\/client\//, RECARGA = /\/(_next\/(webpack-)?hmr|ng-cli-ws|rsbuild-hmr|sockjs-node)(\/|$)/;
const daFerramenta = (a: Pedido) => a.tipo === 'webSocket' && (FERRAMENTA.test(a.quem ?? '') || RECARGA.test(arquivoCurto(a.url)));

/* ---------- a tela não abriu ---------- */
function porqueNaoAbriu(cod: string): string {
  if (/CONNECTION_REFUSED|EMPTY_RESPONSE|CONNECTION_(CLOSED|RESET)/.test(cod)) return 'Nada respondeu neste endereço. Confira se o sistema está no ar.';
  if (/NAME_NOT_RESOLVED/.test(cod)) return 'Este endereço não existe na rede. Confira se está escrito certo e se a sua rede chega até ele.';
  if (/CERT|SSL/.test(cod)) return 'O certificado de segurança do endereço não é aceito pelo navegador.';
  if (/TIMED_OUT|TIMEOUT/.test(cod)) return 'O endereço não respondeu a tempo.';
  if (/INTERNET_DISCONNECTED|NETWORK_CHANGED|ADDRESS_UNREACHABLE/.test(cod)) return 'A rede caiu no meio da visita.';
  if (/TOO_MANY_REDIRECTS/.test(cod)) return 'Uma tela manda para a outra sem parar, e nenhuma abre.';
  return 'O navegador não conseguiu abrir o endereço.';
}
const NA_TELA: Record<ErroNaTela, [string, string, Peso]> = {
  quebrou: ['A tela mostra um erro', 'Quem abre esta tela vê um recado de erro no lugar do conteúdo.', 'quebra'],
  servidor: ['O erro do servidor aparece na tela', 'A pessoa vê o erro cru. Além de não funcionar, ele conta detalhes de como o sistema é feito.', 'quebra'],
  'nao-achada': ['A tela diz que não existe', 'O endereço abre, mas o sistema não acha o que mostrar nele.', 'quebra'],
  negado: ['Sem permissão para esta tela', 'A conta em que você entrou não pode ver esta tela. Se devia poder, é um problema.', 'atencao'],
};

/* ---------- as APIs ---------- */
/** O que deu errado num pedido. Vazio quando ele respondeu bem. ERR_WS_UPGRADE é a conexão ao vivo que ABRIU: o motor já não anota isto, mas o resultado guardado pelo 0.44 traz. */
export function falhaDe(p: Pedido): string {
  if (p.erro === 'ERR_WS_UPGRADE') return ''; if (p.erro === 'SEM_RESPOSTA') return 'sem-resposta'; if (p.erro) return 'nao-conectou'; const s = p.status ?? 0;
  return s >= 500 ? 'servidor' : s === 401 || s === 403 ? 'permissao' : s === 404 || s === 410 ? 'nao-existe' : s === 429 ? 'limite' : s >= 400 ? 'recusou' : '';
}
const DA_API: Record<string, (p: Pedido) => [string, string, Peso]> = {
  servidor: (p) => [`A API respondeu erro ${p.status}`, 'O defeito é no servidor: a tela pediu, e ele quebrou ao responder. O motivo está no registro dele.', 'quebra'],
  'sem-resposta': () => ['A API não respondeu', 'A tela pediu, esperou e nada voltou.', 'quebra'],
  'nao-conectou': () => ['A API não conectou', 'O pedido nem chegou ao servidor. Confira se a API está no ar e se o endereço dela está certo.', 'quebra'],
  barrada: (p) => ['O navegador barrou a API', `Ela fica em ${hostDe(p.url)} e não autoriza este endereço (CORS). O ajuste é na API, e não na tela.`, 'quebra'],
  'nao-existe': () => ['A API não achou o que a tela pediu (404)', 'Ou o endereço mudou, ou o registro não existe mais. A tela fica sem esse pedaço.', 'atencao'],
  permissao: (p) => [`A API recusou por falta de permissão (${p.status})`, 'A conta em que você entrou não pode ver estes dados, ou a tela esqueceu de se identificar.', 'atencao'],
  limite: () => ['A API pediu para esperar (429)', 'Foram pedidos demais em pouco tempo. Pode ser só a pressa desta visita.', 'dica'],
  recusou: (p) => [`A API não aceitou o pedido da tela (${p.status})`, 'A tela mandou alguma coisa que a API não esperava.', 'quebra'],
};

/* ---------- causa e efeito ---------- */
const EFEITO: Record<string, string> = { 'nao-termina': 'A tela fica carregando e não termina.', 'em-branco': 'A tela abre em branco.', 'erro-na-tela': 'Quem abre esta tela vê um recado de erro no lugar do conteúdo.' };
const CAUSA = new Set(['api-servidor', 'api-sem-resposta', 'api-nao-conectou', 'api-barrada', 'api-recusou', 'programa', 'sem-parar', 'arquivo']);

/* ---------- o que o programa disse ---------- */
/** Barulho conhecido: não atrapalha ninguém, é a página desistindo de um pedido de propósito, ou é a permissão que o trama não dá (lugar, câmera, aviso). */
const BARULHO = /GeolocationPositionError|User denied Geolocation|NotAllowedError|Notifications? permission (was |is |has been )?(denied|blocked)|ResizeObserver loop|AbortError|The (user )?aborted a request|signal is aborted|^Script error\.?$|The above error occurred in|React will try to recreate this component tree/i;
const DE_BIBLIOTECA = /^(Warning:|\[?(Vue warn|vite|HMR|React|i18next|Deprecat))|\bkey["”']? prop\b|validateDOMNesting|cannot be a descendant of|DevTools/i;
const CORS = /blocked by CORS policy/i, POLITICA = /Refused to (load|execute|connect|apply|frame|run)|violates the following Content Security Policy/i;
/** "Failed to fetch": é a API que falhou contada de novo pelo programa. */
const DA_REDE = /failed to fetch|network ?error|load failed|request failed with status code|networkerror when attempting/i;
/** O programa pegou o próprio defeito e só anotou: é assim que o Angular faz, e muito `catch` também. */
const DEFEITO = /^(\[[^\]]{1,40}\]:? )?(ERROR )?(Error: )?(Type|Reference|Range)Error\b/;

/** Mesmo com o servidor dizendo que ela não existe, a tela montou: é um sistema de página única. */
export const montou = (p: Prova) => { const o = p.olhar; return !!o && !o.vazia && !o.erroNaTela && o.letras > 40 && (p.pecas?.length ?? 0) > 3; };

export function achadosDe(p: Prova, { ambiente, casa }: Conta): Achado[] {
  const out: Achado[] = [], o = p.olhar;
  const poe = (regra: string, peso: Peso, titulo: string, diz: string, itens: Item[], resto: Partial<Achado> = {}) => { out.push({ id: itens[0]?.marca ?? regra, regra, peso, titulo, diz, itens, prova: [], ...resto }); };
  const um = (regra: string, t = ''): Item[] => [{ marca: marca(regra, t), t }];
  const varios = <T extends Caixa>(regra: string, l: T[], texto: (x: T) => string): Item[] => { const m = new Map<string, Item>(); for (const x of l) { const t = texto(x), k = marca(regra, t); m.set(m.has(k) ? `${k}#${m.size}` : k, { marca: k, t, onde: caixa(x) }); } return [...m.values()]; };

  /* ---------- abriu? ---------- */
  if (p.falhou) { poe('nao-abriu', 'quebra', 'A tela não abriu', porqueNaoAbriu(p.falhou), um('nao-abriu', p.falhou), { prova: [`O navegador disse: ${p.falhou}`] }); return out; }
  if (p.demorou) { poe('demorou', 'quebra', 'A tela não abriu em 20 segundos', 'O trama esperou, e ela não ficou pronta. O servidor pode estar sobrecarregado ou preso num pedido.', um('demorou')); return out; }
  if (p.caiu) poe('caiu', 'quebra', 'A tela derrubou a aba do navegador', 'O programa dela gastou toda a memória, ou quebrou por dentro.', um('caiu'), { prova: [`O navegador disse: ${p.caiu}`] });
  if (p.travou) poe('travou', 'quebra', 'A tela travou o navegador', 'O programa dela entrou num trabalho que não termina, e nada mais responde.', um('travou'));
  if (p.recarrega) poe('recarrega', 'quebra', 'A tela recarrega sem parar', 'Ela troca de endereço, ou se abre de novo, antes de a pessoa conseguir usar.', um('recarrega'));
  if (p.parou) poe('parada', 'atencao', `A tela ficou parada por ${seg(p.parou)}`, 'Enquanto isso, nada responde a um clique nem ao teclado. O programa dela faz um trabalho pesado demais de uma vez.', um('parada'));
  if (p.sairia) poe('sai-sozinha', 'atencao', 'Esta tela tenta encerrar a sessão', 'Só de abrir, ela manda para a saída. O trama não deixou.', um('sai-sozinha'));

  // o trama segurou um pedido que pode ser só uma consulta: o que faltar na tela pode ser culpa dele
  const presos = p.segurados.filter((s) => s.porque === 'grava'), culpaNossa = presos.length > 0 && !!o && (o.vazia || !!o.carregando || o.erroNaTela?.tipo === 'quebrou');
  if (culpaNossa) poe('segurou', 'atencao', 'Não deu para ver esta tela inteira', `O trama segurou ${qtd(presos.length, 'um pedido que parece gravar', 'pedidos que parecem gravar')}. Se ${presos.length === 1 ? 'ele só lê, libere e veja' : 'eles só leem, libere e veja'} de novo.`, presos.map((s) => ({ marca: marca('segurou', s.pedido), t: s.pedido })));

  /* ---------- o que a tela mostra ---------- */
  const s = p.status ?? 0;
  if (s >= 500) poe('servidor', 'quebra', `O servidor deu erro ${s}`, 'Ele quebrou ao montar esta tela. O motivo está no registro do servidor.', um('servidor'), { prova: [`GET ${p.url} respondeu ${s}`, ...(o?.erroNaTela?.t ? [`Na tela: ${o.erroNaTela.t}`] : [])] });
  else if ((s === 404 || s === 410) && montou(p)) poe('recarregar', 'atencao', `Recarregar esta tela dá erro ${s}`, 'Pelo menu ela abre. Com o endereço direto, ou atualizando a página, o servidor diz que ela não existe.', um('recarregar'), { prova: [`GET ${p.url} respondeu ${s}, e a tela montou mesmo assim`, 'Num sistema de página única, o servidor precisa entregar a página inicial para todos os endereços das telas.'] });
  else if (s === 404 || s === 410) poe('nao-existe', 'quebra', `Esta tela não existe (${s})`, 'Há um caminho que traz até aqui, mas o servidor não acha nada neste endereço.', um('nao-existe'), { prova: [`GET ${p.url} respondeu ${s}`] });
  else if (s === 401 || s === 403) poe('negado', 'atencao', NA_TELA.negado[0], NA_TELA.negado[1], um('negado'), { prova: [`GET ${p.url} respondeu ${s}`] });
  else if (s >= 400) poe('erro-http', 'quebra', `O servidor recusou a tela (${s})`, 'O endereço existe, mas o servidor não aceitou abrir.', um('erro-http'), { prova: [`GET ${p.url} respondeu ${s}`] });
  else if (o?.erroNaTela && !culpaNossa) { const [t, d, peso] = NA_TELA[o.erroNaTela.tipo]; poe(o.erroNaTela.tipo === 'negado' ? 'negado' : o.erroNaTela.tipo === 'nao-achada' ? 'nao-existe' : 'erro-na-tela', peso, t, d, um(o.erroNaTela.tipo === 'negado' ? 'negado' : o.erroNaTela.tipo === 'nao-achada' ? 'nao-existe' : 'erro-na-tela', o.erroNaTela.tipo === 'negado' || o.erroNaTela.tipo === 'nao-achada' ? '' : o.erroNaTela.t), { prova: o.erroNaTela.t ? [`Na tela: ${o.erroNaTela.t}`] : [] }); }
  else if (o?.vazia && !culpaNossa && !p.travou && !p.recarrega && !p.caiu && !p.baixa) poe('em-branco', 'quebra', 'A tela abriu em branco', 'Ela carregou, mas não mostra nada. Quase sempre é um erro no programa dela.', um('em-branco'));
  else if (o?.carregando && !culpaNossa && !p.recarrega) poe('nao-termina', 'quebra', 'Fica carregando e não termina', 'O trama esperou mais de 7 segundos, e o aviso de carregamento continuou.', [{ marca: marca('nao-termina', ''), t: o.carregando.t, onde: caixa(o.carregando) }]);

  /* ---------- as APIs ---------- */
  const barradas = p.avisos.filter((a) => CORS.test(a.t)), grupos = new Map<string, { p: Pedido; que: string; n: number }>();
  for (const x of p.pedidos) {
    if (x.metodo === 'OPTIONS') continue; let que = falhaDe(x); if (!que) continue;
    if (que === 'nao-conectou' && origemDe(x.url) !== casa && barradas.some((a) => a.t.includes(x.url.split('?')[0]))) que = 'barrada';
    const k = `${que}\n${x.nome}`, g = grupos.get(k); if (g) g.n++; else grupos.set(k, { p: x, que, n: 1 });
  }
  for (const { p: x, que, n } of grupos.values()) { const [t, d, peso] = DA_API[que](x); poe(`api-${que}`, peso, t, d, um(`api-${que}`, x.nome).map((i) => ({ ...i, t: x.nome })), { api: x.nome, prova: que === 'barrada' ? barradas.filter((b) => b.t.includes(x.url.split('?')[0])).slice(0, 1).map((b) => b.t) : [`${x.metodo} ${x.url} ${x.status ? `respondeu ${x.status}` : x.erro === 'SEM_RESPOSTA' ? `não respondeu em ${seg(x.ms)}` : `falhou: ${x.erro}`}${n > 1 ? `, ${n} vezes` : ''}`] }); }
  const lentas = new Map<string, Pedido>(); for (const x of p.pedidos) if (!falhaDe(x) && x.ms > API_LENTA && x.metodo !== 'OPTIONS' && x.ms > (lentas.get(x.nome)?.ms ?? 0)) lentas.set(x.nome, x);
  for (const x of lentas.values()) poe('api-lenta', 'atencao', `A API demorou ${seg(x.ms)}`, 'A tela fica esperando por ela.', um('api-lenta', x.nome).map((i) => ({ ...i, t: x.nome })), { api: x.nome, prova: [`${x.metodo} ${x.url} levou ${seg(x.ms)}`] });

  /* ---------- o programa ---------- */
  const daVez = (l: Queixa[]) => l.filter((q) => !q.depois && !BARULHO.test(q.t)), contou = new Set<string>();
  for (const q of daVez(p.erros)) {
    if (DA_REDE.test(q.t) && (grupos.size || p.segurados.length)) continue; // a API que falhou já está na lista, e o que o trama segurou não é defeito dela
    if (q.pilha.length && q.pilha.every((l) => FERRAMENTA.test(l.arquivo))) continue; // quebrou dentro da ferramenta de desenvolvimento, e não do sistema: ela mesma conta no console
    const fora = programaDeFora(q, casa), l = nossoLugar(q.pilha, casa), quando = q.n > 1 ? ` Aconteceu ${q.n} vezes.` : ''; contou.add(q.t.replace(/^Uncaught (\(in promise\) )?/, ''));
    const defeito = !q.promessa || /^(Uncaught )?(\(in promise\) )?(Type|Reference|Syntax|Range)Error/.test(q.t);
    poe(fora ? 'programa-de-fora' : 'programa', fora ? 'dica' : defeito ? 'quebra' : 'atencao', fora ? `Erro num programa de fora (${hostDe(q.pilha[0].arquivo)})` : 'Erro no programa da tela', `${fora ? 'Não é do seu sistema: é de um serviço que ele carrega.' : 'Alguma coisa nesta tela para de funcionar quando isto acontece.'}${quando}`, um('programa', q.t).map((i) => ({ ...i, t: q.t })), { ...(l ? { lugar: l } : {}), prova: [q.t, ...q.pilha.slice(0, 5).map((x) => `em ${lugarCurto(x)}`)] });
  }
  // o programa anotou a mesma falha da API: o código da resposta, ou o caminho dela, está no recado
  const contaDaApi = (t: string) => [...grupos.values()].some(({ p: x }) => (x.status && new RegExp(`\\b${x.status}\\b`).test(t)) || t.includes(arquivoCurto(x.url)));
  const politica: Queixa[] = [];
  for (const q of daVez(p.avisos)) {
    if (CORS.test(q.t) || [...contou].some((t) => t && q.t.includes(t.slice(0, 120))) || (DA_REDE.test(q.t) && (grupos.size || p.segurados.length)) || (grupos.size && contaDaApi(q.t))) continue;
    if (POLITICA.test(q.t)) { politica.push(q); continue; }
    const l = nossoLugar(q.pilha, casa), onde = { ...(l ? { lugar: l } : {}), prova: [q.t, ...(l ? [`em ${lugarCurto(l)}`] : [])] }, itens = (r: string) => um(r, q.t).map((i) => ({ ...i, t: q.t }));
    if (/hydrat|did not match|didn't match the client/i.test(q.t)) poe('hidratacao', 'atencao', 'O servidor e o navegador montaram telas diferentes', 'A tela é refeita na frente da pessoa, e pode piscar ou perder o que ela digitou.', itens('hidratacao'), onde);
    else if (/Maximum update depth/i.test(q.t)) poe('sem-parar', 'quebra', 'A tela se refaz sem parar', 'Uma mudança provoca outra, que provoca a primeira. O computador esquenta e a tela trava.', itens('sem-parar'), onde);
    else if (/Mixed Content/i.test(q.t)) poe('sem-cadeado', 'atencao', 'Uma parte da tela vem sem proteção', 'A tela é segura (https), mas pede alguma coisa por http. O navegador barra ou avisa.', itens('sem-cadeado'), onde);
    else if (DEFEITO.test(q.t) && !programaDeFora(q, casa)) poe('programa', 'atencao', 'Erro no programa da tela', 'O programa pegou o erro e só anotou. Um pedaço da tela pode ter ficado sem aparecer.', itens('programa'), onde);
    else poe('console', 'dica', DE_BIBLIOTECA.test(q.t) ? 'A biblioteca da tela deixou um aviso' : 'O programa anotou um erro', 'Não aparece para quem usa. Vale olhar: costuma ser o começo de um problema.', itens('console'), onde);
  }
  if (politica.length) poe('barrado', 'atencao', 'A regra de segurança do site barrou um pedaço da tela', 'O próprio sistema diz de onde aceita arquivos, e este não está na lista.', politica.map((q) => ({ marca: marca('barrado', q.t), t: q.t })), { prova: politica.slice(0, 4).map((q) => q.t) });

  /* ---------- os arquivos ---------- */
  const imgs = new Set((o?.imagens ?? []).map((i) => i.url)), faltou = p.arquivos.filter((a) => falhaDe(a) && !daFerramenta(a) && !/\/favicon[^/]*\.(ico|png|svg)$/i.test(a.url.split('?')[0]) && !imgs.has(a.url));
  const prog = faltou.filter((a) => (a.tipo === 'script' || a.tipo === 'stylesheet') && nosso(a.url, casa)), vivo = faltou.filter((a) => a.tipo === 'webSocket'), resto = faltou.filter((a) => !prog.includes(a) && !vivo.includes(a) && a.tipo !== 'image');
  const dosArquivos = (r: string, l: Pedido[]): Item[] => [...new Map(l.map((a) => [arquivoCurto(a.url), { marca: marca(r, arquivoCurto(a.url)), t: arquivoCurto(a.url) }])).values()], doArquivo = (l: Pedido[]) => l.slice(0, 6).map((a) => `${a.url} ${a.status ? `respondeu ${a.status}` : `falhou: ${a.erro}`}`);
  if (prog.length) poe('arquivo', 'quebra', qtd(prog.length, 'Um arquivo do programa não veio', 'arquivos do programa não vieram'), 'Sem ele, uma parte da tela não funciona ou aparece sem estilo.', dosArquivos('arquivo', prog), { prova: doArquivo(prog) });
  if (vivo.length) poe('ao-vivo', 'atencao', 'A conexão ao vivo não abriu', 'O que a tela atualiza sozinha (avisos, conversa, números ao vivo) fica parado.', dosArquivos('ao-vivo', vivo), { prova: doArquivo(vivo) });
  if (resto.length) poe('arquivo-de-apoio', 'atencao', qtd(resto.length, 'Um arquivo de apoio não veio', 'arquivos de apoio não vieram'), 'Uma letra, um som ou um serviço de fora que a tela pede e não recebe.', dosArquivos('arquivo-de-apoio', resto), { prova: doArquivo(resto) });

  /* ---------- o que se vê ---------- */
  if (o) {
    if (o.imagens.length) poe('imagem', 'atencao', qtd(o.imagens.length, 'Imagem quebrada', 'imagens quebradas'), 'No lugar dela aparece um espaço vazio.', varios('imagem', o.imagens, (x) => x.t || arquivoCurto(x.url)), { prova: o.imagens.slice(0, 6).map((x) => x.url) });
    if (o.porCima.length) poe('por-cima', 'atencao', qtd(o.porCima.length, 'Um texto por cima do outro', 'textos por cima de outros'), 'Os dois se embaralham, e não dá para ler.', varios('por-cima', o.porCima, (x) => `“${x.t}” por cima de “${x.em}”`));
    if (o.cortados.length) poe('cortado', 'atencao', qtd(o.cortados.length, 'Texto cortado', 'textos cortados'), 'Falta espaço, e o fim do texto some.', varios('cortado', o.cortados, (x) => x.t), { prova: o.cortados.map((x) => `“${x.t}” cortado ${x.lado === 'baixo' ? 'embaixo' : 'à direita'}`) });
    if (o.vazando.length) poe('sai-da-caixa', 'atencao', qtd(o.vazando.length, 'Texto saindo da caixa', 'textos saindo da caixa'), 'O texto é maior que o botão ou o quadro em volta dele.', varios('sai-da-caixa', o.vazando, (x) => x.t));
    if (o.passa) poe('larga', 'atencao', 'A tela passa da largura', `Sobram ${o.passa.sobra} pontos para o lado, e aparece uma barra de rolagem deitada.`, [{ marca: marca('larga', ''), t: o.passa.t || 'A página inteira', ...(o.passa.w ? { onde: caixa(o.passa) } : {}) }], { prova: [`Numa janela de ${o.larg} pontos, o conteúdo passa ${o.passa.sobra}${o.passa.t ? `. Quem empurra: “${o.passa.t}”` : ''}`] });
    const teste = o.estranhos.filter((x) => x.qual === 'lorem ipsum'), valor = o.estranhos.filter((x) => x.qual !== 'lorem ipsum');
    if (valor.length) poe('valor', 'atencao', `Apareceu “${valor[0].qual}” no lugar de um valor`, 'O dado não veio, e a tela mostrou o nome técnico dele.', varios('valor', valor, (x) => x.t));
    if (teste.length) poe('de-teste', 'dica', 'Texto de teste esquecido na tela', '“Lorem ipsum” é texto de enchimento.', varios('de-teste', teste, (x) => x.t));
    if (o.nSemNome) poe('sem-nome', 'dica', qtd(o.nSemNome, `Um ${o.semNome[0]?.tipo ?? 'botão'} sem nome`, 'botões ou campos sem nome'), 'Quem usa leitor de tela, e a IA, não têm como saber para que serve.', varios('sem-nome', o.semNome, (x) => x.tipo));
    if (o.nApagados) poe('apagado', 'dica', qtd(o.nApagados, 'Um texto difícil de ler', 'textos difíceis de ler'), 'A cor do texto é quase a cor do fundo.', varios('apagado', o.apagados, (x) => x.t), { prova: o.apagados.map((x) => `“${x.t}”: contraste ${String(x.k).replace('.', ',')} (o mínimo pedido é 4,5)`) });
    if (o.senha && p.foi?.startsWith('http://') && ambiente !== 'maquina') poe('senha-aberta', ambiente === 'producao' ? 'quebra' : 'atencao', 'A senha viaja sem proteção', 'O endereço é http, sem cadeado: quem estiver na mesma rede consegue ler a senha digitada.', um('senha-aberta'));
  }
  for (const c of p.chaves) poe('chave', 'quebra', `Chave secreta à mostra: ${c.tipo}`, 'Qualquer visitante consegue copiar esta chave e usar a conta do serviço. Troque a chave, e deixe a nova só no servidor.', um('chave', `${c.tipo} ${c.comeco}`).map((i) => ({ ...i, t: `${c.comeco} em ${arquivoCurto(c.arquivo)}` })), { prova: [`${c.tipo}, começa com ${c.comeco}, está em ${c.arquivo}`] });

  /* ---------- demora ---------- */
  const m = p.maior ?? 0;
  if (o && m > LENTA[ambiente] && !o.vazia) poe('lenta', 'atencao', `A tela demora ${seg(m)} para aparecer`, o.resposta > m * 0.6 ? 'Quase tudo foi espera pelo servidor.' : 'O bom é até 2,5 segundos. Acima disso, a pessoa acha que travou.', um('lenta'), { prova: [`O servidor respondeu em ${seg(o.resposta)}, a tela montou em ${seg(o.montou)} e o principal apareceu em ${seg(m)}`] });

  // a tela que ficou girando porque a API quebrou é um problema só: a causa dá o nome, e o que se vê vira o efeito dela
  const causa = out.find((a) => a.peso === 'quebra' && CAUSA.has(a.regra)), visto = causa && out.find((a) => EFEITO[a.regra]);
  if (causa && visto) { const onde = visto.itens[0]?.onde; causa.efeito = EFEITO[visto.regra]; causa.prova.push(...visto.prova); if (onde) causa.itens = causa.itens.map((i, k) => (k ? i : { ...i, onde })); out.splice(out.indexOf(visto), 1); }
  return out.sort((a, b) => PESO[a.peso] - PESO[b.peso]);
}
