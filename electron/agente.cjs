// Portão dos agentes (0.20): antes de uma IA ler, editar ou rodar um projeto, a pessoa responde
// numa janela do sistema. A tela do app e a IA não conseguem clicar nessa janela.
// A permissão vale para aquela pasta, só até fechar o Trama. Nada fica gravado.
const path = require('node:path');

const ACOES = {
  ler: { titulo: 'Deixar a IA ler este projeto?', oque: 'ler os arquivos de código', botao: 'Permitir leitura' },
  editar: { titulo: 'Deixar a IA editar este projeto?', oque: 'ler e ALTERAR arquivos de código', botao: 'Permitir edição' },
  rodar: { titulo: 'Deixar a IA rodar este projeto?', oque: 'abrir um terminal e rodar o projeto neste computador', botao: 'Permitir rodar' },
};
const QUEM = { app: 'A IA do chat do Trama', mcp: 'Uma IA de fora do Trama (Claude Desktop ou outro agente conectado)' };

function valida(root) {
  const r = String(root ?? '');
  if (/^github:[\w.-]+\/[\w.-]+@[\w./-]+$/.test(r)) return r;
  if (!r || !path.isAbsolute(r) || r.length > 600 || /[\0\r\n]/.test(r)) throw new Error('Pasta de projeto inválida.');
  const n = path.normalize(r);
  // A raiz do disco e a pasta pessoal inteira são amplas demais para entregar a um agente.
  const home = require('node:os').homedir();
  if (path.parse(n).root === n || path.relative(n, home) === '' ) throw new Error('Escolha a pasta do projeto, não o disco ou a pasta pessoal inteira.');
  return n;
}

/** Versão pura (testável): `confirm({ titulo, mensagem, detalhe, botao })` devolve true ou false. */
function create({ confirm, agora = () => Date.now() }) {
  const dados = new Map(); // root → Set de ações liberadas
  const negado = new Map(); // `${acao}\n${root}` → quando
  const cobre = (root, acao) => { const s = dados.get(root); return !!s && (s.has(acao) || (acao === 'ler' && s.has('editar'))); };
  async function permitir(root, acao, quem) {
    const a = ACOES[acao];
    if (!a) throw new Error('Ação desconhecida.');
    const r = valida(root);
    if (cobre(r, acao)) return true;
    const k = `${acao}\n${r}`;
    // Depois de um "não", o agente não consegue ficar perguntando: dois minutos de silêncio.
    if (agora() - (negado.get(k) ?? -Infinity) < 120000) return false;
    const ok = await confirm({
      titulo: a.titulo,
      mensagem: `${QUEM[quem] ?? QUEM.mcp} quer ${a.oque} em:`,
      detalhe: `${r}\n\nVale só para esta pasta, até você fechar o Trama.\nArquivos de chaves e senhas (.env, certificados) ficam sempre de fora.${acao === 'editar' ? '\nAntes da primeira alteração o Trama cria um ponto de restauração.' : ''}`,
      botao: a.botao,
    });
    if (!ok) { negado.set(k, agora()); return false; }
    if (!dados.has(r)) dados.set(r, new Set());
    dados.get(r).add(acao);
    return true;
  }
  const lista = () => [...dados.entries()].map(([root, s]) => ({ root, acoes: [...s] }));
  const revogar = (root) => { if (root) dados.delete(String(root)); else dados.clear(); return lista(); };
  return { permitir, lista, revogar };
}

function setup({ getMain }) {
  const { ipcMain, dialog } = require('electron');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const api = create({
    confirm: async ({ titulo, mensagem, detalhe, botao }) => {
      const win = getMain();
      const opt = { type: 'warning', title: 'Trama', message: titulo, detail: `${mensagem}\n${detalhe}`, buttons: ['Recusar', botao], defaultId: 0, cancelId: 0, noLink: true };
      const r = win && !win.isDestroyed() ? await dialog.showMessageBox(win, opt) : await dialog.showMessageBox(opt);
      return r.response === 1;
    },
  });
  ipcMain.handle('agente:permitir', (e, root, acao, quem) => { trusted(e); return api.permitir(root, acao, quem === 'app' ? 'app' : 'mcp'); });
  ipcMain.handle('agente:lista', (e) => { trusted(e); return api.lista(); });
  ipcMain.handle('agente:revogar', (e, root) => { trusted(e); return api.revogar(root); });
  return api;
}

module.exports = { setup, create, valida };
