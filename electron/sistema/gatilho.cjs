/** Por dentro (0.43) · o que dispara uma chamada na tela: abrir, clicar em "Salvar", enviar o formulário. */
const { fecha } = require('./texto.cjs');
const { atras } = require('./modulos.cjs');
const V = require('./valores.cjs');
const { atributos } = require('./usos.cjs');

const AO_ABRIR = /^(?:useEffect|useLayoutEffect|useSWR\w*|useQuery|useQueries|useSuspenseQuery|useInfiniteQuery|usePrefetchQuery|onMounted|onBeforeMount|onMount|componentDidMount|useFocusEffect|useAsync|useFetch|useAsyncData|useLoaderData|useInsertionEffect|useAsyncEffect)$/;
const CLICA = /^(?:on(?:Click|Press|Tap|DoubleClick|MouseDown|PointerDown|LongPress|Confirm\w*|Save|Delete|Remove|Add|Create|Close|Open|Toggle|Select|Action|Buy|Pay)|@click|v-on:click)$/i, ENVIA = /^(?:onSubmit|action|formAction|@submit(?:\.\w+)*)$/, MUDA = /^on(?:Change\w*|Input|Blur|Value\w*|Checked\w*|Drop|KeyDown|KeyUp|Search|Scroll)$/;
/** Só o que se lê: "× Fechar" vira "Fechar" e "›" sozinho não é nome de botão. */
const enxuga = (t) => {
  const x = t.slice(0, 400).replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}"'“‘(#$@]+|[^\p{L}\p{N}"'”’)!?.…%]+$/gu, '');
  return !/[\p{L}\p{N}]/u.test(x) ? '' : x.length > 42 ? `${x.slice(0, 41).trim()}…` : x;
};

