// Roda antes dos scripts de cada página do navegador do Trama. Só age no login do Google:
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
