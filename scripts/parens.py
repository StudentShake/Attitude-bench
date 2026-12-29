"""Draws the site's round parentheses: src/fonts/round-400.woff2 and round-700.woff2.

B612's own parentheses are nearly square, so sin(θ/2) reads as sin[θ/2] at text size, and on this site square brackets
mean a matrix. These two are plain arcs at B612's height and weight, on its 2000-unit grid.
Run from the repo folder: python3 scripts/parens.py (needs: pip install fonttools brotli)."""
import sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

TOP, MID, BOTTOM, WIDE = 1600, 590, -420, 900


def arc(edge, stem, reach, tip, flip=False):
    """One parenthesis. edge: left side at mid height; stem: thickness there; reach: how far the tips lean in; tip: their width."""
    x = (lambda v: WIDE - v) if flip else (lambda v: v)
    pen = TTGlyphPen(None)
    out, inn = edge + reach, edge + reach + tip
    bend, dent = (TOP - MID) * 0.60, (TOP - MID) * 0.58
    points = [(out, TOP), ((edge, MID + bend), (edge, MID)), ((edge, MID - bend), (out, BOTTOM)), (inn, BOTTOM),
              ((edge + stem, MID - dent), (edge + stem, MID)), ((edge + stem, MID + dent), (inn, TOP))]
    at = lambda p: (round(x(p[0])), round(p[1]))
    pen.moveTo(at(points[0]))
    for p in points[1:]:
        if isinstance(p[0], tuple):
            pen.qCurveTo(at(p[0]), at(p[1]))
        else:
            pen.lineTo(at(p))
    pen.closePath()
    return pen.glyph(dropImpliedOnCurves=False)


for weight, shape in ((400, (185, 205, 300, 190)), (700, (110, 330, 300, 290))):
    f = FontBuilder(2000, isTTF=True)
    f.setupGlyphOrder([".notdef", "parenleft", "parenright"])
    f.setupCharacterMap({0x28: "parenleft", 0x29: "parenright"})
    empty = TTGlyphPen(None).glyph()
    f.setupGlyf({".notdef": empty, "parenleft": arc(*shape), "parenright": arc(*shape, flip=True)})
    glyf = f.font["glyf"]
    f.setupHorizontalMetrics({g: (WIDE, getattr(glyf[g], "xMin", 0) or 0) for g in f.font.getGlyphOrder()})
    f.setupHorizontalHeader(ascent=1930, descent=-500)
    f.setupOS2(sTypoAscender=1930, sTypoDescender=-500, sTypoLineGap=0, usWinAscent=1934, usWinDescent=712, usWeightClass=weight)
    f.setupNameTable({"familyName": "Attitude Bench Round", "styleName": "Regular" if weight == 400 else "Bold"})
    f.setupPost()
    f.font.flavor = "woff2"
    f.save(f"src/fonts/round-{weight}.woff2")
    print(f"src/fonts/round-{weight}.woff2")
