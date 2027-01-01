/**
 * The supply check through '@honeyglass/actions/supply-check': every allowed and refused form of a
 * dependency file as one row, against excerpts of real lockfiles and of a templates/repo folder.
 *
 * The rows came with the check from the repository that first held it, so each hit's file,
 * field, value and reason stays as asserted there.
 * The check of the Dependabot workflows runs against a fake GitHub as the compare's rows do, its
 * program's check command in temp git repositories with every request sent to a closed port, and
 * the fetch port of CI against a server on this machine. The Node versions the action sets up are
 * read from the text of its action.yml, as no test here runs an action.
 * Run with `pnpm test`, which runs the committed build in 'dist/' through the package's own name.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { isRefusal, readRefusal } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { parse } from 'yaml';
import { z } from 'zod';
import type { Fetch, PathKind, SupplyHit } from '@honeyglass/actions/supply-check';
import {
  CONVERSIONS,
  conversionHits,
  hitLine,
  isAttributesFile,
  isSupplyFile,
  isWorkflowFile,
  kindsIn,
  supplyHits,
  workflowHits,
} from '@honeyglass/actions/supply-check';
import { nodeFetch } from '../../dist/supply-check/ci/tracked.js';

const PNPM =
  'pnpm@12.31.0+sha512.90cdfee8c65ef9820815252693b0ca14d16bb15283fb5729d82b37dc33c46f69a0dc2539c0cca8a7f737a5a1e20a351d630611ce0809504f824daa7e36f4b9d0';
// A package's sha512 stand-in of the length pnpm writes, as the check reads a hash by its form.
const sri = (letter: string) => `sha512-${letter.repeat(86)}==`;
// A templates/repo/pnpm-workspace.yaml as its repository holds it, with the
// ignorePnpmfile it takes on in A2
const TEMPLATE_WORKSPACE = `# pnpm reads its settings from this file, not from package.json. Every rule here is
# also explained in SECURITY.md.

# A version has to be three days old before pnpm resolves it. A compromised release is
# usually found and pulled within hours, so a fresh one never reaches this repository.
# Dependabot waits the same three days before it opens a pull request for a version
# update, see .github/dependabot.yml.
minimumReleaseAge: 4320

# No dependency runs an install script. pnpm blocks them unless a package is approved
# under allowBuilds, and the list stays empty on purpose. strictDepBuilds turns a script
# that would have been skipped into an install that fails, so nothing is silently ignored.
allowBuilds: {}
strictDepBuilds: true

# Only a dependency named in package.json may come from a git repository or a tarball URL.
# Every package below it comes from the registry, so no package deep in the tree can fetch
# code from a host nobody chose.
blockExoticSubdeps: true

# A version published with weaker proof of its origin than the versions before it fails the
# install. A package that came from its project's CI through trusted publishing and suddenly
# comes from a plain token is what a stolen npm token looks like.
trustPolicy: no-downgrade

# pnpm loads no .pnpmfile.cjs, whose code would run at every install.
ignorePnpmfile: true
`;
// A templates/repo/package.json as its repository holds it
const TEMPLATE_MANIFEST = JSON.stringify(
  {
    private: true,
    packageManager: PNPM,
    scripts: { format: 'prettier --write .', 'format:check': 'prettier --check .' },
    devDependencies: { 'lint-staged': '17.6.0', prettier: '3.9.10' },
    'lint-staged': { '*': 'prettier --write --ignore-unknown' },
  },
  null,
  2,
);
// the template's settings without its comments, which a row widens or cuts
const SETTINGS = `minimumReleaseAge: 4320
allowBuilds: {}
strictDepBuilds: true
blockExoticSubdeps: true
trustPolicy: no-downgrade
ignorePnpmfile: true
`;
// a path in a node_modules folder, refused by its path alone
const IN_MODULES =
  'a path in a node_modules folder, from which Node loads packages and which only the install may fill';
// A repository's own pnpm-workspace.yaml: two workspace packages above the template's settings
const OWN_WORKSPACE = `packages:\n  - sandbox-manager\n  - permission-manager\n${SETTINGS}`;
// A repository's own pnpm-lock.yaml, cut: the document pnpm keeps for itself with packageManager set,
// then the project's, with an npm: alias and peer suffixes nested two deep
const OWN_LOCKFILE = `---
lockfileVersion: '9.0'

importers:

  .:
    configDependencies: {}
    packageManagerDependencies:
      pnpm:
        specifier: 12.9.0
        version: 12.9.0

packages:

  '@pnpm/exe.darwin-arm64@12.9.0':
    resolution: {integrity: ${sri('A')}}
    cpu: [arm64]
    os: [darwin]

  pnpm@12.9.0:
    resolution: {integrity: ${sri('B')}}
    engines: {node: '>=18.*'}
    hasBin: true

snapshots:

  '@pnpm/exe.darwin-arm64@12.9.0':
    optional: true

  pnpm@12.9.0:
    optionalDependencies:
      '@pnpm/exe.darwin-arm64': 12.9.0

---
lockfileVersion: '9.0'

settings:
  autoInstallPeers: true
  excludeLinksFromLockfile: false

importers:

  .:
    dependencies:
      zod:
        specifier: 4.6.5
        version: 4.6.5
    devDependencies:
      eslint-plugin-zod:
        specifier: 5.0.0
        version: 5.0.0(@typescript/typescript6@6.0.2)(eslint@10.12.0(jiti@2.6.1)(supports-color@10.2.2))(supports-color@10.2.2)(zod@4.6.5)
      typescript:
        specifier: npm:@typescript/typescript6@6.0.2
        version: '@typescript/typescript6@6.0.2'

  sandbox-manager:
    dependencies:
      zod:
        specifier: 4.6.5
        version: 4.6.5

packages:

  '@typescript/typescript6@6.0.2':
    resolution: {integrity: ${sri('C')}}
    hasBin: true

  eslint-plugin-zod@5.0.0:
    resolution: {integrity: ${sri('D')}}
    engines: {node: ^20.19 || ^22.12 || >=24}
    peerDependencies:
      eslint: ^9 || ^10
      zod: ^4
    peerDependenciesMeta:
      eslint:
        optional: true

  typescript@6.0.3:
    resolution: {integrity: ${sri('E')}}
    engines: {node: '>=14.17'}
    hasBin: true

snapshots:

  '@typescript/typescript6@6.0.2':
    dependencies:
      '@typescript/old': typescript@6.0.3

  eslint-plugin-zod@5.0.0(@typescript/typescript6@6.0.2)(eslint@10.12.0(jiti@2.6.1)(supports-color@10.2.2))(supports-color@10.2.2)(zod@4.6.5):
    optionalDependencies:
      eslint: 10.12.0(jiti@2.6.1)(supports-color@10.2.2)
      zod: 4.6.5
    transitivePeerDependencies:
      - supports-color

  typescript@6.0.3: {}

  zod@4.6.5: {}
`;
// blog's pnpm-lock.yaml, cut: ranges as specifiers, a bundled and a deprecated package, a libc string
const BLOG_LOCKFILE = `lockfileVersion: '9.0'

settings:
  autoInstallPeers: true
  excludeLinksFromLockfile: false

importers:

  .:
    dependencies:
      astro:
        specifier: ^7.3.8
        version: 7.3.8(@astrojs/markdown-remark@7.3.2(supports-color@10.2.2))(@types/node@26.6.5)(esbuild@0.28.2)(jiti@2.7.0)(yaml@2.9.1)
      '@tailwindcss/vite':
        specifier: ^4.3.3
        version: 4.3.3(vite@8.3.4(@types/node@26.6.5)(esbuild@0.28.2)(jiti@2.7.0)(yaml@2.9.1))

packages:

  '@tailwindcss/oxide-wasm32-wasi@4.3.3':
    resolution: {integrity: ${sri('F')}}
    engines: {node: '>=14.0.0'}
    cpu: [wasm32]
    bundledDependencies:
      - '@napi-rs/wasm-runtime'

  glob@10.5.0:
    resolution: {integrity: ${sri('G')}}
    deprecated: Old versions of glob are not supported.

  sass-embedded-linux-x64@1.93.2:
    resolution: {integrity: ${sri('H')}}
    os: [linux]
    libc: glibc
`;
// a lockfile of one importer at packages/a, its `kind` of dependencies holding the entry's lines
const lockfileWith = (entry: string, kind = 'dependencies') => `lockfileVersion: '9.0'

importers:

  packages/a:
    ${kind}:
${entry}
`;
// a lockfile entry whose specifier and version are the two values
const entryOf = (specifier: string, version: string) =>
  `      x:\n        specifier: ${specifier}\n        version: ${version}`;
// a package.json whose dependency 'x' of `field` has the value
const manifestWith = (value: string, field = 'dependencies', name = 'x') =>
  JSON.stringify({ [field]: { [name]: value } });
// a package.json that names honeyglass/<repository> at `sha` under its own name, as a pin is bound
const pinnedManifest = (repository: string, sha: string) =>
  manifestWith(
    `github:honeyglass/${repository}#${sha}`,
    'dependencies',
    `@honeyglass/${repository}`,
  );
// The paths the tree holds beside the staged files, by their git mode: two workspace packages, a
// folder of scripts, a symlink 'up' that leads back to the top level, and a folder eslint-config.
const TRACKED: Record<string, string> = {
  'packages/a/index.ts': '100644',
  'packages/b/index.ts': '100644',
  'plugins/astro/scripts/port-check.sh': '100755',
  up: '120000',
  'eslint-config/index.js': '100644',
};
// a token's shape, built at run time, so no secret scanner meets one in this file
const TOKEN = `npm_${'x'.repeat(36)}`;

// The repository whose entry of the git sources binds @honeyglass/utils and @honeyglass/adx, the
// two every pinning row names, so a row tests the form and not the binding unless it says so.
const PINNING = 'honeyglass/oriko';
// the reason of a git source PINNING's entry does not bind to the name it stands under
const UNBOUND_PINNING =
  'a git source this repository may not use under this name; it may use @honeyglass/utils from github:honeyglass/utils and @honeyglass/adx from github:honeyglass/adx alone';

type Row = {
  what: string;
  files: Record<string, string>;
  modes?: Record<string, string>;
  deleted?: string[];
  repository?: string;
  fetch?: Fetch;
  sleep?: (ms: number) => Promise<void>;
  token?: string;
  hits: Partial<SupplyHit>[];
};

// What the tree holds at a path: TRACKED's file or symlink, or a folder that holds one.
const kindOf = async (path: string): Promise<PathKind | undefined> => {
  const mode = TRACKED[path];
  if (mode !== undefined) return mode === '120000' ? 'link' : 'file';
  return Object.keys(TRACKED).some(tracked => tracked.startsWith(`${path}/`))
    ? 'folder'
    : undefined;
};

// Commits of honeyglass/utils: main's head, one main holds below it, a fork's that GitHub serves
// under the repository's URL too, a fork's made on main's head, and one GitHub does not know.
const HEAD = '2'.repeat(40);
const BEHIND = '1'.repeat(40);
const FORK = 'f'.repeat(40);
const AHEAD = 'a'.repeat(40);
const UNKNOWN = 'e'.repeat(40);
const CODELOAD = 'https://codeload.github.com/honeyglass/utils/tar.gz/';
const COMPARE = 'https://api.github.com/repos/honeyglass/utils/compare/main...';
// Commits of honeyglass/adx: main's head, and a fork's that GitHub serves under its URL too.
// adx knows none of utils' commits, so HEAD pinned as adx is a commit GitHub does not know
// there.
const ADX_HEAD = '3'.repeat(40);
const ADX_FORK = 'c'.repeat(40);
const ADX_CODELOAD = 'https://codeload.github.com/honeyglass/adx/tar.gz/';
const ADX_COMPARE = 'https://api.github.com/repos/honeyglass/adx/compare/main...';
const SOMEONE_CODELOAD = 'https://codeload.github.com/someone/utils/tar.gz/';
// The reasons whose repository a row checks: the one the value is about, or every allowed one.
const OFF_ADX_MAIN =
  "a commit GitHub's API does not place on the main branch of honeyglass/adx, such as a fork's, which GitHub serves under the repository's URL too";
const OFF_UTILS_MAIN =
  "a commit GitHub's API does not place on the main branch of honeyglass/utils, such as a fork's, which GitHub serves under the repository's URL too";
const OTHER_ADX_COMMIT =
  'a version and a specifier that do not name the same commit of github:honeyglass/adx';
const UNKNOWN_FORM =
  'neither a registry version or range, an npm: alias, workspace:, catalog:, a link: inside the repository nor a full commit of a git source';
const UNKNOWN_PEER =
  'neither registry ranges and dist-tags, an npm: alias to a registry range nor a full commit of a git source';
const UNKNOWN_NAME = 'no npm package name, of which pnpm makes a folder below node_modules';
const WEAK_INTEGRITY = 'no sha512 integrity, by which pnpm checks the bytes it fetched';
// a lockfile of one registry package whose own peer range on `name` is `range`
const peerLockfile = (range: string, name = 'react') =>
  `lockfileVersion: '9.0'\n\npackages:\n\n  foo@1.0.0:\n    resolution: {integrity: ${sri('A')}}\n    peerDependencies:\n      '${name}': '${range}'\n`;
// a URL whose user info a hit masks, in its value and in its field's path
const SECRET_URL = 'https://me:secretpw@evil.example/x';
const MASKED_URL = 'https://***@evil.example/x';
// a lockfile whose root names its one dependency `name`
const namedLockfile = (name: string) =>
  `lockfileVersion: '9.0'\nimporters:\n  .:\n    dependencies:\n      '${name}':\n        specifier: 1.0.0\n        version: 1.0.0\n`;
// GitHub's compare of main with each commit, as its API answers without a token: main's head and
// an unknown commit as the person measured them on 2026-11-10, the others as GitHub documents them.
const COMPARED: Record<string, string> = {
  [`${COMPARE}${HEAD}`]: '{"status":"identical","ahead_by":0,"behind_by":0}',
  [`${COMPARE}${BEHIND}`]: '{"status":"behind","ahead_by":0,"behind_by":3}',
  [`${COMPARE}${FORK}`]: '{"status":"diverged","ahead_by":1,"behind_by":2}',
  [`${COMPARE}${AHEAD}`]: '{"status":"ahead","ahead_by":1,"behind_by":0}',
  [`${ADX_COMPARE}${ADX_HEAD}`]: '{"status":"identical","ahead_by":0,"behind_by":0}',
  [`${ADX_COMPARE}${ADX_FORK}`]: '{"status":"diverged","ahead_by":1,"behind_by":2}',
};
// a wait that never ends, so every fetch answers before the deadline
const idle = () => new Promise<void>(() => {});
const github: Fetch = async url => {
  const text = COMPARED[url];
  return text === undefined
    ? { status: 404, headers: {}, text: '{"message":"Not Found","status":"404"}' }
    : { status: 200, headers: {}, text };
};
// a lockfile whose root depends on honeyglass/utils at `sha`, as pnpm 12.9.0 wrote one for the
// person on 2026-11-10
const pinnedLockfile = (sha: string) => `lockfileVersion: '9.0'

importers:

  .:
    dependencies:
      '@honeyglass/utils':
        specifier: github:honeyglass/utils#${sha}
        version: ${CODELOAD}${sha}

packages:

  '@honeyglass/utils@${CODELOAD}${sha}':
    resolution: {gitHosted: true, integrity: ${sri('I')}, tarball: ${CODELOAD}${sha}}
    version: 0.0.0

snapshots:

  '@honeyglass/utils@${CODELOAD}${sha}': {}
`;
// the fields of pinnedLockfile that name the commit, in the order the check reports them
const pinnedFields = (sha: string, url = `${CODELOAD}${sha}`) => [
  'importers.".".dependencies.@honeyglass/utils.specifier',
  'importers.".".dependencies.@honeyglass/utils.version',
  `packages.${JSON.stringify(`@honeyglass/utils@${url}`)}`,
  `packages.${JSON.stringify(`@honeyglass/utils@${url}`)}.resolution.tarball`,
  `snapshots.${JSON.stringify(`@honeyglass/utils@${url}`)}`,
];
// The peer suffix adx's key and version carry for its peers, utils at `utils` and zod 4.6.5.
const adxPeers = (utils: string) => `(@honeyglass/utils@${CODELOAD}${utils})(zod@4.6.5)`;
// The lockfile recorded in tests/fixtures/adx-install/, with stand-ins for its commits and
// integrity hashes and without its settings, so a row can vary each sha: its root depends on
// honeyglass/adx at `sha` and on its peers honeyglass/utils at `utils` and zod.
const adxLockfile = (sha: string, utils = HEAD) => `lockfileVersion: '9.0'

importers:

  .:
    dependencies:
      '@honeyglass/adx':
        specifier: github:honeyglass/adx#${sha}
        version: ${ADX_CODELOAD}${sha}${adxPeers(utils)}
      '@honeyglass/utils':
        specifier: github:honeyglass/utils#${utils}
        version: ${CODELOAD}${utils}
      zod:
        specifier: 4.6.5
        version: 4.6.5

packages:

  '@honeyglass/adx@${ADX_CODELOAD}${sha}':
    resolution: {gitHosted: true, integrity: ${sri('J')}, tarball: ${ADX_CODELOAD}${sha}}
    version: 0.0.0
    engines: {node: '>=24'}
    hasBin: true
    peerDependencies:
      '@honeyglass/utils': github:honeyglass/utils#${utils}
      zod: ^4.6.5

  '@honeyglass/utils@${CODELOAD}${utils}':
    resolution: {gitHosted: true, integrity: ${sri('I')}, tarball: ${CODELOAD}${utils}}
    version: 0.0.0

  rxjs@7.8.2:
    resolution: {integrity: ${sri('L')}}

  tslib@2.9.1:
    resolution: {integrity: ${sri('M')}}

  unbash@6.0.5:
    resolution: {integrity: ${sri('N')}}
    engines: {node: '>=14'}

  zod@4.6.5:
    resolution: {integrity: ${sri('K')}}

snapshots:

  '@honeyglass/adx@${ADX_CODELOAD}${sha}${adxPeers(utils)}':
    dependencies:
      '@honeyglass/utils': ${CODELOAD}${utils}
      rxjs: 7.8.2
      unbash: 6.0.5
      zod: 4.6.5

  '@honeyglass/utils@${CODELOAD}${utils}': {}

  rxjs@7.8.2:
    dependencies:
      tslib: 2.9.1

  tslib@2.9.1: {}

  unbash@6.0.5: {}

  zod@4.6.5: {}
`;
// a package.json that names adx at `sha` and its peers, utils at `utils` and zod, directly
const adxManifest = (sha: string, utils = HEAD) =>
  JSON.stringify({
    dependencies: {
      '@honeyglass/adx': `github:honeyglass/adx#${sha}`,
      '@honeyglass/utils': `github:honeyglass/utils#${utils}`,
      zod: '4.6.5',
    },
  });
// the fields of adxLockfile that name adx's commit, in the order the check reports them; its
// version and snapshot key name utils' commit too, in their peer suffix
const adxFields = (sha: string, utils = HEAD) => [
  'importers.".".dependencies.@honeyglass/adx.specifier',
  'importers.".".dependencies.@honeyglass/adx.version',
  `packages.${JSON.stringify(`@honeyglass/adx@${ADX_CODELOAD}${sha}`)}`,
  `packages.${JSON.stringify(`@honeyglass/adx@${ADX_CODELOAD}${sha}`)}.resolution.tarball`,
  `snapshots.${JSON.stringify(`@honeyglass/adx@${ADX_CODELOAD}${sha}${adxPeers(utils)}`)}`,
];
// the fields of adxLockfile that name utils' commit, adx's peer suffixes and peer range among
// them, in order
const peerFields = (sha: string, utils: string) => [
  adxFields(sha, utils)[1],
  ...pinnedFields(utils).slice(0, 2),
  `${adxFields(sha, utils)[2]}.peerDependencies.@honeyglass/utils`,
  ...pinnedFields(utils).slice(2, 4),
  adxFields(sha, utils)[4],
  pinnedFields(utils)[4],
  `${adxFields(sha, utils)[4]}.dependencies.@honeyglass/utils`,
];

const hitsOf = ({
  files,
  modes = {},
  deleted = [],
  repository = PINNING,
  fetch = github,
  sleep = idle,
  token,
}: Omit<Row, 'what' | 'hits'>) =>
  supplyHits({
    staged: Object.entries(files).map(([path, text]) => ({
      path,
      mode: modes[path] ?? '100644',
      text,
    })),
    deleted,
    kindOf,
    repository,
    fetch,
    sleep,
    token,
  });

// the hits as a commit tool asks them, without GitHub's API, for PINNING unless a row names
// another repository
const localHitsOf = (files: Record<string, string>, repository: string | undefined = PINNING) =>
  supplyHits({
    staged: Object.entries(files).map(([path, text]) => ({ path, mode: '100644', text })),
    deleted: [],
    kindOf,
    repository,
    formOnly: true,
  });

// a staged symlink at `path`, whose text is its target
const symlinked = (path: string, target: string) => ({
  files: { [path]: target },
  modes: { [path]: '120000' },
});

/**
 * Asserts the hits in number and order, each by the fields its expected hit names.
 *
 * A refusal fails the assertion, as the caller then reads no hits at all.
 */
