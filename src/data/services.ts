/**
 * Serviços da web que podem ser conectados ao canvas como arquivos vivos e editáveis
 * (Google Docs, Planilhas, Word, Excel, Power BI, Notion, Trello…).
 *
 * Como funciona, sem guardar senha nenhuma: a pessoa entra na própria conta pelo navegador do
 * Trama (a página oficial de login do Google, da Microsoft etc.). A sessão fica no navegador local
 * do Trama, e cada arquivo conectado abre a página oficial do serviço dentro do card, já logada.
 */
export type AccountId = 'google' | 'microsoft' | 'notion' | 'trello' | 'figma' | 'miro' | 'airtable' | 'atlassian';
export type ServiceId =
  | 'gdocs' | 'gsheets' | 'gslides' | 'gforms' | 'gdrive' | 'looker' | 'gcalendar'
  | 'word' | 'excel' | 'powerpoint' | 'onedrive' | 'teams' | 'powerbi'
  | 'notion' | 'trello' | 'figma' | 'miro' | 'airtable' | 'jira' | 'site';

export type Account = {
  id: AccountId; name: string; color: string;
  /** Página oficial de login (abre no navegador do Trama). */
  login: string;
  /** Onde procurar a sessão (cookies) para saber se a conta está conectada. */
  domains: string[];
  cookies: string[];
  note?: string;
};

export type Service = {
  id: ServiceId; name: string; account?: AccountId; color: string;
  /** Ícone em SVG (viewBox 0 0 24 24). */
  svg: string;
  /** Página para escolher um arquivo que já existe. */
  home: string;
  /** Endereço que cria um arquivo novo (quando o serviço tem). */
  create?: string;
  /** Reconhece links deste serviço. */
  match: RegExp;
  hint: string;
  group: 'Google' | 'Microsoft' | 'Produtividade' | 'Outro';
};

