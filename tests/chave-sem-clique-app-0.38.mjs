// 0.38: página que pede chave de acesso (passkey) sozinha, sem clique, recebe NotAllowedError na hora
// e o Windows não abre a janela "Insira a chave de segurança". Roda no Electron de verdade.
// Uso: xvfb-run -a node tests/chave-sem-clique-app-0.38.mjs
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const electron = require('electron');
const dir = mkdtempSync(path.join(tmpdir(), 'pk-'));
const main = path.join(dir, 'main.cjs');
const ident = path.resolve('electron/identity.cjs').replace(/\\/g, '/');
writeFileSync(path.join(dir, 'p.html'), `<!doctype html><script>
const ch = new Uint8Array(16);
const t0 = Date.now();
Promise.allSettled([
  navigator.credentials.get({ publicKey: { challenge: ch }, mediation: 'conditional' }),
  navigator.credentials.get({ publicKey: { challenge: ch } }),
  PublicKeyCredential.isConditionalMediationAvailable(),
]).then((r) => { document.title = JSON.stringify({ a: r[0].reason?.name, b: r[1].reason?.name, msg: r[1].reason?.message, cond: r[2].value, ms: Date.now() - t0 }); });
</script>`);
writeFileSync(main, `const { app, BrowserWindow, session } = require('electron');
app.whenReady().then(async () => {
  const ses = session.fromPartition('persist:teste-pk');
  require('${ident}').apply(ses);
  const w = new BrowserWindow({ show: false, webPreferences: { session: ses } });
  w.webContents.on('page-title-updated', (_e, t) => { if (t.startsWith('{')) { console.log('RES ' + t); app.quit(); } });
  await w.loadFile(${JSON.stringify(path.join(dir, 'p.html'))});
  setTimeout(() => { console.log('RES timeout'); app.quit(); }, 8000);
});`);
const r = spawnSync(electron, [main, '--no-sandbox'], { encoding: 'utf8', timeout: 30000 });
const linha = (r.stdout || '').split('\n').find((l) => l.startsWith('RES ')) || 'RES nada';
const erros = [];
let o = null;
try { o = JSON.parse(linha.slice(4)); } catch { erros.push(`sem resultado: ${linha} ${r.stderr?.slice(-400)}`); }
if (o) {
  if (o.a !== 'NotAllowedError') erros.push(`pedido condicional passou: ${o.a}`);
  if (o.b !== 'NotAllowedError' || !/sem clique/.test(o.msg || '')) erros.push(`pedido sem clique passou: ${o.b} ${o.msg}`);
  if (o.cond !== false) erros.push('isConditionalMediationAvailable deveria ser false');
  if (o.ms > 1500) erros.push(`demorou ${o.ms} ms`);
}
console.log(erros.length ? erros.join('\n') : `chave-sem-clique: sem erros ${JSON.stringify(o)}`);
process.exit(erros.length ? 1 : 0);
