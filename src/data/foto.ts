/**
 * Foto de perfil (0.34): a imagem escolhida vira um quadrado de 128 px em JPEG, guardado neste
 * computador junto com a pessoa. Nada vai para a internet. Só aceita o formato que o próprio trama gera.
 */
export const FOTO_LADO = 128;
const MAX_ARQUIVO = 15 * 1024 * 1024;

/** A foto guardada é válida? (data URL JPEG em base64, pequena) */
export const fotoValida = (s: unknown): s is string => typeof s === 'string' && s.length < 120_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s);

/** Lê a imagem, corta no centro e reduz. Lança erro com texto para a pessoa. */
export async function fotoDePerfil(arq: File): Promise<string> {
  if (!/^image\/(png|jpe?g|webp|gif|bmp)$/.test(arq.type)) throw new Error('Escolha uma imagem (PNG, JPG ou WebP).');
  if (arq.size > MAX_ARQUIVO) throw new Error('Imagem grande demais (até 15 MB).');
  const img = await createImageBitmap(arq);
  const lado = Math.min(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = c.height = FOTO_LADO;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, FOTO_LADO, FOTO_LADO);
  img.close();
  const url = c.toDataURL('image/jpeg', 0.86);
  if (!fotoValida(url)) throw new Error('Não deu para usar esta imagem.');
  return url;
}
