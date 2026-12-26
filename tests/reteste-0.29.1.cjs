// 0.29.1: aviso do pnpm na linha digitada, títulos das sessões sem tags, subagentes do Codex e Antigravity sem título.
// Roda com: node tests/reteste-0.29.1.cjs
const { linhaComAviso } = require('../electron/terminal.cjs');
const { semTags, primeiraDo } = require('../electron/sessoes.cjs');
const r = {};
r.avisoPowershell = linhaComAviso("[trama] O pnpm não está", 'npx vite', true) === "Write-Host '[trama] O pnpm não está' -ForegroundColor Yellow; npx vite";
r.avisoAspasPs = linhaComAviso("it's", 'x', true) === "Write-Host 'it''s' -ForegroundColor Yellow; x";
r.avisoBash = linhaComAviso("it's", 'x', false) === "printf '\\033[33m%s\\033[0m\\n' 'it'\\''s'; x";
r.avisoSemAspasCurvas = linhaComAviso('a\u2019; calc; \u2018b\r\nc', 'x', true) === "Write-Host 'a; calc; bc' -ForegroundColor Yellow; x";
r.tituloGiganteRapido = (() => { const t0 = Date.now(); semTags('<a>'.repeat(200000)); return Date.now() - t0 < 1500; })();
r.semAvisoIgual = linhaComAviso('', 'npm run dev', true) === 'npm run dev';
r.tagCodexSome = semTags('<external_codex_apps_open_page>{"page_id":null}</external_codex_apps_open_page>') === '';
r.contextoSome = semTags('<environment_context><cwd>C:/x</cwd></environment_context>') === '';
r.pedidoAntigravity = semTags('<USER_REQUEST>\nrode no navegador\n</USER_REQUEST>\n<ADDITIONAL_METADATA>hora</ADDITIONAL_METADATA>') === 'rode no navegador';
r.embrulhoSimples = semTags('<pedido>Arrume o login</pedido>') === 'Arrume o login';
r.textoNormal = semTags('texto normal') === 'texto normal';
r.primeiraPulaInjetadas = primeiraDo([
  { papel: 'agente', texto: 'oi' },
  { papel: 'usuario', texto: '<external_codex_apps_open_page>{"page_id":null}</external_codex_apps_open_page>' },
  { papel: 'usuario', texto: '# AGENTS.md instructions for x' },
  { papel: 'usuario', texto: 'continue o que estava fazendo' },
]) === 'continue o que estava fazendo';
r.arquivoColado = primeiraDo([{ papel: 'usuario', texto: '# Files pasted by the user:\n\n## "# MISSAO DE TESTE": C:/a.md' }]).startsWith('Arquivo colado: MISSAO DE TESTE');
const falhas = Object.entries(r).filter(([, v]) => !v);
for (const [k, v] of Object.entries(r)) console.log(v ? 'ok  ' : 'FALHOU', k);
console.log(falhas.length ? falhas.length + ' falha(s)' : 'todos os ' + Object.keys(r).length + ' passaram');
process.exit(falhas.length ? 1 : 0);
