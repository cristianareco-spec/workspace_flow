// Descobre o comando certo para rodar um projeto e ver a interface (botão Rodar).
// Só lê arquivos de configuração da pasta; não executa nada.
const fs = require('node:fs');
const path = require('node:path');

const has = (base, f) => { try { return fs.existsSync(path.join(base, f)); } catch { return false; } };
const read = (base, f) => { try { return fs.readFileSync(path.join(base, f), 'utf8').slice(0, 400000); } catch { return ''; } };

/** { comando, instalar, porta, motivo } ou null quando não reconhece o projeto. */
function detect(base) {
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
      return { comando, instalar: has(base, 'node_modules') ? '' : `${pm} install`, porta, motivo: `package.json → script "${nome}" (${pm})` };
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
  if (has(base, 'index.html')) return { comando: 'npx serve .', instalar: '', porta: 3000, motivo: 'site estático (index.html)' };
  return null;
}

/** Linha pronta para o terminal: instala antes, se faltar. No PowerShell antigo não existe &&. */
function linha(d, powershell) {
  if (!d) return '';
  if (!d.instalar) return d.comando;
  return powershell ? `${d.instalar}; if ($?) { ${d.comando} }` : `${d.instalar} && ${d.comando}`;
}

module.exports = { detect, linha };
