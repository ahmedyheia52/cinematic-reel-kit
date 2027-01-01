"""python3 palette_from_video.py PROJECT [--frames N] [--json]
Reads the colours the source video actually contains, so a reel's palette can
come from the video itself instead of a fixed colour. Samples the prepared
frames in PROJECT/q when they exist, otherwise the source video, clusters the
pixels and reports:

  accent  the dominant chromatic colour (the one worth carrying into graphics)
  page    the dominant light neutral (the paper colour around it)
  colors  "accent,page" ready for: brand.py PROJECT --colors "..."

Deterministic: fixed k-means seeding from luminance quantiles, no randomness,
no network, no GPU. This is colour evidence, not a claim about the subject.
"""
import argparse, json, os, subprocess, sys
from pathlib import Path

import numpy as np


def read_frames(project, count=12):
    """RGB float frames in 0..255, one per sample, small enough to cluster fast."""
    p = Path(project)
    prepared = sorted((p / 'q').glob('*.jpg'), key=lambda f: int(f.stem))
    frames = []
    if prepared:
        import cv2
        step = max(1, len(prepared) // count)
        for f in prepared[::step][:count]:
            im = cv2.imread(str(f))
            if im is None:
                continue
            frames.append(cv2.resize(im, (96, 170), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32))
        if frames:
            return frames
    src = next(iter(sorted(p.glob('src.*'))), None)
    if src is None:
        raise SystemExit('No prepared frames and no src.* in the project')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(src), '-vf', 'fps=2,scale=96:170',
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True)
    if raw.returncode != 0:
        raise SystemExit('ffmpeg could not read the source: ' + raw.stderr.decode()[:200])
    data = np.frombuffer(raw.stdout, np.uint8)
    if data.size == 0:
        raise SystemExit('The source produced no frames')
    block = 96 * 170 * 3
    for i in range(0, min(len(data) // block, count)):
        frames.append(data[i * block:(i + 1) * block].reshape(170, 96, 3).astype(np.float32))
    return frames


def _hsv(rgb):
    c = rgb / 255.0
    mx = c.max(1); mn = c.min(1); d = mx - mn
    sat = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    return mx, sat  # value, saturation


def dominant_palette(pixels, k=6, iterations=12):
    """Cluster RGB pixels and pick the accent and page colour. Pure numpy."""
    x = np.asarray(pixels, dtype=np.float32).reshape(-1, 3)
    if x.size == 0:
        raise ValueError('no pixels')
    x = x[np.random.RandomState(0).permutation(len(x))][:6000] if len(x) > 6000 else x
    lum = x @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    # Deterministic seeds: equal-count luminance bands, which always separate a
    # dark, a mid and a light cluster before k-means refines them.
    order = np.argsort(lum)
    seeds = [x[order[int((i + .5) / k * len(order)) % len(order)]] for i in range(k)]
    centres = np.stack(seeds).astype(np.float32)
    for _ in range(iterations):
        dist = ((x[:, None, :] - centres[None, :, :]) ** 2).sum(2)
        label = dist.argmin(1)
        for j in range(k):
            sel = x[label == j]
            if len(sel):
                centres[j] = sel.mean(0)
    counts = np.bincount(label, minlength=k).astype(np.float32)
    weight = counts / counts.sum()
    value, sat = _hsv(centres)
    # Accent: the most present chromatic colour, preferring one that is neither
    # near-black nor blown out, so it can carry a disc or a caption line.
    chroma = np.where((sat > .18) & (value > .16) & (value < .97), weight * sat, 0)
    accent_i = int(chroma.argmax()) if chroma.max() > 0 else int((weight * (1 - np.abs(value - .5))).argmax())
    # Page: a genuinely light, low-saturation cluster (paper, wall, sky). When
    # the video has none, a light tint of the accent is the honest fallback.
    light = np.where((sat < .25) & (value > .72), weight, 0)
    hexa = lambda c: '#%02X%02X%02X' % tuple(int(round(max(0, min(255, v)))) for v in c)
    accent = hexa(centres[accent_i])
    page = hexa(centres[int(light.argmax())]) if light.max() > 0 else hexa(centres[accent_i] * .18 + 243 * .82)
    if page == accent:
        page = hexa(centres[accent_i] * .18 + 243 * .82)
    return {'accent': accent, 'page': page, 'colors': accent + ',' + page,
            'clusters': sorted([{'color': hexa(c), 'weight': round(float(w), 4)} for c, w in zip(centres, weight)],
                               key=lambda d: -d['weight'])}


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument('project')
    a.add_argument('--frames', type=int, default=12)
    a.add_argument('--json', action='store_true')
    a = a.parse_args()
    frames = read_frames(a.project, a.frames)
    out = dominant_palette(np.concatenate([f.reshape(-1, 3) for f in frames]))
    out['frames'] = len(frames)
    if a.json:
        print(json.dumps(out, ensure_ascii=False, indent=2))
    else:
        print('accent', out['accent'], ' page', out['page'])
        print('clusters', ', '.join(c['color'] for c in out['clusters']))
        print('apply with: python3 scripts/brand.py PROJECT --colors "%s"' % out['colors'])
    return 0


if __name__ == '__main__':
    sys.exit(main())
