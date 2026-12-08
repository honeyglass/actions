/**
 * The Dependabot auto-merge check through the package's bin dependabot-auto-merge, against a fake
 * GitHub API on this machine.
 *
 * Each case serves the answers GitHub would give, runs the file the bin names with node and asserts
 * the exit code, the line, the step output and the requests. The commit message follows the one
 * Dependabot wrote for honeyglass/oriko#10, cut to the dependencies each case names.
 * Run with `pnpm test`, which runs the committed build in 'dist/'.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readRefusal } from '@honeyglass/utils/ts';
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
const DEPENDABOT = 'dependabot[bot]';
const COMMITS = `GET /repos/${REPOSITORY}/pulls/10/commits?per_page=100`;
const RULES = `GET /repos/${REPOSITORY}/rules/branches/main`;
const RULESETS = `/repos/${REPOSITORY}/rulesets`;

// What the fake answers a request, by method and path, and every request it got.
type Answer = { status: number; body: unknown };
type Request = { key: string; authorization: string | undefined; body: unknown };
const answers = new Map<string, Answer>();
const requests: Request[] = [];

const server = createServer((request, response) => {
  let text = '';
  request.on('data', (chunk: Buffer) => (text += chunk.toString()));
  request.on('end', () => {
    const key = `${request.method} ${request.url}`;
    const authorization = request.headers.authorization;
    requests.push({ key, authorization, body: text === '' ? undefined : JSON.parse(text) });
    const answer = answers.get(key) ?? { status: 404, body: { message: 'Not Found' } };
    response.writeHead(answer.status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(answer.body));
  });
});
let apiUrl = '';
before(async () => {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  apiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());
beforeEach(() => {
  answers.clear();
  requests.length = 0;
});

// Dependabot's commit message, its metadata block naming each dependency with its update type.
const message = (updates: Record<string, string | undefined>) => {
  const entries = Object.entries(updates).map(([name, type]) =>
    [
      `- dependency-name: ${JSON.stringify(name)}`,
      '  dependency-type: direct:production',
      ...(type === undefined ? [] : [`  update-type: ${type}`]),
      '  dependency-group: all-dependencies',
    ].join('\n'),
  );
  return [
    'build(deps): bump the all-dependencies group across 1 directory with 2 updates',
    '',
    'Bumps the all-dependencies group with 2 updates in the / directory.',
    '',
    '---',
    'updated-dependencies:',
    ...entries,
    '...',
    '',
    'Signed-off-by: dependabot[bot] <support@github.com>',
  ].join('\n');
};

const PATCH_AND_MINOR = {
  zod: 'version-update:semver-patch',
  prettier: 'version-update:semver-minor',
};

const commit = (
  fields: { sha?: string; author?: string | null; verified?: boolean; message?: string } = {},
) => {
  const author = fields.author === undefined ? DEPENDABOT : fields.author;
  return {
    sha: fields.sha ?? HEAD,
    author: author === null ? null : { login: author },
    commit: {
      message: fields.message ?? message(PATCH_AND_MINOR),
      verification: { verified: fields.verified ?? true },
    },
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
const eventFile = (pr: { author?: string; base?: string } = {}) => {
  const path = join(mkdtempSync(join(scratch, 'event.')), 'event.json');
  const event = {
    pull_request: {
      number: 10,
      user: { login: pr.author ?? DEPENDABOT },
      head: { sha: HEAD },
      base: { ref: pr.base ?? 'main' },
    },
    repository: { default_branch: 'main' },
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

describe('check', () => {
  test('merges one verified Dependabot commit whose updates are minor and patch', async () => {
    answers.set(COMMITS, { status: 200, body: [commit()] });
    answers.set(RULES, { status: 200, body: REQUIRED_CHECKS });
    const result = await check();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'merge=true\n');
    assert.match(result.stdout, /^merge once the required checks pass: .*"zod", "prettier"\n$/);
    assert.deepEqual(
      requests.map(({ key, authorization }) => [key, authorization]),
      [
        [COMMITS, 'Bearer test-token'],
        [RULES, 'Bearer test-token'],
      ],
    );
  });

  const left: [string, () => string, RegExp][] = [
    [
      'a major version',
      () => {
        const updates = { ...PATCH_AND_MINOR, '@types/node': 'version-update:semver-major' };
        answers.set(COMMITS, { status: 200, body: [commit({ message: message(updates) })] });
        return eventFile();
      },
      /"@types\/node" has "version-update:semver-major"/,
    ],
    [
      'an update without a type',
      () => {
        const updates = { 'honeyglass/actions': undefined };
        answers.set(COMMITS, { status: 200, body: [commit({ message: message(updates) })] });
        return eventFile();
      },
      /"honeyglass\/actions" has no update type/,
    ],
    [
      'a message without metadata',
      () => {
        answers.set(COMMITS, { status: 200, body: [commit({ message: 'build(deps): bump zod' })] });
        return eventFile();
      },
      /holds no block 'updated-dependencies'/,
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
    test(`leaves ${name} to the person`, async () => {
      const result = await check(arrange());
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.output, 'merge=false\n');
      assert.match(result.stdout, /^no merge, left to the person: /);
      assert.match(result.stdout, reason);
      assert.equal(
        requests.some(({ key }) => key === RULES),
        false,
      );
    });
  }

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

describe('setup', () => {
  const setup = (...checks: string[]) =>
    run(['setup', REPOSITORY, '1234567', '--', ...checks], { GITHUB_OUTPUT: '' });

  test('allows auto-merge and creates both rulesets', async () => {
    answers.set(`PATCH /repos/${REPOSITORY}`, { status: 200, body: { default_branch: 'main' } });
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
    const result = await setup('checks (ubuntu-latest)', 'checks (macos-latest)');
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n'), [
      'honeyglass/oriko: auto-merge allowed',
      'honeyglass/oriko: ruleset "main: only the person" created',
      'honeyglass/oriko: ruleset "main: required checks" created',
    ]);
    const [patched, , person, checks] = requests;
    assert.deepEqual(patched?.body, { allow_auto_merge: true });
    assert.deepEqual(
      z.object({ bypass_actors: z.array(z.unknown()) }).parse(person?.body).bypass_actors,
      [
        { actor_id: 1, actor_type: 'OrganizationAdmin', bypass_mode: 'always' },
        { actor_id: 1234567, actor_type: 'Integration', bypass_mode: 'pull_request' },
      ],
    );
    assert.deepEqual(z.object({ rules: z.array(z.unknown()) }).parse(checks?.body).rules, [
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
    answers.set(`PATCH /repos/${REPOSITORY}`, { status: 200, body: { default_branch: 'main' } });
    answers.set(`GET ${RULESETS}?includes_parents=false&per_page=100`, {
      status: 200,
      body: [{ id: 26521478, name: 'main: only the person' }],
    });
    answers.set(`PUT ${RULESETS}/26521478`, { status: 200, body: { id: 26521478, name: 'any' } });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 2, name: 'any' } });
    const result = await setup('checks (ubuntu-latest)');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /ruleset "main: only the person" replaced\n/);
    assert.match(result.stdout, /ruleset "main: required checks" created\n/);
  });

  const refused: [string, string[]][] = [
    ['no check', ['setup', REPOSITORY, '1234567', '--']],
    ['an app id that is no number', ['setup', REPOSITORY, 'app', '--', 'checks']],
    ['a repository that is no owner/name', ['setup', 'oriko', '1234567', '--', 'checks']],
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
