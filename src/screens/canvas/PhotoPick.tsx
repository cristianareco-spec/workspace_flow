/** Botão para escolher uma foto do computador (fundo de cartaz e de cena). A foto é reduzida e guardada no app. */
import { useRef } from 'react';
import { storeFile } from '../../platform';

/** Reduz a foto para no máximo 1600 px no lado maior (JPEG), para o quadro continuar leve. */
async function shrink(f: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b ?? f), 'image/jpeg', 0.86));
  } catch { return f; }
}

export function PhotoPick({ value, onChange, label = 'Foto de fundo' }: { value?: string; onChange: (url: string | undefined) => void; label?: string }) {
  const inp = useRef<HTMLInputElement>(null);
  return (
    <span className="photo-pick">
      <input ref={inp} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = '';
        if (!f) return;
        onChange(await storeFile(await shrink(f), f.name.replace(/\.[^.]+$/, '') + '.jpg'));
      }} />
      <button type="button" className="sp-chip" onClick={() => inp.current?.click()}>{value ? 'Trocar foto' : label}…</button>
      {value && <button type="button" className="sp-chip" onClick={() => onChange(undefined)}>Tirar foto</button>}
    </span>
  );
}
