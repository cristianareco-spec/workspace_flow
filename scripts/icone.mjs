// Gera o ícone do app a partir do vetor da marca: "t." branco com ponto tinta no fundo coral.
//   node scripts/icone.mjs      -> build/icon.png (1024), build/icon.ico (16 a 256) e public/favicon.svg
// Nos tamanhos grandes a letra respira (proporção do ícone oficial). Até 48 px ela ocupa mais
// espaço (a do símbolo do kit), senão some na barra de tarefas.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');

const pequeno = readFileSync(raiz + 'public/brand/simbolo-coral.svg', 'utf8').trim();
// Medidas do ícone oficial (1080 px): a letra começa em x 280 e o ponto termina em x 799; de y 290 a 788.
const ESCALA = 1.3854, X = 136.7, Y = 369.5;
const grande = pequeno.replace(/translate\([^)]*\) scale\([^)]*\)/, `translate(${X} ${Y}) scale(${ESCALA})`);
if (grande === pequeno) throw new Error('O símbolo do kit mudou de formato: confira public/brand/simbolo-coral.svg.');

const b = await chromium.launch();
const foto = async (svg, px) => {
  const p = await b.newPage({ viewport: { width: px, height: px } });
  await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`);
  const f = await p.screenshot({ omitBackground: true });
  await p.close();
  return f;
};
const TAMANHOS = [16, 20, 24, 32, 40, 48, 64, 128, 256];
/** Formato clássico (BMP de 32 bits, de baixo para cima, com a máscara vazia): o que todo Windows e o instalador leem. */
const classico = async (png, px) => {
  const p = await b.newPage();
  const rgba = Buffer.from(await p.evaluate(async ([src, n]) => {
    const im = new Image(); im.src = src; await im.decode();
    const c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    return [...x.getImageData(0, 0, n, n).data];
  }, ['data:image/png;base64,' + png.toString('base64'), px]));
  await p.close();
  const mascara = Math.ceil(px / 32) * 4 * px;
  const out = Buffer.alloc(40 + px * px * 4 + mascara);
  out.writeUInt32LE(40, 0); out.writeInt32LE(px, 4); out.writeInt32LE(px * 2, 8); out.writeUInt16LE(1, 12); out.writeUInt16LE(32, 14); out.writeUInt32LE(px * px * 4 + mascara, 20);
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const de = (y * px + x) * 4, para = 40 + ((px - 1 - y) * px + x) * 4;
    out[para] = rgba[de + 2]; out[para + 1] = rgba[de + 1]; out[para + 2] = rgba[de]; out[para + 3] = rgba[de + 3];
  }
  return out;
};
const fotos = [];
for (const px of TAMANHOS) { const f = await foto(px <= 48 ? pequeno : grande, px); fotos.push(px < 256 ? await classico(f, px) : f); }
writeFileSync(raiz + 'build/icon.png', await foto(grande, 1024));
await b.close();

// .ico: cabeçalho, uma entrada por tamanho e as imagens em seguida.
const cab = Buffer.alloc(6 + 16 * fotos.length);
cab.writeUInt16LE(1, 2); cab.writeUInt16LE(fotos.length, 4);
let onde = cab.length;
fotos.forEach((f, i) => {
  const o = 6 + 16 * i, px = TAMANHOS[i];
  cab.writeUInt8(px % 256, o); cab.writeUInt8(px % 256, o + 1);
  cab.writeUInt16LE(1, o + 4); cab.writeUInt16LE(32, o + 6);
  cab.writeUInt32LE(f.length, o + 8); cab.writeUInt32LE(onde, o + 12);
  onde += f.length;
});
writeFileSync(raiz + 'build/icon.ico', Buffer.concat([cab, ...fotos]));
writeFileSync(raiz + 'public/favicon.svg', pequeno + '\n');
console.log('Ícone refeito:', TAMANHOS.join(', '), 'px');
