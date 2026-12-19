"""Rebuild Elster Industrial with Python, FontTools and Brotli."""
import hashlib
import io
from pathlib import Path
import tarfile
from urllib.request import urlopen

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

HERE = Path(__file__).parent
URL = "https://registry.npmjs.org/@fontsource/barlow-semi-condensed/-/barlow-semi-condensed-5.3.1.tgz"
data = urlopen(URL, timeout=30).read()
if hashlib.sha256(data).hexdigest() != "0e5baabc1fbdc10cbb5b1ff32eb6f1fee7f38d05fc51f28b2d46d33de9ddc806":
    raise ValueError("Unexpected Fontsource archive")
with tarfile.open(fileobj=io.BytesIO(data)) as archive:
    (HERE / "OFL.txt").write_bytes(archive.extractfile("package/LICENSE").read())
    source = archive.extractfile("package/files/barlow-semi-condensed-latin-500-normal.woff2")
    font = TTFont(io.BytesIO(source.read()), recalcTimestamp=False)

for key, value in {
    1: "Elster Industrial Medium", 3: "1.000;ElsterIndustrial-Medium",
    4: "Elster Industrial Medium", 5: "Version 1.000", 6: "ElsterIndustrial-Medium",
    16: "Elster Industrial", 17: "Medium",
}.items():
    font["name"].setName(value, key, 3, 1, 0x409)
font["head"].fontRevision = 1


def draw(char, *contours):
    pen = TTGlyphPen(None)
    for start, *points in contours:
        pen.moveTo(start)
        for pt in points:
            if len(pt) == 2:
                pen.lineTo(pt)
            else:
                pen.qCurveTo(pt[:2], pt[2:])
        pen.closePath()
    glyph = pen.glyph()
    glyph.recalcBounds(font["glyf"])
    font["glyf"][char] = glyph
    font["hmtx"][char] = (font["hmtx"][char][0], glyph.xMin)


# Chamfered ends on the horizontal bars. Keep stock cap height and stem weight.
draw("E", [(72, 0), (72, 700), (472, 700), (437, 617), (168, 617),
           (168, 393), (390, 393), (355, 310), (168, 310), (168, 83),
           (472, 83), (437, 0)])
draw("L", [(72, 0), (72, 700), (168, 700), (168, 83), (466, 83), (431, 0)])
draw("W", [(26, 700), (126, 700), (232, 176), (332, 700), (430, 700),
           (530, 176), (636, 700), (736, 700), (580, 0), (482, 0),
           (381, 501), (280, 0), (182, 0)])
draw("l", [(59, 0), (59, 660), (155, 700), (155, 0)])
draw("k", [(61, 0), (61, 660), (157, 700), (157, 291), (319, 509),
           (430, 509), (292, 329), (445, 0), (341, 0), (228, 249),
           (157, 156), (157, 0)])
draw("t", [(90, 435), (27, 435), (27, 509), (90, 509), (90, 610),
           (183, 649), (183, 509), (302, 509), (271, 435), (183, 435),
           (183, 146), (183, 83, 242, 83), (289, 83), (254, 0),
           (225, 0), (90, 0, 90, 124)])

# Straight-sided bowls with matching rectangular counters.
draw("o", [(49, 184), (49, 325), (49, 517, 245, 517), (441, 517, 441, 325),
           (441, 184), (441, -8, 245, -8), (49, -8, 49, 184)],
     [(145, 177), (145, 75, 245, 75), (345, 75, 345, 177), (345, 332),
      (345, 434, 245, 434), (145, 434, 145, 332)])
draw("e", [(50, 184), (50, 325), (50, 517, 242, 517), (434, 517, 434, 325),
           (434, 211), (146, 211), (146, 177), (146, 75, 245, 75),
           (320, 75, 339, 146), (429, 126), (399, -8, 245, -8),
           (50, -8, 50, 184)],
     [(146, 288), (338, 288), (338, 332), (338, 434, 242, 434),
      (146, 434, 146, 332)])
font.save(HERE / "face.woff2")