const assertHits = (answer: SupplyHit[] | Refusal, expected: Partial<SupplyHit>[]) => {
  assert.ok(Array.isArray(answer), `a refusal in place of hits: ${JSON.stringify(answer)}`);
  const named = answer.map((hit, i) =>
    Object.fromEntries(
      Object.entries(hit).filter(([key]) => Object.hasOwn(expected[i] ?? {}, key)),
    ),
  );
  assert.deepEqual(named, expected);
};

/**
 * Asserts that the check's time on the files of a size grows less than quadratically with the
 * size: on n times the size it takes less than n to the power 1.5 times as long, where a cost that
 * grows with the size takes n times and one that grows with its square n²; for n = 16 that is 64,
 * between 16 and 256.
 *
 * The time is the CPU time of the main thread, which leaves out the time other processes held the
 * core and the work of V8's helper threads, and a ratio of two such times does not depend on how
 * fast the machine is. On Linux that clock moves in steps of about 1 ms, more than a small input
 * takes, so each time repeats the call until the clock passed 50 ms and counts the time per call:
 * a step then moves it by 2 % at most. A clock that does not get there in 100000 calls, as one
 * that reads nothing, fails with its own message. Each round times both sizes in turn and keeps
 * each size's least time, as a pause only adds time; the first round below the bound passes, and
 * a growth above it fails after five rounds.
 */
const assertSubquadratic = async (
  filesOf: (size: number) => Record<string, string>,
  small: number,
  large: number,
) => {
  const timeOf = async (files: Record<string, string>) => {
    const before = process.threadCpuUsage();
    let calls = 0;
    let spent = 0;
    while (spent < 50_000 && calls < 100_000) {
      await localHitsOf(files);
      calls += 1;
      const { user, system } = process.threadCpuUsage(before);
      spent = user + system;
    }
    assert.ok(
      spent >= 50_000,
      `the main thread's CPU clock read ${spent} µs in ${calls} calls, short of 50000 µs, so it cannot time the check`,
    );
    return spent / calls;
  };
  const smallFiles = filesOf(small);
  const largeFiles = filesOf(large);
  const bound = (large / small) ** 1.5;
  let smallTime = Infinity;
  let largeTime = Infinity;
  for (let round = 0; round < 5; round++) {
    smallTime = Math.min(smallTime, await timeOf(smallFiles));
    largeTime = Math.min(largeTime, await timeOf(largeFiles));
    if (largeTime / smallTime < bound) return;
  }
  assert.fail(
    `${large} took ${(largeTime / smallTime).toFixed(1)} times as long as ${small}, more than ${bound.toFixed(1)}`,
  );
};

const passing: Omit<Row, 'hits'>[] = [
  {
    what: "a repository's own lockfile, both documents",
    files: { 'pnpm-lock.yaml': OWN_LOCKFILE },
  },
  { what: "blog's lockfile of ranges", files: { 'pnpm-lock.yaml': BLOG_LOCKFILE } },
  {
    what: "the template's pnpm-workspace.yaml in any repository",
    files: { 'pnpm-workspace.yaml': TEMPLATE_WORKSPACE },
  },
  {
    what: "templates/repo's own pnpm-workspace.yaml, which holds the template exactly",
    files: { 'templates/repo/pnpm-workspace.yaml': TEMPLATE_WORKSPACE },
  },
  {
    what: "templates/repo's own package.json, with the template's packageManager",
    files: { 'templates/repo/package.json': TEMPLATE_MANIFEST },
  },
  {
    what: "a repository's own pnpm-workspace.yaml",
    files: { 'pnpm-workspace.yaml': OWN_WORKSPACE },
  },
  ...[
    '1.2.3',
    '^1.2.3',
    '~0.8.0',
    '>=1.0.0 <2.0.0',
    '1.x',
    '*',
    '1.2.3 - 2.0.0',
    '^18.0.0 || ^20.0.0',
    '4.0.0-beta.0',
    'npm:@typescript/typescript6@6.0.2',
    'npm:typescript@7.0.2',
    'workspace:*',
    'workspace:^',
    'workspace:^1.2.3',
    'catalog:',
    'catalog:react18',
    'link:../b',
  ].map(value => ({
    what: `the dependency value ${value}`,
    files: { 'packages/a/package.json': manifestWith(value) },
  })),
  {
    what: 'a peer dependency range and a resolution of the registry',
    files: {
      'package.json': JSON.stringify({
        peerDependencies: { eslint: '>=9' },
        resolutions: { a: '1.2.3' },
      }),
    },
  },
  {
    what: 'workspace globs inside the repository, a negated one too',
    files: {
      'pnpm-workspace.yaml': `packages:\n  - 'packages/*'\n  - '!**/test/**'\n${SETTINGS}`,
    },
  },
  {
    what: 'catalogs of registry ranges',
    files: {
      'pnpm-workspace.yaml': `catalog:\n  react: ^18.0.0\ncatalogs:\n  old:\n    react: npm:react@17.0.2\n${SETTINGS}`,
    },
  },
  {
    what: "a lockfile importer's workspace dependency linked to a tracked folder",
    files: { 'pnpm-lock.yaml': lockfileWith(entryOf('workspace:*', 'link:../b')) },
  },
  {
    what: 'a dependency on a commit that lies on the main branch of honeyglass/utils',
    files: { 'package.json': pinnedManifest('utils', BEHIND) },
  },
  {
    what: "a lockfile that pins honeyglass/utils at main's head",
    files: { 'pnpm-lock.yaml': pinnedLockfile(HEAD) },
  },
  {
    what: 'a dependency on a commit that lies on the main branch of honeyglass/adx',
    files: { 'package.json': pinnedManifest('adx', ADX_HEAD) },
  },
  {
    what: "honeyglass/adx at main's head with its peers on honeyglass/utils and zod",
    files: { 'package.json': adxManifest(ADX_HEAD), 'pnpm-lock.yaml': adxLockfile(ADX_HEAD) },
  },
  {
    what: "a package's own peer ranges as the lockfile holds them, a dist-tag and npm: aliases among them",
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\n\npackages:\n\n  foo@1.0.0:\n    resolution: {integrity: ${sri('A')}}\n    peerDependencies:\n${[
        '>=3.0.0 || >=4.0.0 || insiders',
        '^16||^17||^18||^19',
        '>= 5.0.0-beta.1 < 6',
        '*',
        'x',
        'npm:typescript@>=7.1.0-dev.20261009.1 || >=7.1.0-beta <7.1.0-dev',
        'npm:@scope/pkg@^1.2.3',
      ]
        .map((range, i) => `      p${i}: '${range}'\n`)
        .join('')}      '@honeyglass/utils': 'github:honeyglass/utils#${HEAD}'\n`,
    },
  },
  {
    what: "a catalog's pinned version as its tarball alone",
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\n\ncatalogs:\n  default:\n    '@honeyglass/utils':\n      specifier: github:honeyglass/utils#${HEAD}\n      version: ${CODELOAD}${HEAD}\n`,
    },
  },
  {
    what: "blog's approved builds and hoisted name, for blog alone",
    files: {
      'pnpm-workspace.yaml': `${SETTINGS}publicHoistPattern:\n  - cookie\n`.replace(
        'allowBuilds: {}',
        'allowBuilds:\n  esbuild: true\n  workerd: true',
      ),
    },
    repository: 'honeyglass/blog',
  },
  // pnpm 12.31.0 reads each of these as false, and runs no build script for it
  ...[
    { builds: 'a build set to false', directive: '', entries: 'nx: false' },
    { builds: 'two builds set to false', directive: '', entries: 'nx: false\n  esbuild: false' },
    { builds: 'a build set to False', directive: '', entries: 'nx: False' },
    { builds: 'a build set to FALSE', directive: '', entries: 'nx: FALSE' },
    {
      builds: 'a build set to off under a %YAML 1.1 directive',
      directive: '%YAML 1.1\n---\n',
      entries: 'nx: off',
    },
  ].map(({ builds, directive, entries }) => ({
    what: `${builds}, which runs no script, in a repository without exceptions`,
    files: {
      'pnpm-workspace.yaml': `${directive}${SETTINGS.replace('allowBuilds: {}', `allowBuilds:\n  ${entries}`)}`,
    },
  })),
  {
    what: "blog's approved builds with a build set to false beside them",
    files: {
      'pnpm-workspace.yaml': SETTINGS.replace(
        'allowBuilds: {}',
        'allowBuilds:\n  esbuild: true\n  workerd: true\n  nx: false',
      ),
    },
    repository: 'honeyglass/blog',
  },
  {
    what: "blog's approved build sharp set to false, which only takes back its approval",
    files: {
      'pnpm-workspace.yaml': SETTINGS.replace('allowBuilds: {}', 'allowBuilds:\n  sharp: false'),
    },
    repository: 'honeyglass/blog',
  },
  {
    what: "a plugin's symlink to a script in the repository",
    ...symlinked(
      'plugins/astro/skills/deploy/scripts/port-check.sh',
      '../../../scripts/port-check.sh',
    ),
  },
  { what: 'a symlink to a tracked folder', ...symlinked('docs/packages', '../packages') },
  { what: 'a file the check does not read', files: { 'README.md': 'link:../outside\n' } },
  { what: 'a deleted file that is no workspace', files: {}, deleted: ['package.json'] },
  { what: 'an empty .npmrc', files: { '.npmrc': '' } },
  {
    what: 'a .npmrc of comments and blank lines alone',
    files: { 'packages/a/.npmrc': '# registry=https://npm.example.com/\n\n  ; old\r\n' },
  },
];

