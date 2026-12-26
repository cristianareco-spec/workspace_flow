// Uma tarefa em cada situação da conferência do trama (0.45). Roda dentro da página, com a ponte de mentira (apoio/ponte-tela.cjs).
function montarConferencias(F) {
  const agora = Date.now(), min = 60_000, ok = (cmd, tipo, ms) => ({ cmd, tipo, estado: 'passou', ms, codigo: 0 });
  const lint = ok('npm run lint', 'lint', 2100), tipos = ok('npm run typecheck', 'tipos', 6400);
  const falha = { cmd: 'npm test', tipo: 'teste', estado: 'falhou', ms: 8400, codigo: 1, resumo: '3 testes falharam', novos: ['clientes › busca por nome: esperava 1, veio 12', 'clientes › busca sem acento: esperava 3, veio 0'], nNovos: 2, velhos: ['menu › abre com a tecla M'], nVelhos: 1, fim: ' FAIL  src/clientes/busca.test.ts > clientes > busca por nome\nAssertionError: expected 12 to be 1\n\n Tests  3 failed | 41 passed (44)\n Duration  8.31s' };
  const c = (estado, x = {}) => ({ estado, vez: 0, de: 3, retrato: 'r1', em: agora - 30_000, passos: [], ...x });
  const parada = (id, titulo, confere, x = {}) => F.tarefa(id, { titulo, atividade: 'parado', turnos: 1, retrato: 'r1', resposta: 'Pronto. A busca está na lista.', desde: agora - 2 * min, ...F.com([{ arquivo: 'src/clientes/busca.ts', mais: 24, menos: 3 }, { arquivo: 'src/clientes/busca.test.ts', mais: 6, menos: 2 }]), confere, ...x });
  F.lista = [
    parada('c1', 'Busca de clientes', c('rodando', { passos: [tipos, lint, { cmd: 'npm test', tipo: 'teste', estado: 'rodando', desde: agora - 4000 }] })),
    parada('c2', 'Preparando a cópia', c('preparando', { copiados: 12480 }), { agente: 'codex' }),
    parada('c3', 'Relatório do mês', c('falhou', { vez: 2, mandou: true, passos: [tipos, lint, falha] }), { atividade: 'trabalhando', fazendo: 'Editando src/clientes/busca.ts', resposta: undefined }),
    parada('c4', 'Filtro por cidade', c('falhou', { passos: [tipos, lint, falha], motivo: 'pergunta' })),
    parada('c5', 'Exportar em planilha', c('desistiu', { vez: 3, motivo: 'limite', passos: [tipos, lint, falha], env: true }), { agente: 'cursor' }),
    parada('c6', 'Tela de login', c('passou', { vez: 1, passos: [tipos, lint, ok('npm test', 'teste', 8100)] })),
    parada('c7', 'Cupom de desconto', c('passou', { passos: [tipos, lint, ok('npm test', 'teste', 8100)], atalhos: [{ id: 'teste', arquivo: 'src/clientes/busca.test.ts' }] })),
    parada('c8', 'Endereço de entrega', c('antes', { passos: [tipos, lint, { ...falha, estado: 'antes', novos: [], nNovos: 0, resumo: '1 teste falhou' }] })),
    parada('c9', 'Trocar a cor', c('licenca', { motivo: 'package.json', por: 'agente' })),
    parada('c10', 'Bibliotecas', c('ambiente', { motivo: 'instalar' })),
    parada('c11', 'Mudou depois', c('passou', { retrato: 'r0', passos: [tipos, lint] })),
    parada('c12', 'Nunca conferida', undefined),
  ];
  F.lista.forEach((t, i) => { t.criada = agora - (30 - i) * min; });
  const linha = (de, x) => ({ em: agora - 3 * min, de, texto: '', ...x });
  F.conversas = {
    c4: [linha('voce', { texto: 'Filtre os clientes pela cidade.' }), linha('agente', { quem: 'claude', texto: 'Pronto. Quer que o filtro lembre a última cidade?', passos: [], fim: 'terminou' }), linha('trama', { oque: 'falhou', vez: 0, texto: '2 testes falharam', motivo: 'pergunta' })],
    c5: [linha('voce', { texto: 'Exporte a lista em planilha.' }), linha('agente', { quem: 'cursor', texto: 'Pronto.', passos: [], fim: 'terminou' }), linha('trama', { oque: 'conserta', vez: 1, texto: '2 testes falharam' }), linha('agente', { quem: 'cursor', texto: 'Ajustei o filtro.', passos: [], fim: 'terminou' }), linha('trama', { oque: 'conserta', vez: 2, texto: '1 teste falhou' }), linha('trama', { oque: 'desistiu', vez: 3, texto: '2 testes falharam', motivo: 'limite' })],
    c1: [linha('voce', { texto: 'Coloque um campo de busca na lista de clientes.' }), linha('agente', { quem: 'claude', texto: 'Pronto. A busca está na lista.', passos: [], fim: 'terminou' })],
  };
  F.conserto = { '/p/loja': { ligado: true, aceito: true, passos: [{ id: 'tipos:typecheck', tipo: 'tipos', cmd: 'npm run typecheck', faz: 'tsc --noEmit', ligado: true }, { id: 'lint:lint', tipo: 'lint', cmd: 'npm run lint', faz: 'oxlint', ligado: true }, { id: 'teste:test', tipo: 'teste', cmd: 'npm test', faz: 'vitest run', ligado: true }, { id: 'build:build', tipo: 'build', cmd: 'npm run build', faz: 'vite build && node publicar.js', ligado: false, fora: 'fora' }] } };
}
module.exports = { montarConferencias };
