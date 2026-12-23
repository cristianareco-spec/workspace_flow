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

/**
 * Conta o gasto enquanto o programa trabalha (0.42): é o que deixa o orçamento segurar no meio de uma tarefa. O Claude
 * Code avisa o começo e o andamento de cada volta; o Codex e o Gemini só dizem no fim. No fim, vale o total deles.
 */
function medidor(agente) {
  const voltas = new Map(); // mensagem → o que ela gastou
  const aberta = new Map(); // conversa (a principal ou a de um ajudante do próprio programa) → mensagem em andamento
  let final = null, sem = 0, segue = false;
  return {
    /** Lê uma linha. Devolve true quando o total mudou. */
    linha(o) {
      const f = gastoDoAgente(agente, o);
      if (f) { final = f; segue = false; return true; }
      if (agente !== 'claude' || !o || o.type !== 'stream_event' || !o.event) return false;
      const ev = o.event, conversa = String(o.parent_tool_use_id || '');
      if (ev.type === 'message_start' && ev.message?.usage) {
        const u = ev.message.usage, id = String(ev.message.id || `volta-${++sem}`);
        aberta.set(conversa, id); segue = false;
        voltas.set(id, { entrada: n(u.input_tokens), gravado: n(u.cache_creation_input_tokens), lido: n(u.cache_read_input_tokens), saida: n(u.output_tokens) });
        return true;
      }
      const v = ev.type === 'message_delta' && ev.usage ? voltas.get(aberta.get(conversa)) : undefined;
      if (!v) return false;
      v.saida = Math.max(v.saida, n(ev.usage.output_tokens)); // o aviso traz a saída somada da volta, não a diferença
      // Parou para usar uma ferramenta: vem outra volta. A volta que fecha a resposta é a última.
      segue = ev.delta?.stop_reason === 'tool_use' || ev.delta?.stop_reason === 'pause_turn' || !!conversa;
      return true;
    },
    /** A volta que acabou de ser contada pede outra? Só então faz sentido parar por orçamento. */
    segue: () => segue,
    /** O que gastou até agora, ou null quando o programa ainda não disse nada. */
    total() {
      if (final || !voltas.size) return final;
      const t = { entrada: 0, gravado: 0, lido: 0, saida: 0, voltas: voltas.size };
      for (const v of voltas.values()) for (const k of ['entrada', 'gravado', 'lido', 'saida']) t[k] += v[k];
      return t;
    },
  };
}

module.exports = { gastoDoAgente, medidor };