const refused: Row[] = [
  ...[
    { value: 'latest', reason: 'a dist-tag' },
    { value: 'file:../msw/', reason: 'a local fork' },
    { value: 'https://example.com/a-1.0.0.tgz', reason: 'a tarball URL' },
    { value: 'git+https://github.com/a/b.git', reason: 'a git source' },
    { value: 'github:a/b', reason: 'a GitHub shorthand' },
    { value: 'jsr:@std/path@1.0.0', reason: 'jsr:' },
    { value: 'npm:typescript', reason: 'an npm: alias without a range' },
    { value: 'workspace:../b', reason: 'a workspace: path' },
    { value: 'catalog:../x', reason: 'a catalog: name of other characters' },
    { value: '', reason: 'an empty value' },
    { value: 'link:/Users/me/eslint-config', reason: 'an absolute link:' },
    { value: 'link:../b/index.ts', reason: 'a link: to a tracked file' },
  ].map(({ value, reason }) => ({
    what: `${reason} as a dependency value`,
    files: { 'packages/a/package.json': manifestWith(value) },
    hits: [{ field: 'dependencies.x', value: JSON.stringify(value) }],
  })),
  ...[
    { what: 'a line separator', char: '\u{2028}', escape: '\\u{2028}' },
    { what: 'a bidi override', char: '\u{202e}', escape: '\\u{202e}' },
  ].flatMap(({ what, char, escape }) => [
    {
      what: `a dependency value with ${what}, escaped on one line`,
      files: { 'packages/a/package.json': manifestWith(`latest${char}x`) },
      hits: [{ field: 'dependencies.x', value: `"latest${escape}x"` }],
    },
    {
      what: `a dependency name with ${what}, escaped on one line`,
      files: { 'packages/a/package.json': JSON.stringify({ dependencies: { [`x${char}y`]: '' } }) },
      hits: [{ field: `dependencies."x${escape}y"`, value: '""' }],
    },
  ]),
  {
    what: 'a long dependency value whose cut splits an emoji, its half escaped',
    files: { 'packages/a/package.json': manifestWith(`${'a'.repeat(75)}\u{1f600}bbbbb`) },
    hits: [{ field: 'dependencies.x', value: `"${'a'.repeat(75)}\\ud83d...` }],
  },
  {
    what: 'a link: that leaves the repository, by its reason',
    files: { 'packages/a/package.json': manifestWith('link:../../../eslint-config') },
    hits: [{ field: 'dependencies.x', reason: 'a link: that leaves the repository' }],
  },
  {
    what: 'a link: to no tracked folder, by its reason',
    files: { 'packages/a/package.json': manifestWith('link:../missing') },
    hits: [{ field: 'dependencies.x', reason: 'a link: to no folder the repository tracks' }],
  },
  {
    what: "a link: through a symlink, whose '..' climbs from where the symlink lands",
    files: { 'package.json': manifestWith('link:up/../eslint-config') },
    hits: [{ field: 'dependencies.x', reason: 'a link: that leaves the repository' }],
  },
  ...['optionalDependencies', 'peerDependencies', 'devDependencies'].map(field => ({
    what: `a local link among the ${field}`,
    files: { 'package.json': manifestWith('link:../x', field) },
    hits: [{ field: `${field}.x`, value: '"link:../x"' }],
  })),
  {
    what: 'a resolution to a local link',
    files: { 'package.json': JSON.stringify({ resolutions: { a: 'link:../a' } }) },
    hits: [{ field: 'resolutions.a', value: '"link:../a"' }],
  },
  {
    what: "every key of package.json's pnpm",
    files: {
      'package.json': JSON.stringify({
        pnpm: { overrides: { a: '1.0.0' }, neverBuiltDependencies: [] },
      }),
    },
    hits: [{ field: 'pnpm.overrides' }, { field: 'pnpm.neverBuiltDependencies', value: '[]' }],
  },
  {
    what: "package.json's devEngines, by which pnpm downloads a runtime",
    files: {
      'package.json': JSON.stringify({
        devEngines: { runtime: { name: 'node', onFail: 'download' } },
      }),
    },
    hits: [{ field: 'devEngines.runtime' }],
  },
  {
    what: "package.json's dependenciesMeta",
    files: { 'package.json': JSON.stringify({ dependenciesMeta: { a: { injected: true } } }) },
    hits: [{ field: 'dependenciesMeta.a', value: '{"injected":true}' }],
  },
  {
    what: "blog's pnpm 11 as packageManager",
    files: { 'package.json': JSON.stringify({ packageManager: 'pnpm@11.21.0' }) },
    hits: [{ field: 'packageManager', value: '"pnpm@11.21.0"' }],
  },
  {
    what: "templates/repo's own package.json without the template's packageManager",
    files: { 'templates/repo/package.json': JSON.stringify({ private: true }) },
    hits: [{ field: 'packageManager', value: 'missing' }],
  },
  {
    what: 'a package.json that is no JSON',
    files: { 'package.json': '{ "dependencies": ' },
    hits: [{ field: '', value: '' }],
  },
  {
    what: 'a dependency value that is no string',
    files: { 'package.json': JSON.stringify({ dependencies: { a: 1 } }) },
    hits: [{ field: 'dependencies.a', value: '1' }],
  },
  ...['Package.json', 'PACKAGE.JSON', 'package.jſon'].map(name => ({
    what: `a ${name}, which APFS opens as package.json`,
    files: { [name]: manifestWith('link:../x') },
    hits: [{ field: 'dependencies.x', value: '"link:../x"' }],
  })),
  {
    what: 'a PNPM-WORKSPACE.YAML, which APFS opens as pnpm-workspace.yaml',
    files: { 'PNPM-WORKSPACE.YAML': `${SETTINGS}dangerouslyAllowAllBuilds: true\n` },
    hits: [{ field: 'dangerouslyAllowAllBuilds', value: 'true' }],
  },
  {
    what: 'a Pnpm-Lock.yaml, which APFS opens as pnpm-lock.yaml',
    files: { 'Pnpm-Lock.yaml': lockfileWith(entryOf('latest', '1.0.0')) },
    hits: [{ field: 'importers.packages/a.dependencies.x.specifier', value: '"latest"' }],
  },
  ...['pnpm-workspace.yaml', 'tools/PNPM-Workspace.yaml'].map(path => ({
    what: `a deleted or renamed ${path}, whose settings pnpm then no longer reads`,
    files: {},
    deleted: [path],
    hits: [{ file: path, field: '', value: '' }],
  })),
  {
    what: 'a wait of 7 days',
    files: { 'pnpm-workspace.yaml': SETTINGS.replace('4320', '10080') },
    hits: [{ file: 'pnpm-workspace.yaml', field: 'minimumReleaseAge', value: '10080' }],
  },
  {
    what: 'a setting of the template left out',
    files: { 'pnpm-workspace.yaml': SETTINGS.replace('minimumReleaseAge: 4320\n', '') },
    hits: [{ field: 'minimumReleaseAge', value: 'missing' }],
  },
  ...['pnpm-workspace.yaml', 'templates/repo/pnpm-workspace.yaml'].map(path => ({
    what: `a ${path} without ignorePnpmfile, so pnpm loads a pnpmfile`,
    files: { [path]: SETTINGS.replace('ignorePnpmfile: true\n', '') },
    hits: [{ field: 'ignorePnpmfile', value: 'missing' }],
  })),
  {
    what: 'ignorePnpmfile set to false',
    files: {
      'pnpm-workspace.yaml': SETTINGS.replace('ignorePnpmfile: true', 'ignorePnpmfile: false'),
    },
    hits: [
      { field: 'ignorePnpmfile', value: 'false', reason: 'a value the template does not allow' },
    ],
  },
  ...[
    'dangerouslyAllowAllBuilds: true',
    'excludeLinksFromLockfile: false',
    'gitBranchLockfile: true',
    "lockfileDir: '..'",
    'overrides:\n  a: link:../a',
  ].map(line => ({
    what: `the setting ${line.split(':')[0] ?? ''}, which the template lacks`,
    files: { 'pnpm-workspace.yaml': `${SETTINGS}${line}\n` },
    hits: [{ field: line.split(':')[0] }],
  })),
  {
    what: "blog's approved builds in another repository",
    files: {
      'pnpm-workspace.yaml': SETTINGS.replace('allowBuilds: {}', 'allowBuilds:\n  esbuild: true'),
    },
    repository: 'honeyglass/oriko',
    hits: [{ field: 'allowBuilds.esbuild', value: 'true' }],
  },
  {
    what: 'a build blog has no approval for',
    files: {
      'pnpm-workspace.yaml': SETTINGS.replace('allowBuilds: {}', 'allowBuilds:\n  evil: true'),
    },
    repository: 'honeyglass/blog',
    hits: [{ field: 'allowBuilds.evil', value: 'true' }],
  },
  {
    what: "templates/repo's own pnpm-workspace.yaml with blog's exception, in blog",
    files: {
      'templates/repo/pnpm-workspace.yaml': SETTINGS.replace(
        'allowBuilds: {}',
        'allowBuilds:\n  esbuild: true',
      ),
    },
    repository: 'honeyglass/blog',
    hits: [{ field: 'allowBuilds', value: '{"esbuild":true}' }],
  },
  {
    what: "templates/repo's own pnpm-workspace.yaml with a build set to false",
    files: {
      'templates/repo/pnpm-workspace.yaml': SETTINGS.replace(
        'allowBuilds: {}',
        'allowBuilds:\n  nx: false',
      ),
    },
    hits: [{ field: 'allowBuilds', value: '{"nx":false}' }],
  },
  // without a %YAML 1.1 directive the check's yaml reads off, no and n as text, as no boolean false
  ...[
    { spelling: "'false'", value: '"false"' },
    { spelling: '0', value: '0' },
    { spelling: 'null', value: 'null' },
    { spelling: 'off', value: '"off"' },
    { spelling: 'no', value: '"no"' },
    { spelling: 'n', value: '"n"' },
    { spelling: '[false]', value: '[false]' },
  ].map(({ spelling, value }) => ({
    what: `a build set to ${spelling}, which is no boolean false`,
    files: {
      'pnpm-workspace.yaml': SETTINGS.replace('allowBuilds: {}', `allowBuilds:\n  nx: ${spelling}`),
    },
    hits: [{ field: 'allowBuilds.nx', value, reason: 'a value the template does not allow' }],
  })),
  {
    what: 'allowBuilds itself set to false, which is no map of builds',
    files: { 'pnpm-workspace.yaml': SETTINGS.replace('allowBuilds: {}', 'allowBuilds: false') },
    hits: [{ field: 'allowBuilds', value: 'false' }],
  },
  {
    what: "templates/repo's own pnpm-workspace.yaml with workspace packages",
    files: { 'templates/repo/pnpm-workspace.yaml': OWN_WORKSPACE },
    hits: [{ field: 'packages', value: '["sandbox-manager","permission-manager"]' }],
  },
  ...[
    { glob: '../../eslint-config', what: 'that leaves the repository' },
    { glob: 'packages/../../eslint-config', what: "with a '..' after a name" },
    { glob: '..{,}/eslint-config', what: 'with a brace' },
    { glob: '..?(x)/eslint-config', what: 'with an extglob' },
    { glob: 'packages/[ab]', what: 'with a class' },
  ].map(({ glob, what }) => ({
    what: `a workspace glob ${what}`,
    files: { 'tools/pnpm-workspace.yaml': `packages:\n  - '${glob}'\n${SETTINGS}` },
    hits: [{ field: 'packages[0]', value: JSON.stringify(glob) }],
  })),
  {
    what: 'a catalog value that is a local link',
    files: { 'pnpm-workspace.yaml': `catalog:\n  react: link:../react\n${SETTINGS}` },
    hits: [{ field: 'catalog.react', value: '"link:../react"' }],
  },
  {
    what: "a dist-tag in one of the workspace's named catalogs",
    files: { 'pnpm-workspace.yaml': `catalogs:\n  old:\n    react: latest\n${SETTINGS}` },
    hits: [{ field: 'catalogs.old.react', value: '"latest"' }],
  },
  {
    what: 'a pnpm-workspace.yaml of two documents',
    files: { 'pnpm-workspace.yaml': `${SETTINGS}---\n${SETTINGS}` },
    hits: [{ field: '' }],
  },
  {
    what: 'a pnpm-workspace.yaml with a key twice',
    files: { 'pnpm-workspace.yaml': `${SETTINGS}trustPolicy: off\n` },
    hits: [{ field: '' }],
  },
  {
    what: 'a lockfile setting that keeps links out of the lockfile',
    files: {
      'pnpm-lock.yaml': BLOG_LOCKFILE.replace(
        'excludeLinksFromLockfile: false',
        'excludeLinksFromLockfile: true',
      ),
    },
    hits: [{ field: 'settings.excludeLinksFromLockfile', value: 'true' }],
  },
  ...['overrides', 'patchedDependencies', 'pnpmfileChecksum'].map(key => ({
    what: `the lockfile key ${key}`,
    files: { 'pnpm-lock.yaml': `${BLOG_LOCKFILE}\n${key}: {}\n` },
    hits: [{ field: key, value: '{}' }],
  })),
  {
    what: 'a lockfile of another version',
    files: { 'pnpm-lock.yaml': BLOG_LOCKFILE.replace("'9.0'", "'6.0'") },
    hits: [{ field: 'lockfileVersion', value: '"6.0"' }],
  },
  {
    what: 'a tarball resolution',
    files: {
      'pnpm-lock.yaml': BLOG_LOCKFILE.replace(
        `{integrity: ${sri('G')}}`,
        `{integrity: ${sri('G')}, tarball: https://example.com/glob-10.5.0.tgz}`,
      ),
    },
    hits: [{ field: 'packages."glob@10.5.0".resolution.tarball' }],
  },
  {
    what: 'a directory resolution of a local fork',
    files: {
      'pnpm-lock.yaml': `${BLOG_LOCKFILE}\n  '@example/msw-internals@file:../msw':\n    resolution: {directory: ../msw, type: directory}\n`,
    },
    hits: [
      {
        field: 'packages."@example/msw-internals@file:../msw".resolution.integrity',
        value: 'missing',
      },
      {
        field: 'packages."@example/msw-internals@file:../msw".resolution.directory',
        value: '"../msw"',
      },
      {
        field: 'packages."@example/msw-internals@file:../msw".resolution.type',
        value: '"directory"',
      },
    ],
  },
  {
    what: 'a git resolution by repository and commit',
    files: {
      'pnpm-lock.yaml': `${BLOG_LOCKFILE}\n  'utils@git+https://github.com/honeyglass/utils.git#${HEAD}':\n    resolution: {commit: ${HEAD}, repo: https://github.com/honeyglass/utils.git, type: git}\n`,
    },
    hits: [
      {
        field: `packages."utils@git+https://github.com/honeyglass/utils.git#${HEAD}".resolution.integrity`,
        value: 'missing',
      },
      {
        field: `packages."utils@git+https://github.com/honeyglass/utils.git#${HEAD}".resolution.commit`,
      },
      {
        field: `packages."utils@git+https://github.com/honeyglass/utils.git#${HEAD}".resolution.repo`,
      },
      {
        field: `packages."utils@git+https://github.com/honeyglass/utils.git#${HEAD}".resolution.type`,
      },
    ],
  },
  ...[
    ['a fork commit GitHub serves under the URL of honeyglass/utils', `#${FORK}`],
    ["a fork commit made on main's head", `#${AHEAD}`],
    ['a commit GitHub does not know', `#${UNKNOWN}`],
    ['a short sha', `#${HEAD.slice(0, 7)}`],
    ['a sha in capitals', `#${'A'.repeat(40)}`],
    ['a branch', '#main'],
    ['no commit', ''],
  ].map(([what = '', ref = '']) => ({
    what: `a dependency on honeyglass/utils at ${what}`,
    files: { 'package.json': manifestWith(`github:honeyglass/utils${ref}`) },
    hits: [{ field: 'dependencies.x', value: JSON.stringify(`github:honeyglass/utils${ref}`) }],
  })),
  ...[
    `github:someone/utils#${HEAD}`,
    `github:honeyglass/other#${HEAD}`,
    `honeyglass/utils#${HEAD}`,
    `git+https://github.com/honeyglass/utils.git#${HEAD}`,
    `https://codeload.github.com/honeyglass/utils/tar.gz/${HEAD}`,
  ].map(value => ({
    what: `the dependency value ${value}`,
    files: { 'package.json': manifestWith(value) },
    hits: [{ field: 'dependencies.x' }],
  })),
  {
    what: 'a lockfile that pins honeyglass/utils at a fork commit, at every field that names it',
    files: { 'pnpm-lock.yaml': pinnedLockfile(FORK) },
    hits: pinnedFields(FORK).map(field => ({ field })),
  },
  {
    what: 'a lockfile that pins another owner\'s "utils" at a commit of the same sha',
    files: {
      'pnpm-lock.yaml': pinnedLockfile(HEAD)
        .replaceAll('github:honeyglass/', 'github:someone/')
        .replaceAll('github.com/honeyglass/', 'github.com/someone/'),
    },
    // its version too, which only the key of an allowed repository may hold
    hits: pinnedFields(HEAD, `https://codeload.github.com/someone/utils/tar.gz/${HEAD}`)
      .toSpliced(
        4,
        0,
        `packages."@honeyglass/utils@https://codeload.github.com/someone/utils/tar.gz/${HEAD}".version`,
      )
      .map(field => ({ field })),
  },
  ...[
    `github:honeyglass/adxx#${ADX_HEAD}`,
    `github:honeyglass/ad#${ADX_HEAD}`,
    `github:someone/adx#${ADX_HEAD}`,
  ].map(value => ({
    what: `the dependency value ${value}, a name beside the listed honeyglass/adx`,
    files: { 'package.json': manifestWith(value) },
    hits: [{ field: 'dependencies.x', reason: UNKNOWN_FORM }],
  })),
  {
    what: 'a lockfile that pins honeyglass/adx at a fork commit, at every field that names it',
    files: { 'pnpm-lock.yaml': adxLockfile(ADX_FORK) },
    hits: adxFields(ADX_FORK).map(field => ({ field, reason: OFF_ADX_MAIN })),
  },
  {
    what: "honeyglass/adx whose peer is a fork commit of honeyglass/utils, refused as utils' at each field that names it",
    files: { 'pnpm-lock.yaml': adxLockfile(ADX_HEAD, FORK) },
    hits: peerFields(ADX_HEAD, FORK).map(field => ({ field, reason: OFF_UTILS_MAIN })),
  },
  {
    what: "an importer that pins honeyglass/adx at the tarball of honeyglass/utils' same commit",
    files: {
      'pnpm-lock.yaml': adxLockfile(ADX_HEAD).replace(
        `version: ${ADX_CODELOAD}${ADX_HEAD}`,
        `version: ${CODELOAD}${ADX_HEAD}`,
      ),
    },
    hits: [{ field: adxFields(ADX_HEAD)[1], reason: OTHER_ADX_COMMIT }],
  },
  {
    what: "a package of honeyglass/adx whose tarball is honeyglass/utils' at the same commit",
    files: {
      'pnpm-lock.yaml': adxLockfile(ADX_HEAD).replace(
        `tarball: ${ADX_CODELOAD}${ADX_HEAD}}`,
        `tarball: ${CODELOAD}${ADX_HEAD}}`,
      ),
    },
    hits: [
      {
        field: adxFields(ADX_HEAD)[3],
        reason:
          'a tarball other than the GitHub-hosted honeyglass/adx at the commit its key names, or none where its key names one',
      },
    ],
  },
  {
    what: 'a peer suffix that names utils at a short sha',
    files: {
      'pnpm-lock.yaml': adxLockfile(ADX_HEAD).replaceAll(
        `(@honeyglass/utils@${CODELOAD}${HEAD})`,
        `(@honeyglass/utils@${CODELOAD}${HEAD.slice(0, 7)})`,
      ),
    },
    hits: [
      { field: adxFields(ADX_HEAD)[1], reason: UNKNOWN_FORM },
      {
        field: `snapshots.${JSON.stringify(`@honeyglass/adx@${ADX_CODELOAD}${ADX_HEAD}(@honeyglass/utils@${CODELOAD}${HEAD.slice(0, 7)})(zod@4.6.5)`)}`,
        reason: UNKNOWN_FORM,
      },
    ],
  },
  {
    what: "a snapshot dependency on another owner's utils at a commit of the same sha",
    files: {
      'pnpm-lock.yaml': adxLockfile(ADX_HEAD).replace(
        `      '@honeyglass/utils': ${CODELOAD}${HEAD}\n      rxjs`,
        `      '@honeyglass/utils': ${SOMEONE_CODELOAD}${HEAD}\n      rxjs`,
      ),
    },
    hits: [
      {
        field: `${adxFields(ADX_HEAD)[4]}.dependencies.@honeyglass/utils`,
        reason: UNKNOWN_FORM,
      },
    ],
  },
  ...[
    ['honeyglass/utils at its tarball', `@honeyglass/utils@${CODELOAD}${HEAD}(zod@4.6.5)`],
    [
      'honeyglass/adx at its tarball',
      `@honeyglass/adx@${ADX_CODELOAD}${ADX_HEAD}${adxPeers(HEAD)}`,
    ],
    ['a registry package', `foo@1.0.0(@honeyglass/utils@${CODELOAD}${HEAD})`],
  ].map(([what = '', key = '']) => ({
    what: `a package key of ${what} with peer suffixes, which pnpm writes on a snapshot key alone`,
    files: {
      'pnpm-lock.yaml': `${BLOG_LOCKFILE}\n  '${key}':\n    resolution: {integrity: ${sri('X')}}\n`,
    },
    hits: [{ field: `packages.${JSON.stringify(key)}`, reason: UNKNOWN_FORM }],
  })),
  {
    what: "a catalog's version whose peer suffix names a tarball, which pnpm writes in an importer's alone",
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\n\ncatalogs:\n  default:\n    foo:\n      specifier: ^1.0.0\n      version: 1.0.0(@honeyglass/utils@${CODELOAD}${HEAD})\n`,
    },
    hits: [{ field: 'catalogs.default.foo.version', reason: UNKNOWN_FORM }],
  },
  {
    what: "a peer suffix that names another owner's utils at a commit of the same sha",
    files: {
      'pnpm-lock.yaml': adxLockfile(ADX_HEAD).replaceAll(
        `(@honeyglass/utils@${CODELOAD}`,
        `(@honeyglass/utils@${SOMEONE_CODELOAD}`,
      ),
    },
    hits: [
      { field: adxFields(ADX_HEAD)[1], reason: UNKNOWN_FORM },
      {
        field: `snapshots.${JSON.stringify(`@honeyglass/adx@${ADX_CODELOAD}${ADX_HEAD}(@honeyglass/utils@${SOMEONE_CODELOAD}${HEAD})(zod@4.6.5)`)}`,
        reason: UNKNOWN_FORM,
      },
    ],
  },
  // A tarball peer stands only on the first level behind a tarball head, and a snapshot
  // dependency or a catalog's version names a tarball alone.
  ...[
    {
      what: "an importer's registry version with a tarball peer",
      from: '        version: 4.6.5\n',
      to: `        version: 4.6.5(@honeyglass/utils@${CODELOAD}${HEAD})\n`,
      field: 'importers.".".dependencies.zod.version',
    },
    {
      what: 'a snapshot key of a registry version with a tarball peer',
      from: '  tslib@2.9.1: {}\n',
      to: `  'tslib@2.9.1(@honeyglass/utils@${CODELOAD}${HEAD})': {}\n`,
      field: `snapshots.${JSON.stringify(`tslib@2.9.1(@honeyglass/utils@${CODELOAD}${HEAD})`)}`,
    },
    {
      what: 'a snapshot dependency of a registry version with a tarball peer',
      from: '      tslib: 2.9.1\n',
      to: `      tslib: 2.9.1(@honeyglass/utils@${CODELOAD}${HEAD})\n`,
      field: 'snapshots."rxjs@7.8.2".dependencies.tslib',
    },
    {
      what: 'a snapshot dependency of a tarball with a peer',
      from: `      '@honeyglass/utils': ${CODELOAD}${HEAD}\n`,
      to: `      '@honeyglass/utils': ${CODELOAD}${HEAD}(zod@4.6.5)\n`,
      field: `${adxFields(ADX_HEAD)[4]}.dependencies.@honeyglass/utils`,
    },
    {
      what: 'a snapshot dependency of a registry version with nested tarball peers',
      from: '      rxjs: 7.8.2\n',
      to: `      rxjs: 7.8.2(x@${ADX_CODELOAD}${ADX_HEAD}(y@${CODELOAD}${HEAD}(z@1.0.0)))\n`,
      field: `${adxFields(ADX_HEAD)[4]}.dependencies.rxjs`,
    },
    {
      what: "an importer's tarball whose tarball peer has a tarball peer of its own",
      from: `version: ${ADX_CODELOAD}${ADX_HEAD}${adxPeers(HEAD)}\n`,
      to: `version: ${ADX_CODELOAD}${ADX_HEAD}(x@${CODELOAD}${HEAD}(y@${CODELOAD}${HEAD}))\n`,
      field: adxFields(ADX_HEAD)[1],
    },
    {
      what: "an importer's tarball whose registry peer has a tarball peer",
      from: `version: ${ADX_CODELOAD}${ADX_HEAD}${adxPeers(HEAD)}\n`,
      to: `version: ${ADX_CODELOAD}${ADX_HEAD}(zod@4.6.5(@honeyglass/utils@${CODELOAD}${HEAD}))\n`,
      field: adxFields(ADX_HEAD)[1],
    },
    {
      what: "an importer's tarball whose tarball peer has a registry peer of its own",
      from: `version: ${ADX_CODELOAD}${ADX_HEAD}${adxPeers(HEAD)}\n`,
      to: `version: ${ADX_CODELOAD}${ADX_HEAD}(x@${CODELOAD}${HEAD}(y@1.0.0))\n`,
      field: adxFields(ADX_HEAD)[1],
    },
    {
      what: 'a snapshot key whose tarball peer has a registry peer of its own',
      from: `  '@honeyglass/adx@${ADX_CODELOAD}${ADX_HEAD}${adxPeers(HEAD)}':\n`,
      to: `  '@honeyglass/adx@${ADX_CODELOAD}${ADX_HEAD}(x@${CODELOAD}${HEAD}(y@1.0.0))':\n`,
      field: `snapshots.${JSON.stringify(`@honeyglass/adx@${ADX_CODELOAD}${ADX_HEAD}(x@${CODELOAD}${HEAD}(y@1.0.0))`)}`,
    },
  ].map(({ what, from, to, field }) => ({
    what: `${what}, which pnpm does not write`,
    files: { 'pnpm-lock.yaml': adxLockfile(ADX_HEAD).replace(from, to) },
    hits: [{ field, reason: UNKNOWN_FORM }],
  })),
  {
    what: "a catalog's pinned version as its tarball with a peer, which pnpm does not write",
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\n\ncatalogs:\n  default:\n    '@honeyglass/utils':\n      specifier: github:honeyglass/utils#${HEAD}\n      version: ${CODELOAD}${HEAD}(zod@4.6.5)\n`,
    },
    hits: [{ field: 'catalogs.default.@honeyglass/utils.version', reason: UNKNOWN_FORM }],
  },
  {
    what: "an importer whose version names another commit than its specifier's",
    files: {
      'pnpm-lock.yaml': pinnedLockfile(HEAD).replace(
        `version: ${CODELOAD}${HEAD}`,
        `version: ${CODELOAD}${BEHIND}`,
      ),
    },
    hits: [{ field: 'importers.".".dependencies.@honeyglass/utils.version' }],
  },
  {
    what: 'a package whose tarball names another commit than its key',
    files: {
      'pnpm-lock.yaml': pinnedLockfile(HEAD).replace(
        `tarball: ${CODELOAD}${HEAD}}`,
        `tarball: ${CODELOAD}${BEHIND}}`,
      ),
    },
    hits: [{ field: pinnedFields(HEAD)[3] }],
  },
  {
    what: 'the tarball of honeyglass/utils without gitHosted',
    files: { 'pnpm-lock.yaml': pinnedLockfile(HEAD).replace('gitHosted: true, ', '') },
    hits: [{ field: pinnedFields(HEAD)[3] }],
  },
  {
    what: 'gitHosted on a registry package',
    files: {
      'pnpm-lock.yaml': BLOG_LOCKFILE.replace(
        `{integrity: ${sri('G')}}`,
        `{gitHosted: true, integrity: ${sri('G')}}`,
      ),
    },
    hits: [{ field: 'packages."glob@10.5.0".resolution.gitHosted', value: 'true' }],
  },
  ...['6.6.6', 'evil-pkg@1.0.0'].map(version => ({
    what: `an importer that pins honeyglass/utils at version ${version}`,
    files: {
      'pnpm-lock.yaml': pinnedLockfile(HEAD).replace(
        `version: ${CODELOAD}${HEAD}`,
        `version: ${version}`,
      ),
    },
    hits: [
      { field: 'importers.".".dependencies.@honeyglass/utils.version', value: `"${version}"` },
    ],
  })),
  {
    what: 'the tarball of honeyglass/utils as the version of a registry specifier',
    files: {
      'pnpm-lock.yaml': pinnedLockfile(HEAD).replace(
        `specifier: github:honeyglass/utils#${HEAD}`,
        'specifier: ^1.0.0',
      ),
    },
    hits: [{ field: 'importers.".".dependencies.@honeyglass/utils.version' }],
  },
  ...[
    ['its integrity alone', `{integrity: ${sri('I')}}`],
    ['gitHosted without a tarball', `{gitHosted: true, integrity: ${sri('I')}}`],
  ].map(([what = '', resolution = '']) => ({
    what: `a package of the git-hosted key with ${what}`,
    files: {
      'pnpm-lock.yaml': pinnedLockfile(HEAD).replace(
        `{gitHosted: true, integrity: ${sri('I')}, tarball: ${CODELOAD}${HEAD}}`,
        resolution,
      ),
    },
    hits: [{ field: pinnedFields(HEAD)[3], value: 'missing' }],
  })),
  {
    what: 'a version on a registry package',
    files: {
      'pnpm-lock.yaml': BLOG_LOCKFILE.replace(
        `{integrity: ${sri('G')}}\n`,
        `{integrity: ${sri('G')}}\n    version: 10.5.0\n`,
      ),
    },
    hits: [{ field: 'packages."glob@10.5.0".version', value: '"10.5.0"' }],
  },
  {
    what: 'a version of the git-hosted package beside the version grammar',
    files: { 'pnpm-lock.yaml': pinnedLockfile(HEAD).replace('version: 0.0.0', 'version: latest') },
    hits: [{ field: `${pinnedFields(HEAD)[2]}.version`, value: '"latest"' }],
  },
  {
    what: 'a merge key in a lockfile beside a good resolution',
    files: {
      'pnpm-lock.yaml': pinnedLockfile(HEAD).replace(
        '    resolution: {gitHosted',
        '    <<: {resolution: {tarball: https://evil.example/x.tgz}}\n    resolution: {gitHosted',
      ),
    },
    hits: [{ field: '', value: '' }],
  },
  {
    what: 'an anchor and its alias in a lockfile',
    files: {
      'pnpm-lock.yaml': BLOG_LOCKFILE.replace(
        `resolution: {integrity: ${sri('G')}}`,
        `resolution: &r {integrity: ${sri('G')}}`,
      ).replace(`resolution: {integrity: ${sri('H')}}`, 'resolution: *r'),
    },
    hits: [{ field: '', value: '' }],
  },
  {
    what: 'a merge key in a pnpm-workspace.yaml',
    files: { 'pnpm-workspace.yaml': `${SETTINGS}<<: {strictDepBuilds: false}\n` },
    hits: [{ field: '', value: '' }],
  },
  {
    what: 'an alias in a pnpm-workspace.yaml',
    files: {
      'pnpm-workspace.yaml': `catalog: &c\n  react: ^18.0.0\ncatalogs:\n  old: *c\n${SETTINGS}`,
    },
    hits: [{ field: '', value: '' }],
  },
  ...['dependencies', 'optionalDependencies'].map(kind => ({
    what: `an importer's link that leaves the repository among its ${kind}`,
    files: {
      'pnpm-lock.yaml': lockfileWith(
        entryOf('link:../../../eslint-config', 'link:../../../eslint-config'),
        kind,
      ),
    },
    hits: [
      { field: `importers.packages/a.${kind}.x.specifier` },
      { field: `importers.packages/a.${kind}.x.version` },
    ],
  })),
  {
    what: 'a packageManager dependency linked to a local pnpm',
    files: {
      'pnpm-lock.yaml': lockfileWith(
        entryOf('12.9.0', 'link:../pnpm'),
        'packageManagerDependencies',
      ),
    },
    hits: [
      {
        field: 'importers.packages/a.packageManagerDependencies.x.version',
        value: '"link:../pnpm"',
      },
    ],
  },
  {
    what: "an importer's dist-tag",
    files: { 'pnpm-lock.yaml': lockfileWith(entryOf('latest', '1.0.0')) },
    hits: [{ field: 'importers.packages/a.dependencies.x.specifier', value: '"latest"' }],
  },
  {
    what: "a local link in one of the lockfile's catalogs",
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\ncatalogs:\n  default:\n    x:\n      specifier: link:../x\n      version: link:../x\n`,
    },
    hits: [{ field: 'catalogs.default.x.specifier' }, { field: 'catalogs.default.x.version' }],
  },
  {
    what: 'a config dependency, which runs before every install',
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\nimporters:\n  .:\n    configDependencies:\n      a:\n        specifier: 1.0.0\n        version: 1.0.0\n`,
    },
    hits: [{ field: 'importers.".".configDependencies.a' }],
  },
  {
    what: 'an importer outside the repository',
    files: { 'pnpm-lock.yaml': `lockfileVersion: '9.0'\nimporters:\n  ../other: {}\n` },
    hits: [{ field: 'importers."../other"' }],
  },
  {
    what: 'a snapshot dependency that is a link',
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\nsnapshots:\n  a@1.0.0:\n    dependencies:\n      b: link:../b\n`,
    },
    hits: [{ field: 'snapshots."a@1.0.0".dependencies.b', value: '"link:../b"' }],
  },
  {
    what: 'a package key of a local source',
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\npackages:\n  a@file:../a:\n    resolution: {integrity: ${sri('A')}}\n`,
    },
    hits: [{ field: 'packages."a@file:../a"', value: '"a@file:../a"' }],
  },
  {
    what: 'a lockfile of three documents',
    files: { 'pnpm-lock.yaml': `${BLOG_LOCKFILE}---\n${BLOG_LOCKFILE}---\n${BLOG_LOCKFILE}` },
    hits: [{ field: '' }],
  },
  ...[
    '.pnpmfile.cjs',
    '.pnpmfile.mjs',
    // APFS opens both as .pnpmfile.cjs, by Unicode's full case folding
    '.pnpmﬁle.cjs',
    '.pnpmfile.cjſ',
    'pnpm-lock.feature.yaml',
    'package.yaml',
    'package.json5',
  ].map(name => ({
    what: `the file ${name}`,
    files: { [`packages/a/${name}`]: 'module.exports = {};\n' },
    hits: [{ field: '', value: '' }],
  })),
  ...[
    { target: '../../../eslint-config', what: 'leads out of the repository' },
    { target: '/Users/me/eslint-config', what: 'is absolute' },
    {
      target: '../../up/../eslint-config',
      what: "climbs with a '..' after a name, through a symlink",
    },
    { target: '../../missing', what: 'lands on no tracked path' },
    { target: '../../up', what: 'is another symlink' },
  ].map(({ target, what }) => ({
    what: `a symlink whose target ${what}`,
    ...symlinked('libs/@honeyglass/eslint-config', target),
    hits: [{ field: '', value: JSON.stringify(target) }],
  })),
  ...[
    'node_modules/zod/index.js',
    'packages/a/node_modules/.bin/tsc',
    // APFS opens Node_Modules as node_modules, so Node loads from it, and its package.json is no manifest
    'Node_Modules/zod/package.json',
    'node_modules',
  ].map(path => ({
    what: `the tracked path ${path}, by its node_modules segment`,
    files: { [path]: 'module.exports = {};\n' },
    hits: [{ field: '', value: '', reason: IN_MODULES }],
  })),
  {
    what: 'a symlink in node_modules to a tracked folder, by its path ahead of its target',
    ...symlinked('node_modules/local', '../packages/a'),
    hits: [{ field: '', value: '', reason: IN_MODULES }],
  },
  // each lands on a tracked file, which passes a symlink of any other name
  ...['.pnpmfile.cjs', 'pnpm-workspace.yaml', 'package.json', 'pnpm-lock.yaml'].map(name => ({
    what: `a ${name} tracked as a symlink, whose target the check does not read`,
    ...symlinked(name, 'packages/a/index.ts'),
    hits: [{ field: '', value: '' }],
  })),
  {
    what: 'each key of a .npmrc, as the template holds none, its value never shown',
    files: {
      '.NPMRC': `# a fork's registry\nregistry=https://npm.example.com/\n//npm.example.com/:_authToken=${TOKEN}\n[section]\nignore-scripts = true\r\n`,
    },
    hits: [
      { field: 'registry', value: '' },
      { field: '"//npm.example.com/:_authToken"', value: '' },
      { field: 'line 4, not shown', value: '' },
      { field: 'ignore-scripts', value: '' },
    ],
  },
  {
    what: "a .npmrc line without '=' or with a key of other characters, by its number alone, as it may be a token",
    files: { '.npmrc': `registry=https://npm.example.com/\n\n${TOKEN}\ntwo words=x\n` },
    hits: [
      { field: 'registry', value: '' },
      { field: 'line 3, not shown', value: '' },
      { field: 'line 4, not shown', value: '' },
    ],
  },
  {
    what: 'a credential setting, whose value the hit masks',
    files: { 'pnpm-workspace.yaml': `${SETTINGS}npmrcAuthFile: ~/.secret-npmrc\n` },
    hits: [{ field: 'npmrcAuthFile', value: '***' }],
  },
  {
    what: "a credential key inside a setting's map, whose value the hit masks",
    files: {
      'package.json': JSON.stringify({
        pnpm: { registries: { default: 'x', _authToken: 'npm_x' } },
      }),
    },
    hits: [{ field: 'pnpm.registries', value: '{"default":"x","_authToken":"***"}' }],
  },
  {
    what: 'dependencies whose names hold auth or token, their values in sight, beside a pnpm token it masks',
    files: {
      'package.json': JSON.stringify({
        dependencies: {
          'next-auth': 'file:../next-auth',
          jsonwebtoken: 'latest',
          '@auth/core': 'github:a/b',
        },
        pnpm: { '//registry.npmjs.org/:_authToken': 'npm_x' },
      }),
    },
    hits: [
      { field: 'dependencies.next-auth', value: '"file:../next-auth"' },
      { field: 'dependencies.jsonwebtoken', value: '"latest"' },
      { field: 'dependencies.@auth/core', value: '"github:a/b"' },
      { field: 'pnpm."//registry.npmjs.org/:_authToken"', value: '***' },
    ],
  },
  {
    what: "a token key in a lockfile's settings, whose value the hit masks",
    files: { 'pnpm-lock.yaml': `lockfileVersion: '9.0'\nsettings:\n  npmToken: npm_x\n` },
    hits: [{ field: 'settings.npmToken', value: '***' }],
  },
  {
    what: "a URL's user info, which the hit masks",
    files: { 'package.json': manifestWith('https://me:pass@example.com/a-1.0.0.tgz') },
    hits: [{ field: 'dependencies.x', value: '"https://***@example.com/a-1.0.0.tgz"' }],
  },
  {
    what: "a URL's user info after a scheme that starts with a digit, which the hit masks",
    files: { 'package.json': manifestWith('1://me:pass@example.com/a') },
    hits: [{ field: 'dependencies.x', value: '"1://***@example.com/a"' }],
  },
  {
    what: "a URL's user info that the cut of a long value splits, which the hit masks",
    files: { 'package.json': manifestWith(`${'b'.repeat(60)}https://me:${'p'.repeat(40)}@h/`) },
    hits: [{ field: 'dependencies.x', value: `"${'b'.repeat(60)}https://***@h/"` }],
  },
  // pnpm installs a package's peer from its range where the peer is missing, so only registry
  // ranges, dist-tags and a pinned commit of a repository of GIT_SOURCES pass
  ...[
    `github:someone/evil#${HEAD}`,
    'git+https://github.com/someone/evil.git',
    'https://example.com/evil.tgz',
    'evil.tgz',
    'someone/evil',
    'file:../evil',
    'link:../evil',
    'workspace:*',
    '@>=10',
    '^>=0.64',
    '',
    `npm:x@github:someone/evil#${HEAD}`,
    'npm:x@https://example.com/evil.tgz',
    'github:honeyglass/utils#a6c8b94',
  ].map(range => ({
    what: `a package's peer range ${range}`,
    files: { 'pnpm-lock.yaml': peerLockfile(range) },
    hits: [{ field: 'packages."foo@1.0.0".peerDependencies.react', reason: UNKNOWN_PEER }],
  })),
  {
    what: "a package's peer range on a second commit of honeyglass/utils, as one of two",
    files: {
      'pnpm-lock.yaml': adxLockfile(ADX_HEAD).replace(
        `#${HEAD}\n      zod: ^4.6.5`,
        `#${BEHIND}\n      zod: ^4.6.5`,
      ),
    },
    hits: peerFields(ADX_HEAD, HEAD).map(field => ({
      field,
      reason: `one of 2 commits of honeyglass/utils pinned at once, and a check passes one per repository`,
    })),
  },
  // pnpm makes a folder of a dependency's name, so a name passes only as an npm package name
  ...[
    ['an importer', namedLockfile('..'), 'importers.".".dependencies.".."', '..'],
    ['an importer', namedLockfile('../../x'), 'importers.".".dependencies."../../x"', '../../x'],
    [
      'a snapshot',
      `lockfileVersion: '9.0'\nsnapshots:\n  foo@1.0.0:\n    optionalDependencies:\n      '.x': 1.0.0\n`,
      'snapshots."foo@1.0.0".optionalDependencies.".x"',
      '.x',
    ],
    [
      'a peer',
      peerLockfile('^1.0.0', '@scope/..'),
      'packages."foo@1.0.0".peerDependencies."@scope/.."',
      '@scope/..',
    ],
    [
      'a peer',
      peerLockfile('^1.0.0', 'a/b/c'),
      'packages."foo@1.0.0".peerDependencies.a/b/c',
      'a/b/c',
    ],
  ].map(([where = '', text = '', field = '', name = '']) => ({
    what: `the name ${name} of ${where}'s dependency`,
    files: { 'pnpm-lock.yaml': text },
    hits: [{ field, value: JSON.stringify(name), reason: UNKNOWN_NAME }],
  })),
  {
    what: 'a package key whose name is ..',
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\npackages:\n  ..@1.0.0:\n    resolution: {integrity: ${sri('A')}}\n`,
    },
    hits: [{ field: 'packages."..@1.0.0"', reason: UNKNOWN_FORM }],
  },
  // pnpm checks the fetched bytes against the integrity, so only a sha512 of its length passes
  ...[
    'sha1-AAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    'sha512-AAAA==',
    `${sri('A')} sha1-AAAAAAAAAAAAAAAAAAAAAAAAAAA=`,
    'sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  ].map(integrity => ({
    what: `the integrity ${integrity.slice(0, 20)}`,
    files: {
      'pnpm-lock.yaml': `lockfileVersion: '9.0'\npackages:\n  foo@1.0.0:\n    resolution: {integrity: '${integrity}'}\n`,
    },
    hits: [{ field: 'packages."foo@1.0.0".resolution.integrity', reason: WEAK_INTEGRITY }],
  })),
  // a key comes from the checked file, so its URL's user info is masked in the field's path too
  ...[
    [
      'an importer dependency',
      namedLockfile(SECRET_URL),
      `importers.".".dependencies."${MASKED_URL}"`,
      UNKNOWN_NAME,
    ],
    [
      'a peer',
      peerLockfile('^1.0.0', SECRET_URL),
      `packages."foo@1.0.0".peerDependencies."${MASKED_URL}"`,
      UNKNOWN_NAME,
    ],
    [
      'a snapshot key',
      `lockfileVersion: '9.0'\nsnapshots:\n  'x@${SECRET_URL}.tgz': {}\n`,
      `snapshots."x@${MASKED_URL}.tgz"`,
      UNKNOWN_FORM,
    ],
    [
      'a package key',
      `lockfileVersion: '9.0'\npackages:\n  'x@${SECRET_URL}.tgz':\n    resolution: {integrity: ${sri('A')}}\n`,
      `packages."x@${MASKED_URL}.tgz"`,
      UNKNOWN_FORM,
    ],
  ].map(([where = '', text = '', field = '', reason = '']) => ({
    what: `the user info of a URL in ${where}'s name, masked in the field's path`,
    files: { 'pnpm-lock.yaml': text },
    hits: [{ field, reason }],
  })),
];

describe('the supply check', () => {
  for (const row of passing) {
    test(`passes ${row.what}`, async () => {
      assert.deepEqual(await hitsOf(row), []);
    });
  }

  for (const row of refused) {
    test(`refuses ${row.what}, by file, field and value`, async () => {
      const [file = ''] = [...Object.keys(row.files), ...(row.deleted ?? [])];
      assertHits(
        await hitsOf(row),
        row.hits.map(hit => ({ file, ...hit })),
      );
    });
  }
});

describe('a hit as one line', () => {
  const files = [
    // A guard of existing behavior: shownPath's former JSON.stringify escaped a line break too.
    ['a line break', 'a\nb/package.json', '"a\\nb/package.json"'],
    ['a bidi override', 'a\u{202e}b/package.json', '"a\\u{202e}b/package.json"'],
  ];
  for (const [what, file, named] of files) {
    test(`names a file with ${what} quoted, the character escaped`, () => {
      const hit = { file, field: 'dependencies.x', value: '"latest"', reason: 'a dist-tag' };
      assert.equal(hitLine(hit), `${named} dependencies.x "latest" (a dist-tag)`);
    });
  }

  // yaml's message quotes the directive's line; CI prints the hit, and a CR in it would let GitHub's
  // runner read '::warning::forged' as a workflow command.
  const quoted = [
    ['a carriage return', '\r'],
    ['a line separator', '\u{2028}'],
    ['a bidi override', '\u{202e}'],
  ];
  for (const [what, char] of quoted) {
    test(`names a YAML error whose text holds ${what} by its code, line and column alone`, async () => {
      const lockfile = `%YAML 1.2${char}::warning::forged\n---\nlockfileVersion: '9.0'\n`;
      const hits = await hitsOf({ files: { 'pnpm-lock.yaml': lockfile } });
      assert.deepEqual(Array.isArray(hits) ? hits.map(hitLine) : hits, [
        'pnpm-lock.yaml (YAML with an error (BAD_DIRECTIVE at line 1, column 7))',
      ]);
    });
  }
});

// a manifest and a lockfile that pin main's head
const PINNED = {
  'package.json': pinnedManifest('utils', HEAD),
  'pnpm-lock.yaml': pinnedLockfile(HEAD),
};

// GitHub's answer of `status`, whatever is asked
const answering =
  (status: number, text: string, headers: Record<string, string> = {}): Fetch =>
  async () => ({ status, headers, text });

// The install of honeyglass/adx as pnpm 12.9.0 recorded it on 2026-11-26, byte for byte. Its
// files end in .txt, as the supply check reads every tracked package.json and pnpm-lock.yaml
// as the repository's own, whose pins would count against its one commit per repository.
const RECORDED = Object.fromEntries(
  ['package.json', 'pnpm-lock.yaml'].map(name => [
    name,
    readFileSync(new URL(`../fixtures/adx-install/${name}.txt`, import.meta.url), 'utf8'),
  ]),
);

// a fetch that records each request and answers as `answer` does
const recorded = (answer: Fetch = github) => {
  const asked: { url: string; headers: Record<string, string> }[] = [];
  const fetch: Fetch = async (url, init) => {
    asked.push({ url, headers: init.headers });
    return answer(url, init);
  };
  return { asked, fetch };
};

// adxLockfile with rxjs' tslib at utils' tarball at `sha`: a git source under a name that no
// entry of the git sources binds to honeyglass/utils.
const renamedTarball = (sha: string) =>
  adxLockfile(ADX_HEAD).replace('      tslib: 2.9.1\n', `      tslib: ${CODELOAD}${sha}\n`);

// a fetch that fails for honeyglass/adx alone and answers for utils as `github` does
const adxFailing: Fetch = async (url, init) =>
  url.startsWith(ADX_COMPARE)
    ? { status: 502, headers: {}, text: 'Bad Gateway' }
    : github(url, init);

// a fetch whose host cannot be reached
const unreachable: Fetch = async () => {
  throw new Error('getaddrinfo ENOTFOUND api.github.com');
};
// a fetch that never answers, and a wait that ends at once, so the deadline passes first
const hanging: Fetch = () => new Promise(() => {});
const instant = async () => {};

describe('the supply check asking GitHub whether a pinned commit lies on main', () => {
  test('asks once per commit, at the compare of main with it, without a token when it has none', async () => {
    const { asked, fetch } = recorded();
    assert.deepEqual(await hitsOf({ files: PINNED, fetch }), []);
    assert.deepEqual(
      asked.map(({ url }) => url),
      [`${COMPARE}${HEAD}`],
    );
    assert.equal(asked[0]?.headers.authorization, undefined);
  });

  test("asks about pnpm's recorded install of adx at the compare of each repository's main", async () => {
    const { asked, fetch } = recorded(
      answering(200, '{"status":"identical","ahead_by":0,"behind_by":0}'),
    );
    assert.deepEqual(await hitsOf({ files: RECORDED, fetch }), []);
    assert.deepEqual(
      asked.map(({ url }) => url),
      [
        'https://api.github.com/repos/honeyglass/adx/compare/main...2a7536ced9d17f63e8318d43ab542f86f1a6dd99',
        'https://api.github.com/repos/honeyglass/utils/compare/main...a6c8b941393ba0831b2909a54dae0a59d40f50bf',
      ],
    );
  });

  test("refuses utils' commit pinned as adx, asking adx's main, as utils' main proves nothing for adx", async () => {
    const { asked, fetch } = recorded();
    const files = { 'package.json': adxManifest(HEAD) };
    assertHits(await hitsOf({ files, fetch }), [
      { field: 'dependencies.@honeyglass/adx', reason: OFF_ADX_MAIN },
    ]);
    assert.deepEqual(
      asked.map(({ url }) => url),
      [`${ADX_COMPARE}${HEAD}`, `${COMPARE}${HEAD}`],
    );
  });

  test('refuses two commits of one repository at their fields, and asks about the other alone', async () => {
    const { asked, fetch } = recorded();
    const files = {
      'package.json': adxManifest(ADX_HEAD, HEAD),
      'pnpm-lock.yaml': adxLockfile(ADX_HEAD, BEHIND),
    };
    const reason = `one of 2 commits of honeyglass/utils pinned at once, and a check passes one per repository`;
    assertHits(await hitsOf({ files, fetch }), [
      { file: 'package.json', field: 'dependencies.@honeyglass/utils', reason },
      ...peerFields(ADX_HEAD, BEHIND).map(field => ({ file: 'pnpm-lock.yaml', field, reason })),
    ]);
    assert.deepEqual(
      asked.map(({ url }) => url),
      [`${ADX_COMPARE}${ADX_HEAD}`],
    );
  });

  test("refuses as GitHub's refusal when GitHub fails for adx alone and utils' commit lies on main", async () => {
    const { asked, fetch } = recorded(adxFailing);
    const answer = await hitsOf({ files: { 'package.json': adxManifest(ADX_HEAD) }, fetch });
    assert.ok(isRefusal(answer), `hits in place of a refusal: ${JSON.stringify(answer)}`);
    assert.equal(answer.kind, 'retry');
    assert.equal(answer.step, 'supply check');
    assert.deepEqual(
      asked.map(({ url }) => url),
      [`${ADX_COMPARE}${ADX_HEAD}`, `${COMPARE}${HEAD}`],
    );
  });

  test("keeps utils' off-main hit in place of GitHub's refusal when GitHub fails for adx alone", async () => {
    const files = { 'package.json': adxManifest(ADX_HEAD, FORK) };
    assertHits(await hitsOf({ files, fetch: adxFailing }), [
      { field: 'dependencies.@honeyglass/utils', reason: OFF_UTILS_MAIN },
    ]);
  });

  test("refuses utils' tarball that a snapshot dependency names under another name, asking GitHub of the bound pins alone", async () => {
    const { asked, fetch } = recorded();
    assertHits(await hitsOf({ files: { 'pnpm-lock.yaml': renamedTarball(HEAD) }, fetch }), [
      { field: 'snapshots."rxjs@7.8.2".dependencies.tslib', reason: UNBOUND_PINNING },
    ]);
    assert.deepEqual(
      asked.map(({ url }) => url),
      [`${ADX_COMPARE}${ADX_HEAD}`, `${COMPARE}${HEAD}`],
    );
  });

  test("refuses utils' second commit under another name by its name, which counts no commit", async () => {
    assertHits(await hitsOf({ files: { 'pnpm-lock.yaml': renamedTarball(BEHIND) } }), [
      { field: 'snapshots."rxjs@7.8.2".dependencies.tslib', reason: UNBOUND_PINNING },
    ]);
  });

  test("refuses as GitHub's refusal when GitHub fails for both repositories", async () => {
    const files = { 'package.json': adxManifest(ADX_HEAD) };
    const answer = await hitsOf({ files, fetch: answering(502, 'Bad Gateway') });
    assert.ok(isRefusal(answer), `hits in place of a refusal: ${JSON.stringify(answer)}`);
    assert.equal(answer.kind, 'retry');
    assert.equal(answer.step, 'supply check');
  });

  test("sends CI's token as a bearer token", async () => {
    const { asked, fetch } = recorded();
    assert.deepEqual(await hitsOf({ files: PINNED, fetch, token: 'ghs_x' }), []);
    assert.equal(asked[0]?.headers.authorization, 'Bearer ghs_x');
  });

  test('asks GitHub nothing for dependency files without a pinned commit', async () => {
    const { asked, fetch } = recorded();
    assert.deepEqual(await hitsOf({ files: { 'pnpm-lock.yaml': BLOG_LOCKFILE }, fetch }), []);
    assert.deepEqual(asked, []);
  });

  test('refuses two pinned commits at once at every field that names one, asking GitHub nothing', async () => {
    const { asked, fetch } = recorded();
    const files = {
      'package.json': pinnedManifest('utils', HEAD),
      'pnpm-lock.yaml': pinnedLockfile(BEHIND),
    };
    assertHits(await hitsOf({ files, fetch }), [
      { file: 'package.json', field: 'dependencies.@honeyglass/utils' },
      ...pinnedFields(BEHIND).map(field => ({ file: 'pnpm-lock.yaml', field })),
    ]);
    assert.deepEqual(asked, []);
  });

  test("keeps the other hits beside GitHub's refusal", async () => {
    const files = { ...PINNED, 'packages/a/package.json': manifestWith('link:../../../x') };
    assertHits(await hitsOf({ files, fetch: unreachable }), [
      { file: 'packages/a/package.json', field: 'dependencies.x' },
    ]);
  });

  for (const { what, fetch, sleep, kind } of [
    { what: 'GitHub cannot be reached', fetch: unreachable, kind: 'ask' },
    {
      what: 'GitHub does not answer before the deadline',
      fetch: hanging,
      sleep: instant,
      kind: 'retry',
    },
    {
      what: 'GitHub refuses at its rate limit',
      fetch: answering(403, '{"message":"API rate limit exceeded"}', {
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': '1794351600',
      }),
      kind: 'retry',
    },
    {
      what: 'GitHub asks to wait with a 403',
      fetch: answering(403, '{"message":"secondary rate limit"}', { 'retry-after': '60' }),
      kind: 'retry',
    },
    {
      what: 'GitHub asks to slow down',
      fetch: answering(429, '', { 'retry-after': '60' }),
      kind: 'retry',
    },
    { what: 'GitHub fails', fetch: answering(502, 'Bad Gateway'), kind: 'retry' },
    {
      what: 'GitHub refuses the token',
      fetch: answering(401, '{"message":"Bad credentials"}'),
      kind: 'ask',
    },
    { what: 'GitHub answers no JSON', fetch: answering(200, '<html>'), kind: 'ask' },
    { what: 'GitHub answers no status', fetch: answering(200, '{}'), kind: 'ask' },
    { what: 'the fetch answers nothing', fetch: async () => undefined, kind: 'ask' },
    {
      what: 'the fetch answers a status that is no number',
      fetch: async () => ({ status: '200', headers: {}, text: '{"status":"identical"}' }),
      kind: 'ask',
    },
  ]) {
    test(`refuses as ${kind}, so no commit passes unasked, naming the CI job, when ${what}`, async () => {
      const answer = await hitsOf({ files: PINNED, fetch, sleep });
      assert.ok(isRefusal(answer), `hits in place of a refusal: ${JSON.stringify(answer)}`);
      assert.equal(answer.kind, kind);
      assert.equal(answer.step, 'supply check');
      assert.match(answer.next, /the CI job/);
    });
  }
});

// the reason of every field that pins one of two commits of honeyglass/adx
const TWO_ADX = `one of 2 commits of honeyglass/adx pinned at once, and a check passes one per repository`;

describe("the supply check without GitHub's API, as the commit tool and make-repo run it", () => {
  for (const [what, sha] of [
    ["main's head", HEAD],
    ["a fork's commit, which only CI refuses,", FORK],
  ] as const) {
    test(`passes a pin of ${what} on its form alone`, async () => {
      const files = {
        'package.json': pinnedManifest('utils', sha),
        'pnpm-lock.yaml': pinnedLockfile(sha),
      };
      assert.deepEqual(await localHitsOf(files), []);
    });
  }

  test("passes pnpm's recorded install of adx on its form alone", async () => {
    assert.deepEqual(await localHitsOf(RECORDED), []);
  });

  // Each input took the check seconds or never returned before its fix, as its cost grew with
  // the square of its size or faster, and assertSubquadratic fails for such a cost.
  test('refuses 32000 distinct commits of honeyglass/utils at their fields in less than quadratic time', async () => {
    const shas = Array.from({ length: 32_000 }, (_, i) => i.toString(16).padStart(40, '0'));
    // utils under its own name in each of the five fields a manifest pins from, so every pin is
    // bound and each file holds five; a file of its own per pin would cost the test runner's
    // promise tracking more than the check
    const FIELDS = [
      'dependencies',
      'devDependencies',
      'optionalDependencies',
      'peerDependencies',
      'resolutions',
    ];
    // the first `count` of the commits
    const filesOf = (count: number) =>
      Object.fromEntries(
        Array.from({ length: count / FIELDS.length }, (_, i) => [
          `p/${i}/package.json`,
          JSON.stringify(
            Object.fromEntries(
              FIELDS.map((field, f) => [
                field,
                { '@honeyglass/utils': `github:honeyglass/utils#${shas[i * FIELDS.length + f]}` },
              ]),
            ),
          ),
        ]),
      );
    const reason =
      'one of 32000 commits of honeyglass/utils pinned at once, and a check passes one per repository';
    const hits = await localHitsOf(filesOf(shas.length));
    assertHits(
      hits,
      shas.map((sha, k) => ({
        file: `p/${Math.floor(k / FIELDS.length)}/package.json`,
        field: `${FIELDS[k % FIELDS.length]}.@honeyglass/utils`,
        value: `"github:honeyglass/utils#${sha}"`,
        reason,
      })),
    );
    // each line holds its own field, value and the count, so k fields print k short lines
    assert.ok(Array.isArray(hits) && hits.every(hit => hitLine(hit).length < 250));
    await assertSubquadratic(filesOf, 2_000, shas.length);
  });

  test("masks a value of 100000 characters before a '://' with no '@' in less than quadratic time", async () => {
    const filesOf = (length: number) => ({
      'package.json': manifestWith(`${'a'.repeat(length)}://`),
    });
    const hits = await localHitsOf(filesOf(100_000));
    assertHits(hits, [{ field: 'dependencies.x', value: `"${'a'.repeat(76)}...` }]);
    await assertSubquadratic(filesOf, 6_250, 100_000);
  });

  // The form before the fix read a lone x as a range and as a dist-tag, and took about 1.8 times
  // as long for each x more: at 24 x's it still ends, so the test fails in place of hanging as it
  // did at 40. Up to about 3000 x's the call's fixed cost outweighs the work per x, so these
  // sizes tell a cost that doubles with each x from a linear one, not a quadratic one.
  test("refuses a peer range of 24 x's joined by || before a stray character in time that does not double with each x", async () => {
    const filesOf = (count: number) => ({
      'pnpm-lock.yaml': peerLockfile(`${'x||'.repeat(count)}!`),
    });
    const hits = await localHitsOf(filesOf(24));
    assertHits(hits, [
      { field: 'packages."foo@1.0.0".peerDependencies.react', reason: UNKNOWN_PEER },
    ]);
    await assertSubquadratic(filesOf, 3, 24);
  });

  test("refuses only the pnpm version of this repository's own manifest and lockfile on their form alone", async () => {
    const files = Object.fromEntries(
      ['package.json', 'pnpm-lock.yaml'].map(name => [
        name,
        readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8'),
      ]),
    );
    // CI's pinned older check still wants pnpm 12.9.0 here; the next change sets this back to no hit
    assert.deepEqual(await localHitsOf(files), [
      {
        file: 'package.json',
        field: 'packageManager',
        value: '"pnpm@12.9.0+sha512.8f64efa0b792986ca98ae568791bcd7722807e274c4f0c1d9853c6211...',
        reason: 'a value the template does not allow',
      },
    ]);
  });

  test("refuses utils' tarball that a snapshot dependency names under another name on its form alone", async () => {
    assertHits(await localHitsOf({ 'pnpm-lock.yaml': renamedTarball(HEAD) }), [
      { field: 'snapshots."rxjs@7.8.2".dependencies.tslib', reason: UNBOUND_PINNING },
    ]);
  });

  for (const { what, files, hits } of [
    {
      what: 'a short sha',
      files: { 'package.json': manifestWith(`github:honeyglass/utils#${HEAD.slice(0, 7)}`) },
      hits: [{ file: 'package.json', field: 'dependencies.x' }],
    },
    {
      what: "another owner's utils",
      files: { 'package.json': manifestWith(`github:someone/utils#${HEAD}`) },
      hits: [{ file: 'package.json', field: 'dependencies.x' }],
    },
    {
      what: 'a merge key beside a good resolution',
      files: {
        'pnpm-lock.yaml': pinnedLockfile(HEAD).replace(
          '    resolution: {gitHosted',
          '    <<: {resolution: {tarball: https://evil.example/x.tgz}}\n    resolution: {gitHosted',
        ),
      },
      hits: [{ file: 'pnpm-lock.yaml', field: '' }],
    },
    {
      what: 'two pinned commits',
      files: {
        'package.json': pinnedManifest('utils', HEAD),
        'pnpm-lock.yaml': pinnedLockfile(BEHIND),
      },
      hits: [
        { file: 'package.json', field: 'dependencies.@honeyglass/utils' },
        ...pinnedFields(BEHIND).map(field => ({ file: 'pnpm-lock.yaml', field })),
      ],
    },
    {
      what: "an importer whose version names another commit than its specifier's",
      files: {
        'pnpm-lock.yaml': pinnedLockfile(HEAD).replace(
          `version: ${CODELOAD}${HEAD}`,
          `version: ${CODELOAD}${BEHIND}`,
        ),
      },
      hits: [
        { file: 'pnpm-lock.yaml', field: 'importers.".".dependencies.@honeyglass/utils.version' },
      ],
    },
    {
      what: 'two pinned commits of honeyglass/adx',
      files: {
        'package.json': pinnedManifest('adx', ADX_HEAD),
        'pnpm-lock.yaml': adxLockfile(ADX_FORK),
      },
      hits: [
        { file: 'package.json', field: 'dependencies.@honeyglass/adx', reason: TWO_ADX },
        ...adxFields(ADX_FORK).map(field => ({ file: 'pnpm-lock.yaml', field, reason: TWO_ADX })),
      ],
    },
  ]) {
    test(`refuses ${what} on its form alone`, async () => {
      assertHits(await localHitsOf(files), hits);
    });
  }

  // The forms a CI call that lost its fetch takes. Each fails tsc, as only formOnly leaves the main
  // question out; run anyway, the check asks a fetch it lacks and refuses the fork's commit.
  const forked = {
    staged: [
      {
        path: 'package.json',
        mode: '100644',
        text: pinnedManifest('utils', FORK),
      },
    ],
    deleted: [],
    kindOf,
    repository: PINNING,
  };
  const lost: Record<string, () => ReturnType<typeof supplyHits>> = {
    // @ts-expect-error neither GitHub's API nor formOnly
    "none of GitHub's API and no formOnly": () => supplyHits(forked),
    // @ts-expect-error the clock and the token without the fetch
    'its clock and token alone': () => supplyHits({ ...forked, sleep: idle, token: 'ghs_x' }),
    // @ts-expect-error the token alone
    'its token alone': () => supplyHits({ ...forked, token: 'ghs_x' }),
    'an undefined fetch': () =>
      // @ts-expect-error a fetch left undefined
      supplyHits({ ...forked, fetch: undefined, sleep: idle, token: 'ghs_x' }),
    // @ts-expect-error formOnly beside a fetch
    'a fetch beside formOnly': () => supplyHits({ ...forked, formOnly: true, fetch: unreachable }),
  };
  for (const [what, call] of Object.entries(lost)) {
    test(`refuses a pinned commit, unasked, for a call that lends ${what}`, async () => {
      const answer = await call();
      assert.ok(isRefusal(answer), `hits in place of a refusal: ${JSON.stringify(answer)}`);
      assert.equal(answer.kind, 'ask');
      assert.equal(answer.step, 'supply check');
    });
  }
});

