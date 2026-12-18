/** Recursos do app de desktop (Electron). No navegador, `desktop` é undefined e o app usa o armazenamento do navegador. */
export type Provider = 'anthropic' | 'openai' | 'gemini';
export type UpdateStatus = { status: 'checking' | 'downloading' | 'latest' | 'ready' | 'error' | 'dev'; version?: string; percent?: number; message?: string };
/** Conversa num formato comum aos três provedores (o processo principal converte). */
export type ToolCall = { id: string; name: string; input: Record<string, unknown> };
export type ChatMsg =
  | { role: 'user'; text: string; shown?: string; at: number }
  | { role: 'assistant'; text: string; calls?: ToolCall[]; raw?: unknown; model?: string; note?: string; at: number }
  | { role: 'tool'; results: { id: string; name: string; ok: boolean; output: string; summary?: string }[]; at: number };
export type ChatTurn = { text: string; calls: ToolCall[]; note: string; raw: unknown; model: string; usage: { input?: number; output?: number; cached?: number } };
export type McpConfig = { command: string; args: string[]; env: Record<string, string> };

type Bridge = {
  desktop: true;
  platform: string;
  win: { theme: (t: 'light' | 'dark') => void };
  state: { load: () => string | null; save: (json: string) => void };
  saveFile: (name: string, bytes: ArrayBuffer) => Promise<string>;
  ai: {
    status: () => Promise<Record<Provider, boolean> & { encrypted: boolean; anthropicLogin?: boolean }>;
    setKey: (p: Provider, key: string) => Promise<boolean>;
    models: (p: Provider) => Promise<string[]>;
    generate: (req: { provider: Provider; model: string; prompt: string; context: string }) => Promise<{ map: unknown; model: string; usage: { input?: number; output?: number } }>;
    chat: (req: { id: string; provider: Provider; model: string; messages: ChatMsg[] }) => Promise<ChatTurn>;
    abort: (id: string) => void;
    onDelta: (cb: (id: string, delta: string) => void) => () => void;
  };
  backup: {
    list: () => Promise<{ file: string; at: number; size: number; spaces: number | null }[]>;
    now: () => Promise<boolean>;
    restore: (file: string) => Promise<boolean>;
  };
  app: {
    info: () => Promise<{ version: string; data: string; files: string; packaged: boolean; mcp: McpConfig }>;
    openData: () => Promise<string>;
    exportFile: (name: string, content: string | Uint8Array) => Promise<string | null>;
    importFile: (filters: { name: string; extensions: string[] }[]) => Promise<string | null>;
  };
  update: { check: () => Promise<UpdateStatus>; install: () => Promise<void>; busy: (b: boolean) => void; onStatus: (cb: (s: UpdateStatus) => void) => () => void };
  browser: {
    open: (url?: string) => Promise<void>;
    /** Abre a tela do sistema para escolher o Trama como navegador padrão (Windows) ou registra direto (macOS/Linux). */
    makeDefault: () => Promise<'settings' | 'ok' | 'fail'>;
    capture: (req: { url: string; width?: number }) => Promise<{ file: string; title: string; width: number; height: number }>;
    onCaptured: (cb: (shot: { file: string; title: string; url: string; width: number; height: number }) => void) => () => void;
    read: (req: { url: string; width?: number; height?: number; texto?: number }) => Promise<PageRead & { file: string; width: number; height: number }>;
    onLive: (cb: (tabs: { url: string; title: string; file?: string; width?: number; height?: number; notes?: { title: string; text: string; target?: string; x?: number; y?: number }[] }[]) => void) => () => void;
  };
  live: {
    read: (webContentsId: number, opts?: { texto?: number; limite?: number }) => Promise<PageRead>;
    find: (webContentsId: number, alvos: string[]) => Promise<{ largura: number; altura: number; caixas: (PageBox | null)[]; foco: string; url: string }>;
    scrollTo: (webContentsId: number, alvo: string) => Promise<PageBox | null>;
    at: (webContentsId: number, x: number, y: number) => Promise<(PageBox & { rotulo: string }) | null>;
    capture: (webContentsId: number) => Promise<{ file: string; title: string; url: string; width: number; height: number }>;
  };
  rec: {
    sources: () => Promise<{ id: string; name: string; thumb: string; screen: boolean }[]>;
    choose: (id: string) => Promise<void>;
  };
  /** Contas conectadas no navegador do Trama (a senha nunca passa pelo Trama). */
  accounts: {
    status: () => Promise<Record<string, boolean>>;
    connect: (id: string) => Promise<void>;
    disconnect: (id: string) => Promise<void>;
  };
  /** Modo desenvolvedor: mapa do projeto de código numa pasta (só leitura). */
  dev: {
    pick: () => Promise<string | null>;
    scan: (root: string) => Promise<ProjectScan>;
    open: (root: string, file: string) => Promise<boolean>;
    reveal: (root: string) => Promise<boolean>;
  };
  /** IAs que a pessoa já usa no computador (Claude Code, Codex, Gemini CLI) e servidores MCP extras. */
  agents: {
    status: () => Promise<AgentInfo[]>;
    install: (id: AgentId) => Promise<void>;
    login: (id: AgentId) => Promise<void>;
    run: (req: { id: string; agent: AgentId; prompt: string }) => Promise<{ text: string; usage?: string }>;
    abort: (id: string) => void;
    onDelta: (cb: (id: string, delta: string) => void) => () => void;
    mcpList: () => Promise<McpServer[]>;
    mcpSave: (list: McpServer[]) => Promise<boolean>;
  };
  mcp: { installClaudeDesktop: () => Promise<string>; onCall: (cb: (tool: string, args: Record<string, unknown>) => Promise<unknown>) => () => void };
};

