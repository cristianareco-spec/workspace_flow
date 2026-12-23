/**
 * A versão publicada se atualiza sozinha para esta, num Windows de verdade: ela acha a versão nova, baixa, avisa na tela,
 * instala, abre de novo, e os espaços da pessoa continuam lá. Só o endereço de onde ela baixa muda: é uma pasta deste
 * computador, porque a versão nova ainda não está publicada.
 *
 *   node tests/atualizacao-windows-0.41.mjs <instalador publicado.exe> <instalador novo.exe> [pasta para fotos]
 */
import { createRequire } from 'node:module'; import { createHash } from 'node:crypto'; import { execFile, spawn } from 'node:child_process';
import { createServer } from 'node:http'; import { promisify } from 'node:util'; import fs from 'node:fs'; import path from 'node:path';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), roda = promisify(execFile), [, , velho, novo, fotos = 'fotos'] = process.argv;
const erros = [], ok = (c, m) => { if (!c) erros.push(m); console.log(`${c ? 'ok    ' : 'FALHOU'} ${m}`); return !!c; }, espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, m, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await Promise.resolve().then(f).catch(() => false)) return ok(true, `${m} (${Math.round((Date.now() - t0) / 1000)} s)`); await espera(1000); } return ok(false, `${m} (esperei ${ms / 1000} s)`); };
const ps = async (c) => (await roda('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', c])).stdout.trim();
const tela = (n) => ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $i.Save('${path.resolve(fotos, n)}.png')`).catch((e) => console.log('       sem foto da tela:', String(e.message).split('\n')[0]));
const DADOS = path.join(process.env.APPDATA, 'trama'), D = path.join(DADOS, 'dados.json'), ler = () => JSON.parse(fs.readFileSync(D, 'utf8')), num = (f) => /(\d+\.\d+\.\d+)\.exe$/.exec(f)[1], de = num(velho), para = num(novo);
const acha = () => fs.readdirSync(path.join(process.env.LOCALAPPDATA, 'Programs')).map((p) => path.join(process.env.LOCALAPPDATA, 'Programs', p, 'Trama.exe')).find((p) => fs.existsSync(p));
const versao = (exe) => ps(`(Get-Item '${exe}').VersionInfo.ProductVersion`).then((v) => v.split('.').slice(0, 3).join('.')), abertos = async () => Number(await ps('@(Get-Process Trama -ErrorAction SilentlyContinue).Count'));
const abre = async (asar) => { const app = await _electron.launch({ executablePath: req('electron'), args: [asar, '--no-sandbox', `--user-data-dir=${DADOS}`], timeout: 60000 }), p = await app.firstWindow(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => ok(false, `erro na página: ${e}`)); await p.waitForLoadState('load'); return { app, p }; };
fs.mkdirSync(fotos, { recursive: true });

/* ---------- a versão publicada, com a conta e doze espaços da pessoa ---------- */
await roda(velho, ['/S', '/currentuser'], { timeout: 240000 }); const exe = acha(), asar = path.join(path.dirname(exe), 'resources', 'app.asar'); ok(await versao(exe) === de, `${de} instalada`);
{ const { app, p } = await abre(asar); await p.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await p.getByRole('button', { name: /Criar conta do dono e entrar/ }).click(); await p.waitForTimeout(2500); await app.close(); }
const base = ler(), s = base.state, meus = JSON.parse(fs.readFileSync(new URL('./apoio/espacos-de-antes.json', import.meta.url), 'utf8')), meu = meus.spaces[0].id;
s.spaces = [...meus.spaces.map((x) => ({ ...x, owner: s.me })), ...s.spaces]; s.boards = { ...s.boards, ...meus.boards }; fs.writeFileSync(D, JSON.stringify(base)); const antes = ler().state;

/* ---------- ela acha a versão nova sozinha ---------- */
const bytes = fs.readFileSync(novo), sha512 = createHash('sha512').update(bytes).digest('base64'), nome = path.basename(novo), pedidos = [];
const aviso = `version: ${para}\nfiles:\n  - url: ${nome}\n    sha512: ${sha512}\n    size: ${bytes.length}\npath: ${nome}\nsha512: ${sha512}\nreleaseDate: '${new Date().toISOString()}'\n`;
const casa = createServer((q, r) => { const u = q.url.split('?')[0]; pedidos.push(u); if (u === '/latest.yml') r.end(aviso); else if (u === `/${nome}`) { r.setHeader('content-length', bytes.length); r.end(bytes); } else { r.statusCode = 404; r.end(); } }); await new Promise((r) => casa.listen(0, '127.0.0.1', r));
fs.writeFileSync(path.join(path.dirname(asar), 'app-update.yml'), `provider: generic\nurl: http://127.0.0.1:${casa.address().port}\nupdaterCacheDirName: trama-updater\n`);
spawn(exe, [], { detached: true, stdio: 'ignore' }).unref(); const esc = () => ps("Add-Type -AssemblyName System.Windows.Forms; (New-Object -ComObject WScript.Shell).AppActivate((Get-Process Trama | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1).Id) | Out-Null; [System.Windows.Forms.SendKeys]::SendWait('{ESC}')").catch(() => {});
await ate(() => fs.existsSync(path.join(process.env.LOCALAPPDATA, 'trama-updater', 'pending', 'update-info.json')), `aberta, a ${de} acha a ${para} e baixa sem ninguém pedir`, 120000); await espera(4000); await esc(); await espera(1200); await esc(); await espera(1500); await tela('1-aviso'); ok(await versao(exe) === de, 'até aqui nada foi trocado: ela avisa e conta 60 segundos');

