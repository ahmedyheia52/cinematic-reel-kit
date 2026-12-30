# Keeping this copy in sync

This repo is Ahmed's own copy of the Cinematic Reel Kit by Sharief Abdelmonem.
Videos are built from this repo, not from a separate copy of the original.

- This repo: https://github.com/ahmedyheia52/cinematic-reel-kit
- The original kit (upstream): https://github.com/shariefabdelmonem/cinematic-reel-kit

The local clone is at `/workspace/cinematic-reel-kit`. Its `origin` is the original kit, so a
`git fetch origin` there picks up new commits from Sharief. Pushing goes to this repo by URL.

## Before every video: pull the newest kit

```
cd /workspace/cinematic-reel-kit
git fetch origin
git merge origin/main
git push git@github.com:ahmedyheia52/cinematic-reel-kit.git main
```

`git merge` keeps this repo's own commits (like this file) on top of the upstream ones.
If upstream rewrites history, use `git rebase origin/main` instead.

The push uses an SSH deploy key on this machine (`~/.ssh/id_ed25519_kit`) that has write
access to this repo only. Nothing else on the GitHub account is reachable with it.

## What is not here

The story pack Ahmed sent on Dec 30 (props.js and core3d.js with SYMBOLIC_PROPS, 50 extra
props in 8 groups) is **not** merged into this repo. It waits for his approval.

## بالعربي

ده ريبو أحمد الخاص بنسخة الكيت. قبل أي فيديو: `git fetch origin` ثم `git merge origin/main`
ثم `git push` لريبو أحمد. حزمة الـ50 مجسم الجديدة لسه مش مدموجة هنا.
