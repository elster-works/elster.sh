"""Rebuild the two embedded faces from the repository root."""
import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont


def save(font, name):
    font.recalcTimestamp = False
    font["head"].created = font["head"].modified = 3850070400
    font.flavor = "woff2"
    font.save(f"src/fonts/{name}.woff2")


def serif():
    font = TTFont("node_modules/@fontsource/cormorant-garamond/files/"
                  "cormorant-garamond-latin-500-italic.woff2")
    names = font["name"]
    for key, value in {
        1: "Elster Serif", 2: "Italic", 3: "1.000;ElsterSerif-Italic",
        4: "Elster Serif Italic", 5: "Version 1.000", 6: "ElsterSerif-Italic",
        16: "Elster Serif", 17: "Italic",
    }.items():
        names.setName(value, key, 3, 1, 0x409)
    font["head"].fontRevision = 1

    # A wedge at each end of the E, with a sharp, asymmetric middle arm.
    # Coordinates are in the upright plane before applying the italic angle.
    outlines = {
        "E": [(12, 0), (12, 12), (88, 30), (88, 595), (12, 613),
              (12, 625), (421, 625), (435, 480), (423, 480), (359, 602),
              (161, 602), (161, 337), (309, 337), (348, 419), (359, 419),
              (359, 229), (348, 229), (309, 314), (161, 314), (161, 23),
              (370, 23), (452, 159), (464, 159), (436, 0)],
        # Interlocking diagonals with a shared inner vertex.
        "W": [(-36, 625), (160, 625), (160, 613), (104, 597), (298, 104),
              (393, 340), (290, 596), (236, 613), (236, 625), (434, 625),
              (434, 613), (368, 597), (561, 104), (751, 593), (676, 613),
              (676, 625), (852, 625), (852, 613), (782, 593), (541, -6),
              (523, -6), (406, 307), (279, -6), (261, -6), (23, 596),
              (-36, 613)],
    }
    for char, points in outlines.items():
        pen = TTGlyphPen(None)
        for i, (x, y) in enumerate(points):
            (pen.lineTo if i else pen.moveTo)((round(x + y * .176), y))
        pen.closePath()
        glyph = pen.glyph()
        glyph.recalcBounds(font["glyf"])
        font["glyf"][char] = glyph
        font["hmtx"][char] = (519 if char == "E" else 860, glyph.xMin)
    save(font, "ElsterSerif-Italic")


# Five columns per character, low bit at the cap line. Bits 7 and 8
# extend below the baseline. Each cell has one extra column for spacing.
ROWS = {
    "ABCDEFGHIJKLM": """
    7e0909097e 7f49494936 3e41414122 7f4141413e 7f49494941 7f09090901
    3e4141497a 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f""",
    "NOPQRSTUVWXYZ": """
    7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 2649494932
    01017f0101 3f4040403f 1f2040201f 7f2018207f 6314081463 0304780403 6151494543""",
    "0123456789": """
    3e5149453e 00427f4000 6251494946 2241494936 1814127f10 2745454539
    3e49494932 0161110907 3649494936 264949493e""",
    "abcdefghijklm": """
    2054545478 7f44444438 3844444428 384444447f 3854545418 087e090102
    0981241241240fc 7f04040478 00447d4000 0801001040fd000 7f10284400
    00417f4000 7c04780478""",
    "nopqrstuvwxyz": """
    7c04040478 3844444438 1fc024024024018 0180240240241fc 7c08040408
    4854545424 043f444420 3c4040407c 1c2040201c 3c4030403c 4428102844
    09c1201201200fc 4464544c44""",
    ' !"#$%&\'()*+,-./': """
    0000000000 00005f0000 0007000700 147f147f14 244a7f4a12 2310080462
    3649552250 0000030000 001c224100 0041221c00 14083e0814 08083e0808
    0000000c0000000 0808080808 0000600000 4020100804""",
    ":;<=>?@": "0000660000 0000000c6000000 0814224100 1414141414 0041221408 0201590906 3e415d550e",
    "[\\]^_`": "007f414100 0408102040 0041417f00 0402010204 4040404040 0001020000",
    "{|}~": "0008364100 00007f0000 0041360800 0804081008",
}


def mono():
    builder = FontBuilder(1000, isTTF=True)
    patterns = {c: bits for chars, row in ROWS.items()
                for c, bits in zip(chars, row.split(), strict=True)}
    cmap = {ord(c): f"uni{ord(c):04X}" for c in patterns}
    assert sorted(cmap) == list(range(32, 127))
    builder.setupGlyphOrder([".notdef", *cmap.values()])
    builder.setupCharacterMap(cmap)
    glyphs = {}
    metrics = {}
    patterns = {cmap[ord(c)]: bits for c, bits in patterns.items()}
    for key, bits in {".notdef": "7f4141417f", **patterns}.items():
        path = pathops.Path()
        pen = path.getPen()
        size = len(bits) // 5
        left = 600
        for col in range(5):
            column = int(bits[col * size:(col + 1) * size], 16)
            x = 50 + 100 * col
            if column:
                left = min(left, x)
            for row in range(9):
                if column & (1 << row):
                    y = 600 - 100 * row
                    pen.moveTo((x, y))
                    pen.lineTo((x, y + 100))
                    pen.lineTo((x + 100, y + 100))
                    pen.lineTo((x + 100, y))
                    pen.closePath()
        # Merge adjacent pixels so antialiasing cannot leave hairline seams.
        outline = TTGlyphPen(None)
        pathops.simplify(path, clockwise=True).draw(outline)
        glyphs[key] = outline.glyph()
        metrics[key] = (600, left if left < 600 else 0)
    builder.setupGlyf(glyphs)
    builder.setupHorizontalMetrics(metrics)
    builder.setupHorizontalHeader(ascent=850, descent=-250)
    builder.setupNameTable(dict(familyName="Elster Mono", styleName="Regular",
                                fullName="Elster Mono Regular", psName="ElsterMono-Regular"))
    builder.setupOS2(sTypoAscender=850, sTypoDescender=-250, usWinAscent=850,
                     usWinDescent=250, sxHeight=500, sCapHeight=700)
    builder.setupPost(isFixedPitch=1)
    save(builder.font, "ElsterMono-Regular")


serif()
mono()
