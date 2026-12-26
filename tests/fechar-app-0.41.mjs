// Fechar o trama com oito agentes, já trabalhando ou acabando de abrir (0.41): ele sai sozinho e nenhum agente continua
// rodando sem ninguém ver. (Só um trama roda por vez: se ele ficasse preso ao fechar, também não abriria de novo.)
// Cada saída deixa um rastro: se o app ficar preso, o teste diz em que passo ele parou.
// Uso: npm run build && xvfb-run -a node tests/fechar-app-0.41.mjs [quantas vezes] [abrindo = só com agentes acabando de abrir]
import fs from 'node:fs'; import path from 'node:path';
import { abrirFrota } from './apoio/app-frota.mjs';
const vezes = Number(process.argv[2]) || 2, soAbrindo = process.argv[3] === 'abrindo', erros = [], tempos = [];

/** Anota, com a hora, cada passo da saída: os avisos do Electron e a ordem de fechar cada terminal. */
const rastrear = (app, arq) => app.evaluate(({ app: a }, f) => {
  const { appendFileSync } = process.getBuiltinModule('node:fs'), { Module } = process.getBuiltinModule('node:module'), t0 = Date.now();
  const nota = (t) => { try { appendFileSync(f, `${Date.now() - t0} ${t}\n`); } catch { /* sem rastro */ } };
  for (const ev of ['before-quit', 'window-all-closed', 'will-quit', 'quit']) { const l = a.rawListeners(ev); a.removeAllListeners(ev); l.forEach((fn, i) => a.on(ev, function passo(...x) { nota(`${ev} ${i} >`); try { return fn.apply(this, x); } finally { nota(`${ev} ${i} <`); } })); a.on(ev, () => nota(`${ev} fim`)); }
  process.on('exit', () => nota('exit'));
  const agente = Object.values(Module._cache).find((m) => /windowsPtyAgent\.js$/.test(m?.filename ?? ''))?.exports?.WindowsPtyAgent; if (!agente) return nota('sem terminais do Windows');
  let n = 0; const de = agente.prototype.kill; agente.prototype.kill = function kill() {
    const eu = this.__n ??= ++n, nativo = this.__nativo ??= this._ptyNative; this.__v = (this.__v ?? 0) + 1; nota(`terminal ${eu} (pid ${this._innerPid}, vez ${this.__v})${this._pendingPtyInfo ? ', programa ainda não nasceu' : ''} >`);
    this._ptyNative = Object.create(nativo, { kill: { value: (...x) => { nota(`terminal ${eu}: o Windows fecha >`); try { return nativo.kill(...x); } finally { nota(`terminal ${eu}: o Windows fecha <`); } } } });
    try { return de.call(this); } finally { nota(`terminal ${eu} <`); }
  };
}, arq);

for (let n = 1; n <= vezes; n++) {
  const a = await abrirFrota(), jaSai = soAbrindo || n % 2 === 0, arq = path.join(a.T, 'saida.txt'); // vez par: a pessoa começa as tarefas e fecha na mesma hora
  try {
    const abertos = await a.page.evaluate(async ([root, naHora]) => {
      const { frota } = window.trama;
      for (let i = 0; i < 8; i++) await frota.criar({ root, agente: i % 2 ? 'codex' : 'claude', pedido: `Tarefa ${i}\nesperar 60000` });
      if (naHora) return (await frota.lista()).map((t) => (t.viva ? 'aberto' : t.atividade));
      const fim = Date.now() + 25_000; let l = [];
      do { await new Promise((r) => { setTimeout(r, 200); }); l = await frota.lista(); } while (Date.now() < fim && l.some((t) => t.atividade !== 'trabalhando'));
      return l.map((t) => t.atividade);
    }, [a.proj, jaSai]);
    a.ok(abertos.length === 8 && abertos.every((x) => x === (jaSai ? 'aberto' : 'trabalhando')), `oito agentes: ${abertos}`);
    await rastrear(a.app, arq);
  } catch (e) { await a.falhou(e); }
  const ms = await a.sair(20_000); let rastro = ''; try { rastro = fs.readFileSync(arq, 'utf8'); } catch { /* nem começou */ }
  const duas = [...rastro.matchAll(/terminal (\d+) \(pid -?\d+, vez (\d+)\)/g)].filter((x) => +x[2] > 1).length; a.ok(!duas, `${duas} terminais receberam a ordem de fechar mais de uma vez`);
  tempos.push(ms); console.log(`vez ${n} (${jaSai ? 'acabaram de abrir' : 'trabalhando'}): fechou em ${ms} ms${duas ? `, ${duas} ordens repetidas` : ''}`);
  if (ms > 6000) console.log(`rastro da vez ${n}:\n${rastro}`);
  erros.push(...a.erros.map((x) => `vez ${n}: ${x.slice(0, 600)}`)); try { fs.rmSync(a.T, { recursive: true, force: true }); } catch { /* fica para o sistema apagar */ }
}
console.log(`de ${vezes} saídas, ${tempos.filter((x) => x > 6000).length} demoraram; a mais longa levou ${Math.max(...tempos)} ms`);
console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
