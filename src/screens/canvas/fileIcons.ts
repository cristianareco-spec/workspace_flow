/** Ícones reais das linguagens e ferramentas (Simple Icons, licença CC0). Só entram no pacote os que estão importados aqui. */
import {
  siTypescript, siJavascript, siReact, siPython, siGo, siRust, siOpenjdk, siRuby, siPhp, siSwift, siKotlin, siDart, siC, siCplusplus, siSharp, siHtml5, siCss, siSass, siVuedotjs, siSvelte, siJson, siMarkdown,
  siYaml, siGnubash, siDocker, siToml, siGraphql, siLua, siAstro, siPostgresql, siNodedotjs, siGit, siNpm, siElixir, siScala, siR, siPerl, siZig, siTerraform, siDotenv, siClaude, siGooglegemini, siGithubcopilot, siCursor,
} from 'simple-icons';

export type BrandIcon = { path: string; hex: string; title: string };
const EXT: Record<string, BrandIcon> = {
  ts: siTypescript, mts: siTypescript, cts: siTypescript, tsx: siReact, jsx: siReact, js: siJavascript, mjs: siJavascript, cjs: siJavascript, py: siPython, go: siGo, rs: siRust, java: siOpenjdk, rb: siRuby, php: siPhp,
  swift: siSwift, kt: siKotlin, kts: siKotlin, dart: siDart, c: siC, h: siC, cpp: siCplusplus, cc: siCplusplus, hpp: siCplusplus, cs: siSharp, html: siHtml5, htm: siHtml5, css: siCss, scss: siSass, sass: siSass,
  vue: siVuedotjs, svelte: siSvelte, json: siJson, md: siMarkdown, mdx: siMarkdown, yml: siYaml, yaml: siYaml, sh: siGnubash, bash: siGnubash, zsh: siGnubash, toml: siToml, graphql: siGraphql, gql: siGraphql, lua: siLua,
  astro: siAstro, sql: siPostgresql, ex: siElixir, exs: siElixir, scala: siScala, r: siR, pl: siPerl, zig: siZig, tf: siTerraform,
};
const NAME: [RegExp, BrandIcon][] = [[/^dockerfile|^docker-compose|\.dockerignore$/i, siDocker], [/^\.env/i, siDotenv], [/^\.git(ignore|attributes)$/i, siGit], [/^package(-lock)?\.json$|^\.npmrc$/i, siNpm], [/^\.nvmrc$|^\.node-version$/i, siNodedotjs]];
export function iconOf(file: string): BrandIcon | null {
  const base = file.split('/').pop() ?? '';
  const byName = NAME.find(([re]) => re.test(base));
  if (byName) return byName[1];
  const i = base.lastIndexOf('.');
  return (i < 0 ? null : EXT[base.slice(i + 1).toLowerCase()]) ?? null;
}
export const AGENT_ICON: Record<string, BrandIcon> = { claude: siClaude, gemini: siGooglegemini, copilot: siGithubcopilot, cursor: siCursor };
/** Marcas muito escuras somem no card escuro: clareia. */
export const visivel = (hex: string) => { const n = parseInt(hex, 16); const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)); return l < 70 ? '#E6E9F2' : '#' + hex; };