export type AgentId = 'claude' | 'codex' | 'gemini';
export type ProjectScan = {
  root: string; name: string; framework: string; frameworkLabel: string; mobile: boolean; files: number; scripts: string[];
  screens: { route: string; file: string; title: string; blocks: string[]; links: string[] }[];
  apis: { route: string; methods: string[]; file: string }[];
  tables: { name: string; fields: { name: string; type: string; key: string }[]; file: string }[];
};
export type AgentInfo = { id: AgentId; name: string; installed: boolean; loggedIn: boolean; version?: string; path?: string };
/** Servidor MCP extra (Stitch, Gemini, GitHub…): comando local ou endereço HTTP. Os segredos dos cabeçalhos ficam criptografados. */
export type McpServer = { name: string; command?: string; args?: string[]; url?: string; headers?: Record<string, string>; on: boolean };

/** Posição de um elemento na página (pixels CSS da área visível). */
export type PageBox = { x: number; y: number; w: number; h: number };
/** Leitura da tela feita pelo leitor (fusão com o Copiloto). */
export type PageItem = PageBox & { rotulo: string; tipo: 'secao' | 'indicador' | 'filtro' | 'campo' | 'aba' | 'link' | 'opcao' | 'botao'; regiao: string; papel?: string; valor?: string; desativado?: boolean };
export type PageRead = { titulo: string; url: string; largura: number; altura: number; itens: PageItem[]; texto?: string };

export const desktop: Bridge | undefined = (window as unknown as { trama?: Bridge }).trama;

/** Guarda um arquivo enviado e devolve um endereço que continua valendo depois de fechar o app. */
export async function storeFile(f: Blob, name: string): Promise<string> {
  if (desktop) return desktop.saveFile(name, await f.arrayBuffer());
  if (f.size < 1_500_000) {
    return new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(f); });
  }
  return URL.createObjectURL(f);
}

/** Baixa um texto como arquivo (no desktop, abre o "Salvar como"). */
export async function exportText(name: string, content: string) {
  if (desktop) return desktop.app.exportFile(name, content);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  a.download = name;
  a.click();
  return name;
}

/** Abre um arquivo de texto escolhido pela pessoa. */
export function importText(ext: string[]): Promise<string | null> {
  if (desktop) return desktop.app.importFile([{ name: 'Trama', extensions: ext }]);
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = ext.map((e) => '.' + e).join(',');
    i.onchange = async () => res(i.files?.[0] ? await i.files[0].text() : null);
    i.click();
  });
}
