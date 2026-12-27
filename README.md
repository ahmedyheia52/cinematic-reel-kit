# Cinematic Reel Kit

![Sample scenes: 3D objects with Arabic and English text](assets/cover.jpg)

A Claude skill that turns any talking video into a cinematic 9:16 reel, in Arabic or English: word-synced text, 3D scenes, cleaned picture and sound, in your own brand.

Built by **Sharief Abdelmonem · AI Integration Coach** (#ai_with_sharief).

## بالعربي

سكيل لـ Claude بتحوّل أي فيديو كلام لريل سينمائي 9:16 بنص متزامن مع الصوت ومشاهد 3D وبألوان ولوجو البراند بتاعك

**التركيب**

1. نزّل [cinematic-reel-kit.zip](https://github.com/shariefabdelmonem/cinematic-reel-kit/raw/main/cinematic-reel-kit.zip) ومتفكّش الضغط
2. في Claude افتح **Customize → Skills → + Add → Upload skill** وارفع الملف
3. اتأكد إن تشغيل الكود (Code execution) مفعّل
4. ارفع فيديو في محادثة جديدة واكتب: **اعمل الفيديو ده ريل سينمائي**

هتسألك عن الهوية البصرية واللوجو قبل ما تبدأ، ولو معندكش هتختار لك

وهتطلع لك نسختين تلقائي: الريل بملء الشاشة، ونسخة تانية والمونتاج شغال على شاشة لابتوب. وتقدر ترفع صورة اللابتوب بتاعك، ولو عايز الريل بس قولها

**راجع الكلام المكتوب قبل النشر**، خصوصًا في العامية والأسماء والآيات

## Install

1. Download [cinematic-reel-kit.zip](https://github.com/shariefabdelmonem/cinematic-reel-kit/raw/main/cinematic-reel-kit.zip). Do not unzip it.
2. In Claude: **Customize → Skills → + Add → Upload skill**.
3. Make sure code execution is on.
4. Attach a video in a new chat and say: *make this a cinematic reel*.

Claude Code: copy the `cinematic-reel-kit` folder to `~/.claude/skills/`.

## What it does

- Asks about your brand first: logo, colours, handle, sound. It can save a `brand-kit.zip` so you are not asked again
- Builds a readable palette from your logo and prepares it for light, dark and coloured pages
- Aligns every word to the voice, in Arabic, English or both on one line
- 25 animated 3D objects that show the idea behind a sentence
- Removes background music, old captions and scan lines
- Keeps text clear of the caption and buttons that apps draw over a reel
- Delivers two videos every time, plus a cover image and an end card: the full-screen reel, and a second version with the edit playing on a laptop (a ready-made scene or a photo of your own)

## Good to know

- The first run needs internet: Python packages from PyPI and a speech model of about 250 MB from npm. No API key and no GitHub download
- A 40-second reel takes about 9 minutes to render on two CPU cores; the laptop version adds about 4 more. Say "reel only" to skip it
- The speech model misspells dialect words. Review the text before you publish
- Weak or old footage is shown in a card, never enlarged or repaired with AI
- Get permission before you publish other people's clips, and credit the source

## Licences

The kit's own code may be used and changed freely. Bundled parts keep their own licences, in [`cinematic-reel-kit/licenses`](cinematic-reel-kit/licenses): three.js (MIT), Cairo and Aref Ruqaa fonts (OFL), DPDFNet voice model (Apache 2.0), [Robust Video Matting](https://github.com/PeterL1n/RobustVideoMatting) cut-out model (GPL-3.0, half precision). To share without the GPL part, delete `cinematic-reel-kit/models/person.onnx`; only the person cut-out stops working.
