/**
 * As ferramentas que o trama conecta (0.41): o que cada uma passa a fazer, o que nunca faz e por onde se liga.
 * Só dados e contas. O desenho de cada logo está em src/components/FerramentaIcone.tsx, a parede em Integrar.tsx.
 * Testado em tests/ferramentas-dados-0.41.mjs.
 */
export type FerramentaId = 'hubspot' | 'pipedrive' | 'notion' | 'meta' | 'gads' | 'clickup' | 'github' | 'google' | 'microsoft' | 'figma' | 'whatsapp' | 'slack' | 'discord' | 'claude' | 'n8n';
export const GRUPOS = ['Vendas e CRM', 'Marketing', 'Trabalho', 'Conversas', 'IA e automação', 'Desenvolvimento'] as const;
/** chave: cola um token · conta: entra pela página oficial · ajustes: tem tela própria em Ajustes · conversas: abre no painel Conversas. */
export type Via = 'chave' | 'conta' | 'ajustes' | 'conversas';
export type Ferramenta = {
  id: FerramentaId; nome: string; grupo: (typeof GRUPOS)[number]; faz: string; via: Via;
  /** Cor do fio na parede: a cor principal da marca. Sem valor, o fio usa a cor do texto (marcas em preto e branco). */
  fio?: string;
  /** Recurso do plano que esta ligação usa (src/data/planos.ts). Sem valor, é livre. */ recurso?: 'automacoes' | 'dev';
  secao?: string; /** Roda no endereço da pessoa: pede o endereço antes da chave. */ endereco?: string; rotulo?: string; dica?: string; link?: string;
  /** O que o trama passa a poder fazer e o que nunca faz. */
  pode: string[]; nunca: string[];
};
const NUNCA_CHAVE = ['Guardar a chave fora do cofre deste computador', 'Enviar seus dados para um servidor do trama'];
const NUNCA_CONTA = ['Ver ou guardar a sua senha', 'Agir sem você pedir'];
export const FERRAMENTAS: Ferramenta[] = [
  { id: 'hubspot', nome: 'HubSpot', fio: '#FF4800', grupo: 'Vendas e CRM', via: 'chave', rotulo: 'Token do app privado', dica: 'pat-…', link: 'https://app.hubspot.com/l/private-apps',
    faz: 'Negócios do funil no card de CRM.', pode: ['Ler os negócios, etapas e valores', 'Avisar quando um negócio muda de etapa', 'Alimentar gráficos de vendas'], nunca: ['Alterar ou apagar negócios', ...NUNCA_CHAVE] },
  { id: 'pipedrive', nome: 'Pipedrive', fio: '#1B9E57', grupo: 'Vendas e CRM', via: 'chave', rotulo: 'Token pessoal de API', dica: '', link: 'https://app.pipedrive.com/settings/api',
    faz: 'Negócios do funil no card de CRM.', pode: ['Ler os negócios, etapas e valores', 'Avisar quando um negócio muda de etapa', 'Alimentar gráficos de vendas'], nunca: ['Alterar ou apagar negócios', ...NUNCA_CHAVE] },
  { id: 'notion', nome: 'Notion', grupo: 'Vendas e CRM', via: 'chave', rotulo: 'Chave da integração', dica: 'ntn_…', link: 'https://www.notion.so/profile/integrations',
    faz: 'Bases de dados (inclusive um CRM) como card.', pode: ['Ler as bases que você compartilhar com a integração', 'Mostrar como tabela, quadro ou lista', 'Alimentar gráficos e o CRM de vendas'], nunca: ['Editar ou apagar páginas', ...NUNCA_CHAVE] },
  { id: 'meta', nome: 'Meta Ads', fio: '#0082FB', grupo: 'Marketing', via: 'chave', rotulo: 'Token de acesso', dica: 'EAAB…', link: 'https://business.facebook.com/settings/system-users',
    faz: 'Investimento, leads e ROAS reais.', pode: ['Ler investimento, alcance, cliques e compras', 'Alimentar gráficos por dia e por campanha'], nunca: ['Criar, pausar ou editar anúncios', ...NUNCA_CHAVE] },
  { id: 'gads', nome: 'Google Ads', fio: '#FBBC04', grupo: 'Marketing', via: 'ajustes', secao: 'fontes',
    faz: 'Cliques, conversões e ROAS reais.', pode: ['Ler investimento, cliques e conversões', 'Alimentar gráficos por dia e por campanha'], nunca: ['Criar, pausar ou editar campanhas', ...NUNCA_CHAVE] },
  { id: 'clickup', nome: 'ClickUp', fio: '#A259FF', grupo: 'Trabalho', via: 'chave', rotulo: 'Token pessoal', dica: 'pk_…', link: 'https://app.clickup.com/settings/apps',
    faz: 'Listas de tarefas como card.', pode: ['Ler listas e tarefas', 'Mudar o status e criar tarefas quando você pedir', 'Alimentar gráficos de progresso'], nunca: ['Apagar tarefas', ...NUNCA_CHAVE] },
  { id: 'google', nome: 'Google', fio: '#4285F4', grupo: 'Trabalho', via: 'conta',
    faz: 'Docs, Planilhas, Drive e Agenda.', pode: ['Abrir seus arquivos dentro do quadro, com edição', 'Manter a sessão só neste computador'], nunca: NUNCA_CONTA },
  { id: 'microsoft', nome: 'Microsoft 365', fio: '#7FBA00', grupo: 'Trabalho', via: 'conta',
    faz: 'Word, Excel, Teams e Power BI.', pode: ['Abrir seus arquivos dentro do quadro, com edição', 'Manter a sessão só neste computador'], nunca: NUNCA_CONTA },
  { id: 'figma', nome: 'Figma', fio: '#24CB71', grupo: 'Trabalho', via: 'conta',
    faz: 'Arquivos de design no quadro.', pode: ['Abrir seus arquivos dentro do quadro', 'Manter a sessão só neste computador'], nunca: NUNCA_CONTA },
  { id: 'whatsapp', nome: 'WhatsApp', fio: '#25D366', grupo: 'Conversas', via: 'conversas',
    faz: 'Fica logado pelo QR code.', pode: ['Abrir o WhatsApp Web no painel Conversas', 'Mostrar avisos de mensagens novas', 'Manter a sessão só neste computador'], nunca: ['Ler conversas em segundo plano', 'Enviar mensagens sem você pedir'] },
  { id: 'slack', nome: 'Slack', fio: '#ECB22E', grupo: 'Conversas', via: 'conversas',
    faz: 'Canais e mensagens diretas.', pode: ['Abrir o Slack no painel Conversas', 'Mostrar avisos de mensagens novas'], nunca: NUNCA_CONTA },
  { id: 'discord', nome: 'Discord', fio: '#5865F2', grupo: 'Conversas', via: 'conversas',
    faz: 'Servidores e mensagens.', pode: ['Abrir o Discord no painel Conversas', 'Mostrar avisos de mensagens novas'], nunca: NUNCA_CONTA },
  { id: 'claude', nome: 'Claude', fio: '#D97757', grupo: 'IA e automação', via: 'ajustes', secao: 'conta',
    faz: 'A IA que desenha e edita os quadros.', pode: ['Criar e editar cards quando você pedir', 'Ler o quadro aberto para responder'], nunca: ['Agir fora do quadro sem você pedir', 'Guardar a chave fora do cofre'] },
  { id: 'n8n', nome: 'n8n', fio: '#FB6E96', grupo: 'IA e automação', via: 'chave', recurso: 'automacoes', endereco: 'https://seu-n8n.com', rotulo: 'Chave de API do n8n', dica: '', link: 'https://docs.n8n.io/api/authentication/',
    faz: 'Automações que rodam no seu n8n.', pode: ['Listar, criar e ativar automações', 'Mostrar as últimas execuções'], nunca: ['Rodar automações fora do seu n8n', ...NUNCA_CHAVE] },
  { id: 'github', nome: 'GitHub', grupo: 'Desenvolvimento', via: 'chave', recurso: 'dev', rotulo: 'Token (só leitura)', dica: 'github_pat_…', link: 'https://github.com/settings/personal-access-tokens',
    faz: 'Pull requests e deploys no quadro.', pode: ['Ler pull requests, arquivos alterados e execuções', 'Avisar quando um deploy termina'], nunca: ['Escrever no repositório', ...NUNCA_CHAVE] },
];
export const temFerramenta = (f: unknown): f is FerramentaId => FERRAMENTAS.some((x) => x.id === f);
export const ferramenta = (id: FerramentaId) => FERRAMENTAS.find((x) => x.id === id)!;

