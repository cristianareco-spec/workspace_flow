// Medida temporária (saida-windows.yml): refaz o código sem o passo que fecha os programas pelo número.
const fs = require('fs'), f = 'electron/caminhos.cjs', de = 'fecharProgramas = ANTIGO ? fecharArvores : null'; let s = fs.readFileSync(f, 'utf8'); if (!s.includes(de)) throw new Error('o código mudou');
if (process.argv[2] === 'sem-arvore') { s = s.replace(de, 'fecharProgramas = null'); fs.writeFileSync(f, s); } console.log(process.argv[2], require('os').release());
