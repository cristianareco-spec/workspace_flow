// Uma conversa inteira para a ponte de mentira (tests/apoio/ponte-tela.cjs), usada no teste da tela e nos prints do guia:
// pedido, resposta com lista e código, ajuste, erro, outro agente que assume e a vez de agora.
const montarConversa = (F) => {
  const m = 60000, a = Date.now(), P = (tipo, alvo, x = {}) => ({ tipo, alvo, ...x });
  const t = F.tarefa('0a1b2c3d', { titulo: 'Busca de clientes', pedido: 'Coloque um campo de busca na lista de clientes.', agente: 'codex', jaFez: ['claude'], atividade: 'trabalhando', falas: 7, ...F.com([{ arquivo: 'src/telas/Clientes.tsx', mais: 34, menos: 2, novo: false }, { arquivo: 'src/busca.ts', mais: 18, menos: 0, novo: true }]) });
  t.passos = [{ n: 1, tipo: 'voce', alvo: '', em: a - 50 * m }, { n: 20, tipo: 'passou', alvo: 'Codex', em: a - 3 * m }, { n: 21, tipo: 'leu', alvo: 'src/telas/Clientes.tsx', em: a - 2 * m, ok: true, vezes: 3 }, { n: 22, tipo: 'editou', alvo: 'src/busca.ts', em: a - m, ok: true }, { n: 23, tipo: 'conferiu', alvo: 'npm test', em: a - 5000 }];
  F.lista = [t, F.tarefa('b', { titulo: 'Outra' })];
  F.conversas = { '0a1b2c3d': [
    { em: a - 86400000 - 50 * m, de: 'voce', texto: 'Coloque um campo de busca na lista de clientes.\nEle filtra pelo nome e pelo telefone.' },
    { em: a - 40 * m, de: 'agente', quem: 'claude', fim: 'terminou', passos: [P('leu', 'src/telas/Clientes.tsx', { vezes: 4 }), P('procurou', 'filtro'), P('editou', 'src/telas/Clientes.tsx'), P('editou', 'src/busca.ts'), P('rodou', 'npm run build'), P('conferiu', 'npm test', { ok: false }), P('editou', 'src/busca.ts'), P('conferiu', 'npm test'), P('leu', 'README.md')], texto: '## O que mudou\nA busca já funciona na lista de clientes. Ela procura **no nome e no telefone**, sem ligar para acento.\n\n- `src/busca.ts`: a regra da busca\n- `src/telas/Clientes.tsx`: o campo no alto da lista\n\nPara conferir, abra a tela e escreva `ana`:\n\n```bash\nnpm run dev\n```\n\n| O que escrever | O que aparece |\n|---|---|\n| ana | Ana Souza, Mariana Lima |\n| 9988 | Pedro Alves |\n\nVeja também [a documentação](https://exemplo.com/busca) e o_nome_do_campo.' },
    { em: a - 30 * m, de: 'voce', texto: 'Ficou bom. Deixe o campo maior e mostre quantos clientes apareceram.' },
    { em: a - 20 * m, de: 'agente', quem: 'claude', texto: '', fim: 'falhou', motivo: 'O limite do seu plano acabou por agora.', passos: [P('leu', 'src/telas/Clientes.tsx'), P('editou', 'src/telas/Clientes.tsx')] },
    { em: a - 3 * m, de: 'trama', oque: 'passou', quem: 'codex', texto: '' },
    { em: a - 3 * m, de: 'voce', texto: 'Continue daqui, por favor.' },
  ] };
};
module.exports = { montarConversa };
