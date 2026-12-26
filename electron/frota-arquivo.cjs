/**
 * Frota (0.41): a lista de tarefas no disco (frota.json).
 *
 * O arquivo diz onde está o trabalho de cada agente: se ele estraga (o computador desligou no meio da gravação), as
 * tarefas somem do quadro. Por isso a gravação vai inteira para o disco antes de trocar de lugar, a anterior fica
 * guardada em frota.json.antes, e um arquivo ilegível nunca é jogado fora.
 */
const fs = require('./disco.cjs');
const path = require('node:path');

const texto = (x) => typeof x === 'string', cheio = (x) => texto(x) && x.length > 0;
/**
 * Uma tarefa que dá para usar, com o que não é essencial arrumado; ou null. O agente pode ser um que este trama não conhece
 * (de uma versão mais nova): a tarefa fica no quadro, e quem tenta continuar com ele recebe a explicação.
 */
function tarefaBoa(t) {
  if (!t || typeof t !== 'object' || !/^[a-f0-9]{8}$/.test(t.id) || !['agente', 'root', 'copia', 'ramo', 'base'].every((k) => cheio(t[k]))) return null;
  const n = { ...t };
  for (const k of ['passos', 'arquivos', 'liberados', 'misturados', 'conflito', 'escritos', 'porLer']) if (k in n && !Array.isArray(n[k])) delete n[k];
  if (n.passos) n.passos = n.passos.filter((p) => p && typeof p === 'object');
  if (n.escritos) n.escritos = n.escritos.filter(cheio);
  if (n.arquivos) n.arquivos = n.arquivos.filter((a) => cheio(a?.arquivo));
  for (const k of ['titulo', 'pedido', 'projeto', 'prefixo', 'pasta', 'elo']) if (!texto(n[k])) n[k] = k === 'pasta' ? '.trama' : k === 'titulo' ? 'Tarefa sem nome' : '';
  for (const k of ['criada', 'desde', 'turnos']) if (!Number.isFinite(n[k])) n[k] = 0;
  const m = n.mudou ?? {}; n.mudou = { arquivos: Number(m.arquivos) || 0, mais: Number(m.mais) || 0, menos: Number(m.menos) || 0 };
  if (n.juntada && !cheio(n.juntada.commit)) delete n.juntada;
  if (n.misturados) n.misturados = n.misturados.filter((m) => cheio(m?.arquivo) && texto(m.meu));
  if (n.sobrou && !(texto(n.sobrou.motivo) && Array.isArray(n.sobrou.guardados))) delete n.sobrou;
  if (!cheio(n.atividade)) n.atividade = 'saiu';
  return n;
}
const abrir = (f) => { try { const l = JSON.parse(fs.readFileSync(f, 'utf8')); return Array.isArray(l) ? l : null; } catch { return null; } };

/** Lê as tarefas. `estragado` = nome do arquivo que não deu para ler inteiro (ele fica guardado ao lado). */
function ler(arq) {
  const existe = fs.existsSync(arq), l = abrir(arq), boas = new Map();
  // a gravação nova já está inteira quando o arquivo falta (a troca parou no meio); a anterior cobre o resto
  const usar = l ?? (existe ? null : abrir(arq + '.novo')) ?? abrir(arq + '.antes');
  let ruim = existe && !l;
  for (const x of usar ?? []) { const t = tarefaBoa(x); if (t) boas.set(t.id, t); else if (cheio(x?.id)) ruim = true; }
  const guardado = `${arq}.estragado-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}`;
  if (ruim) try { fs.copyFileSync(arq, guardado); } catch { /* sem permissão no disco: segue */ }
  return { tarefas: [...boas.values()], estragado: ruim ? path.basename(guardado) : '' };
}
/** No Windows, o antivírus segura um arquivo recém-escrito por um instante: espera e tenta de novo. */
function trocar(de, para) {
  for (let i = 0; ; i++) try { fs.renameSync(de, para); return; } catch (e) { if (i === 10 || !/^(?:EPERM|EACCES|EBUSY)$/.test(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); }
}
/** Grava inteiro, força a ida ao disco e só então troca. A gravação anterior continua guardada. */
function gravar(arq, tarefas) {
  fs.mkdirSync(path.dirname(arq), { recursive: true });
  const novo = arq + '.novo', fd = fs.openSync(novo, 'w');
  try { fs.writeFileSync(fd, JSON.stringify(tarefas, null, 1)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  if (fs.existsSync(arq)) trocar(arq, arq + '.antes');
  trocar(novo, arq);
}
module.exports = { ler, gravar, tarefaBoa };
