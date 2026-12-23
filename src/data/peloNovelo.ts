/**
 * Do avatar para o pelo (0.41): as cores, a altura do pelo, quantas camadas e quanto cada tamanho se mexe.
 * Só contas, sem tela e sem three.js: a pelúcia em 3D e o desenho simples leem daqui, então o mesmo novelo
 * tem a mesma cor nos dois.
 */
import type { Avatar, Pelo } from './novelos.ts';

/** Raiz bem mais escura, meio (a cor do novelo) e ponta mais clara. O coral é o mesmo do guarda. */
export type Tons = readonly [raiz: number, meio: number, ponta: number];
export const TONS: Record<Pelo, Tons> = {
  vermelho: [0x6d0514, 0xe61f38, 0xff7480], coral: [0x8f1c08, 0xff4a26, 0xff8f6b], laranja: [0x9a3a02, 0xff840e, 0xffb861], amarelo: [0xa35f00, 0xffc016, 0xffe27c],
  verde: [0x0a5223, 0x2dbb50, 0x8ae59d], turquesa: [0x034c48, 0x10aea6, 0x78e0d9], azul: [0x0a2a80, 0x246cff, 0x82b2ff], roxo: [0x310f84, 0x7f40fb, 0xb898ff],
  rosa: [0x8a114c, 0xff4797, 0xff9bc8], marrom: [0x351c0b, 0x8c5830, 0xc4935f], creme: [0x9f8463, 0xf0e4cf, 0xfffaf0], cinza: [0x434852, 0x979ea8, 0xd2d7dd], tinta: [0x0c0c11, 0x373642, 0x7b7990],
};
const CREME: Tons = [0xb0926e, 0xf5e9d6, 0xfffbf3], ROSADO: Tons = [0xc46d7e, 0xf4a3b1, 0xffd3da];

/** Mistura duas cores (0 = a primeira, 1 = a segunda). */
export function misturar(a: number, b: number, k: number): number {
  const c = (d: number) => Math.round(((a >> d) & 255) * (1 - k) + ((b >> d) & 255) * k);
  return (c(16) << 16) | (c(8) << 8) | c(0);
}
/** Sobrancelha: o próprio pelo, mais escuro. No grafite ela clareia, senão some. */
export const tonsSobrancelha = (p: Pelo): Tons => {
  const [r, m] = TONS[p];
  if (p === 'tinta') return [0x55535f, 0x9b98a6, 0xc4c1cd];
  if (p === 'creme') return [0x5b4027, 0x9c7a52, 0xc3a479];
  return [misturar(r, 0, 0.34), misturar(m, 0, 0.38), misturar(m, 0, 0.15)];
};
/** Sola do pé, focinho e miolo da orelha do urso: a cor do novelo bem clarinha. */
export const tonsClaros = (p: Pelo): Tons => {
  if (p === 'creme') return [0xc79a83, 0xf3cdb8, 0xffe6d9];
  const m = TONS[p][1];
  return [misturar(misturar(m, 0xfff3ea, 0.52), 0, 0.09), misturar(m, 0xfff3ea, 0.68), misturar(m, 0xfff8f2, 0.84)];
};
export const TONS_BARRIGA = CREME, TONS_ORELHA_GATO = ROSADO;
type Bico = Record<'cima' | 'baixo' | 'sola', Tons>;
const BICO: Bico = { cima: [0xff8412, 0xff9a2e, 0xffc27a], baixo: [0xc95a06, 0xf07d1c, 0xffa85a], sola: [0xd9893f, 0xffc07a, 0xffe0b5] };
const BICO_AMARELO: Bico = { cima: [0xf0a800, 0xffc926, 0xffe68c], baixo: [0xb87800, 0xe8a80c, 0xffd35a], sola: [0xd9a93f, 0xffe08a, 0xfff2c4] };
/** Bico e pés do pato: laranja. No pato laranja ficam amarelos, senão somem no pelo. */
export const tonsDoBico = (p: Pelo): Bico => (p === 'laranja' ? BICO_AMARELO : BICO);

/** Altura do pelo. O guarda usa 0,17: a pelúcia média fica igual a ele. O longo é mais alto; o cacheado, mais baixo e cheio. */
const ALTURA = { pelucia: [0.11, 0.15, 0.19], longo: [0.16, 0.21, 0.265], cacheado: [0.1, 0.13, 0.165] } as const;
export const alturaDoPelo = (a: Pick<Avatar, 'textura' | 'comprimento'>): number => ALTURA[a.textura][a.comprimento - 1];

/** Quanto se mexe: completo no editor e na tela Novelos, leve no card do quadro, parado (um quadro só) nas miniaturas. */
export type Movimento = 'completo' | 'leve' | 'parado';
export const movimentoDe = (tam: number, quieto = false): Movimento => (quieto || tam < 50 ? 'parado' : tam < 70 ? 'leve' : 'completo');
/** Camadas de pelo do corpo por tamanho na tela: pequeno não precisa de tantas. */
export const camadasDe = (tam: number): number => (tam >= 180 ? 56 : tam >= 100 ? 44 : tam >= 70 ? 32 : 24);

const AZUL = 0x1f5fe0, CORAL = 0xff5a36, QUENTES: readonly Pelo[] = ['coral', 'vermelho', 'laranja', 'rosa'];
/** Cor de cada objeto. Se o pelo tiver quase a mesma cor, usa a reserva: objeto da cor do pelo some na frente dele. */
const OBJETO: Partial<Record<Avatar['acessorio'], { cor: number; some: readonly Pelo[]; reserva: number }>> = {
  gravata: { cor: AZUL, some: ['azul', 'turquesa', 'roxo'], reserva: CORAL },
  capacete: { cor: 0xffbe12, some: ['amarelo'], reserva: 0xf4f2ee },
  bone: { cor: CORAL, some: QUENTES, reserva: AZUL }, fone: { cor: CORAL, some: QUENTES, reserva: AZUL }, lupa: { cor: CORAL, some: QUENTES, reserva: AZUL },
};
export const corDoObjeto = (a: Pick<Avatar, 'acessorio' | 'pelo'>): number => {
  const o = OBJETO[a.acessorio];
  return !o ? 0x17171b : o.some.includes(a.pelo) ? o.reserva : o.cor;
};
export const hexCss = (c: number) => '#' + c.toString(16).padStart(6, '0');
