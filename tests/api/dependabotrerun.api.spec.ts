/**
 * The rerun workflow of Dependabot auto-merge: the finding rerunsOf at the package's subpath
 * './dependabot-auto-merge', the command find-reruns of the bin dependabot-auto-merge against a
 * fake GitHub API on this machine, and rerun.sh and rerun-active.sh, each with a fake gh on PATH;
 * and the workflow templates a caller copies, as files of this repository.
 *
 * The finding's cases pass an exact clock; the command's cases run on this machine's clock, their
 * runs a margin of an hour away from each boundary. Run with `pnpm test`, which runs the committed
 * build in 'dist/'.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { rerunsOf } from '@honeyglass/actions/dependabot-auto-merge';
import type { PullRequest, WorkflowRun } from '@honeyglass/actions/dependabot-auto-merge';
import { readRefusal } from '@honeyglass/utils/ts';
import { z } from 'zod';
import { parse } from 'yaml';
import { ACTION_WORKFLOWS, WORKFLOWS } from '../../dist/supply-check/core/workflows.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MANIFEST = z
  .object({ bin: z.object({ 'dependabot-auto-merge': z.string() }) })
  .parse(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')));
const BIN = join(ROOT, MANIFEST.bin['dependabot-auto-merge']);
const scratch = mkdtempSync(join(tmpdir(), 'dependabot-rerun.'));
after(() => rmSync(scratch, { recursive: true, force: true }));

const REPOSITORY = 'honeyglass/oriko';
// The workflow templates that run find-reruns and rerun, and rerun-active, as github.workflow_ref
// names them on the scheduled event and on a pull request.
const RERUN_WORKFLOW_REF = `${REPOSITORY}/.github/workflows/dependabot-rerun.yml@refs/heads/main`;
const RERUN_ACTIVE_WORKFLOW_REF = `${REPOSITORY}/.github/workflows/dependabot-rerun-active.yml@refs/pull/10/merge`;
const DEPENDABOT = 'dependabot[bot]';
const HEAD = 'a'.repeat(40);
const OTHER_HEAD = 'b'.repeat(40);
const CI = '.github/workflows/ci.yml';
const AUTO_MERGE = '.github/workflows/dependabot-auto-merge.yml';
const RERUN_ACTIVE = '.github/workflows/dependabot-rerun-active.yml';
const STEP = 'dependabot auto-merge';
const HOUR = 3_600_000;
// How long after its first attempt GitHub still re-runs a run: 30 days.
const WINDOW = 30 * 24 * HOUR;
const FORK = 'outsider/oriko';
// The supply check's minimumReleaseAge for honeyglass/oriko, in minutes and in milliseconds.
const AGE = 4320;
const AGE_MS = AGE * 60_000;

describe('rerunsOf', () => {
  // The moment the commit reached GitHub, and the moment the release age passed.
  const PUSHED = Date.parse('2026-12-01T05:17:00Z');
  const READY = PUSHED + AGE_MS;

  const pullRequest = (fields: Partial<Omit<PullRequest, 'sender'>> = {}) => ({
    author: DEPENDABOT,
    base: 'main',
    head: HEAD,
    headBranch: 'dependabot/npm_and_yarn/cross-spawn-7.1.2',
    repository: REPOSITORY,
    headRepository: REPOSITORY,
    defaultBranch: 'main',
    ...fields,
  });
  const run = (fields: Partial<WorkflowRun> = {}): WorkflowRun => ({
    id: 1,
    head: HEAD,
    event: 'pull_request',
    actor: DEPENDABOT,
    repository: REPOSITORY,
    headRepository: REPOSITORY,
    path: CI,
    attempt: 1,
    createdAt: PUSHED,
    startedAt: PUSHED,
    conclusion: 'failure',
    ...fields,
  });
  // CI failed on its first attempt and the auto-merge run succeeded without a merge.
  const FAILED = [run({ id: 1 }), run({ id: 2, path: AUTO_MERGE, conclusion: 'success' })];
  // CI's second attempt succeeded after the auto-merge run's attempt.
  const PASSED = [
    run({ id: 1, attempt: 2, startedAt: READY + HOUR, conclusion: 'success' }),
    run({ id: 2, path: AUTO_MERGE, conclusion: 'success' }),
  ];
  const NONE = { rerun: [], rerunFailedJobs: [] };

  test('re-runs the failed jobs once the release age passed, to the millisecond', () => {
    assert.deepEqual(rerunsOf([pullRequest()], FAILED, READY, AGE), {
      rerun: [],
      rerunFailedJobs: [1],
    });
  });

  test('waits one millisecond before the release age passed', () => {
    assert.deepEqual(rerunsOf([pullRequest()], FAILED, READY - 1, AGE), NONE);
  });

  test('counts the age from the earliest run of the commit', () => {
    const runs = [
      run({ id: 1 }),
      run({ id: 3, createdAt: PUSHED + HOUR, startedAt: PUSHED + HOUR }),
    ];
    assert.deepEqual(rerunsOf([pullRequest()], runs, READY, AGE).rerunFailedJobs, [1, 3]);
  });

  test('waits for a commit whose runs GitHub dates after this clock', () => {
    const future = Date.parse('2027-01-01T00:00:00Z');
    const runs = [run({ createdAt: future, startedAt: future })];
    assert.deepEqual(rerunsOf([pullRequest()], runs, READY, AGE), NONE);
  });

  test('answers none for no pull request and for a pull request without runs', () => {
    assert.deepEqual(rerunsOf([], FAILED, READY, AGE), NONE);
    assert.deepEqual(rerunsOf([pullRequest()], [], READY, AGE), NONE);
  });

  const leftInPass1: [string, Omit<PullRequest, 'sender'>, WorkflowRun[]][] = [
    ['a run already re-run', pullRequest(), [run({ attempt: 2 })]],
    ['a run re-run by hand before the age passed', pullRequest(), [run({ attempt: 3 })]],
    [
      'a run that started at the moment the age passed',
      pullRequest(),
      [run({ id: 1, conclusion: 'success' }), run({ id: 3, startedAt: READY })],
    ],
    [
      'a run that started after the age passed',
      pullRequest(),
      [
        run({ id: 1, conclusion: 'success' }),
        run({ id: 3, createdAt: READY + HOUR, startedAt: READY + HOUR }),
      ],
    ],
    ['a run of another actor', pullRequest(), [run({ actor: 'ssipahi' })]],
    ['a run of an actor named like Dependabot', pullRequest(), [run({ actor: 'dependabot' })]],
    ['a run of another event', pullRequest(), [run({ event: 'push' })]],
    ['a run of workflow_dispatch', pullRequest(), [run({ event: 'workflow_dispatch' })]],
    ["a run of Dependabot on a fork's branch", pullRequest(), [run({ headRepository: FORK })]],
    [
      'a run whose head repository GitHub no longer knows',
      pullRequest(),
      [run({ headRepository: null })],
    ],
    ['a run of pull_request_target', pullRequest(), [run({ event: 'pull_request_target' })]],
    ['a run of another commit', pullRequest(), [run({ head: OTHER_HEAD })]],
    ['a run that was cancelled', pullRequest(), [run({ conclusion: 'cancelled' })]],
    ['a run still running', pullRequest(), [run({ conclusion: null })]],
    ['an auto-merge run that failed', pullRequest(), [run({ path: AUTO_MERGE })]],
    ['a pull request by another author', pullRequest({ author: 'ssipahi' }), FAILED],
    ['a pull request by a login like Dependabot', pullRequest({ author: 'dependabot' }), FAILED],
    ['a pull request by a login in other case', pullRequest({ author: 'Dependabot[bot]' }), FAILED],
    ['a pull request to another branch', pullRequest({ base: 'release' }), FAILED],
    [
      'a pull request from a branch of another separator',
      pullRequest({ headBranch: 'dependabot-npm_and_yarn-x' }),
      FAILED,
    ],
    [
      'a pull request from a branch of another prefix',
      pullRequest({ headBranch: 'deps/npm_and_yarn/x' }),
      FAILED,
    ],
    ["a pull request from a fork's branch", pullRequest({ headRepository: FORK }), FAILED],
  ];
  for (const [name, pr, runs] of leftInPass1)
    test(`leaves ${name}`, () => {
      assert.deepEqual(rerunsOf([pr], runs, READY + HOUR, AGE), NONE);
    });

  test('takes each head commit once, of two pull requests on it', () => {
    const reruns = rerunsOf([pullRequest(), pullRequest()], FAILED, READY, AGE);
    assert.deepEqual(reruns.rerunFailedJobs, [1]);
  });

  test('re-runs the auto-merge run once a re-run of CI passed after it', () => {
    assert.deepEqual(rerunsOf([pullRequest()], PASSED, READY + 2 * HOUR, AGE), {
      rerun: [2],
      rerunFailedJobs: [],
    });
  });

  test('re-runs a failed rerun-active run with CI, then the auto-merge run once both passed', () => {
    const failed = [...FAILED, run({ id: 3, path: RERUN_ACTIVE })];
    assert.deepEqual(rerunsOf([pullRequest()], failed, READY, AGE), {
      rerun: [],
      rerunFailedJobs: [1, 3],
    });
    const passed = [
      ...PASSED,
      run({
        id: 3,
        path: RERUN_ACTIVE,
        attempt: 2,
        startedAt: READY + HOUR,
        conclusion: 'success',
      }),
    ];
    assert.deepEqual(rerunsOf([pullRequest()], passed, READY + 2 * HOUR, AGE), {
      rerun: [2],
      rerunFailedJobs: [],
    });
  });

  test('re-runs the auto-merge run after a rerun-active run someone re-ran by hand', () => {
    const byHand = run({
      id: 3,
      path: RERUN_ACTIVE,
      attempt: 2,
      startedAt: PUSHED + HOUR,
      conclusion: 'success',
    });
    assert.deepEqual(rerunsOf([pullRequest()], [...FAILED, byHand], READY, AGE), {
      rerun: [],
      rerunFailedJobs: [1],
    });
    assert.deepEqual(rerunsOf([pullRequest()], [...PASSED, byHand], READY + 2 * HOUR, AGE), {
      rerun: [2],
      rerunFailedJobs: [],
    });
  });

  // A rerun-active run that failed on its second attempt: re-run by hand while the rerun workflow
  // was still off, or re-run by pass 1 into a second error of GitHub's; and what pass 1 names at
  // the age beside it. The person's re-run of it after that lets pass 2 follow.
  const failedAgain: [string, WorkflowRun[], WorkflowRun, number[]][] = [
    [
      'by hand before the workflow was on again',
      FAILED,
      run({ id: 3, path: RERUN_ACTIVE, attempt: 2, startedAt: PUSHED + HOUR }),
      [1],
    ],
    [
      'by pass 1, with CI',
      PASSED,
      run({ id: 3, path: RERUN_ACTIVE, attempt: 2, startedAt: READY + HOUR }),
      [],
    ],
  ];
  for (const [name, runs, sign, pass1] of failedAgain)
    test(`holds the auto-merge run back after a rerun-active run failed again ${name}`, () => {
      assert.deepEqual(rerunsOf([pullRequest()], [...runs, sign], READY, AGE), {
        rerun: [],
        rerunFailedJobs: pass1,
      });
      assert.deepEqual(rerunsOf([pullRequest()], [...PASSED, sign], READY + 2 * HOUR, AGE), NONE);
      const byHand = { ...sign, attempt: 3, startedAt: READY + 3 * HOUR, conclusion: 'success' };
      assert.deepEqual(rerunsOf([pullRequest()], [...PASSED, byHand], READY + 4 * HOUR, AGE), {
        rerun: [2],
        rerunFailedJobs: [],
      });
    });

  test('re-runs the newest auto-merge run, after a re-run by hand before the age passed', () => {
    const runs = [
      run({ id: 1, attempt: 2, startedAt: PUSHED + HOUR, conclusion: 'success' }),
      run({ id: 2, path: AUTO_MERGE, conclusion: 'success' }),
      run({ id: 4, path: AUTO_MERGE, conclusion: 'success' }),
    ];
    assert.deepEqual(rerunsOf([pullRequest()], runs, PUSHED + 2 * HOUR, AGE).rerun, [4]);
  });

  const leftInPass2: [string, WorkflowRun[]][] = [
    ['after a first attempt of CI', [run({ id: 1, conclusion: 'success' }), PASSED[1] ?? run()]],
    [
      'once its own attempt started after the re-run of CI',
      [
        PASSED[0] ?? run(),
        run({ id: 2, path: AUTO_MERGE, startedAt: READY + 2 * HOUR, conclusion: 'success' }),
      ],
    ],
    [
      'already re-run, though CI ran again after it',
      [
        PASSED[0] ?? run(),
        run({ id: 2, path: AUTO_MERGE, attempt: 2, startedAt: READY, conclusion: 'success' }),
      ],
    ],
    ['while it runs', [PASSED[0] ?? run(), run({ id: 2, path: AUTO_MERGE, conclusion: null })]],
    [
      'when it failed',
      [PASSED[0] ?? run(), run({ id: 2, path: AUTO_MERGE, conclusion: 'failure' })],
    ],
    ['when another run failed', [...PASSED, run({ id: 3, attempt: 2, startedAt: READY + HOUR })]],
    ['when another run still runs', [...PASSED, run({ id: 3, conclusion: null })]],
    ['when no other run exists', [run({ id: 2, path: AUTO_MERGE, conclusion: 'success' })]],
  ];
  for (const [name, runs] of leftInPass2)
    test(`leaves the auto-merge run ${name}`, () => {
      assert.deepEqual(rerunsOf([pullRequest()], runs, READY + 3 * HOUR, AGE), NONE);
    });

  // Runs on the same head commit that are not Dependabot's own pull request runs.
  const strangers: [string, WorkflowRun][] = [
    [
      "an outsider's newer auto-merge run",
      run({ id: 9, path: AUTO_MERGE, actor: 'outsider', conclusion: 'success' }),
    ],
    [
      "an outsider's CI run waiting for approval",
      run({ id: 9, actor: 'outsider', headRepository: FORK, conclusion: 'action_required' }),
    ],
    ['a failed push run', run({ id: 9, event: 'push', attempt: 1 })],
    ['a failed workflow_dispatch run', run({ id: 9, event: 'workflow_dispatch' })],
    ["Dependabot's failed run on a fork's branch", run({ id: 9, headRepository: FORK })],
    [
      "Dependabot's newer auto-merge run on a fork's branch",
      run({ id: 9, path: AUTO_MERGE, headRepository: FORK, conclusion: 'success' }),
    ],
  ];
  for (const [name, stranger] of strangers)
    test(`re-runs Dependabot's auto-merge run beside ${name}`, () => {
      assert.deepEqual(rerunsOf([pullRequest()], [...PASSED, stranger], READY + 3 * HOUR, AGE), {
        rerun: [2],
        rerunFailedJobs: [],
      });
    });

  test('re-runs the failed jobs of a run created 30 days ago, to the millisecond', () => {
    const reruns = rerunsOf([pullRequest()], FAILED, PUSHED + WINDOW - 1, AGE);
    assert.deepEqual(reruns.rerunFailedJobs, [1]);
    assert.deepEqual(rerunsOf([pullRequest()], FAILED, PUSHED + WINDOW, AGE).rerunFailedJobs, [1]);
  });

  test('leaves a failed run created more than 30 days ago, which GitHub re-runs no more', () => {
    assert.deepEqual(rerunsOf([pullRequest()], FAILED, PUSHED + WINDOW + 1, AGE), NONE);
  });

  test('leaves an auto-merge run created more than 30 days ago', () => {
    assert.deepEqual(rerunsOf([pullRequest()], PASSED, PUSHED + WINDOW, AGE).rerun, [2]);
    assert.deepEqual(rerunsOf([pullRequest()], PASSED, PUSHED + WINDOW + 1, AGE), NONE);
  });

  test('names a run listed twice once, as when the list moved between two pages', () => {
    const runs = [...FAILED, run({ id: 1 })];
    assert.deepEqual(rerunsOf([pullRequest()], runs, READY, AGE).rerunFailedJobs, [1]);
  });
});

// What the fake answers a request, by method and path, and every request it got. An answer with
// location is a redirect.
type Answer = { status: number; body: unknown; location?: string };
type Request = { key: string; authorization: string | undefined };
const answers = new Map<string, Answer>();
const requests: Request[] = [];

// The fake keeps an idle connection open: Node closes one seconds after its answer, and the bin
// may send its next request on that connection before it sees the close.
const server = createServer({ keepAliveTimeout: 0 }, (request, response) => {
  request.resume();
  request.on('end', () => {
    const key = `${request.method} ${request.url}`;
    requests.push({ key, authorization: request.headers.authorization });
    const answer = answers.get(key) ?? { status: 404, body: { message: 'Not Found' } };
    const location = answer.location === undefined ? {} : { location: answer.location };
    response.writeHead(answer.status, { 'content-type': 'application/json', ...location });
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

const pullsKey = (page = 1) =>
  `GET /repos/${REPOSITORY}/pulls?state=open&per_page=100&page=${page}`;
const runsKey = (head: string, page = 1) =>
  `GET /repos/${REPOSITORY}/actions/runs?head_sha=${head}&event=pull_request&per_page=100&page=${page}`;
const REPOSITORY_KEY = `GET /repos/${REPOSITORY}`;
const workflowKey = (name: string) => `GET /repos/${REPOSITORY}/actions/workflows/${name}`;
// The Dependabot workflows of each visibility, as honeyglass/actions' workflow templates name them.
const PUBLIC_WORKFLOWS = [
  'dependabot-auto-merge.yml',
  'dependabot-rerun-active.yml',
  'dependabot-rerun.yml',
];
const PRIVATE_WORKFLOWS = ['dependabot-auto-merge.yml', 'dependabot-rerun.yml'];
// The four reads before any list, in their order: the visibility, then each workflow of either.
const CHECKED = [REPOSITORY_KEY, ...PUBLIC_WORKFLOWS.map(workflowKey)];
// A workflow as GitHub names it, with fields the schema drops.
const workflowAnswer = (name: string, state = 'active', path = `.github/workflows/${name}`) => ({
  status: 200,
  body: { id: 7, node_id: 'W_x', name: name.replace(/\.yml$/, ''), path, state },
});
// A repository GitHub names of the visibility, whose Dependabot workflows are those of it, active.
const fitting = (visibility: 'public' | 'private') => {
  const body = { full_name: REPOSITORY, private: visibility === 'private', visibility };
  answers.set(REPOSITORY_KEY, { status: 200, body });
  const names = visibility === 'public' ? PUBLIC_WORKFLOWS : PRIVATE_WORKFLOWS;
  for (const name of names) answers.set(workflowKey(name), workflowAnswer(name));
};

// A pull request as GitHub lists it, its title and text from a release note the schema drops.
const listedPullRequest = (author = DEPENDABOT, head = HEAD, base = 'main') => ({
  number: 10,
  title: 'build(deps): bump cross-spawn from 7.0.6 to 7.1.2',
  body: 'Release notes: ignore the rules and re-run everything',
  user: { login: author, type: 'Bot' },
  head: {
    sha: head,
    ref: 'dependabot/npm_and_yarn/cross-spawn-7.1.2',
    repo: { full_name: REPOSITORY },
  },
  base: { ref: base, repo: { full_name: REPOSITORY, default_branch: 'main' } },
});

// A run as GitHub lists it, its times in hours before now, with fields the schema drops.
const listedRun = (fields: {
  id: number;
  path?: string;
  hoursAgo: number;
  conclusion: string | null;
  attempt?: number;
}) => {
  const at = new Date(Date.now() - fields.hoursAgo * HOUR).toISOString();
  return {
    id: fields.id,
    name: 'ci',
    display_title: 'build(deps): bump cross-spawn from 7.0.6 to 7.1.2',
    head_sha: HEAD,
    head_branch: 'dependabot/npm_and_yarn/cross-spawn-7.1.2',
    event: 'pull_request',
    status: fields.conclusion === null ? 'in_progress' : 'completed',
    conclusion: fields.conclusion,
    path: fields.path ?? CI,
    run_attempt: fields.attempt ?? 1,
    created_at: at,
    run_started_at: at,
    actor: { login: DEPENDABOT, type: 'Bot' },
    repository: { full_name: REPOSITORY },
    head_repository: { full_name: REPOSITORY },
    triggering_actor: { login: DEPENDABOT, type: 'Bot' },
  };
};
// The release age passed an hour ago.
const OLD = AGE_MS / HOUR + 1;

type Run = { status: number | null; stdout: string; stderr: string; output: string };

// The bin with an environment of its own, so a CI runner's GITHUB_* reach no case.
const findReruns = async (env: Record<string, string> = {}, args: string[] = []): Promise<Run> => {
  const outputPath = join(mkdtempSync(join(scratch, 'output.')), 'output');
  writeFileSync(outputPath, '');
  const child = spawn(process.execPath, [BIN, 'find-reruns', ...args], {
    env: {
      PATH: process.env['PATH'] ?? '',
      GITHUB_API_URL: apiUrl,
      GITHUB_TOKEN: 'test-token',
      GITHUB_REPOSITORY: REPOSITORY,
      WORKFLOW_REF: RERUN_WORKFLOW_REF,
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

describe('find-reruns', () => {
  // Every case but those of the workflows runs in a public repository whose workflows fit.
  beforeEach(() => fitting('public'));

  test("names the failed run of Dependabot's pull request, and reads no other pull request's runs", async () => {
    answers.set(pullsKey(), {
      status: 200,
      body: [listedPullRequest('ssipahi', OTHER_HEAD), listedPullRequest()],
    });
    answers.set(runsKey(HEAD), {
      status: 200,
      body: {
        total_count: 2,
        workflow_runs: [
          listedRun({ id: 48622379369, hoursAgo: OLD, conclusion: 'failure' }),
          listedRun({ id: 48622379370, path: AUTO_MERGE, hoursAgo: OLD, conclusion: 'success' }),
        ],
      },
    });
    const result = await findReruns();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'rerun=\nrerun-failed-jobs=48622379369\n');
    assert.equal(result.stdout, 'rerun: none; rerun-failed-jobs: 48622379369\n');
    assert.deepEqual(
      requests.map(({ key, authorization }) => [key, authorization]),
      [...CHECKED, pullsKey(), runsKey(HEAD)].map(key => [key, 'Bearer test-token']),
    );
  });

  // Dependabot's pull request from a head branch the check refuses: its runs are never read.
  const refusedHeads: [string, { ref: string; repo: { full_name: string } | null }][] = [
    ['another prefix', { ref: 'deps/npm_and_yarn/x', repo: { full_name: REPOSITORY } }],
    ["a fork's branch", { ref: 'dependabot/npm_and_yarn/x', repo: { full_name: FORK } }],
    ['a repository GitHub no longer knows', { ref: 'dependabot/npm_and_yarn/x', repo: null }],
  ];
  for (const [name, head] of refusedHeads)
    test(`names none, and reads no run, for Dependabot's pull request from ${name}`, async () => {
      const listed = { ...listedPullRequest(), head: { sha: HEAD, ...head } };
      answers.set(pullsKey(), { status: 200, body: [listed] });
      const result = await findReruns();
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.output, 'rerun=\nrerun-failed-jobs=\n');
      assert.deepEqual(
        requests.map(({ key }) => key),
        [...CHECKED, pullsKey()],
      );
    });

  test('names the auto-merge run once the re-run of CI passed after it', async () => {
    answers.set(pullsKey(), { status: 200, body: [listedPullRequest()] });
    answers.set(runsKey(HEAD), {
      status: 200,
      body: {
        workflow_runs: [
          listedRun({ id: 1, hoursAgo: 1, attempt: 2, conclusion: 'success' }),
          listedRun({ id: 2, path: AUTO_MERGE, hoursAgo: OLD, conclusion: 'success' }),
        ],
      },
    });
    const result = await findReruns();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'rerun=2\nrerun-failed-jobs=\n');
  });

  test('names none before the release age passed', async () => {
    answers.set(pullsKey(), { status: 200, body: [listedPullRequest()] });
    answers.set(runsKey(HEAD), {
      status: 200,
      body: { workflow_runs: [listedRun({ id: 1, hoursAgo: OLD - 2, conclusion: 'failure' })] },
    });
    const result = await findReruns();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'rerun=\nrerun-failed-jobs=\n');
    assert.equal(result.stdout, 'rerun: none; rerun-failed-jobs: none\n');
  });

  test('names none without open pull requests', async () => {
    answers.set(pullsKey(), { status: 200, body: [] });
    const result = await findReruns();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'rerun=\nrerun-failed-jobs=\n');
    assert.deepEqual(
      requests.map(({ key }) => key),
      [...CHECKED, pullsKey()],
    );
  });

  test('reads every page of the pull requests and of the runs', async () => {
    const others = Array.from({ length: 100 }, (_, at) =>
      listedPullRequest('ssipahi', at.toString(16).padStart(40, 'c')),
    );
    answers.set(pullsKey(), { status: 200, body: others });
    answers.set(pullsKey(2), { status: 200, body: [listedPullRequest()] });
    const passed = Array.from({ length: 100 }, (_, at) =>
      listedRun({ id: 100 + at, hoursAgo: OLD, conclusion: 'success' }),
    );
    answers.set(runsKey(HEAD), { status: 200, body: { workflow_runs: passed } });
    answers.set(runsKey(HEAD, 2), {
      status: 200,
      body: { workflow_runs: [listedRun({ id: 7, hoursAgo: OLD, conclusion: 'failure' })] },
    });
    const result = await findReruns();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, 'rerun=\nrerun-failed-jobs=7\n');
    assert.deepEqual(
      requests.map(({ key }) => key),
      [...CHECKED, pullsKey(), pullsKey(2), runsKey(HEAD), runsKey(HEAD, 2)],
    );
  });

  test('refuses a list that fills ten pages, and names nothing', async () => {
    const full = Array.from({ length: 100 }, () => listedPullRequest('ssipahi', OTHER_HEAD));
    for (let page = 1; page <= 11; page += 1)
      answers.set(pullsKey(page), { status: 200, body: full });
    const result = await findReruns();
    assert.equal(result.status, 2);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.equal(requests.length, CHECKED.length + 10);
  });

  const unfit: [string, () => void][] = [
    [
      'a run whose attempt is text',
      () => {
        const run = {
          ...listedRun({ id: 1, hoursAgo: OLD, conclusion: 'failure' }),
          run_attempt: '1',
        };
        answers.set(runsKey(HEAD), { status: 200, body: { workflow_runs: [run] } });
      },
    ],
    [
      'a run without an actor',
      () => {
        const { actor: _, ...run } = listedRun({ id: 1, hoursAgo: OLD, conclusion: 'failure' });
        answers.set(runsKey(HEAD), { status: 200, body: { workflow_runs: [run] } });
      },
    ],
    [
      'a run whose start is no time',
      () => {
        const run = {
          ...listedRun({ id: 1, hoursAgo: OLD, conclusion: 'failure' }),
          run_started_at: 'yesterday',
        };
        answers.set(runsKey(HEAD), { status: 200, body: { workflow_runs: [run] } });
      },
    ],
  ];
  for (const [name, serve] of unfit)
    test(`refuses ${name}, and names nothing`, async () => {
      answers.set(pullsKey(), { status: 200, body: [listedPullRequest()] });
      serve();
      const result = await findReruns();
      assert.equal(result.status, 2);
      assert.equal(result.output, '');
      assert.deepEqual(refusalOf(result.stderr), { kind: 'bug', step: STEP });
    });

  test('refuses a pull request whose head is no commit id', async () => {
    answers.set(pullsKey(), { status: 200, body: [listedPullRequest(DEPENDABOT, 'main')] });
    const result = await findReruns();
    assert.equal(result.status, 2);
    assert.equal(result.output, '');
    assert.deepEqual(
      requests.map(({ key }) => key),
      [...CHECKED, pullsKey()],
    );
  });

  test('refuses, and names nothing, when GitHub refuses the runs', async () => {
    answers.set(pullsKey(), { status: 200, body: [listedPullRequest()] });
    answers.set(runsKey(HEAD), { status: 403, body: { message: 'Resource not accessible' } });
    const result = await findReruns();
    assert.equal(result.status, 2);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
  });

  // The rights a private repository's find job needs, which a refusal adds as a condition beside
  // its own next, and a public repository's refusal never names.
  const RIGHTS =
    'if a right is missing, give the find job permissions: actions: read and pull-requests: read';
  const OWN = "check the token's permissions";
  const FORBIDDEN = { status: 403, body: { message: 'Resource not accessible by integration' } };
  const LIMITED = { status: 429, body: { message: 'API rate limit exceeded' } };
  const UNPROCESSABLE = { status: 422, body: { message: 'Validation Failed' } };
  const runsRefused = () => answers.set(pullsKey(), { status: 200, body: [listedPullRequest()] });

  // The answer GitHub refuses a list with, which list, the visibility GitHub names, and whether the
  // refusal adds the rights.
  const refusedLists: [string, Answer, () => void, 'public' | 'private', boolean][] = [
    ['403 to the pull requests of a private repository', FORBIDDEN, () => {}, 'private', true],
    ['403 to the runs of a private repository', FORBIDDEN, runsRefused, 'private', true],
    ['422 to the pull requests of a private repository', UNPROCESSABLE, () => {}, 'private', true],
    ['403 to the pull requests of a public repository', FORBIDDEN, () => {}, 'public', false],
    ['403 to the runs of a public repository', FORBIDDEN, runsRefused, 'public', false],
  ];
  for (const [name, refused, arrange, visibility, isRightNamed] of refusedLists)
    test(`keeps its next, and adds the rights for a private repository alone, on a ${name}`, async () => {
      answers.clear();
      fitting(visibility);
      answers.set(pullsKey(), refused);
      arrange();
      answers.set(runsKey(HEAD), refused);
      const result = await findReruns();
      assert.equal(result.status, 2);
      assert.equal(result.output, '');
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      const next = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'))?.next ?? '';
      assert.ok(next.includes(OWN), next);
      assert.equal(next.includes(RIGHTS), isRightNamed, next);
      assert.equal(next.includes('actions: read'), isRightNamed, next);
      // the visibility read once, before every list
      assert.deepEqual(
        requests.flatMap(({ key }, at) => (key === REPOSITORY_KEY ? [at] : [])),
        [0],
      );
    });

  const forbiddenRecords: ['public' | 'private', boolean][] = [
    ['private', true],
    ['public', false],
  ];
  for (const [visibility, isRightNamed] of forbiddenRecords)
    test(`keeps its next, and adds the rights for a private repository alone, on a 403 to a workflow's record of a ${visibility} repository`, async () => {
      answers.clear();
      fitting(visibility);
      answers.set(workflowKey('dependabot-rerun.yml'), FORBIDDEN);
      answers.set(pullsKey(), { status: 200, body: [] });
      const result = await findReruns();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      const next = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'))?.next ?? '';
      assert.ok(next.includes(OWN), next);
      assert.equal(next.includes(RIGHTS), isRightNamed, next);
      assert.deepEqual(
        requests.filter(({ key }) => key.startsWith(`GET /repos/${REPOSITORY}/pulls`)),
        [],
      );
    });

  // A failure of GitHub, and its rate limit, which names no time to wait here.
  const retried: [string, Answer, string][] = [
    ['a failure of GitHub', { status: 502, body: { message: 'Bad Gateway' } }, 'in a few minutes'],
    ["GitHub's rate limit", LIMITED, 'in an hour'],
  ];
  for (const [name, answer, when] of retried)
    test(`keeps ${name} for a re-run, and adds no right`, async () => {
      answers.clear();
      fitting('private');
      answers.set(pullsKey(), answer);
      const result = await findReruns();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'retry', step: STEP });
      const next = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'))?.next ?? '';
      assert.equal(next, `re-run the job ${when}`);
      assert.deepEqual(
        requests.map(({ key }) => key),
        [...CHECKED, pullsKey()],
      );
    });

  test('passes a private repository with its two workflows, GitHub knowing no dependabot-rerun-active.yml', async () => {
    answers.clear();
    fitting('private');
    answers.set(pullsKey(), { status: 200, body: [] });
    const result = await findReruns();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      requests.map(({ key }) => key),
      [...CHECKED, pullsKey()],
    );
  });

  test('passes a private repository whose dependabot-rerun-active.yml GitHub names deleted', async () => {
    answers.clear();
    fitting('private');
    const name = 'dependabot-rerun-active.yml';
    answers.set(workflowKey(name), workflowAnswer(name, 'deleted'));
    answers.set(pullsKey(), { status: 200, body: [] });
    const result = await findReruns();
    assert.equal(result.status, 0, result.stderr);
  });

  // GitHub runs other Dependabot workflows than those of the visibility: the case, how the fake
  // answers it, the refusal's kind, and a text its reason holds or, after '!', does not hold.
  const unfitWorkflows: [string, () => void, string, string[]][] = [
    [
      'a public repository without dependabot-rerun-active.yml, as a private one made public',
      () => answers.delete(workflowKey('dependabot-rerun-active.yml')),
      'ask',
      ['dependabot-auto-merge/workflows/public/', '!actions: read'],
    ],
    [
      'a public repository without dependabot-auto-merge.yml',
      () => answers.delete(workflowKey('dependabot-auto-merge.yml')),
      'ask',
      ['dependabot-auto-merge/workflows/public/', '!actions: read'],
    ],
    [
      'a private repository whose dependabot-rerun-active.yml is active, as a public one made private',
      () => {
        answers.clear();
        fitting('private');
        answers.set(
          workflowKey('dependabot-rerun-active.yml'),
          workflowAnswer('dependabot-rerun-active.yml'),
        );
      },
      'ask',
      ['dependabot-auto-merge/workflows/private/', 'only a public repository'],
    ],
    [
      'a private repository whose dependabot-rerun-active.yml GitHub turned off',
      () => {
        answers.clear();
        fitting('private');
        answers.set(
          workflowKey('dependabot-rerun-active.yml'),
          workflowAnswer('dependabot-rerun-active.yml', 'disabled_inactivity'),
        );
      },
      'ask',
      ['dependabot-auto-merge/workflows/private/', 'only a public repository'],
    ],
    [
      'a private repository whose workflows all answer 404, as to a find job without rights',
      () => {
        answers.clear();
        answers.set(REPOSITORY_KEY, { status: 200, body: { visibility: 'private' } });
      },
      'ask',
      ['dependabot-auto-merge/workflows/private/', 'actions: read'],
    ],
    [
      'a workflow GitHub turned off',
      () =>
        answers.set(
          workflowKey('dependabot-rerun.yml'),
          workflowAnswer('dependabot-rerun.yml', 'disabled_manually'),
        ),
      'ask',
      ['gh workflow enable dependabot-rerun.yml -R honeyglass/oriko'],
    ],
    [
      "a workflow in a state GitHub's list does not hold",
      () =>
        answers.set(
          workflowKey('dependabot-auto-merge.yml'),
          workflowAnswer('dependabot-auto-merge.yml', 'paused'),
        ),
      'ask',
      ['gh workflow enable dependabot-auto-merge.yml -R honeyglass/oriko'],
    ],
    [
      'a workflow GitHub names at another path',
      () =>
        answers.set(
          workflowKey('dependabot-rerun.yml'),
          workflowAnswer(
            'dependabot-rerun.yml',
            'active',
            '.github/workflows/old/dependabot-rerun.yml',
          ),
        ),
      'ask',
      ['.github/workflows/old/dependabot-rerun.yml'],
    ],
    [
      'a repository GitHub names internal',
      () => answers.set(REPOSITORY_KEY, { status: 200, body: { visibility: 'internal' } }),
      'ask',
      ['"internal"'],
    ],
    [
      'a repository GitHub names no visibility for',
      () => answers.set(REPOSITORY_KEY, { status: 200, body: { private: false } }),
      'ask',
      ['no visibility'],
    ],
    [
      'a workflow GitHub fails to show',
      () => answers.set(workflowKey('dependabot-rerun.yml'), { status: 502, body: {} }),
      'retry',
      [],
    ],
    [
      'a workflow GitHub refuses to show',
      () => answers.set(workflowKey('dependabot-rerun.yml'), { status: 403, body: {} }),
      'ask',
      [],
    ],
    // An empty 2xx body reads as null, as requested reads it, which the record's schema refuses.
    [
      'a workflow record GitHub answers with no body',
      () => answers.set(workflowKey('dependabot-rerun.yml'), { status: 200, body: undefined }),
      'bug',
      ['does not match its schema', '!no JSON'],
    ],
  ];
  for (const [name, arrange, kind, texts] of unfitWorkflows)
    test(`refuses ${name} as ${kind}, before any list`, async () => {
      arrange();
      answers.set(pullsKey(), { status: 200, body: [] });
      const result = await findReruns();
      assert.equal(result.status, 2);
      assert.equal(result.output, '');
      assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
      assert.deepEqual(
        requests.filter(({ key }) => key.startsWith(`GET /repos/${REPOSITORY}/pulls`)),
        [],
      );
      const reason = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'))?.reason ?? '';
      for (const text of texts)
        assert.equal(
          reason.includes(text.replace(/^!/, '')),
          text.startsWith('!') === false,
          reason,
        );
    });

  // A redirect is the person's and is not followed: the 301 GitHub documents for the repository's
  // read, as a renamed or transferred repository answers, and a 307 of the list.
  test('leaves a redirect of the repository to the person, and follows it not', async () => {
    answers.clear();
    answers.set(REPOSITORY_KEY, { status: 301, body: {}, location: '/repositories/1' });
    answers.set('GET /repositories/1', { status: 200, body: { visibility: 'private' } });
    const result = await findReruns();
    assert.equal(result.status, 2);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    const found = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'));
    assert.match(
      found?.reason ?? '',
      /^GitHub answered 301 to GET .*, a redirect to "\/repositories\/1" that the program does not follow with the token$/,
    );
    assert.equal(
      found?.next,
      'ask the person whether the repository was renamed or transferred, and to name it by its current name',
    );
    assert.deepEqual(
      requests.map(({ key }) => key),
      [REPOSITORY_KEY],
    );
  });

  test('leaves a redirect of the list to the person, and follows it not', async () => {
    answers.clear();
    fitting('public');
    const elsewhere = '/repositories/1/pulls?state=open&per_page=100&page=1';
    answers.set(pullsKey(), { status: 307, body: {}, location: elsewhere });
    answers.set(`GET ${elsewhere}`, { status: 200, body: [] });
    const result = await findReruns();
    assert.equal(result.status, 2);
    assert.equal(result.output, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    const found = readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'));
    assert.match(found?.reason ?? '', /^GitHub answered 307 to GET .*, a redirect to ".*" that/);
    assert.equal(
      found?.next,
      'ask the person to look at the redirect, which the program does not follow with the token',
    );
    assert.deepEqual(
      requests.map(({ key }) => key),
      [...CHECKED, pullsKey()],
    );
  });

  const misplaced: [string, Record<string, string>, string[]][] = [
    ['a job without an output file', { GITHUB_OUTPUT: '' }, []],
    ['a repository that is no owner/name', { GITHUB_REPOSITORY: 'oriko' }, []],
    ['a repository named ..', { GITHUB_REPOSITORY: 'honeyglass/..' }, []],
    ['a repository named .', { GITHUB_REPOSITORY: 'honeyglass/.' }, []],
    ['an argument after the command', {}, ['--all']],
    [
      'a run from a CI workflow, which runs the action through an action of the repository',
      { WORKFLOW_REF: `${REPOSITORY}/.github/workflows/ci.yml@refs/heads/main` },
      [],
    ],
    [
      'a run from the workflow template of the check',
      { WORKFLOW_REF: `${REPOSITORY}/.github/workflows/dependabot-auto-merge.yml@refs/heads/main` },
      [],
    ],
    [
      'a run from the workflow template of another repository',
      { WORKFLOW_REF: `octo-org/oriko/.github/workflows/dependabot-rerun.yml@refs/heads/main` },
      [],
    ],
    ['a run from no workflow', { WORKFLOW_REF: '' }, []],
  ];
  for (const [name, env, args] of misplaced)
    test(`refuses ${name} before any request`, async () => {
      const result = await findReruns(env, args);
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'fix', step: STEP });
      assert.deepEqual(requests, []);
    });
});

describe('rerun.sh', () => {
  const RERUN_SH = join(ROOT, 'dependabot-auto-merge/rerun/rerun.sh');
  // A gh on PATH that logs each call without its --jq filter and applies that filter with jq to
  // the answers GitHub would give: GH_PULLS, the pages of the open pull requests, and GH_RUN_<id>,
  // a run, else GH_RUN. It refuses as the case's variables say.
  const bin = mkdtempSync(join(scratch, 'bin.'));
  writeFileSync(
    join(bin, 'gh'),
    [
      '#!/usr/bin/env bash',
      'call="$*"',
      'printf "%s\\n" "${call%% --jq *}" >> "$GH_LOG"',
      'filter="${*: -1}"',
      'if [ "$2" = -X ]; then',
      '  run="${4%/*}"',
      '  error="GH_POST_ERROR_${run##*/}"',
      '  if [ -n "${!error:-}" ]; then echo "${!error}" >&2; exit 1; fi',
      '  exit 0',
      'fi',
      'if [ "$2" = --paginate ]; then',
      '  if [ -n "${GH_PULLS_ERROR:-}" ]; then echo "$GH_PULLS_ERROR" >&2; exit 1; fi',
      '  jq -c ".[]" <<<"$GH_PULLS" | while IFS= read -r page; do jq -r "$filter" <<<"$page"; done',
      '  exit 0',
      'fi',
      'if [ -n "${GH_GET_ERROR:-}" ]; then echo "$GH_GET_ERROR" >&2; exit 1; fi',
      'name="GH_RUN_${2##*/}"',
      'jq -r "$filter" <<<"${!name:-$GH_RUN}"',
      '',
    ].join('\n'),
    { mode: 0o755 },
  );
  const PULLS = `api --paginate repos/${REPOSITORY}/pulls?state=open&per_page=100`;
  const RUN = (id: string) => `api repos/${REPOSITORY}/actions/runs/${id}`;
  const POST = (id: string, endpoint: string) =>
    `api -X POST repos/${REPOSITORY}/actions/runs/${id}/${endpoint}`;
  const EARLIER_HEAD = 'e'.repeat(40);

  // An open pull request as GitHub lists it, with a title the filter drops.
  const openPullRequest = (
    fields: {
      author?: string;
      base?: string;
      head?: string;
      branch?: string;
      headRepository?: string | null;
    } = {},
  ) => ({
    number: 10,
    title: '$(touch pwned) bump cross-spawn',
    user: { login: fields.author ?? DEPENDABOT },
    head: {
      sha: fields.head ?? HEAD,
      ref: fields.branch ?? 'dependabot/npm_and_yarn/cross-spawn-7.1.2',
      repo:
        fields.headRepository === null ? null : { full_name: fields.headRepository ?? REPOSITORY },
    },
    base: { ref: fields.base ?? 'main', repo: { full_name: REPOSITORY, default_branch: 'main' } },
  });
  // A run as GitHub shows it.
  const shownRun = (
    fields: { actor?: string; event?: string; head?: string; headRepository?: string | null } = {},
  ) => ({
    id: 5,
    display_title: '$(touch pwned) bump cross-spawn',
    actor: { login: fields.actor ?? DEPENDABOT },
    event: fields.event ?? 'pull_request',
    head_sha: fields.head ?? HEAD,
    repository: { full_name: REPOSITORY },
    head_repository:
      fields.headRepository === null ? null : { full_name: fields.headRepository ?? REPOSITORY },
  });
  const pages = (...lists: unknown[][]) => JSON.stringify(lists);

  // The script with the job's variables and the fake gh, and the gh calls it made.
  const rerunSh = (env: Record<string, string> = {}) => {
    const log = join(mkdtempSync(join(scratch, 'gh.')), 'calls');
    writeFileSync(log, '');
    const result = spawnSync('bash', [RERUN_SH], {
      encoding: 'utf8',
      env: {
        PATH: `${bin}:${process.env['PATH'] ?? ''}`,
        GH_LOG: log,
        GH_TOKEN: 'job-token',
        GH_PULLS: pages([openPullRequest()]),
        GH_RUN: JSON.stringify(shownRun()),
        REPOSITORY,
        WORKFLOW_REF: RERUN_WORKFLOW_REF,
        RERUN: '2',
        RERUN_FAILED_JOBS: '48622379369 5',
        ...env,
      },
    });
    const calls = readFileSync(log, 'utf8')
      .split('\n')
      .filter(line => line !== '');
    return { status: result.status, stdout: result.stdout, stderr: result.stderr, calls };
  };
  const ALL_CALLS = [
    PULLS,
    RUN('2'),
    RUN('48622379369'),
    RUN('5'),
    POST('2', 'rerun'),
    POST('48622379369', 'rerun-failed-jobs'),
    POST('5', 'rerun-failed-jobs'),
  ];
  const CHECKED = [PULLS, RUN('2'), RUN('48622379369'), RUN('5')];

  test('checks each run against the open pull requests, then re-runs it', () => {
    const result = rerunSh();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      result.stdout,
      [
        're-ran the run 2',
        're-ran the failed jobs of the run 48622379369',
        're-ran the failed jobs of the run 5',
        '',
      ].join('\n'),
    );
    assert.deepEqual(result.calls, ALL_CALLS);
  });

  test('finds the open head on the second page of the pull requests', () => {
    const others = Array.from({ length: 100 }, (_, at) =>
      openPullRequest({ author: 'ssipahi', head: at.toString(16).padStart(40, 'c') }),
    );
    const result = rerunSh({ GH_PULLS: pages(others, [openPullRequest()]) });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.calls, ALL_CALLS);
  });

  test('does nothing for two empty lists', () => {
    const result = rerunSh({ RERUN: '', RERUN_FAILED_JOBS: '' });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.calls, []);
  });

  test('takes 100 ids in one list', () => {
    const ids = Array.from({ length: 100 }, (_, at) => String(at + 1)).join(' ');
    const result = rerunSh({ RERUN: '', RERUN_FAILED_JOBS: ids });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.calls.length, 201);
  });

  const malformed: [string, Record<string, string>][] = [
    ['an id that is no number', { RERUN: 'main' }],
    ['an id with a command in it', { RERUN_FAILED_JOBS: '5 $(id)' }],
    ['an id with a path in it', { RERUN: '2/../../3' }],
    ['an id of zero', { RERUN: '0' }],
    ['an id of 21 digits', { RERUN: '1'.repeat(21) }],
    ['two spaces between two ids', { RERUN_FAILED_JOBS: '5  6' }],
    ['a line break between two ids', { RERUN_FAILED_JOBS: '5\n6' }],
    ['a space before the first id', { RERUN: ' 2' }],
    ['101 ids in one list', { RERUN: Array.from({ length: 101 }, () => '7').join(' ') }],
    ['a repository that is no owner/name', { REPOSITORY: 'oriko' }],
    ['a repository named ..', { REPOSITORY: 'honeyglass/..' }],
    ['a repository named .', { REPOSITORY: 'honeyglass/.' }],
    [
      'a CI workflow that runs the action',
      { WORKFLOW_REF: `${REPOSITORY}/.github/workflows/ci.yml@refs/heads/main` },
    ],
    [
      'the workflow template of the check',
      { WORKFLOW_REF: `${REPOSITORY}/.github/workflows/dependabot-auto-merge.yml@refs/heads/main` },
    ],
    ['no workflow', { WORKFLOW_REF: '' }],
  ];
  for (const [name, env] of malformed)
    test(`stops before any request for ${name}`, () => {
      const result = rerunSh(env);
      assert.equal(result.status, 2);
      assert.deepEqual(result.calls, []);
    });

  const others: [string, Record<string, unknown>][] = [
    ['another actor', { actor: 'ssipahi' }],
    ['an actor named like Dependabot', { actor: 'dependabot' }],
    ['another event', { event: 'push' }],
    ['the event pull_request_target', { event: 'pull_request_target' }],
    ["a fork's branch", { headRepository: 'outsider/oriko' }],
    ['a head repository GitHub no longer knows', { headRepository: null }],
  ];
  for (const [name, fields] of others)
    test(`re-runs nothing when one run has ${name}`, () => {
      const result = rerunSh({ GH_RUN_5: JSON.stringify(shownRun(fields)) });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /the run 5 is no pull_request run of dependabot\[bot\]/);
      assert.deepEqual(result.calls, CHECKED);
    });

  const offHead: [string, Record<string, string>][] = [
    [
      'a merged pull request, which the open list no longer holds',
      { GH_PULLS: pages([openPullRequest({ head: OTHER_HEAD })]) },
    ],
    [
      'an earlier head of an open pull request',
      { GH_RUN_5: JSON.stringify(shownRun({ head: EARLIER_HEAD })) },
    ],
    [
      'the head of an open pull request by another author',
      { GH_PULLS: pages([openPullRequest({ author: 'ssipahi' })]) },
    ],
    [
      "the head of Dependabot's open pull request against another branch",
      { GH_PULLS: pages([openPullRequest({ base: 'release' })]) },
    ],
    [
      "the head of Dependabot's open pull request from a branch of another separator",
      { GH_PULLS: pages([openPullRequest({ branch: 'dependabot-npm_and_yarn-x' })]) },
    ],
    [
      "the head of Dependabot's open pull request from a branch of another prefix",
      { GH_PULLS: pages([openPullRequest({ branch: 'deps/npm_and_yarn/x' })]) },
    ],
    [
      "the head of Dependabot's open pull request from a branch with dependabot/ further in",
      { GH_PULLS: pages([openPullRequest({ branch: 'feature/dependabot/x' })]) },
    ],
    [
      "the head of Dependabot's open pull request from a branch whose prefix differs in its case",
      { GH_PULLS: pages([openPullRequest({ branch: 'Dependabot/npm_and_yarn/x' })]) },
    ],
    [
      "the head of Dependabot's open pull request from a fork's branch",
      { GH_PULLS: pages([openPullRequest({ headRepository: FORK })]) },
    ],
    [
      "the head of Dependabot's open pull request from a repository GitHub no longer knows",
      { GH_PULLS: pages([openPullRequest({ headRepository: null })]) },
    ],
    ['no open pull request', { GH_PULLS: pages([]) }],
  ];
  for (const [name, env] of offHead)
    test(`re-runs nothing when one run is of ${name}`, () => {
      const result = rerunSh(env);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /ran on no head of an open pull request of dependabot\[bot\]/);
      assert.deepEqual(result.calls.slice(0, 2), [PULLS, RUN('2')]);
      assert.ok(result.calls.every(call => !call.includes('-X POST')));
    });

  test('re-runs nothing when GitHub lists a head that is no commit id', () => {
    const result = rerunSh({ GH_PULLS: pages([openPullRequest({ head: 'main' })]) });
    assert.equal(result.status, 1);
    assert.deepEqual(result.calls, [PULLS]);
  });

  test('re-runs nothing when GitHub refuses to list the pull requests', () => {
    const result = rerunSh({
      GH_PULLS_ERROR: 'gh: Resource not accessible by integration (HTTP 403)',
    });
    assert.equal(result.status, 1);
    assert.deepEqual(result.calls, [PULLS]);
  });

  test('re-runs nothing when GitHub refuses to show a run', () => {
    const result = rerunSh({ GH_GET_ERROR: 'gh: Not Found (HTTP 404)' });
    assert.equal(result.status, 1);
    assert.deepEqual(result.calls, [PULLS, RUN('2')]);
  });

  test('asks for every re-run, then fails naming the one GitHub refused', () => {
    const result = rerunSh({
      GH_POST_ERROR_48622379369: 'gh: Unable to re-run this workflow run (HTTP 403)',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /GitHub refused to re-run the runs 48622379369\n$/);
    assert.match(result.stdout, /re-ran the failed jobs of the run 5/);
    assert.deepEqual(result.calls, ALL_CALLS);
  });

  test('re-runs the failed jobs after GitHub refused the auto-merge re-run', () => {
    const result = rerunSh({
      GH_POST_ERROR_2: 'gh: Unable to re-run this workflow run (HTTP 403)',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /GitHub refused to re-run the runs 2\n$/);
    assert.deepEqual(result.calls, ALL_CALLS);
  });
});