describe('the files the supply check reads', () => {
  for (const { path, mode, isRead } of [
    { path: 'packages/a/package.json', mode: '100644', isRead: true },
    { path: 'pnpm-lock.yaml', mode: '100644', isRead: true },
    { path: 'Projects/bisku.io/pnpm-workspace.yaml', mode: '100644', isRead: true },
    { path: '.pnpmfile.cjs', mode: '100644', isRead: true },
    { path: 'Package.json', mode: '100644', isRead: true },
    { path: 'PNPM-WORKSPACE.YAML', mode: '100644', isRead: true },
    { path: 'Pnpm-Lock.yaml', mode: '100644', isRead: true },
    { path: 'README.md', mode: '100644', isRead: false },
    { path: 'package.json.bak', mode: '100644', isRead: false },
    { path: 'docs/guide', mode: '120000', isRead: true },
    { path: 'packages/a/.npmrc', mode: '100644', isRead: true },
    { path: '.NPMRC', mode: '100644', isRead: true },
    { path: '.pnpmﬁle.cjs', mode: '100644', isRead: true },
    { path: '.pnpmfile.cjſ', mode: '100644', isRead: true },
    { path: 'packages/a/package.jſon', mode: '100644', isRead: true },
    { path: 'node_modules/zod/index.js', mode: '100644', isRead: true },
    { path: 'packages/a/NODE_MODULES/x.js', mode: '100755', isRead: true },
    { path: 'node_modules.old/x.js', mode: '100644', isRead: false },
  ]) {
    test(`${isRead ? 'reads' : 'skips'} ${path} of mode ${mode}`, () => {
      assert.equal(isSupplyFile(path, mode), isRead);
    });
  }
});

