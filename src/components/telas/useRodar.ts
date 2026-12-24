/**
 * O projeto está no ar? (0.42) O Editor de telas mostra a página de verdade, então o servidor do projeto precisa estar
 * rodando. Quem roda é o mesmo terminal do botão "Rodar", numa janela atrás desta: aqui só se descobre o endereço.
 *
 * Dois lugares perguntam isto ao mesmo tempo (0.43): a janela do Editor de telas e a faixa da aba Telas. Cada um tem o seu
 * estado, e os dois se avisam: quando um vê o projeto no ar, o outro olha de novo. O endereço em que o projeto atendeu
 * fica guardado num lugar só, por projeto (`trama.telas.endereco`).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { desktop, type RunCmd } from '../../platform';
import { useAbertos } from '../../data/frotaAbertos';
import { enderecoDe, enderecoLocal, TERMINAL_FALHOU, ultimaRodada } from '../../data/telas/gente';
import { fraseDoErro } from '../../data/voz';
import { ENDERECO, enderecoGuardado, guardar } from './guardado';
import { enderecoExemplo } from './sessoes';

export type Rodando = {
  fase: 'vendo' | 'parado' | 'falta' | 'sem-comando' | 'subindo' | 'falhou' | 'no-ar'; url: string; cmd: RunCmd | null; erro: string;
  /** Já havia alguém neste endereço quando o trama olhou, e não é o terminal deste projeto: pode ser outro projeto. */ achado: boolean; /** O servidor estava no ar e parou de responder. */ caiu: boolean;
  /** O endereço de sempre deste projeto está com outro projeto, rodado aqui no trama. */ deOutro: string;
};
export async function responde(url: string): Promise<boolean> {
  const c = new AbortController(), t = window.setTimeout(() => c.abort(), 2500);
  try { await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: c.signal }); return true; } catch { return false; } finally { window.clearTimeout(t); }
}
const terminalDe = (root: string) => useAbertos.getState().janelas.find((j) => j.c.k === 'card' && j.c.d.kind === 'terminal' && j.c.d.preset === 'rodar' && j.c.d.root === root)?.id ?? '';
const portaDe = (url: string) => { try { const u = new URL(url); return u.port || (u.protocol === 'https:' ? '443' : '80'); } catch { return ''; } };
/**
 * Outro projeto, rodado aqui no trama, contou este mesmo endereço no terminal dele? Duas pastas podem usar a mesma porta, e
 * só uma está no ar. De um servidor rodado fora do trama não dá para saber o dono: esse caso fica marcado como `achado`.
 */
export async function deOutroProjeto(root: string, url: string): Promise<boolean> {
  const porta = portaDe(url); if (!porta || !desktop?.term) return false;
  for (const j of useAbertos.getState().janelas) {
    if (j.c.k !== 'card' || j.c.d.kind !== 'terminal' || j.c.d.preset !== 'rodar' || !j.c.d.root || j.c.d.root === root) continue;
    const s = await desktop.term.attach(j.id).catch(() => null); if (!s?.running || (s as { server?: boolean }).server === false) continue;
    if (portaDe(enderecoDe(ultimaRodada(s.buffer ?? '', j.c.d.title))) === porta) return true; // o título da janela é o comando
  }
  return false;
}
/** Um lugar avisa o outro (a janela do editor e a faixa da aba Telas): este projeto entrou no ar. */
const NO_AR = 'trama:projeto-no-ar';
export const origemDe = (url: string) => { try { return new URL(url).origin; } catch { return ''; } };
/**
 * A conferência forte é a do Editor de telas: com a página aberta, ele lê de que pasta veio o código dela (`deQuem`). O que
 * ele descobre vale para os dois lugares: provado que é outro projeto, a aba Telas para de fotografar esse endereço.
 * A prova vale enquanto o endereço responder, até a pessoa mandar rodar, ou até ela pedir para olhar de novo.
 */