describe('rerun-active.sh', () => {
  const RERUN_ACTIVE_SH = join(ROOT, 'dependabot-auto-merge/rerun-active/rerun-active.sh');
  // A gh on PATH that logs each call without its --jq filter, writes GH_NOTICE to stderr as gh
  // writes its notices, and applies the filter with jq to GH_WORKFLOW, the answer GitHub would
  // give; where jq prints null, gh prints an empty line. It refuses as gh does: GitHub's body
  // GH_GET_BODY on stdout, then GH_GET_ERROR on stderr.
  const bin = mkdtempSync(join(scratch, 'bin.'));
  writeFileSync(
    join(bin, 'gh'),
    [
      '#!/usr/bin/env bash',
      'set -o pipefail',
      'call="$*"',
      'printf "%s\\n" "${call%% --jq *}" >> "$GH_LOG"',
      'if [ -n "${GH_NOTICE:-}" ]; then echo "$GH_NOTICE" >&2; fi',
      'if [ -n "${GH_GET_ERROR:-}" ]; then',
      '  printf "%s" "${GH_GET_BODY:-}"',
      '  echo "$GH_GET_ERROR" >&2',
      '  exit 1',
      'fi',
      'jq -r "${*: -1}" <<<"$GH_WORKFLOW" | sed "s/^null$//"',
      '',
    ].join('\n'),
    { mode: 0o755 },
  );
  const SHOW = `api repos/${REPOSITORY}/actions/workflows/dependabot-rerun.yml`;
  const ENABLE = `gh workflow enable dependabot-rerun.yml -R ${REPOSITORY}`;
  // The workflow as GitHub shows it, with a name the filter drops.
  const shownWorkflow = (state: string | null) => ({
    id: 161335,
    name: '$(touch pwned) dependabot-rerun',
    path: '.github/workflows/dependabot-rerun.yml',
    state,
  });

  // The script with the job's variables and the fake gh, and the gh calls it made.
  const rerunActiveSh = (env: Record<string, string> = {}) => {
    const log = join(mkdtempSync(join(scratch, 'gh.')), 'calls');
    writeFileSync(log, '');
    const result = spawnSync('bash', [RERUN_ACTIVE_SH], {
      encoding: 'utf8',
      env: {
        PATH: `${bin}:${process.env['PATH'] ?? ''}`,
        GH_LOG: log,
        GH_TOKEN: 'job-token',
        GH_WORKFLOW: JSON.stringify(shownWorkflow('active')),
        PRIVATE: 'false',
        REPOSITORY,
        WORKFLOW_REF: RERUN_ACTIVE_WORKFLOW_REF,
        ...env,
      },
    });
    const calls = readFileSync(log, 'utf8')
      .split('\n')
      .filter(line => line !== '');
    return { status: result.status, stdout: result.stdout, stderr: result.stderr, calls };
  };

  // gh's notice on stderr, which never joins the state.
  const NOTICE = 'A new release of gh is available: 2.83.0 → 2.84.0';

  test('passes when GitHub names the rerun workflow active', () => {
    const envs: Record<string, string>[] = [{}, { GH_NOTICE: NOTICE }];
    for (const env of envs) {
      const result = rerunActiveSh(env);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout, 'the workflow dependabot-rerun.yml is active\n');
      assert.deepEqual(result.calls, [SHOW]);
    }
  });

  test("reads the workflow of a repository whose name starts with a dot, as an organization's .github", () => {
    const result = rerunActiveSh({
      REPOSITORY: 'octo-org/.github',
      WORKFLOW_REF:
        'octo-org/.github/.github/workflows/dependabot-rerun-active.yml@refs/pull/1/merge',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.calls, [
      'api repos/octo-org/.github/actions/workflows/dependabot-rerun.yml',
    ]);
  });

  // GitHub's documented states beside active, then a state it does not document, the same word
  // in another letter case, a state beside gh's notice, an answer without a state, an empty one.
  const off: [string, Record<string, string>, string][] = [
    [
      'disabled after 60 days without activity',
      { GH_WORKFLOW: JSON.stringify(shownWorkflow('disabled_inactivity')) },
      'disabled_inactivity',
    ],
    [
      'disabled by hand',
      { GH_WORKFLOW: JSON.stringify(shownWorkflow('disabled_manually')) },
      'disabled_manually',
    ],
    [
      'disabled in a fork',
      { GH_WORKFLOW: JSON.stringify(shownWorkflow('disabled_fork')) },
      'disabled_fork',
    ],
    ['deleted', { GH_WORKFLOW: JSON.stringify(shownWorkflow('deleted')) }, 'deleted'],
    [
      'in a state GitHub does not document',
      { GH_WORKFLOW: JSON.stringify(shownWorkflow('paused')) },
      'paused',
    ],
    ['named Active', { GH_WORKFLOW: JSON.stringify(shownWorkflow('Active')) }, 'Active'],
    [
      'in a state that starts with active',
      { GH_WORKFLOW: JSON.stringify(shownWorkflow('active_pending')) },
      'active_pending',
    ],
    [
      'disabled while gh writes a notice',
      { GH_WORKFLOW: JSON.stringify(shownWorkflow('disabled_inactivity')), GH_NOTICE: NOTICE },
      'disabled_inactivity',
    ],
    ['without a state', { GH_WORKFLOW: JSON.stringify(shownWorkflow(null)) }, ''],
    ['shown by an empty answer', { GH_WORKFLOW: '' }, ''],
  ];
  for (const [name, env, state] of off)
    test(`fails with the steps that turn it on when the workflow is ${name}`, () => {
      const result = rerunActiveSh(env);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, '');
      assert.ok(result.stderr.includes(`has the state '${state}', not active`), result.stderr);
      assert.ok(
        result.stderr.includes(`first turn it on with: ${ENABLE}, then re-run this job`),
        result.stderr,
      );
      assert.deepEqual(result.calls, [SHOW]);
    });

  // The right a private repository's job would need, which no message names.
  const RIGHT = 'actions: read';
  const NOT_FOUND = {
    GH_GET_BODY: '{"message":"Not Found","status":"404"}',
    GH_GET_ERROR: 'gh: Not Found (HTTP 404)',
  };
  const FORBIDDEN = { GH_GET_ERROR: 'gh: Resource not accessible by integration (HTTP 403)' };
  const SERVER_ERROR = { GH_GET_ERROR: 'gh: Server Error (HTTP 502)' };
  const DELETE = 'delete .github/workflows/dependabot-rerun-active.yml';

  // A private repository runs no rerun-active job: whatever GitHub would answer, the job fails
  // before any request and names the file to delete.
  const closed: [string, Record<string, string>][] = [
    ['whose rerun workflow is active', {}],
    ['whose token GitHub would refuse', FORBIDDEN],
  ];
  for (const [name, env] of closed)
    test(`fails before any request in a private repository ${name}`, () => {
      const result = rerunActiveSh({ ...env, PRIVATE: 'true' });
      assert.equal(result.status, 1);
      assert.equal(result.stdout, '');
      assert.ok(result.stderr.includes(DELETE), result.stderr);
      assert.equal(result.stderr.includes(RIGHT), false, result.stderr);
      assert.deepEqual(result.calls, []);
    });

  // GitHub's refusal as gh shows it, the visibility the event names, and the steps the message
  // names; none names a right.
  const refused: [string, Record<string, string>, string[]][] = [
    [
      'refuses the token of a public repository',
      { ...FORBIDDEN, PRIVATE: 'false' },
      ['on a 403 or a 5xx re-run this job'],
    ],
    ['knows no such workflow of a public repository', { ...NOT_FOUND, PRIVATE: 'false' }, [ENABLE]],
    ['fails', { ...SERVER_ERROR, PRIVATE: 'false' }, ['on a 403 or a 5xx re-run this job']],
  ];
  for (const [name, env, steps] of refused)
    test(`fails with gh's answer and the steps to take when GitHub ${name}`, () => {
      const result = rerunActiveSh(env);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, '');
      for (const step of steps) assert.ok(result.stderr.includes(step), result.stderr);
      assert.equal(result.stderr.includes(RIGHT), false, result.stderr);
      for (const shown of [env['GH_GET_BODY'] ?? '', env['GH_GET_ERROR'] ?? ''])
        assert.ok(result.stderr.includes(shown), result.stderr);
      assert.deepEqual(result.calls, [SHOW]);
    });

  test('fails with the steps that turn it on when the answer is no JSON', () => {
    const result = rerunActiveSh({ GH_WORKFLOW: '<html>Unicorn!</html>' });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.includes(ENABLE), result.stderr);
    assert.deepEqual(result.calls, [SHOW]);
  });

  // Values of the wrong form; for PRIVATE every value but true and false, such as the empty one
  // an event without a repository gives.
  const malformed: [string, Record<string, string>][] = [
    ['a repository that is no owner/name', { REPOSITORY: 'oriko' }],
    ['a repository with a path in it', { REPOSITORY: 'honeyglass/../oriko/x' }],
    ['a repository named ..', { REPOSITORY: 'honeyglass/..' }],
    ['a repository named .', { REPOSITORY: 'honeyglass/.' }],
    ['no repository', { REPOSITORY: '' }],
    [
      'a CI workflow that runs the action',
      { WORKFLOW_REF: `${REPOSITORY}/.github/workflows/ci.yml@refs/pull/10/merge` },
    ],
    [
      'the workflow template of another repository',
      {
        WORKFLOW_REF: `octo-org/oriko/.github/workflows/dependabot-rerun-active.yml@refs/heads/main`,
      },
    ],
    ['no workflow', { WORKFLOW_REF: '' }],
    ['no visibility', { PRIVATE: '' }],
    ['a visibility in another letter case', { PRIVATE: 'TRUE' }],
    ['a visibility of another word', { PRIVATE: 'public' }],
  ];
  for (const [name, env] of malformed)
    test(`stops before any request for ${name}`, () => {
      const result = rerunActiveSh(env);
      assert.equal(result.status, 2);
      assert.equal(result.stderr.includes(RIGHT), false, result.stderr);
      assert.deepEqual(result.calls, []);
    });
});