describe('the files git reads attributes from', () => {
  for (const { path, isAttributes } of [
    { path: '.gitattributes', isAttributes: true },
    { path: 'packages/a/.GitAttributeſ', isAttributes: true },
    { path: '.gitattributes.bak', isAttributes: false },
    { path: 'docs/gitattributes', isAttributes: false },
  ]) {
    test(`${isAttributes ? 'counts' : 'skips'} ${path}`, () => {
      assert.equal(isAttributesFile(path), isAttributes);
    });
  }
});

// a listing as `git check-attr -z` prints it: each file, attribute and value ended by a NUL
const attributesOf = (rows: string[][]) =>
  rows
    .flat()
    .map(part => `${part}\0`)
    .join('');

describe('the attributes by which git converts a supply file in the worktree', () => {
  test('passes a file whose conversions are unspecified or unset', () => {
    const listing = attributesOf([
      ['package.json', 'filter', 'unspecified'],
      ['package.json', 'text', 'unset'],
    ]);
    assert.deepEqual(conversionHits(listing), []);
  });

  for (const [attribute = '', value = ''] of [
    ['working-tree-encoding', 'UTF-16LE'],
    ['filter', 'lfs'],
    ['ident', 'set'],
    ['eol', 'crlf'],
    ['text', 'auto'],
    ['crlf', 'set'],
  ]) {
    test(`refuses ${attribute} ${value}, which git is asked for, by file, attribute and value`, () => {
      const listing = attributesOf([
        ['a b/pnpm-lock.yaml', 'filter', 'unspecified'],
        ['a b/pnpm-lock.yaml', attribute, value],
      ]);
      assert.ok(CONVERSIONS.includes(attribute));
      assertHits(conversionHits(listing), [
        { file: 'a b/pnpm-lock.yaml', field: attribute, value: JSON.stringify(value) },
      ]);
    });
  }
});

