# Plan: every repository holds the supply-chain measures

What is not built yet of a plan of 2026-11-05: the repositories that still lack a measure. What
is built stands in the code and the docs of honeyglass/actions, the supply check in
[supply-check/README.md](../../supply-check/README.md) and its
[reference](../../supply-check/REFERENCE.md), so this file does not repeat it.

The lines below are copied from that plan. The line of blog went out, since blog holds every
measure today. The other three repositories were read again on 2026-12-28 and still have the gaps
their lines name.

"The template" stands here for what a new honeyglass repository starts with: the pnpm settings
the supply check asks for, pnpm pinned by its hash, Dependabot's three days, the supply check in
CI and a 'SECURITY.md'.

## 1. Bring every repository up

**Every current repository ends up with the template's measures (the person, 2026-11-05: "auf
jeden fall sollen alle aktuellen repos gleichgezogen werden").** The gaps:

- mock.man: `allowBuilds` as one install shows (nx, swc and esbuild ship install scripts), pnpm
  by hash, Dependabot, a CI workflow with the supply check, 'SECURITY.md'. Blocked: its
  `@mockman/msw-internals` points at a local msw fork that no longer exists, so no install works;
  decided 2026-10-30, at the person's ask, to vendor the nine functions it imports into
  'vendor/msw-internals/' with 'vendor/UPSTREAM' naming the msw release and its SHA256, after
  checking whether msw's own 'msw/lib/core/…' paths export them.
- lab: the supply check in CI.
- bisku.io: everything; it becomes a repository of its own first.
- In each: one `pnpm install` with `strictDepBuilds` shows the builds it needs.
