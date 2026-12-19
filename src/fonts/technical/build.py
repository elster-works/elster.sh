"""Build Elster Archive with FontTools and Brotli from an unpacked
@fontsource/ibm-plex-serif@5.3.1 package. Pass its directory as argv[1].
"""
from pathlib import Path
import sys

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont


font = TTFont(Path(sys.argv[1]) / "files/ibm-plex-serif-latin-400-normal.woff2",
              recalcTimestamp=False)
for key, value in {
    1: "Elster Archive",
    3: "1.000;ElsterArchive-Regular",
    4: "Elster Archive Regular",
    5: "Version 1.000",
    6: "ElsterArchive-Regular",
}.items():
    font["name"].setName(value, key, 3, 1, 0x409)
font["head"].fontRevision = 1

# Bevels on the inside of the slab terminals, with a matching cut on
# the central arm. Preserve the base design's widths and stem weights.
outlines = {
    "E": [
        (55, 46), (130, 46), (130, 652), (55, 652), (55, 698),
        (571, 698), (571, 508), (499, 580), (499, 649), (216, 649),
        (216, 384), (414, 384), (414, 420), (474, 480), (474, 240),
        (414, 300), (414, 335), (216, 335), (216, 49), (509, 49),
        (509, 120), (581, 192), (581, 0), (55, 0),
    ],
    "W": [
        (76, 652), (23, 652), (23, 698), (273, 698), (227, 652),
        (169, 652), (303, 127), (468, 698), (525, 698), (696, 127),
        (831, 652), (773, 652), (727, 698), (945, 698), (945, 652),
        (892, 652), (709, -6), (651, -6), (481, 556), (312, -6), (254, -6),
    ],
    "t": [
        (109, 60), (109, 467), (43, 467), (43, 516), (109, 516),
        (109, 584), (191, 666), (191, 516), (324, 516), (324, 467),
        (191, 467), (191, 49), (333, 49), (284, 0), (169, 0),
    ],
}

for char, points in outlines.items():
    pen = TTGlyphPen(None)
    pen.moveTo(points[0])
    for point in points[1:]:
        pen.lineTo(point)
    pen.closePath()
    font["glyf"][char] = pen.glyph()

# Replace the ball terminal with a cut slab, keeping a curved shoulder.
pen = TTGlyphPen(None)
pen.moveTo((50, 46))
for point in [(124, 46), (124, 451), (50, 464), (50, 498),
              (204, 528), (204, 438)]:
    pen.lineTo(point)
pen.qCurveTo((249, 528), (358, 528))
for point in [(428, 528), (428, 377), (358, 447), (358, 479)]:
    pen.lineTo(point)
pen.qCurveTo((252, 479), (206, 364))
for point in [(206, 46), (300, 46), (300, 0), (50, 0)]:
    pen.lineTo(point)
pen.closePath()
font["glyf"]["r"] = pen.glyph()

font.save(Path(__file__).with_name("face.woff2"))
