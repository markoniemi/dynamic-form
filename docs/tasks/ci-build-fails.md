---
id: ci-build-fails
status: in_review
priority: high
kind: bug
branch: bug/ci-build-fails
pr: https://github.com/markoniemi/dynamic-form/pull/4
---

fix playwright fail in CI build.

## AI review

- round 1: reviewers: `code-review` (low) returned no output, skipped with a note; self-review of the diff (no other reviewer resolved). 1 line changed, 0 findings. base: up to date (branch cut from `origin/master`).

## How to review

1. Open https://github.com/markoniemi/dynamic-form/pull/4: the one-line diff in `.github/workflows/maven-build.yaml`, `libvpx9` replaced by `libvpx12`.
2. The checks on the request are green: both `build` runs passed, including the step that failed before (`Install Playwright browser dependencies`). Run ids 50098726932 and 50098742324.
3. Not run locally: the step is apt on the Ubuntu runner only. The green checks are the proof.