export const ACCOUNTS: Account[] = [
  { id: 'google', name: 'Google (pessoal ou Workspace)', color: '#4285F4', login: 'https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fdrive.google.com%2F', domains: ['google.com'], cookies: ['SID', '__Secure-1PSID', '__Secure-3PSID'], note: 'Docs, Planilhas, Apresentações, Drive, Formulários, Looker Studio e Agenda.' },
  { id: 'microsoft', name: 'Microsoft 365 (trabalho ou pessoal)', color: '#0078D4', login: 'https://www.office.com/login', domains: ['login.microsoftonline.com', 'login.live.com', 'office.com', 'microsoft365.com'], cookies: ['ESTSAUTHPERSISTENT', 'ESTSAUTH', 'MSPAuth', 'MSPProf'], note: 'Word, Excel, PowerPoint, OneDrive, Teams e Power BI.' },
  { id: 'notion', name: 'Notion', color: '#111111', login: 'https://www.notion.so/login', domains: ['notion.so'], cookies: ['token_v2'] },
  { id: 'trello', name: 'Trello', color: '#0C66E4', login: 'https://trello.com/login', domains: ['trello.com', 'id.atlassian.com'], cookies: ['token', 'cloud.session.token'] },
  { id: 'atlassian', name: 'Jira / Confluence (Atlassian)', color: '#0052CC', login: 'https://id.atlassian.com/login', domains: ['atlassian.com', 'atlassian.net'], cookies: ['cloud.session.token', 'tenant.session.token'] },
  { id: 'figma', name: 'Figma', color: '#A259FF', login: 'https://www.figma.com/login', domains: ['figma.com'], cookies: ['__Host-figma.authn', 'figma.st'] },
  { id: 'miro', name: 'Miro', color: '#FFD02F', login: 'https://miro.com/login/', domains: ['miro.com'], cookies: ['token', 'connect.sid'] },
  { id: 'airtable', name: 'Airtable', color: '#18BFFF', login: 'https://airtable.com/login', domains: ['airtable.com'], cookies: ['__Host-airtable-session'] },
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
const globe = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>';

export const SERVICES: Service[] = [
  { id: 'gdocs', name: 'Google Docs', account: 'google', color: '#4285F4', svg: doc, group: 'Google', home: 'https://docs.google.com/document/u/0/', create: 'https://docs.google.com/document/create', match: /docs\.google\.com\/document/i, hint: 'Documentos com edição completa, comentários e histórico.' },
  { id: 'gsheets', name: 'Google Planilhas', account: 'google', color: '#0F9D58', svg: sheet, group: 'Google', home: 'https://docs.google.com/spreadsheets/u/0/', create: 'https://docs.google.com/spreadsheets/create', match: /docs\.google\.com\/spreadsheets/i, hint: 'Planilhas com fórmulas, filtros e gráficos.' },
  { id: 'gslides', name: 'Google Apresentações', account: 'google', color: '#F4B400', svg: slides, group: 'Google', home: 'https://docs.google.com/presentation/u/0/', create: 'https://docs.google.com/presentation/create', match: /docs\.google\.com\/presentation/i, hint: 'Slides para treinamentos e reuniões.' },
  { id: 'gforms', name: 'Google Formulários', account: 'google', color: '#7248B9', svg: form, group: 'Google', home: 'https://docs.google.com/forms/u/0/', create: 'https://docs.google.com/forms/create', match: /docs\.google\.com\/forms/i, hint: 'Pesquisas, inscrições e avaliações de treinamento.' },
  { id: 'gdrive', name: 'Google Drive', account: 'google', color: '#1FA463', svg: drive, group: 'Google', home: 'https://drive.google.com/drive/my-drive', match: /drive\.google\.com/i, hint: 'Abra o Drive e escolha qualquer arquivo: o card passa a mostrar esse arquivo.' },
  { id: 'looker', name: 'Looker Studio (BI do Google)', account: 'google', color: '#4285F4', svg: chart, group: 'Google', home: 'https://lookerstudio.google.com/navigation/reporting', create: 'https://lookerstudio.google.com/reporting/create', match: /(lookerstudio|datastudio)\.google\.com/i, hint: 'Painéis e relatórios de BI ao vivo.' },
  { id: 'gcalendar', name: 'Google Agenda', account: 'google', color: '#4285F4', svg: cal, group: 'Google', home: 'https://calendar.google.com/calendar/r', match: /calendar\.google\.com/i, hint: 'A agenda da equipe ao lado do cronograma.' },
  { id: 'word', name: 'Word', account: 'microsoft', color: '#185ABD', svg: doc, group: 'Microsoft', home: 'https://www.microsoft365.com/launch/word', create: 'https://www.microsoft365.com/launch/word?auth=2&from=CreateNew', match: /(word|onedrive)\.(live|office)\.com.*(docx|word)|\.docx/i, hint: 'Documentos do Word com edição online.' },
  { id: 'excel', name: 'Excel', account: 'microsoft', color: '#107C41', svg: sheet, group: 'Microsoft', home: 'https://www.microsoft365.com/launch/excel', create: 'https://www.microsoft365.com/launch/excel?auth=2&from=CreateNew', match: /excel|\.xlsx/i, hint: 'Planilhas do Excel online.' },
  { id: 'powerpoint', name: 'PowerPoint', account: 'microsoft', color: '#C43E1C', svg: slides, group: 'Microsoft', home: 'https://www.microsoft365.com/launch/powerpoint', create: 'https://www.microsoft365.com/launch/powerpoint?auth=2&from=CreateNew', match: /powerpoint|\.pptx/i, hint: 'Apresentações do PowerPoint online.' },
  { id: 'onedrive', name: 'OneDrive / SharePoint', account: 'microsoft', color: '#0364B8', svg: cloud, group: 'Microsoft', home: 'https://onedrive.live.com/', match: /onedrive\.live\.com|sharepoint\.com|1drv\.ms/i, hint: 'Arquivos da empresa no OneDrive e no SharePoint.' },
  { id: 'teams', name: 'Microsoft Teams', account: 'microsoft', color: '#5B5FC7', svg: team, group: 'Microsoft', home: 'https://teams.microsoft.com/', match: /teams\.(microsoft|live)\.com/i, hint: 'Conversas e canais da equipe dentro do quadro.' },
  { id: 'powerbi', name: 'Power BI', account: 'microsoft', color: '#F2C811', svg: pbi, group: 'Microsoft', home: 'https://app.powerbi.com/home', match: /powerbi\.com/i, hint: 'Relatórios e painéis do Power BI ao vivo.' },
  { id: 'notion', name: 'Notion', account: 'notion', color: '#111111', svg: notion, group: 'Produtividade', home: 'https://www.notion.so/', match: /notion\.(so|site)/i, hint: 'Páginas, wikis e bancos de dados do Notion.' },
  { id: 'trello', name: 'Trello', account: 'trello', color: '#0C66E4', svg: board, group: 'Produtividade', home: 'https://trello.com/', match: /trello\.com/i, hint: 'Quadros do Trello para acompanhar tarefas.' },
  { id: 'jira', name: 'Jira', account: 'atlassian', color: '#0052CC', svg: jira, group: 'Produtividade', home: 'https://home.atlassian.com/', match: /atlassian\.net|jira/i, hint: 'Projetos e chamados do Jira.' },
  { id: 'figma', name: 'Figma', account: 'figma', color: '#A259FF', svg: figma, group: 'Produtividade', home: 'https://www.figma.com/files/recents-and-sharing', match: /figma\.com/i, hint: 'Telas e protótipos do Figma.' },
  { id: 'miro', name: 'Miro', account: 'miro', color: '#E8B400', svg: miro, group: 'Produtividade', home: 'https://miro.com/app/dashboard/', match: /miro\.com/i, hint: 'Quadros do Miro lado a lado com o Trama.' },
  { id: 'airtable', name: 'Airtable', account: 'airtable', color: '#18BFFF', svg: table, group: 'Produtividade', home: 'https://airtable.com/', match: /airtable\.com/i, hint: 'Bases e tabelas do Airtable.' },
  { id: 'site', name: 'Qualquer site ou sistema', color: '#64748B', svg: globe, group: 'Outro', home: '', match: /.*/, hint: 'Cole o endereço de qualquer página.' },
];

export const serviceOf = (id?: string) => SERVICES.find((s) => s.id === id) ?? SERVICES[SERVICES.length - 1];
/** Descobre o serviço pelo link colado. */
export const serviceFromUrl = (url: string): Service => SERVICES.find((s) => s.id !== 'site' && s.match.test(url)) ?? serviceOf('site');
export const accountOf = (id?: AccountId) => ACCOUNTS.find((a) => a.id === id);

/** Só endereços web (https; http apenas para a rede local) entram num card conectado. */
export function safeWebUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const withProto = /^[a-z][\w+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withProto);
    if (u.protocol === 'https:') return u.toString();
    if (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname)) return u.toString();
    return null;
  } catch { return null; }
}

/** No navegador comum (sem o app), Google permite mostrar uma prévia; a edição completa é no app. */
export function previewUrl(url: string): string {
  return url.replace(/\/(edit|view)(\?[^#]*)?(#.*)?$/, '/preview');
}
