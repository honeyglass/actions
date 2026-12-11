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
const DEPENDABOT = 'GET /apps/dependabot';

// Dependabot's GitHub App as GitHub answers it, with the id it has on github.com.
const DEPENDABOT_APP = {
  id: 29110,
  slug: 'dependabot',
  name: 'Dependabot',
  owner: { login: 'github', type: 'Organization' },
};

// What the fake answers a request, by method and path, and every request it got.
type Answer = { status: number; body: unknown };
type Request = { key: string; body: unknown };
const answers = new Map<string, Answer>();
const requests: Request[] = [];

// A ruleset as GitHub holds it after a write of the body: with its id and source, and no id for
// the role OrganizationAdmin, as the organization's rulesets read on 2026-12-11 hold it.
const heldOf = (sent: unknown, id: number) => {
  const { bypass_actors: actors, ...fields } = z
    .looseObject({ bypass_actors: z.array(z.looseObject({ actor_type: z.string() })) })
    .parse(sent);
  return {
    id,
    source_type: 'Organization',
    source: 'honeyglass',
    ...fields,
    bypass_actors: actors.map(actor =>
      actor.actor_type === 'OrganizationAdmin' ? { ...actor, actor_id: null } : actor,
    ),
    node_id: `RRS_${id}`,
  };
};

// The organization's rulesets as the fake keeps them: a POST creates one under the next id, a PUT
// replaces one, and a GET answers it as GitHub holds it; an answer a case sets wins.
const held = new Map<number, unknown>();
let nextId = 1001;
const rulesetAnswer = (method: string, url: string, body: unknown): Answer | undefined => {
  if (method === 'POST' && url === RULESETS) {
    const id = nextId++;
    held.set(id, heldOf(body, id));
    return { status: 201, body: held.get(id) };
  }
  const id = Number(/^\/orgs\/honeyglass\/rulesets\/(\d+)$/.exec(url)?.[1]);
  if (method === 'PUT' && id > 0) {
    held.set(id, heldOf(body, id));
    return { status: 200, body: held.get(id) };
  }
  if (method === 'GET' && held.has(id)) return { status: 200, body: held.get(id) };
  return undefined;
};

