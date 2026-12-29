/**
 * Serviços da web que podem ser conectados ao canvas como arquivos vivos e editáveis
 * (Google Docs, Planilhas, Word, Excel, Power BI, Notion, Trello…).
 *
 * Como funciona, sem guardar senha nenhuma: a pessoa entra na própria conta pelo navegador do
 * trama (a página oficial de login do Google, da Microsoft etc.). A sessão fica no navegador local
 * do trama, e cada arquivo conectado abre a página oficial do serviço dentro do card, já logada.
 */
export type AccountId = 'google' | 'microsoft' | 'notion' | 'trello' | 'figma' | 'miro' | 'airtable' | 'atlassian'
  | 'whatsapp' | 'telegram' | 'slack' | 'discord' | 'gather' | 'zoom' | 'instagram' | 'messenger' | 'linkedin';
export type ServiceId =
  | 'gdocs' | 'gsheets' | 'gslides' | 'gforms' | 'gdrive' | 'looker' | 'gcalendar'
  | 'word' | 'excel' | 'powerpoint' | 'onedrive' | 'teams' | 'powerbi'
  | 'notion' | 'trello' | 'figma' | 'miro' | 'airtable' | 'jira'
  | 'whatsapp' | 'telegram' | 'slack' | 'discord' | 'gather' | 'gchat' | 'gmeet' | 'gmail' | 'outlook' | 'zoom' | 'instagram' | 'messenger' | 'linkedin' | 'clickupweb' | 'asana' | 'monday' | 'site';

export type Account = {
  id: AccountId; name: string; color: string;
  /** Página oficial de login (abre no navegador do trama). */
  login: string;
  /** Onde procurar a sessão (cookies) para saber se a conta está conectada. */
  domains: string[];
  cookies: string[];
  note?: string;
  /** O login acontece dentro da própria página (QR code do WhatsApp, Telegram…): o trama não tem como saber pelos cookies. */
  inPage?: boolean;
  /** Sessão separada (as conversas ficam isoladas do navegador comum). */
  partition?: string;
};

export type Service = {
  id: ServiceId; name: string; account?: AccountId; color: string;
  /** Ícone em SVG (viewBox 0 0 24 24). */
  svg: string;
  /** Página para escolher um arquivo que já existe. */
  home: string;
  /** Endereço que cria um arquivo novo (quando o serviço tem). */
  create?: string;
  /** Este endereço é mesmo deste serviço? Conta o dono do endereço, e nunca um nome escrito no meio dele. */
  match: (u: URL) => boolean;
  hint: string;
  group: ServiceGroup;
  /** Sessão separada do navegador comum (conversas). */
  partition?: string;
};
export type ServiceGroup = 'Comunicação' | 'Google' | 'Microsoft' | 'Produtividade' | 'Outro';
/** Sessão isolada das conversas: WhatsApp, Telegram, Slack, Discord e Gather não dividem cookies com outros sites. */
export const COM_PARTITION = 'persist:trama-conversas';

