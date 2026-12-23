/**
 * As leituras de projeto (0.43), fora dos componentes: o quadro desmonta o que sai da vista, e o card e a tela grande mostram a
 * mesma leitura. Fica só na memória. Nada disto entra no arquivo do espaço: a fonte é o código, e ler de novo leva segundos.
 */
import { createStore } from 'zustand/vanilla';
import { indice, type Andamento, type Indice, type Leitura } from '../../data/porDentro.ts';

export type Ponte = {
  sistema: (pasta: string, antes?: string) => Promise<Leitura>;
  pararSistema: (pasta: string) => Promise<unknown>;
  onSistema: (cb: (pasta: string, p: Andamento) => void) => unknown;
};
export type DaPasta = {
  leitura?: Leitura; ix?: Indice;
  /** A leitura que está acontecendo, e com que ponto do git ela compara. */ lendo?: { desde?: string }; andou?: Andamento;
  erro?: string; /** A última que não terminou (deu erro ou foi parada), e o ponto dela: essa não recomeça sozinha. */ parou?: { desde?: string };
};
export type Situacao = 'sem-pasta' | 'parada' | 'lendo' | 'pronta' | 'erro';
export const situacaoDe = (pasta: string | undefined, e: DaPasta | undefined): Situacao => (!pasta ? 'sem-pasta' : e?.lendo ? 'lendo' : e?.leitura ? 'pronta' : e?.erro ? 'erro' : 'parada');

/** Pastas que ninguém está olhando e continuam guardadas: voltar a elas é na hora. */
const GUARDA = 2;
const parada = (e: unknown) => /Leitura parada/.test(String((e as Error)?.message ?? e));

export function criarLeituras(ponte: Ponte, diz: (e: unknown) => string) {
  const st = createStore<Record<string, DaPasta>>(() => ({})), vez = new Map<string, number>(), olham = new Map<string, number>();
  let ordem: string[] = [], ouvindo = false;
  const muda = (pasta: string, p: Partial<DaPasta>) => st.setState((s) => ({ [pasta]: { ...s[pasta], ...p } }));
  /** Esquece as mais velhas que ninguém está olhando. */
  const arruma = () => {
    const s = st.getState(); let n = 0;
    const fora = new Set(ordem.filter((p) => !olham.get(p) && !s[p]?.lendo && ++n > GUARDA));
    if (!fora.size) return;
    ordem = ordem.filter((p) => !fora.has(p));
    st.setState(Object.fromEntries(Object.entries(s).filter(([p]) => !fora.has(p))), true);
  };
  const usou = (pasta: string) => { ordem = [pasta, ...ordem.filter((p) => p !== pasta)]; };
  const escuta = () => {
    if (ouvindo) return;
    ouvindo = true;
    ponte.onSistema((pasta, p) => { if (st.getState()[pasta]?.lendo) muda(pasta, { andou: p }); });
  };

  return {
    st,
    /** Alguém está mostrando esta pasta. Devolve como avisar que parou de mostrar. */
    olhar(pasta: string) {
      olham.set(pasta, (olham.get(pasta) ?? 0) + 1); usou(pasta);
      let solto = false;
      return () => { if (solto) return; solto = true; const n = olham.get(pasta)! - 1; if (n > 0) olham.set(pasta, n); else olham.delete(pasta); arruma(); };
    },
    async ler(pasta: string, desde?: string) {
      const era = st.getState()[pasta];
      if (era?.lendo && era.lendo.desde === desde) return;
      escuta(); usou(pasta);
      const n = (vez.get(pasta) ?? 0) + 1; vez.set(pasta, n);
      // Pediu outra comparação no meio da leitura: a de antes não serve mais.
      if (era?.lendo) void ponte.pararSistema(pasta).catch(() => undefined);
      muda(pasta, { lendo: { desde }, andou: undefined, erro: undefined, parou: undefined });
      try {
        const nova = await ponte.sistema(pasta, desde);
        if (vez.get(pasta) !== n) return;
        // Nada mudou no projeto: o mapa continua o mesmo objeto, e quem está no meio de um passo a passo não perde o lugar.
        const antes = st.getState()[pasta], igual = !!antes?.leitura && JSON.stringify(antes.leitura.sistema) === JSON.stringify(nova.sistema);
        muda(pasta, { leitura: igual ? { ...nova, sistema: antes!.leitura!.sistema } : nova, ix: igual ? antes!.ix : indice(nova.sistema), lendo: undefined, andou: undefined });
      } catch (e) {
        if (vez.get(pasta) !== n) return;
        muda(pasta, { lendo: undefined, andou: undefined, parou: { desde }, erro: parada(e) ? undefined : diz(e) });
      }
      arruma();
    },
    parar(pasta: string) { if (st.getState()[pasta]?.lendo) void ponte.pararSistema(pasta).catch(() => undefined); },
  };
}
export type Leituras = ReturnType<typeof criarLeituras>;
