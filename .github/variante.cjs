// Medida temporária (saida-windows.yml): refaz o código com outro jeito de fechar os programas de cada terminal.
const fs = require('fs'), f = 'electron/caminhos.cjs', de = "spawnSync(process.execPath, [path.join(__dirname, 'terminal-fim.cjs'), ...pids.map(String)], {"; let s = fs.readFileSync(f, 'utf8'); if (!s.includes(de)) throw new Error('o código mudou');
if (process.argv[2] === 'arvore') { s = s.replace(de, "spawnSync('taskkill', [...pids.flatMap((x) => ['/PID', String(x)]), '/T', '/F'], {"); fs.writeFileSync(f, s); } console.log(process.argv[2], require('os').release());
