// Acompanha o que o programa de assinatura (Claude Code, Codex, Gemini) diz enquanto trabalha e responde, no fim,
// se ele terminou de verdade e, quando não, por quê. Só regras: quem abre o programa é agents.cjs (0.42).

/** Linhas que os programas escrevem na saída de erro mesmo quando está tudo bem. */
const NORMAL = /^\s*(Loaded cached credentials\.?|YOLO mode is enabled.*|Reading prompt from stdin.*)\s*$/i;
/** O motivo é falta de login? Só frases que dizem isso: "credencial carregada" ou "autor" não contam. */
const LOGIN = /\blog ?in\b|\bsign ?in\b|\bauth\b|authenticat|unauthori[sz]ed|\b401\b|\bapi[_ ]key\b|\bcredentials? (?:(?:was|were|is|are) )?(?:not|missing|invalid|expired)|\b(?:no|missing|invalid|expired) (?:\w+ )?credentials?\b|\b(?:token|session)\b[^.\n]{0,40}\bexpired/i;

function leitor(agente, nome) {
  let terminou = false, falhou = false, dito = '', stderr = '';
  const motivo = () => dito.trim() || stderr.split('\n').filter((l) => l.trim() && !NORMAL.test(l)).slice(-3).join(' ').trim();
  const faltaEntrar = () => LOGIN.test(motivo());
  return {
    /** Uma linha (já lida) do que o programa conta. */
    linha(o) {
      if (!o || typeof o !== 'object') return;
      const mal = (m, padrao) => { falhou = true; terminou = false; dito = String(m || padrao); };
      const bem = () => { terminou = true; falhou = false; };
      if (agente === 'claude' && o.type === 'result') { if (o.is_error || /^error/.test(String(o.subtype || ''))) mal(o.result, `${nome} parou antes do fim.`); else bem(); }
      if (agente === 'codex') {
        if (o.type === 'turn.completed') bem();
        if (o.type === 'turn.failed') mal(o.error?.message || o.message, 'O turno falhou.');
        // Aviso no meio (uma reconexão, por exemplo): só vira motivo se depois ele não terminar.
        if (o.type === 'error') dito = String(o.message || o.error?.message || dito);
      }
      if (agente === 'gemini' && o.type === 'result') { if (o.status === 'error' || o.error) mal(o.error?.message || o.error, 'O pedido falhou.'); else bem(); }
    },
    stderr(c) { stderr = (stderr + c).slice(-2000); },
    faltaEntrar,
    /**
     * '' quando deu certo. No trabalho de novelo, vale o que o programa disse: se disse que terminou, terminou, mesmo que
     * saia com código de erro ao fechar; se caiu antes, não é entrega, mesmo com texto na tela. Na conversa comum, o
     * texto que chegou é a resposta.
     */
    erro({ novelo, codigo, texto }) {
      if (novelo ? !falhou && (terminou || codigo === 0) : !!texto) return '';
      const m = motivo();
      if (faltaEntrar()) return `${nome}: ${/expired|refresh/i.test(m) ? 'a sua sessão venceu' : 'você ainda não entrou na sua conta'}. Clique em Entrar de novo e tente outra vez.`;
      return m ? `${nome}: ${m.replace(/\s*\n\s*/g, ' ').slice(0, 400)}` : `${nome} terminou sem resposta (código ${codigo}).`;
    },
  };
}

module.exports = { leitor };