const DE_OUTRO = new Map<string, string>(), DONO = 'trama:projeto-dono';
const vetado = (root: string, url: string) => !!url && DE_OUTRO.get(root) === origemDe(url);
export function provado(root: string, url: string, dono: 'este' | 'outro' | '') {
  const origem = origemDe(url); if (!origem || !dono) return;
  if (dono === 'outro') DE_OUTRO.set(root, origem); else if (DE_OUTRO.get(root) === origem) DE_OUTRO.delete(root);
  window.dispatchEvent(new CustomEvent(DONO, { detail: { root, origem, dono } }));
}
/** Ouve o que o Editor de telas prova sobre quem responde num endereço. Devolve como parar de ouvir. */
export function aoProvar(f: (d: { root: string; origem: string; dono: 'este' | 'outro' }) => void): () => void {
  const ouve = (e: Event) => f((e as CustomEvent).detail); window.addEventListener(DONO, ouve); return () => window.removeEventListener(DONO, ouve);
}
/** O endereço que estava com outro projeto ficou livre, ou já não se sabe de quem é? Aí vale olhar de novo. */
export async function liberou(root: string, url: string): Promise<boolean> {
  if (!(await responde(url))) { if (vetado(root, url)) DE_OUTRO.delete(root); return true; }
  return !vetado(root, url) && !(await deOutroProjeto(root, url));
}

