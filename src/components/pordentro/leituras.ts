/**
 * As leituras de projeto (0.43), fora dos componentes: o quadro desmonta o que sai da vista, e o card e a tela grande mostram a
 * mesma leitura. Fica só na memória. Nada disto entra no arquivo do espaço: a fonte é o código, e ler de novo leva segundos.
 *
 * Ao vivo: quem mostra a pasta conta que o código mudou (`acompanhar`) e o mapa lê de novo sozinho, uma leitura por vez, com o
 * de antes na tela até o novo chegar. Só enquanto alguém olha, com descanso entre uma e outra, e nunca contra a vontade de quem parou.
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
  /** A leitura que está acontecendo, com que ponto do git ela compara, e se começou sozinha. */ lendo?: { desde?: string; sozinho?: true }; andou?: Andamento;
  /** O código mudou depois da leitura que está na tela. */ novo?: true;
  erro?: string; /** A última que não terminou (deu erro ou foi parada), e o ponto dela: essa não recomeça sozinha. */ parou?: { desde?: string };
};
export type Situacao = 'sem-pasta' | 'parada' | 'lendo' | 'pronta' | 'erro';
export const situacaoDe = (pasta: string | undefined, e: DaPasta | undefined): Situacao => (!pasta ? 'sem-pasta' : e?.lendo && !(e.lendo.sozinho && e.leitura) ? 'lendo' : e?.leitura ? 'pronta' : e?.erro ? 'erro' : 'parada');

/** Pastas que ninguém está olhando e continuam guardadas: voltar a elas é na hora. */
const GUARDA = 2;
/** Quando ler de novo sozinho, em ms: espera a mudança assentar, mas não para sempre; depois descansa conforme o tempo que a leitura levou. */
export const AO_VIVO = { ASSENTA: 900, TETO: 6000, DESCANSO: 2500, VEZES: 4, ERRO: 10000 } as const;
export type Relogio = { agora: () => number; /** Devolve como desmarcar. */ daqui: (ms: number, f: () => void) => () => void };
const DE_VERDADE: Relogio = { agora: () => performance.now(), daqui: (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t); } };
/** O que se sabe do código de uma pasta: o último sinal de mudança e o que a leitura da tela já tem. */
type Vivo = { sinal: string; lido?: string; falhou?: string; desde?: string; sozinho: boolean; /** A primeira e a última mudança que ainda não foram lidas. */ primeira?: number; ultima: number; /** Antes disto, descansa. */ livre: number; desmarca?: () => void };
const parada = (e: unknown) => /Leitura parada/.test(String((e as Error)?.message ?? e));

