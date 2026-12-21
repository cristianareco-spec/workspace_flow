// Roda antes dos scripts de cada página do navegador do trama. Só age no login do Google:
// deixa navigator.userAgent, vendor e userAgentData iguais aos de um Firefox (o mesmo que o cabeçalho).
const { contextBridge } = require('electron');

const HOSTS = ['accounts.google.com', 'accounts.youtube.com'];
if (HOSTS.includes(location.hostname)) {
  const v = Math.max(140, 128 + Math.floor((Date.now() - Date.UTC(2024, 6, 9)) / (28 * 864e5)) - 1);
  const os = /Windows/.test(navigator.userAgent) ? 'Windows NT 10.0; Win64; x64' : /Mac OS X/.test(navigator.userAgent) ? 'Macintosh; Intel Mac OS X 10.15' : 'X11; Linux x86_64';
  const ua = `Mozilla/5.0 (${os}; rv:${v}.0) Gecko/20100101 Firefox/${v}.0`;
  const run = (u) => {
    const def = (k, val) => { try { Object.defineProperty(Navigator.prototype, k, { get: () => val, configurable: true }); } catch { /* */ } };
    def('userAgent', u);
    def('appVersion', u.slice(8));
    def('vendor', '');
    def('userAgentData', undefined);
    try { delete window.chrome; } catch { /* */ }
  };
  try {
    if (typeof contextBridge.executeInMainWorld === 'function') contextBridge.executeInMainWorld({ func: run, args: [ua] });
  } catch { /* página sem acesso: o cabeçalho já basta na maioria dos casos */ }
}

// Chave de acesso (passkey) sem clique: sites como Instagram e Messenger pedem a chave sozinhos ao
// carregar (até em segundo plano, nas Conversas), e o Windows abre a janela "Insira a chave de
// segurança" toda vez que o trama abre. Aqui o pedido só passa quando a pessoa acabou de clicar ou
// teclar na página (o mesmo gesto que o site exige num navegador comum). O pedido "condicional"
// (sugestão silenciosa no campo de login) nunca passa, porque o Electron o mostra como janela.
function travarChaveSemClique() {
  const c = navigator.credentials;
  if (!c || typeof c.get !== 'function') return;
  const negar = () => Promise.reject(new DOMException('Pedido de chave sem clique da pessoa.', 'NotAllowedError'));
  const gesto = () => !!(navigator.userActivation && navigator.userActivation.isActive);
  const get = c.get.bind(c);
  const create = typeof c.create === 'function' ? c.create.bind(c) : null;
  c.get = (o) => {
    if (o && o.publicKey && (o.mediation === 'conditional' || !gesto())) return negar();
    return get(o);
  };
  if (create) c.create = (o) => (o && o.publicKey && !gesto() ? negar() : create(o));
  // Quem pergunta se dá para usar a sugestão silenciosa ouve "não".
  try { if (window.PublicKeyCredential) window.PublicKeyCredential.isConditionalMediationAvailable = () => Promise.resolve(false); } catch { /* */ }
}
try {
  if (typeof contextBridge.executeInMainWorld === 'function') contextBridge.executeInMainWorld({ func: travarChaveSemClique });
} catch { /* sem acesso ao mundo da página */ }
