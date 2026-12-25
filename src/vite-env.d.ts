/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_APP_MARK?: string;
  readonly VITE_BRAND_ACCENT?: string;
  readonly VITE_BRAND_INK?: string;
  readonly VITE_TEAM_NAME?: string;
  readonly VITE_USER_NAME?: string;
  readonly VITE_PHASES?: string;
  readonly VITE_DEMO?: string;
}
declare const __APP_VERSION__: string;
/** Lê YAML (a descrição de uma API pode vir assim). Só os tipos simples do formato: nada do arquivo vira programa. */
declare module 'js-yaml' { export function load(texto: string): unknown }
