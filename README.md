# Cinematic Reel Kit

![Actual V2 engine render: tree before and after](assets/v2-gallery/tree-before-after.jpg)

A Claude skill that turns any talking video into a cinematic 9:16 reel, in Arabic or English: word-synced text, 3D scenes, cleaned picture and sound, in your own brand.

Built by **Sharief Abdelmonem · AI Integration Coach** (#ai_with_sharief).

## بالعربي

سكيل لـ Claude بتحوّل أي فيديو كلام لريل سينمائي 9:16 بنص متزامن مع الصوت ومشاهد 3D وبألوان ولوجو البراند بتاعك

**التركيب**

1. استخدم ملف الإصدار المعدّل `cinematic-reel-kit-v2.zip` (ملف السكيل فقط) ومتفكّش الضغط. ملف الريبو الكامل مختلف.
2. في Claude افتح **Customize → Skills → + Add → Upload skill** وارفع الملف
3. اتأكد إن تشغيل الكود (Code execution) مفعّل
4. ارفع فيديو في محادثة جديدة واكتب: **اعمل الفيديو ده ريل سينمائي**

هتسألك عن الهوية البصرية واللوجو قبل ما تبدأ، ولو معندكش هتختار لك

وهتطلع لك نسختين تلقائي: الريل بملء الشاشة، ونسخة تانية والمونتاج شغال على شاشة لابتوب. وتقدر ترفع صورة اللابتوب بتاعك، ولو عايز الريل بس قولها

**راجع الكلام المكتوب قبل النشر**، خصوصًا في العامية والأسماء والآيات

## Install

1. Use the packaged V2 skill, `cinematic-reel-kit-v2.zip`. Do not unzip it. The full repository archive is for local development, not skill upload.
2. In Claude: **Customize → Skills → + Add → Upload skill**.
3. Make sure code execution is on.
4. Attach a video in a new chat and say: *make this a cinematic reel*.

Claude Code: copy the `cinematic-reel-kit` folder to `~/.claude/skills/`.

## What it does

- Asks about your brand first: logo, colours, handle, sound. It can save a `brand-kit.zip` so you are not asked again
- Builds a readable palette from your logo and prepares it for light, dark and coloured pages
- Aligns every word to the voice, in Arabic, English or both on one line
- 75 animated 3D objects: the original 25 plus 50 symbolic scenes for faith, stories, nature, patience, renewal and provision
- Removes background music, old captions and scan lines
- Keeps text clear of the caption and buttons that apps draw over a reel
- Delivers two videos every time, plus a cover image and an end card: the full-screen reel, and a second version with the edit playing on a laptop (a ready-made scene or a photo of your own)

## V2 — symbolic storytelling

- Rebuilt tree, plants, hands, book, candles, heart, boats, soil and waves; textured materials, natural silhouettes, animated weather.
- Warm/cool lighting, soft shadows, filmic tone mapping, calmer cameras, automatic framing and adaptive story timing.
- All 75 prop names remain available. See [scene reference](cinematic-reel-kit/references/scenes.md) for the full catalogue.
- Choose `"quality3d": "cinematic"` (default), `"draft"` (faster, no shadow maps) or `"classic"` (legacy lighting and framing; updated models remain).
- These are stylized procedural 3D illustrations, not photorealistic scan assets. No fabricated scripture, sacred figures or portraits of prophets.

### Preview the actual engine without a source clip

From inside the skill directory:

```bash
python3 scripts/setup.py --preview-only
python3 scripts/preview_props.py --only tree_storm seed_grow heart_heal --samples 3
python3 scripts/preview_props.py --output prop-gallery --samples 2 --seek-test
```

The preview writes 1080×1920 frames, contact sheets and a diagnostic JSON. This repository also includes [rendered contact sheets](assets/v2-gallery/) and [V2 changes](CHANGELOG-V2.md). A WebGL2-compatible Chromium is required; set `REELKIT_CHROME` to the browser executable if auto-detection fails.

## Good to know

- The first run needs internet: Python packages from PyPI and a speech model of about 250 MB from npm. No API key and no GitHub download
- Rendering time varies with hardware and scene complexity. The V2 cinematic mode adds shadows and detailed geometry; use draft mode for faster previews. Say "reel only" to skip the laptop version.
- The speech model misspells dialect words. Review the text before you publish
- Weak or old footage is shown in a card, never enlarged or repaired with AI
- Get permission before you publish other people's clips, and credit the source

## Licences

The kit's own code may be used and changed freely. Bundled parts keep their own licences, in [`cinematic-reel-kit/licenses`](cinematic-reel-kit/licenses): three.js (MIT), Cairo and Aref Ruqaa fonts (OFL), DPDFNet voice model (Apache 2.0), [Robust Video Matting](https://github.com/PeterL1n/RobustVideoMatting) cut-out model (GPL-3.0, half precision). To share without the GPL part, delete `cinematic-reel-kit/models/person.onnx`; only the person cut-out stops working.