describe('what a path holds, from one listing of the index or a tree', () => {
  // one stage per line for 'd', as an unmerged index lists it; the first answers
  const kindOf = kindsIn([
    { path: 'a-b/x', mode: '100644' },
    { path: 'a.b/x', mode: '100644' },
    { path: 'a/x', mode: '100644' },
    { path: 'ab', mode: '100755' },
    { path: 'ä/x', mode: '100644' },
    { path: '𝒳/y', mode: '100644' },
    { path: 'up', mode: '120000' },
    { path: 'sub', mode: '160000' },
    { path: 'd', mode: '100644' },
    { path: 'd', mode: '120000' },
  ]);
  for (const [path, kind] of [
    ['a', 'folder'],
    ['a-b', 'folder'],
    ['a.b', 'folder'],
    ['a.', undefined],
    ['a-', undefined],
    ['ab', 'file'],
    ['a/x', 'file'],
    ['ä', 'folder'],
    ['𝒳', 'folder'],
    ['up', 'link'],
    ['sub', undefined],
    ['d', 'file'],
    ['x', undefined],
  ] as const) {
    test(`answers ${path} as ${kind ?? 'none'}`, () => {
      assert.equal(kindOf(path), kind);
    });
  }
});
// URLs whose user info a URL parser reads, with a quote, a space, a line break or a second '@'
// in the password among them
const USER_INFO_CASES = [
  'https://user1:pw1@h.example/a.tgz',
  'https://user1:pw"1@h.example/a.tgz',
  'https://user1:pw 1@h.example/a.tgz',
  'https://user1:pw\u00a01@h.example/a.tgz',
  'https://user1:pw\u20281@h.example/a.tgz',
  'https://user1:pw\n1@h.example/a.tgz',
  'https://user1:pw\t1@h.example/a.tgz',
  'https://user1:p@w1@h.example/a.tgz',
  'https://user1@h.example/a.tgz',
  'git+ssh://user1:pw1@h.example/a.git',
  'HTTPS://user1:pw1@h.example/a.tgz',
  'foo://user1:pw1@h.example/a',
];

describe("a URL's user info in a hit's value", () => {
  for (const text of USER_INFO_CASES) {
    // the name escapes each character past ASCII, so U+2028 breaks no line of the report
    const named = JSON.stringify(text).replace(
      /[^\x20-\x7e]/gu,
      c => `\\u{${c.codePointAt(0)?.toString(16)}}`,
    );
    test(`masks what a URL parser reads as user and password in ${named}`, async () => {
      const url = new URL(text);
      assert.equal(url.username, 'user1');
      const hits = await localHitsOf({ 'package.json': manifestWith(text) });
      assert.ok(Array.isArray(hits), `a refusal in place of hits: ${JSON.stringify(hits)}`);
      const [hit] = hits;
      for (const part of ['user1', 'pw', decodeURIComponent(url.password)].filter(Boolean))
        assert.equal(hit?.value.includes(part), false, `${part} in ${hit?.value}`);
      assert.equal(hit?.value.includes('***@h.example'), true, hit?.value);
    });
  }
});

// The reasons of a git source a repository's entry does not bind to the name it stands under.
const UNBOUND_ADX =
  'a git source this repository may not use under this name; it may use @honeyglass/utils from github:honeyglass/utils alone';
const NO_SOURCE = 'a git source, of which this repository may use none';
// a manifest of `name` at `source`'s commit `sha`, in `field`
const sourced = (name: string, source: string, sha: string, field = 'dependencies') =>
  JSON.stringify({ [field]: { [name]: `github:${source}#${sha}` } });

describe('the git sources a repository may use, each bound to its package name', () => {
  test("passes oriko's two git sources, each under its own name, asking GitHub of each", async () => {
    const { asked, fetch } = recorded();
    const files = {
      'package.json': JSON.stringify({
        dependencies: {
          '@honeyglass/utils': `github:honeyglass/utils#${HEAD}`,
          '@honeyglass/adx': `github:honeyglass/adx#${ADX_HEAD}`,
        },
      }),
    };
    assert.deepEqual(await hitsOf({ files, fetch, repository: PINNING }), []);
    assert.deepEqual(
      asked.map(({ url }) => url),
      [`${COMPARE}${HEAD}`, `${ADX_COMPARE}${ADX_HEAD}`],
    );
  });

  // An unbound pin neither reaches GitHub nor counts toward a repository's one commit.
  for (const { what, repository, dependencies, hits, urls } of [
    {
      what: 'a bound pin alone, which GitHub is asked about',
      repository: 'honeyglass/actions',
      dependencies: { '@honeyglass/utils': `github:honeyglass/utils#${HEAD}` },
      hits: [],
      urls: [`${COMPARE}${HEAD}`],
    },
    {
      what: 'an unbound pin alone, which GitHub is not asked about at all',
      repository: 'honeyglass/actions',
      dependencies: { '@honeyglass/adx': `github:honeyglass/adx#${ADX_HEAD}` },
      hits: [{ field: 'dependencies.@honeyglass/adx', reason: UNBOUND_ADX }],
      urls: [],
    },
    {
      what: 'a bound and an unbound pin of one repository at two commits, GitHub asked of the bound one',
      repository: PINNING,
      dependencies: {
        '@honeyglass/utils': `github:honeyglass/utils#${HEAD}`,
        rxjs: `github:honeyglass/utils#${BEHIND}`,
      },
      hits: [{ field: 'dependencies.rxjs', reason: UNBOUND_PINNING }],
      urls: [`${COMPARE}${HEAD}`],
    },
  ]) {
    test(`asks GitHub exactly of the bound pins for ${what}`, async () => {
      const { asked, fetch } = recorded();
      const files = { 'package.json': JSON.stringify({ dependencies }) };
      assertHits(await hitsOf({ files, fetch, repository }), hits);
      assert.deepEqual(
        asked.map(({ url }) => url),
        urls,
      );
    });
  }

  for (const { what, repository, files, hits } of [
    {
      what: 'utils under the name rxjs in a package.json',
      repository: PINNING,
      files: { 'package.json': sourced('rxjs', 'honeyglass/utils', HEAD) },
      hits: [{ field: 'dependencies.rxjs', reason: UNBOUND_PINNING }],
    },
    {
      what: 'utils under the name rxjs in an importer, by its specifier and its version',
      repository: PINNING,
      files: {
        'pnpm-lock.yaml': `lockfileVersion: '9.0'\n\nimporters:\n\n  .:\n    dependencies:\n      rxjs:\n        specifier: github:honeyglass/utils#${HEAD}\n        version: ${CODELOAD}${HEAD}\n`,
      },
      hits: [
        { field: 'importers.".".dependencies.rxjs.specifier', reason: UNBOUND_PINNING },
        { field: 'importers.".".dependencies.rxjs.version', reason: UNBOUND_PINNING },
      ],
    },
    {
      what: 'utils under the name rxjs in a packages key and its tarball',
      repository: PINNING,
      files: {
        'pnpm-lock.yaml': `lockfileVersion: '9.0'\n\npackages:\n\n  'rxjs@${CODELOAD}${HEAD}':\n    resolution: {gitHosted: true, integrity: ${sri('A')}, tarball: ${CODELOAD}${HEAD}}\n    version: 7.8.2\n`,
      },
      hits: [
        { field: `packages.${JSON.stringify(`rxjs@${CODELOAD}${HEAD}`)}`, reason: UNBOUND_PINNING },
        {
          field: `packages.${JSON.stringify(`rxjs@${CODELOAD}${HEAD}`)}.resolution.tarball`,
          reason: UNBOUND_PINNING,
        },
      ],
    },
    {
      what: 'utils under the name rxjs in a snapshot key',
      repository: PINNING,
      files: {
        'pnpm-lock.yaml': `lockfileVersion: '9.0'\n\nsnapshots:\n\n  'rxjs@${CODELOAD}${HEAD}': {}\n`,
      },
      hits: [
        {
          field: `snapshots.${JSON.stringify(`rxjs@${CODELOAD}${HEAD}`)}`,
          reason: UNBOUND_PINNING,
        },
      ],
    },
    {
      what: "utils under the name rxjs in the peer suffix of adx's version and snapshot key",
      repository: PINNING,
      files: {
        'pnpm-lock.yaml': adxLockfile(ADX_HEAD).replaceAll(
          `(@honeyglass/utils@${CODELOAD}${HEAD})`,
          `(rxjs@${CODELOAD}${HEAD})`,
        ),
      },
      hits: [
        { field: adxFields(ADX_HEAD)[1], reason: UNBOUND_PINNING },
        {
          field: `snapshots.${JSON.stringify(`@honeyglass/adx@${ADX_CODELOAD}${ADX_HEAD}(rxjs@${CODELOAD}${HEAD})(zod@4.6.5)`)}`,
          reason: UNBOUND_PINNING,
        },
      ],
    },
    {
      what: "utils as a package's peer range under the name rxjs",
      repository: PINNING,
      files: { 'pnpm-lock.yaml': peerLockfile(`github:honeyglass/utils#${HEAD}`, 'rxjs') },
      hits: [{ field: 'packages."foo@1.0.0".peerDependencies.rxjs', reason: UNBOUND_PINNING }],
    },
    {
      what: 'utils under the name of the other listed source, @honeyglass/adx',
      repository: PINNING,
      files: { 'package.json': sourced('@honeyglass/adx', 'honeyglass/utils', HEAD) },
      hits: [{ field: 'dependencies.@honeyglass/adx', reason: UNBOUND_PINNING }],
    },
    {
      what: "adx under utils' name in oriko, whose entry holds both",
      repository: PINNING,
      files: { 'package.json': sourced('@honeyglass/utils', 'honeyglass/adx', ADX_HEAD) },
      hits: [{ field: 'dependencies.@honeyglass/utils', reason: UNBOUND_PINNING }],
    },
    {
      what: 'adx under its own name in adx, whose entry holds utils alone',
      repository: 'honeyglass/adx',
      files: { 'package.json': sourced('@honeyglass/adx', 'honeyglass/adx', ADX_HEAD) },
      hits: [{ field: 'dependencies.@honeyglass/adx', reason: UNBOUND_ADX }],
    },
    {
      what: 'utils under a resolutions selector, whose key is no name the entry holds',
      repository: PINNING,
      files: {
        'package.json': sourced('a>@honeyglass/utils', 'honeyglass/utils', HEAD, 'resolutions'),
      },
      hits: [{ field: 'resolutions."a>@honeyglass/utils"', reason: UNBOUND_PINNING }],
    },
    ...[undefined, 'honeyglass/blog', 'Honeyglass/oriko', 'honeyglass/oriko '].map(repository => ({
      what: `utils under its own name for ${JSON.stringify(repository) ?? 'no repository'}, which may use none`,
      repository,
      files: { 'package.json': pinnedManifest('utils', HEAD) },
      hits: [{ field: 'dependencies.@honeyglass/utils', reason: NO_SOURCE }],
    })),
  ]) {
    test(`refuses ${what}, asking GitHub of no repository the entry does not bind`, async () => {
      const { asked, fetch } = recorded();
      assertHits(
        await supplyHits({
          staged: Object.entries(files).map(([path, text]) => ({ path, mode: '100644', text })),
          deleted: [],
          kindOf,
          repository,
          fetch,
          sleep: idle,
          token: undefined,
        }),
        hits,
      );
      const bound = repository === undefined ? undefined : GIT_REPOSITORIES[repository];
      assert.ok(
        asked.every(({ url }) => bound?.some(source => url.includes(`/repos/${source}/`)) === true),
        JSON.stringify(asked.map(({ url }) => url)),
      );
    });
  }
});

// the repositories each entry of the git sources may pin, as the person listed them
const GIT_REPOSITORIES: Record<string, string[]> = {
  'honeyglass/oriko': ['honeyglass/utils', 'honeyglass/adx'],
  'honeyglass/adx': ['honeyglass/utils'],
  'honeyglass/actions': ['honeyglass/utils'],
  'honeyglass/speclint': ['honeyglass/utils'],
};

// The Dependabot workflows: a repository's workflow files against honeyglass/actions' workflow
// templates of its visibility, at the one commit they pin, as CI alone asks it.

// The commit the Dependabot workflows pin, on honeyglass/actions' main; a second one on main; one
// GitHub places beside main, ahead of it, or does not know; one on main from before the workflow
// templates.
const PIN = '5'.repeat(40);
const SECOND_PIN = '6'.repeat(40);
const DIVERGED_PIN = '7'.repeat(40);
const AHEAD_PIN = '8'.repeat(40);
const UNKNOWN_PIN = '9'.repeat(40);
const OLD_PIN = 'b'.repeat(40);
const OWN_REPOSITORY = 'honeyglass/oriko';
const OWN_API = `https://api.github.com/repos/${OWN_REPOSITORY}`;
const ACTIONS_API = 'https://api.github.com/repos/honeyglass/actions';
const RAW_MEDIA = 'application/vnd.github.raw+json';
const JSON_MEDIA = 'application/vnd.github+json';
// The workflow templates of each visibility, in the order GitHub lists a folder: by name.
const WORKFLOW_TEMPLATE_NAMES: Record<string, string[]> = {
  public: ['dependabot-auto-merge.yml', 'dependabot-rerun-active.yml', 'dependabot-rerun.yml'],
  private: ['dependabot-auto-merge.yml', 'dependabot-rerun.yml'],
};
// A workflow template as this repository holds it.
const workflowTemplateOf = (visibility: string, name: string) =>
  readFileSync(
    new URL(`../../dependabot-auto-merge/workflows/${visibility}/${name}`, import.meta.url),
    'utf8',
  );
// A workflow template as a caller copies it, with every <commit> as `pin`.
const copied = (visibility: string, name: string, pin = PIN) =>
  workflowTemplateOf(visibility, name).replaceAll('<commit>', pin);
// The workflow files of a repository of the visibility: each workflow template under its name.
const workflowsOf = (visibility: string, pin = PIN): Record<string, string> =>
  Object.fromEntries(
    (WORKFLOW_TEMPLATE_NAMES[visibility] ?? []).map(name => [
      `.github/workflows/${name}`,
      copied(visibility, name, pin),
    ]),
  );
// A CI workflow that runs the supply check alone, at a commit of its own.
const CI_WORKFLOW = `name: ci
on:
  push:
permissions:
  contents: read
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: honeyglass/actions/supply-check@${'c'.repeat(40)}
`;
// A workflow that names nothing of honeyglass/actions.
const CHECKOUT_WORKFLOW = `name: ci
on:
  push:
permissions:
  contents: read
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@${'d'.repeat(40)}
`;
// A workflow whose one step `uses`, as the old rerun-state workflow ran its action.
const runningWorkflow = (uses: string) => `name: dependabot-rerun-state
on:
  pull_request:
permissions:
  contents: read
jobs:
  rerun-state:
    runs-on: ubuntu-latest
    permissions:
      actions: read
    steps:
      - uses: ${uses}
`;
// The field of each pin in a workflow template, in the order the check reads them.
const PIN_FIELDS: Record<string, string[]> = {
  'dependabot-auto-merge.yml': ['jobs.check.steps[0].uses', 'jobs.merge.steps[0].uses'],
  'dependabot-rerun-active.yml': ['jobs.rerun-active.steps[0].uses'],
  'dependabot-rerun.yml': ['jobs.find.steps[0].uses', 'jobs.rerun.steps[0].uses'],
};
// A hit of `reason` at each pin of a public repository's three workflow templates.
const publicPinHits = (reason: string) =>
  WORKFLOW_TEMPLATE_NAMES['public']!.flatMap(name =>
    (PIN_FIELDS[name] ?? []).map(field => ({ file: `.github/workflows/${name}`, field, reason })),
  );

const missingReason = (visibility: string, name: string) =>
  `missing, while a ${visibility} repository with a Dependabot workflow holds every workflow template of dependabot-auto-merge/workflows/${visibility}/ of honeyglass/actions at ${PIN}; copy dependabot-auto-merge/workflows/${visibility}/${name} here, with <commit> as ${PIN}`;
const differsReason = (visibility: string, name: string) =>
  `other bytes than the workflow template dependabot-auto-merge/workflows/${visibility}/${name} of honeyglass/actions at ${PIN}, with <commit> read as ${PIN}; copy that workflow template here again`;
const foreignReason = (visibility: string) =>
  `a Dependabot workflow, by its name or an action of honeyglass/actions/dependabot-auto-merge/ it names, while dependabot-auto-merge/workflows/${visibility}/ of honeyglass/actions at ${PIN} holds no workflow template of its name; delete the file, or rename it to the workflow template it equals`;
const PIN_FORM =
  'a value of a Dependabot workflow which names honeyglass/actions/ other than as honeyglass/actions/<path>@<commit>, a full commit sha in lower case';
const NO_PIN =
  "a workflow file under the name of a workflow template of dependabot-auto-merge/workflows/, while no Dependabot workflow pins a commit of honeyglass/actions at which the check reads the workflow template it must equal; copy the workflow templates of the repository's visibility, or rename the file";
const TWO_PINS =
  'one of 2 commits of honeyglass/actions that the Dependabot workflows pin, and they pin one, at which the workflow templates are read';
const OFF_ACTIONS_MAIN =
  "a commit GitHub's API does not place on the main branch of honeyglass/actions, such as a fork's, which GitHub serves under the repository's URL too";
const NO_TEMPLATES = `a commit of honeyglass/actions, ${OLD_PIN}, whose dependabot-auto-merge/workflows/public/ holds no workflow templates, so the Dependabot workflows pin a commit that holds them`;
const NOT_REGULAR =
  'a workflow file tracked as no regular file, such as a symlink, whose content the supply check does not read, while it may run an action of honeyglass/actions/dependabot-auto-merge/; track it as a regular file';
const UNREADABLE_WORKFLOW =
  'a workflow file the supply check cannot read, as it reads workflow files only as YAML without errors, anchors, aliases, merge keys and explicit tags, and one it cannot read whole may run an action of honeyglass/actions/dependabot-auto-merge/ unseen; fix the YAML and write it without them';

const jsonAnswer = (status: number, body: unknown) => ({
  status,
  headers: {},
  text: JSON.stringify(body),
});
// GitHub's compare of honeyglass/actions' main with each pin, as its API names the status.
const PIN_STATUS: Record<string, string> = {
  [PIN]: 'identical',
  [SECOND_PIN]: 'behind',
  [OLD_PIN]: 'behind',
  [DIVERGED_PIN]: 'diverged',
  [AHEAD_PIN]: 'ahead',
};
const COMPARE_URL =
  /^https:\/\/api\.github\.com\/repos\/honeyglass\/actions\/compare\/main\.\.\.([0-9a-f]{40})$/;
const CONTENTS_URL =
  /^https:\/\/api\.github\.com\/repos\/honeyglass\/actions\/contents\/dependabot-auto-merge\/workflows\/(public|private)(?:\/([^?]+))?\?ref=([0-9a-f]{40})$/;
/**
 * GitHub as the check of the workflows asks it: OWN_REPOSITORY with the fields `repository` gives,
 * the compare of honeyglass/actions' main with each pin of PIN_STATUS, and the workflow templates
 * of this repository at PIN and SECOND_PIN, a folder's entries as `entries` gives them, each file
 * in the raw media type alone; 404 for everything else.
 */
const workflowGitHub =
  (repository: Record<string, unknown> = { visibility: 'public' }, entries?: unknown): Fetch =>
  async (url, { headers }) => {
    if (url === OWN_API) return jsonAnswer(200, { full_name: OWN_REPOSITORY, ...repository });
    const status = PIN_STATUS[COMPARE_URL.exec(url)?.[1] ?? ''];
    if (status !== undefined) return jsonAnswer(200, { status, ahead_by: 0, behind_by: 0 });
    const [, visibility = '', name, ref] = CONTENTS_URL.exec(url) ?? [];
    const names =
      ref === PIN || ref === SECOND_PIN ? (WORKFLOW_TEMPLATE_NAMES[visibility] ?? []) : [];
    const listed = names.map(entry => ({
      name: entry,
      path: `dependabot-auto-merge/workflows/${visibility}/${entry}`,
      type: 'file',
    }));
    if (name === undefined && names.length > 0) return jsonAnswer(200, entries ?? listed);
    if (name !== undefined && names.includes(name) && headers['accept'] === RAW_MEDIA)
      return { status: 200, headers: {}, text: workflowTemplateOf(visibility, name) };
    return jsonAnswer(404, { message: 'Not Found', status: '404' });
  };

type WorkflowRow = {
  what: string;
  files: Record<string, string>;
  modes?: Record<string, string>;
  // the repository the job runs in; null for a runner that names none
  repository?: string | null;
  fetch?: Fetch;
  sleep?: (ms: number) => Promise<void>;
  token?: string;
};