/**
 * Cada porta mostra o que faz sentido ali, na mesma tela:
 * - trabalho: a primeira abertura do trama. Só o dia a dia, nada de desenvolvimento.
 * - dev: a preparação do tramapify. dev. O que é de desenvolvimento vem primeiro; o que já foi ligado aparece ligado.
 * - sem porta: Integrações, com todas.
 */
export type Porta = 'trabalho' | 'dev';
export const ferramentasPara = (p?: Porta) => p === 'trabalho' ? FERRAMENTAS.filter((f) => f.recurso !== 'dev') : p === 'dev' ? [...FERRAMENTAS].sort((a, b) => Number(b.recurso === 'dev') - Number(a.recurso === 'dev')) : FERRAMENTAS;
/** Os grupos na ordem em que aparecem na lista, sem grupo vazio. */
export const porGrupo = (l: Ferramenta[]) => [...new Set(l.map((f) => f.grupo))].map((g) => [g, l.filter((f) => f.grupo === g)] as const);

const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const buscarFerramentas = (q: string, l = FERRAMENTAS) => { const t = simples(q); return t ? l.filter((f) => simples(`${f.nome} ${f.faz} ${f.grupo}`).includes(t)) : l; };

/* ---------- a parede ----------
 * Uma gaiola de carretéis: na tecelagem, é a estante de onde saem os fios do urdume. Cada ferramenta tem o seu pino e a
 * sua raia. A conectada desce esticada, passa pelo pente e entra no pano; a que falta fica pendurada, com a ponta solta. */
/** Pinos em quatro alturas: vizinho de raia nunca fica na mesma linha, e o fio passa livre entre os logos. */
const ALTURAS = [0, 2, 1, 3];
export type Pino = { id: FerramentaId; x: number; y: number; ligada: boolean };
export function gaiola(ligadas: Partial<Record<FerramentaId, boolean>>, o: { larg: number; topo: number; passo: number; margem: number }, l = FERRAMENTAS): Pino[] {
  const vao = (o.larg - o.margem * 2) / (l.length - 1);
  return l.map((f, i) => ({ id: f.id, x: Math.round(o.margem + i * vao), y: o.topo + ALTURAS[i % ALTURAS.length] * o.passo, ligada: !!ligadas[f.id] }));
}
