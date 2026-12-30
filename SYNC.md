# Keeping this copy in sync

This is Ahmed's customized copy of the Cinematic Reel Kit by Sharief Abdelmonem.

- Ahmed's repository: https://github.com/ahmedyheia52/cinematic-reel-kit
- Upstream project: https://github.com/shariefabdelmonem/cinematic-reel-kit

This V2 archive includes all 25 original prop names and all 50 symbolic story props.
It was modified and tested locally, not pushed to GitHub. No credentials are included.

## Updating the Git repository

Use a separate branch and keep a backup of your current work. Copy the contents of
the extracted V2 repository into your local clone (not into its `.git` directory).
Review the diff, run the preview test in README.md, and commit the changes.

```bash
git switch -c symbolic-v2
# Copy the updated repository contents here, then:
git status
git diff
git add README.md SYNC.md CHANGELOG-V2.md cinematic-reel-kit assets
git commit -m "Improve symbolic 3D scenes and render workflow"
```

For future upstream updates, fetch the appropriate remote, merge on a separate
branch, resolve any conflicts in engine and scripts, and rerun the previews before
merging or pushing. Do not automatically overwrite V2 files with upstream ones.

## بالعربي

حزمة المجسمات الرمزية الـ50 مدمجة بالفعل مع الـ25 القديمة في النسخة دي.
النسخة محلية ولم تُرفع إلى GitHub. اعمل فرع جديد وراجع الاختلافات قبل الدمج.

V3: local release archives are the deliverables. No remote repository push was made. The V3 update archive is relative to the full V2 release, not the original V1.
