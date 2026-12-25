import type { PassoFrota } from '../../platform';
/** O ícone de cada tipo de passo do agente: o mesmo na teia, por dentro da tarefa e na conversa. */
export const ICONE_PASSO = { voce: 'user', conserta: 'conserto', leu: 'doc', procurou: 'search', editou: 'pen', rodou: 'terminal', conferiu: 'check', web: 'globe', ajudante: 'users', usou: 'plug', segue: 'users', terminou: 'flag', falhou: 'alert', caiu: 'alert', interrompeu: 'pause', passou: 'arrow' } as const satisfies Record<PassoFrota['tipo'], string>;
