/**
 * The settings of the organization through the package's bin organization, against a fake GitHub
 * API on this machine.
 *
 * Each case serves the answers GitHub would give, runs the file the bin names with node and asserts
 * the exit code, the lines and the requests. Run with `pnpm test`, which runs the committed build
 * in 'dist/'.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readRefusal } from '@honeyglass/utils/ts';
import { z } from 'zod';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MANIFEST = z
  .object({ bin: z.object({ organization: z.string() }) })
  .parse(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')));
const BIN = join(ROOT, MANIFEST.bin.organization);

const RULESETS = '/orgs/honeyglass/rulesets';
const LIST = `GET ${RULESETS}?includes_parents=false&per_page=100`;
const WORKFLOW = '/orgs/honeyglass/actions/permissions/workflow';
const PERMISSIONS = '/orgs/honeyglass/actions/permissions';
const STEP = 'organization';
const ADMIN = { actor_id: 1, actor_type: 'OrganizationAdmin', bypass_mode: 'always' };
const EVERY_REPOSITORY = { include: ['~ALL'], exclude: [] };

// What the fake answers a request, by method and path, and every request it got.
type Answer = { status: number; body: unknown };
type Request = { key: string; body: unknown };
const answers = new Map<string, Answer>();
const requests: Request[] = [];

const server = createServer((request, response) => {
  let text = '';
  request.on('data', (chunk: Buffer) => (text += chunk.toString()));
  request.on('end', () => {
    const key = `${request.method} ${request.url}`;
    requests.push({ key, body: text === '' ? undefined : JSON.parse(text) });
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

type Run = { status: number | null; stdout: string; stderr: string };

// The bin with an environment of its own, so a CI runner's GITHUB_* reach no case.
const run = async (args: string[], env: Record<string, string> = {}): Promise<Run> => {
  const child = spawn(process.execPath, [BIN, ...args], {
    env: {
      PATH: process.env['PATH'] ?? '',
      GITHUB_API_URL: apiUrl,
      GITHUB_TOKEN: 'test-token',
      ...env,
    },
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
  child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
  const status = await new Promise<number | null>(resolve => child.on('close', resolve));
  return { status, stdout, stderr };
};

// The state of the refusal on stderr: what the run left.
const stateOf = (stderr: string) => readRefusal(stderr.split('\n').slice(1, -2).join('\n'))?.state;

// The kind and step of the refusal on stderr, the text between its stop-commands lines.
const refusalOf = (stderr: string) => {
  const found = readRefusal(stderr.split('\n').slice(1, -2).join('\n'));
  return found === undefined ? undefined : { kind: found.kind, step: found.step };
};

const setup = () => run(['setup', 'honeyglass', '1234567']);

// GitHub answers a write of an Actions setting with 204 and no body.
const NO_CONTENT = { status: 204, body: undefined };
const ACTIONS_REQUESTS = [`GET ${PERMISSIONS}`, `PUT ${WORKFLOW}`, `PUT ${PERMISSIONS}`];

const TODAY = { enabled_repositories: 'all', allowed_actions: 'all', sha_pinning_required: false };

// GitHub's answers to the Actions settings, with the permissions the organization holds today.
const answerActions = (current: unknown = TODAY) => {
  answers.set(`PUT ${WORKFLOW}`, NO_CONTENT);
  answers.set(`GET ${PERMISSIONS}`, { status: 200, body: current });
  answers.set(`PUT ${PERMISSIONS}`, NO_CONTENT);
};

const bodyOf = (key: string) => requests.find(request => request.key === key)?.body;

describe('setup', () => {
  test('creates both rulesets for every repository of the organization', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
    answerActions();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n'), [
      'honeyglass: ruleset "main: only the person" created',
      'honeyglass: ruleset "tags: only the person" created',
      'honeyglass: workflow token read, pull requests by GitHub Actions off',
      'honeyglass: actions pinned by commit sha required',
    ]);
    const [, main, tags] = requests;
    assert.deepEqual(main?.body, {
      name: 'main: only the person',
      target: 'branch',
      enforcement: 'active',
      conditions: {
        ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] },
        repository_name: EVERY_REPOSITORY,
      },
      rules: [{ type: 'update' }, { type: 'deletion' }, { type: 'non_fast_forward' }],
      bypass_actors: [
        ADMIN,
        { actor_id: 1234567, actor_type: 'Integration', bypass_mode: 'pull_request' },
      ],
    });
    assert.deepEqual(tags?.body, {
      name: 'tags: only the person',
      target: 'tag',
      enforcement: 'active',
      conditions: {
        ref_name: { include: ['~ALL'], exclude: [] },
        repository_name: EVERY_REPOSITORY,
      },
      rules: [{ type: 'creation' }, { type: 'update' }, { type: 'deletion' }],
      bypass_actors: [ADMIN],
    });
  });

  test('replaces a ruleset of the same name and leaves the others', async () => {
    answers.set(LIST, {
      status: 200,
      body: [
        { id: 7, name: 'main: only the person' },
        { id: 8, name: 'something else' },
      ],
    });
    answers.set(`PUT ${RULESETS}/7`, { status: 200, body: { id: 7, name: 'any' } });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 9, name: 'any' } });
    answerActions();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      requests.map(({ key }) => key),
      [LIST, `PUT ${RULESETS}/7`, `POST ${RULESETS}`, ...ACTIONS_REQUESTS],
    );
  });

  test('lets the workflow token only read and GitHub Actions open or approve no pull request', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
    answerActions();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(bodyOf(`PUT ${WORKFLOW}`), {
      default_workflow_permissions: 'read',
      can_approve_pull_request_reviews: false,
    });
  });

  // GitHub's docs do not say whether the PUT keeps a field it leaves out, so it sends back what
  // it read.
  const kept: [string, unknown, unknown][] = [
    ['every repository and action', TODAY, { ...TODAY, sha_pinning_required: true }],
    [
      'selected repositories and actions, without their URLs',
      {
        enabled_repositories: 'selected',
        selected_repositories_url:
          'https://api.github.com/orgs/honeyglass/actions/permissions/repositories',
        allowed_actions: 'selected',
        selected_actions_url:
          'https://api.github.com/orgs/honeyglass/actions/permissions/selected-actions',
        sha_pinning_required: false,
      },
      { enabled_repositories: 'selected', allowed_actions: 'selected', sha_pinning_required: true },
    ],
    [
      'no allowed actions where GitHub names none',
      { enabled_repositories: 'none', sha_pinning_required: false },
      { enabled_repositories: 'none', sha_pinning_required: true },
    ],
  ];
  for (const [name, current, expected] of kept) {
    test(`requires actions pinned by commit sha and keeps ${name}`, async () => {
      answers.set(LIST, { status: 200, body: [] });
      answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
      answerActions(current);
      const result = await setup();
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(bodyOf(`PUT ${PERMISSIONS}`), expected);
    });
  }

  test('refuses to write Actions permissions it could not read', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
    answerActions({ allowed_actions: 'all' });
    const result = await setup();
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'bug', step: STEP });
    assert.equal(requests.at(-1)?.key, `GET ${PERMISSIONS}`);
    assert.equal(
      stateOf(result.stderr),
      'Written before the failure: honeyglass: ruleset "main: only the person" created; honeyglass: ruleset "tags: only the person" created. A re-run of setup writes them all again.',
    );
  });

  test('refuses an answer without the ruleset GitHub should send back', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, NO_CONTENT);
    const result = await setup();
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'bug', step: STEP });
  });

  // Each write GitHub refuses, the request the run stops at, and the state the refusal names.
  const stops: [string, [string, Answer][], string, string][] = [
    [
      'the first ruleset',
      [
        [LIST, { status: 200, body: [] }],
        [`POST ${RULESETS}`, { status: 422, body: { message: 'Validation Failed' } }],
      ],
      `POST ${RULESETS}`,
      'Nothing was written.',
    ],
    [
      'the second ruleset',
      [
        [LIST, { status: 200, body: [{ id: 7, name: 'main: only the person' }] }],
        [`PUT ${RULESETS}/7`, { status: 200, body: { id: 7, name: 'any' } }],
        [`POST ${RULESETS}`, { status: 422, body: { message: 'Validation Failed' } }],
      ],
      `POST ${RULESETS}`,
      'Written before the failure: honeyglass: ruleset "main: only the person" replaced. A re-run of setup writes them all again.',
    ],
    [
      'the workflow token',
      [[`PUT ${WORKFLOW}`, { status: 403, body: { message: 'Must have admin rights' } }]],
      `PUT ${WORKFLOW}`,
      'Written before the failure: honeyglass: ruleset "main: only the person" created; honeyglass: ruleset "tags: only the person" created. A re-run of setup writes them all again.',
    ],
    [
      'the sha pinning',
      [[`PUT ${PERMISSIONS}`, { status: 422, body: { message: 'Validation Failed' } }]],
      `PUT ${PERMISSIONS}`,
      'Written before the failure: honeyglass: ruleset "main: only the person" created; honeyglass: ruleset "tags: only the person" created; honeyglass: workflow token read, pull requests by GitHub Actions off. A re-run of setup writes them all again.',
    ],
  ];
  for (const [name, refused, last, state] of stops) {
    test(`stops at ${name} GitHub refuses and names what it wrote before`, async () => {
      answers.set(LIST, { status: 200, body: [] });
      answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
      answerActions();
      for (const [key, answer] of refused) answers.set(key, answer);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.equal(result.stdout, '');
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, last);
      assert.equal(stateOf(result.stderr), state);
    });
  }

  test('refuses an API URL that would send the token elsewhere', async () => {
    const result = await run(['setup', 'honeyglass', '1234567'], {
      GITHUB_API_URL: 'https://example.com',
    });
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
  });

  const refused: [string, string[]][] = [
    ['no app id', ['setup', 'honeyglass']],
    ['an app id that is no number', ['setup', 'honeyglass', 'app']],
    ['an organization that is no login', ['setup', 'honeyglass/oriko', '1234567']],
    ['an organization with a dot', ['setup', 'honey.glass', '1234567']],
    ['an app id with a leading zero', ['setup', 'honeyglass', '01234567']],
    ['an argument after the app id', ['setup', 'honeyglass', '1234567', 'more']],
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
