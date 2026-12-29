/** Aperta bytes e junta arquivos num .zip, com o que o navegador e o Node já trazem (0.48). Puro, sem biblioteca. */
type Bytes = Uint8Array<ArrayBuffer>;
const passar = async (b: Uint8Array, s: CompressionStream | DecompressionStream): Promise<Bytes> => new Uint8Array(await new Response(new Blob([b as Bytes]).stream().pipeThrough(s as unknown as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).arrayBuffer());
/** Formato zlib: o mesmo FlateDecode do PDF. */
export const apertar = (b: Uint8Array) => passar(b, new CompressionStream('deflate'));
export const abrir = (b: Uint8Array) => passar(b, new DecompressionStream('deflate'));
export const deBase64 = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export function paraBase64(b: Uint8Array): string { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }
export function juntar(partes: Uint8Array[]): Bytes { const o = new Uint8Array(partes.reduce((s, p) => s + p.length, 0)); let i = 0; for (const p of partes) { o.set(p, i); i += p.length; } return o; }

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0; });
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** .zip com os arquivos na ordem dada (no Office, [Content_Types].xml vem primeiro). */
export async function zip(arquivos: [string, string | Uint8Array][], em = new Date()): Promise<Bytes> {
  const enc = new TextEncoder(), partes: Uint8Array[] = [], indice: Uint8Array[] = []; let pos = 0;
  const hora = (em.getHours() << 11) | (em.getMinutes() << 5) | (em.getSeconds() >> 1), dia = ((Math.max(1980, em.getFullYear()) - 1980) << 9) | ((em.getMonth() + 1) << 5) | em.getDate();
  const cab = (tam: number, campos: [number, number, number][]) => { const b = new Uint8Array(tam), v = new DataView(b.buffer); for (const [o, n, x] of campos) if (n === 4) v.setUint32(o, x, true); else v.setUint16(o, x, true); return b; };
  for (const [nome, corpo] of arquivos) {
    const n = enc.encode(nome), cru = typeof corpo === 'string' ? enc.encode(corpo) : corpo, z = await passar(cru, new CompressionStream('deflate-raw')), guarda = z.length < cru.length, dado = guarda ? z : cru;
    const meio: [number, number][] = [[2, 20], [2, 0x0800], [2, guarda ? 8 : 0], [2, hora], [2, dia], [4, crc(cru)], [4, dado.length], [4, cru.length], [2, n.length], [2, 0]];
    const lista = (de: number) => { let o = de; return meio.map(([t, x]): [number, number, number] => { const c: [number, number, number] = [o, t, x]; o += t; return c; }); };
    const local = cab(30, [[0, 4, 0x04034b50], ...lista(4)]); partes.push(local, n, dado);
    indice.push(cab(46, [[0, 4, 0x02014b50], [4, 2, 20], ...lista(6), [42, 4, pos]]), n); pos += local.length + n.length + dado.length;
  }
  const tam = indice.reduce((s, b) => s + b.length, 0);
  return juntar([...partes, ...indice, cab(22, [[0, 4, 0x06054b50], [8, 2, arquivos.length], [10, 2, arquivos.length], [12, 4, tam], [16, 4, pos]])]);
}
