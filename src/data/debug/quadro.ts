/** As telas do Debug no quadro: um cartão por tela, perto de quem leva até ela, e os fios por onde a passada andou. */
import type { DadosFio } from '../frotaTeia.ts';
import { pesoDaRegiao } from '../mapear.ts';
import { montarTelas, type FioTela, type NoTela, type XY } from '../telasProjeto.ts';
import type { TelaPronta } from './saude.ts';
import type { Peso } from './tipos.ts';

export type NoDebug = NoTela<TelaPronta & { id: string }>;
export type FioDebug = Omit<FioTela, 'data'> & { data: DadosFio };
/** Por dentro da tela a pessoa vai de uma para outra. O menu está em todas: ele não vira fio, senão tudo liga com tudo. */
const DE_DENTRO = new Set(['conteudo', 'formulario', 'janela', 'abas']);
const NAO_ABRE = new Set(['nao-abriu', 'nao-existe', 'servidor', 'erro-http', 'demorou']);
/** O caminho até esta tela está arrebentado: quem toca no link não chega em lugar nenhum. */
export const fioRompido = (t: TelaPronta) => t.estado === 'vista' && t.achados.some((a) => a.peso === 'quebra' && NAO_ABRE.has(a.regra));

/**
 * A ordem no mapa: a primeira tela, as que ela abre, as que essas abrem, sempre na ordem dos links. A passada olha mais de uma
 * tela por vez, e qual acaba primeiro muda a cada passada: se o lugar viesse daí, o mapa se embaralhava toda vez.
 */
function emOrdem(telas: TelaPronta[]): TelaPronta[] {
  const ha = new Map(telas.map((t) => [t.chave, t])), pronta = new Set<TelaPronta>();
  // a primeira puxa as outras. A tela em que nenhum link chega mais entra no fim, com as que ela abre
  for (const t of telas) {
    const vez = [t]; for (const x of vez) { if (pronta.has(x)) continue; pronta.add(x); vez.push(...[...x.leva].sort((a, b) => pesoDaRegiao(a.regiao) - pesoDaRegiao(b.regiao)).flatMap((l) => ha.get(l.para) ?? [])); }
  }
  return [...pronta];
}

/** O cartão só se refaz quando a tela dele muda: a mesma tela leva sempre a mesma ficha. */
const fichas = new WeakMap<TelaPronta, TelaPronta & { id: string }>(), ficha = (t: TelaPronta) => { let f = fichas.get(t); if (!f) fichas.set(t, f = { ...t, id: t.chave }); return f; };
export function montarDebug(telas: TelaPronta[], { alturas, movidos }: { alturas: Map<string, number>; movidos?: Record<string, XY> }): { nos: NoDebug[]; fios: FioDebug[] } {
  const ha = new Map(telas.map((t) => [t.chave, t])), chegam = new Map<string, number>();
  for (const t of telas) for (const l of t.leva) chegam.set(l.para, (chegam.get(l.para) ?? 0) + 1);
  const vistas = telas.filter((t) => t.estado === 'vista').length, comum = (c: string) => vistas > 4 && (chegam.get(c) ?? 0) > vistas / 2, filhas = new Map<string, string[]>(), menu = new Set<string>();
  for (const t of telas) if (t.de && ha.has(t.de)) filhas.set(t.de, [...(filhas.get(t.de) ?? []), t.chave]);
  const l = emOrdem(telas).map((t) => {
    const dentro = t.leva.filter((x) => DE_DENTRO.has(x.regiao) && !comum(x.para) && ha.has(x.para)).slice(0, 6).map((x) => x.para);
    for (const x of t.leva) if (!DE_DENTRO.has(x.regiao) || comum(x.para)) menu.add(`${t.chave}>${x.para}`);
    return { ...t, id: t.chave, leva: [...new Set([...(filhas.get(t.chave) ?? []), ...dentro])].map((para) => ({ para, nome: '', regiao: '' })) };
  });
  const { nos, fios } = montarTelas(l, { alturas, movidos });
  // o cartão recebe a tela como ela é: o `leva` acima só serve para desenhar os fios
  return {
    nos: nos.map((x) => ({ ...x, data: { ...x.data, t: ficha(ha.get(x.id)!) } })),
    fios: fios.map((f): FioDebug => { const alvo = ha.get(f.target)!; return { ...f, data: alvo.estado === 'vendo' ? { jeito: 'corre', vivo: true } : fioRompido(alvo) ? { jeito: 'erro', tarefa: alvo.chave } : { ...f.data, ...(menu.has(f.id) ? { longe: true } : {}) } }; }),
  };
}

/** Onde cada problema aparece na foto, com o número que ele tem na lista. `ate`: a foto pequena só mostra o começo da página. */
export type Marca = { n: number; id: string; peso: Peso; titulo: string; /** Em partes da foto, de 0 a 100. */ x: number; y: number; w: number; h: number };
export function marcasDe(t: TelaPronta, ate?: number): Marca[] {
  const p = t.prova, larg = p?.fw ?? p?.olhar?.larg ?? 1280, alt = ate ?? p?.fh ?? 800, parte = (v: number, de: number) => Math.round((v / de) * 1000) / 10;
  return t.achados.flatMap((a, i) => a.itens.flatMap((x) => (x.onde && x.onde.y < alt - 4 && x.onde.x < larg ? [{ n: i + 1, id: a.id, peso: a.peso, titulo: a.titulo, x: parte(Math.max(0, x.onde.x), larg), y: parte(Math.max(0, x.onde.y), alt), w: parte(Math.min(x.onde.w, larg - Math.max(0, x.onde.x)), larg), h: parte(Math.min(x.onde.h, alt - x.onde.y), alt) }] : [])));
}