export const ACCOUNTS: Account[] = [
  { id: 'google', name: 'Google (pessoal ou Workspace)', color: '#4285F4', login: 'https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fdrive.google.com%2F', domains: ['google.com'], cookies: ['SID', '__Secure-1PSID', '__Secure-3PSID'], note: 'Docs, Planilhas, Apresentações, Drive, Formulários, Looker Studio e Agenda.' },
  { id: 'microsoft', name: 'Microsoft 365 (trabalho ou pessoal)', color: '#0078D4', login: 'https://www.office.com/login', domains: ['login.microsoftonline.com', 'login.live.com', 'office.com', 'microsoft365.com'], cookies: ['ESTSAUTHPERSISTENT', 'ESTSAUTH', 'MSPAuth', 'MSPProf'], note: 'Word, Excel, PowerPoint, OneDrive, Teams e Power BI.' },
  { id: 'notion', name: 'Notion', color: '#111111', login: 'https://www.notion.so/login', domains: ['notion.so'], cookies: ['token_v2'] },
  { id: 'trello', name: 'Trello', color: '#0C66E4', login: 'https://trello.com/login', domains: ['trello.com', 'id.atlassian.com'], cookies: ['token', 'cloud.session.token'] },
  { id: 'atlassian', name: 'Jira / Confluence (Atlassian)', color: '#0052CC', login: 'https://id.atlassian.com/login', domains: ['atlassian.com', 'atlassian.net'], cookies: ['cloud.session.token', 'tenant.session.token'] },
  { id: 'figma', name: 'Figma', color: '#A259FF', login: 'https://www.figma.com/login', domains: ['figma.com'], cookies: ['__Host-figma.authn', 'figma.st'] },
  { id: 'miro', name: 'Miro', color: '#FFD02F', login: 'https://miro.com/login/', domains: ['miro.com'], cookies: ['token', 'connect.sid'] },
  { id: 'airtable', name: 'Airtable', color: '#18BFFF', login: 'https://airtable.com/login', domains: ['airtable.com'], cookies: ['__Host-airtable-session'] },
  { id: 'whatsapp', name: 'WhatsApp', color: '#25D366', login: 'https://web.whatsapp.com/', domains: ['whatsapp.com', 'whatsapp.net'], cookies: [], inPage: true, partition: COM_PARTITION, note: 'Abra o painel Conversas e escaneie o QR code com o celular (Aparelhos conectados). A sessão fica só neste computador.' },
  { id: 'telegram', name: 'Telegram', color: '#229ED9', login: 'https://web.telegram.org/a/', domains: ['telegram.org'], cookies: [], inPage: true, partition: COM_PARTITION, note: 'Entre pelo QR code ou pelo número, dentro do painel Conversas.' },
  { id: 'slack', name: 'Slack', color: '#4A154B', login: 'https://app.slack.com/signin', domains: ['slack.com'], cookies: ['d'], partition: COM_PARTITION },
  { id: 'discord', name: 'Discord', color: '#5865F2', login: 'https://discord.com/login', domains: ['discord.com'], cookies: [], inPage: true, partition: COM_PARTITION },
  { id: 'zoom', name: 'Zoom', color: '#0B5CFF', login: 'https://app.zoom.us/wc', domains: ['zoom.us'], cookies: [], inPage: true, partition: COM_PARTITION },
  { id: 'instagram', name: 'Instagram (Direct)', color: '#E4405F', login: 'https://www.instagram.com/accounts/login/', domains: ['instagram.com'], cookies: ['sessionid'], partition: COM_PARTITION },
  { id: 'messenger', name: 'Messenger (Facebook)', color: '#0866FF', login: 'https://www.messenger.com/', domains: ['messenger.com', 'facebook.com'], cookies: ['c_user'], partition: COM_PARTITION },
  { id: 'linkedin', name: 'LinkedIn (mensagens)', color: '#0A66C2', login: 'https://www.linkedin.com/login', domains: ['linkedin.com'], cookies: ['li_at'], partition: COM_PARTITION },
  { id: 'gather', name: 'Gather (escritório virtual)', color: '#4E57D9', login: 'https://app.gather.town/', domains: ['gather.town'], cookies: [], inPage: true, partition: COM_PARTITION },
];

