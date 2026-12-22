"""Frames (f000.png ...) to a small looping GIF: gif.py <folder> <out.gif> <width> <colours> <still> [frames that blend into the start] [ms per frame] [frames to use]
still: a point within this distance of its usual colour gets that colour, and one that changes by no more than this keeps the
colour it has, so the shimmer of the water does not have to be stored in every frame."""
import glob, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image

src, out, width, colours, still = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], int(sys.argv[5])
blend, ms = int(sys.argv[6]) if len(sys.argv) > 6 else 6, int(sys.argv[7]) if len(sys.argv) > 7 else 60
use = int(sys.argv[8]) if len(sys.argv) > 8 else None
fr = []
for f in sorted(glob.glob(src + '/f*.png'))[:use]:
    im = Image.open(f).convert('RGB')
    fr.append(np.asarray(im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)).astype(np.float32))
n = len(fr) - blend  # the frames past the end fade into the first ones, so the loop has no jump
loop = [fr[i] if i >= blend else fr[n + i] * (1 - (i + 1) / (blend + 1)) + fr[i] * ((i + 1) / (blend + 1)) for i in range(n)]
with tempfile.TemporaryDirectory() as d:
    usual = np.median(np.stack([a.astype(np.uint8) for a in loop]), axis=0).astype(np.float32)
    keep = usual.copy()
    for i, a in enumerate(loop):
        m = np.abs(a - keep).max(axis=2) > still
        keep[m] = a[m]
        m = np.abs(a - usual).max(axis=2) <= still
        keep[m] = usual[m]
        Image.fromarray(keep.round().clip(0, 255).astype(np.uint8)).save(f'{d}/{i:03d}.png')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', f'1000/{ms}', '-i', d + '/%03d.png', '-filter_complex',
                    f'split[a][b];[a]palettegen=max_colors={colours}:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', out], check=True)
print(out, len(loop), 'frames', round(os.path.getsize(out) / 1024), 'KB')
