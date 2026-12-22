// O que cada programa de assinatura diz que gastou, na mesma medida: entrada nova, gravada no cache, lida do cache e saída.
// O Claude Code separa os quatro. O Codex e o Gemini contam o cache dentro da entrada: aqui ele sai de lá.
const n = (v) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : 0; };

/** Lê uma linha do programa. Devolve null quando ela não é a do fim (a que traz o gasto). */
function gastoDoAgente(agente, o) {
  if (!o || typeof o !== 'object') return null;
  if (agente === 'claude' && o.type === 'result' && o.usage) {
    const u = o.usage;
    return { entrada: n(u.input_tokens), gravado: n(u.cache_creation_input_tokens), lido: n(u.cache_read_input_tokens), saida: n(u.output_tokens), voltas: n(o.num_turns) || 1, ...(n(o.total_cost_usd) ? { custo: n(o.total_cost_usd) } : {}) };
  }
  if (agente === 'codex' && o.type === 'turn.completed' && o.usage) {
    const lido = n(o.usage.cached_input_tokens);
    return { entrada: Math.max(0, n(o.usage.input_tokens) - lido), gravado: 0, lido, saida: n(o.usage.output_tokens), voltas: 1 };
  }
  if (agente === 'gemini' && o.type === 'result' && o.stats) {
    const s = o.stats, total = n(s.total_tokens ?? s.totalTokens), saida = n(s.output_tokens), lido = n(s.cached);
    // O pensamento entra no total e não na saída: o que falta conta como saída, que é como ele é cobrado.
    const entrada = n(s.input_tokens) ? Math.max(0, n(s.input_tokens) - lido) : total;
    return { entrada, gravado: 0, lido, saida: n(s.input_tokens) ? Math.max(saida, total - n(s.input_tokens)) : 0, voltas: 1 };
  }
  return null;
}

module.exports = { gastoDoAgente };
