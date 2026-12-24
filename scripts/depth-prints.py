"""Works out how far away everything in each project's print is.

    python3 scripts/depth-prints.py model.onnx

model.onnx is Depth Anything V2 Small (huggingface.co/onnx-community/depth-anything-v2-small, onnx/model.onnx).
Writes public/tahoe/prints/<id>-depth.webp, white for near and black for far. src/site/tahoe/press/press.ts looks into
the print with it. Run it again after a print changes. Needs onnxruntime, Pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

PRINTS = Path(__file__).resolve().parent.parent / 'public' / 'tahoe' / 'prints'
model = ort.InferenceSession(sys.argv[1])

for name in ['ai-teammate', 'dervo', 'psyche', 'trace']:
    sheet = Image.open(PRINTS / f'{name}.webp').convert('RGB').resize((924, 616), Image.BICUBIC)
    pixels = (np.asarray(sheet, np.float32) / 255 - [.485, .456, .406]) / [.229, .224, .225]
    depth = model.run(None, {model.get_inputs()[0].name: pixels.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze()
    low, high = np.percentile(depth, [1, 99])
    # The model gives most of the range to the nearest thing. Hand some back to the hills.
    depth = np.clip((depth - low) / (high - low), 0, 1) ** .62
    plate = Image.fromarray((depth * 255).astype('uint8')).resize((768, 512), Image.BICUBIC)
    # Grow what's near by a pixel or two, so a cut edge travels with the thing it belongs to.
    plate = plate.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
    plate.save(PRINTS / f'{name}-depth.webp', quality=82, method=6)
    print(name, (PRINTS / f'{name}-depth.webp').stat().st_size)
