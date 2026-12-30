# Cinematic Reel Kit V3

A Claude skill for autonomous cinematic 9:16 reels from a talking clip: Arabic/English synchronized captions, symbolic 3D storytelling, intentional cuts, camera moves, lighting, and voice-first editing.

Built originally by **Sharief Abdelmonem · AI Integration Coach** (#ai_with_sharief). V3 extends the V2 kit without removing the original scene library.

## بالعربي

ارفع السكيل في Claude، وافتح محادثة جديدة، وابعت فيديو الشيخ أو المتحدث واكتب **اعمل ريل**. السكيل يوجّه المساعد لاختيار الإخراج تلقائيًا بناءً على معنى الكلام وتوقيته، من غير استبيان عن اللوجو والألوان والمجسمات. يحافظ على الكلام كاملًا بترتيبه، يختار اللقطات والمونتاج والنص، ويراجع المعاينات قبل إخراج ريل رأسي وصورة غلاف. لا موسيقى جديدة أو مؤثرات صوتية تلقائية. راجع دقة تفريغ الكلام خصوصًا القرآن والحديث والأسماء.

**التركيب:** ارفع `cinematic-reel-kit-v3.zip` (ملف السكيل فقط، لا تفك الضغط) من Customize → Skills → Add → Upload skill، وفعل code execution. ملف الريبو الكامل للتطوير وليس لرفع السكيل.

## Install

Upload the packaged skill `cinematic-reel-kit-v3.zip` to Claude Skills; enable code execution. For Claude Code, copy the `cinematic-reel-kit` folder to `~/.claude/skills/`. Attach your talking clip and say “make a reel”. The host AI directs the edit; this is not a standalone cloud AI service.

## What changed

- 75 V2 props retained; 12 edits/transitions, 10 camera choices, 5 lighting styles, 15 word-intact caption motions.
- Source-aware indexed director: transcript, pauses, phrase groups, catalogue, plan, compile, audit. Full speech order preserved.
- Host-directed scene selection and camera changes inside a continuing prop.
- Separate caption/brand and transition compositing; source audio stays continuous through visual cuts.
- Draft 540×960 MP4, motion and transition contact sheets, final 1080×1920, cover.
- No design questionnaire; no invented branding; laptop version on request. Explicit existing user branding supported.
- Offline heuristic CLI is available but not equivalent to semantic AI; visual review is required.

See [V3 directing guide](cinematic-reel-kit/references/directing.md), [scene catalogue](cinematic-reel-kit/references/scenes.md), [V2 changelog](CHANGELOG-V2.md) and [V3 changelog](CHANGELOG-V3.md).

## Run locally

From inside the skill folder:

```bash
python3 scripts/setup.py
python3 scripts/make_reel.py input.mp4 new-project --workers 1
```

Supply `--words words.json` or `--srt subtitles.srt` if needed, and `--plan director-plan.json` when the host has authored an indexed plan. The CLI needs a supported Python/Chromium/FFmpeg environment and dependencies; first setup obtains the speech model (~250 MB) and missing packages. For preview-only setup: `python3 scripts/setup.py --preview-only`.

## V2 library and quality

![Actual rendered V2 tree before and after](assets/v2-gallery/tree-before-after.jpg)

All original 25 and 50 symbolic/natural props remain. They are stylized procedural 3D, not photorealistic scans. No fabricated scripture, sacred figures, or portraits of prophets. `quality3d` supports cinematic (default), draft, classic. V3 adds editorial control without replacing those assets.

## Limitations and licences

Transcription can mishear dialect and sacred quotations; verify. Render time depends on hardware and clip duration. Get permission before publishing others' clips. No new music by default; pre-existing music requires isolation and review. The kit's code may be used and changed freely; bundled parts keep licences in [licenses](cinematic-reel-kit/licenses): Three.js, Cairo and Aref Ruqaa fonts, DPDFNet, and GPL-3.0 Robust Video Matting. Keep licences when sharing; deleting person.onnx only disables cutout.
