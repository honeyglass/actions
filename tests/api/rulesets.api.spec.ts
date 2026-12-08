/**
 * The rulesets of the organization through the package's bin rulesets, against a fake GitHub API
 * on this machine.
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
  .object({ bin: z.object({ rulesets: z.string() }) })
  .parse(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')));
const BIN = join(ROOT, MANIFEST.bin.rulesets);

const RULESETS = '/orgs/honeyglass/rulesets';
const LIST = `GET ${RULESETS}?includes_parents=false&per_page=100`;
const STEP = 'rulesets';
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

// The kind and step of the refusal on stderr, the text between its stop-commands lines.
const refusalOf = (stderr: string) => {
  const found = readRefusal(stderr.split('\n').slice(1, -2).join('\n'));
  return found === undefined ? undefined : { kind: found.kind, step: found.step };
};

const setup = () => run(['setup', 'honeyglass', '1234567']);

describe('setup', () => {
  test('creates both rulesets for every repository of the organization', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 201, body: { id: 1, name: 'any' } });
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n'), [
      'honeyglass: ruleset "main: only the person" created',
      'honeyglass: ruleset "tags: only the person" created',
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
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      requests.map(({ key }) => key),
      [LIST, `PUT ${RULESETS}/7`, `POST ${RULESETS}`],
    );
  });

  test('stops at the ruleset GitHub refuses', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answers.set(`POST ${RULESETS}`, { status: 422, body: { message: 'Validation Failed' } });
    const result = await setup();
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.deepEqual(
      requests.map(({ key }) => key),
      [LIST, `POST ${RULESETS}`],
    );
  });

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
