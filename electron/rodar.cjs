// Descobre o comando certo para rodar um projeto e ver a interface (botão Rodar).
// Só lê arquivos de configuração da pasta; não executa nada.
const fs = require('./disco.cjs');
const path = require('node:path');
const { acharPrograma } = require('./caminhos.cjs');

const has = (base, f) => { try { return fs.existsSync(path.join(base, f)); } catch { return false; } };
const read = (base, f) => { try { return fs.readFileSync(path.join(base, f), 'utf8').slice(0, 400000); } catch { return ''; } };

/** Procura um programa no PATH, sem executar nada (no Windows, também .cmd/.exe/.bat). */
function which(bin) { return acharPrograma(bin) || ''; }
const INSTALAR_PM = { pnpm: 'npm install -g pnpm', yarn: 'npm install -g yarn', bun: 'npm install -g bun' };

/**
 * { comando, instalar, porta, motivo, gerenciador, falta, alternativa, instalarGerenciador } ou null quando não reconhece o projeto.
 * `falta` = programa que o comando precisa e não está instalado neste computador.
 * `opt.usar`: 'npm' roda pela alternativa com npm; 'instalar' instala o gerenciador antes.
 */
function detect(base, opt = {}) {
  const existe = opt.existe || ((b) => !!which(b));
  const pj = read(base, 'package.json');
  if (pj) {
    let j = {}; try { j = JSON.parse(pj); } catch { /* package.json quebrado */ }
    const sc = j.scripts || {}, deps = { ...(j.dependencies || {}), ...(j.devDependencies || {}) };
    const nome = ['dev', 'start', 'serve', 'develop', 'preview'].find((s) => typeof sc[s] === 'string');
    if (nome) {
      const pm = has(base, 'pnpm-lock.yaml') ? 'pnpm' : has(base, 'yarn.lock') ? 'yarn' : has(base, 'bun.lockb') || has(base, 'bun.lock') ? 'bun' : 'npm';
      const comando = pm === 'yarn' ? `yarn ${nome}` : `${pm} run ${nome}`;
      const txt = String(sc[nome]);
      const cfg = read(base, 'vite.config.ts') || read(base, 'vite.config.js') || read(base, 'vite.config.mts') || read(base, 'vite.config.mjs');
      const m = /(?:--port|-p)[ =](\d{2,5})/.exec(txt) || /\bPORT=(\d{2,5})/.exec(txt) || /\bport\s*:\s*(\d{2,5})/.exec(cfg);
      const porta = m ? Number(m[1]) : deps.next || deps.nuxt || deps['react-scripts'] ? 3000 : deps.astro ? 4321 : deps['@angular/core'] ? 4200 : deps['@sveltejs/kit'] || deps.vite || /\bvite\b/.test(txt) ? 5173 : 3000;
      const d = { comando, instalar: has(base, 'node_modules') ? '' : `${pm} install`, porta, motivo: `package.json → script "${nome}" (${pm})`, gerenciador: pm, falta: '', alternativa: null, instalarGerenciador: '' };
      if (!existe('node')) return { ...d, falta: 'node' };
      if (pm !== 'npm' && !existe(pm)) {
        d.falta = pm; d.instalarGerenciador = INSTALAR_PM[pm] || '';
        // Com npm: se o próprio script chama o gerenciador que falta, "npm run" falharia igual; vai direto na ferramenta.
        const chama = new RegExp(`\\b${pm}\\b`).test(txt);
        const direto = deps.vite || /\bvite\b/.test(txt) ? `npx vite --port ${porta}` : deps.next ? 'npx next dev' : deps.astro ? 'npx astro dev' : '';
        const alt = chama ? direto : `npm run ${nome}`;
        if (alt && existe('npm')) d.alternativa = { comando: alt, instalar: has(base, 'node_modules') ? '' : 'npm install' };
        if (opt.usar === 'npm' && d.alternativa) return { ...d, ...d.alternativa, falta: '', motivo: `${d.motivo}, rodando com npm porque ${pm} não está instalado` };
        if (opt.usar === 'instalar' && d.instalarGerenciador) return { ...d, antes: d.instalarGerenciador, falta: '' };
      }
      return d;
    }
  }
  if (has(base, 'manage.py')) return { comando: 'python manage.py runserver', instalar: '', porta: 8000, motivo: 'Django (manage.py)' };
  const req = (read(base, 'requirements.txt') + read(base, 'pyproject.toml')).toLowerCase();
  const py = ['main.py', 'app.py'].find((f) => has(base, f));
  if (py) {
    const mod = py.replace('.py', '');
    if (req.includes('fastapi')) return { comando: `uvicorn ${mod}:app --reload`, instalar: '', porta: 8000, motivo: `FastAPI (${py})` };
    if (req.includes('flask')) return { comando: `flask --app ${mod} run --debug`, instalar: '', porta: 5000, motivo: `Flask (${py})` };
    if (req.includes('streamlit')) return { comando: `streamlit run ${py}`, instalar: '', porta: 8501, motivo: `Streamlit (${py})` };
    return { comando: `python ${py}`, instalar: '', porta: 0, motivo: `Python (${py})` };
  }
  if (has(base, 'docker-compose.yml') || has(base, 'docker-compose.yaml') || has(base, 'compose.yaml') || has(base, 'compose.yml')) return { comando: 'docker compose up', instalar: '', porta: 0, motivo: 'Docker Compose' };
  if (has(base, 'go.mod')) return { comando: 'go run .', instalar: '', porta: 8080, motivo: 'Go (go.mod)' };
  if (has(base, 'Cargo.toml')) return { comando: 'cargo run', instalar: '', porta: 0, motivo: 'Rust (Cargo.toml)' };
  if (has(base, 'artisan')) return { comando: 'php artisan serve', instalar: '', porta: 8000, motivo: 'Laravel (artisan)' };
  if (has(base, 'bin/rails')) return { comando: 'bin/rails server', instalar: '', porta: 3000, motivo: 'Rails' };
  if (has(base, 'pubspec.yaml')) return { comando: 'flutter run', instalar: '', porta: 0, motivo: 'Flutter (pubspec.yaml)' };
  if (has(base, 'index.html')) return { comando: 'npx --yes serve .', instalar: '', porta: 3000, motivo: 'site estático (index.html)' };
  return null;
}

