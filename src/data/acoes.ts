/**
 * O endereço que age, na tela (0.44): a mesma conta do motor (electron/acoes.cjs, onde está explicada), com as mesmas palavras
 * (electron/acoes.json). tests/acoes-0.44.mjs confere que as duas dizem o mesmo de cada endereço.
 *
 * Aqui também conta o texto do link, que o motor não vê: "Aprovar" num link para /pedidos/9/a é uma ação.
 */
import L from '../../electron/acoes.json' with { type: 'json' };

type Grupo = string[] | { comeco: string[]; inteira: string[] };
export type Faz = '' | 'sair' | 'acao';
type Lugar = Pick<URL, 'pathname' | 'search' | 'hash'>;

/* ---------- do endereço à frase ---------- */
const MAX = 2000, sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const decodifica = (s: string) => s.replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return ' '; } });
const CODIGO = /^(?:[0-9a-f]{8}-[0-9a-f-]{20,}|(?=[a-f]*\d)[0-9a-f]{12,}|:[a-z_]\w{0,60})$/i;
const NUMERADA = /^(?:(?:v|versao|version|passo|etapa|step|parte|part|fase|page|pagina|nivel|level|aba|tab|oauth|web|html|http|ipv|nfe|nfce|mdfe|cte|layout|modelo|model|dashboard|home|index|menu|tema|theme|demo|teste|test|q|h)[-_.]?\d+(?:[._]\d+)*|\d+\.\d+|2fa|b2[bce]|i18n|l10n|a11y|k8s|[23]d)$/i;
function palavras(pedaco: string): string {
  const s = sem(pedaco.slice(0, MAX)).trim(); if (CODIGO.test(s)) return '#';
  const t = s.replace(/\.(?:php\d?|aspx?|jspx?|x?html?|do|action|cgi|json|xml)$/i, ''), w = t.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').toLowerCase();
  return w.replace(/\{[^{}]{0,80}\}/g, ' # ').replace(/\d+/g, NUMERADA.test(t) ? ' ' : ' # ').replace(/[^a-z#]+/g, ' ').trim();
}
const DESENHO = /\.(?:svg|png|jpe?g|gif|webp|avif|ico|bmp|css|map|woff2?|ttf|otf|eot|mp3|mp4|webm|ogg|wav)$/i;
const DE_DESENHO = /^(?:icons?|icones?|icon names?|family|glyphs?|symbols?|sprites?)$/, DE_REGISTRO = /(?:^| )(?:ids?|codigo|cod|uuid|guid|numero|num|ref)$/;
const DE_FILTRO = /^(?:|pagina|pages?|pag|pg|p|mes|ano|month|year|dia|day|date|data|de|ate|from|to|inicio|fim|start|end|desde|limite?|offset|skip|(?:per )?page(?: size)?|size|tamanho|qtd|rows|first|last|tab|aba|view|modo|mode|step|passo|etapa|v|ver|versao|version|status|situacao|tipo|type|categoria|category|ordem|ordenar|order(?: ?by)?|sort(?: ?by)?|dir|direcao|w|h|width|height|q|zoom|lat|lng|ts?|cb)$/;
function valor(nome: string, v: string): string {
  if (DESENHO.test(v)) return ''; const w = v.slice(0, MAX).split('/').map(palavras).filter(Boolean).join(' / ');
  return DE_REGISTRO.test(nome) ? (v ? `${w} #` : '') : DE_FILTRO.test(nome) || /^\d{4}-\d{2}(?:-\d{2})?/.test(v) ? w.replace(/#/g, ' ') : w;
}
/** Os nomes da busca que apontam para um registro: "?id=5", "?cliente=12". A página, o filtro e a data não contam. */
export function registroNaBusca(busca: string): string[] {
  return [...new URLSearchParams(busca.slice(0, MAX))].slice(0, 40).flatMap(([k, v]) => { const n = palavras(k); return v && !DE_DESENHO.test(n) && !DE_FILTRO.test(n) && !/^\d{4}-\d{2}(?:-\d{2})?/.test(v) && (DE_REGISTRO.test(n) || palavras(v).includes('#')) ? [k] : []; });
}
function frase(caminho: string, busca: string): string {
  const p = decodifica(caminho.slice(0, MAX)).split('/').map(palavras).filter(Boolean);
  const q = [...new URLSearchParams(busca.slice(0, MAX))].slice(0, 40).flatMap(([k, v]) => { const n = palavras(k); return DE_DESENHO.test(n) ? [] : [`${n} = ${valor(n, v)}`]; });
  return ` / ${p.length ? `${p.join(' / ')} / ` : ''}${q.length ? `? ${q.join(' / ')} / ` : ''}`.replace(/ {2,}/g, ' ');
}
function frases(u: Lugar): string[] {
  const h = u.hash.slice(1).replace(/^!/, ''), i = h.indexOf('?');
  return [frase(u.pathname, u.search), ...(h ? [i < 0 ? frase(h.replace(/[=&]/g, '/'), '') : frase(h.slice(0, i), h.slice(i))] : [])];
}

/* ---------- o que a frase diz ---------- */
const algum = (...g: Grupo[]) => g.flatMap((x) => (Array.isArray(x) ? x : [...x.comeco.map((c) => `${c}[a-z]*`), ...x.inteira])).join('|'), tem = (...g: Grupo[]) => new RegExp(` (?:${algum(...g)}) `);
const TODOS = '(?:todos|todas|tudo|all)', FIM = L.fim.join('|'), SESSAO = '(?:sessao|sessoes|sessions?)', AGE = algum(L.registro, L.ambigua, L.junta);
const SAIR = new RegExp(` (?:[a-z]*log(?:out|off)(?!put|er |ers |let|lin|set|r[oa]s |ic|fer)[a-z]*|[a-z]*sign(?:out|off)[a-z]*|(?:log|sign) (?:/ )?(?:out|off)|(?:deslogar|desconectar|endsession|encerrarsessao)[a-z]*|(?:fazer|efetuar|realizar)?sair(?:d[aeo][a-z]*|agora|conta|sistema)?|/ (?:exit|quit) /|(?:${FIM}) (?:[a-z]+ )?(?:/ )?${SESSAO}|${SESSAO} (?:/ )?(?:# / )?(?:${TODOS} )?(?:${FIM})) `);
const ARQUIVO = tem(L.arquivo), SEMPRE = new RegExp(` (?:${algum(L.sempre)}) | [/?=] del | / (?:${L.sozinha.join('|')}) / | / cron / [a-z#]`), REGISTRO = tem(L.registro), AMBIGUA = tem(L.ambigua), JUNTA = tem(L.junta), JUNTA_ISTO = new RegExp(` (?:${algum(L.junta)}) (?:[a-z]+ ){0,3}(?:/ |= )?#`), UM_ITEM = / (?:ids?|produto|product|item|sku|codigo) = [a-z ]*#/;
const EM_TUDO = new RegExp(` (?:${AGE}) (?:[a-z]+ ){0,3}${TODOS} | ${TODOS} (?:${AGE}) `), PEDE = new RegExp(` (?:acao|action|act|op|oper|operacao|operation|do|cmd|comando|command|method|metodo|task|evento?|func|funcao|function) = (?:[a-z]+ ){0,2}(?:${AGE}) `);
const NA_API = tem(L.registro, L.junta, L.cria, L.roda), COM_REGISTRO = new RegExp(`# / (?:[a-z]+ ){0,2}(?:${algum(L.ambigua, L.abre)}) `);
const LISTA = / (?:a|para|pra|por|ao|de|como|to) [a-z]+(?= )/g, CONTAS = / (?:contas|titulos|duplicatas|valores) (?:\/ )?(?:pagar|receber)(?= )/g, NOME = new RegExp(` (?:sync|import|run|charge|transfer|deploy|process) (?:/ )?(?:${L.assunto.join('|')})(?= )`, 'g');
const SENHA = / (?:reset|resetar) (?:\/ )?(?:[a-z]+ )?(?:password|senha|pass|pwd)(?= )| (?:password|senha|pass|pwd) (?:\/ )?(?:reset|resetar)(?= )/g, PARECE_LOG = / (?:catalog|analog|dialog|blog|backlog|changelog|design|assign|resign|consign)(?=[a-z])/g;
const limpa = (f: string) => f.replace(SENHA, ' trocar senha').replace(LISTA, ' lista').replace(CONTAS, ' lista').replace(NOME, ' lista');
function sobreUm(x: string): boolean {
  if (!x.includes('#')) return false; if (REGISTRO.test(x) || JUNTA_ISTO.test(x)) return true;
  const i = x.indexOf(' ? '), c = i < 0 ? x : x.slice(0, i + 1), q = i < 0 ? '' : x.slice(i), um = c.indexOf('#');
  return (um >= 0 && AMBIGUA.test(c.slice(um))) || (q.includes('#') && AMBIGUA.test(c)) || (UM_ITEM.test(q) && JUNTA.test(c));
}
const sai = (f: string) => SAIR.test(f.replace(/ (?:a|para|pra|por|ao|de) sair(?= )/g, ' lista').replace(PARECE_LOG, ' '));
const age = (f: string) => { const x = limpa(f); return SEMPRE.test(x) || sobreUm(x) || EM_TUDO.test(x) || PEDE.test(x); };

/** '' só mostra. `sair`: tiraria a pessoa da conta. `acao`: apagaria, aprovaria, enviaria, baixaria. */
export function oQueFaz(u: Lugar): Faz { const l = frases(u); return l.some(sai) ? 'sair' : l.some((f) => age(f) || ARQUIVO.test(limpa(f))) ? 'acao' : ''; }
/** A mesma pergunta para uma chamada de API: ali não há tela de formulário, e criar, gravar e rodar também agem. */
export function ageNaApi(u: Lugar): Faz { const l = frases(u); return l.some(sai) ? 'sair' : l.some((f) => { const x = limpa(f); return age(f) || ARQUIVO.test(x) || NA_API.test(x) || COM_REGISTRO.test(x); }) ? 'acao' : ''; }

/* ---------- o texto do link ---------- */
const NO_TEXTO = tem(L.texto), COMECA = new RegExp(`^ / (?:${algum(L.sempre, L.registro, L.ambigua, L.junta)}) `);
/** O que está escrito no link diz que ele age? Apagar e sair valem em qualquer lugar da frase. "Aprovar" e "Executar" no começo, e só quando o link aponta para um registro: num menu, são o nome da tela. */
export function textoAge(nome: string, u: Lugar): boolean {
  const f = ` / ${palavras(nome.slice(0, 200))} / `, x = limpa(f);
  return sai(f) || NO_TEXTO.test(x) || EM_TUDO.test(x) || (COMECA.test(x) && frases(u).some((y) => y.includes('#')));
}
