/**
 * Por onde começar (0.41): o que a tela precisa saber para clonar um repositório ou criar um projeto do zero.
 * Só contas. Quem clona e cria é electron/comecar.cjs, que confere tudo de novo. Testado em tests/preparo-dados-0.41.mjs.
 */
export type FaseClone = 'ligando' | 'contando' | 'baixando' | 'montando' | 'arquivos';
export type Clone = { nome: string; estado: 'indo' | 'pronto' | 'erro' | 'cancelado'; fase: FaseClone; pct: number; /** Já baixado e velocidade, como o Git diz. */ peso?: string; comecou: number; root?: string; erro?: string; /** O repositório é fechado: precisa de conta. */ fechado?: boolean; /** Já estava aqui: abriu o que existe, sem baixar de novo. */ jaTinha?: boolean };
/** Projeto em que a pessoa já conversou com um agente neste computador. */
export type ProjetoConhecido = { root: string; nome: string; conversas: number; ultima: number; agentes: string[]; git: boolean };
export type RepoAchado = { root: string; nome: string; ramo: string };

const PARTE: Record<FaseClone, [number, number]> = { ligando: [0, 0.02], contando: [0.02, 0.06], baixando: [0.06, 0.82], montando: [0.82, 0.92], arquivos: [0.92, 1] };
/** Quanto do caminho inteiro já foi, de 0 a 1. O Git conta de 0 a 100 em cada etapa. */
export const parteDoClone = (f: FaseClone, pct: number) => { const [a, b] = PARTE[f]; return a + ((b - a) * Math.max(0, Math.min(100, pct))) / 100; };
const FASE: Record<FaseClone, string> = { ligando: 'Chamando o servidor', contando: 'O servidor está separando', baixando: 'Baixando', montando: 'Montando o histórico', arquivos: 'Colocando os arquivos na pasta' };
export const dizerFase = (f: FaseClone) => FASE[f];
export const tempoClone = (ms: number) => { const s = Math.floor(ms / 1000), m = Math.floor(s / 60); return m ? `${m} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`; };

/** Nome da pasta que um endereço colado vai criar, para mostrar antes de clonar. Vazio quando o endereço não serve. */
export function nomeDoEndereco(txt: string): string {
  const t = txt.trim().replace(/^(git|gh repo)\s+clone\s+/i, '').trim();
  let m: RegExpExecArray | null, partes: string[];
  if ((m = /^git@([\w][\w.-]*):([\w.~/-]+)$/.exec(t))) partes = m[2].split('/');
  else if (/^[a-z0-9][a-z0-9-]*\/[\w.-]+$/i.test(t)) partes = t.split('/');
  else {
    if (/^[a-z][\w+.-]*:/i.test(t) && !/^(https|ssh):\/\//i.test(t)) return '';
    let u: URL; try { u = new URL(/^(https|ssh):\/\//i.test(t) ? t : `https://${t}`); } catch { return ''; }
    if (!u.hostname.includes('.') || u.password || (u.protocol === 'https:' && u.username)) return '';
    partes = u.pathname.split('/-/')[0].split('/').filter(Boolean);
    if (/^(www\.)?(github|bitbucket)\./i.test(u.hostname)) partes = partes.slice(0, 2);
  }
  partes = partes.filter(Boolean);
  const nome = (partes.at(-1) ?? '').replace(/\.git$/i, '');
  return partes.length >= 2 && partes.every((x) => /^[\w~][\w.~-]*$/.test(x)) && /^[\w][\w.-]*$/.test(nome) ? nome : '';
}

/** "Loja da Ana" vira "loja-da-ana": sem acento nem espaço, que quebram várias ferramentas. */
export function nomeDePasta(txt: string): string {
  const n = txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return /^(con|prn|aux|nul|com\d|lpt\d)$/.test(n) ? `${n}-projeto` : n;
}
