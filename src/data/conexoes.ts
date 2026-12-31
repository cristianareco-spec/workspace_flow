/**
 * Conexões da IA (0.49), para as telas: o catálogo que o app usa (electron/conexoes-catalogo.json), o que está ligado e as frases.
 * A IA trabalha nas ferramentas de fora do jeito que os fabricantes publicam para ela (MCP). Quem liga, guarda, pergunta e desliga é
 * electron/conexoes.cjs. Aqui não chega nenhuma chave. Testado em tests/conexoes-dados-0.49.mjs.
 */
import CAT from '../../electron/conexoes-catalogo.json' with { type: 'json' };
import type { IconName } from '../components/icons';

export type JeitoCx = 'conta' | 'chave' | 'livre' | 'local' | 'programa';
/** O nível é a palavra da pessoa e vale sozinho. O que não tem volta pergunta sempre. */
export type NivelCx = 'ler' | 'perguntar' | 'livre';
export type ContaCx = { le: number; muda: number; grave: number; aberta: number };
export type LigadaCx = { estado: 'ligada' | 'entrar'; nome: string; jeito: JeitoCx; nivel: NivelCx; usa: { chat: boolean; frota: boolean }; ferramentas: ContaCx; quando: number; provou?: string; endereco?: string };
export type EstadoCx = { ligadas: Record<string, LigadaCx>; ligando: Record<string, 'abrindo' | 'esperando' | 'conferindo'>; proprias: { id: string; nome: string; endereco: string }[] };
export type UsoCx = { quando: number; quem: string; ferramenta: string; tipo: string; deu: 'ok' | 'erro' | 'negada' | 'parou' };
export type RespostaCx = { ok: boolean; erro?: string; cancelado?: boolean; fechado?: boolean };
export type Conexao = {
  id: string; nome: string; grupo: string; jeitos: JeitoCx[]; docs?: string; /** O que a IA lê, o que muda e o que não tem volta. */ le?: string[]; muda?: string[]; grave?: string[];
  aviso?: string; /** Por que ainda não liga. */ porque?: string; incerto?: boolean; minha?: boolean;
  chave?: { nome: string; onde?: string; passos?: string[] }; seuEndereco?: { nome: string; exemplo: string; opcional?: boolean }; opcoes?: { nome: string; lista: [string, string][] };
  programa?: { nome: string; de: string; precisa: string; comando: string[] };
};
type Catalogo = { grupos: { id: string; nome: string; icone: IconName }[]; conexoes: Conexao[] };
export const { grupos: GRUPOS_CX, conexoes: CONEXOES } = CAT as unknown as Catalogo;
export const NIVEIS_CX: { id: NivelCx; nome: string; dica: string }[] = [
  { id: 'ler', nome: 'Só ler', dica: 'A IA consulta e responde. Nada muda lá.' },
  { id: 'perguntar', nome: 'Perguntar antes de mudar', dica: 'Você vê o que ela quer fazer e diz sim ou não.' },
  { id: 'livre', nome: 'Mudar sem perguntar', dica: 'Só o que apaga, paga ou não tem volta ainda pergunta.' },
];
/** O que é de quem desenvolve faz parte do tramapify. dev, como o GitHub da aba Ferramentas. */
const DE_DEV = new Set(['codigo', 'publicar', 'dados', 'saude']), TELAS_DEV = new Set(['playwright', 'chrome', 'shadcn']);
export const ehDev = (c: Pick<Conexao, 'id' | 'grupo'>) => DE_DEV.has(c.grupo) || TELAS_DEV.has(c.id);

const limpo = (t: string) => t.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();
const APELIDOS: Record<string, string> = { gcloud: 'gcp google cloud', aws: 'amazon', azure: 'microsoft', atlassian: 'jira confluence', microsoft: 'office 365 teams outlook', google: 'gmail drive agenda planilhas', nanobanana: 'nano banana imagem', meta: 'facebook instagram', gads: 'google ads', chrome: 'devtools', mongodb: 'mongo', supabase: 'postgres', neon: 'postgres' };
/** As da pessoa primeiro, depois cada grupo do catálogo. Dentro do grupo: ligada, dá para ligar, ainda não. */
export function gruposDe(q: string, e: EstadoCx): { id: string; nome: string; icone: IconName; itens: Conexao[] }[] {
  const t = limpo(q.trim()), serve = (c: Conexao) => !t || limpo(`${c.nome} ${APELIDOS[c.id] ?? ''} ${GRUPOS_CX.find((g) => g.id === c.grupo)?.nome ?? ''}`).includes(t);
  const vez = (c: Conexao) => (e.ligadas[c.id] ? 0 : c.jeitos.length ? 1 : 2);
  const minhas = e.proprias.map((p): Conexao => ({ id: p.id, nome: p.nome, grupo: 'minhas', jeitos: ['conta', 'chave', 'livre'], minha: true, le: [`O que o servidor em ${p.endereco} oferecer`], muda: ['O que ele oferecer, no nível que você escolher'], grave: [] }));
  return [{ id: 'minhas', nome: 'As suas', icone: 'users' as IconName, itens: minhas.filter(serve) }, ...GRUPOS_CX.map((g) => ({ ...g, itens: CONEXOES.filter((c) => c.grupo === g.id && serve(c)).sort((a, b) => vez(a) - vez(b)) }))].filter((g) => g.itens.length);
}
/** A etiqueta do cartão. */
export function seloCx(c: Conexao, e: EstadoCx): { texto: string; tom: 'ok' | 'atencao' | 'anda' | 'livre' | 'quieto' } {
  if (e.ligando[c.id]) return { texto: e.ligando[c.id] === 'esperando' ? 'Esperando você' : 'Ligando', tom: 'anda' };
  const l = e.ligadas[c.id]; if (l) return l.estado === 'entrar' ? { texto: 'Entrar de novo', tom: 'atencao' } : { texto: NIVEIS_CX.find((n) => n.id === l.nivel)!.nome, tom: 'ok' };
  return c.jeitos.length ? { texto: 'Ligar', tom: 'livre' } : { texto: 'Ainda não', tom: 'quieto' };
}
export const BOTAO_CX: Record<JeitoCx, string> = { conta: 'Entrar com a minha conta', chave: 'Ligar com a chave', livre: 'Ligar sem conta', local: 'Ligar', programa: 'Abrir e ligar' };
export const JEITO_CX: Record<JeitoCx, string> = { conta: 'Minha conta', chave: 'Uma chave', livre: 'Sem conta', local: 'Neste computador', programa: 'Programa oficial' };
const n = (x: number, um: string, mais: string) => (x === 1 ? `1 ${um}` : `${x} ${mais}`);
/** "Funciona. 12 leituras e 5 mudanças disponíveis." */
export function contaCx(f: ContaCx): string {
  const muda = f.muda + f.aberta, l = [f.le && n(f.le, 'leitura', 'leituras'), muda && n(muda, 'mudança', 'mudanças'), f.grave && n(f.grave, 'ação sem volta', 'ações sem volta')].filter(Boolean) as string[];
  return l.length ? `${l.slice(0, -1).join(', ')}${l.length > 1 ? ' e ' : ''}${l.at(-1)}` : 'nenhuma ferramenta';
}
export const DEU_CX: Record<UsoCx['deu'], string> = { ok: 'feito', erro: 'não deu certo', negada: 'não permitido', parou: 'cancelado' };
export function haQuanto(quando: number, agora = Date.now()): string { const m = Math.floor((agora - quando) / 60_000); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${n(Math.floor(m / 1440), 'dia', 'dias')}`; }
