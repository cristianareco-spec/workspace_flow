// Portão dos agentes (0.20): antes de uma IA ler, editar ou rodar um projeto, a pessoa responde numa pergunta
// protegida (electron/pergunta-segura.cjs). A tela do app e a IA não conseguem clicar nela.
// A permissão vale para aquela pasta, para aquela ação e para quem pediu, só até fechar o trama. Nada fica gravado.
// Depois que a conversa leu algo de fora (0.47.1), editar e rodar perguntam toda vez, com a mudança inteira à vista: a página
// lida pode ter mandado, e a licença dada antes era para o pedido da pessoa.
const path = require('node:path');

const ACOES = {
  ler: { titulo: 'Deixar a IA ler este projeto?', oque: 'ler os arquivos de código', botao: 'Permitir leitura' },
  editar: { titulo: 'Deixar a IA editar este projeto?', oque: 'ler e ALTERAR arquivos de código', botao: 'Permitir edição' },
  rodar: { titulo: 'Deixar a IA rodar este projeto?', oque: 'abrir um terminal e rodar o projeto neste computador', botao: 'Permitir rodar' },
};
const QUEM = { app: 'A IA do chat do trama', mcp: 'Uma IA de fora do trama (Claude Desktop ou outro agente conectado)' };
/** Cabe inteiro na pergunta, com rolagem (electron/pergunta-segura.cjs corta em 620 mil letras). O que não cabe não é pedido: nada some calado. */
const CABE = 600000, SILENCIO = 120000;
/** Rodar é o mesmo risco pelo botão ou pela IA: a pergunta diz tudo, e quem aceita aqui não ouve de novo a do terminal. */
const DE_QUEM_FEZ = 'Os programas são de quem fez o projeto e podem mexer no seu computador. Aceite só se você confia nele.';

/**
 * Quem pediu. Antes era só 'app' ou 'mcp', e a licença dada a uma IA servia para todas. `id` é da conversa ou da ligação, e
 * quem o cria é o trama; o nome é como a IA se apresentou, e só aparece no texto.
 */
function quemPediu(q) {
  const o = q && typeof q === 'object' ? q : { via: q }, via = o.via === 'app' ? 'app' : 'mcp', id = String(o.id ?? '').replace(/[^\w:-]/g, '').slice(0, 80);
  const nome = String(o.nome ?? '').replace(/[^\p{L}\p{N} ._()-]/gu, '').trim().slice(0, 60);
  // As conversas do chat são a mesma IA, com a mesma pessoa: a licença de uma pasta vale para a próxima conversa também.
  return { via, chave: `${via}:${id.startsWith('chat:') ? 'chat' : id}`, conversa: `${via}:${id}`, diz: !nome ? QUEM[via] : via === 'mcp' ? `Uma IA de fora do trama, que se apresenta como “${nome}”,` : `O novelo “${nome}”`, deFora: o.deFora === true, mudanca: String(o.mudanca ?? ''), lote: Array.isArray(o.lote) ? o.lote.filter((x) => typeof x === 'string' && x).slice(0, 60) : [] };
}

