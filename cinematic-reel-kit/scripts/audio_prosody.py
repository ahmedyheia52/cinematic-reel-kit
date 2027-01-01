"""Per-word voice energy from the original audio, for choosing the emphasis.

The display tier is meant to land on the word the speaker actually leaned on.
This measures that lean: for every timed word it reads the audio under the word
and records loudness (RMS), pitch (F0 by autocorrelation) and the silence before
it, so the caption compiler can pick the emphasis from the voice and then check
it against the meaning.

    python3 scripts/audio_prosody.py PROJECT [--words words.json] [--json]

Input: the project's audio (a.wav, else the source video) and the word timings
already in project.json (`lines[].t`, "word@seconds").
Output: PROJECT/prosody.json —
    [{"word": "...", "at": 12.34, "dur": 0.28, "rms": 0.42, "f0": 143.2,
      "pause_before": 0.31, "score": 0.78}]

No cloud service, no model: ffmpeg decodes, numpy measures.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 16000          # mono analysis rate
F0_MIN, F0_MAX = 70, 350
VOICE_FLOOR = 0.004   # RMS below this is silence, not speech


def load_audio(project: Path) -> np.ndarray:
    """Mono float32 at RATE, from the project's own audio or its source video."""
    for name in ("a.wav", "check.wav", "src.mp4", "source.mp4"):
        path = project / name
        if not path.exists():
            continue
        try:
            raw = subprocess.run(
                ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1",
                 "-ar", str(RATE), "-f", "f32le", "-"],
                check=True, capture_output=True).stdout
        except subprocess.CalledProcessError:
            continue
        if raw:
            return np.frombuffer(raw, dtype=np.float32)
    raise SystemExit(f"no decodable audio in {project}")


def words_of(project_json: dict):
    """Every timed word in the project, in order, without duplicates."""
    seen = set()
    out = []
    for scene in project_json.get("scenes", []):
        for line in scene.get("lines", []):
            for chunk in str(line.get("t", "")).split():
                if "@" not in chunk:
                    continue
                word, _, at = chunk.rpartition("@")
                try:
                    at = float(at)
                except ValueError:
                    continue
                key = (word, round(at, 3))
                if key in seen:
                    continue
                seen.add(key)
                out.append({"word": word.replace("_", " "), "at": at})
    return sorted(out, key=lambda w: w["at"])


def window(audio, at, dur):
    a = max(0, int(at * RATE))
    b = min(len(audio), int((at + dur) * RATE))
    return audio[a:b] if b > a else np.zeros(0, dtype=np.float32)


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)))) if x.size else 0.0


def f0(x):
    """Autocorrelation pitch over the voiced part of the window, 0 when unvoiced."""
    if x.size < RATE // F0_MAX * 2 or rms(x) < VOICE_FLOOR:
        return 0.0
    x = x - float(np.mean(x))
    corr = np.correlate(x, x, mode="full")[x.size - 1:]
    lo, hi = int(RATE / F0_MAX), min(int(RATE / F0_MIN), corr.size - 1)
    if hi <= lo:
        return 0.0
    lag = lo + int(np.argmax(corr[lo:hi]))
    if corr[0] <= 0 or corr[lag] / corr[0] < 0.3:
        return 0.0
    return round(RATE / lag, 1)


def measure(words, audio):
    """Attach loudness, pitch, the silence before each word, and a lean score."""
    measured = []
    for i, w in enumerate(words):
        nxt = words[i + 1]["at"] if i + 1 < len(words) else w["at"] + 0.4
        dur = max(0.12, min(1.2, nxt - w["at"]))
        seg = window(audio, w["at"], dur)
        before = window(audio, max(0.0, w["at"] - 0.45), min(0.45, w["at"]))
        measured.append({
            "word": w["word"],
            "at": round(w["at"], 3),
            "dur": round(dur, 3),
            "rms": round(rms(seg), 4),
            "f0": f0(seg),
            "pause_before": round(0.0 if rms(before) >= VOICE_FLOOR else 0.45, 2),
        })

    loud = [m["rms"] for m in measured if m["rms"] > VOICE_FLOOR] or [1.0]
    top = max(loud)
    for m in measured:
        # The lean: loud relative to the loudest word, a little weight for length
        # and for a pause in front of it. Pitch is recorded but not scored, because
        # a high pitch marks a question as often as it marks emphasis.
        rel = m["rms"] / top if top else 0.0
        m["score"] = round(min(1.0, 0.75 * rel + 0.15 * min(1.0, m["dur"] / 0.5)
                               + 0.10 * (m["pause_before"] > 0)), 3)
    return measured


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("project")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)

    project = Path(args.project)
    pj = json.loads((project / "project.json").read_text(encoding="utf-8"))
    audio = load_audio(project)
    rows = measure(words_of(pj), audio)
    out = project / "prosody.json"
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")

    if args.json:
        print(json.dumps({"words": len(rows), "output": str(out)}, ensure_ascii=False))
    else:
        print(f"prosody: {len(rows)} words measured → {out}")
        for r in sorted(rows, key=lambda r: -r["score"])[:8]:
            print(f"  {r['score']:.2f}  {r['word'][:18]:<18} rms={r['rms']:.3f} "
                  f"f0={r['f0']:.0f} pause={r['pause_before']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
