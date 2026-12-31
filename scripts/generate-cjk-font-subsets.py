#!/usr/bin/env python3
# Usage: python3 scripts/generate-cjk-font-subsets.py "NotoSansSC[wght].ttf"  (needs fonttools)
# Source: https://github.com/google/fonts/tree/main/ofl/notosanssc (SIL OFL)
import glob
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "assets" / "fonts" / "noto-sans-sc"
COPY = ["lang/locales/zh-cn/*.json", "data/*ZhCn.json", "data/zh-CN/*.json"]
WEIGHTS = {"SemiBold": 600, "ExtraBold": 800}


def characters():
    found = set()
    for pattern in COPY:
        for path in glob.glob(str(ROOT / pattern)):
            found.update(Path(path).read_text(encoding="utf-8"))
    for row in range(16, 56):
        for cell in range(1, 95):
            found.update(bytes((0xA0 + row, 0xA0 + cell)).decode("gb2312", errors="ignore"))
    for start, end in ((0x20, 0x7F), (0xA0, 0x100), (0x2000, 0x2070), (0x2080, 0x20A0), (0x3000, 0x3040), (0xFF00, 0xFFF0)):
        found.update(map(chr, range(start, end)))
    return "".join(sorted(found))


def main():
    text = characters()
    for style, weight in WEIGHTS.items():
        font = instantiateVariableFont(TTFont(sys.argv[1]), {"wght": weight})
        options = subset.Options()
        options.layout_features = ["kern", "locl", "palt"]
        options.hinting = False
        subsetter = subset.Subsetter(options)
        subsetter.populate(text=text)
        subsetter.subset(font)
        names = font["name"]
        family = f"Musclog CJK {style}"
        for name_id, value in ((1, family), (2, "Regular"), (4, family), (6, family.replace(" ", "-"))):
            names.removeNames(nameID=name_id)
            names.setName(value, name_id, 3, 1, 0x409)
        for name_id in (16, 17):
            names.removeNames(nameID=name_id)
        font.recalcTimestamp = False
        font.save(OUTPUT / f"MusclogCJK-{style}.ttf")


main()
