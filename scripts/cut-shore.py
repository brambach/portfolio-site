"""Cuts the hero's two painted layers out of the sunset plate.

    python3 scripts/cut-shore.py range.png

range.png is the Sierra on its own, 1586 by 210, as src/site/tahoe/lake/landscape.ts draws it (`landscape().range`).
Writes public/tahoe/sierra.webp (the range, mirrored on past its left edge for wide windows) and
public/tahoe/granite.webp (the pine and the rocks under it). src/site/tahoe/lake/shore.ts puts the water between them.
Needs Pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

TAHOE = Path(__file__).resolve().parent.parent / 'public' / 'tahoe'

# The range. Its shoreline is painted between 621 and 634, so the bottom row of the picture is y = 634 of the plate.
MIRROR = 462
sierra = Image.open(sys.argv[1]).convert('RGBA').crop((0, 0, 1586, 194))
wide = Image.new('RGBA', (MIRROR + 1586, 194))
wide.paste(ImageOps.mirror(sierra.crop((0, 0, MIRROR, 194))), (0, 0))
wide.paste(sierra, (MIRROR, 0))
wide.save(TAHOE / 'sierra.webp', quality=88, method=6)

# The pine and the granite, in the plate's own coordinates from (1240, 120).
LEFT, TOP = 1240, 120
ROCKS = [(1586, 618), (1574, 622), (1562, 634), (1553, 646), (1540, 668), (1520, 676), (1503, 680), (1478, 690), (1470, 697),
         (1455, 712), (1441, 726), (1436, 742), (1430, 768), (1412, 771), (1400, 770), (1390, 775), (1375, 786), (1355, 796), (1345, 812),
         (1335, 825), (1334, 845), (1331, 862), (1346, 867), (1338, 885), (1332, 905), (1329, 920), (1342, 930), (1357, 935),
         (1364, 941), (1371, 943), (1392, 950), (1400, 957), (1415, 960), (1428, 967), (1450, 975), (1480, 984), (1530, 990), (1586, 992)]
plate = Image.open(TAHOE / 'sunset.webp').convert('RGB').crop((LEFT, TOP, 1586, 992))
rgb = np.asarray(plate).astype(float)
h, w = rgb.shape[:2]
y, x = np.mgrid[TOP:TOP + h, LEFT:LEFT + w]
red, blue = rgb[..., 0], rgb[..., 2]

# Against the sky the needles are whatever isn't cream. Against the hills and the water they're whatever isn't blue.
sky = np.maximum((220 - red) * 4, (125 - blue) * 6)
sky[((x < 1360) & (y > 451)) | ((x < 1270) & (y > 364))] = 0
hills = (145 - blue) * 6
hills[((x < 1340) & (y < 642)) | (x < 1305) | ((y < 556) & (x < 1415))] = 0
alpha = np.where(y < 456, sky, hills)
lean = np.maximum(0, y - 552)
alpha[(y > 470) & (y < 725) & (x > 1434 + lean * .18) & (x < 1453 + lean * .24)] = 255
alpha[(y > 706) & (x < 1411)] = 0
alpha[y > 772] = 0
alpha = np.clip(alpha, 0, 255)

rocks = Image.new('L', (w * 4, h * 4))
ImageDraw.Draw(rocks).polygon([((a - LEFT) * 4, (b - TOP) * 4) for a, b in ROCKS], fill=255)
rocks = np.asarray(rocks.resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.5))).astype(float)
cut = np.dstack([rgb, np.maximum(alpha, rocks)]).astype(np.uint8)
Image.fromarray(cut, 'RGBA').save(TAHOE / 'granite.webp', quality=90, method=6)
print(wide.size, (w, h))
