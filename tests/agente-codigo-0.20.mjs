// Agentes no código (0.20): ler, buscar, editar e conferir evidências, com a ponte do app simulada sobre uma pasta de verdade.
// Uso: node tests/agente-codigo-0.20.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { registerHooks } from 'node:module';
// os módulos do app importam sem extensão (padrão do Vite): o teste completa com .ts
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.')) return next(spec + '.ts', ctx); throw e; } } });
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-agente-'));
fs.mkdirSync(path.join(root, 'src'));
fs.writeFileSync(path.join(root, 'src/app.ts'), 'export function entrar() {\n  salvar(sessao);\n}\n');
fs.writeFileSync(path.join(root, '.env'), 'SENHA=segredo-de-teste\n');
const abs = (f) => path.join(root, f);
const pedidos = [], eventos = [], pontos = [];
let permite = true;
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
globalThis.window = {
  dispatchEvent: (e) => eventos.push(e),
  trama: {
    agente: { permitir: async (r, acao, quem) => { pedidos.push(`${acao}:${quem?.via ?? quem}`); return permite; } },
    proj: {
      list: async (r, dir) => fs.readdirSync(abs(dir)).map((n) => { const st = fs.statSync(abs(path.join(dir, n))); return { nome: n, caminho: path.posix.join(dir, n), pasta: st.isDirectory(), tamanho: st.size, linguagem: 'TypeScript', pesada: false }; }),
      read: async (r, f) => { const st = fs.statSync(abs(f)); return { texto: fs.readFileSync(abs(f), 'utf8'), mtime: st.mtimeMs, linguagem: 'TypeScript' }; },
      write: async (r, f, texto) => { fs.mkdirSync(path.dirname(abs(f)), { recursive: true }); fs.writeFileSync(abs(f), texto); return { mtime: Date.now() }; },
      search: async (r, termo) => [{ arquivo: 'src/app.ts', linha: 2, trecho: '  salvar(sessao);' }, { arquivo: '.env', linha: 1, trecho: 'SENHA=segredo-de-teste' }].filter((h) => termo === 'tudo' || h.trecho.includes(termo)),
      point: async (r, nome) => { pontos.push(nome); return []; },
    },
  },
};
const c = await import('../src/ai/codigo.ts');
const r = {};
const erro = (p) => p.then(() => '', (e) => String(e.message));

const itens = await c.listar(root, '', { via: 'mcp' });
r.listaSemEnv = itens.some((i) => i.pasta === 'src') && !JSON.stringify(itens).includes('.env');
const lido = await c.ler(root, 'src/app.ts', undefined, undefined, { via: 'mcp' });
r.lerNumerado = lido.texto.startsWith('1\texport function entrar() {') && lido.linhas_no_arquivo === 4;
r.lerEnvRecusado = /chaves ou senhas/.test(await erro(c.ler(root, '.env', 1, 5, { via: 'mcp' })));
r.lerForaRecusado = /inválido/.test(await erro(c.ler(root, '../../etc/passwd', 1, 5, { via: 'mcp' })));
const busca = await c.buscar(root, 'tudo', { via: 'mcp' });
r.buscaSemSegredo = busca.length === 1 && !JSON.stringify(busca).includes('segredo');

const antes = pedidos.length;
const ed = await c.editar(root, 'src/app.ts', { trocas: [{ de: 'salvar(sessao);', por: 'salvar(sessao, { dias: 7 });' }] }, { via: 'app' });
r.editou = fs.readFileSync(abs('src/app.ts'), 'utf8').includes('dias: 7') && ed.linha === 2 && ed.criado === false;
r.pediuEdicao = pedidos.slice(antes).join() === 'editar:app';
r.pontoAntes = pontos.join() === 'Antes do agente' && ed.ponto_de_restauracao === true;
r.avisouEditor = eventos.length === 1 && eventos[0].type === 'trama:arquivo-gravado' && eventos[0].detail.file === 'src/app.ts' && eventos[0].detail.line === 2;
await c.editar(root, 'src/novo.ts', { conteudo: 'export const x = 1;\n' }, { via: 'app' });
r.criouArquivo = fs.readFileSync(abs('src/novo.ts'), 'utf8') === 'export const x = 1;\n' && pontos.length === 1;
r.naoReescreveInteiro = /já existe/.test(await erro(c.editar(root, 'src/novo.ts', { conteudo: 'apaguei tudo' }, { via: 'app' })));
r.envNuncaGrava = /chaves ou senhas/.test(await erro(c.editar(root, '.env', { conteudo: 'X=1' }, { via: 'app' }))) && fs.readFileSync(abs('.env'), 'utf8').startsWith('SENHA=');
r.workflowNuncaGrava = /workflows/.test(await erro(c.editar(root, '.github/workflows/ci.yml', { conteudo: 'on: push' }, { via: 'app' }))) && !fs.existsSync(abs('.github'));
r.trechoErrado = /não achei/.test(await erro(c.editar(root, 'src/app.ts', { trocas: [{ de: 'nada disso', por: 'x' }] }, { via: 'app' })));
r.semNada = /Informe trocas/.test(await erro(c.editar(root, 'src/app.ts', {}, { via: 'app' })));

permite = false;
const txt = fs.readFileSync(abs('src/app.ts'), 'utf8');
r.recusaPara = /não liberou a edição/.test(await erro(c.editar(root, 'src/app.ts', { trocas: [{ de: 'dias: 7', por: 'dias: 99' }] }, { via: 'mcp' }))) && fs.readFileSync(abs('src/app.ts'), 'utf8') === txt;
r.recusaLeitura = /não liberou a leitura/.test(await erro(c.ler(root, 'src/app.ts', 1, 2, { via: 'mcp' })));
permite = true;

const ev = await c.conferirNoProjeto(root, [
  { arquivo: 'src/app.ts', linha: 2, trecho: 'salvar(sessao, { dias: 7 });' },
  { arquivo: 'src/app.ts', linha: 2, trecho: 'apagarBanco();' },
  { arquivo: 'src/sumiu.ts', linha: 1, trecho: 'x' },
]);
r.confere = ev.map((e) => e.ok).join() === 'true,false,false';
r.semPasta = (await c.conferirNoProjeto(undefined, [{ arquivo: 'a.ts', linha: 1, trecho: 'x' }]))[0].ok === undefined;

fs.rmSync(root, { recursive: true, force: true });
const bad = Object.entries(r).filter(([, v]) => v !== true).map(([k]) => k);
console.log(JSON.stringify({ ok: !bad.length, total: Object.keys(r).length, falhas: bad }, null, 1));
process.exit(bad.length ? 1 : 0);
