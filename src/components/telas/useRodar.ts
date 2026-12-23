/**
 * O projeto está no ar? (0.42) O Editor de telas mostra a página de verdade, então o servidor do projeto precisa estar
 * rodando. Quem roda é o mesmo terminal do botão "Rodar", numa janela atrás desta: aqui só se descobre o endereço.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { desktop, type RunCmd } from '../../platform';
import { useAbertos } from '../../data/frotaAbertos';
import { enderecoDe, enderecoLocal } from '../../data/telas/gente';
import { fraseDoErro } from '../../data/voz';
import { enderecoExemplo } from './sessoes';

export type Rodando = {
  fase: 'vendo' | 'parado' | 'falta' | 'sem-comando' | 'subindo' | 'falhou' | 'no-ar'; url: string; cmd: RunCmd | null; erro: string;
  /** Já havia alguém nesta porta quando o editor abriu: pode ser outro projeto. */ achado: boolean; /** O servidor estava no ar e parou de responder. */ caiu: boolean;
};
export async function responde(url: string): Promise<boolean> {
  const c = new AbortController(), t = window.setTimeout(() => c.abort(), 2500);
  try { await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: c.signal }); return true; } catch { return false; } finally { window.clearTimeout(t); }
}
const terminalDe = (root: string) => useAbertos.getState().janelas.find((j) => j.c.k === 'card' && j.c.d.kind === 'terminal' && j.c.d.preset === 'rodar' && j.c.d.root === root)?.id ?? '';