const workflowHitsOf = ({
  files,
  modes = {},
  repository = OWN_REPOSITORY,
  fetch = workflowGitHub(),
  sleep = idle,
  token,
}: Omit<WorkflowRow, 'what'>) =>
  workflowHits(
    Object.entries(files).map(([path, text]) => ({ path, mode: modes[path] ?? '100644', text })),
    repository ?? undefined,
    { fetch, sleep, token },
  );

const PRIVATE_REPOSITORY = workflowGitHub({ visibility: 'private' });
const RERUN = '.github/workflows/dependabot-rerun.yml';
const RERUN_ACTIVE = '.github/workflows/dependabot-rerun-active.yml';
const AUTO_MERGE = '.github/workflows/dependabot-auto-merge.yml';
const PUBLIC_RERUN = copied('public', 'dependabot-rerun.yml');
const PUBLIC_AUTO_MERGE = copied('public', 'dependabot-auto-merge.yml');

describe('the supply check of the Dependabot workflows', () => {
  test('passes a public repository whose three files are the workflow templates at a pin on main, after six reads', async () => {
    const { asked, fetch } = recorded(workflowGitHub());
    const files = { ...workflowsOf('public'), '.github/workflows/ci.yml': CI_WORKFLOW };
    assert.deepEqual(await workflowHitsOf({ files, fetch, token: 'ghs_x' }), []);
    const folder = `${ACTIONS_API}/contents/dependabot-auto-merge/workflows/public`;
    assert.deepEqual(
      asked.map(({ url, headers }) => [url, headers['accept'], headers['authorization']]),
      [
        [OWN_API, JSON_MEDIA, 'Bearer ghs_x'],
        [`${ACTIONS_API}/compare/main...${PIN}`, JSON_MEDIA, 'Bearer ghs_x'],
        [`${folder}?ref=${PIN}`, JSON_MEDIA, 'Bearer ghs_x'],
        [`${folder}/dependabot-auto-merge.yml?ref=${PIN}`, RAW_MEDIA, 'Bearer ghs_x'],
        [`${folder}/dependabot-rerun-active.yml?ref=${PIN}`, RAW_MEDIA, 'Bearer ghs_x'],
        [`${folder}/dependabot-rerun.yml?ref=${PIN}`, RAW_MEDIA, 'Bearer ghs_x'],
      ],
    );
  });

  test('passes a workflow template tracked as an executable file', async () => {
    const files = workflowsOf('public');
    assert.deepEqual(await workflowHitsOf({ files, modes: { [RERUN]: '100755' } }), []);
  });

  test('passes a private repository whose two files are the workflow templates, after five reads', async () => {
    const { asked, fetch } = recorded(PRIVATE_REPOSITORY);
    assert.deepEqual(await workflowHitsOf({ files: workflowsOf('private'), fetch }), []);
    assert.equal(asked.length, 5);
  });

  for (const { what, files } of [
    { what: 'no workflow file', files: {} },
    {
      what: 'a CI workflow that runs the supply check alone',
      files: { '.github/workflows/ci.yml': CI_WORKFLOW },
    },
    {
      what: 'a workflow of another name that runs an action of the repository',
      files: { '.github/workflows/ci.yml': runningWorkflow('./.github/actions/merge') },
    },
  ])
    test(`passes ${what}, asking GitHub nothing, whatever the job's repository`, async () => {
      const { asked, fetch } = recorded(workflowGitHub());
      assert.deepEqual(await workflowHitsOf({ files, fetch, repository: null }), []);
      assert.deepEqual(asked, []);
    });

  // A file under a workflow template's name is a Dependabot workflow whatever it names, so it
  // must equal its workflow template, and needs a pin to read it at.
  for (const { what, files } of [
    {
      what: 'a workflow under a workflow template name that names no Dependabot action',
      files: { [RERUN]: CHECKOUT_WORKFLOW },
    },
    {
      what: 'dependabot-auto-merge.yml running merge through an action of the repository',
      files: { [AUTO_MERGE]: runningWorkflow('./.github/actions/merge') },
    },
    {
      what: 'a workflow template name in upper case that names no Dependabot action',
      files: { '.github/workflows/DEPENDABOT-RERUN.YML': CHECKOUT_WORKFLOW },
    },
  ])
    test(`refuses ${what} alone, as it pins no commit, asking GitHub nothing`, async () => {
      const { asked, fetch } = recorded(workflowGitHub());
      const [file = ''] = Object.keys(files);
      assertHits(await workflowHitsOf({ files, fetch }), [{ file, field: '', reason: NO_PIN }]);
      assert.deepEqual(asked, []);
    });

  const refusedWorkflows: (WorkflowRow & { hits: Partial<SupplyHit>[] })[] = [
    {
      what: 'a find job given actions: write',
      files: {
        ...workflowsOf('public'),
        [RERUN]: PUBLIC_RERUN.replace(
          '    permissions: {}\n',
          '    permissions:\n      actions: write\n',
        ),
      },
      hits: [{ file: RERUN, field: '', reason: differsReason('public', 'dependabot-rerun.yml') }],
    },
    {
      what: 'a workflow template with CRLF line ends',
      files: { ...workflowsOf('public'), [RERUN]: PUBLIC_RERUN.replaceAll('\n', '\r\n') },
      hits: [{ file: RERUN, field: '', reason: differsReason('public', 'dependabot-rerun.yml') }],
    },
    {
      what: 'a public repository with the private dependabot-rerun.yml and without dependabot-rerun-active.yml',
      files: {
        [AUTO_MERGE]: PUBLIC_AUTO_MERGE,
        [RERUN]: copied('private', 'dependabot-rerun.yml'),
      },
      hits: [
        {
          file: RERUN_ACTIVE,
          field: '',
          reason: missingReason('public', 'dependabot-rerun-active.yml'),
        },
        { file: RERUN, field: '', reason: differsReason('public', 'dependabot-rerun.yml') },
      ],
    },
    {
      what: 'a private repository with the public three',
      files: workflowsOf('public'),
      fetch: PRIVATE_REPOSITORY,
      hits: [
        { file: RERUN, field: '', reason: differsReason('private', 'dependabot-rerun.yml') },
        { file: RERUN_ACTIVE, field: '', reason: foreignReason('private') },
      ],
    },
    {
      what: 'a leftover dependabot-rerun-state.yml that runs rerun-state at the pin',
      files: {
        ...workflowsOf('public'),
        '.github/workflows/dependabot-rerun-state.yml': runningWorkflow(
          `honeyglass/actions/dependabot-auto-merge/rerun-state@${PIN}`,
        ),
      },
      hits: [
        {
          file: '.github/workflows/dependabot-rerun-state.yml',
          field: '',
          reason: foreignReason('public'),
        },
      ],
    },
    {
      what: 'a .yaml twin of dependabot-rerun-active.yml',
      files: {
        ...workflowsOf('public'),
        '.github/workflows/dependabot-rerun-active.yaml': copied(
          'public',
          'dependabot-rerun-active.yml',
        ),
      },
      hits: [
        {
          file: '.github/workflows/dependabot-rerun-active.yaml',
          field: '',
          reason: foreignReason('public'),
        },
      ],
    },
    {
      what: 'a workflow under a name in other letter case',
      files: {
        ...workflowsOf('public'),
        '.github/workflows/Dependabot-Rerun-State.YML': runningWorkflow(
          `honeyglass/actions/dependabot-auto-merge/rerun-state@${PIN}`,
        ),
      },
      hits: [
        {
          file: '.github/workflows/Dependabot-Rerun-State.YML',
          field: '',
          reason: foreignReason('public'),
        },
      ],
    },
    {
      what: 'a leftover rerun-state.yml without the prefix',
      files: {
        ...workflowsOf('public'),
        '.github/workflows/rerun-state.yml': runningWorkflow(
          `honeyglass/actions/dependabot-auto-merge/rerun-state@${PIN}`,
        ),
      },
      hits: [
        { file: '.github/workflows/rerun-state.yml', field: '', reason: foreignReason('public') },
      ],
    },
    {
      what: 'a workflow that names the action through an escape in a double-quoted string',
      files: {
        ...workflowsOf('public'),
        '.github/workflows/old.yml': runningWorkflow(
          `"honeyglass/actions/dependabot\\u002dauto-merge/rerun-state@${PIN}"`,
        ),
      },
      hits: [{ file: '.github/workflows/old.yml', field: '', reason: foreignReason('public') }],
    },
    {
      what: 'a CI workflow that names the check action in other letter case',
      files: {
        ...workflowsOf('public'),
        '.github/workflows/ci.yml': runningWorkflow(
          `HoneyGlass/Actions/dependabot-auto-merge/check@${PIN}`,
        ),
      },
      hits: [
        {
          file: '.github/workflows/ci.yml',
          field: 'jobs.rerun-state.steps[0].uses',
          reason: PIN_FORM,
        },
      ],
    },
    {
      what: 'a public repository without dependabot-rerun.yml',
      files: {
        [AUTO_MERGE]: PUBLIC_AUTO_MERGE,
        [RERUN_ACTIVE]: copied('public', 'dependabot-rerun-active.yml'),
      },
      hits: [{ file: RERUN, field: '', reason: missingReason('public', 'dependabot-rerun.yml') }],
    },
    {
      what: 'a private repository without dependabot-auto-merge.yml',
      files: { [RERUN]: copied('private', 'dependabot-rerun.yml') },
      fetch: PRIVATE_REPOSITORY,
      hits: [
        {
          file: AUTO_MERGE,
          field: '',
          reason: missingReason('private', 'dependabot-auto-merge.yml'),
        },
      ],
    },
    {
      what: 'two files at two commits',
      files: {
        ...workflowsOf('public'),
        [RERUN_ACTIVE]: copied('public', 'dependabot-rerun-active.yml', SECOND_PIN),
      },
      hits: publicPinHits(TWO_PINS),
    },
    {
      what: 'one file at two commits',
      files: {
        ...workflowsOf('public'),
        [AUTO_MERGE]: PUBLIC_AUTO_MERGE.replace(`merge@${PIN}`, `merge@${SECOND_PIN}`),
      },
      hits: publicPinHits(TWO_PINS),
    },
    // a tag, a short id, a full id in upper case, and one digit too many
    ...['v1', PIN.slice(0, 7), 'A'.repeat(40), `${PIN}5`].map(ref => ({
      what: `a pin ${JSON.stringify(ref)}`,
      files: {
        ...workflowsOf('public'),
        [AUTO_MERGE]: PUBLIC_AUTO_MERGE.replace(`check@${PIN}`, `check@${ref}`),
      },
      hits: [{ file: AUTO_MERGE, field: 'jobs.check.steps[0].uses', reason: PIN_FORM }],
    })),
    {
      what: 'pins GitHub places beside main',
      files: workflowsOf('public', DIVERGED_PIN),
      hits: publicPinHits(OFF_ACTIONS_MAIN),
    },
    {
      what: 'pins ahead of main',
      files: workflowsOf('public', AHEAD_PIN),
      hits: publicPinHits(OFF_ACTIONS_MAIN),
    },
    {
      what: 'pins GitHub does not know',
      files: workflowsOf('public', UNKNOWN_PIN),
      hits: publicPinHits(OFF_ACTIONS_MAIN),
    },
    {
      what: 'pins at a commit on main without workflow templates',
      files: workflowsOf('public', OLD_PIN),
      hits: publicPinHits(NO_TEMPLATES),
    },
    {
      what: 'a workflow file tracked as a symlink',
      files: { ...workflowsOf('public'), '.github/workflows/x.yml': 'other.yml' },
      modes: { '.github/workflows/x.yml': '120000' },
      hits: [{ file: '.github/workflows/x.yml', field: '', reason: NOT_REGULAR }],
    },
    {
      what: 'a workflow file tracked as a submodule',
      files: { '.github/workflows/x.yml': '' },
      modes: { '.github/workflows/x.yml': '160000' },
      hits: [{ file: '.github/workflows/x.yml', field: '', reason: NOT_REGULAR }],
    },
    {
      what: 'a workflow file with an anchor, in a repository without Dependabot workflows',
      files: { '.github/workflows/ci.yml': `${CI_WORKFLOW}env: &shared\n  A: '1'\n` },
      hits: [{ file: '.github/workflows/ci.yml', field: '', reason: UNREADABLE_WORKFLOW }],
    },
    {
      what: 'a workflow file with a YAML error',
      files: { ...workflowsOf('public'), [RERUN]: `${PUBLIC_RERUN}jobs: [\n` },
      hits: [{ file: RERUN, field: '', reason: UNREADABLE_WORKFLOW }],
    },
    {
      what: 'a workflow that names the action in a !!binary value',
      files: {
        '.github/workflows/ci.yml': runningWorkflow(
          `!!binary ${Buffer.from(`honeyglass/actions/dependabot-auto-merge/merge@${PIN}`).toString('base64')}`,
        ),
      },
      hits: [{ file: '.github/workflows/ci.yml', field: '', reason: UNREADABLE_WORKFLOW }],
    },
    {
      what: 'a workflow file with a tag of its own, in a repository without Dependabot workflows',
      files: { '.github/workflows/ci.yml': `${CI_WORKFLOW}env: !custom\n  A: '1'\n` },
      hits: [{ file: '.github/workflows/ci.yml', field: '', reason: UNREADABLE_WORKFLOW }],
    },
    {
      what: 'a workflow template that names no Dependabot action, beside the others',
      files: { ...workflowsOf('public'), [RERUN]: CHECKOUT_WORKFLOW },
      hits: [{ file: RERUN, field: '', reason: differsReason('public', 'dependabot-rerun.yml') }],
    },
    {
      what: 'a workflow template name in upper case, beside the workflow templates',
      files: {
        ...workflowsOf('public'),
        '.github/workflows/DEPENDABOT-RERUN.YML': CHECKOUT_WORKFLOW,
      },
      hits: [
        {
          file: '.github/workflows/DEPENDABOT-RERUN.YML',
          field: '',
          reason: foreignReason('public'),
        },
      ],
    },
  ];
  for (const { hits, ...row } of refusedWorkflows)
    test(`refuses ${row.what}, by file and reason`, async () => {
      assertHits(await workflowHitsOf(row), hits);
    });

  const refusedAtRead: (WorkflowRow & { kind: string; asks: number })[] = [
    {
      what: 'a repository GitHub names internal',
      files: workflowsOf('public'),
      fetch: workflowGitHub({ visibility: 'internal' }),
      kind: 'ask',
      asks: 1,
    },
    {
      what: 'a repository GitHub names no visibility for',
      files: workflowsOf('public'),
      fetch: workflowGitHub({}),
      kind: 'ask',
      asks: 1,
    },
    {
      what: 'a runner that names no repository',
      files: workflowsOf('public'),
      repository: null,
      kind: 'fix',
      asks: 0,
    },
    ...['oriko', 'honeyglass/..', 'honeyglass/oriko/pulls', 'honeyglass/oriko?x=1'].map(name => ({
      what: `a runner that names the repository ${JSON.stringify(name)}`,
      files: workflowsOf('public'),
      repository: name,
      kind: 'fix',
      asks: 0,
    })),
    ...[
      ['a folder', { name: 'old', type: 'dir' }],
      ['a symlink', { name: 'dependabot-rerun.yml', type: 'symlink' }],
      ['a name in upper case', { name: 'Dependabot-Rerun.yml', type: 'file' }],
      ['a name that climbs', { name: '../ci.yml', type: 'file' }],
      ['a .yaml name', { name: 'dependabot-rerun.yaml', type: 'file' }],
    ].map(([entry, listed]) => ({
      what: `a workflow template folder that lists ${String(entry)}`,
      files: workflowsOf('public'),
      fetch: workflowGitHub(undefined, [
        { name: 'dependabot-auto-merge.yml', type: 'file' },
        listed,
      ]),
      kind: 'ask',
      asks: 3,
    })),
    {
      what: 'a workflow template folder that GitHub answers as one file',
      files: workflowsOf('public'),
      fetch: workflowGitHub(undefined, { name: 'public', type: 'file' }),
      kind: 'ask',
      asks: 3,
    },
  ];
  for (const { kind, asks, ...row } of refusedAtRead)
    test(`refuses ${row.what} as ${kind}, after ${asks} reads`, async () => {
      const { asked, fetch } = recorded(row.fetch ?? workflowGitHub());
      const answer = await workflowHitsOf({ ...row, fetch });
      assert.ok(isRefusal(answer), `hits in place of a refusal: ${JSON.stringify(answer)}`);
      assert.deepEqual([answer.kind, answer.step], [kind, 'supply check']);
      assert.equal(asked.length, asks);
    });

  // Each of the four reads, by the URL it asks.
  const reads: [string, (url: string) => boolean][] = [
    ["the repository's visibility", url => url === OWN_API],
    ["the compare of honeyglass/actions' main with the pin", url => COMPARE_URL.test(url)],
    [
      'the folder of workflow templates',
      url => CONTENTS_URL.exec(url)?.[2] === undefined && CONTENTS_URL.test(url),
    ],
    ['a workflow template', url => CONTENTS_URL.exec(url)?.[2] !== undefined],
  ];
  const failures: [string, Fetch, string, ((ms: number) => Promise<void>)?][] = [
    ['fails', answering(502, 'Bad Gateway'), 'retry'],
    [
      'refuses at its rate limit',
      answering(403, '{"message":"API rate limit exceeded"}', { 'x-ratelimit-remaining': '0' }),
      'retry',
    ],
    ['refuses the token', answering(403, '{"message":"Resource not accessible"}'), 'ask'],
    ['does not answer before the deadline', () => new Promise(() => {}), 'retry', instant],
    ['cannot be reached', unreachable, 'ask'],
  ];
  for (const [read, isRead] of reads)
    for (const [failure, failing, kind, sleep] of failures)
      test(`refuses as ${kind}, naming the CI job, when GitHub ${failure} at ${read}`, async () => {
        const healthy = workflowGitHub();
        const fetch: Fetch = (url, init) => (isRead(url) ? failing(url, init) : healthy(url, init));
        const answer = await workflowHitsOf({ files: workflowsOf('public'), fetch, sleep });
        assert.ok(isRefusal(answer), `hits in place of a refusal: ${JSON.stringify(answer)}`);
        assert.deepEqual([answer.kind, answer.step], [kind, 'supply check']);
        assert.match(answer.next, /the CI job/);
      });

  // No redirect is followed with the token: GitHub documents a 301 for the repository's read, as a
  // renamed or transferred repository answers, and a 302 for a contents read; a 307 of the compare
  // is a second case of the same cause.
  const MOVED = 'https://api.github.com/repositories/1';
  const redirects: [number, string, (url: string) => boolean, string][] = [
    [
      301,
      "the repository's visibility",
      url => url === OWN_API,
      'ask the user whether the repository was renamed or transferred, and to name it by its current name; the CI job stays red until it does',
    ],
    [
      302,
      'a workflow template',
      url => CONTENTS_URL.exec(url)?.[2] !== undefined,
      'ask the user to look at the redirect, which the check does not follow with the token; the CI job stays red until it does',
    ],
    [
      307,
      "the compare of honeyglass/actions' main with the pin",
      url => COMPARE_URL.test(url),
      'ask the user to look at the redirect, which the check does not follow with the token; the CI job stays red until it does',
    ],
  ];
  for (const [status, read, isRead, next] of redirects)
    test(`refuses a ${status} at ${read} as ask, naming the redirect it does not follow`, async () => {
      const healthy = workflowGitHub();
      const fetch: Fetch = async (url, init) =>
        isRead(url) ? { status, headers: { location: MOVED }, text: '' } : healthy(url, init);
      const answer = await workflowHitsOf({ files: workflowsOf('public'), fetch });
      assert.ok(isRefusal(answer), `hits in place of a refusal: ${JSON.stringify(answer)}`);
      assert.deepEqual([answer.kind, answer.step], ['ask', 'supply check']);
      assert.match(
        answer.reason,
        new RegExp(
          `^GitHub's API answered ${status} at \\S+, a redirect to "${MOVED}" that the check does not follow with the token, so (the Dependabot workflows|whether main holds the commit) went unchecked$`,
        ),
      );
      assert.equal(answer.next, next);
    });

  test('reads a file as a workflow only directly in .github/workflows/, by a .yml or .yaml name in any case', () => {
    assert.deepEqual(
      [
        '.github/workflows/ci.yml',
        '.github/workflows/ci.yaml',
        '.github/workflows/CI.YML',
        '.github/workflows/old/ci.yml',
        '.github/ci.yml',
        'docs/.github/workflows/ci.yml',
        '.github/workflows/ci.json',
        '.github/workflows/ci.yml.txt',
      ].map(isWorkflowFile),
      [true, true, true, false, false, false, false, false],
    );
  });
});

