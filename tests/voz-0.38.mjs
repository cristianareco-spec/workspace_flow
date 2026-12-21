// 0.38: voz da marca (kit complementar). O tradutor de erros diz o que aconteceu e o próximo passo,
// sem texto técnico; e o código não usa nenhuma frase do "como evitamos" do kit.
// Uso: node tests/voz-0.38.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { EVITAR, VOZ, fraseDoErro, pareceTecnico, pontoFinal, vozDoErro } from '../src/data/voz.ts';
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

// Tradutor de erros
const casos = [
  [new Error("Error invoking remote method 'proj:list': Error: ENOENT: no such file or directory, scandir 'C:/x'"), 'abrir a pasta', 'Não deu para abrir a pasta. Não achei o arquivo ou a pasta. Ela pode ter mudado de lugar.'],
  [new TypeError('Failed to fetch'), 'salvar', 'Não deu para salvar. Confira sua conexão e tente de novo.'],
  [new Error('connect ECONNREFUSED 127.0.0.1:5678'), undefined, 'Confira sua conexão e tente de novo.'],
  [new Error('Request failed with status code 503'), 'conectar ao n8n', 'Não deu para conectar ao n8n. O serviço não respondeu agora. Tente de novo em instantes.'],
  [new Error('EACCES: permission denied, open'), undefined, 'O computador não deixou o trama abrir isso. Confira as permissões da pasta.'],
  [new Error('401 Unauthorized'), undefined, 'A conta ou a chave foi recusada. Confira em Ajustes.'],
  [new Error("Cannot read properties of undefined (reading 'x')"), undefined, 'Algo saiu do lugar. Tente de novo em instantes.'],
  [new Error('Cancelado.'), undefined, 'Cancelado.'],
  [new Error('O Codex não está instalado. Instale em Ajustes'), undefined, 'O Codex não está instalado. Instale em Ajustes.'],
];
for (const [e, acao, esperado] of casos) { const r = fraseDoErro(e, acao); ok(r === esperado, `erro "${String(e.message).slice(0, 40)}": veio "${r}"`); }
ok(vozDoErro(new Error('Failed to fetch')).tecnico === 'Failed to fetch', 'o detalhe técnico fica guardado para o suporte');
ok(pareceTecnico('TypeError: x is not a function') && !pareceTecnico('Não achei a pasta.'), 'detecta texto técnico');
ok(pontoFinal('Pronto!') === 'Pronto.' && pontoFinal('Salvo') === 'Salvo.' && pontoFinal('Quer mesmo?') === 'Quer mesmo?' && pontoFinal('Tramando…') === 'Tramando…', 'ponto final no lugar da exclamação');
ok(/^Excluir “Sprint 12”\? Essa ação não pode ser desfeita\.$/.test(VOZ.excluir('Sprint 12')), 'frase de exclusão do kit');

// O código não usa frases do "como evitamos"
const arquivos = [];
const andar = (d) => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) andar(p); else if (/\.(tsx?|cjs)$/.test(f)) arquivos.push(p); } };
andar('src'); andar('electron');
for (const f of arquivos) {
  if (f.endsWith(path.join('data', 'voz.ts'))) continue;
  const s = readFileSync(f, 'utf8');
  for (const re of EVITAR) { const m = re.exec(s); if (m) ok(false, `${f}: "${m[0]}" está na lista do que o kit evita`); }
  // Exclamação no fim de texto mostrado em aviso
  for (const m of s.matchAll(/notify\(\s*(['"`])([^'"`]*?)!\1/g)) ok(false, `${f}: aviso com exclamação: "${m[2].slice(0, 50)}!"`);
}
console.log(falhas ? `voz: ${falhas} falha(s)` : `voz: sem erros (${arquivos.length} arquivos varridos)`);
process.exit(falhas ? 1 : 0);