const doc = '<path d="M6 2.5h8l4.5 4.5v14.5H6z" fill="currentColor" opacity=".18"/><path d="M6 2.5h8l4.5 4.5v14.5H6z"/><path d="M14 2.5V7h4.5M9 12h6M9 15.5h6M9 9h3"/>';
const sheet = '<rect x="4" y="3" width="16" height="18" rx="2" fill="currentColor" opacity=".18"/><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 9v12"/>';
const slides = '<rect x="3" y="5" width="18" height="14" rx="2" fill="currentColor" opacity=".18"/><rect x="3" y="5" width="18" height="14" rx="2"/><rect x="7" y="9" width="10" height="6" rx="1"/>';
const form = '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="9" cy="9" r="1"/><circle cx="9" cy="13" r="1"/><circle cx="9" cy="17" r="1"/><path d="M12 9h4M12 13h4M12 17h4"/>';
const drive = '<path d="M8.5 3.5h7l6 10.5-3.5 6h-12L2.5 14z" fill="currentColor" opacity=".18"/><path d="M8.5 3.5h7l6 10.5-3.5 6h-12L2.5 14zM8.5 3.5l6 10.5h7M15.5 3.5 6 20M2.5 14h12"/>';
const chart = '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 17v-4M12 17V8M17 17v-7"/>';
const cal = '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>';
const cloud = '<path d="M7 18h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.4-1.4A4.6 4.6 0 0 0 7 18z" fill="currentColor" opacity=".18"/><path d="M7 18h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.4-1.4A4.6 4.6 0 0 0 7 18z"/>';
const team = '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.2"/><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5"/>';
const pbi = '<rect x="4" y="11" width="4" height="9" rx="1"/><rect x="10" y="7" width="4" height="13" rx="1"/><rect x="16" y="3" width="4" height="17" rx="1" fill="currentColor" opacity=".3"/><rect x="16" y="3" width="4" height="17" rx="1"/>';
const notion = '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M9 16V8l6 8V8"/>';
const board = '<rect x="3" y="3" width="18" height="18" rx="2.5"/><rect x="6.5" y="6.5" width="4" height="10" rx="1"/><rect x="13.5" y="6.5" width="4" height="6" rx="1"/>';
const figma = '<path d="M9 3h3v6H9a3 3 0 0 1 0-6zM12 3h3a3 3 0 0 1 0 6h-3zM9 9h3v6H9a3 3 0 0 1 0-6zM15 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM9 15h3v3a3 3 0 1 1-3-3z"/>';
const miro = '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 17l2.5-10M12 17l2.5-10M16 17l1.5-8"/>';
const table = '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 9v11M15 9v11"/>';
const jira = '<path d="M12 3l9 9-9 9-9-9z"/><path d="M12 8l4 4-4 4-4-4z"/>';
const wa = '<path d="M4 20l1.2-3.6A8 8 0 1 1 8 19z" fill="currentColor" opacity=".18"/><path d="M4 20l1.2-3.6A8 8 0 1 1 8 19z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .9c-1.2-.5-2.3-1.6-2.8-2.8l.9-1-1-2z" fill="currentColor"/>';
const tg = '<path d="M21 4 3 11l6 2 2 6 3-4 5 4z" fill="currentColor" opacity=".18"/><path d="M21 4 3 11l6 2 2 6 3-4 5 4zM9 13l12-9"/>';
const slack = '<rect x="9.5" y="3" width="3" height="8" rx="1.5"/><rect x="3" y="11.5" width="8" height="3" rx="1.5"/><rect x="11.5" y="13" width="3" height="8" rx="1.5"/><rect x="13" y="9.5" width="8" height="3" rx="1.5"/>';
const discord = '<path d="M6 6.5c4-1.8 8-1.8 12 0 1.6 2.6 2.4 5.4 2.2 9.5-1.6 1.3-3.2 2-4.8 2.4l-1-1.8M6 6.5C4.4 9.1 3.6 11.9 3.8 16c1.6 1.3 3.2 2 4.8 2.4l1-1.8" /><circle cx="9.3" cy="12.5" r="1.3" fill="currentColor"/><circle cx="14.7" cy="12.5" r="1.3" fill="currentColor"/>';
const gather = '<rect x="3" y="4" width="18" height="16" rx="3" fill="currentColor" opacity=".18"/><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="11" r="2"/><circle cx="15.5" cy="13" r="2"/><path d="M6 20c.6-2 1.8-3 3-3M12.5 20c.6-1.6 1.7-2.5 3-2.5"/>';
const chatb = '<path d="M4 5h16v11H9l-5 4z" fill="currentColor" opacity=".18"/><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>';
const meet = '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>';
const mail = '<rect x="3" y="5" width="18" height="14" rx="2" fill="currentColor" opacity=".18"/><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6 8.5-6"/>';
const zoom = '<rect x="2.5" y="6" width="13" height="12" rx="3" fill="currentColor" opacity=".18"/><rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>';
const insta = '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r="1" fill="currentColor"/>';
const msgr = '<path d="M12 3a9 8.5 0 0 0-5 15.6V21l3-1.6A9 8.5 0 1 0 12 3z" fill="currentColor" opacity=".18"/><path d="M12 3a9 8.5 0 0 0-5 15.6V21l3-1.6A9 8.5 0 1 0 12 3z"/><path d="m7 13.5 3-3 2.5 2 3.5-3-3 3-2.5-2z"/>';
const lin = '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V17M8 7.3v.2M11.5 17v-6.5M11.5 13.5c0-2 1.2-3 2.7-3s2.3 1 2.3 3V17"/>';
const cup = '<path d="M5 15.5 8 13c1.4 1.8 2.6 2.7 4 2.7s2.6-.9 4-2.7l3 2.5c-2 2.6-4.3 3.9-7 3.9s-5-1.3-7-3.9z"/><path d="m7 9.5 5-4.5 5 4.5"/>';
const globe = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>';

