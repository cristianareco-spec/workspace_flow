// Portão dos agentes (0.20): antes de uma IA ler, editar ou rodar um projeto, a pessoa responde
// numa janela do sistema. A tela do app e a IA não conseguem clicar nessa janela.
// A permissão vale para aquela pasta, só até fechar o trama. Nada fica gravado.
const path = require('node:path');

const ACOES = {
  ler: { titulo: 'Deixar a IA ler este projeto?', oque: 'ler os arquivos de código', botao: 'Permitir leitura' },
  editar: { titulo: 'Deixar a IA editar este projeto?', oque: 'ler e ALTERAR arquivos de código', botao: 'Permitir edição' },
  rodar: { titulo: 'Deixar a IA rodar este projeto?', oque: 'abrir um terminal e rodar o projeto neste computador', botao: 'Permitir rodar' },
};
const QUEM = { app: 'A IA do chat do trama', mcp: 'Uma IA de fora do trama (Claude Desktop ou outro agente conectado)' };

/** Um sistema do Debug (0.44). Só há uma coisa a permitir nele: ver o que foi achado e abrir as telas de novo, só olhando. */
const DO_DEBUG = /^debug:([a-z0-9-]{1,40})$/i;
const perguntaDebug = (s, quem) => ({
  titulo: 'Deixar a IA ver este sistema?',
  mensagem: `${QUEM[quem] ?? QUEM.mcp} quer ver o que o Debug achou${s.ambiente === 'producao' ? '' : ', e abrir as telas de novo para conferir,'} em:`,
  detalhe: `${s.nome}\n${new URL(s.url).origin}\n\nEla recebe os problemas e o nome das telas, dos botões e dos links. Senha, chave, e-mail, telefone e documento saem antes. As fotos não vão. Um nome escrito na tela pode ir.\nEla não entra na sua conta, não aperta botão e não grava nada.\n\nVale só para este sistema, até você fechar o trama.`,
  botao: 'Permitir',
});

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

/** Versão pura (testável): `confirm({ titulo, mensagem, detalhe, botao })` devolve true ou false. `sistema(id)`: o do Debug, lido do motor. */
function create({ confirm, agora = () => Date.now(), sistema = async () => null }) {
  const dados = new Map(); // root → Set de ações liberadas
  const negado = new Map(); // `${acao}\n${root}` → quando
  const cobre = (root, acao) => { const s = dados.get(root); return !!s && (s.has(acao) || (acao === 'ler' && s.has('editar'))); };
  async function permitir(root, acao, quem) {
    const a = ACOES[acao], id = String(root ?? '').startsWith('debug:') ? DO_DEBUG.exec(String(root))?.[1] : null;
    if (!a || (id !== null && acao !== 'ler')) throw new Error('Ação desconhecida.');
    const s = id ? await sistema(id) : null;
    if (id !== null && !s) throw new Error(id ? 'Este sistema não está mais no Debug.' : 'Sistema inválido.');
    // trocou o endereço, é outro sistema: a licença dada antes não vale para ele
    const r = s ? `debug:${id} ${new URL(s.url).origin}` : valida(root);
    if (cobre(r, acao)) return true;
    const k = `${acao}\n${r}`;
    // Depois de um "não", o agente não consegue ficar perguntando: dois minutos de silêncio.
    if (agora() - (negado.get(k) ?? -Infinity) < 120000) return false;
    const ok = await confirm(s ? perguntaDebug(s, quem) : {
      titulo: a.titulo,
      mensagem: `${QUEM[quem] ?? QUEM.mcp} quer ${a.oque} em:`,
      detalhe: `${r}\n\nVale só para esta pasta, até você fechar o trama.\nArquivos de chaves e senhas (.env, certificados) ficam sempre de fora.${acao === 'editar' ? '\nAntes da primeira alteração o trama cria um ponto de restauração.' : ''}`,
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

function setup({ getMain, sistema }) {
  const { ipcMain, dialog } = require('electron');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const api = create({
    sistema,
    confirm: async ({ titulo, mensagem, detalhe, botao }) => {
      const win = getMain();
      const opt = { type: 'warning', title: 'trama', message: titulo, detail: `${mensagem}\n${detalhe}`, buttons: ['Recusar', botao], defaultId: 0, cancelId: 0, noLink: true };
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
