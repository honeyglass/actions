# CLAUDE.md

CI runs on Linux only: every workflow job runs on `ubuntu-latest`. The supply check enforces it
with `ALLOWED_RUNNERS` in `supply-check/core/runners.ts`, and only the person adds a runner to
that list. macOS runs stay local, on the developer's machine.
