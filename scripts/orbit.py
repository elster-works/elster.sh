"""Generate the variable Orbit face from the locked Jost Latin package."""
import math
from pathlib import Path
from shutil import copyfile

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.instancer import instantiateVariableFont


source = Path("node_modules/@fontsource-variable/jost")
font = TTFont(source / "files/jost-latin-wght-normal.woff2", recalcTimestamp=False)
instantiateVariableFont(font, {"wght": (200, 500)}, inplace=True)
# Use the gvar phantom points for advances, so the original HVAR metrics
# cannot override the fixed widths of Orbit's replacement letters.
del font["HVAR"]
for record in font["name"].names:
    if record.nameID == 0:
        continue
    text = record.toUnicode().replace("JostRoman", "ElsterOrbit")
    text = text.replace("Jost-", "ElsterOrbit-").replace("Jost", "Elster Orbit")
    record.string = text.encode(record.getEncoding())


def outline(contours):
    pen = TTGlyphPen(None)
    for start, *points in contours:
        pen.moveTo(start)
        for point in points:
            if len(point) == 2:
                pen.lineTo(point)
            else:
                pen.qCurveTo(point[:2], point[2:])
        pen.closePath()
    glyph = pen.glyph()
    glyph.recalcBounds(font["glyf"])
    return glyph


def draw(char, width, light, regular):
    """Interpolate matching outlines along Jost's mapped weight axis."""
    base = outline(regular)
    thin = outline(light)
    assert base.flags == thin.flags and base.endPtsOfContours == thin.endPtsOfContours
    font["glyf"][char] = base
    font["hmtx"][char] = (width, base.xMin)
    delta = base.coordinates - thin.coordinates
    # Match the stem of L at ExtraLight (32), Light (55), Regular (85)
    # and Medium (118). The four phantom points keep the advance fixed.
    variations = []
    for support, scale in [((-1, -1, 0), -53/30), ((0, 1, 1), 33/30)]:
        shifts = [(round(x * scale), round(y * scale)) for x, y in delta]
        variations.append(TupleVariation({"wght": support}, shifts + [(0, 0)] * 4))
    font["gvar"].variations[char] = variations


def circle(radius, direction):
    # Tangent intersections for eight quadratic arcs.
    def point(angle, length):
        return (round(410 + length * math.cos(angle)),
                round(350 + length * math.sin(angle)))
    step = direction * math.pi / 4
    return [point(0, radius)] + [
        point((i - .5) * step, radius / math.cos(step / 2)) + point(i * step, radius)
        for i in range(1, 9)
    ]


draw("O", 820,
     [circle(360, -1), circle(306, 1)],
     [circle(360, -1), circle(276, 1)])
draw("E", 610,
     [[(80, 700), (536, 700), (536, 649), (80, 649)],
      [(80, 378), (472, 378), (472, 327), (135, 327),
       (135, 51), (536, 51), (536, 0), (80, 0)]],
     [[(80, 700), (536, 700), (536, 622), (80, 622)],
      [(80, 390), (476, 390), (476, 313), (165, 313),
       (165, 78), (536, 78), (536, 0), (80, 0)]])
draw("W", 1040,
     [[(12, 700), (72, 700), (291, 98), (499, 585), (541, 585),
       (749, 98), (968, 700), (1028, 700), (771, -7), (731, -7),
       (520, 483), (309, -7), (269, -7)]],
     [[(10, 700), (103, 700), (300, 128), (485, 571), (555, 571),
       (740, 128), (937, 700), (1030, 700), (779, 0), (704, 0),
       (520, 440), (336, 0), (261, 0)]])
draw("K", 660,
     [[(80, 700), (135, 700), (135, 0), (80, 0)],
      [(194, 343), (537, 700), (610, 700), (269, 345), (625, 0), (547, 0)]],
     [[(80, 700), (165, 700), (165, 0), (80, 0)],
      [(211, 343), (533, 700), (643, 700), (325, 345), (658, 0), (542, 0)]])
draw("l", 230,
     [[(89, 700), (141, 700), (141, 0), (89, 0)]],
     [[(75, 700), (155, 700), (155, 0), (75, 0)]])
draw("k", 480,
     [[(70, 700), (122, 700), (122, 227), (355, 460), (425, 460),
       (224, 258), (444, 0), (376, 0), (187, 222), (122, 157), (122, 0), (70, 0)]],
     [[(70, 700), (150, 700), (150, 263), (347, 460), (453, 460),
       (250, 258), (472, 0), (368, 0), (194, 204), (150, 161), (150, 0), (70, 0)]])
draw("t", 330,
     [[(88, 615), (140, 615), (140, 460), (305, 460), (305, 413),
       (140, 413), (140, 155), (140, 48, 248, 48), (305, 48),
       (305, 0), (245, 0), (88, 0, 88, 150), (88, 413), (8, 413), (8, 460)]],
     [[(88, 615), (168, 615), (168, 460), (305, 460), (305, 388),
       (168, 388), (168, 155), (168, 74, 248, 74), (305, 74),
       (305, 0), (245, 0), (88, 0, 88, 150), (88, 388), (8, 388), (8, 460)]])
draw("r", 340,
     [[(75, 460), (127, 460), (127, 361), (172, 465, 300, 465),
       (323, 465), (323, 412), (295, 412), (127, 412, 127, 216),
       (127, 0), (75, 0)]],
     [[(75, 460), (155, 460), (155, 381), (197, 465, 300, 465),
       (323, 465), (323, 384), (295, 384), (155, 384, 155, 216),
       (155, 0), (75, 0)]])

font.save("src/fonts/ElsterOrbit.woff2")
copyfile(source / "LICENSE", "public/fonts/ElsterOrbit-OFL.txt")
