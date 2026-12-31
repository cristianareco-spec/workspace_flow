// 0.43 · As três sessões web do trama (navegador, conversas e páginas do projeto) perguntam antes de dar microfone, câmera,
// avisos e localização. Desde a 0.47.1, cada tipo tem a resposta dele e a conferência conta o que já foi respondido. A resposta vale só na sessão em que foi dada: permitir um site no navegador não libera o mesmo
// endereço dentro das conversas nem numa página do projeto. Roda o electron/accounts.cjs de verdade, com um Electron de mentira.
const Module = require('node:module'), path = require('node:path');

let n = 0; const erros = [];
const ok = (c, m, x) => { n++; if (!c) erros.push(`FALHOU: ${m}${x === undefined ? '' : `\n   veio: ${JSON.stringify(x)}`}`); };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);

const sessoes = new Map(), perguntas = [], respostas = [];
const sessao = (nome) => { if (!sessoes.has(nome)) sessoes.set(nome, { nome, setPermissionRequestHandler(f) { this.pede = f; }, setPermissionCheckHandler(f) { this.confere = f; }, on() {}, cookies: { get: async () => [] } }); return sessoes.get(nome); };
const electron = {
  app: { whenReady: () => Promise.resolve() }, ipcMain: { handle() {} }, session: { fromPartition: sessao },
  BrowserWindow: { fromWebContents: () => null },
  dialog: { showMessageBox: async (...a) => { perguntas.push(a.at(-1).message); return { response: respostas.length ? respostas.shift() : 1 }; } },
};
const carrega = Module._load;
Module._load = function (req, ...r) {
  if (req === 'electron') return electron;
  if (/identity\.cjs$/.test(req)) return { apply() {} };
  return carrega.call(this, req, ...r);
};
const A = require(path.join(__dirname, '..', 'electron', 'accounts.cjs'));
const { calada } = require(path.join(__dirname, '..', 'electron', 'retratos.cjs'));