/** O comando que instala de novo as bibliotecas do projeto, quando a lista delas mudou. Só lê arquivos; '' quando não reconhece. */
function instalador(base, existe = (b) => !!which(b)) {
  if (has(base, 'package.json')) { const pm = has(base, 'pnpm-lock.yaml') ? 'pnpm' : has(base, 'yarn.lock') ? 'yarn' : has(base, 'bun.lockb') || has(base, 'bun.lock') ? 'bun' : 'npm'; return `${pm === 'npm' || existe(pm) ? pm : 'npm'} install`; }
  return ([['uv.lock', 'uv sync'], ['poetry.lock', 'poetry install'], ['Pipfile', 'pipenv install'], ['requirements.txt', 'pip install -r requirements.txt'], ['composer.json', 'composer install'], ['Gemfile', 'bundle install'], ['go.mod', 'go mod download'], ['Cargo.toml', 'cargo fetch'], ['pubspec.yaml', 'flutter pub get']].find(([f]) => has(base, f)) ?? [])[1] ?? '';
}

/** Frase que o terminal escreve quando o comando falha. O app procura por ela para marcar o card como "falhou". */
const MARCA = '[trama] O comando falhou.';
const [M1, M2] = [MARCA.slice(0, 18), MARCA.slice(18)];
/** Sinais de que um servidor de desenvolvimento ficou pronto (Vite, Next, Django, Flask, uvicorn, serve…). */
const SUBIU = /https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):\d{2,5}|\bready in \d|Compiled successfully|Starting development server at|Uvicorn running on|Running on http/i;

/**
 * Linha pronta para o terminal: instala antes, se faltar, e avisa quando qualquer passo falha.
 * A frase de falha é montada em duas partes para não aparecer no eco do que foi digitado. No PowerShell antigo não existe &&.
 */
function linha(d, powershell) {
  if (!d) return '';
  const passos = [d.antes, d.instalar, d.comando].filter(Boolean);
  if (powershell) {
    const aninha = (i) => (i === passos.length - 1 ? `${passos[i]}; if (-not $?) { $t = 1 }` : `${passos[i]}; if ($?) { ${aninha(i + 1)} } else { $t = 1 }`);
    return `$t = 0; ${aninha(0)}; if ($t) { Write-Host ('${M1}' + '${M2}') -ForegroundColor Red }`;
  }
  return `${passos.join(' && ')} || { [ $? -ge 130 ] || echo "${M1}""${M2}"; }`;
}

/** A porta está livre neste computador? (false = já tem algo rodando nela) */
async function portaLivre(porta) {
  if (!porta) return true;
  // Quem roda em "localhost" pode atender só no ::1 (é o comum no Windows), ou em todos os endereços. Nos dois casos
  // escutar no 127.0.0.1 pode dar certo com a porta ocupada: por isso primeiro tenta entrar nela.
  if (await portaAberta(porta)) return false;
  return new Promise((res) => {
    const srv = require('node:net').createServer();
    srv.once('error', () => res(false));
    srv.once('listening', () => srv.close(() => res(true)));
    srv.listen(porta, '127.0.0.1');
  });
}
/** Tem alguém atendendo nessa porta? Só tenta conectar (não ocupa a porta, então não atrapalha o servidor que está subindo). */
function portaAberta(porta) {
  const tenta = (host) => new Promise((res) => {
    const c = require('node:net').connect({ port: porta, host });
    const fim = (v) => { c.destroy(); res(v); };
    c.setTimeout(700, () => fim(false)); c.once('connect', () => fim(true)); c.once('error', () => fim(false));
  });
  return porta ? Promise.all([tenta('127.0.0.1'), tenta('::1')]).then((r) => r.some(Boolean)) : Promise.resolve(false);
}
/** Diagnóstico antes de rodar: o que o projeto precisa e o que este computador tem. */
async function diagnostico(base, opt = {}) {
  const d = detect(base, opt);
  if (!d) return null;
  const existe = opt.existe || ((b) => !!which(b));
  const js = !!d.gerenciador;
  return { ...d, checks: { node: js ? existe('node') : null, gerenciador: js ? !d.falta || d.falta === 'node' ? existe(d.gerenciador) : false : null, dependencias: js ? has(base, 'node_modules') : null, portaLivre: await portaLivre(d.porta) } };
}

module.exports = { detect, instalador, linha, which, portaLivre, diagnostico, MARCA, SUBIU, portaAberta };
