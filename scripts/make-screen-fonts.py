#!/usr/bin/env python3
"""Cuts one font per typeface and size for the guide, with the letters as Windows GDI drew them.

The original drew its text with GDI: TrueType instructions fully applied, grey antialiasing, every
letter a whole number of pixels wide and kerning rounded to whole pixels. A browser does none of
that. So for each size in SIZES this runs the font's own instructions (FreeType's version 35
interpreter, which behaves as GDI did) and saves the fitted outlines, whole-pixel widths and
rounded kerning as a plain font for that size only.

    pip install freetype-py fonttools
    python3 scripts/make-screen-fonts.py      # writes assets/fonts/screen/ and renderer/fonts.css
    python3 scripts/make-screen-fonts.py --arial-bold [arialbd.ttf]

The second form cuts the blue grid's call letters from your own copy of Arial Bold (the installed one,
if no file is given) into custom/, in the GUIDE_DATA folder if that is set. Arial can't be shipped, so
neither the font nor what is cut from it belongs in the repository; git ignores custom/.
"""
import os
import sys

os.environ['FREETYPE_PROPERTIES'] = 'truetype:interpreter-version=35'
import freetype
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.tables._k_e_r_n import KernTable_format_0

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FONTS = os.path.join(ROOT, 'assets', 'fonts')
# family name in style.css -> (file, sizes in use)
SIZES = {
    'DIN Bold': ('din-bold.ttf', [16, 17, 18, 19, 20, 21, 22]),
    'DIN Black': ('din-black.ttf', [18, 20]),
    'DIN Medium': ('din-medium.ttf', [16, 17, 18]),
    'Humanist 777': ('humanist777-bold.ttf', [19, 20, 21, 22]),
    'Humanist 521': ('humanist521-bold.otf', [18, 19, 21]),
    'Zurich Bold Cn': ('zurich-bold-condensed.ttf', [17, 20]),
    'Swiss Bold': ('liberation-sans-bold.ttf', [17]),  # stands in for Windows' Arial Bold
}
# where Windows, macOS and Linux (ttf-mscorefonts-installer, Fedora's msttcore-fonts) keep Arial Bold
ARIAL_BOLD = [
    os.path.join(os.environ.get('WINDIR', r'C:\Windows'), 'Fonts', 'arialbd.ttf'),
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/Library/Fonts/Arial Bold.ttf',
    '/usr/share/fonts/truetype/msttcorefonts/Arial_Bold.ttf',
    '/usr/share/fonts/msttcore/arialbd.ttf',
]
UNIT = 64  # FreeType's fitted outlines are in 64ths of a pixel; keep them exact


def kerning(font):
    """{(left glyph, right glyph): value in font units} from the kern table, or GPOS pairs."""
    if 'kern' in font:
        return dict(font['kern'].kernTables[0].kernTable)
    pairs = {}
    if 'GPOS' not in font:
        return pairs
    for lookup in font['GPOS'].table.LookupList.Lookup:
        for sub in lookup.SubTable:
            sub = getattr(sub, 'ExtSubTable', sub)
            if sub.LookupType != 2:
                continue
            first = sub.Coverage.glyphs
            if sub.Format == 1:
                for left, group in zip(first, sub.PairSet):
                    for rec in group.PairValueRecord:
                        if rec.Value1 and getattr(rec.Value1, 'XAdvance', 0):
                            pairs.setdefault((left, rec.SecondGlyph), rec.Value1.XAdvance)
            else:
                rights = {}
                for glyph in font.getGlyphOrder():
                    rights.setdefault(sub.ClassDef2.classDefs.get(glyph, 0), []).append(glyph)
                for left in first:
                    row = sub.Class1Record[sub.ClassDef1.classDefs.get(left, 0)].Class2Record
                    for cls, rec in enumerate(row):
                        value = rec.Value1 and getattr(rec.Value1, 'XAdvance', 0)
                        for right in rights.get(cls, []) if value else []:
                            pairs.setdefault((left, right), value)
    return pairs


