/** Anda com a passada: abre a próxima tela enquanto houver janela livre, e entrega cada estado novo a quem mostra. */
import { abriu, caiuNaEntrada, chegou, parar, proxima, recusou, refez, type Passada, type Proxima } from './passada.ts';
import type { Prova } from './tipos.ts';

type Visitar = (url: string, primeira: boolean) => Promise<Prova>;
type Jeito = {
  /** Quantas janelas ao mesmo tempo. */ vias: number; /** Descanso entre uma tela e outra (ms): o sistema de verdade não pode sentir a visita. */ pausa?: number;
  /** A pessoa ainda quer? */ vale: () => boolean; agora?: () => number; /** O motivo, na voz do trama. */ porque: (e: unknown) => string;
};
const descansa = (ms: number) => new Promise((r) => { setTimeout(r, ms); });
/** O próprio motor encerrou (o app está fechando, ou o sistema mudou): insistir marcaria cada tela da fila com um erro que não é dela. */
const encerrou = (e: unknown) => /A visita parou/.test(String((e as Error)?.message ?? e));

/** A passada inteira. Quem chama decide onde guardar: `poe` recebe cada passo, com a prova que acabou de chegar. */
export function andar(visitar: Visitar, comeco: Passada, j: Jeito, poe: (p: Passada, veio?: Prova) => void): Promise<Passada> {
  let p = comeco, abertas = 0; const agora = j.agora ?? Date.now, muda = (n: Passada, veio?: Prova) => { if (n === p) return; p = n; poe(p, veio); };
  return new Promise((fim) => {
    const uma = async (x: Proxima) => {
      try { const prova = await visitar(x.url, x.primeira); if (j.vale()) muda(chegou(p, x, prova, agora()), prova); }
      catch (e) { if (j.vale()) muda(encerrou(e) ? parar(p, agora()) : recusou(p, x, j.porque(e), agora())); }
      if (j.pausa && j.vale() && !p.fim) await descansa(j.pausa);
    };
    const puxa = () => {
      while (j.vale() && abertas < j.vias) { const x = proxima(p); if (!x) break; muda(abriu(p, x)); abertas++; void uma(x).finally(() => { abertas--; puxa(); }); }
      if (!abertas) fim(p);
    };
    puxa();
  });
}

/** Só estas telas, de novo. `antesDe` roda antes de cada uma, com a prova velha ainda no lugar. Devolve `entrar` quando a entrada da pessoa acabou. */
export async function conferirDeNovo(visitar: Visitar, passada: () => Passada, chaves: string[], j: Jeito, ouve: { antesDe: (chave: string) => Promise<void> | void; poe: (p: Passada, chave: string, veio: Prova) => void; falhou: (chave: string, porque: string) => void }): Promise<'' | 'entrar' | 'parou'> {
  const fila = [...chaves]; let fim: '' | 'entrar' | 'parou' = '';
  const via = async () => {
    for (let c = fila.shift(); c !== undefined && !fim && j.vale(); c = fila.shift()) {
      const t = passada().telas.find((x) => x.chave === c); if (!t) continue;
      try {
        await ouve.antesDe(c); const prova = await visitar(t.url, false); if (!j.vale() || fim) return;
        if (!passada().deFora && caiuNaEntrada(prova, t.url)) { fim = 'entrar'; return; }
        ouve.poe(refez(passada(), c, prova), c, prova);
      } catch (e) { if (!j.vale()) return; if (encerrou(e)) { fim = 'parou'; return; } ouve.falhou(c, j.porque(e)); }
      if (j.pausa && fila.length) await descansa(j.pausa);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(j.vias, chaves.length)) }, via)); return fim;
}