/** Um sistema do Debug (0.44). Só há uma coisa a permitir nele: ver o que foi achado e abrir as telas de novo, só olhando. */
const DO_DEBUG = /^debug:([a-z0-9-]{1,40})$/i;
const perguntaDebug = (s, quem) => ({
  titulo: 'Deixar a IA ver este sistema?',
  detalhe: `${quem.diz} quer ver o que o Debug achou${s.ambiente === 'producao' ? '' : ', e abrir as telas de novo para conferir'}.`,
  codigo: `${s.nome}\n${new URL(s.url).origin}`,
  nota: `Ela recebe os problemas e o nome das telas, dos botões e dos links. Senha, chave, e-mail, telefone e documento saem antes. As fotos não vão. Um nome escrito na tela pode ir.\nEla não entra na sua conta, não aperta botão e não grava nada.\nVale só para este sistema, até você fechar o trama.`,
  sim: 'Permitir',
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

/**
 * Versão pura (testável): `confirm({ titulo, detalhe, codigo, nota, sim })` devolve true ou false. `sistema(id)`: o do Debug, lido
 * do motor. `comando(root)`: o que "rodar" vai rodar, lido do projeto. `aoLiberar`: o resto do motor deixa de perguntar o mesmo.
 */
function create({ confirm, agora = () => Date.now(), sistema = async () => null, comando = () => '', aoLiberar = () => {} }) {
  const lotes = new Map(); // mudanças que a pessoa já leu e permitiu juntas: cada uma serve uma vez, letra por letra
  const dados = new Map(); // root → quem → Set de ações liberadas
  const negado = new Map(); // `${acao}\n${root}\n${quem}` → quando
  const de = (root, quem) => dados.get(root)?.get(quem);
  const cobre = (root, acao, quem) => { const s = de(root, quem); return !!s && (s.has(acao) || (acao === 'ler' && s.has('editar'))); };
  // Depois de um "não", o agente não consegue ficar perguntando: dois minutos de silêncio.
  const calado = (k) => agora() - (negado.get(k) ?? -Infinity) < SILENCIO;
  /** Uma pergunta da conversa que não é licença de pasta: abrir um endereço, mudar o quadro depois de ler algo de fora. */
  async function pergunta(p) {
    const o = p && typeof p === 'object' ? p : {}, t = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), titulo = t(o.titulo, 300), codigo = typeof o.codigo === 'string' ? o.codigo : '';
    if (!titulo) throw new Error('Pergunta sem texto.');
    if (codigo.length > CABE) throw new Error('Isto é grande demais para a pessoa conferir de uma vez. Faça em partes menores.');
    const k = `pergunta\n${titulo}\n${codigo}`; if (calado(k)) return false;
    // `primeiro`: a escolha larga vem marcada (o site é o que a própria pessoa escreveu no pedido)
    const larga = o.primeiro === true ? 0 : 1;
    const tambem = t(o.tambem, 200), r = await confirm({ titulo, detalhe: t(o.detalhe, 1500), codigo, nota: t(o.nota, 1500), sim: t(o.sim, 40) || 'Permitir', icone: t(o.icone, 20), ...(tambem ? { opcoes: larga ? ['Só desta vez', tambem] : [tambem, 'Só desta vez'] } : {}) });
    // com a lista, quem responde devolve o lugar escolhido, e não `true`
    if (tambem ? r === 0 || r === 1 : r === true) return tambem && r === larga ? 'tambem' : true;
    negado.set(k, agora()); return false;
  }
  async function permitir(root, acao, quem0) {
    if (acao === 'pergunta') return pergunta(quem0);
    const a = Object.hasOwn(ACOES, acao) ? ACOES[acao] : null, id = String(root ?? '').startsWith('debug:') ? DO_DEBUG.exec(String(root))?.[1] : null;
    if (!a || (id !== null && acao !== 'ler')) throw new Error('Ação desconhecida.');
    const quem = quemPediu(quem0), s = id ? await sistema(id) : null;
    if (id !== null && !s) throw new Error(id ? 'Este sistema não está mais no Debug.' : 'Sistema inválido.');
    // trocou o endereço, é outro sistema: a licença dada antes não vale para ele
    const r = s ? `debug:${id} ${new URL(s.url).origin}` : valida(root);
    const deFora = quem.deFora && acao !== 'ler', marca = (m) => `${r}\n${quem.conversa}\n${m}`;
    if (!deFora && cobre(r, acao, quem.chave)) return true;
    if (deFora && acao === 'editar' && quem.mudanca && lotes.get(marca(quem.mudanca)) > 0) { lotes.set(marca(quem.mudanca), lotes.get(marca(quem.mudanca)) - 1); return true; }
    const varias = deFora && acao === 'editar' && quem.lote.length > 1 ? quem.lote : null, roda = acao === 'rodar' ? String((await comando(r)) || '') : '';
    const mostra = varias ? varias.join('\n\n') : roda ? `Comando: ${roda}` : quem.mudanca;
    if (deFora && mostra.length + r.length > CABE) throw new Error('Esta mudança é grande demais para a pessoa conferir de uma vez. Faça em partes menores.');
    const k = `${acao}\n${r}\n${quem.conversa}`;
    if (calado(k)) return false;
    // Ler e editar costumam vir juntos: uma pergunta só, com a escolha escrita. A de fora continua pedindo uma coisa de cada vez.
    const escolhe = acao === 'ler' && !s && !quem.deFora && quem.via === 'app';
    const ok = await confirm(s ? perguntaDebug(s, quem) : deFora ? {
      titulo: acao !== 'editar' ? a.titulo : varias ? `Deixar a IA fazer estas ${varias.length} mudanças?` : 'Deixar a IA fazer esta mudança?',
      detalhe: `${quem.diz} leu conteúdo de fora e quer ${acao !== 'editar' ? a.oque : varias ? 'ALTERAR arquivos de código' : 'ALTERAR um arquivo de código'}. Confira se foi você quem pediu.`,
      codigo: mostra ? `${r}\n\n${mostra}` : r,
      nota: acao === 'rodar' ? `${DE_QUEM_FEZ}\nVale só para esta vez.` : `Vale só para ${varias ? 'estas mudanças' : 'esta vez'}. O conteúdo lido pode trazer uma ordem escondida: por isso a pergunta volta.`,
      sim: acao !== 'editar' ? a.botao : varias ? 'Permitir estas' : 'Permitir esta mudança',
    } : {
      titulo: escolhe ? 'Deixar a IA trabalhar neste projeto?' : a.titulo,
      detalhe: `${quem.diz} quer ${a.oque}.`,
      codigo: roda ? `${r}\nComando: ${roda}` : r,
      nota: acao === 'rodar' ? `${DE_QUEM_FEZ}\nA IA pode rodar esta pasta de novo até você fechar o trama. O botão Rodar dela não pergunta mais.`
        : `Vale só para esta pasta e para esta IA, até você fechar o trama.${escolhe ? ' Com “Ler e editar”, o trama também passa a abrir esta pasta.' : acao === 'editar' ? ' O trama também passa a abrir esta pasta.' : ''}\nArquivos de chaves e senhas (.env, certificados) ficam sempre de fora.${acao === 'editar' || escolhe ? '\nAntes da primeira alteração o trama cria um ponto de restauração.' : ''}`,
      sim: escolhe ? 'Permitir' : a.botao,
      ...(escolhe ? { opcoes: ['Ler e editar os arquivos desta pasta', 'Só ler'] } : {}),
    });
    if (escolhe ? ok !== 0 && ok !== 1 : ok !== true) { negado.set(k, agora()); return false; }
    if (!s) aoLiberar(r, escolhe && ok === 0 ? 'editar' : acao, deFora);
    if (varias) for (const m of varias) lotes.set(marca(m), (lotes.get(marca(m)) ?? 0) + 1);
    if (deFora) return true;
    if (!dados.has(r)) dados.set(r, new Map());
    const por = dados.get(r); if (!por.has(quem.chave)) por.set(quem.chave, new Set());
    if (escolhe) { por.get(quem.chave).add('ler'); if (ok === 0) por.get(quem.chave).add('editar'); } else por.get(quem.chave).add(acao);
    return true;
  }
  const lista = () => [...dados].map(([root, por]) => ({ root, acoes: [...new Set([...por.values()].flatMap((s) => [...s]))] }));
  const revogar = (root) => { if (root) dados.delete(String(root)); else dados.clear(); return lista(); };
  return { permitir, lista, revogar };
}

function setup({ getMain, sistema }) {
  const { ipcMain } = require('electron'), { perguntar } = require('./pergunta-segura.cjs');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  // Quem só deixou ler não abriu a pasta: a licença da pasta no app também é de editar, e ela continua perguntando.
  const api = create({
    sistema, comando: (r) => { try { return r.startsWith('github:') ? '' : require('./rodar.cjs').detect(r)?.comando ?? ''; } catch { return ''; } },
    aoLiberar: (r, acao, umaVez) => { if (r.startsWith('github:')) return; if (!umaVez && acao === 'editar') require('./projeto.cjs').conceder?.(r); if (acao === 'rodar') require('./terminal.cjs').conceder?.(r, umaVez); },
    confirm: (p) => perguntar({ ...p, nao: 'Recusar', licenca: true }, getMain()),
  });
  ipcMain.handle('agente:permitir', (e, root, acao, quem) => { trusted(e); return api.permitir(root, acao, quem); });
  ipcMain.handle('agente:lista', (e) => { trusted(e); return api.lista(); });
  ipcMain.handle('agente:revogar', (e, root) => { trusted(e); return api.revogar(root); });
  return api;
}

module.exports = { setup, create, valida };
