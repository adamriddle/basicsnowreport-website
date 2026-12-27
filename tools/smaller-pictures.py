# Shrinks the pictures in share/ to 48 colors each, which flat drawings don't miss: python3 tools/smaller-pictures.py
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image


def shrink(f):
    Image.open(f).convert('RGB').quantize(48, dither=Image.Dither.NONE).save(f)


with ThreadPoolExecutor() as pool:
    list(pool.map(shrink, Path('share').glob('*.png')))
