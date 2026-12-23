/** Refaz o print do guia sobre os agentes em dia (0.41): o aviso no canto da Frota, com dois livres e um trabalhando. Precisa do build em 4173 ou em BASE.
 *   BASE=http://localhost:4173 node tests/guia-agentes-em-dia-0.41.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs'), pasta = process.argv[2] || 'public/guia', nav = await chromium.launch();
// o aviso só existe no app instalado: aqui a ponte do app é simulada, com um computador que tem três agentes
const montar = (F) => { F.lista = [F.tarefa('a', { titulo: 'Busca de clientes', atividade: 'parado', resposta: 'Pronto.', ...F.com(F.arqs(3)) }), F.tarefa('b', { titulo: 'Tela de pagamento', agente: 'cursor' }), F.tarefa('c', { titulo: 'Relatório de vendas', agente: 'codex', viva: false, atividade: 'parado', juntada: true })]; };
const tem = { git: { versao: '2.47.1' }, gh: { versao: '2.63.2' }, claude: { versao: '2.1.340', nova: '2.1.357' }, codex: { versao: '0.170.0', nova: '0.180.0' }, cursor: { versao: '2026.11.2', nova: '2026.12.15', ocupado: { onde: 'frota', nome: 'Tela de pagamento', n: 1 } } };
const programas = ['git', 'gh', 'claude', 'codex', 'cursor', 'antigravity', 'copilot', 'opencode', 'aider', 'gemini'].map((id) => ({ id, estado: tem[id] ? 'pronto' : 'falta', ...tem[id] }));
// 1600×950 como os outros prints, com a janela mais perto: o assunto é o cartão, e ele precisa dar para ler
const { p } = await abrirTela(nav, { montar, cfg: { programas }, w: 1120, h: 665, deviceScaleFactor: 1600 / 1120 }); await p.addStyleTag({ content: '.bv-lista { display: none !important }' });
await p.locator('.aed').waitFor({ timeout: 20000 }); await espera(900); await p.screenshot({ path: `${pasta}/agentes-em-dia.png` });
await nav.close(); console.log('guia-agentes-em-dia: 1 print'); process.exit(0);
