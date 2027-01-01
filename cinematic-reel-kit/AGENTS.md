اقرأ الملف ده بالكامل قبل أي شغل.

# Cinematic Reel Kit V10.2 — mandatory agent entry point

For every new reel request, this repository is the default production workflow.
Do not require the user to resend the master prompt. Before inspecting the source
or starting processing, open and actually read `SKILL.md`, `README.md`, and the
complete `INSTINCT-PROMPT-V9.1.md` (canonical master; legacy filename).
Read the references listed by `scripts/policy_gate.py PROJECT show`.

## First actions for EACH new project
```bash
export REELKIT_RUNTIME=instinct
python3 scripts/policy_gate.py PROJECT show
# Actually read the full master and listed documents. Then attest truthfully:
python3 scripts/policy_gate.py PROJECT ack --confirm-read I_READ_THE_CURRENT_REEL_POLICY
python3 scripts/policy_gate.py PROJECT check
```
Replace PROJECT with the actual new project directory. The ack creates it.
Use a new project for each video; source bytes are bound to the acknowledgement.
Do not copy an old acknowledgement, invent success, or claim that a hash proves
reading. If the required files change, reread and acknowledge the new version.
If you cannot read them, stop and report the blocker. A missing/stale ack blocks
official transcript entry, Director analysis/compile, and rendering.

## المسار الإلزامي (بالعربي، ومفيش استثناء)

أي ريل في الريبو ده بيتعمل بالترتيب ده وبس:

```
director.py analyze  →  director.py compile  →  render.py typography  →  render.py check  →  render.py final
```

- المشاهد تتكتب من `director.py` من خطة مبنية على كلمات التفريغ. ممنوع أي سكربت يدوي يبني مشاهد.
- `typography` لازم يكون شغال ومخرجاته موجودة. `typography = null` أو ملف تخطيط ناقص = المشروع مرفوض.
- كل مشهد بيتقسم نبضات على توقيت الكلام، وكل نبضة ليها وقت خروج من الشاشة.
- `scripts/pipeline_guard.py` بيرفض المشروع اللي عدّى الرندر من غير دليل director، أو typography مش شغال، أو مشهد من غير نبضات.
- القواعد الكاملة للكابشن في `docs/CAPTION-RULES.md`، وفحوصاتها في `scripts/caption_rules.py`.

### برومبت قصير يتنسخ مع أي فيديو جديد

```
شغّل الريبو ده على الفيديو المرفق بالمسار الإلزامي:
1) policy_gate ack ثم project.py init ثم prep_footage
2) transcribe بمحركين + مقارنة، وعلّم أي كلمة مش متأكد منها
3) audio_prosody لطاقة كل كلمة
4) director.py analyze ثم اكتب خطة المشاهد ثم compile
5) render.py typography ثم render.py check — لازم كل الفحوصات تعدي
6) داشبورد صورة واحدة أراجعها قبل أي رندر
ممنوع: 3D، سطرين كتير على الشاشة، كابشن يسبق الصوت، لون بلا تباين.
```

## Input contract
- Video only: official automatic transcription.
- Video plus raw spoken text: exact manual transcript, no timestamps, punctuation
  or correct sentence splitting required. Save exact UTF-8 text and use the
  official manual transcript/alignment workflow. Do not replace wording with ASR.
- Both converge into the official Director, typography, visuals, QC and renderer.
- The user does not choose scenes, fonts, cuts, transitions or technical settings.
- Do not handwrite project scenes or bypass the Director/proof/renderer.
- Host-directed semantic planning is preferred. The standalone CLI is explicitly
  heuristic and cannot claim semantic/human review.
- Final quality remains cinematic, CPU-only and memory bounded.

The canonical prompt, SKILL and current code govern details. Higher-priority
instructions and explicit per-video user requests still apply. The gate is a
truthful self-attestation + integrity check, not a guarantee of comprehension
or protection from deliberate code edits. Report actual execution only.