export function useRodar(janela: string, root: string, de: string, ultimo: string, lembrar: (url: string) => void) {
  const demo = !desktop?.proj, [r, setR] = useState<Rodando>(() => ({ fase: demo ? 'no-ar' : 'vendo', url: demo ? enderecoExemplo() : '', cmd: null, erro: '', achado: false, caiu: false, deOutro: '' }));
  const por = useCallback((x: Partial<Rodando>) => setR((a) => ({ ...a, ...x })), []), saida = useRef(''), term = useRef(''), livre = useRef(true), guarda = useRef(lembrar); guarda.current = lembrar;
  const atual = useRef(r); atual.current = r;
  /** Quem é este lugar, para não responder ao próprio aviso. */
  const eu = useRef<object>({});
  /** O último endereço em que este projeto atendeu, contado pelo terminal dele. Serve para acordar sozinho quando ele volta. */
  const jaAtendeu = useRef('');
  /** O terminal do projeto disse que a porta dele já atende (visto ao abrir): na espera, vale a porta de sempre. */
  const subiu = useRef(false);
  // o endereço só é guardado quando se sabe que é deste projeto: o que foi só achado no ar pode ser de outro, e amanhã seria tomado por certo
  const noAr = useCallback((url: string, achado = false) => {
    if (!achado) { guarda.current(url); const o = origemDe(url); if (o) guardar(ENDERECO, root, `${o}/`); jaAtendeu.current = url; }
    por({ fase: 'no-ar', url, achado, caiu: false, erro: '', deOutro: '' });
    window.dispatchEvent(new CustomEvent(NO_AR, { detail: { root, quem: eu.current } }));
  }, [por, root]);

  /** Olha de novo do começo: o endereço de antes, o terminal que já roda, e a porta de sempre. */
  const vez = useRef(0);
  const ver = useCallback(async (quieto = false) => {
    // `quieto`: uma olhada de rotina (o outro lugar avisou, ou o relógio da faixa). A tela não pisca "procurando" à toa
    if (!desktop?.proj) return; const eu = ++vez.current, vale = () => eu === vez.current; if (!quieto) por({ fase: 'vendo', erro: '', deOutro: '' });
    // o terminal deste projeto, se já existe: com ele de pé, quem responde no endereço guardado é este projeto
    const t = terminalDe(root); term.current = t;
    const s = t ? await desktop.term.attach(t).catch(() => null) as ({ buffer?: string; running?: boolean; failed?: boolean; server?: boolean } | null) : null; if (!vale()) return;
    const nosso = !!s?.running && !s.failed && s.server !== false; let outro = '';
    // o endereço de antes: o desta janela e o que o trama guardou para o projeto. Só vale o que é deste computador: a janela nunca reabre numa página de fora
    for (const antes of new Set([enderecoLocal(ultimo), enderecoLocal(enderecoGuardado(root))])) {
      if (!antes) continue; if (!(await responde(antes))) { if (vetado(root, antes)) DE_OUTRO.delete(root); continue; } if (!vale()) return;
      if (vetado(root, antes) || await deOutroProjeto(root, antes)) { outro = antes; continue; } if (!vale()) return;
      noAr(antes, !nosso); return;
    }
    let cmd: RunCmd | null = null; try { cmd = await desktop.proj.run(root); } catch (e) { if (vale()) por({ fase: 'sem-comando', erro: fraseDoErro(e, 'abrir o projeto'), deOutro: outro }); return; } if (!vale()) return;
    const daPorta = cmd?.porta ? `http://localhost:${cmd.porta}/` : '';
    if (t && s) {
      // só a última rodada do comando: o endereço de uma rodada antiga do mesmo terminal pode ser de outra porta
      saida.current = ultimaRodada(s.buffer ?? '', cmd?.comando);
      const u = enderecoDe(saida.current, cmd?.porta); if (u) jaAtendeu.current = u;
      if (s.running && u && !vetado(root, u) && await responde(u)) { if (vale()) { por({ cmd }); noAr(u); } return; }
      // o terminal diz que a porta do projeto atende, mas a saída dele não conta o endereço (um servidor que só escreve
      // "ouvindo na porta 3000", ou o histórico do terminal foi apagado): vale a porta de sempre
      const dele = nosso && s.server === true && !!daPorta && !vetado(root, daPorta) && !(await deOutroProjeto(root, daPorta));
      if (dele && await responde(daPorta)) { if (vale()) { por({ cmd }); noAr(daPorta); } return; } if (!vale()) return;
      // `server === false`: o servidor subiu neste terminal e depois parou (a porta fechou). Não há o que esperar: é rodar de novo
      if (nosso) { livre.current = dele; subiu.current = dele; por({ cmd, fase: 'subindo', erro: '', deOutro: '' }); return; }
    }
    if (!cmd) { por({ cmd, fase: 'sem-comando', deOutro: outro }); return; }
    livre.current = cmd.checks?.portaLivre !== false;
    if (daPorta && !livre.current && await responde(daPorta)) {
      if (!vale()) return;
      if (vetado(root, daPorta) || await deOutroProjeto(root, daPorta)) outro = daPorta; else { if (vale()) { por({ cmd }); noAr(daPorta, true); } return; }
    }
    if (vale()) por({ cmd, fase: cmd.falta ? 'falta' : 'parado', erro: '', deOutro: outro });
    // o endereço de antes desta janela só interessa na abertura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, por, noAr]);
  useEffect(() => { void ver(); }, [ver]);
  // o outro lugar (a janela do editor, ou a faixa da aba Telas) viu o projeto no ar: este olha de novo
  useEffect(() => {
    if (demo) return;
    const ouve = (e: Event) => { const d = (e as CustomEvent).detail as { root: string; quem: object }, a = atual.current; if (d.root === root && d.quem !== eu.current && (a.fase !== 'no-ar' || a.caiu)) void ver(true); };
    // o Editor de telas provou de quem é a página. Deste projeto: o endereço fica guardado, e some o "já estava rodando".
    // De outro: a aba Telas para (a janela do editor continua mostrando, com o aviso dela)
    const dono = (e: Event) => {
      const d = (e as CustomEvent).detail as { root: string; origem: string; dono: 'este' | 'outro' }, a = atual.current; if (d.root !== root || a.fase !== 'no-ar' || origemDe(a.url) !== d.origem) return;
      if (d.dono === 'este') { if (a.achado) { guardar(ENDERECO, root, `${d.origem}/`); por({ achado: false }); } } else if (!janela) { vez.current++; por({ fase: 'parado', deOutro: a.url, achado: false, caiu: false }); }
    };
    window.addEventListener(NO_AR, ouve); window.addEventListener(DONO, dono); return () => { window.removeEventListener(NO_AR, ouve); window.removeEventListener(DONO, dono); };
  }, [demo, root, janela, ver, por]);

  /** Sobe o projeto no terminal dele. A janela do terminal fica atrás desta. */
  const ocupado = useRef(false);
  const rodar = useCallback(async (usar?: 'npm' | 'instalar') => {
    if (!desktop?.term || !desktop.proj || ocupado.current) return; ocupado.current = true; // um clique por vez: dois terminais brigariam pela mesma porta
    try {
      const cmd = r.cmd ?? await desktop.proj.run(root).catch(() => null), st = useAbertos.getState(); if (!cmd) { por({ fase: 'sem-comando' }); return; }
      DE_OUTRO.delete(root); let t = terminalDe(root);
      // o terminal do projeto já está com o servidor de pé (outra janela do trama rodou, ou a pessoa rodou ali à mão): é só
      // olhar de novo. Fechar esse terminal derrubaria o projeto que está funcionando. O terminal conta com atraso que o
      // servidor caiu: com a porta fechada, não há o que olhar, e o projeto roda
      const ocupada = !!cmd.porta && await responde(`http://localhost:${cmd.porta}/`);
      if (t && !usar && (ocupada || !cmd.porta)) { const s = await desktop.term.attach(t).catch(() => null) as ({ running?: boolean; failed?: boolean; server?: boolean } | null); if (s?.running && !s.failed && s.server === true) { await ver(); return; } }
      // a porta é de outro programa: o terminal de antes não roda por cima dele. Um novo tenta do zero, e o projeto pode escolher outra porta
      if (t && ocupada) { void desktop.term.stop(t); st.fechar(t); t = ''; }
      vez.current++; // uma olhada que ainda estava a caminho não desfaz o "subindo"
      livre.current = !ocupada; subiu.current = false; saida.current = ''; const feito = usar === 'npm' && cmd.alternativa ? { ...cmd, ...cmd.alternativa } : cmd;
      if (t) { st.mudarCard(t, { auto: true, ...(usar ? { usar } : {}) }); term.current = t; }
      // sem janela do editor para ficar na frente (a vista Telas), o terminal abre no fundo: não tampa os cartões, e "Ver o terminal" mostra
      else { term.current = st.janela({ k: 'card', de, d: { kind: 'terminal', title: feito.comando, preset: 'rodar', root, auto: true, ...(usar ? { usar } : {}) } }, undefined, !janela); st.frente(janela); }
      por({ cmd, fase: 'subindo', erro: '', achado: false, caiu: false, deOutro: '' });
    } finally { ocupado.current = false; }
  }, [r.cmd, root, de, janela, por, ver]);

  // subindo: o terminal conta o endereço; se ele não conta, vale a porta de sempre depois que alguém atende nela
  // falhou: continua de olho, porque a pessoa pode consertar e rodar ali mesmo, no terminal
  // parado com o terminal aberto (o servidor caiu, ou a pessoa parou com Ctrl+C): também. Vale o endereço que o terminal
  // contar de novo, ou o de antes, quando a porta dele voltar a atender
  useEffect(() => {
    const subindo = r.fase === 'subindo', parado = r.fase === 'parado' && !!term.current;
    if ((!subindo && !parado && r.fase !== 'falhou') || !desktop?.term) return; let vale = true, fora = 0, quieto = 0, atendeu = subindo && subiu.current; const t = () => term.current; if (!subindo) saida.current = '';
    const off = [desktop.term.onData((id, d) => { if (id === t()) saida.current = (saida.current + d).slice(-60_000); }), desktop.term.onFail?.((id, f) => { if (id === t() && f && subindo) por({ fase: 'falhou' }); }), desktop.term.onExit((id) => { if (id === t() && subindo) por({ fase: 'falhou' }); }),
      // a porta fechou no meio da espera: o servidor caiu (ou já tinha caído quando a janela abriu). Não há o que esperar: é rodar de novo
      desktop.term.onServer?.((id, up) => { if (id !== t()) return; atendeu = up; if (!up && subindo) { jaAtendeu.current = enderecoDe(ultimaRodada(saida.current, r.cmd?.comando), r.cmd?.porta) || jaAtendeu.current; por({ fase: 'parado' }); } })];
    // o terminal não chegou nem a começar o comando: o motivo está escrito nele
    const naoComecou = (e: Event) => { if ((e as CustomEvent).detail === t() && subindo) por({ fase: 'falhou' }); }; window.addEventListener(TERMINAL_FALHOU, naoComecou);
    const olha = async () => {
      const daSaida = enderecoDe(ultimaRodada(saida.current, r.cmd?.comando), r.cmd?.porta), daPorta = r.cmd?.porta ? `http://localhost:${r.cmd.porta}/` : '';
      const u = daSaida || (subindo && atendeu && livre.current && ++fora > 5 ? daPorta : '')
        // o terminal não contou nada de novo: o servidor não chegou a cair, estava só lento. Vale o endereço em que ele já atendeu
        || (subindo && ++quieto > 6 ? enderecoLocal(jaAtendeu.current) : '') || (parado && atendeu ? enderecoLocal(jaAtendeu.current) : '');
      if (u && await responde(u) && (u === daSaida || !(await deOutroProjeto(root, u)))) { if (vale) noAr(u); return; } if (vale && t()) relogio = window.setTimeout(() => void olha(), 700);
    };
    let relogio = window.setTimeout(() => void olha(), 500);
    // a pessoa fechou o terminal: não há mais o que esperar
    const some = useAbertos.subscribe((s) => { if (t() && !s.janelas.some((j) => j.id === t())) { term.current = ''; por({ fase: 'parado' }); } });
    return () => { vale = false; window.clearTimeout(relogio); some(); window.removeEventListener(TERMINAL_FALHOU, naoComecou); for (const f of off) f?.(); };
  }, [r.fase, r.cmd, root, noAr, por]);

  // no ar: avisa quando ele para, e volta sozinho quando responde de novo. Se o terminal contar um endereço novo (o projeto
  // subiu de novo em outra porta), é para lá que se vai
  useEffect(() => {
    if (r.fase !== 'no-ar' || demo) return; let vale = true, falhas = 0;
    const t = window.setInterval(async () => {
      if (document.hidden) return; const ok = await responde(r.url); if (!vale) return; falhas = ok ? 0 : falhas + 1;
      if (ok) { setR((a) => (a.caiu ? { ...a, caiu: false } : a)); return; }
      const jan = terminalDe(root), s = jan ? await desktop?.term.attach(jan).catch(() => null) : null, novo = s?.running ? enderecoDe(ultimaRodada(s.buffer ?? '', r.cmd?.comando), r.cmd?.porta) : '';
      if (novo && portaDe(novo) !== portaDe(r.url) && await responde(novo)) { if (vale) noAr(novo); return; }
      if (vale && falhas > 1) por({ caiu: true });
    }, 4000);
    return () => { vale = false; window.clearInterval(t); };
  }, [r.fase, r.url, r.cmd, root, demo, por, noAr]);

  const verTerminal = useCallback(() => { const t = terminalDe(root); if (t) useAbertos.getState().frente(t); }, [root]);
  /** A pessoa pediu para olhar de novo: a prova de antes não vale mais. */
  const olhar = useCallback(() => { DE_OUTRO.delete(root); void ver(); }, [root, ver]);
  return { ...r, rodar, ver, olhar, usar: noAr, verTerminal, temTerminal: !!useAbertos((s) => s.janelas.some((j) => j.c.k === 'card' && j.c.d.kind === 'terminal' && j.c.d.preset === 'rodar' && j.c.d.root === root)) };
}
