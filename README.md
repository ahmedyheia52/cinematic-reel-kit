# Cinematic Reel Kit V8.1

A skill for autonomous cinematic 9:16 reels from a talking clip: Arabic/English synchronized captions, symbolic 3D storytelling, intentional cuts, camera moves, lighting, and voice-first editing. V8.1 is the constrained-host release: it targets two CPU slots, 2 GB of RAM and no GPU.

Built originally by **Sharief Abdelmonem · AI Integration Coach** (#ai_with_sharief). V8.1 keeps the V8 renderer, the V7 worlds and colour grades, and the V2 prop library.

## بالعربي

ارفع السكيل وابعت فيديو المتحدث واكتب **اعمل ريل**. السكيل يوجّه المساعد لاختيار الإخراج تلقائيًا من معنى الكلام وتوقيته، من غير استبيان عن اللوجو والألوان والمجسمات. يحافظ على الكلام كاملًا بترتيبه، ويخرج ريل رأسي ١٠٨٠×١٩٢٠ وصورة غلاف. النسخة ٨.١ مظبوطة للأجهزة الصغيرة: معالجين و٢ جيجا رام من غير كارت شاشة، مع نفس جودة الإخراج.

## Install

Upload the packaged skill archive to Claude Skills and enable code execution. For Claude Code, copy the `cinematic-reel-kit` folder to `~/.claude/skills/`. Attach your talking clip and say "make a reel". The host AI directs the edit; this is not a standalone cloud AI service.

## What changed in V8.1

- **Constrained runtime profile.** On an Instinct session set `REELKIT_RUNTIME=instinct`; elsewhere `auto` reads CPU affinity, quota and available RAM. `python3 scripts/runtime_budget.py` prints the selected policy. Two threads maximum for numerical and model libraries, one browser worker, two-frame transport batches, one FFmpeg decoder/encoder/filter thread.
- **Sequential heavy stages.** Model, footage, analysis, render, audio and mux stages run one after another instead of competing for the same 2 GB.
- **Smaller browser footprint.** The page holds at most two decoded speaker frames, two B-roll frames, three background canvases and two active 3D scenes, and disposes what it evicts. Palettes are memoized per scene. Final visual settings and world geometry are not reduced.
- **ASR in isolated workers.** Each recognizer pass runs in its own short-lived process, so model memory leaves before the next engine. Candidates are cached only on identical audio hash, model metadata, package versions and decoder settings. The V5 reconciliation rules are unchanged.
- **Resumable render, guarded memory.** V8's content-addressed chunks, invalidation and exact PTS/colour/audio validation are kept. At a verified chunk boundary, low memory recycles the browser or stops safely with chunks saved; quality is never lowered. Engine changes make one new cache identity, so V8 chunks are not reused.
- **Reports.** `render-report.json` records preflight, cache use, chunk timing and sampled process-tree RSS; the optional CLI also writes `pipeline-performance.json`. RSS is sampled and can double-count shared pages.
- **Faster QC.** `render.py PROJECT check --motion --repair-layout --with-transitions` writes the usual QC sheets while rendering each sampled frame once and resizing thumbnails one file at a time. Inspect the sheets and the full-size stills.

## Run locally

From inside the skill folder:

```bash
export REELKIT_RUNTIME=instinct      # two CPUs, 2 GB, no GPU
python3 scripts/runtime_budget.py    # confirm the policy
python3 scripts/setup.py             # models and dependencies, once
python3 scripts/make_reel.py input.mp4 new-project --workers 1
```

Supply `--words words.json` or `--srt subtitles.srt` when you have them, and `--plan director-plan.json` when the host has authored an indexed plan. To render an existing project:

```bash
python3 scripts/render.py PROJECT check --motion --repair-layout
python3 scripts/render.py PROJECT final out.mp4 --workers auto
```

The final render is resumable: if it stops, run the identical command again. Never delete completed chunks while a render is active.

## Quality lock

Final is 1080×1920 at the source frame rate, JPEG capture .94, H.264 CRF 18, BT.709 metadata, real moving 3D worlds, authored camera moves, lighting and shadows, adaptive text and brand colour, full speech, AAC 192 kbps. Only preview profiles reduce raster or detail. If the machine runs out of memory the render stops with checkpoints rather than dropping quality.

## V2 library and quality

![Actual rendered V2 tree before and after](assets/v2-gallery/tree-before-after.jpg)

All original 25 and 50 symbolic/natural props remain. They are stylized procedural 3D, not photorealistic scans. No fabricated scripture, sacred figures, or portraits of prophets. `quality3d` supports cinematic (default), draft, classic.

## Limitations and licences

Transcription can mishear dialect and sacred quotations; verify by listening. Render time depends on hardware and clip duration; on a two-CPU host an 88.7 s reel takes roughly 15 minutes as a baseline, not a benchmark. Get permission before publishing others' clips. No new music by default; pre-existing music requires isolation and review. The kit's code may be used and changed freely; bundled parts keep licences in [licenses](cinematic-reel-kit/licenses): Three.js, Cairo and Aref Ruqaa fonts, DPDFNet, and GPL-3.0 Robust Video Matting. Keep licences when sharing; deleting person.onnx only disables cutout.

See [V8.1 constrained-host notes](cinematic-reel-kit/references/instinct-v81.md), [V8.1 test report](cinematic-reel-kit/V8.1-TEST-REPORT.md), [V8 render notes](cinematic-reel-kit/references/render-v8.md), [V7 worlds](cinematic-reel-kit/references/worlds-v7.md), [directing guide](cinematic-reel-kit/references/directing.md) and [scene catalogue](cinematic-reel-kit/references/scenes.md).
