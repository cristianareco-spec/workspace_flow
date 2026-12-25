/**
 * O endereço que age (0.44). Um link ou um pedido pode apagar, aprovar, enviar ou encerrar a sessão só de ser aberto, e o Debug
 * só olha. Aqui o endereço vira uma frase, e a frase diz se ele mostra ou age.
 *
 *   /clientes/excluirCliente.php?id=5   →   " / clientes / excluir cliente / ? id = # / "      age
 *   /contas/pagar                       →   " / contas / pagar / "                              mostra: é a lista
 *
 * "#" é o lugar de um registro (um número, um código). Apagar, limpar e executar agem sempre. Aprovar, enviar e pagar só agem
 * sobre um registro, ou sobre todos: sem ele, é a tela em que a pessoa escolhe. As palavras estão em acoes.json, e a mesma
 * conta existe na tela (src/data/acoes.ts): tests/acoes-0.44.mjs confere que as duas dizem o mesmo.
 *
 * O limite: um link que age sem dizer isso no nome passa. Por isso o lugar do Debug é um endereço de teste.
 */
const L = require('./acoes.json');

/* ---------- do endereço à frase ---------- */
const MAX = 2000, sem = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Um "%" solto não derruba a conta, nem esconde o resto do endereço. */
const decodifica = (s) => s.replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return ' '; } });
const CODIGO = /^(?:[0-9a-f]{8}-[0-9a-f-]{20,}|(?=[a-f]*\d)[0-9a-f]{12,}|:[a-z_]\w{0,60})$/i;
/** Tem número, e não é o de um registro: "v2", "passo-3", "oauth2". */
const NUMERADA = /^(?:(?:v|versao|version|passo|etapa|step|parte|part|fase|page|pagina|nivel|level|aba|tab|oauth|web|html|http|ipv|nfe|nfce|mdfe|cte|layout|modelo|model|dashboard|home|index|menu|tema|theme|demo|teste|test|q|h)[-_.]?\d+(?:[._]\d+)*|\d+\.\d+|2fa|b2[bce]|i18n|l10n|a11y|k8s|[23]d)$/i;
/** As palavras de um pedaço do endereço: "excluirCliente.php" é "excluir cliente", "PED-1234" é "ped #". */
function palavras(pedaco) {
  const s = sem(pedaco.slice(0, MAX)).trim(); if (CODIGO.test(s)) return '#';
  const t = s.replace(/\.(?:php\d?|aspx?|jspx?|x?html?|do|action|cgi|json|xml)$/i, ''), w = t.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').toLowerCase();
  return w.replace(/\{[^{}]{0,80}\}/g, ' # ').replace(/\d+/g, NUMERADA.test(t) ? ' ' : ' # ').replace(/[^a-z#]+/g, ' ').trim();
}
/** Um desenho, uma letra ou um estilo: "logout.svg" é o ícone de sair, e não a saída. */
const DESENHO = /\.(?:svg|png|jpe?g|gif|webp|avif|ico|bmp|css|map|woff2?|ttf|otf|eot|mp3|mp4|webm|ogg|wav)$/i;
const DE_DESENHO = /^(?:icons?|icones?|icon names?|family|glyphs?|symbols?|sprites?)$/, DE_REGISTRO = /(?:^| )(?:ids?|codigo|cod|uuid|guid|numero|num|ref)$/;
/** Filtro, página e data têm número, e não apontam para um registro. */
const DE_FILTRO = /^(?:|pagina|pages?|pag|pg|p|mes|ano|month|year|dia|day|date|data|de|ate|from|to|inicio|fim|start|end|desde|limite?|offset|skip|(?:per )?page(?: size)?|size|tamanho|qtd|rows|first|last|tab|aba|view|modo|mode|step|passo|etapa|v|ver|versao|version|status|situacao|tipo|type|categoria|category|ordem|ordenar|order(?: ?by)?|sort(?: ?by)?|dir|direcao|w|h|width|height|q|zoom|lat|lng|ts?|cb)$/;
function valor(nome, v) {
  if (DESENHO.test(v)) return ''; const w = v.slice(0, MAX).split('/').map(palavras).filter(Boolean).join(' / ');
  return DE_REGISTRO.test(nome) ? (v ? `${w} #` : '') : DE_FILTRO.test(nome) || /^\d{4}-\d{2}(?:-\d{2})?/.test(v) ? w.replace(/#/g, ' ') : w;
}
function frase(caminho, busca, serve) {
  const p = decodifica(caminho.slice(0, MAX)).split('/').map(palavras).filter(Boolean);
  const q = [...new URLSearchParams(busca.slice(0, MAX))].slice(0, 40).flatMap(([k, v]) => { const n = palavras(k); return DE_DESENHO.test(n) || (serve && !serve(n, v)) ? [] : [`${n} = ${valor(n, v)}`]; });
  return ` / ${p.length ? `${p.join(' / ')} / ` : ''}${q.length ? `? ${q.join(' / ')} / ` : ''}`.replace(/ {2,}/g, ' ');
}
/** O endereço e, quando há, o que vem depois do "#": muito sistema troca de tela ali. */
function frases(u, serve) {
  const h = u.hash.slice(1).replace(/^!/, ''), i = h.indexOf('?');
  return [frase(u.pathname, u.search, serve), ...(h ? [i < 0 ? frase(h.replace(/[=&]/g, '/'), '', serve) : frase(h.slice(0, i), h.slice(i), serve)] : [])];
}

/* ---------- o que a frase diz ---------- */
const algum = (...g) => g.flatMap((x) => (Array.isArray(x) ? x : [...x.comeco.map((c) => `${c}[a-z]*`), ...x.inteira])).join('|'), tem = (...g) => new RegExp(` (?:${algum(...g)}) `);
const TODOS = '(?:todos|todas|tudo|all)', FIM = L.fim.join('|'), SESSAO = '(?:sessao|sessoes|sessions?)', AGE = algum(L.registro, L.ambigua, L.junta);
const SAIR = new RegExp(` (?:[a-z]*log(?:out|off)(?!put|er |ers |let|lin|set|r[oa]s |ic|fer)[a-z]*|[a-z]*sign(?:out|off)[a-z]*|(?:log|sign) (?:/ )?(?:out|off)|(?:deslogar|desconectar|endsession|encerrarsessao)[a-z]*|(?:fazer|efetuar|realizar)?sair(?:d[aeo][a-z]*|agora|conta|sistema)?|/ (?:exit|quit) /|(?:${FIM}) (?:[a-z]+ )?(?:/ )?${SESSAO}|${SESSAO} (?:/ )?(?:# / )?(?:${TODOS} )?(?:${FIM})) `);
const ARQUIVO = tem(L.arquivo), SEMPRE = new RegExp(` (?:${algum(L.sempre)}) | [/?=] del | / (?:${L.sozinha.join('|')}) / | / cron / [a-z#]`), REGISTRO = tem(L.registro), AMBIGUA = tem(L.ambigua), JUNTA = tem(L.junta), JUNTA_ISTO = new RegExp(` (?:${algum(L.junta)}) (?:[a-z]+ ){0,3}(?:/ |= )?#`), UM_ITEM = / (?:ids?|produto|product|item|sku|codigo) = [a-z ]*#/;
const EM_TUDO = new RegExp(` (?:${AGE}) (?:[a-z]+ ){0,3}${TODOS} | ${TODOS} (?:${AGE}) `), PEDE = new RegExp(` (?:acao|action|act|op|oper|operacao|operation|do|cmd|comando|command|method|metodo|task|evento?|func|funcao|function) = (?:[a-z]+ ){0,2}(?:${AGE}) `);
const NA_API = tem(L.registro, L.junta, L.cria, L.roda), COM_REGISTRO = new RegExp(`# / (?:[a-z]+ ){0,2}(?:${algum(L.ambigua, L.abre)}) `);
/** O verbo que só dá nome a uma lista ou a um texto: "contas a pagar", "como enviar", "sync status". Trocar a senha é um formulário. */
const LISTA = / (?:a|para|pra|por|ao|de|como|to) [a-z]+(?= )/g, CONTAS = / (?:contas|titulos|duplicatas|valores) (?:\/ )?(?:pagar|receber)(?= )/g, NOME = new RegExp(` (?:sync|import|run|charge|transfer|deploy|process) (?:/ )?(?:${L.assunto.join('|')})(?= )`, 'g');
const SENHA = / (?:reset|resetar) (?:\/ )?(?:[a-z]+ )?(?:password|senha|pass|pwd)(?= )| (?:password|senha|pass|pwd) (?:\/ )?(?:reset|resetar)(?= )/g, PARECE_LOG = / (?:catalog|analog|dialog|blog|backlog|changelog|design|assign|resign|consign)(?=[a-z])/g;
const limpa = (f) => f.replace(SENHA, ' trocar senha').replace(LISTA, ' lista').replace(CONTAS, ' lista').replace(NOME, ' lista');
/** O verbo age sobre um registro? "close" e "copy" também são nomes: só contam depois do registro (/orders/9/close) ou com ele na busca (/orders/close?id=9). */
function sobreUm(x) {
  if (!x.includes('#')) return false; if (REGISTRO.test(x) || JUNTA_ISTO.test(x)) return true;
  const i = x.indexOf(' ? '), c = i < 0 ? x : x.slice(0, i + 1), q = i < 0 ? '' : x.slice(i), um = c.indexOf('#');
  return (um >= 0 && AMBIGUA.test(c.slice(um))) || (q.includes('#') && AMBIGUA.test(c)) || (UM_ITEM.test(q) && JUNTA.test(c));
}
const sai = (f) => SAIR.test(f.replace(/ (?:a|para|pra|por|ao|de) sair(?= )/g, ' lista').replace(PARECE_LOG, ' '));
const age = (f) => { const x = limpa(f); return SEMPRE.test(x) || sobreUm(x) || EM_TUDO.test(x) || PEDE.test(x); };

/** '' só mostra. `sair`: tiraria a pessoa da conta. `acao`: apagaria, aprovaria, enviaria, baixaria. */
function oQueFaz(u) { const l = frases(u); return l.some(sai) ? 'sair' : l.some((f) => age(f) || ARQUIVO.test(limpa(f))) ? 'acao' : ''; }
/** A mesma pergunta para uma chamada de API: ali não há tela de formulário, e criar, gravar e rodar também agem. */
function ageNaApi(u) { const l = frases(u); return l.some(sai) ? 'sair' : l.some((f) => { const x = limpa(f); return age(f) || ARQUIVO.test(x) || NA_API.test(x) || COM_REGISTRO.test(x); }) ? 'acao' : ''; }

/* ---------- o pedido que a própria tela faz ---------- */
// A tela pede dados com filtros de todo tipo ("?tipo=logout", "?campos=id,cancelar"). Aqui só conta o caminho, o que diz a ação
// e o que aponta para um registro: segurar um pedido que só lê estragaria a tela que se quer conferir.
const DE_ACAO = /^(?:acao|action|act|op|oper|operacao|operation|do|cmd|comando|command|method|metodo|task|evento?|func|funcao|function|fn)$/, DE_ROTA = /^(?:q|r|route|rota|pages?|pagina|page name|page id|p|path|pathname|url|uri|view|option|controller|modulo|module|mod|c|a|m)$/;
const SO_SAIR = /^(?:logout|logoff|signout|signoff|sair|deslogar|desconectar|(?:log|sign) (?:out|off)|end session)$/;
const pedidoSai = (u) => frases(u, (n, v) => DE_ACAO.test(n) || DE_ROTA.test(n) || SO_SAIR.test(palavras(v))).some(sai);
const pedidoAge = (u) => frases(u, (n) => DE_ACAO.test(n) || DE_REGISTRO.test(n)).some(age);

module.exports = { oQueFaz, ageNaApi, pedidoSai, pedidoAge, palavras, DESENHO };
