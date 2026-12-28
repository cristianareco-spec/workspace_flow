/**
 * O apk-star de verdade no lugar da ponte do app (APK Star): abre o programa em Rust, conversa por JSON em linhas e
 * mostra a mesma parte de `desktop.star` que a edição ao vivo usa (ligarTela, enviarTela, desligarTela, aoAviso).
 * O programa vem de STAR_BIN ou de star/target/debug/apk-star. Aqui nada é compilado.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
export const PROGRAMA = process.env.STAR_BIN || path.join(RAIZ, 'star/target/debug', process.platform === 'win32' ? 'apk-star.exe' : 'apk-star');
export const temPrograma = () => fs.existsSync(PROGRAMA);

export function abrirStar() {
  const p = spawn(PROGRAMA, ['--stdio'], { stdio: ['pipe', 'pipe', 'pipe'] }), espera = new Map(), ouvintes = new Set(), abertas = new Set(); let n = 0, resto = '', fim = false, erro = '';
  const avisar = (a) => { for (const f of [...ouvintes]) f(a); };
  const fechou = (sessao) => { if (abertas.delete(sessao)) avisar({ tipo: 'fechou', sessao }); };
  p.stderr.on('data', (d) => { erro += d; }); p.stdin.on('error', () => {}); p.stdout.setEncoding('utf8');
  p.stdout.on('data', (d) => {
    const l = (resto + d).split('\n'); resto = l.pop();
    for (const x of l) {
      if (!x) continue; const o = JSON.parse(x);
      if (o.aviso === 'cdp.evento') avisar({ tipo: 'cdp', sessao: o.dados.sessao, metodo: o.dados.metodo, params: o.dados.params }); else if (o.aviso === 'cdp.fechou') fechou(o.dados.sessao);
      else { const e = espera.get(o.id); espera.delete(o.id); if (o.ok) e?.sim(o.resultado); else e?.nao(Object.assign(new Error(o.erro.mensagem), o.erro)); }
    }
  });
  const acabou = new Promise((r) => { p.on('exit', (codigo, sinal) => { fim = true; for (const e of espera.values()) e.nao(new Error('O apk-star parou.')); espera.clear(); for (const s of [...abertas]) fechou(s); r({ codigo, sinal }); }); });
  const pedir = (metodo, params = {}) => new Promise((sim, nao) => { if (fim) { nao(new Error('O apk-star parou.')); return; } const id = ++n; espera.set(id, { sim, nao }); p.stdin.write(`${JSON.stringify({ id, metodo, params })}\n`); });
  return {
    pedir, acabou, erro: () => erro, /** O programa cai no meio do trabalho. */ matar: () => { p.kill('SIGKILL'); return acabou; }, /** O programa sai como sai no app: a entrada fecha. */ sair: () => { p.stdin.end(); return acabou; },
    /** `qual`: um pedaço do endereço, quando há mais de uma página aberta. */
    ligarTela: async ({ porta }, qual = '') => { const alvo = (await pedir('cdp.alvos', { porta })).find((a) => a.tipo === 'page' && a.ws && a.url.includes(qual)); if (!alvo) throw new Error('Nenhuma tela aberta nesta porta.'); const { sessao } = await pedir('cdp.ligar', { ws: alvo.ws, url: alvo.url }); abertas.add(sessao); return { sessao, url: alvo.url, titulo: alvo.titulo }; },
    enviarTela: (sessao, metodo, params = {}) => pedir('cdp.enviar', { sessao, metodo, params }), desligarTela: async (sessao) => { await pedir('cdp.desligar', { sessao }); },
    aoAviso: (f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; },
  };
}