const server = createServer((request, response) => {
  let text = '';
  request.on('data', (chunk: Buffer) => (text += chunk.toString()));
  request.on('end', () => {
    const key = `${request.method} ${request.url}`;
    const body: unknown = text === '' ? undefined : JSON.parse(text);
    requests.push({ key, body });
    const answer = answers.get(key) ??
      rulesetAnswer(request.method ?? '', request.url ?? '', body) ?? {
        status: 404,
        body: { message: 'Not Found' },
      };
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
  held.clear();
  nextId = 1001;
  answers.set(DEPENDABOT, { status: 200, body: DEPENDABOT_APP });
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

// The reason of the refusal on stderr.
const reasonOf = (stderr: string) =>
  readRefusal(stderr.split('\n').slice(1, -2).join('\n'))?.reason;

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

const CONFIGURATIONS = '/orgs/honeyglass/code-security/configurations';
const CONFIGURATION_LIST = `GET ${CONFIGURATIONS}?per_page=100`;
const NAME = 'dependabot: alerts and security updates';
const CREATED = 1325;

// The body setup sends to create the configuration or to update it, every field by its value.
const CONFIGURATION = {
  name: NAME,
  description:
    'Dependabot alerts and security updates for every new repository; Advanced Security and the features of Code Security and Secret Protection disabled; every other feature as GitHub sets it.',
  dependency_graph: 'enabled',
  dependabot_alerts: 'enabled',
  dependabot_security_updates: 'enabled',
  advanced_security: 'disabled',
  dependency_graph_autosubmit_action: 'not_set',
  dependabot_reachability: 'not_set',
  dependabot_delegated_alert_dismissal: 'disabled',
  code_scanning_default_setup: 'disabled',
  code_scanning_delegated_alert_dismissal: 'disabled',
  secret_scanning: 'disabled',
  secret_scanning_push_protection: 'disabled',
  secret_scanning_delegated_bypass: 'disabled',
  secret_scanning_validity_checks: 'disabled',
  secret_scanning_non_provider_patterns: 'disabled',
  secret_scanning_generic_secrets: 'disabled',
  secret_scanning_generic_secrets_push_protection: 'disabled',
  secret_scanning_delegated_alert_dismissal: 'disabled',
  secret_scanning_extended_metadata: 'disabled',
  private_vulnerability_reporting: 'not_set',
  enforcement: 'enforced',
};

// The body setup sends to this organization, and the fields GitHub's answer holds of it: every
// field but dependabot_reachability, which GitHub returns only to an organization with access to
// reachability analysis.
const { dependabot_reachability: _reachability, ...SENT } = CONFIGURATION;

// GitHub recommended, GitHub's configuration, which every organization lists, as the organization's
// list held it on 2026-12-11: without dependabot_reachability, code_security and secret_protection.
const RECOMMENDED = {
  id: 17,
  target_type: 'global',
  name: 'GitHub recommended',
  description: 'Suggested settings for Dependabot, secret scanning, and code scanning.',
  advanced_security: 'enabled',
  dependency_graph: 'enabled',
  dependency_graph_autosubmit_action: 'not_set',
  dependency_graph_autosubmit_action_options: { labeled_runners: false },
  dependabot_alerts: 'enabled',
  dependabot_security_updates: 'not_set',
  dependabot_delegated_alert_dismissal: 'disabled',
  code_scanning_default_setup: 'enabled',
  code_scanning_default_setup_options: null,
  code_scanning_delegated_alert_dismissal: 'not_set',
  secret_scanning: 'enabled',
  secret_scanning_push_protection: 'enabled',
  secret_scanning_delegated_bypass: 'not_set',
  secret_scanning_non_provider_patterns: 'enabled',
  secret_scanning_delegated_alert_dismissal: 'not_set',
  enforcement: 'unenforced',
  url: `https://api.github.com${CONFIGURATIONS}/17`,
  private_vulnerability_reporting: 'enabled',
  secret_scanning_validity_checks: 'enabled',
  secret_scanning_extended_metadata: 'enabled',
  secret_scanning_generic_secrets: 'not_set',
  secret_scanning_generic_secrets_push_protection: 'disabled',
};

// The organization's own configuration of the name, as GitHub answers it, with the fields setup
// sends that its answer holds.
const listed = (id: number, fields: Record<string, unknown> = {}) => ({
  ...SENT,
  id,
  target_type: 'organization',
  url: `https://api.github.com${CONFIGURATIONS}/${id}`,
  ...fields,
});

// GitHub's answers to the configuration, with the configurations the organization lists.
const answerConfiguration = (configurations: unknown[] = [RECOMMENDED]) => {
  answers.set(CONFIGURATION_LIST, { status: 200, body: configurations });
  answers.set(`POST ${CONFIGURATIONS}`, { status: 201, body: listed(CREATED) });
  answers.set(`GET ${CONFIGURATIONS}/${CREATED}`, { status: 200, body: listed(CREATED) });
  answers.set(`PUT ${CONFIGURATIONS}/${CREATED}/defaults`, {
    status: 200,
    body: { default_for_new_repos: 'all', configuration: listed(CREATED) },
  });
};

// The field setup leaves out for this organization, as its line names it.
const LEFT_OUT =
  'setup leaves out dependabot_reachability, which GitHub returns only to an organization with access and does not return to honeyglass';

const CONFIGURATION_LINES = [
  `honeyglass: code security configuration "${NAME}" created; ${LEFT_OUT}`,
  `honeyglass: code security configuration "${NAME}" default for new repositories`,
];

// The lines of the two rulesets setup writes first, as the state of a later refusal names them.
const RULESETS_CREATED =
  'honeyglass: ruleset "main: only the person" created; honeyglass: ruleset "tags: only the person" created';

// The lines of those rulesets and the Actions settings, which every step after them names as
// written.
const EARLIER = `${RULESETS_CREATED}; honeyglass: workflow token read, pull requests by GitHub Actions off; honeyglass: actions pinned by commit sha required`;

// Every line before the ruleset 'dependabot: only Dependabot', which setup writes last.
const BEFORE_DEPENDABOT = `${EARLIER}; ${CONFIGURATION_LINES.join('; ')}`;

// The line of the last ruleset.
const DEPENDABOT_LINE = 'honeyglass: ruleset "dependabot: only Dependabot" created';

const bodyOf = (key: string) => requests.find(request => request.key === key)?.body;

// The three rulesets as setup sends them for the merge app 1234567 and Dependabot's app 29110.
const MAIN_RULESET = {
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
};
const TAGS_RULESET = {
  name: 'tags: only the person',
  target: 'tag',
  enforcement: 'active',
  conditions: {
    ref_name: { include: ['~ALL'], exclude: [] },
    repository_name: EVERY_REPOSITORY,
  },
  rules: [{ type: 'creation' }, { type: 'update' }, { type: 'deletion' }],
  bypass_actors: [ADMIN],
};
// Only Dependabot creates or pushes to its branches; an organization admin does not bypass.
const DEPENDABOT_RULESET = {
  name: 'dependabot: only Dependabot',
  target: 'branch',
  enforcement: 'active',
  conditions: {
    ref_name: { include: ['refs/heads/dependabot/**/*'], exclude: [] },
    repository_name: EVERY_REPOSITORY,
  },
  rules: [{ type: 'creation' }, { type: 'update' }],
  bypass_actors: [{ actor_id: 29110, actor_type: 'Integration', bypass_mode: 'always' }],
};

// Dependabot's ruleset as GitHub holds it after its creation, the third ruleset setup creates.
const heldDependabot = (fields: Record<string, unknown>) => ({
  ...heldOf(DEPENDABOT_RULESET, 1003),
  ...fields,
});

describe('setup', () => {
  test('creates the three rulesets for every repository of the organization, the Dependabot one last', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answerActions();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n'), [
      'honeyglass: ruleset "main: only the person" created',
      'honeyglass: ruleset "tags: only the person" created',
      'honeyglass: workflow token read, pull requests by GitHub Actions off',
      'honeyglass: actions pinned by commit sha required',
      ...CONFIGURATION_LINES,
      DEPENDABOT_LINE,
    ]);
    assert.deepEqual(
      requests.filter(({ key }) => key === `POST ${RULESETS}`).map(({ body }) => body),
      [MAIN_RULESET, TAGS_RULESET, DEPENDABOT_RULESET],
    );
  });

  // What GitHub holds after the write, other than setup sent: the id of the ruleset read back, the
  // ruleset as GitHub holds it, the field the refusal names, and the lines written up to it. The
  // fake gives the three rulesets the ids 1001, 1002 and 1003 in the order setup creates them.
  const otherwise: [string, number, unknown, string, string][] = [
    [
      'a dropped bypass actor',
      1003,
      heldDependabot({ bypass_actors: [] }),
      'bypass_actors',
      `${BEFORE_DEPENDABOT}; ${DEPENDABOT_LINE}`,
    ],
    [
      'an added bypass actor',
      1003,
      heldDependabot({
        bypass_actors: [...DEPENDABOT_RULESET.bypass_actors, { ...ADMIN, actor_id: null }],
      }),
      'bypass_actors',
      `${BEFORE_DEPENDABOT}; ${DEPENDABOT_LINE}`,
    ],
    [
      'another bypass mode',
      1003,
      heldDependabot({
        bypass_actors: [
          { actor_id: 29110, actor_type: 'Integration', bypass_mode: 'pull_request' },
        ],
      }),
      'bypass_actors',
      `${BEFORE_DEPENDABOT}; ${DEPENDABOT_LINE}`,
    ],
    [
      'the Dependabot bypass under another app id',
      1003,
      heldDependabot({
        bypass_actors: [{ actor_id: 29111, actor_type: 'Integration', bypass_mode: 'always' }],
      }),
      'bypass_actors',
      `${BEFORE_DEPENDABOT}; ${DEPENDABOT_LINE}`,
    ],
    [
      'the Dependabot bypass without its app id',
      1003,
      heldDependabot({
        bypass_actors: [{ actor_id: null, actor_type: 'Integration', bypass_mode: 'always' }],
      }),
      'bypass_actors',
      `${BEFORE_DEPENDABOT}; ${DEPENDABOT_LINE}`,
    ],
    [
      'another pattern',
      1003,
      heldDependabot({
        conditions: {
          ref_name: { include: ['refs/heads/dependabot/*'], exclude: [] },
          repository_name: EVERY_REPOSITORY,
        },
      }),
      'conditions',
      `${BEFORE_DEPENDABOT}; ${DEPENDABOT_LINE}`,
    ],
    [
      'its bypass actors left out',
      1003,
      heldDependabot({ bypass_actors: undefined }),
      'bypass_actors',
      `${BEFORE_DEPENDABOT}; ${DEPENDABOT_LINE}`,
    ],
    [
      'its enforcement disabled',
      1003,
      heldDependabot({ enforcement: 'disabled' }),
      'enforcement',
      `${BEFORE_DEPENDABOT}; ${DEPENDABOT_LINE}`,
    ],
    [
      'a field setup did not send beside the ones GitHub adds',
      1003,
      heldDependabot({ evaluate_on: 'push' }),
      'evaluate_on',
      `${BEFORE_DEPENDABOT}; ${DEPENDABOT_LINE}`,
    ],
    [
      'a missing rule',
      1001,
      {
        ...heldOf(MAIN_RULESET, 1001),
        rules: [{ type: 'update' }, { type: 'non_fast_forward' }],
      },
      'rules',
      'honeyglass: ruleset "main: only the person" created',
    ],
  ];
  for (const [name, id, ruleset, field, written] of otherwise) {
    test(`stops at a ruleset GitHub holds with ${name} and names the field`, async () => {
      answers.set(LIST, { status: 200, body: [] });
      answers.set(`GET ${RULESETS}/${id}`, { status: 200, body: ruleset });
      answerActions();
      answerConfiguration();
      const result = await setup();
      assert.equal(result.status, 2);
      assert.equal(result.stdout, '');
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, `GET ${RULESETS}/${id}`);
      const named = z.object({ name: z.string() }).parse(ruleset).name;
      assert.match(
        reasonOf(result.stderr) ?? '',
        new RegExp(`"${named}" of honeyglass with ${field} `),
      );
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${written}. A re-run of setup writes them all again.`,
      );
    });
  }

  test('says the ruleset GitHub holds otherwise stands on GitHub, and how to take it back', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answers.set(`GET ${RULESETS}/1003`, {
      status: 200,
      body: heldDependabot({ bypass_actors: [] }),
    });
    answerActions();
    answerConfiguration();
    const result = await setup();
    assert.equal(
      readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'))?.next,
      'ask the person to look at the ruleset "dependabot: only Dependabot", which now stands on GitHub as GitHub holds it, and to set its enforcement to disabled or delete it in the rulesets of honeyglass until it holds the fields named as setup sends them',
    );
  });

  test('passes a ruleset GitHub holds with its own fields beside the ones sent', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answers.set(`GET ${RULESETS}/1003`, {
      status: 200,
      body: heldDependabot({
        current_user_can_bypass: 'never',
        created_at: '2026-12-11T09:00:00.000+01:00',
        updated_at: '2026-12-11T09:00:00.000+01:00',
        _links: { self: { href: 'https://api.github.com/orgs/honeyglass/rulesets/1003' } },
      }),
    });
    answerActions();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
  });

  test('passes a ruleset GitHub holds with its lists in another order', async () => {
    answers.set(LIST, { status: 200, body: [] });
    const main = heldOf(MAIN_RULESET, 1001);
    answers.set(`GET ${RULESETS}/1001`, {
      status: 200,
      body: {
        ...main,
        rules: [...MAIN_RULESET.rules].reverse(),
        bypass_actors: [...main.bypass_actors].reverse(),
      },
    });
    answerActions();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
  });

  test('refuses a read-back of another ruleset than it wrote', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answers.set(`GET ${RULESETS}/1001`, { status: 200, body: heldOf(TAGS_RULESET, 1002) });
    const result = await setup();
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'bug', step: STEP });
    assert.equal(requests.at(-1)?.key, `GET ${RULESETS}/1001`);
  });

  test('names Dependabot in its ruleset by the id GitHub answers for its app', async () => {
    answers.set(DEPENDABOT, { status: 200, body: { ...DEPENDABOT_APP, id: 4242 } });
    answers.set(LIST, { status: 200, body: [] });
    answerActions();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      z
        .object({ bypass_actors: z.array(z.unknown()) })
        .parse(requests.filter(({ key }) => key === `POST ${RULESETS}`)[2]?.body).bypass_actors,
      [{ actor_id: 4242, actor_type: 'Integration', bypass_mode: 'always' }],
    );
  });

  // Answers to the read of Dependabot's app that name no app GitHub owns under that slug, and the
  // refusal's kind.
  const notDependabot: [string, Answer, string][] = [
    [
      'an app of another owner',
      { status: 200, body: { ...DEPENDABOT_APP, owner: { login: 'someone' } } },
      'bug',
    ],
    [
      'an app of another slug',
      { status: 200, body: { ...DEPENDABOT_APP, slug: 'dependabot-preview' } },
      'bug',
    ],
    ['an app id of 0', { status: 200, body: { ...DEPENDABOT_APP, id: 0 } }, 'bug'],
    [
      'an app id that is no whole number',
      { status: 200, body: { ...DEPENDABOT_APP, id: 1.5 } },
      'bug',
    ],
    ['no app', { status: 404, body: { message: 'Not Found' } }, 'ask'],
  ];
  for (const [name, answer, kind] of notDependabot) {
    test(`refuses ${name} for Dependabot before it writes anything`, async () => {
      answers.set(DEPENDABOT, answer);
      answers.set(LIST, { status: 200, body: [] });
      answerActions();
      answerConfiguration();
      const result = await setup();
      assert.equal(result.status, 2);
      assert.equal(result.stdout, '');
      assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
      assert.equal(stateOf(result.stderr), 'Nothing was written.');
      assert.deepEqual(
        requests.map(({ key }) => key),
        [DEPENDABOT],
      );
    });
  }

  test('replaces a ruleset of the same name and leaves the others', async () => {
    answers.set(LIST, {
      status: 200,
      body: [
        { id: 7, name: 'main: only the person' },
        { id: 8, name: 'something else' },
      ],
    });
    answerActions();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      requests.map(({ key }) => key),
      [
        DEPENDABOT,
        LIST,
        `PUT ${RULESETS}/7`,
        `GET ${RULESETS}/7`,
        `POST ${RULESETS}`,
        `GET ${RULESETS}/1001`,
        ...ACTIONS_REQUESTS,
        CONFIGURATION_LIST,
        `POST ${CONFIGURATIONS}`,
        `GET ${CONFIGURATIONS}/${CREATED}`,
        `PUT ${CONFIGURATIONS}/${CREATED}/defaults`,
        LIST,
        `POST ${RULESETS}`,
        `GET ${RULESETS}/1002`,
      ],
    );
  });

  // The organization's rulesets on one page, 'main: only the person' among them: 99 or fewer leave
  // the list whole, a full page of 100 may hide one of the names on the next page.
  const rulesetPage = (count: number) => [
    { id: 7, name: 'main: only the person' },
    ...Array.from({ length: count - 1 }, (_, index) => ({
      id: 100 + index,
      name: `team ${index}`,
    })),
  ];

  test('replaces and creates its rulesets beside 98 others', async () => {
    answers.set(LIST, { status: 200, body: rulesetPage(99) });
    answerActions();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    const lines = result.stdout.trim().split('\n');
    assert.deepEqual(
      [...lines.slice(0, 2), lines.at(-1)],
      [
        'honeyglass: ruleset "main: only the person" replaced',
        'honeyglass: ruleset "tags: only the person" created',
        DEPENDABOT_LINE,
      ],
    );
    assert.deepEqual(
      requests
        .map(({ key }) => key)
        .filter(key => key.startsWith(`POST ${RULESETS}`) || key.startsWith(`PUT ${RULESETS}`)),
      [`PUT ${RULESETS}/7`, `POST ${RULESETS}`, `POST ${RULESETS}`],
    );
  });

  test('refuses a full page of 100 rulesets before it writes anything', async () => {
    answers.set(LIST, { status: 200, body: rulesetPage(100) });
    answerActions();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.equal(
      reasonOf(result.stderr),
      'GitHub lists 100 rulesets of honeyglass, a full page of 100, so one named "main: only the person" or "tags: only the person" may stand on a later page',
    );
    assert.equal(stateOf(result.stderr), 'Nothing was written.');
    assert.deepEqual(
      requests.map(({ key }) => key),
      [DEPENDABOT, LIST],
    );
  });

  test('refuses two rulesets of a name it writes before it writes anything', async () => {
    answers.set(LIST, {
      status: 200,
      body: [
        { id: 7, name: 'main: only the person' },
        { id: 8, name: 'tags: only the person' },
        { id: 9, name: 'tags: only the person' },
      ],
    });
    answerActions();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.equal(
      reasonOf(result.stderr),
      'GitHub lists 2 rulesets of honeyglass named "tags: only the person", and setup writes a single one of each name',
    );
    assert.equal(stateOf(result.stderr), 'Nothing was written.');
    assert.deepEqual(
      requests.map(({ key }) => key),
      [DEPENDABOT, LIST],
    );
  });

  test('lets the workflow token only read and GitHub Actions open or approve no pull request', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answerActions();
    answerConfiguration();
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
      answerActions(current);
      answerConfiguration();
      const result = await setup();
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(bodyOf(`PUT ${PERMISSIONS}`), expected);
    });
  }

  test('refuses to write Actions permissions it could not read', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answerActions({ allowed_actions: 'all' });
    const result = await setup();
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'bug', step: STEP });
    assert.equal(requests.at(-1)?.key, `GET ${PERMISSIONS}`);
    assert.equal(
      stateOf(result.stderr),
      `Written before the failure: ${RULESETS_CREATED}. A re-run of setup writes them all again.`,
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
        [`POST ${RULESETS}`, { status: 422, body: { message: 'Validation Failed' } }],
      ],
      `POST ${RULESETS}`,
      'Written before the failure: honeyglass: ruleset "main: only the person" replaced. A re-run of setup writes them all again.',
    ],
    [
      // GitHub may refuse Dependabot as a bypass of an organization's ruleset.
      'the Dependabot ruleset',
      [
        [
          LIST,
          {
            status: 200,
            body: [
              { id: 7, name: 'main: only the person' },
              { id: 8, name: 'tags: only the person' },
            ],
          },
        ],
        [`POST ${RULESETS}`, { status: 422, body: { message: 'Validation Failed' } }],
      ],
      `POST ${RULESETS}`,
      `Written before the failure: honeyglass: ruleset "main: only the person" replaced; honeyglass: ruleset "tags: only the person" replaced; honeyglass: workflow token read, pull requests by GitHub Actions off; honeyglass: actions pinned by commit sha required; ${CONFIGURATION_LINES.join('; ')}. A re-run of setup writes them all again.`,
    ],
    [
      'the workflow token',
      [[`PUT ${WORKFLOW}`, { status: 403, body: { message: 'Must have admin rights' } }]],
      `PUT ${WORKFLOW}`,
      `Written before the failure: ${RULESETS_CREATED}. A re-run of setup writes them all again.`,
    ],
    [
      'the sha pinning',
      [[`PUT ${PERMISSIONS}`, { status: 422, body: { message: 'Validation Failed' } }]],
      `PUT ${PERMISSIONS}`,
      `Written before the failure: ${RULESETS_CREATED}; honeyglass: workflow token read, pull requests by GitHub Actions off. A re-run of setup writes them all again.`,
    ],
  ];
  for (const [name, refused, last, state] of stops) {
    test(`stops at ${name} GitHub refuses and names what it wrote before`, async () => {
      answers.set(LIST, { status: 200, body: [] });
      answerActions();
      answerConfiguration();
      for (const [key, answer] of refused) answers.set(key, answer);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.equal(result.stdout, '');
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, last);
      assert.equal(stateOf(result.stderr), state);
    });
  }

  // Answers every request before the configuration, so a case sets only the configuration's.
  const answerEarlier = () => {
    answers.set(LIST, { status: 200, body: [] });
    answerActions();
  };

  test('creates the code security configuration and makes it the default for every new repository', async () => {
    answerEarlier();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n').slice(-3, -1), CONFIGURATION_LINES);
    assert.deepEqual(bodyOf(`POST ${CONFIGURATIONS}`), SENT);
    assert.deepEqual(bodyOf(`PUT ${CONFIGURATIONS}/${CREATED}/defaults`), {
      default_for_new_repos: 'all',
    });
    // GitHub's own configuration, the default until now or not, is neither changed nor attached.
    assert.deepEqual(
      requests.filter(({ key }) => key.includes('/17') || key.includes('/attach')),
      [],
    );
  });

  test('updates the configuration a run created on the next run, and creates no second one', async () => {
    answerEarlier();
    answerConfiguration();
    const first = await setup();
    assert.equal(first.status, 0, first.stderr);
    requests.length = 0;
    answers.set(CONFIGURATION_LIST, { status: 200, body: [RECOMMENDED, listed(CREATED)] });
    answers.set(`PATCH ${CONFIGURATIONS}/${CREATED}`, { status: 200, body: listed(CREATED) });
    const second = await setup();
    assert.equal(second.status, 0, second.stderr);
    assert.deepEqual(second.stdout.trim().split('\n').slice(-3, -1), [
      `honeyglass: code security configuration "${NAME}" updated; ${LEFT_OUT}`,
      `honeyglass: code security configuration "${NAME}" default for new repositories`,
    ]);
    assert.deepEqual(
      requests.map(({ key }) => key).filter(key => key.includes('code-security')),
      [
        CONFIGURATION_LIST,
        `PATCH ${CONFIGURATIONS}/${CREATED}`,
        `GET ${CONFIGURATIONS}/${CREATED}`,
        `PUT ${CONFIGURATIONS}/${CREATED}/defaults`,
      ],
    );
  });

  // The configuration of the name as GitHub lists it, and GitHub's answer to the update.
  const updated: [string, unknown, Answer][] = [
    [
      'with fields changed by hand',
      listed(41, {
        dependabot_security_updates: 'disabled',
        advanced_security: 'enabled',
        secret_scanning: 'enabled',
        enforcement: 'unenforced',
      }),
      { status: 200, body: listed(41) },
    ],
    ['that GitHub answers with 204, as nothing changed', listed(41), NO_CONTENT],
  ];
  for (const [name, configuration, answer] of updated) {
    test(`updates the configuration ${name} with every field and makes it the default`, async () => {
      answerEarlier();
      answerConfiguration([RECOMMENDED, configuration]);
      answers.set(`PATCH ${CONFIGURATIONS}/41`, answer);
      answers.set(`GET ${CONFIGURATIONS}/41`, { status: 200, body: listed(41) });
      answers.set(`PUT ${CONFIGURATIONS}/41/defaults`, {
        status: 200,
        body: { default_for_new_repos: 'all', configuration: listed(41) },
      });
      const result = await setup();
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(bodyOf(`PATCH ${CONFIGURATIONS}/41`), SENT);
      assert.equal(bodyOf(`POST ${CONFIGURATIONS}`), undefined);
      assert.deepEqual(bodyOf(`PUT ${CONFIGURATIONS}/41/defaults`), {
        default_for_new_repos: 'all',
      });
    });
  }

  test('creates its own configuration beside one whose name differs in letter case', async () => {
    answerEarlier();
    answerConfiguration([
      RECOMMENDED,
      listed(42, { name: 'Dependabot: Alerts and Security Updates' }),
    ]);
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(bodyOf(`POST ${CONFIGURATIONS}`), SENT);
    assert.deepEqual(
      requests.filter(({ key }) => key.includes('/42')),
      [],
    );
  });

  // Lists in which no single configuration of the organization's own carries the name.
  const ambiguous: [string, unknown[]][] = [
    ['two configurations of the name', [listed(41), listed(43)]],
    ['a configuration of the name that GitHub owns', [{ ...RECOMMENDED, name: NAME }]],
    [
      'a configuration of the name that the enterprise owns',
      [listed(44, { target_type: 'enterprise' })],
    ],
  ];
  for (const [name, configurations] of ambiguous) {
    test(`refuses ${name} before it writes the configuration`, async () => {
      answerEarlier();
      answerConfiguration(configurations);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.equal(result.stdout, '');
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, CONFIGURATION_LIST);
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}. A re-run of setup writes them all again.`,
      );
    });
  }

  // Each configuration request GitHub refuses, and the state the refusal names.
  const configurationStops: [string, string, Answer, string][] = [
    [
      'the list to a token without the right',
      CONFIGURATION_LIST,
      { status: 403, body: { message: 'Resource not accessible by integration' } },
      EARLIER,
    ],
    [
      'the list on a plan without the feature',
      CONFIGURATION_LIST,
      { status: 404, body: { message: 'Not Found' } },
      EARLIER,
    ],
    [
      'the creation',
      `POST ${CONFIGURATIONS}`,
      { status: 422, body: { message: 'Validation Failed' } },
      EARLIER,
    ],
    [
      'the read-back of the configuration it created',
      `GET ${CONFIGURATIONS}/${CREATED}`,
      { status: 404, body: { message: 'Not Found' } },
      `${EARLIER}; honeyglass: code security configuration "${NAME}" created`,
    ],
    [
      'the default',
      `PUT ${CONFIGURATIONS}/${CREATED}/defaults`,
      { status: 403, body: { message: 'Must have admin rights' } },
      `${EARLIER}; honeyglass: code security configuration "${NAME}" created; ${LEFT_OUT}`,
    ],
  ];
  for (const [name, key, answer, written] of configurationStops) {
    test(`stops when GitHub refuses ${name} and names what it wrote before`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(key, answer);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.equal(result.stdout, '');
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, key);
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${written}. A re-run of setup writes them all again.`,
      );
    });
  }

  test('asks for a later run when GitHub answers 409 to the update of the configuration', async () => {
    answerEarlier();
    answerConfiguration([RECOMMENDED, listed(CREATED)]);
    answers.set(`PATCH ${CONFIGURATIONS}/${CREATED}`, {
      status: 409,
      body: { message: 'Conflict' },
    });
    const result = await setup();
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.deepEqual(refusalOf(result.stderr), { kind: 'retry', step: STEP });
    assert.equal(requests.at(-1)?.key, `PATCH ${CONFIGURATIONS}/${CREATED}`);
    assert.equal(
      stateOf(result.stderr),
      `Written before the failure: ${EARLIER}. A re-run of setup writes them all again.`,
    );
  });

  // Answers of GitHub that do not fit the schema of their request.
  const unfit: [string, string, Answer][] = [
    [
      'a listed configuration without its owner',
      CONFIGURATION_LIST,
      { status: 200, body: [{ id: 41, name: NAME }] },
    ],
    [
      'a listed configuration of an owner GitHub does not name',
      CONFIGURATION_LIST,
      { status: 200, body: [listed(41, { target_type: 'repository' })] },
    ],
    ['a creation without the id', `POST ${CONFIGURATIONS}`, { status: 201, body: { name: NAME } }],
    [
      'a read-back of a configuration GitHub owns',
      `GET ${CONFIGURATIONS}/${CREATED}`,
      { status: 200, body: listed(CREATED, { target_type: 'global' }) },
    ],
    [
      'a read-back of another configuration',
      `GET ${CONFIGURATIONS}/${CREATED}`,
      { status: 200, body: listed(45) },
    ],
    [
      'a default for private repositories only',
      `PUT ${CONFIGURATIONS}/${CREATED}/defaults`,
      {
        status: 200,
        body: { default_for_new_repos: 'private_and_internal', configuration: listed(CREATED) },
      },
    ],
    [
      'a default that names another configuration',
      `PUT ${CONFIGURATIONS}/${CREATED}/defaults`,
      { status: 200, body: { default_for_new_repos: 'all', configuration: RECOMMENDED } },
    ],
  ];
  for (const [name, key, answer] of unfit) {
    test(`refuses ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(key, answer);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'bug', step: STEP });
      assert.equal(requests.at(-1)?.key, key);
    });
  }

  test('sends reachability analysis when GitHub recommended shows it, and names no field', async () => {
    answerEarlier();
    answerConfiguration([{ ...RECOMMENDED, dependabot_reachability: 'not_set' }]);
    answers.set(`GET ${CONFIGURATIONS}/${CREATED}`, {
      status: 200,
      body: listed(CREATED, { dependabot_reachability: 'not_set' }),
    });
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(bodyOf(`POST ${CONFIGURATIONS}`), CONFIGURATION);
    assert.deepEqual(result.stdout.trim().split('\n').slice(-3, -1), [
      `honeyglass: code security configuration "${NAME}" created`,
      `honeyglass: code security configuration "${NAME}" default for new repositories`,
    ]);
  });

  test('reads the fields GitHub returns from GitHub recommended alone, not from other configurations', async () => {
    answerEarlier();
    answerConfiguration([
      RECOMMENDED,
      listed(41, { dependabot_reachability: 'not_set' }),
      {
        ...listed(44, { dependabot_reachability: 'not_set' }),
        name: 'enterprise settings',
        target_type: 'enterprise',
      },
    ]);
    answers.set(`PATCH ${CONFIGURATIONS}/41`, { status: 200, body: listed(41) });
    answers.set(`GET ${CONFIGURATIONS}/41`, { status: 200, body: listed(41) });
    answers.set(`PUT ${CONFIGURATIONS}/41/defaults`, {
      status: 200,
      body: { default_for_new_repos: 'all', configuration: listed(41) },
    });
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(bodyOf(`PATCH ${CONFIGURATIONS}/41`), SENT);
  });

  // Lists from which setup cannot tell which fields GitHub takes: GitHub recommended hides a field
  // GitHub does not document as returned only with access, or GitHub lists no single configuration
  // of target type global. Nothing of the configuration is written, and the next names the way on.
  const DECIDE = (fields: string) =>
    `ask the person to decide in CONFIGURATION of organization/ci/configuration.ts whether setup sends ${fields}, a change of the code and then a re-run of setup; setup wrote no configuration`;
  const CHANGE =
    "ask the person to have setup's code in organization/ci/configuration.ts changed to read the configurations GitHub lists now, as nothing the person sets on GitHub clears this; setup wrote no configuration";
  const unknowable: [string, unknown[], string][] = [
    [
      'GitHub recommended without secret scanning',
      [{ ...RECOMMENDED, secret_scanning: undefined }],
      DECIDE('secret_scanning'),
    ],
    [
      'GitHub recommended without private vulnerability reporting',
      [{ ...RECOMMENDED, private_vulnerability_reporting: undefined }],
      DECIDE('private_vulnerability_reporting'),
    ],
    [
      'GitHub recommended without the enforcement',
      [{ ...RECOMMENDED, enforcement: undefined }],
      DECIDE('enforcement'),
    ],
    [
      'GitHub recommended without security updates',
      [{ ...RECOMMENDED, dependabot_security_updates: undefined }],
      DECIDE('dependabot_security_updates'),
    ],
    ['a list without a configuration of target type global', [], CHANGE],
    [
      'a list with two configurations of target type global',
      [RECOMMENDED, { ...RECOMMENDED, id: 18, name: 'other' }],
      CHANGE,
    ],
  ];
  for (const [name, configurations, next] of unknowable) {
    test(`refuses ${name} before it writes the configuration`, async () => {
      answerEarlier();
      answerConfiguration(configurations);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, CONFIGURATION_LIST);
      assert.equal(readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'))?.next, next);
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}. A re-run of setup writes them all again.`,
      );
    });
  }

  test('names the configurations of target type global when it cannot pick one', async () => {
    answerEarlier();
    answerConfiguration([RECOMMENDED, { ...RECOMMENDED, id: 18, name: 'other' }]);
    const result = await setup();
    assert.equal(
      reasonOf(result.stderr),
      'GitHub lists 2 code security configurations of target type global (17 "GitHub recommended", 18 "other"), and setup reads the fields GitHub returns to the organization from exactly one, GitHub recommended',
    );
  });

  // GitHub's refusals of the configuration's write: a field it does not take, two fields it does not
  // take together, features it takes only disabled, and a token that may read the list but not
  // write.
  const writeRefusals: [string, Answer][] = [
    [
      'features of the configuration not set beside Advanced Security disabled',
      {
        status: 422,
        body: {
          message:
            'Invalid configuration: Code scanning, Code scanning delegated alert dismissal, Dependabot delegated alert dismissal must be disabled when Code Security is disabled, Secret scanning, Secret scanning push protection, Secret scanning delegated bypass, Secret scanning validity checks, Secret scanning extended metadata, Secret scanning non provider patterns, Secret scanning generic secrets, Secret scanning generic secrets push protection, Secret scanning delegated alert dismissal must be disabled when Secret Protection is disabled',
          status: '422',
        },
      },
    ],
    [
      'two fields of the configuration together',
      {
        status: 400,
        body: {
          message:
            'If code_security or secret_protection are specified, then advanced_security should not be.',
          status: '400',
        },
      },
    ],
    [
      'a field of the configuration',
      {
        status: 422,
        body: {
          message: 'Reachability analysis for Dependabot is not available for this organization.',
          status: '422',
        },
      },
    ],
    [
      'the write to a token that may only read',
      { status: 403, body: { message: 'Resource not accessible by integration', status: '403' } },
    ],
  ];
  for (const [name, answer] of writeRefusals) {
    test(`sends GitHub's answer to read when GitHub refuses ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(`POST ${CONFIGURATIONS}`, answer);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, `POST ${CONFIGURATIONS}`);
      assert.equal(
        readRefusal(result.stderr.split('\n').slice(1, -2).join('\n'))?.next,
        "ask the person to read GitHub's answer in the cause: a feature it names is decided in CONFIGURATION of organization/ci/configuration.ts, so a change there and a re-run of setup clear it; a missing right is the token's",
      );
    });
  }

  // The configuration GitHub holds after the write, with a sent field otherwise: the list, the
  // answer to the update (none for a creation), the configuration read back, the field the refusal
  // names and the line of the write.
  const differing: [string, unknown[], Answer | undefined, unknown, string, string][] = [
    [
      'a created configuration without security updates',
      [RECOMMENDED],
      undefined,
      listed(CREATED, { dependabot_security_updates: undefined }),
      'dependabot_security_updates',
      'created',
    ],
    [
      'a created configuration with a feature enabled it leaves not set',
      [RECOMMENDED],
      undefined,
      listed(CREATED, { private_vulnerability_reporting: 'enabled' }),
      'private_vulnerability_reporting',
      'created',
    ],
    [
      'a created configuration with secret scanning enabled',
      [RECOMMENDED],
      undefined,
      listed(CREATED, { secret_scanning: 'enabled' }),
      'secret_scanning',
      'created',
    ],
    [
      'a created configuration with code scanning default setup enabled',
      [RECOMMENDED],
      undefined,
      listed(CREATED, { code_scanning_default_setup: 'enabled' }),
      'code_scanning_default_setup',
      'created',
    ],
    [
      'a created configuration with Advanced Security enabled',
      [RECOMMENDED],
      undefined,
      listed(CREATED, { advanced_security: 'enabled' }),
      'advanced_security',
      'created',
    ],
    [
      'a created configuration without Advanced Security',
      [RECOMMENDED],
      undefined,
      listed(CREATED, { advanced_security: undefined }),
      'advanced_security',
      'created',
    ],
    [
      'a configuration GitHub answers the update with 204 for, holding Secret Protection on',
      [RECOMMENDED, listed(CREATED)],
      NO_CONTENT,
      listed(CREATED, { advanced_security: 'secret_protection' }),
      'advanced_security',
      'updated',
    ],
    [
      'an updated configuration with another enforcement',
      [RECOMMENDED, listed(CREATED)],
      { status: 200, body: listed(CREATED) },
      listed(CREATED, { enforcement: 'unenforced' }),
      'enforcement',
      'updated',
    ],
    [
      'a configuration GitHub answers the update with 204 for, holding another enforcement',
      [RECOMMENDED, listed(CREATED)],
      NO_CONTENT,
      listed(CREATED, { enforcement: 'unenforced' }),
      'enforcement',
      'updated',
    ],
    [
      'a configuration GitHub answers the update with 204 for, holding secret scanning enabled',
      [RECOMMENDED, listed(CREATED)],
      NO_CONTENT,
      listed(CREATED, { secret_scanning: 'enabled' }),
      'secret_scanning',
      'updated',
    ],
  ];
  for (const [name, configurations, update, held, field, action] of differing) {
    test(`does not make ${name} the default and names the field`, async () => {
      answerEarlier();
      answerConfiguration(configurations);
      if (update !== undefined) answers.set(`PATCH ${CONFIGURATIONS}/${CREATED}`, update);
      answers.set(`GET ${CONFIGURATIONS}/${CREATED}`, { status: 200, body: held });
      const result = await setup();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, `GET ${CONFIGURATIONS}/${CREATED}`);
      assert.match(reasonOf(result.stderr) ?? '', new RegExp(`\\b${field}\\b`));
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}; honeyglass: code security configuration "${NAME}" ${action}; ${LEFT_OUT}. A re-run of setup writes them all again.`,
      );
    });
  }

  // How many configurations the list holds, and whether setup goes on: a full page of 100 may hide
  // the configuration of the name on the next page.
  const pages: [number, boolean][] = [
    [99, true],
    [100, false],
    [101, false],
  ];
  for (const [count, goesOn] of pages) {
    test(`${goesOn ? 'goes on' : 'stops'} with a list of ${count} configurations`, async () => {
      answerEarlier();
      answerConfiguration([
        RECOMMENDED,
        ...Array.from({ length: count - 1 }, (_, index) =>
          listed(2000 + index, { name: `team ${index}` }),
        ),
      ]);
      const result = await setup();
      if (goesOn) {
        assert.equal(result.status, 0, result.stderr);
        return;
      }
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, CONFIGURATION_LIST);
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}. A re-run of setup writes them all again.`,
      );
    });
  }

  test('refuses an update GitHub answers with another configuration', async () => {
    answerEarlier();
    answerConfiguration([RECOMMENDED, listed(41)]);
    answers.set(`PATCH ${CONFIGURATIONS}/41`, { status: 200, body: listed(45) });
    const result = await setup();
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'bug', step: STEP });
    assert.equal(requests.at(-1)?.key, `PATCH ${CONFIGURATIONS}/41`);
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