/** O último texto entre aspas de um { … } da tela: {salvando ? 'Salvando' : 'Salvar'}. O que só é comparado não conta. */
function falas(arq, a, b, dentro) {
  const s = arq.esq.slice(a, b), c = arq.cod.slice(a, b), t = /^\s*(?:[\w$]+\.)?t\s*\(\s*(['"`])([^'"`]+)\1/.exec(c);
  if (t) return t[2];
  const l = [...c.matchAll(/(['"`])([^'"`{}<>]{2,40})\1/g)].filter((m) => s[m.index] === m[1] && !dentro.some((x) => m.index + a >= x.ini && m.index + a < x.fim) && !/(?:[=!]==?|\bcase|\[)\s*$/.test(s.slice(0, m.index)) && !/^\s*(?:[=!]==?|\])/.test(s.slice(m.index + m[0].length)));
  return l.length && !/\(/.test(dentro.reduce((r, x) => r.slice(0, x.ini - a) + ' '.repeat(Math.min(x.fim, b) - x.ini) + r.slice(x.fim - a), s)) ? l[l.length - 1][2] : '';
}
/** O que está escrito dentro de um elemento, sem as etiquetas. */
function escrito(arq, el, prof = 0) {
  if (el.fecha <= el.abre || prof > 5) return '';
  const { esq, cod } = arq, filhos = [];
  for (let k = arq.els.indexOf(el) + 1, z = el.abre; k < arq.els.length && arq.els[k].ini < el.fecha; k++) { const x = arq.els[k]; if (x.ini >= z && x.fim <= el.fecha) { filhos.push(x); z = x.fim; } }
  let r = '';
  for (let i = el.abre, n = 0; i < el.fecha;) {
    const f = filhos[n], a = f ? f.ini : el.fecha, c = esq.indexOf('{', i), b = c < 0 ? el.fecha : c;
    if (b < a) {
      const g = fecha(esq, b), z = g < 0 || g > el.fecha ? el.fecha : g, dentro = [];
      while (filhos[n] && filhos[n].ini < z) dentro.push(filhos[n++]);
      r += `${cod.slice(i, b)} ${dentro.map((x) => escrito(arq, x, prof + 1)).filter(Boolean).pop() ?? falas(arq, b + 1, z, dentro)} `;
      i = z + 1;
    } else { r += cod.slice(i, a); if (!f) break; r += ` ${escrito(arq, f, prof + 1)} `; i = f.fim; n++; }
  }
  return enxuga(r);
}
const titulo = (arq, el) => { const t = escrito(arq, el); if (t) return t; const a = atributos(arq, el); for (const n of ['aria-label', 'title', 'label', 'text', 'texto', 'titulo', 'value', 'alt', 'placeholder', 'name']) if (a.get(n)?.texto) return enxuga(a.get(n).texto); return undefined; };
const com = (t, x) => (x ? { t, x } : { t });
/** O elemento de mais dentro cuja etiqueta de abertura contém a posição, e em qual atributo ela está. */
function noAtributo(d, pos) {
  let el;
  for (const x of d.arq.els ?? []) if (x.ini <= pos && pos < x.abre && (!el || x.ini > el.ini)) el = x;
  if (!el) return undefined;
  for (const [nome, a] of atributos(d.arq, el)) if (a.v && pos >= a.v[0] && pos <= a.v[1]) return { el, nome };
  return undefined;
}
function doAtributo(d, { el, nome }) {
  const { arq } = d;
  if (ENVIA.test(nome)) {
    if (nome === 'formAction') return com('enviar', titulo(arq, el));
    const botoes = arq.els.filter((x) => x.ini >= el.abre && x.fim <= el.fecha && (/button|btn|botao/i.test(x.nome) || (x.nome === 'input' && atributos(arq, x).get('type')?.texto === 'submit')));
    const b = botoes.find((x) => atributos(arq, x).get('type')?.texto === 'submit') ?? botoes.find((x) => atributos(arq, x).get('type')?.texto !== 'button');
    return com('enviar', b && titulo(arq, b));
  }
  if (CLICA.test(nome)) return com('clicar', titulo(arq, el));
  if (MUDA.test(nome)) { const a = atributos(arq, el); return com('mudar', enxuga(a.get('aria-label')?.texto ?? a.get('placeholder')?.texto ?? a.get('label')?.texto ?? a.get('name')?.texto ?? '')); }
  return undefined;
}
/** Junta sem repetir, até três: a mesma chamada pode sair de mais de um botão. */
const MAX_GATILHOS = 3, junta = (l, g) => { for (const x of g) if (l.length < MAX_GATILHOS && !l.some((y) => y.t === x.t && y.x === x.x)) l.push(x); return l; };
/**
 * O que dispara uma posição dentro de uma declaração:
 * a lista [{ t, x }, …], 'corpo' (roda sempre que a função roda) ou undefined (não deu para saber).
 */
function gatilhoEm(d, pos, prof = 0, visto = new Set()) {
  if (d.arq.lang !== 'js' || prof > 6) return undefined;
  const s = d.arq.esq, at = noAtributo(d, pos);
  if (at && at.el.ini >= d.ini) { const g = doAtributo(d, at); if (g) return [g]; if (/^on[A-Z]/.test(at.nome)) return undefined; }
  const fs = V.emVolta(d, pos), dentro = V.chamadasEmVolta(s, d.ini, pos);
  if (d.nome === 'componentDidMount' || dentro.some((c) => AO_ABRIR.test(c.nome))) return [{ t: 'abrir' }];
  // Vale a função com nome mais de dentro; um useMutation guardado num nome também.
  const f = fs.find((x) => x.nome);
  const guardado = !f && [...V.locais(d)].flatMap(([nome, l]) => l.filter((x) => x.v && pos >= x.v[0] && pos < x.v[1]).map((x) => ({ nome, ini: x.v[0], fim: x.v[1] }))).find((x) => /^(?:await\s+)?(?:[\w$]+\s*\.\s*)*(?:use(?:Mutation|Callback|SubmitHandler|Form\w*|ActionState|Action)|debounce|throttle|handleSubmit)\b/.test(s.slice(x.ini, x.ini + 120)));
  const alvo = f ?? guardado;
  if (!alvo) return fs.length && !fs.every((x) => soDesenha(s, d, x)) ? undefined : 'corpo';
  return peloNome(d, alvo.nome, alvo, prof, visto);
}
/** Funções de .map, .then e parecidas rodam junto com quem está em volta. */
function soDesenha(s, d, f) { return /(?:\.\s*(?:map|forEach|filter|then|catch|finally|reduce|flatMap|find|some|every|sort)|\b(?:useMemo|Promise|cache|unstable_cache|startTransition))\s*\(\s*(?:async\s*)?$/.test(s.slice(Math.max(d.ini, f.ini - 60), f.ini)) || /\(\s*(?:async\s*)?$/.test(s.slice(Math.max(d.ini, f.ini - 10), f.ini)) && /^\s*\)\s*\(/.test(s.slice(f.fim, f.fim + 6)); }
/** Onde um nome local é usado: num botão, num formulário, ao abrir… */
function peloNome(d, nome, fora, prof, visto) {
  if (visto.has(nome)) return undefined;
  visto.add(nome);
  const s = d.arq.esq, re = new RegExp(String.raw`(?<![\w$.])${nome.replace(/\$/g, '\\$')}(?![\w$])`, 'g');
  re.lastIndex = d.ini;
  const l = [];
  let corpo;
  for (let m; (m = re.exec(s)) && m.index < d.fim;) {
    if (fora && m.index >= fora.ini - nome.length - 24 && m.index < fora.fim) continue;
    const k = atras(s, m.index - 1);
    if (/\b(?:const|let|var|function)$/.test(s.slice(Math.max(0, k - 8), k + 1))) continue;
    const g = gatilhoEm(d, m.index, prof + 1, visto);
    if (Array.isArray(g)) { junta(l, g); if (l.length >= MAX_GATILHOS) break; }
    else if (g === 'corpo' && s[V.cadeia(s, m.index, d.fim)?.p[0].args?.[0] - 1] === '(') corpo = g;
  }
  return l.length ? l : corpo;
}
const componente = (d) => d.tela || (/^[A-Z]/.test(d.nome) && d.tipo !== 'classe') || (d.nome === 'render');
/** O que dispara, seguindo o caminho de volta: [{ d, em }, …] da entrada até a prova. */
function gatilhos(caminho) {
  for (let i = caminho.length - 1; i >= 0; i--) {
    const { d, em } = caminho[i], g = gatilhoEm(d, em);
    if (g === undefined) {
      // um gancho que devolve a função: const { enviar } = useEnvio(); <button onClick={enviar}>
      const f = V.emVolta(d, em).find((x) => x.nome), p = caminho[i - 1];
      if (!f || !p || !/^use[A-Z]/.test(d.nome)) return undefined;
      for (const [nome, l] of V.locais(p.d)) for (const x of l) if (x.v && p.em >= x.v[0] && p.em < x.v[1] && (x.chave === f.nome || (!x.chave && !x.lista))) { const h = peloNome(p.d, nome, { ini: x.ini, fim: x.v[1] }, 0, new Set()); if (Array.isArray(h)) return h; }
      return undefined;
    }
    if (g !== 'corpo') return g;
    if (componente(d)) return [{ t: 'abrir' }];
  }
  return undefined;
}
module.exports = { gatilhos, junta, MAX_GATILHOS };