/** O endereço é de um destes donos: igual, ou terminado em ".dono". `web.whatsapp.com.golpe.com` é de golpe.com. */
const em = (...donos: string[]) => (u: URL) => donos.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`));
const docsDoGoogle = (parte: string) => (u: URL) => em('docs.google.com')(u) && new RegExp(`^/(?:a/[^/]+/)?${parte}(?:/|$)`, 'i').test(u.pathname);
const MICROSOFT = em('live.com', 'office.com', 'microsoft365.com', 'sharepoint.com', 'cloud.microsoft', '1drv.ms');
/** O programa aparece no nome do servidor (word.office.com), no caminho ou no nome do arquivo. */
const daMicrosoft = (caminho: RegExp, servidor: string) => (u: URL) => MICROSOFT(u) && (u.hostname.startsWith(`${servidor}.`) || caminho.test(u.pathname + u.search));

export const SERVICES: Service[] = [
  { id: 'whatsapp', name: 'WhatsApp', account: 'whatsapp', color: '#25D366', svg: wa, group: 'Comunicação', partition: COM_PARTITION, home: 'https://web.whatsapp.com/', match: em('web.whatsapp.com'), hint: 'Escaneie o QR code uma vez e as conversas ficam abertas ao lado do fluxo.' },
  { id: 'telegram', name: 'Telegram', account: 'telegram', color: '#229ED9', svg: tg, group: 'Comunicação', partition: COM_PARTITION, home: 'https://web.telegram.org/a/', match: em('web.telegram.org'), hint: 'Grupos e canais do Telegram dentro do trama.' },
  { id: 'slack', name: 'Slack', account: 'slack', color: '#E01E5A', svg: slack, group: 'Comunicação', partition: COM_PARTITION, home: 'https://app.slack.com/client', match: em('slack.com'), hint: 'Canais e mensagens do Slack da empresa.' },
  { id: 'discord', name: 'Discord', account: 'discord', color: '#5865F2', svg: discord, group: 'Comunicação', partition: COM_PARTITION, home: 'https://discord.com/app', match: em('discord.com'), hint: 'Servidores e canais da comunidade.' },
  { id: 'gather', name: 'Gather', account: 'gather', color: '#4E57D9', svg: gather, group: 'Comunicação', partition: COM_PARTITION, home: 'https://app.gather.town/', match: em('gather.town'), hint: 'Escritório virtual: veja quem está por perto e entre na sala.' },
  { id: 'zoom', name: 'Zoom', account: 'zoom', color: '#0B5CFF', svg: zoom, group: 'Comunicação', partition: COM_PARTITION, home: 'https://app.zoom.us/wc', match: em('zoom.us'), hint: 'Reuniões e chat do Zoom pelo navegador.' },
  { id: 'instagram', name: 'Instagram Direct', account: 'instagram', color: '#E4405F', svg: insta, group: 'Comunicação', partition: COM_PARTITION, home: 'https://www.instagram.com/direct/inbox/', match: em('instagram.com'), hint: 'Mensagens de clientes no Direct.' },
  { id: 'messenger', name: 'Messenger', account: 'messenger', color: '#0866FF', svg: msgr, group: 'Comunicação', partition: COM_PARTITION, home: 'https://www.messenger.com/', match: em('messenger.com'), hint: 'Conversas do Facebook e da página.' },
  { id: 'linkedin', name: 'LinkedIn', account: 'linkedin', color: '#0A66C2', svg: lin, group: 'Comunicação', partition: COM_PARTITION, home: 'https://www.linkedin.com/messaging/', match: em('linkedin.com'), hint: 'Mensagens e contatos do LinkedIn.' },
  { id: 'gchat', name: 'Google Chat', account: 'google', color: '#00AC47', svg: chatb, group: 'Comunicação', home: 'https://chat.google.com/', match: (u) => em('chat.google.com')(u) || (em('mail.google.com')(u) && /^\/chat(?:\/|$)/i.test(u.pathname)), hint: 'Conversas e espaços do Google Workspace.' },
  { id: 'gmeet', name: 'Google Meet', account: 'google', color: '#00897B', svg: meet, group: 'Comunicação', home: 'https://meet.google.com/', match: em('meet.google.com'), hint: 'Reuniões com câmera e microfone (o trama pergunta antes de liberar).' },
  { id: 'gmail', name: 'Gmail', account: 'google', color: '#EA4335', svg: mail, group: 'Comunicação', home: 'https://mail.google.com/mail/u/0/', match: em('mail.google.com'), hint: 'E-mails ao lado do processo.' },
  { id: 'outlook', name: 'Outlook', account: 'microsoft', color: '#0F6CBD', svg: mail, group: 'Comunicação', home: 'https://outlook.office.com/mail/', match: em('outlook.office.com', 'outlook.office365.com', 'outlook.live.com', 'outlook.cloud.microsoft'), hint: 'E-mail e agenda do Microsoft 365.' },
  { id: 'gdocs', name: 'Google Docs', account: 'google', color: '#4285F4', svg: doc, group: 'Google', home: 'https://docs.google.com/document/u/0/', create: 'https://docs.google.com/document/create', match: docsDoGoogle('document'), hint: 'Documentos com edição completa, comentários e histórico.' },
  { id: 'gsheets', name: 'Google Planilhas', account: 'google', color: '#0F9D58', svg: sheet, group: 'Google', home: 'https://docs.google.com/spreadsheets/u/0/', create: 'https://docs.google.com/spreadsheets/create', match: docsDoGoogle('spreadsheets'), hint: 'Planilhas com fórmulas, filtros e gráficos.' },
  { id: 'gslides', name: 'Google Apresentações', account: 'google', color: '#F4B400', svg: slides, group: 'Google', home: 'https://docs.google.com/presentation/u/0/', create: 'https://docs.google.com/presentation/create', match: docsDoGoogle('presentation'), hint: 'Slides para treinamentos e reuniões.' },
  { id: 'gforms', name: 'Google Formulários', account: 'google', color: '#7248B9', svg: form, group: 'Google', home: 'https://docs.google.com/forms/u/0/', create: 'https://docs.google.com/forms/create', match: docsDoGoogle('forms'), hint: 'Pesquisas, inscrições e avaliações de treinamento.' },
  { id: 'gdrive', name: 'Google Drive', account: 'google', color: '#1FA463', svg: drive, group: 'Google', home: 'https://drive.google.com/drive/my-drive', match: em('drive.google.com'), hint: 'Abra o Drive e escolha qualquer arquivo: o card passa a mostrar esse arquivo.' },
  { id: 'looker', name: 'Looker Studio (BI do Google)', account: 'google', color: '#4285F4', svg: chart, group: 'Google', home: 'https://lookerstudio.google.com/navigation/reporting', create: 'https://lookerstudio.google.com/reporting/create', match: em('lookerstudio.google.com', 'datastudio.google.com'), hint: 'Painéis e relatórios de BI ao vivo.' },
  { id: 'gcalendar', name: 'Google Agenda', account: 'google', color: '#4285F4', svg: cal, group: 'Google', home: 'https://calendar.google.com/calendar/r', match: em('calendar.google.com'), hint: 'A agenda da equipe ao lado do cronograma.' },
  { id: 'word', name: 'Word', account: 'microsoft', color: '#185ABD', svg: doc, group: 'Microsoft', home: 'https://www.microsoft365.com/launch/word', create: 'https://www.microsoft365.com/launch/word?auth=2&from=CreateNew', match: daMicrosoft(/\/word\b|\.docx|\/:w:\//i, 'word'), hint: 'Documentos do Word com edição online.' },
  { id: 'excel', name: 'Excel', account: 'microsoft', color: '#107C41', svg: sheet, group: 'Microsoft', home: 'https://www.microsoft365.com/launch/excel', create: 'https://www.microsoft365.com/launch/excel?auth=2&from=CreateNew', match: daMicrosoft(/\/excel\b|\.xlsx|\/:x:\//i, 'excel'), hint: 'Planilhas do Excel online.' },
  { id: 'powerpoint', name: 'PowerPoint', account: 'microsoft', color: '#C43E1C', svg: slides, group: 'Microsoft', home: 'https://www.microsoft365.com/launch/powerpoint', create: 'https://www.microsoft365.com/launch/powerpoint?auth=2&from=CreateNew', match: daMicrosoft(/\/powerpoint\b|\.pptx|\/:p:\//i, 'powerpoint'), hint: 'Apresentações do PowerPoint online.' },
  { id: 'onedrive', name: 'OneDrive / SharePoint', account: 'microsoft', color: '#0364B8', svg: cloud, group: 'Microsoft', home: 'https://onedrive.live.com/', match: em('onedrive.live.com', 'onedrive.com', 'sharepoint.com', '1drv.ms'), hint: 'Arquivos da empresa no OneDrive e no SharePoint.' },
  { id: 'teams', name: 'Microsoft Teams', account: 'microsoft', color: '#5B5FC7', svg: team, group: 'Microsoft', home: 'https://teams.microsoft.com/', match: em('teams.microsoft.com', 'teams.live.com', 'teams.cloud.microsoft'), hint: 'Conversas e canais da equipe dentro do quadro.' },
  { id: 'powerbi', name: 'Power BI', account: 'microsoft', color: '#F2C811', svg: pbi, group: 'Microsoft', home: 'https://app.powerbi.com/home', match: em('powerbi.com'), hint: 'Relatórios e painéis do Power BI ao vivo.' },
  { id: 'notion', name: 'Notion', account: 'notion', color: '#111111', svg: notion, group: 'Produtividade', home: 'https://www.notion.so/', match: em('notion.so', 'notion.com', 'notion.site'), hint: 'Páginas, wikis e bancos de dados do Notion.' },
  { id: 'trello', name: 'Trello', account: 'trello', color: '#0C66E4', svg: board, group: 'Produtividade', home: 'https://trello.com/', match: em('trello.com'), hint: 'Quadros do Trello para acompanhar tarefas.' },
  { id: 'jira', name: 'Jira', account: 'atlassian', color: '#0052CC', svg: jira, group: 'Produtividade', home: 'https://home.atlassian.com/', match: em('atlassian.net', 'home.atlassian.com'), hint: 'Projetos e chamados do Jira.' },
  { id: 'figma', name: 'Figma', account: 'figma', color: '#A259FF', svg: figma, group: 'Produtividade', home: 'https://www.figma.com/files/recents-and-sharing', match: em('figma.com'), hint: 'Telas e protótipos do Figma.' },
  { id: 'miro', name: 'Miro', account: 'miro', color: '#E8B400', svg: miro, group: 'Produtividade', home: 'https://miro.com/app/dashboard/', match: em('miro.com'), hint: 'Quadros do Miro lado a lado com o trama.' },
  { id: 'clickupweb', name: 'ClickUp', color: '#7B68EE', svg: cup, group: 'Produtividade', home: 'https://app.clickup.com/', match: em('app.clickup.com'), hint: 'O ClickUp completo dentro do card (para tabela e gráficos, use o card Lista do ClickUp).' },
  { id: 'asana', name: 'Asana', color: '#F06A6A', svg: board, group: 'Produtividade', home: 'https://app.asana.com/', match: em('asana.com'), hint: 'Projetos e tarefas do Asana.' },
  { id: 'monday', name: 'monday.com', color: '#FF3D57', svg: board, group: 'Produtividade', home: 'https://monday.com/', match: em('monday.com'), hint: 'Quadros do monday.com.' },
  { id: 'airtable', name: 'Airtable', account: 'airtable', color: '#18BFFF', svg: table, group: 'Produtividade', home: 'https://airtable.com/', match: em('airtable.com'), hint: 'Bases e tabelas do Airtable.' },
  { id: 'site', name: 'Qualquer site ou sistema', color: '#64748B', svg: globe, group: 'Outro', home: '', match: () => true, hint: 'Cole o endereço de qualquer página.' },
];

export const serviceOf = (id?: string) => SERVICES.find((s) => s.id === id) ?? SERVICES[SERVICES.length - 1];
/** Descobre o serviço pelo endereço. A marca e a sessão saem daqui, e não do que está escrito no card: um card recebido pode mentir. */
export function serviceFromUrl(url: string): Service {
  let u: URL; try { u = new URL(url); } catch { return serviceOf('site'); }
  return (u.protocol === 'https:' && !u.port && SERVICES.find((s) => s.id !== 'site' && s.match(u))) || serviceOf('site');
}
/** Sessão do navegador usada pelo serviço. */
export const partitionOf = (s?: Service) => s?.partition ?? 'persist:trama-navegador';
/** Serviços que aparecem no painel Conversas. */
export const COM_SERVICES = () => SERVICES.filter((s) => s.group === 'Comunicação' || s.id === 'teams');
export const accountOf = (id?: AccountId) => ACCOUNTS.find((a) => a.id === id);

/** O número inteiro: `10.golpe.com` é um nome da internet, e não a rede de casa. */
const REDE_LOCAL = /^(?:localhost|\[::1\]|(?:127\.\d{1,3}|10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3})$/;
/** Só endereços web (https; http apenas para a rede local) entram num card conectado. */
export function safeWebUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const withProto = /^[a-z][\w+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withProto);
    if (u.protocol === 'https:') return u.toString();
    if (u.protocol === 'http:' && REDE_LOCAL.test(u.hostname)) return u.toString();
    return null;
  } catch { return null; }
}

/** No navegador comum (sem o app), Google permite mostrar uma prévia; a edição completa é no app. */
export function previewUrl(url: string): string {
  return url.replace(/\/(edit|view)(\?[^#]*)?(#.*)?$/, '/preview');
}