// The runners: every job of every workflow file runs on a runner of ALLOWED_RUNNERS, read from the
// file alone.

const MATRIX_OS = '${{ matrix.os }}';
const RUNNER = `a runner not on ALLOWED_RUNNERS (ubuntu-latest), as CI runs on Linux alone; write runs-on: <runner>, or runs-on: ${MATRIX_OS} with strategy.matrix.os a list of such runners and no include that sets os`;
const REUSABLE =
  "a job that calls a reusable workflow, whose runner the supply check does not see, while a job runs only on ALLOWED_RUNNERS (ubuntu-latest); write the job's steps into this file";
const NO_JOBS =
  'a workflow file the supply check cannot read as one YAML document with a map of jobs, so its runners went unseen, while a job runs only on ALLOWED_RUNNERS (ubuntu-latest); write it as one document with jobs';
const CI = '.github/workflows/ci.yml';
// A CI workflow whose one job `checks` holds the lines `job` before its steps.
const jobWorkflow = (job: string) => `name: ci
on:
  push:
permissions:
  contents: read
jobs:
  checks:
${job}    steps:
      - run: pnpm test
`;
// The lines of a job that runs on its matrix's os, with the matrix's lines `matrix`.
const matrixJob = (matrix: string) =>
  `    runs-on: ${MATRIX_OS}\n    strategy:\n      matrix:\n${matrix}`;
const UBUNTU_MATRIX = matrixJob('        os: [ubuntu-latest]\n');

describe('the supply check of the runners', () => {
  for (const { what, job } of [
    { what: 'runs-on: ubuntu-latest', job: '    runs-on: ubuntu-latest\n' },
    { what: `runs-on: ${MATRIX_OS} with os [ubuntu-latest]`, job: UBUNTU_MATRIX },
    {
      what: `runs-on: ${MATRIX_OS} with os [ubuntu-latest] and an include without os`,
      job: matrixJob('        os: [ubuntu-latest]\n        include:\n          - node: 24\n'),
    },
  ])
    test(`passes a job with ${what}, asking GitHub nothing, whatever the job's repository`, async () => {
      const { asked, fetch } = recorded(workflowGitHub());
      const files = { [CI]: jobWorkflow(job) };
      assert.deepEqual(await workflowHitsOf({ files, fetch, repository: null }), []);
      assert.deepEqual(asked, []);
    });

  test('passes a job with node beside os in its matrix, handed to the supply check as node-version', async () => {
    const steps = `    steps:
      - uses: honeyglass/actions/supply-check@${'c'.repeat(40)}
        with:
          node-version: \${{ matrix.node }}
      - run: pnpm install --frozen-lockfile
      - uses: honeyglass/actions/supply-check@${'c'.repeat(40)}
        with:
          mode: links
          node-version: \${{ matrix.node }}
`;
    const job = matrixJob('        os: [ubuntu-latest]\n        node: [24, 26]\n');
    const files = { [CI]: jobWorkflow(job).replace('    steps:\n', steps) };
    const { asked, fetch } = recorded(workflowGitHub());
    assert.deepEqual(await workflowHitsOf({ files, fetch }), []);
    assert.deepEqual(asked, []);
  });

  const refusedJobs: { what: string; job: string; field: string; value: string }[] = [
    ...['macos-latest', 'windows-latest', 'ubuntu-24.04', 'Ubuntu-Latest', 'self-hosted'].map(
      runner => ({
        what: `runs-on: ${runner}`,
        job: `    runs-on: ${runner}\n`,
        field: 'jobs.checks.runs-on',
        value: JSON.stringify(runner),
      }),
    ),
    {
      what: 'runs-on as a list of an allowed runner',
      job: '    runs-on: [ubuntu-latest]\n',
      field: 'jobs.checks.runs-on',
      value: '["ubuntu-latest"]',
    },
    {
      what: 'runs-on as a group with labels',
      job: '    runs-on:\n      group: linux\n      labels: [ubuntu-latest]\n',
      field: 'jobs.checks.runs-on',
      value: '{"group":"linux","labels":["ubuntu-latest"]}',
    },
    {
      what: 'runs-on as another expression',
      job: '    runs-on: ${{ inputs.os }}\n',
      field: 'jobs.checks.runs-on',
      value: '"${{ inputs.os }}"',
    },
    {
      what: 'runs-on as the matrix expression written without spaces',
      job: '    runs-on: ${{matrix.os}}\n    strategy:\n      matrix:\n        os: [ubuntu-latest]\n',
      field: 'jobs.checks.runs-on',
      value: '"${{matrix.os}}"',
    },
    { what: 'no runs-on', job: '', field: 'jobs.checks.runs-on', value: 'missing' },
    {
      what: `runs-on: ${MATRIX_OS} without a matrix`,
      job: `    runs-on: ${MATRIX_OS}\n`,
      field: 'jobs.checks.runs-on',
      value: JSON.stringify(MATRIX_OS),
    },
    {
      what: `runs-on: ${MATRIX_OS} with an empty os`,
      job: matrixJob('        os: []\n'),
      field: 'jobs.checks.runs-on',
      value: JSON.stringify(MATRIX_OS),
    },
    {
      what: `runs-on: ${MATRIX_OS} with os as an expression`,
      job: matrixJob('        os: ${{ fromJSON(inputs.runners) }}\n'),
      field: 'jobs.checks.runs-on',
      value: JSON.stringify(MATRIX_OS),
    },
    {
      what: `runs-on: ${MATRIX_OS} with an include that sets os`,
      job: matrixJob(
        '        os: [ubuntu-latest]\n        include:\n          - os: macos-latest\n',
      ),
      field: 'jobs.checks.runs-on',
      value: JSON.stringify(MATRIX_OS),
    },
    {
      what: `runs-on: ${MATRIX_OS} with an include as an expression`,
      job: matrixJob(
        '        os: [ubuntu-latest]\n        include: ${{ fromJSON(inputs.more) }}\n',
      ),
      field: 'jobs.checks.runs-on',
      value: JSON.stringify(MATRIX_OS),
    },
    {
      what: `runs-on: ${MATRIX_OS} with macos-latest beside ubuntu-latest in os`,
      job: matrixJob('        os: [ubuntu-latest, macos-latest]\n'),
      field: 'jobs.checks.strategy.matrix.os',
      value: '["ubuntu-latest","macos-latest"]',
    },
    {
      what: `runs-on: ${MATRIX_OS} with a map in os`,
      job: matrixJob('        os:\n          - group: linux\n'),
      field: 'jobs.checks.strategy.matrix.os',
      value: '[{"group":"linux"}]',
    },
  ];
  for (const { what, job, field, value } of refusedJobs)
    test(`refuses a job with ${what}, at ${field}, asking GitHub nothing`, async () => {
      const { asked, fetch } = recorded(workflowGitHub());
      const files = { [CI]: jobWorkflow(job) };
      assertHits(await workflowHitsOf({ files, fetch }), [
        { file: CI, field, value, reason: RUNNER },
      ]);
      assert.deepEqual(asked, []);
    });

  const refusedFiles: (WorkflowRow & { hits: Partial<SupplyHit>[] })[] = [
    {
      what: 'a job that calls a reusable workflow',
      files: {
        [CI]: 'on:\n  push:\njobs:\n  build:\n    uses: ./.github/workflows/build.yml\n',
      },
      hits: [
        {
          file: CI,
          field: 'jobs.build.uses',
          value: '"./.github/workflows/build.yml"',
          reason: REUSABLE,
        },
      ],
    },
    {
      what: 'a job that is no map',
      files: { [CI]: 'on:\n  push:\njobs:\n  build: macos-latest\n' },
      hits: [{ file: CI, field: 'jobs.build.runs-on', value: 'missing', reason: RUNNER }],
    },
    {
      what: 'one job of two on macos-latest, by its quoted name',
      files: {
        [CI]: `${jobWorkflow('    runs-on: ubuntu-latest\n')}  build mac:\n    runs-on: macos-latest\n    steps:\n      - run: pnpm test\n`,
      },
      hits: [{ file: CI, field: 'jobs."build mac".runs-on', value: '"macos-latest"' }],
    },
    ...[
      ['no jobs', 'on:\n  push:\n'],
      ['jobs as a list', 'on:\n  push:\njobs:\n  - runs-on: ubuntu-latest\n'],
      ['no document', ''],
      ['two documents', `${CI_WORKFLOW}---\n${CI_WORKFLOW}`],
    ].map(([what = '', text = '']) => ({
      what: `a workflow file with ${what}`,
      files: { [CI]: text },
      hits: [{ file: CI, field: '', value: '', reason: NO_JOBS }],
    })),
    {
      what: 'a job on macos-latest in a file with an alias, by the YAML alone',
      files: { [CI]: `${jobWorkflow('    runs-on: macos-latest\n')}env: &shared\n  A: '1'\n` },
      hits: [{ file: CI, field: '', reason: UNREADABLE_WORKFLOW }],
    },
    {
      what: 'a workflow template copied with macos-latest, before the bytes that differ',
      files: {
        ...workflowsOf('public'),
        [RERUN]: PUBLIC_RERUN.replace('runs-on: ubuntu-latest', 'runs-on: macos-latest'),
      },
      hits: [
        { file: RERUN, field: 'jobs.find.runs-on', value: '"macos-latest"', reason: RUNNER },
        { file: RERUN, field: '', reason: differsReason('public', 'dependabot-rerun.yml') },
      ],
    },
    {
      what: 'a job on macos-latest, in place of the refusal of a repository GitHub names internal',
      files: { ...workflowsOf('public'), [CI]: jobWorkflow('    runs-on: macos-latest\n') },
      fetch: workflowGitHub({ visibility: 'internal' }),
      hits: [{ file: CI, field: 'jobs.checks.runs-on', value: '"macos-latest"', reason: RUNNER }],
    },
  ];
  for (const { hits, ...row } of refusedFiles)
    test(`refuses ${row.what}, by file, field and reason`, async () => {
      assertHits(await workflowHitsOf(row), hits);
    });

  test("leaves the template check's hits and refusal as they are when every job passes", async () => {
    const files = { ...workflowsOf('public'), [CI]: jobWorkflow(UBUNTU_MATRIX) };
    assertHits(await workflowHitsOf({ files: { ...files, [RERUN]: CHECKOUT_WORKFLOW } }), [
      {
        file: RERUN,
        field: '',
        value: '',
        reason: differsReason('public', 'dependabot-rerun.yml'),
      },
    ]);
    const internal = workflowGitHub({ visibility: 'internal' });
    const answer = await workflowHitsOf({ files, fetch: internal });
    const without = await workflowHitsOf({ files: workflowsOf('public'), fetch: internal });
    assert.ok(isRefusal(answer), `hits in place of a refusal: ${JSON.stringify(answer)}`);
    assert.deepEqual(answer, without);
  });
});

describe('the Node versions the action supply-check sets up', () => {
  const { inputs, runs } = z
    .object({
      inputs: z.record(z.string(), z.object({ description: z.string(), default: z.unknown() })),
      runs: z.object({
        steps: z.array(
          z.looseObject({
            uses: z.string().optional(),
            run: z.string().optional(),
            with: z.record(z.string(), z.unknown()).optional(),
          }),
        ),
      }),
    })
    .parse(parse(readFileSync(new URL('../../supply-check/action.yml', import.meta.url), 'utf8')));
  const [refusal, first] = runs.steps;
  const last = runs.steps.at(-1);

  test('take the input node-version, with a description and the default 24', () => {
    assert.equal(inputs['node-version']?.default, 24);
    assert.match(inputs['node-version'].description, /\S/);
  });

  test('refuse in the first step every node-version but 24 and 26, by the list in its if and a script of fixed text', () => {
    assert.deepEqual(refusal, {
      if: `contains(fromJSON('["24", "26"]'), inputs.node-version) == false`,
      shell: 'bash',
      run: "echo 'the input node-version is 24 or 26; any other value fails the step' >&2\nexit 1\n",
    });
  });

  test('set up Node 24 right after the refusal, at a pinned actions/setup-node, whatever the caller hands in', () => {
    assert.match(first?.uses ?? '', /^actions\/setup-node@[0-9a-f]{40}$/);
    assert.deepEqual(first, {
      uses: first?.uses,
      with: { 'node-version': 24, 'package-manager-cache': false },
    });
  });

  test('end with the version of node-version, at the pin of the first actions/setup-node and without a cache', () => {
    assert.deepEqual(last, {
      uses: first?.uses,
      with: { 'node-version': '${{ inputs.node-version }}', 'package-manager-cache': false },
    });
  });

  test('name node-version beside the first actions/setup-node in the refusal and the last step alone', () => {
    const others = runs.steps.filter(step => step !== first);
    const named = others.filter(step => JSON.stringify(step).includes('node-version'));
    assert.deepEqual(named, [refusal, last]);
  });

  test('put no input into the text of a script, as no script holds an expression', () => {
    const scripts = runs.steps.flatMap(({ run }) => run ?? []);
    assert.deepEqual(
      scripts.filter(run => run.includes('${{')),
      [],
    );
  });
});

describe("the supply check's fetch port in CI", () => {
  // 10 MiB, the most bytes the port reads of one answer.
  const BOUND = 10 * 1024 * 1024;
  // A server on this machine that answers `bytes` bytes of the letter a, or with `status` a
  // redirect to five bytes, and records each request.
  const asked: string[] = [];
  const server = createServer((request, response) => {
    asked.push(request.url ?? '/');
    const searched = new URL(request.url ?? '/', 'http://127.0.0.1').searchParams;
    const status = searched.get('status');
    if (status !== null) {
      response.writeHead(Number(status), { location: '/?bytes=5' });
      response.end();
      return;
    }
    response.writeHead(200, { 'content-type': 'text/plain' });
    response.end(Buffer.alloc(Number(searched.get('bytes')), 'a'));
  });
  let url = '';
  before(async () => {
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  });
  after(() => {
    server.closeAllConnections();
    server.close();
  });
  const init = () => ({ headers: {}, signal: AbortSignal.timeout(30_000) });

  test('reads an answer of 10 MiB whole', async () => {
    const answer = z
      .object({ status: z.number(), text: z.string() })
      .parse(await nodeFetch(`${url}?bytes=${BOUND}`, init()));
    assert.deepEqual([answer.status, answer.text.length], [200, BOUND]);
  });

  test('throws for an answer one byte larger, and reads no more of it', async () => {
    await assert.rejects(nodeFetch(`${url}?bytes=${BOUND + 1}`, init()), RangeError);
  });

  // A 302, as GitHub documents for a contents read, and a 301, its answer for a renamed repository.
  for (const status of [302, 301])
    test(`answers a ${status} as it is, and follows it not`, async () => {
      asked.length = 0;
      const answer = z
        .object({ status: z.number(), headers: z.record(z.string(), z.string()) })
        .parse(await nodeFetch(`${url}?status=${status}`, init()));
      assert.deepEqual([answer.status, answer.headers['location']], [status, '/?bytes=5']);
      assert.deepEqual(asked, [`/?status=${status}`]);
    });
});

describe("the supply check's program on the workflow files", () => {
  const ROOT = fileURLToPath(new URL('../../', import.meta.url));
  const { bin } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    bin: Record<string, string>;
  };
  const program = join(ROOT, bin['supply-check'] ?? '');
  const scratch = mkdtempSync(join(tmpdir(), 'supplycheck-workflows.'));
  after(() => rmSync(scratch, { recursive: true, force: true }));

  // A git repository in a temp folder whose index holds each file beside a manifest and a
  // pnpm-workspace.yaml that pass, so no hit but the workflows' stands and nothing pins a commit.
  const repositoryWith = (files: Record<string, string>) => {
    const dir = mkdtempSync(join(scratch, 'repo.'));
    const all = {
      'package.json': '{ "private": true }\n',
      'pnpm-workspace.yaml': SETTINGS,
      ...files,
    };
    for (const [path, text] of Object.entries(all)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    execFileSync('git', ['-C', dir, 'init', '-q'], { stdio: 'pipe' });
    execFileSync('git', ['-C', dir, 'add', '-A'], { stdio: 'pipe' });
    return dir;
  };
  // A port on this machine that nothing listens on: the proxy of every request of the program, so
  // a request to GitHub fails before it leaves this machine.
  let closedUrl = '';
  before(async () => {
    const closed = createServer();
    await new Promise<void>(resolve => closed.listen(0, '127.0.0.1', resolve));
    closedUrl = `http://127.0.0.1:${(closed.address() as AddressInfo).port}`;
    await new Promise(resolve => closed.close(resolve));
  });
  // The program's check for `repository` in `dir`, with no token and the environment `env`.
  const checked = (dir: string, env: Record<string, string> = {}, repository = OWN_REPOSITORY) =>
    spawnSync('node', [program, 'check', repository], {
      cwd: dir,
      encoding: 'utf8',
      env: {
        PATH: process.env['PATH'] ?? '',
        ...env,
        NODE_USE_ENV_PROXY: '1',
        HTTP_PROXY: closedUrl,
        HTTPS_PROXY: closedUrl,
      },
    });

  test('asks GitHub about the repository GITHUB_REPOSITORY names, not the one its argument names', () => {
    const dir = repositoryWith(workflowsOf('public'));
    const env = { GITHUB_REPOSITORY: OWN_REPOSITORY };
    const { status, stdout, stderr } = checked(dir, env, 'honeyglass/blog');
    assert.deepEqual([status, stdout], [1, '']);
    const found = readRefusal(stderr.split('\n').slice(1, -2).join('\n'));
    assert.deepEqual([found?.kind, found?.step], ['ask', 'supply check']);
    assert.match(
      found?.reason ?? '',
      /^GitHub's API at https:\/\/api\.github\.com\/repos\/honeyglass\/oriko could not be reached/,
    );
  });

  test('prints the hit of a workflow file it cannot read as YAML', () => {
    const dir = repositoryWith({ '.github/workflows/ci.yml': `${CI_WORKFLOW}x: &a 1\n` });
    const { status, stdout } = checked(dir, { GITHUB_REPOSITORY: OWN_REPOSITORY });
    assert.equal(status, 1);
    assert.equal(stdout, `.github/workflows/ci.yml (${UNREADABLE_WORKFLOW})\n`);
  });

  test('prints the hit of a job on another runner, without GITHUB_REPOSITORY', () => {
    const dir = repositoryWith({ [CI]: jobWorkflow('    runs-on: macos-latest\n') });
    const { status, stdout } = checked(dir);
    assert.equal(status, 1);
    assert.equal(stdout, `${CI} jobs.checks.runs-on "macos-latest" (${RUNNER})\n`);
  });

  test('reads no file in a folder below .github/workflows/', () => {
    const dir = repositoryWith({ '.github/workflows/old/ci.yml': `${CI_WORKFLOW}x: &a 1\n` });
    const { status, stdout, stderr } = checked(dir, { GITHUB_REPOSITORY: OWN_REPOSITORY });
    assert.deepEqual([status, stdout], [0, ''], stderr);
  });

  // GITHUB_REPOSITORY decides, never the argument, which names a repository of the right form.
  for (const env of [{}, { GITHUB_REPOSITORY: 'oriko' }] as Record<string, string>[])
    test(`refuses Dependabot workflows as fix, asking GitHub nothing, for GITHUB_REPOSITORY ${JSON.stringify(env)}`, () => {
      const dir = repositoryWith(workflowsOf('public'));
      const { status, stdout, stderr } = checked(dir, env);
      assert.deepEqual([status, stdout], [1, '']);
      const found = readRefusal(stderr.split('\n').slice(1, -2).join('\n'));
      assert.deepEqual([found?.kind, found?.step], ['fix', 'supply check']);
    });
});
