/**
 * O que a tela do APK Star guarda enquanto o trama está aberto: os APKs lidos nesta sessão, o que está na tela e os aparelhos.
 * Nada vai para o disco. Quem lê o arquivo e fala com o aparelho é o núcleo em Rust, pela ponte `desktop.star`.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { desktop } from '../../platform';
import { vozDoErro } from '../../data/voz';
import { APK_EXEMPLO, EXEMPLO } from './exemplo';
import { erroDeAparelho, erroDeLeitura, fraseCrua, nomeDoArquivo, porqueNaoServe } from './leitura';
import type { Aparelho, StarApk, TelaAoVivo } from './tipos';

export const star = desktop?.star;
/** No app a pessoa lê o APK dela. Na versão web só existe o exemplo. */
export const starReal = !!desktop;

const GUARDA = 8;
type Loja = {
  /** O leitor abriu? Nulo: ainda não respondeu. */ pronto: boolean | null; falhou: string;
  lidos: StarApk[]; aberto: StarApk | null; lendo: boolean; erro: string;
  /** Nulo: ainda não procurou. */ aparelhos: Aparelho[] | null; semAdb: boolean; procurando: boolean; erroAparelhos: string;
  telas: Record<string, TelaAoVivo[] | { erro: string }>;
};
export const useStar = create<Loja>(() => ({ pronto: starReal ? null : true, falhou: '', lidos: [], aberto: starReal ? null : APK_EXEMPLO, lendo: false, erro: '', aparelhos: null, semAdb: false, procurando: false, erroAparelhos: '', telas: {} }));
const { setState: por, getState: ver } = useStar;

/** O núcleo escreve frases sem maiúscula no começo. */
const comMaiuscula = (s: string) => s && s[0].toUpperCase() + s.slice(1);
const semPonte = 'O leitor de APK não veio nesta versão do app. Atualize o trama.';
/** A frase pronta: a do trama quando ele conhece o erro, ou a que veio, com a voz da marca. */
const dizer = (e: unknown, conhece: (m: string) => string) => { const m = fraseCrua(e); return conhece(m) || comMaiuscula(vozDoErro(m).texto); };
/** `chrome`: a tela vem de um Chrome deste computador, e não de um aparelho. */
export const fraseStar = (e: unknown, acao: string, chrome = false) => `Não deu para ${acao}. ${dizer(e, (m) => erroDeAparelho(m, chrome))}`;

export async function acordar() {
  if (!starReal) return;
  if (!star) { por({ pronto: false, falhou: semPonte }); return; }
  try { const r = await star.estado(); por({ pronto: r.pronto, falhou: r.pronto ? '' : dizer(r.erro, () => '') }); } catch (e) { por({ pronto: false, falhou: dizer(e, () => '') }); }
}

let vez = 0;
/** O mesmo arquivo lido de novo troca de lugar, e não vira dois. */
export const chaveApk = (a: StarApk) => `${a.info.sha256}:${a.arquivo}`;
async function ler(pede: () => Promise<StarApk | null>, nome = '') {
  const minha = ++vez; por({ lendo: true, erro: '' });
  try {
    const a = await pede(); if (!a) return;
    por((s) => ({ lidos: [a, ...s.lidos.filter((x) => chaveApk(x) !== chaveApk(a))].slice(0, GUARDA), ...(minha === vez ? { aberto: a } : {}) }));
  } catch (e) { if (minha === vez) por({ erro: `${nome ? `Não deu para ler “${nome}”. ` : ''}${dizer(e, erroDeLeitura)}` }); } finally { if (minha === vez) por({ lendo: false }); }
}
export const escolher = () => { if (star && !ver().lendo) return ler(() => star.escolherApk()); };
export function lerSolto(arquivos: File[]) {
  if (!star || !arquivos.length) return; const f = arquivos.find((x) => /\.apk$/i.test(x.name)) ?? arquivos[0], nao = porqueNaoServe(f.name);
  if (nao) { por({ erro: nao }); return; }
  return ler(async () => { const c = star.arquivoSolto(f); if (!c) throw new Error('O trama não achou este arquivo no computador. Use o botão de escolher.'); return star.lerApk(c); }, nomeDoArquivo(f.name));
}
export const abrirLido = (a: StarApk | null) => { vez++; por({ aberto: a, erro: '', lendo: false }); };
export const verExemplo = () => abrirLido(APK_EXEMPLO);
export const ehExemplo = (a: StarApk) => a.token === EXEMPLO;

let busca = 0;
/** Olha quem está ligado e, em cada um, que telas dá para editar. Não liga nem baixa nada: sem servidor do adb, diz que não tem. */
export async function procurarAparelhos() {
  if (!star || ver().pronto === false) return; const minha = ++busca; por({ procurando: true });
  try {
    const { lista, semAdb } = await star.aparelhos(); if (minha !== busca) return; por({ aparelhos: lista, semAdb, erroAparelhos: '' });
    const telas = Object.fromEntries(await Promise.all(lista.filter((a) => a.estado === 'device').map(async (a) => [a.serial, await star.telas(a.serial).catch((e) => ({ erro: fraseStar(e, 'ver as telas deste aparelho') }))] as const)));
    if (minha === busca) por({ telas });
  } catch (e) { if (minha === busca) por({ aparelhos: [], semAdb: false, erroAparelhos: fraseStar(e, 'procurar aparelhos') }); } finally { if (minha === busca) por({ procurando: false }); }
}
/** Procura ao abrir a tela e quando a pessoa volta para o trama: foi lá fora ligar o cabo. */
export function useAparelhos() {
  const pronto = useStar((s) => s.pronto);
  useEffect(() => { if (!star || !pronto) return; const ver = () => void procurarAparelhos(); ver(); window.addEventListener('focus', ver); return () => window.removeEventListener('focus', ver); }, [pronto]);
}
