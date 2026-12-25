/**
 * As marcas de teste (MARCA-NOME-1234) que dá para ler nos arquivos de umas pastas. Serve dentro do Electron e fora dele.
 * `presos`: os arquivos que outro programa segura e ninguém lê agora. No Windows, os cookies de um navegador aberto são assim:
 * quem usa isto precisa dizer o que ficou preso, senão "não achei nada" passa sem ter olhado.
 */
const fs = require('node:fs'), path = require('node:path');
module.exports = (pastas) => {
  const marcas = new Set(), presos = new Set();
  const anda = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const x = path.join(d, f.name); if (f.isDirectory()) { anda(x); continue; } if (!f.isFile()) continue;
      let b; try { b = fs.readFileSync(x).toString('latin1'); } catch (e) { if (e.code !== 'ENOENT') presos.add(f.name); continue; }
      for (const y of `${b} ${b.replaceAll('\0', '')}`.matchAll(/MARCA-([A-Z]+)-\d{4}/g)) marcas.add(y[1]);
    }
  };
  for (const d of pastas) if (fs.existsSync(d)) anda(d);
  return { marcas: [...marcas].sort(), presos: [...presos].sort() };
};
