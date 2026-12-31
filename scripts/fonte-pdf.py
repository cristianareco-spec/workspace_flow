"""Letra do PDF (0.48): tira do Inter do app só as letras que a Jornada mede e grava src/data/pdfLetra.ts.
Uso: pip install fonttools brotli && python3 scripts/fonte-pdf.py
A letra i de LETRAS vira o desenho i+1 do arquivo; as setas → e ← são as setas ↑ e ↓ giradas, porque o Inter do app não as traz.
Inter: SIL Open Font License 1.1, https://github.com/rsms/inter
"""
import base64, io, os, re, zlib
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.reorderGlyphs import reorderGlyphs
from fontTools.varLib import instancer

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ARQ = os.path.join(RAIZ, 'node_modules/@fontsource-variable/inter/files/inter-%s-wght-normal.woff2')
tabela = open(os.path.join(RAIZ, 'src/data/jornadaLetra.ts'), encoding='utf8').read()
letras = re.search(r"const LETRAS = '((?:\\.|[^'])*)'", tabela).group(1).replace("\\'", "'").replace('\\\\', '\\')
B36 = '0123456789abcdefghijklmnopqrstuvwxyz'


def girar(glifos, nome, giro):
    """Gira o desenho em volta do próprio centro."""
    p = BoundsPen(glifos); glifos[nome].draw(p); a, b, c, d = p.bounds; cx, cy = (a + c) / 2, (b + d) / 2
    t = TTGlyphPen(None); m = (0, -1, 1, 0, cx - cy, cy + cx) if giro > 0 else (0, 1, -1, 0, cx + cy, cy - cx)
    glifos[nome].draw(TransformPen(t, m)); return t.glyph()


def fonte(peso):
    partes = []
    for parte in ('latin', 'latin-ext'):
        f = instancer.instantiateVariableFont(TTFont(ARQ % parte), {'wght': peso})
        quer = [ord(c) for c in letras + '↑↓' if ord(c) in f.getBestCmap()]
        o = subset.Options(layout_features=[], hinting=False, notdef_outline=True, name_IDs=[0, 1, 2, 13], glyph_names=True, drop_tables=['GSUB', 'GPOS', 'GDEF', 'STAT', 'DSIG', 'MVAR'])
        s = subset.Subsetter(o); s.populate(unicodes=quer); s.subset(f); partes.append(f)
    a, b = partes; ga, gb = a['glyf'], b['glyf']; mapa = dict(a.getBestCmap()); ordem = a.getGlyphOrder()[:]
    # o que só existe no segundo arquivo entra no primeiro, com nome próprio
    nomes = {g: 'x_' + g for g in b.getGlyphOrder()}
    for g in b.getGlyphOrder():
        d = gb[g]
        if d.isComposite():
            for c in d.components: c.glyphName = nomes[c.glyphName]
    for g in b.getGlyphOrder(): ga.glyphs[nomes[g]] = gb[g]; a['hmtx'][nomes[g]] = b['hmtx'][g]; ordem.append(nomes[g])
    for u, g in b.getBestCmap().items(): mapa.setdefault(u, nomes[g])
    a.setGlyphOrder(ordem); ga.glyphOrder = ordem
    glifos = a.getGlyphSet()
    for u, de, giro in ((0x2192, 0x2191, 1), (0x2190, 0x2193, 1)):
        n = 'seta%x' % u; ga.glyphs[n] = girar(glifos, mapa[de], giro); a['hmtx'][n] = a['hmtx'][mapa[de]]; mapa[u] = n; ordem.append(n)
    a.setGlyphOrder(ordem); ga.glyphOrder = ordem
    quero = [c for c in dict.fromkeys(letras + '↑↓→←') if ord(c) in mapa]
    # cada letra com o seu desenho: letra repetida ganha uma cópia
    usados = set()
    for c in quero:
        g = mapa[ord(c)]
        if g in usados:
            n = 'u%04x' % ord(c); ga.glyphs[n] = ga[g]; a['hmtx'][n] = a['hmtx'][g]; ordem.append(n); a.setGlyphOrder(ordem); ga.glyphOrder = ordem; mapa[ord(c)] = n
        usados.add(mapa[ord(c)])
    for t in a['cmap'].tables: t.cmap = {ord(c): mapa[ord(c)] for c in quero}
    a['cmap'].tables = [t for t in a['cmap'].tables if t.format == 4]
    a['post'].formatType = 3.0
    fica = ['.notdef'] + [mapa[ord(c)] for c in quero]; dep = set(); fila = list(fica)
    while fila:
        g = fila.pop()
        if ga[g].isComposite():
            for c in ga[g].components:
                if c.glyphName not in dep and c.glyphName not in fica: dep.add(c.glyphName); fila.append(c.glyphName)
    ordem2 = fica + sorted(dep)
    for g in list(ga.glyphs):
        if g not in ordem2: del ga.glyphs[g]; a['hmtx'].metrics.pop(g, None)
    a.setGlyphOrder(ordem2); ga.glyphOrder = ordem2; a['maxp'].numGlyphs = len(ordem2)
    for r in a['name'].names:
        if r.nameID == 1: r.string = 'Inter'
        if r.nameID == 2: r.string = 'Bold' if peso == 700 else 'Regular'
    a['OS/2'].usWeightClass = peso
    s = io.BytesIO(); a.flavor = None; a.save(s); cru = s.getvalue(); f = TTFont(io.BytesIO(cru))
    assert [f.getBestCmap()[ord(c)] for c in quero] == f.getGlyphOrder()[1:len(quero) + 1]
    em = f['head'].unitsPerEm; larg = [round(f['hmtx'][f.getGlyphOrder()[i + 1]][0] * 1000 / em) for i in range(len(quero))]
    assert max(larg) < 1296
    k = 1000 / em; h = f['head']
    return ''.join(quero), {'n': len(cru), 'z': base64.b64encode(zlib.compress(cru, 9)).decode(), 'larg': ''.join(B36[v // 36] + B36[v % 36] for v in larg),
                            'caixa': [round(v * k) for v in (h.xMin, h.yMin, h.xMax, h.yMax)], 'sobe': round(f['hhea'].ascent * k), 'desce': round(f['hhea'].descent * k), 'alta': round(f['OS/2'].sCapHeight * k)}


saida = {}
for p in (400, 600, 700): lt, saida[p] = fonte(p)
aspas = lambda s: "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"
out = ['/**', ' * Inter para o PDF e o SVG (0.48): só as letras que a Jornada mede, em TrueType apertado (zlib) e base64. Feito por scripts/fonte-pdf.py; não edite à mão.',
       ' * A letra i de LETRAS_PDF é o desenho i+1 do arquivo. Inter: SIL Open Font License 1.1, https://github.com/rsms/inter', ' */',
       'export type LetraPdf = { /** Tamanho aberto. */ n: number; larg: string; caixa: number[]; sobe: number; desce: number; alta: number; z: string };',
       f'export const LETRAS_PDF = {aspas(lt)};', 'export const INTER_PDF: Record<400 | 600 | 700, LetraPdf> = {']
for p, d in saida.items(): out.append(f"  {p}: {{ n: {d['n']}, sobe: {d['sobe']}, desce: {d['desce']}, alta: {d['alta']}, caixa: {d['caixa']}, larg: '{d['larg']}', z: '{d['z']}' }},")
out += ['};', '']
open(os.path.join(RAIZ, 'src/data/pdfLetra.ts'), 'w', encoding='utf8').write('\n'.join(out))
print(len(lt), 'letras', {p: (d['n'], len(d['z'])) for p, d in saida.items()})
