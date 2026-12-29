/**
 * Medir e quebrar texto sem tela (0.48): larguras do Inter, a fonte do app, letra por letra, em milésimos do tamanho.
 * É o que deixa a jornada igual no quadro, no PDF, no PowerPoint e nos testes. Tirada do arquivo da fonte (@fontsource-variable/inter), sem kerning.
 */
export type Peso = 400 | 600 | 700;
const LETRAS = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~¡¢£¤¥¦§¨©ª«¬®¯°±²³´µ¶·¸¹º»¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħĨĩĪīĬĭĮįİıĲĳĴĵĶķĸĹĺĻļĽľĿŀŁłŃńŅņŇňŊŋŌōŎŏŐőŒœŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŦŧŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽžſ–—‘’“”„•…‹›↑↓−€™';
/** Duas casas em base 36 por letra, na ordem de LETRAS. */
const LARGURAS: Record<Peso, string> = {
  400: '7t80cyhlhurahw8ca5a5dxie80cs80a0hjbbgyh6hyghh8fqh7h8808eieieiee7quj6i6kak2gpgekqkn7hfviofpp3kxl9hrl9hwhuhykoj6rdiyivhha5a0a5d3co8zfmh0fvh0g7aah1gf6q6qf96qocgfgoh0h0ageo93gffmmqf6fmfcbu99buie80fvgzk5fa7ifsgfpecmg7ieiidacoiecace8zgagr807g8gdeg7manjoie7j6j6j6j6j6j6rmkagpgpgpgp7h7h7h7hkfkxl9l9l9l9l9iel9kokokokoivhoh4fmfmfmfmfmfmphfvg7g7g7g76q6q6q6qg7gfgogogogogoiegogfgfgfgffmh0fmj6fmj6fmj6fmkafvkafvkafvkafvk2jqkfh0gpg7gpg7gpg7gpg7gpg7kqh1kqh1kqh1kqh1kngflkgf7h6q7h6q7h6q7h6q7h6qnbdgfv6qiof9elfp6qfp6qfp9gfn9zgj6qkxgfkxgfkxgfkxgfl9gol9gol9gorxrshwaghwaghwaghueohueohueohueohy93hyaghy93kogfkogfkogfkogfkogfkogfrdmqivfmivhhfchhfchhfc8qdwrs7979c8c8bpfno0aoaon6n6ieijgz',
  600: '708xejhwi2rwif92adadf0ip8vcx8vajicbrhbhoiih0hsg0hshs8v95ipipipf3rrk8ibkhk2gtgcktkq7pg4jjfppml3ldhxlhi4i2ickgk8sck0jti4adajadddd19rfyhcg7hcgfathdh07a7aft7ap0h0gxhchcb1f99th0gbnbftgcfqcn9zcnip8xg7hhktfn8sfsh0pecshmipigckcqipcmcv9rh2go8v9890djhmn3o6p7f3k8k8k8k8k8k8s5khgtgtgtgt7p7p7p7pkvl3ldldldldldipldkgkgkgkgjtiahwfyfyfyfyfyfypdg7gfgfgfgf7a7a7a7agih0gxgxgxgxgxipgxh0h0h0h0gchcgck8fyk8fyk8fykhg7khg7khg7khg7k2kjkvhcgtgfgtgfgtgfgtgfgtgfkthdkthdkthdkthdkqh0m5h07p7a7p7a7p7a7p7a7p7ansejg47ajjftfqfp7afp7afpahfxbngq7al3h0l3h0l3h0l3h0ldgxldgxldgxs6rki4b1i4b1i4b1i2f9i2f9i2f9i2f9ic9ticbnic9tkgh0kgh0kgh0kgh0kgh0kgh0scnbjtgcjti4fqi4fqi4fq9adwrs8686e3dxdcdzqkbkbkohohipivhi',
  700: '6l9efci1i7s8io9fahahfjiv9ad09aasiqbzhihyishai1g6i3i19a9jivivivfks8kriekkk2gvgbkukr7tg8jzfppwl6lfi0lli9i7ijkckrsukikbigahasahdjd8a5g5higchigkb2hkhb7j7jg47jpdhbh1hihibbfka6hbgonmg4gqfxd1acd1iv9egchrl6fu9ffshbpecwiciviec7crivcsd4a5hggn9aa499dmicniohpkfkkrkrkrkrkrkrsekkgvgvgvgv7t7t7t7tl4l6lflflflflfivlfkckckckckbili9g5g5g5g5g5g5pagcgkgkgkgk7j7j7j7jgnhbh1h1h1h1h1ivh1hbhbhbhbgqhigqkrg5krg5krg5kkgckkgckkgckkgck2kyl4higvgkgvgkgvgkgvgkgvgkkuhkkuhkkuhkkuhkkrhbmfhb7t7j7t7j7t7j7t7j7t7jo1f2g87jjzg4gafp7jfp7jfpazg2chgt7jl6hbl6hbl6hbl6hblfh1lfh1lfh1sargi9bbi9bbi9bbi7fki7fki7fki7fkija6ijc9ija6kchbkchbkchbkchbkchbkchbsunmkbgqkbigfxigfxigfx9ldwrs8n8nf0ese6d6rubzbzp5p5ivj1hs',
};
const TABELA = Object.fromEntries(([400, 600, 700] as Peso[]).map((p) => {
  const m = new Map<string, number>(); [...LETRAS].forEach((c, i) => m.set(c, parseInt(LARGURAS[p].slice(i * 2, i * 2 + 2), 36))); return [p, m];
})) as Record<Peso, Map<string, number>>;
const LARGA = /[\u1100-\u11ff\u2190-\u2bff\u2e80-\ud7ff\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]|[\u{1f000}-\u{3ffff}]/u, SOLTA = /\p{M}|\p{Cf}|\p{Variation_Selector}/u;