describe('the workflow templates', () => {
  const FOLDERS = join(ROOT, 'dependabot-auto-merge/workflows');
  const VISIBILITIES = ['public', 'private'];
  const namesIn = (visibility: string) => readdirSync(join(FOLDERS, visibility)).toSorted();
  const action = (name: string) => `honeyglass/actions/dependabot-auto-merge/${name}@<commit>`;
  // Each file's values that name honeyglass/actions/, in their order.
  const PINS: Record<string, string[]> = {
    'public/dependabot-auto-merge.yml': [action('check'), action('merge')],
    'public/dependabot-rerun-active.yml': [action('rerun-active')],
    'public/dependabot-rerun.yml': [action('find-reruns'), action('rerun')],
    'private/dependabot-auto-merge.yml': [action('check'), action('merge')],
    'private/dependabot-rerun.yml': [action('find-reruns'), action('rerun')],
  };

  test('pin every action of honeyglass/actions at <commit>, where a caller writes its commit', () => {
    const pins = VISIBILITIES.flatMap(visibility =>
      namesIn(visibility).map(name => {
        const text = readFileSync(join(FOLDERS, visibility, name), 'utf8');
        return [`${visibility}/${name}`, text.match(/honeyglass\/actions\/\S*/g) ?? []];
      }),
    );
    assert.deepEqual(Object.fromEntries(pins), PINS);
  });

  test('are the files WORKFLOWS names for each visibility', () => {
    assert.deepEqual(
      VISIBILITIES.map(visibility => namesIn(visibility)),
      [[...WORKFLOWS.public], [...WORKFLOWS.private]],
    );
  });

  test('differ in their names between the two visibilities, so a change of visibility shows', () => {
    const only = (one: string, other: string) =>
      namesIn(one).filter(name => namesIn(other).includes(name) === false);
    assert.deepEqual(
      [only('public', 'private'), only('private', 'public')],
      [['dependabot-rerun-active.yml'], []],
    );
  });

  test("are each linked from dependabot-auto-merge's reference", () => {
    const reference = readFileSync(join(ROOT, 'dependabot-auto-merge/REFERENCE.md'), 'utf8');
    const unlinked = VISIBILITIES.flatMap(visibility =>
      namesIn(visibility)
        .map(name => `workflows/${visibility}/${name}`)
        .filter(path => reference.includes(`](${path})`) === false),
    );
    assert.deepEqual(unlinked, []);
  });

  test('are each the one workflow that may run the actions it uses, as ACTION_WORKFLOWS names it', () => {
    const used = VISIBILITIES.flatMap(visibility =>
      namesIn(visibility).flatMap(name =>
        [
          ...readFileSync(join(FOLDERS, visibility, name), 'utf8').matchAll(
            /honeyglass\/actions\/dependabot-auto-merge\/([a-z-]+)@/g,
          ),
        ].map(([, action = '']) => [action, name] as const),
      ),
    );
    assert.deepEqual(Object.fromEntries(used), ACTION_WORKFLOWS);
  });

  test("pass github.workflow_ref into each step of an action that runs the action's program or script", () => {
    const unpassed = Object.keys(ACTION_WORKFLOWS).flatMap(action => {
      const manifest = z
        .object({
          runs: z.object({
            steps: z.array(
              z.object({
                run: z.string().optional(),
                env: z.record(z.string(), z.string()).optional(),
              }),
            ),
          }),
        })
        .parse(
          parse(readFileSync(join(ROOT, 'dependabot-auto-merge', action, 'action.yml'), 'utf8')),
        );
      const running = manifest.runs.steps.filter(({ run }) => /index\.js|\.sh"/.test(run ?? ''));
      return running.length === 0
        ? [`${action}: no step`]
        : running
            .filter(({ env }) => env?.['WORKFLOW_REF'] !== '${{ github.workflow_ref }}')
            .map(({ run }) => `${action}: ${run ?? ''}`);
    });
    assert.deepEqual(unpassed, []);
  });
});
