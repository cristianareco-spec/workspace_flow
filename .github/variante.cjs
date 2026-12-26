// Medida temporária (saida-windows.yml): refaz o código sem o conserto da saída, ou com ele em outra ordem.
const fs = require('fs'), f = 'electron/caminhos.cjs', solta = /  try \{ a\?\.outSocket\?\.destroy\(\); \} catch \{ \/\* já soltou \*\/ \}\r?\n/, fim = /  if \(pid > 0\) try \{ process\.kill\(pid\); \} catch \{ \/\* já fechou \*\/ \}\r?\n/;
let s = fs.readFileSync(f, 'utf8'); const linha = s.match(solta)?.[0], de = process.argv[2]; if (!linha || !fim.test(s)) throw new Error('o código mudou');
if (de !== 'agora') s = s.replace(solta, ''); if (de === 'depois') s = s.replace(fim, (x) => x + linha); fs.writeFileSync(f, s); console.log(de, s.slice(s.indexOf('function encerrarTerminal'), s.indexOf('module.exports')));
