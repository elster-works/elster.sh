"""Rebuild the preview serif from the repository root."""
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


serif()