/* ---------- instala e abre de novo ---------- */
if (await ate(async () => fs.existsSync(exe) && await versao(exe) === para, `instala a ${para} sozinha`, 240000)) await ate(async () => await abertos() > 0, 'e abre de novo sozinha', 60000);
await espera(9000); await tela('2-depois'); await roda('taskkill', ['/IM', 'Trama.exe']).catch(() => {}); if (!await ate(async () => await abertos() === 0, 'fecha normalmente', 30000)) await roda('taskkill', ['/F', '/T', '/IM', 'Trama.exe']).catch(() => {});

/* ---------- os dados da pessoa ---------- */
const depois = ler().state, faltam = [];
for (const x of antes.spaces) { const b = depois.boards[x.id]; if (!depois.spaces.some((y) => y.id === x.id) || !b) { faltam.push(x.name); continue; } for (const n of antes.boards[x.id].nodes ?? []) if (!b.nodes.some((y) => y.id === n.id)) faltam.push(`${x.name}: ${n.id}`); for (const e of antes.boards[x.id].edges ?? []) if (!b.edges.some((y) => y.id === e.id)) faltam.push(`${x.name}: fio ${e.id}`); }
ok(!faltam.length, `nada se perdeu: ${antes.spaces.length} espaços e ${Object.values(antes.boards).reduce((a, b) => a + (b.nodes?.length ?? 0), 0)} cards${faltam.length ? `. Faltam ${faltam.slice(0, 5)}` : ''}`); ok(depois.me === antes.me && Object.keys(antes.people).every((k) => depois.people[k]), 'a conta e as pessoas continuam');
{ const { app, p } = await abre(asar); ok(await app.evaluate(({ app }) => app.getVersion()) === para, `o que abre é a ${para}`); await p.waitForTimeout(2500); ok(await p.getByPlaceholder('Como você quer ser chamado').count() === 0, 'não pede para criar conta de novo'); for (let i = 0; i < 5 && await p.locator('[role=dialog]:visible, .bv-fundo').count(); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
  await p.evaluate((id) => { location.hash = `#/espacos/${id}`; }, meu); await p.locator('.react-flow__node').first().waitFor(); await p.waitForTimeout(1200); await p.screenshot({ path: path.join(fotos, '3-meu-espaco.png') }); ok(true, 'o espaço de antes abre com os cards'); await app.close(); }
casa.close(); console.log('       pedidos à casa:', [...new Set(pedidos)].join(' ')); if (process.env.GITHUB_ENV) fs.appendFileSync(process.env.GITHUB_ENV, `APP_ASAR=${asar}\n`);
console.log(erros.length ? `\n${erros.length} falha(s)` : '\ntudo certo'); process.exit(erros.length ? 1 : 0);