export function useRodar(janela: string, root: string, de: string, ultimo: string, lembrar: (url: string) => void) {
  const demo = !desktop?.proj, [r, setR] = useState<Rodando>(() => ({ fase: demo ? 'no-ar' : 'vendo', url: demo ? enderecoExemplo() : '', cmd: null, erro: '', achado: false, caiu: false }));
  const por = useCallback((x: Partial<Rodando>) => setR((a) => ({ ...a, ...x })), []), saida = useRef(''), term = useRef(''), livre = useRef(true), guarda = useRef(lembrar); guarda.current = lembrar;
  const noAr = useCallback((url: string, achado = false) => { guarda.current(url); por({ fase: 'no-ar', url, achado, caiu: false, erro: '' }); }, [por]);

  /** Olha de novo do começo: o endereço de antes, o terminal que já roda, e a porta de sempre. */
  const ver = useCallback(async () => {
    if (!desktop?.proj) return; por({ fase: 'vendo', erro: '' });
    // o endereço guardado só vale se for deste computador: a janela nunca reabre numa página de fora
    const antes = enderecoLocal(ultimo); if (antes && await responde(antes)) { noAr(antes); return; }
    let cmd: RunCmd | null = null; try { cmd = await desktop.proj.run(root); } catch (e) { por({ fase: 'sem-comando', erro: fraseDoErro(e, 'abrir o projeto') }); return; }
    const t = terminalDe(root);
    if (t) {
      const s = await desktop.term.attach(t).catch(() => null); term.current = t; saida.current = s?.buffer ?? '';
      const u = enderecoDe(saida.current, cmd?.porta); if (s?.running && u && await responde(u)) { por({ cmd }); noAr(u); return; }
      if (s?.running && !s.failed) { livre.current = false; por({ cmd, fase: 'subindo' }); return; }
    }
    if (!cmd) { por({ cmd, fase: 'sem-comando' }); return; }
    const u = `http://localhost:${cmd.porta}/`; livre.current = cmd.checks?.portaLivre !== false;
    if (cmd.porta && !livre.current && await responde(u)) { por({ cmd }); noAr(u, true); return; }
    por({ cmd, fase: cmd.falta ? 'falta' : 'parado' });
    // o endereço de antes só interessa na abertura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, por, noAr]);
  useEffect(() => { void ver(); }, [ver]);

  /** Sobe o projeto no terminal dele. A janela do terminal fica atrás desta. */
  const rodar = useCallback(async (usar?: 'npm' | 'instalar') => {
    if (!desktop?.term || !desktop.proj) return; const cmd = r.cmd ?? await desktop.proj.run(root).catch(() => null), st = useAbertos.getState(); if (!cmd) { por({ fase: 'sem-comando' }); return; }
    // a porta é de outro programa: o terminal de antes não roda por cima dele. Um novo tenta do zero, e o projeto pode escolher outra porta
    const ocupada = !!cmd.porta && await responde(`http://localhost:${cmd.porta}/`); let t = terminalDe(root); if (t && ocupada) { void desktop.term.stop(t); st.fechar(t); t = ''; }
    livre.current = !ocupada; saida.current = ''; const feito = usar === 'npm' && cmd.alternativa ? { ...cmd, ...cmd.alternativa } : cmd;
    if (t) { st.mudarCard(t, { auto: true, ...(usar ? { usar } : {}) }); term.current = t; }
    else { term.current = st.janela({ k: 'card', de, d: { kind: 'terminal', title: feito.comando, preset: 'rodar', root, auto: true, ...(usar ? { usar } : {}) } }); st.frente(janela); }
    por({ cmd, fase: 'subindo', erro: '', achado: false, caiu: false });
  }, [r.cmd, root, de, janela, por]);

  // subindo: o terminal conta o endereço; se ele não conta, vale a porta de sempre depois que alguém atende nela
  // falhou: continua de olho, porque a pessoa pode consertar e rodar ali mesmo, no terminal
  useEffect(() => {
    const subindo = r.fase === 'subindo'; if ((!subindo && r.fase !== 'falhou') || !desktop?.term) return; let vale = true, fora = 0, atendeu = false; const t = () => term.current; if (!subindo) saida.current = '';
    const off = [desktop.term.onData((id, d) => { if (id === t()) saida.current = (saida.current + d).slice(-60_000); }), desktop.term.onFail?.((id, f) => { if (id === t() && f && subindo) por({ fase: 'falhou' }); }), desktop.term.onExit((id) => { if (id === t() && subindo) por({ fase: 'falhou' }); }), desktop.term.onServer?.((id, up) => { if (id === t()) atendeu = up; })];
    const olha = async () => {
      const u = enderecoDe(saida.current, r.cmd?.porta) || (subindo && atendeu && livre.current && ++fora > 5 && r.cmd?.porta ? `http://localhost:${r.cmd.porta}/` : '');
      if (u && await responde(u)) { if (vale) noAr(u); return; } if (vale) relogio = window.setTimeout(() => void olha(), 700);
    };
    let relogio = window.setTimeout(() => void olha(), 500);
    // a pessoa fechou o terminal: não há mais o que esperar
    const some = useAbertos.subscribe((s) => { if (t() && !s.janelas.some((j) => j.id === t())) por({ fase: 'parado' }); });
    return () => { vale = false; window.clearTimeout(relogio); some(); for (const f of off) f?.(); };
  }, [r.fase, r.cmd, noAr, por]);

  // no ar: avisa quando ele para, e volta sozinho quando responde de novo
  useEffect(() => {
    if (r.fase !== 'no-ar' || demo) return; let vale = true, falhas = 0;
    const t = window.setInterval(async () => { if (document.hidden) return; const ok = await responde(r.url); if (!vale) return; falhas = ok ? 0 : falhas + 1; if (falhas > 1) por({ caiu: true }); else if (ok) setR((a) => (a.caiu ? { ...a, caiu: false } : a)); }, 4000);
    return () => { vale = false; window.clearInterval(t); };
  }, [r.fase, r.url, demo, por]);

  const verTerminal = useCallback(() => { const t = terminalDe(root); if (t) useAbertos.getState().frente(t); }, [root]);
  return { ...r, rodar, ver, usar: noAr, verTerminal, temTerminal: !!useAbertos((s) => s.janelas.some((j) => j.c.k === 'card' && j.c.d.kind === 'terminal' && j.c.d.preset === 'rodar' && j.c.d.root === root)) };
}
