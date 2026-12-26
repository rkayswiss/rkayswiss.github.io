"""Cuts a very large picture into WebP tiles that zoom.js can show (Deep Zoom layout, one pixel overlap).
Usage: C:/SD/system/python/python.exe tools/deep-zoom.py <picture.png> <new folder> [quality]
The original is only read. Tiles carry no metadata. Run it once per finished picture: tiles stay in the git history."""
import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

SIZE, OVERLAP = 512, 1
Image.MAX_IMAGE_PIXELS = None
src, out = sys.argv[1:3]
quality = int(sys.argv[3]) if len(sys.argv) > 3 else 82
if os.path.exists(out) and os.listdir(out):
    sys.exit(f'{out} is not empty')

# ffmpeg reads 16 bit PNGs properly, Pillow does not
w, h = map(int, subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src], text=True).split(',')[:2])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, check=True).stdout
img = Image.frombuffer('RGB', (w, h), raw, 'raw', 'RGB', 0, 1)

def save(job):
    im, box, file = job
    im.crop(box).save(file, 'WEBP', quality=quality, method=6)
    return os.path.getsize(file)

level, count, total = (max(w, h) - 1).bit_length(), 0, 0
with ThreadPoolExecutor(8) as pool:
    while level >= 0:
        folder = os.path.join(out, str(level))
        os.makedirs(folder)
        W, H = img.size
        jobs = [(img, (max(x - OVERLAP, 0), max(y - OVERLAP, 0), min(x + SIZE + OVERLAP, W), min(y + SIZE + OVERLAP, H)), os.path.join(folder, f'{x // SIZE}_{y // SIZE}.webp'))
                for x in range(0, W, SIZE) for y in range(0, H, SIZE)]
        sizes = list(pool.map(save, jobs))
        count, total = count + len(sizes), total + sum(sizes)
        level -= 1
        if level >= 0:
            img = img.resize(((W + 1) // 2, (H + 1) // 2), Image.LANCZOS)
print(f'{w} x {h}: {count} tiles, {total / 1e6:.1f} MB, quality {quality}')