(async () => {
  A.setup({ getMain: () => null, openBrowser: () => undefined });
  await new Promise((r) => setTimeout(r, 20));
  const NAV = sessao('persist:trama-navegador'), COM = sessao('persist:trama-conversas'), CASA = sessao('persist:trama-local');
  igual([typeof NAV.pede, typeof COM.pede, typeof CASA.pede], ['function', 'function', 'function'], 'as três sessões têm a regra de permissão');
  const paginas = new Map(); // cada página é a mesma do começo ao fim, com o quadro dela
  const pagina = (s, url) => { const k = `${s.nome} ${url}`; if (!paginas.has(k)) { const q = { url, origin: new URL(url).origin, executeJavaScript: async () => true }; q.framesInSubtree = [q]; paginas.set(k, { session: s, getURL: () => url, mainFrame: q }); } return paginas.get(k); };
  const pede = (s, url, permissao, wc = pagina(s, url)) => new Promise((r) => s.pede(wc, permissao, r, { requestingUrl: url, ...(permissao === 'media' ? { mediaTypes: ['audio', 'video'] } : {}) }));
  const SITE = 'https://reuniao.exemplo.com/sala/1';

  respostas.push(0);
  igual([await pede(NAV, SITE, 'media'), perguntas.length], [true, 1], 'no navegador, o site pede o microfone: o trama pergunta, e a pessoa permite');
  ok(/reuniao\.exemplo\.com quer usar o microfone e a câmera\./.test(perguntas[0]), 'a pergunta diz o site e o que ele quer', perguntas[0]);
  igual([await pede(NAV, SITE, 'media'), perguntas.length], [true, 1], 'na mesma sessão, a resposta vale até fechar o trama: não pergunta de novo');
  igual([await pede(NAV, SITE, 'geolocation'), perguntas.length], [false, 2], 'outra permissão do mesmo site é outra pergunta (sem resposta, fica bloqueada)');

  // a mesma origem, em outra sessão: a resposta do navegador não vale
  respostas.push(1);
  igual([await pede(COM, SITE, 'media'), perguntas.length], [false, 3], 'nas conversas, o mesmo site pergunta de novo: a resposta do navegador não vale aqui');
  igual([await pede(NAV, SITE, 'media'), await pede(COM, SITE, 'media'), perguntas.length], [true, false, 3], 'e cada sessão guarda a resposta dela');
  respostas.push(0);
  igual([await pede(CASA, SITE, 'media'), perguntas.length], [true, 4], 'numa página do projeto, a mesma coisa: pergunta de novo');

  // endereço deste computador: só a sessão do projeto pergunta
  const LOCAL = 'http://localhost:5173/pedidos';
  igual([await pede(NAV, LOCAL, 'media'), await pede(COM, LOCAL, 'notifications'), perguntas.length], [false, false, 4], 'no navegador e nas conversas, um endereço http não ganha permissão nem pergunta');
  respostas.push(0);
  igual([await pede(CASA, LOCAL, 'media'), perguntas.length], [true, 5], 'na sessão do projeto, o projeto rodando neste computador pode pedir, com a mesma pergunta');
  igual([await pede(CASA, 'http://localhost:3000/', 'media'), perguntas.length], [false, 6], 'outra porta é outro projeto: pergunta de novo');
  igual([await pede(CASA, 'http://192.168.0.10:5173/', 'media'), await pede(CASA, 'http://exemplo.com/', 'media'), perguntas.length], [false, false, 6], 'http de fora deste computador não pergunta nem ganha');

  // o que nunca pergunta
  igual([await pede(NAV, SITE, 'fullscreen'), await pede(CASA, LOCAL, 'clipboard-sanitized-write'), perguntas.length], [true, true, 6], 'tela cheia e o botão de copiar passam sem pergunta');
  // o que a pessoa copiou pode ser uma senha: ler é outra coisa, e pergunta como o microfone
  igual([await pede(CASA, LOCAL, 'clipboard-read'), perguntas.length], [false, 7], 'ler o que a pessoa copiou pergunta antes (0.45)'); ok(/localhost:5173 quer ler o que você copiou\./.test(perguntas[6]), 'e a pergunta diz o que o site quer', perguntas[6]);
  respostas.push(0); igual([await pede(NAV, SITE, 'clipboard-read'), await pede(NAV, SITE, 'clipboard-read'), perguntas.length], [true, true, 8], 'permitido, vale até fechar o trama');
  // o site pede de novo antes de a pessoa responder: é a mesma pergunta, e os dois pedidos recebem a mesma resposta (0.45)
  { const OUTRO = 'https://insistente.exemplo.com/'; respostas.push(0, 1); igual([...await Promise.all([pede(NAV, OUTRO, 'media'), pede(NAV, OUTRO, 'media'), pede(NAV, OUTRO, 'media')]), perguntas.length], [true, true, true, 9], 'o site pede três vezes seguidas: uma pergunta só'); respostas.length = 0; perguntas.length = 8; }
  igual([await pede(NAV, SITE, 'openExternal'), await pede(CASA, LOCAL, 'fileSystem'), await pede(CASA, LOCAL, 'display-capture'), await pede(CASA, LOCAL, 'usb'), await pede(NAV, SITE, 'midiSysex'), perguntas.length], [false, false, false, false, false, 8], 'abrir outro programa, mexer em arquivos, gravar a tela e USB são negados sem pergunta');
  { const c = (s, url, p, d) => s.confere(pagina(s, url), p, url, d); igual([c(NAV, SITE, 'media', { mediaType: 'audio' }), c(COM, SITE, 'media', { mediaType: 'audio' }), c(NAV, 'https://nunca.exemplo.com/', 'media', { mediaType: 'audio' }), c(NAV, SITE, 'fullscreen'), c(CASA, LOCAL, 'notifications')], [true, false, false, true, false], 'a conferência sem pergunta conta a resposta da pessoa, só na sessão dela, e o que passa sempre (0.47.1)'); }
  ok(typeof calada === 'function' && calada({}) === false, 'uma janela comum não está na lista das caladas');

  console.log(erros.length ? `${erros.join('\n')}\nsessoes-permissao: ${erros.length} de ${n} falharam` : `sessoes-permissao: ${n} conferências, tudo certo`);
  process.exit(erros.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