/** Largura do texto em pixels. Letra fora da tabela conta por cima: melhor sobrar que cortar. */
export function largura(texto: string, tam: number, peso: Peso = 400): number {
  const t = TABELA[peso]; let s = 0;
  for (const c of texto) s += t.get(c) ?? (SOLTA.test(c) ? 0 : LARGA.test(c) ? 1250 : 760);
  return (s * tam) / 1000;
}

function linhasEm(palavras: string[], max: number, tam: number, peso: Peso): string[] {
  const out: string[] = []; let at = '';
  for (const p of palavras) {
    const junto = at ? `${at} ${p}` : p;
    if (largura(junto, tam, peso) <= max) { at = junto; continue; }
    if (at) out.push(at);
    at = p;
    // palavra que não cabe sozinha: parte onde der
    while (largura(at, tam, peso) > max) {
      let k = ''; for (const c of at) { if (k && largura(k + c, tam, peso) > max) break; k += c; }
      if (k.length >= at.length) break;
      out.push(k); at = at.slice(k.length);
    }
  }
  if (at) out.push(at);
  return out;
}

/** Quebra em linhas que cabem em `max`. Com `igualar`, as linhas saem parecidas entre si, sem palavra sozinha no fim. */
export function quebrar(texto: string, max: number, tam: number, peso: Peso = 400, igualar = true): string[] {
  const k = `${max} ${tam} ${peso} ${igualar} ${texto}`; let l = GUARDA.get(k); if (!l) { l = quebra(texto, max, tam, peso, igualar); if (GUARDA.size > 3000) GUARDA.clear(); GUARDA.set(k, l); } return [...l];
}
/** O que já foi quebrado: ao arrastar um passo, os textos são os mesmos. */
const GUARDA = new Map<string, string[]>();
function quebra(texto: string, max: number, tam: number, peso: Peso, igualar: boolean): string[] {
  // sinal solto (› · → –) fica no fim da linha, junto da palavra de antes
  const palavras: string[] = []; for (const p of texto.split(/\s+/)) if (p) { if (palavras.length && p.length < 3 && !/[\p{L}\p{N}]/u.test(p) && largura(`${palavras[palavras.length - 1]} ${p}`, tam, peso) <= max) palavras[palavras.length - 1] += ` ${p}`; else palavras.push(p); }
  if (!palavras.length) return [];
  const base = linhasEm(palavras, max, tam, peso); if (!igualar || base.length < 2) return base;
  let a = Math.max(...palavras.map((p) => largura(p, tam, peso))), b = max; if (a >= max) return base;
  for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (linhasEm(palavras, m, tam, peso).length > base.length) a = m; else b = m; }
  return linhasEm(palavras, b, tam, peso);
}
