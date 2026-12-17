/** Recursos do app de desktop (Electron). No navegador, `desktop` é undefined e o app usa o armazenamento do navegador. */
export type Provider = 'anthropic' | 'openai' | 'gemini';
export type UpdateStatus = { status: 'checking' | 'downloading' | 'latest' | 'ready' | 'error' | 'dev'; version?: string; percent?: number; message?: string };
export type McpConfig = { command: string; args: string[]; env: Record<string, string> };

type Bridge = {
  desktop: true;
  state: { load: () => string | null; save: (json: string) => void };
  saveFile: (name: string, bytes: ArrayBuffer) => Promise<string>;
  ai: {
    status: () => Promise<Record<Provider, boolean> & { encrypted: boolean }>;
    setKey: (p: Provider, key: string) => Promise<boolean>;
    models: (p: Provider) => Promise<string[]>;
    generate: (req: { provider: Provider; model: string; prompt: string; context: string }) => Promise<{ map: unknown; model: string; usage: { input?: number; output?: number } }>;
  };
  app: {
    info: () => Promise<{ version: string; data: string; files: string; packaged: boolean; mcp: McpConfig }>;
    openData: () => Promise<string>;
    exportFile: (name: string, content: string) => Promise<string | null>;
    importFile: (filters: { name: string; extensions: string[] }[]) => Promise<string | null>;
  };
  update: { check: () => Promise<UpdateStatus>; install: () => Promise<void>; onStatus: (cb: (s: UpdateStatus) => void) => () => void };
  mcp: { installClaudeDesktop: () => Promise<string>; onCall: (cb: (tool: string, args: Record<string, unknown>) => Promise<unknown>) => () => void };
};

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