export function criarLeituras(ponte: Ponte, diz: (e: unknown) => string, relogio: Relogio = DE_VERDADE) {
  const st = createStore<Record<string, DaPasta>>(() => ({})), vez = new Map<string, number>(), olham = new Map<string, number>(), vivos = new Map<string, Vivo>();
  let ordem: string[] = [], ouvindo = false;
  const muda = (pasta: string, p: Partial<DaPasta>) => st.setState((s) => ({ [pasta]: { ...s[pasta], ...p } }));
  /** Esquece as mais velhas que ninguém está olhando. */
  const arruma = () => {
    const s = st.getState(); let n = 0;
    const fora = new Set(ordem.filter((p) => !olham.get(p) && !s[p]?.lendo && ++n > GUARDA));
    if (!fora.size) return;
    ordem = ordem.filter((p) => !fora.has(p));
    for (const p of fora) { desmarca(p); vivos.delete(p); }
    st.setState(Object.fromEntries(Object.entries(s).filter(([p]) => !fora.has(p))), true);
  };
  const desmarca = (pasta: string) => { const v = vivos.get(pasta); v?.desmarca?.(); if (v) v.desmarca = undefined; };
  /** Marca a próxima leitura sozinha, se houver o que ler, alguém olhando e ninguém tiver pedido para parar. */
  const marca = (pasta: string) => {
    desmarca(pasta);
    const v = vivos.get(pasta), e = st.getState()[pasta];
    if (!v?.sozinho || !e?.novo || e.lendo || !olham.get(pasta) || (e.parou && !e.erro) || (e.erro && v.falhou === v.sinal)) return;
    const quando = Math.max(v.livre, Math.min(v.ultima + AO_VIVO.ASSENTA, (v.primeira ?? v.ultima) + AO_VIVO.TETO));
    v.desmarca = relogio.daqui(Math.max(0, quando - relogio.agora()), () => { v.desmarca = undefined; void ler(pasta, v.desde, true); });
  };
  const usou = (pasta: string) => { ordem = [pasta, ...ordem.filter((p) => p !== pasta)]; };
  const escuta = () => {
    if (ouvindo) return;
    ouvindo = true;
    ponte.onSistema((pasta, p) => { const l = st.getState()[pasta]?.lendo; if (l && !l.sozinho) muda(pasta, { andou: p }); });
  };

  async function ler(pasta: string, desde?: string, sozinho = false) {
    const era = st.getState()[pasta];
    // Já está lendo isto. Se começou sozinha e agora a pessoa pediu, o andamento passa a aparecer.
    if (era?.lendo && era.lendo.desde === desde) { if (era.lendo.sozinho && !sozinho) muda(pasta, { lendo: { desde } }); return; }
    escuta(); usou(pasta); desmarca(pasta);
    const n = (vez.get(pasta) ?? 0) + 1, v = vivos.get(pasta), sinal = v?.sinal, comecou = relogio.agora(); vez.set(pasta, n);
    if (v) v.primeira = undefined;
    // Pediu outra comparação no meio da leitura: a de antes não serve mais.
    if (era?.lendo) void ponte.pararSistema(pasta).catch(() => undefined);
    muda(pasta, { lendo: sozinho ? { desde, sozinho } : { desde }, andou: undefined, parou: undefined, ...(sozinho ? {} : { erro: undefined }) });
    const descansa = (minimo: number) => { const w = vivos.get(pasta), agora = relogio.agora(); if (w) w.livre = agora + Math.max(minimo, (agora - comecou) * AO_VIVO.VEZES); return w; };
    try {
      const nova = await ponte.sistema(pasta, desde);
      if (vez.get(pasta) !== n) return;
      // Nada mudou no projeto: o mapa continua o mesmo objeto, e quem está no meio de um passo a passo não perde o lugar.
      const antes = st.getState()[pasta], igual = !!antes?.leitura && JSON.stringify(antes.leitura.sistema) === JSON.stringify(nova.sistema), w = descansa(AO_VIVO.DESCANSO);
      if (w) { w.lido = sinal; w.falhou = undefined; }
      muda(pasta, { leitura: igual ? { ...nova, sistema: antes!.leitura!.sistema } : nova, ix: igual ? antes!.ix : indice(nova.sistema), lendo: undefined, andou: undefined, erro: undefined, novo: w && w.sinal !== sinal ? true : undefined,
        // Veio sem a comparação pedida: a tela não pede de novo sozinha, ou ficaria pedindo para sempre.
        parou: desde && nova.git && nova.mudou?.desde !== desde ? { desde } : undefined });
    } catch (e) {
      if (vez.get(pasta) !== n) return;
      const w = descansa(AO_VIVO.ERRO); if (w) w.falhou = sinal;
      muda(pasta, { lendo: undefined, andou: undefined, parou: { desde }, erro: parada(e) ? undefined : diz(e) });
    }
    arruma(); marca(pasta);
  }

  return {
    st,
    /** Alguém está mostrando esta pasta. Devolve como avisar que parou de mostrar. */
    olhar(pasta: string) {
      olham.set(pasta, (olham.get(pasta) ?? 0) + 1); usou(pasta); marca(pasta);
      let solto = false;
      return () => { if (solto) return; solto = true; const n = olham.get(pasta)! - 1; if (n > 0) olham.set(pasta, n); else { olham.delete(pasta); desmarca(pasta); } arruma(); };
    },
    /**
     * O código desta pasta está neste ponto: `sinal` é um texto que troca a cada mudança. Quem mostra a pasta chama antes de ler e a cada
     * troca. `desde`: com que comparar. `sozinho`: ler de novo sem ninguém pedir; no modo leve é falso, e a tela só avisa que mudou.
     */
    acompanhar(pasta: string, sinal: string, { desde, sozinho }: { desde?: string; sozinho: boolean }) {
      const agora = relogio.agora(), v = vivos.get(pasta) ?? { sinal, sozinho, ultima: agora, livre: 0 };
      vivos.set(pasta, v); v.desde = desde; v.sozinho = sozinho;
      if (v.sinal !== sinal) { v.sinal = sinal; v.ultima = agora; v.primeira ??= agora; }
      if (st.getState()[pasta]?.leitura && !st.getState()[pasta]!.novo && v.lido !== sinal) muda(pasta, { novo: true });
      marca(pasta);
    },
    ler: (pasta: string, desde?: string) => ler(pasta, desde),
    parar(pasta: string) { if (st.getState()[pasta]?.lendo) void ponte.pararSistema(pasta).catch(() => undefined); },
  };
}
export type Leituras = ReturnType<typeof criarLeituras>;