def cut(source, size, family, out):
    font = TTFont(source)
    em = font['head'].unitsPerEm
    face = freetype.Face(source)
    face.set_pixel_sizes(0, size)
    cmap = {c: g for c, g in font.getBestCmap().items() if 0x20 <= c <= 0x17F or 0x2010 <= c <= 0x2122}
    names = ['.notdef'] + sorted(set(cmap.values()) - {'.notdef'})
    glyphs, metrics = {}, {}
    for name in names:
        face.load_glyph(font.getGlyphID(name), freetype.FT_LOAD_NO_BITMAP)
        pen = TTGlyphPen(None)
        # curves of a CFF font become quadratic ones; TrueType outlines pass through unchanged
        target = Cu2QuPen(pen, max_err=1, reverse_direction=True) if 'CFF ' in font else pen
        point = lambda v: (v.x, v.y)
        opened = []

        def move(to, _):
            if opened:
                target.closePath()
            opened.append(1)
            target.moveTo(point(to))

        face.glyph.outline.decompose(None, move_to=move, line_to=lambda a, _: target.lineTo(point(a)),
                                     conic_to=lambda a, b, _: target.qCurveTo(point(a), point(b)),
                                     cubic_to=lambda a, b, c, _: target.curveTo(point(a), point(b), point(c)))
        if opened:
            target.closePath()
        glyphs[name] = pen.glyph()
        metrics[name] = (round(face.glyph.advance.x / 64) * UNIT, 0)
    fb = FontBuilder(size * UNIT, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (w, glyphs[n].xMin if glyphs[n].numberOfContours else 0) for n, (w, _) in metrics.items()})
    ascent = round(font['hhea'].ascent * size / em) * UNIT
    descent = round(-font['hhea'].descent * size / em) * UNIT
    fb.setupHorizontalHeader(ascent=ascent, descent=-descent)
    fb.setupNameTable({'familyName': family, 'styleName': 'Regular'})
    fb.setupOS2(sTypoAscender=ascent, sTypoDescender=-descent, sTypoLineGap=0, usWinAscent=ascent, usWinDescent=descent)
    fb.setupPost(keepGlyphNames=False)
    pairs = {}
    for (left, right), value in kerning(font).items():
        pixels = round(value * size / em)
        if pixels and left in glyphs and right in glyphs:
            pairs[left, right] = pixels * UNIT
    if pairs:
        table = KernTable_format_0()
        table.version, table.coverage, table.apple, table.tupleIndex, table.kernTable = 0, 1, False, None, pairs
        fb.font['kern'] = newTable('kern')
        fb.font['kern'].version, fb.font['kern'].kernTables = 0, [table]
    gasp = newTable('gasp')
    gasp.version, gasp.gaspRange = 1, {0xFFFF: 0x0A}  # smooth in both directions, no further fitting
    fb.font['gasp'] = gasp
    fb.font['head'].created = fb.font['head'].modified = 0  # the same file every run
    fb.font.recalcTimestamp = False
    fb.font.flavor = 'woff'
    fb.save(out)


def cut_arial_bold(source):
    source = source or next((f for f in ARIAL_BOLD if os.path.isfile(f)), None)
    if not source:
        sys.exit('Arial Bold is not installed here; give its file: --arial-bold path/to/arialbd.ttf')
    try:
        name = TTFont(source)['name'].getDebugName(4)
    except Exception as err:
        sys.exit(f'{source} could not be read as a font: {err}')
    if name != 'Arial Bold':
        sys.exit(f'{source} is {name}, not Arial Bold')
    target = os.path.join(os.environ.get('GUIDE_DATA') or ROOT, 'custom')
    os.makedirs(target, exist_ok=True)
    for size in SIZES['Swiss Bold'][1]:
        out = os.path.join(target, f'arial-bold-{size}.woff')
        cut(source, size, f'Arial Bold {size}', out)
        print(f'{os.path.normpath(out)} written from {source}. Restart the guide to use it.')


def main():
    if freetype.version()[0] != 2:
        sys.exit('needs FreeType 2')
    if sys.argv[1:2] == ['--arial-bold']:
        return cut_arial_bold(sys.argv[2] if len(sys.argv) > 2 else None)
    if len(sys.argv) > 1:
        sys.exit('usage: make-screen-fonts.py [--arial-bold [arialbd.ttf]]')
    target = os.path.join(FONTS, 'screen')
    os.makedirs(target, exist_ok=True)
    css = ['/* Written by scripts/make-screen-fonts.py: each typeface as GDI drew it at one pixel size.',
           '   Use a family only at the size in its name. */']
    for family, (file, sizes) in SIZES.items():
        for size in sizes:
            name = f'{os.path.splitext(file)[0]}-{size}.woff'
            cut(os.path.join(FONTS, file), size, f'{family} {size}', os.path.join(target, name))
            css.append(f"@font-face {{ font-family: '{family} {size}'; src: url('../assets/fonts/screen/{name}'); }}")
    with open(os.path.join(ROOT, 'renderer', 'fonts.css'), 'w') as f:
        f.write('\n'.join(css) + '\n')


if __name__ == '__main__':
    main()
