/**
 * Modelos de automação (n8n): fluxos prontos em passos do n8n. Selecione um passo e clique em
 * "Enviar para o n8n" (ou "Copiar" e cole no editor do n8n). As credenciais (Gmail, WhatsApp, Slack…)
 * são escolhidas no n8n.
 */
type El = Record<string, unknown>;
type T = { id: string; name: string; cat: string; desc: string; els: El[]; links?: El[] };
const CAT = 'Automações';
const L = (de: string, para: string, rotulo?: string): El => ({ de, para, ...(rotulo ? { rotulo, etiqueta: 'pilula' } : {}) });
const P = (ref: string, x: number, y: number, passo: string, titulo: string, nota?: string, parametros?: El): El =>
  ({ tipo: 'passo', ref, x, y, largura: 240, altura: 92, passo, titulo, ...(nota ? { nota } : {}), ...(parametros ? { parametros } : {}) });
const NOTA = (x: number, y: number, texto: string): El => ({ tipo: 'nota', x, y, largura: 320, altura: 120, texto, cor: 'amarelo' });

const lead: T = {
  id: 'au-lead', cat: CAT, name: 'Lead do site → planilha → WhatsApp',
  desc: 'Formulário do site chega por webhook, vai para a planilha e o cliente recebe boas-vindas no WhatsApp. Sem telefone, o time é avisado no Slack.',
  els: [
    P('w', 0, 120, 'webhook', 'Novo lead do site', 'O site envia nome, e-mail e telefone', { httpMethod: 'POST', path: 'lead-site' }),
    P('se', 320, 120, 'se', 'Tem telefone?'),
    P('pl', 640, 0, 'planilha', 'Salvar na planilha', 'Aba Leads'),
    P('wa', 960, 0, 'whatsapp', 'Boas-vindas no WhatsApp', undefined, { textBody: 'Oi {{ $json.nome }}! Recebemos seu contato e já já falamos com você.' }),
    P('sl', 640, 250, 'slack', 'Avisar o time', undefined, { text: 'Lead sem telefone: {{ $json.nome }} ({{ $json.email }})' }),
    NOTA(0, 300, 'Selecione um passo e clique em Enviar para o n8n. No n8n, escolha as credenciais de Planilhas, WhatsApp e Slack.'),
  ],
  links: [L('w', 'se'), L('se', 'pl', 'Sim'), L('pl', 'wa'), L('se', 'sl', 'Não')],
};

const atendimento: T = {
  id: 'au-atendimento-ia', cat: CAT, name: 'Atendimento com IA no Telegram',
  desc: 'Mensagem chega, um agente com Claude responde com base nas instruções da empresa e lembra a conversa.',
  els: [
    P('in', 0, 100, 'webhook', 'Mensagem recebida', 'Webhook do bot ou da sua central', { httpMethod: 'POST', path: 'atendimento' }),
    P('ag', 330, 100, 'agente', 'Agente de atendimento', 'Responde dúvidas e encaminha casos difíceis', { text: '={{ $json.mensagem }}', options: { systemMessage: 'Você atende clientes da empresa. Seja breve e gentil. Se não souber, diga que um humano vai responder.' } }),
    P('md', 230, 300, 'claude', 'Modelo Claude'),
    P('me', 470, 300, 'memoria', 'Lembrar a conversa'),
    P('tg', 660, 100, 'telegram', 'Responder no Telegram', undefined, { chatId: '={{ $json.chat_id }}', text: '={{ $json.output }}' }),
  ],
  links: [L('in', 'ag'), L('md', 'ag'), L('me', 'ag'), L('ag', 'tg')],
};

const chamado: T = {
  id: 'au-chamado', cat: CAT, name: 'Chamado do condomínio → Notion → avisos',
  desc: 'Morador abre chamado num formulário; vira página na base de Chamados do Notion, o síndico é avisado no WhatsApp e o morador recebe confirmação por e-mail.',
  els: [
    P('f', 0, 120, 'formulario', 'Abrir chamado', 'Página pública do n8n', { formTitle: 'Abrir chamado', formFields: { values: [{ fieldLabel: 'Nome', requiredField: true }, { fieldLabel: 'Unidade', requiredField: true }, { fieldLabel: 'E-mail', fieldType: 'email' }, { fieldLabel: 'Problema', fieldType: 'textarea', requiredField: true }] } }),
    P('n', 320, 120, 'notion', 'Criar na base Chamados', 'Status Aberto'),
    P('w', 640, 0, 'whatsapp', 'Avisar o síndico', undefined, { textBody: 'Novo chamado da {{ $json.Unidade }}: {{ $json.Problema }}' }),
    P('e', 640, 240, 'gmail', 'Confirmar ao morador', undefined, { sendTo: '={{ $json["E-mail"] }}', subject: 'Recebemos seu chamado', message: 'Olá {{ $json.Nome }}, seu chamado foi registrado e será atendido em até 48 h.' }),
  ],
  links: [L('f', 'n'), L('n', 'w'), L('n', 'e')],
};

const deploy: T = {
  id: 'au-deploy', cat: CAT, name: 'Deploy falhou → Slack e Discord',
  desc: 'O GitHub chama o webhook a cada deploy; se falhar, o time recebe no Slack e no Discord com o link; se der certo, só registra na planilha.',
  els: [
    P('g', 0, 120, 'webhook', 'Evento do GitHub', 'Settings → Webhooks → workflow_run', { httpMethod: 'POST', path: 'github-deploy' }),
    P('se', 320, 120, 'se', 'Falhou?'),
    P('sl', 640, 0, 'slack', 'Alerta no Slack', undefined, { text: '🔴 Deploy falhou: {{ $json.workflow_run.name }} — {{ $json.workflow_run.html_url }}' }),
    P('dc', 960, 0, 'discord', 'Alerta no Discord', undefined, { content: 'Deploy falhou: {{ $json.workflow_run.html_url }}' }),
    P('pl', 640, 250, 'planilha', 'Registrar deploy', 'Histórico de deploys'),
  ],
  links: [L('g', 'se'), L('se', 'sl', 'Sim'), L('sl', 'dc'), L('se', 'pl', 'Não')],
};

const relatorio: T = {
  id: 'au-relatorio', cat: CAT, name: 'Relatório diário por e-mail',
  desc: 'Todo dia às 8h busca os números numa API, monta o resumo e envia por e-mail e no Telegram.',
  els: [
    P('a', 0, 100, 'agenda', 'Todo dia às 8h', undefined, { rule: { interval: [{ field: 'days', triggerAtHour: 8 }] } }),
    P('h', 320, 100, 'http', 'Buscar números', 'API do sistema de vendas', { method: 'GET', url: 'https://api.suaempresa.com/vendas/ontem' }),
    P('c', 640, 100, 'codigo', 'Montar resumo', undefined, { jsCode: 'const v = $input.first().json;\nreturn [{ json: { resumo: `Vendas ontem: ${v.total} · Ticket médio: ${v.ticket}` } }];' }),
    P('m', 960, 0, 'gmail', 'Enviar por e-mail', undefined, { sendTo: 'diretoria@suaempresa.com', subject: 'Resumo de ontem', message: '={{ $json.resumo }}' }),
    P('t', 960, 200, 'telegram', 'Mandar no Telegram', undefined, { text: '={{ $json.resumo }}' }),
  ],
  links: [L('a', 'h'), L('h', 'c'), L('c', 'm'), L('c', 't')],
};

export const TEMPLATES_AUTO: T[] = [lead, atendimento, chamado, deploy, relatorio];
