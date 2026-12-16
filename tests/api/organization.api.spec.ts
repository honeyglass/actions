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

// What the fake answers a request, by method and path, with the headers it names, and every request
// it got. An answer may be a list, given in turn with the last one kept, or computed from the
// request's body.
type Answer = { status: number; body: unknown; headers?: Record<string, string> };
type Request = { key: string; body: unknown };
type Answering = Answer | ((body: unknown) => Answer);
const answers = new Map<string, Answering | Answering[]>();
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

// The request for a configuration's repositories, which the fake answers with none unless a case
// sets them.
const REPOSITORIES = /^GET \/orgs\/honeyglass\/code-security\/configurations\/\d+\/repositories\?/;

// The fake keeps an idle connection open: Node closes one seconds after its answer, and the bin
// may send its next request on that connection before it sees the close.
const server = createServer({ keepAliveTimeout: 0 }, (request, response) => {
  let text = '';
  request.on('data', (chunk: Buffer) => (text += chunk.toString()));
  request.on('end', () => {
    const key = `${request.method} ${request.url}`;
    const body: unknown = text === '' ? undefined : JSON.parse(text);
    requests.push({ key, body });
    const set = answers.get(key);
    const queued = Array.isArray(set) ? (set.length > 1 ? set.shift() : set[0]) : set;
    const given = typeof queued === 'function' ? queued(body) : queued;
    const answer = given ??
      rulesetAnswer(request.method ?? '', request.url ?? '', body) ??
      (REPOSITORIES.test(key) ? { status: 200, body: [] } : undefined) ?? {
        status: 404,
        body: { message: 'Not Found' },
      };
    response.writeHead(answer.status, { 'content-type': 'application/json', ...answer.headers });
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
const PUBLIC_NAME = 'public: dependabot and secret scanning';
const PUBLIC_CREATED = 1326;
const DEFAULTS = `GET ${CONFIGURATIONS}/defaults`;
const PUBLIC_REPOSITORIES = 'GET /orgs/honeyglass/repos?type=public&per_page=100';
const ATTACH = `POST ${CONFIGURATIONS}/${PUBLIC_CREATED}/attach`;
const ATTACHED = `GET ${CONFIGURATIONS}/${PUBLIC_CREATED}/repositories?status=all&per_page=100`;
const FIRST_ATTACH = `POST ${CONFIGURATIONS}/${CREATED}/attach`;
const FIRST_ATTACHED = `GET ${CONFIGURATIONS}/${CREATED}/repositories?status=all&per_page=100`;

// The body setup sends to create the configuration or to update it, every field by its value.
const CONFIGURATION = {
  name: NAME,
  description:
    'Dependabot alerts and security updates for new private and internal repositories; Advanced Security and the features of Code Security and Secret Protection disabled; every other feature as GitHub sets it.',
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

// The public configuration's body: the product fields instead of advanced_security, Code Security
// and its features disabled, Secret Protection enabled with secret scanning, its generic patterns
// and push protection alone.
const PUBLIC_CONFIGURATION = {
  name: PUBLIC_NAME,
  description:
    'Dependabot alerts and security updates, secret scanning with generic patterns, push protection and private vulnerability reporting for public repositories; Code Security and other Secret Protection features disabled; every other feature as GitHub sets it.',
  dependency_graph: 'enabled',
  dependabot_alerts: 'enabled',
  dependabot_security_updates: 'enabled',
  code_security: 'disabled',
  secret_protection: 'enabled',
  dependabot_delegated_alert_dismissal: 'disabled',
  code_scanning_default_setup: 'disabled',
  code_scanning_delegated_alert_dismissal: 'disabled',
  secret_scanning: 'enabled',
  secret_scanning_push_protection: 'enabled',
  secret_scanning_delegated_bypass: 'disabled',
  secret_scanning_validity_checks: 'disabled',
  secret_scanning_non_provider_patterns: 'enabled',
  secret_scanning_generic_secrets: 'disabled',
  secret_scanning_generic_secrets_push_protection: 'disabled',
  secret_scanning_delegated_alert_dismissal: 'disabled',
  secret_scanning_extended_metadata: 'disabled',
  dependency_graph_autosubmit_action: 'not_set',
  dependabot_reachability: 'not_set',
  private_vulnerability_reporting: 'enabled',
  enforcement: 'enforced',
};

// The public body setup sends to this organization, without reachability analysis.
const { dependabot_reachability: _publicReachability, ...PUBLIC_SENT } = PUBLIC_CONFIGURATION;

// What GitHub's answer holds of the public configuration: no product field, as its schema has
// none.
const { code_security: _code, secret_protection: _secret, ...PUBLIC_ANSWERED } = PUBLIC_SENT;

// The six public repositories of the organization, as GitHub lists them.
const PUBLIC_NAMES = ['blog', 'utils', 'actions', 'oriko', 'skills', 'adx'];
const publicRepository = (name: string, at: number) => ({
  id: 500 + at,
  name,
  full_name: `honeyglass/${name}`,
  private: false,
  visibility: 'public',
});
const PUBLICS = PUBLIC_NAMES.map(publicRepository);

// A repository's attachment to a configuration, as GitHub lists it.
const attachment = (repository: unknown, status: string) => ({ status, repository });

// A repository's secret scanning settings as GitHub shows them to an admin.
const security = (scanning = 'enabled', pushProtection = 'enabled', patterns = 'enabled') => ({
  security_and_analysis: {
    dependabot_security_updates: { status: 'enabled' },
    secret_scanning: { status: scanning },
    secret_scanning_non_provider_patterns: { status: patterns },
    secret_scanning_push_protection: { status: pushProtection },
  },
});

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

// The organization's public configuration, as GitHub answers it, with the advanced_security it
// held for it on 2026-12-11, which its docs do not document.
const listedPublic = (id: number, fields: Record<string, unknown> = {}) => ({
  ...PUBLIC_ANSWERED,
  advanced_security: 'secret_protection',
  id,
  target_type: 'organization',
  url: `https://api.github.com${CONFIGURATIONS}/${id}`,
  ...fields,
});

// GitHub's answers to the configurations, their defaults and the attachments, with the
// configurations the organization lists: each creation gets the id of its name, and every public
// repository stands enforced with secret scanning, its generic patterns and push protection enabled.
const answerConfiguration = (configurations: unknown[] = [RECOMMENDED]) => {
  answers.set(CONFIGURATION_LIST, { status: 200, body: configurations });
  answers.set(`POST ${CONFIGURATIONS}`, (body: unknown) =>
    z.object({ name: z.string() }).parse(body).name === PUBLIC_NAME
      ? { status: 201, body: listedPublic(PUBLIC_CREATED) }
      : { status: 201, body: listed(CREATED) },
  );
  answers.set(`GET ${CONFIGURATIONS}/${CREATED}`, { status: 200, body: listed(CREATED) });
  answers.set(`GET ${CONFIGURATIONS}/${PUBLIC_CREATED}`, {
    status: 200,
    body: listedPublic(PUBLIC_CREATED),
  });
  answerDefaults(CREATED, PUBLIC_CREATED);
  answers.set(PUBLIC_REPOSITORIES, { status: 200, body: PUBLICS });
  answers.set(ATTACH, { status: 202, body: null });
  answers.set(ATTACHED, {
    status: 200,
    body: PUBLICS.map(repository => attachment(repository, 'enforced')),
  });
  for (const name of PUBLIC_NAMES)
    answers.set(`GET /repos/honeyglass/${name}`, { status: 200, body: security() });
};

// GitHub's answers to the two defaults, and the defaults it then holds.
const answerDefaults = (first: number, second: number) => {
  answers.set(`PUT ${CONFIGURATIONS}/${first}/defaults`, {
    status: 200,
    body: { default_for_new_repos: 'private_and_internal', configuration: listed(first) },
  });
  answers.set(`PUT ${CONFIGURATIONS}/${second}/defaults`, {
    status: 200,
    body: { default_for_new_repos: 'public', configuration: listedPublic(second) },
  });
  answers.set(DEFAULTS, { status: 200, body: bothDefaults(first, second) });
};

// The defaults GitHub holds once setup set both.
const bothDefaults = (first: number, second: number) => [
  { default_for_new_repos: 'private_and_internal', configuration: listed(first) },
  { default_for_new_repos: 'public', configuration: listedPublic(second) },
];

// The field setup leaves out for this organization, as its line names it.
const LEFT_OUT =
  'setup leaves out dependabot_reachability, which GitHub returns only to an organization with access and does not return to honeyglass';

// The lines of the two configurations' writes, and the lines after them.
const WRITTEN_LINES = [
  `honeyglass: code security configuration "${NAME}" created; ${LEFT_OUT}`,
  `honeyglass: code security configuration "${PUBLIC_NAME}" created; ${LEFT_OUT}`,
];
const CONFIGURATION_LINES = [
  ...WRITTEN_LINES,
  `honeyglass: code security configuration "${NAME}" default for new private and internal repositories`,
  `honeyglass: code security configuration "${PUBLIC_NAME}" default for new public repositories`,
  `honeyglass: code security configuration "${PUBLIC_NAME}" attached to every public repository`,
  'honeyglass: secret scanning, its generic patterns and push protection enabled in blog, utils, actions, oriko, skills, adx',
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
        `POST ${CONFIGURATIONS}`,
        `GET ${CONFIGURATIONS}/${PUBLIC_CREATED}`,
        DEFAULTS,
        `PUT ${CONFIGURATIONS}/${CREATED}/defaults`,
        `PUT ${CONFIGURATIONS}/${PUBLIC_CREATED}/defaults`,
        DEFAULTS,
        PUBLIC_REPOSITORIES,
        FIRST_ATTACHED,
        ATTACHED,
        ATTACH,
        ATTACHED,
        ...PUBLIC_NAMES.map(name => `GET /repos/honeyglass/${name}`),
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

  // GitHub documents 204 for both writes; setup reads neither back, so a 2xx with no body passes
  // as well.
  test('takes the Actions permissions answered 200 with no body', async () => {
    answers.set(LIST, { status: 200, body: [] });
    answerActions();
    answers.set(`PUT ${WORKFLOW}`, { status: 200, body: undefined });
    answers.set(`PUT ${PERMISSIONS}`, { status: 200, body: undefined });
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes('honeyglass: actions pinned by commit sha required'));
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

  test('creates both configurations, makes each the default for its repositories, and attaches the public one', async () => {
    answerEarlier();
    answerConfiguration();
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n').slice(-7, -1), CONFIGURATION_LINES);
    assert.deepEqual(
      requests.filter(({ key }) => key === `POST ${CONFIGURATIONS}`).map(({ body }) => body),
      [SENT, PUBLIC_SENT],
    );
    assert.deepEqual(bodyOf(`PUT ${CONFIGURATIONS}/${CREATED}/defaults`), {
      default_for_new_repos: 'private_and_internal',
    });
    assert.deepEqual(bodyOf(`PUT ${CONFIGURATIONS}/${PUBLIC_CREATED}/defaults`), {
      default_for_new_repos: 'public',
    });
    assert.deepEqual(bodyOf(ATTACH), { scope: 'public' });
    // The defaults are read before the first narrows and the public one is set, and the
    // attachment follows both once GitHub applies neither configuration.
    assert.deepEqual(
      requests
        .map(({ key }) => key)
        .filter(key => key.includes('code-security') || key.includes('/repos')),
      [
        CONFIGURATION_LIST,
        `POST ${CONFIGURATIONS}`,
        `GET ${CONFIGURATIONS}/${CREATED}`,
        `POST ${CONFIGURATIONS}`,
        `GET ${CONFIGURATIONS}/${PUBLIC_CREATED}`,
        DEFAULTS,
        `PUT ${CONFIGURATIONS}/${CREATED}/defaults`,
        `PUT ${CONFIGURATIONS}/${PUBLIC_CREATED}/defaults`,
        DEFAULTS,
        PUBLIC_REPOSITORIES,
        FIRST_ATTACHED,
        ATTACHED,
        ATTACH,
        ATTACHED,
        ...PUBLIC_NAMES.map(name => `GET /repos/honeyglass/${name}`),
      ],
    );
    // GitHub's own configuration is neither changed nor attached.
    assert.deepEqual(
      requests.filter(({ key }) => key.includes('/17')),
      [],
    );
  });

  // The bodies GitHub's 202 to the attachment may carry.
  const accepted: [string, unknown][] = [
    ['no body', undefined],
    ['null', null],
    ['an empty object', {}],
  ];
  for (const [name, body] of accepted) {
    test(`takes the attachment answered with ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(ATTACH, { status: 202, body });
      const result = await setup();
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(result.stdout.trim().split('\n').slice(-7, -1), CONFIGURATION_LINES);
    });
  }

  test('updates the configuration a run created on the next run, and creates no second one', async () => {
    answerEarlier();
    answerConfiguration();
    const first = await setup();
    assert.equal(first.status, 0, first.stderr);
    requests.length = 0;
    answers.set(CONFIGURATION_LIST, {
      status: 200,
      body: [RECOMMENDED, listed(CREATED), listedPublic(PUBLIC_CREATED)],
    });
    answers.set(`PATCH ${CONFIGURATIONS}/${CREATED}`, { status: 200, body: listed(CREATED) });
    answers.set(`PATCH ${CONFIGURATIONS}/${PUBLIC_CREATED}`, {
      status: 200,
      body: listedPublic(PUBLIC_CREATED),
    });
    const second = await setup();
    assert.equal(second.status, 0, second.stderr);
    assert.deepEqual(second.stdout.trim().split('\n').slice(-7, -5), [
      `honeyglass: code security configuration "${NAME}" updated; ${LEFT_OUT}`,
      `honeyglass: code security configuration "${PUBLIC_NAME}" updated; ${LEFT_OUT}`,
    ]);
    assert.deepEqual(bodyOf(`PATCH ${CONFIGURATIONS}/${PUBLIC_CREATED}`), PUBLIC_SENT);
    assert.equal(bodyOf(`POST ${CONFIGURATIONS}`), undefined);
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
      answerDefaults(41, PUBLIC_CREATED);
      const result = await setup();
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(bodyOf(`PATCH ${CONFIGURATIONS}/41`), SENT);
      assert.deepEqual(bodyOf(`PUT ${CONFIGURATIONS}/41/defaults`), {
        default_for_new_repos: 'private_and_internal',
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

  // Each configuration request GitHub refuses, and the state the refusal names; a list is answered
  // in turn.
  const configurationStops: [string, string, Answer | Answer[], string][] = [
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
      'the read-back of the public configuration',
      `GET ${CONFIGURATIONS}/${PUBLIC_CREATED}`,
      { status: 404, body: { message: 'Not Found' } },
      `${EARLIER}; ${WRITTEN_LINES[0]}; honeyglass: code security configuration "${PUBLIC_NAME}" created`,
    ],
    [
      'the read of the defaults before it sets them',
      DEFAULTS,
      { status: 403, body: { message: 'Must have admin rights' } },
      `${EARLIER}; ${WRITTEN_LINES.join('; ')}`,
    ],
    [
      'the list of public repositories',
      PUBLIC_REPOSITORIES,
      { status: 403, body: { message: 'Resource not accessible by integration' } },
      `${EARLIER}; ${CONFIGURATION_LINES.slice(0, 4).join('; ')}`,
    ],
    [
      'the attachment',
      ATTACH,
      { status: 422, body: { message: 'Validation Failed' } },
      `${EARLIER}; ${CONFIGURATION_LINES.slice(0, 4).join('; ')}`,
    ],
    [
      'the list of attachments before the attachment',
      ATTACHED,
      { status: 403, body: { message: 'Resource not accessible by integration' } },
      `${EARLIER}; ${CONFIGURATION_LINES.slice(0, 4).join('; ')}`,
    ],
    [
      'the list of attachments after the attachment',
      ATTACHED,
      [
        { status: 200, body: [] },
        { status: 403, body: { message: 'Resource not accessible by integration' } },
      ],
      `${EARLIER}; ${CONFIGURATION_LINES.slice(0, 5).join('; ')}`,
    ],
    [
      'the read of a public repository',
      'GET /repos/honeyglass/blog',
      { status: 404, body: { message: 'Not Found' } },
      `${EARLIER}; ${CONFIGURATION_LINES.slice(0, 5).join('; ')}`,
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

  test('stops at a refused public configuration with the first written and no default changed', async () => {
    answerEarlier();
    answerConfiguration();
    answers.set(`POST ${CONFIGURATIONS}`, [
      { status: 201, body: listed(CREATED) },
      { status: 400, body: { message: 'Bad Request' } },
    ]);
    const result = await setup();
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.equal(requests.at(-1)?.key, `POST ${CONFIGURATIONS}`);
    assert.equal(
      stateOf(result.stderr),
      `Written before the failure: ${EARLIER}; ${WRITTEN_LINES[0]}. A re-run of setup writes them all again.`,
    );
    assert.equal(
      requests.some(({ key }) => key.endsWith('/defaults')),
      false,
    );
  });

  // GitHub's rate limit answers 403 or 429 with no request left or a time to wait; the plain 403 of
  // a token without the right stays the person's, as the stops above show.
  const limited: [string, Answer, RegExp][] = [
    [
      'a 403 with no request left',
      {
        status: 403,
        body: { message: 'API rate limit exceeded' },
        headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1797000000' },
      },
      /re-run the job after 2026-12-11T14:40:00\.000Z/,
    ],
    [
      'a 429 with a time to wait',
      { status: 429, body: { message: 'secondary rate limit' }, headers: { 'retry-after': '60' } },
      /re-run the job in 60 seconds/,
    ],
  ];
  for (const [name, answer, next] of limited) {
    test(`asks for a later run when GitHub's rate limit answers the list with ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(CONFIGURATION_LIST, answer);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'retry', step: STEP });
      assert.match(reasonOf(result.stderr) ?? '', /, as its limit of requests is used up$/);
      assert.match(result.stderr, next);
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
      'a read-back of a configuration with no body',
      `GET ${CONFIGURATIONS}/${CREATED}`,
      { status: 200, body: undefined },
    ],
    [
      'defaults before setup sets them with a visibility GitHub does not document',
      DEFAULTS,
      {
        status: 200,
        body: [{ default_for_new_repos: 'internal', configuration: listed(CREATED) }],
      },
    ],
    [
      'a list of public repositories with a private one',
      PUBLIC_REPOSITORIES,
      { status: 200, body: [...PUBLICS, { ...publicRepository('drafts', 6), private: true }] },
    ],
    [
      'a public repository whose name could leave the path',
      PUBLIC_REPOSITORIES,
      { status: 200, body: [publicRepository('../members', 0)] },
    ],
    [
      'a public repository whose name is dots alone',
      PUBLIC_REPOSITORIES,
      { status: 200, body: [publicRepository('..', 0)] },
    ],
    [
      'an attachment without its repository',
      ATTACHED,
      { status: 200, body: [{ status: 'enforced' }] },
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
    answers.set(`GET ${CONFIGURATIONS}/${PUBLIC_CREATED}`, {
      status: 200,
      body: listedPublic(PUBLIC_CREATED, { dependabot_reachability: 'not_set' }),
    });
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      requests.filter(({ key }) => key === `POST ${CONFIGURATIONS}`).map(({ body }) => body),
      [CONFIGURATION, PUBLIC_CONFIGURATION],
    );
    assert.deepEqual(result.stdout.trim().split('\n').slice(-7, -5), [
      `honeyglass: code security configuration "${NAME}" created`,
      `honeyglass: code security configuration "${PUBLIC_NAME}" created`,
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
    answerDefaults(41, PUBLIC_CREATED);
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(bodyOf(`PATCH ${CONFIGURATIONS}/41`), SENT);
  });

  // Lists from which setup cannot tell which fields GitHub takes: GitHub recommended hides a field
  // GitHub does not document as returned only with access, or GitHub lists no single configuration
  // of target type global. Nothing of the configuration is written, and the next names the way on.
  const DECIDE = (fields: string) =>
    `ask the person to decide in CONFIGURATION or PUBLIC_CONFIGURATION of organization/ci/configuration.ts whether setup sends ${fields}, a change of the code and then a re-run of setup; setup wrote no configuration`;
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
        "ask the person to read GitHub's answer in the cause: a feature it names is decided in CONFIGURATION or PUBLIC_CONFIGURATION of organization/ci/configuration.ts, so a change there and a re-run of setup clear it; a missing right is the token's",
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

  // The public configuration as GitHub holds it after the write, other than sent: the field the
  // refusal names.
  const publicOtherwise: [string, unknown, string][] = [
    [
      'secret scanning disabled',
      listedPublic(PUBLIC_CREATED, { secret_scanning: 'disabled' }),
      'secret_scanning',
    ],
    [
      'push protection disabled',
      listedPublic(PUBLIC_CREATED, { secret_scanning_push_protection: 'disabled' }),
      'secret_scanning_push_protection',
    ],
    [
      'no secret scanning',
      listedPublic(PUBLIC_CREATED, { secret_scanning: undefined }),
      'secret_scanning',
    ],
    [
      'private vulnerability reporting not set',
      listedPublic(PUBLIC_CREATED, { private_vulnerability_reporting: 'not_set' }),
      'private_vulnerability_reporting',
    ],
  ];
  for (const [name, held, field] of publicOtherwise) {
    test(`makes no default when GitHub holds the public configuration with ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(`GET ${CONFIGURATIONS}/${PUBLIC_CREATED}`, { status: 200, body: held });
      const result = await setup();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, `GET ${CONFIGURATIONS}/${PUBLIC_CREATED}`);
      assert.match(reasonOf(result.stderr) ?? '', new RegExp(`"${PUBLIC_NAME}" with ${field} `));
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}; ${WRITTEN_LINES.join('; ')}. A re-run of setup writes them all again.`,
      );
    });
  }

  // The defaults as an earlier run left them: the first configuration for every new repository.
  const FIRST_FOR_ALL = { default_for_new_repos: 'all', configuration: listed(CREATED) };
  const FIRST_DEFAULT = `PUT ${CONFIGURATIONS}/${CREATED}/defaults`;
  const PUBLIC_DEFAULT = `PUT ${CONFIGURATIONS}/${PUBLIC_CREATED}/defaults`;
  const FIRST_FOR_PRIVATE = { status: 200, body: bothDefaults(CREATED, PUBLIC_CREATED)[0] };
  const FIRST_BACK = { status: 200, body: FIRST_FOR_ALL };
  const NOT_SUPPORTED = {
    status: 422,
    body: {
      message:
        'Validation failed because a public default is not supported in the current environment.',
    },
  };

  test('reads the defaults before it sets them, and sets none back once both read back', async () => {
    answerEarlier();
    answerConfiguration();
    answers.set(DEFAULTS, [
      { status: 200, body: [FIRST_FOR_ALL] },
      { status: 200, body: bothDefaults(CREATED, PUBLIC_CREATED) },
    ]);
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      requests.map(({ key }) => key).filter(key => key.includes('defaults')),
      [DEFAULTS, FIRST_DEFAULT, PUBLIC_DEFAULT, DEFAULTS],
    );
  });

  // A refusal from the first default on, the answers that lead to it after the defaults read
  // before (the first for every new repository), its kind, and how many configuration lines it
  // names as written. GitHub then holds the first for every new repository again.
  const narrowed: [string, Record<string, Answer | Answer[]>, string, number][] = [
    [
      'the first default',
      {
        [FIRST_DEFAULT]: [{ status: 403, body: { message: 'Must have admin rights' } }, FIRST_BACK],
      },
      'ask',
      2,
    ],
    ['the first default answered for every repository', { [FIRST_DEFAULT]: FIRST_BACK }, 'bug', 2],
    [
      'the first default answered with another configuration',
      {
        [FIRST_DEFAULT]: [
          {
            status: 200,
            body: { default_for_new_repos: 'private_and_internal', configuration: RECOMMENDED },
          },
          FIRST_BACK,
        ],
      },
      'bug',
      2,
    ],
    [
      'the public default as not supported',
      { [FIRST_DEFAULT]: [FIRST_FOR_PRIVATE, FIRST_BACK], [PUBLIC_DEFAULT]: NOT_SUPPORTED },
      'ask',
      3,
    ],
    [
      'the public default answered for every repository',
      {
        [FIRST_DEFAULT]: [FIRST_FOR_PRIVATE, FIRST_BACK],
        [PUBLIC_DEFAULT]: {
          status: 200,
          body: { default_for_new_repos: 'all', configuration: listedPublic(PUBLIC_CREATED) },
        },
      },
      'bug',
      3,
    ],
    [
      'the read of both defaults',
      {
        [FIRST_DEFAULT]: [FIRST_FOR_PRIVATE, FIRST_BACK],
        [DEFAULTS]: [
          { status: 200, body: [FIRST_FOR_ALL] },
          { status: 403, body: { message: 'Must have admin rights' } },
          { status: 200, body: [FIRST_FOR_ALL] },
        ],
      },
      'ask',
      4,
    ],
    [
      'both defaults read back with the first still for every repository',
      {
        [FIRST_DEFAULT]: [FIRST_FOR_PRIVATE, FIRST_BACK],
        [DEFAULTS]: [
          { status: 200, body: [FIRST_FOR_ALL] },
          {
            status: 200,
            body: [FIRST_FOR_ALL, bothDefaults(CREATED, PUBLIC_CREATED)[1]],
          },
          { status: 200, body: [FIRST_FOR_ALL] },
        ],
      },
      'ask',
      4,
    ],
    [
      'both defaults read back with a third beside them',
      {
        [FIRST_DEFAULT]: [FIRST_FOR_PRIVATE, FIRST_BACK],
        [DEFAULTS]: [
          { status: 200, body: [FIRST_FOR_ALL] },
          {
            status: 200,
            body: [
              ...bothDefaults(CREATED, PUBLIC_CREATED),
              { default_for_new_repos: 'public', configuration: RECOMMENDED },
            ],
          },
          { status: 200, body: [FIRST_FOR_ALL] },
        ],
      },
      'ask',
      4,
    ],
    [
      'both defaults read back without the public one',
      {
        [FIRST_DEFAULT]: [FIRST_FOR_PRIVATE, FIRST_BACK],
        [DEFAULTS]: [
          { status: 200, body: [FIRST_FOR_ALL] },
          { status: 200, body: [bothDefaults(CREATED, PUBLIC_CREATED)[0]] },
          { status: 200, body: [FIRST_FOR_ALL] },
        ],
      },
      'ask',
      4,
    ],
  ];
  for (const [name, set, kind, count] of narrowed) {
    test(`makes the first the default for every repository again when setup stops at ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(DEFAULTS, [{ status: 200, body: [FIRST_FOR_ALL] }]);
      for (const [key, answer] of Object.entries(set)) answers.set(key, answer);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.equal(result.stdout, '');
      assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
      assert.deepEqual(
        requests.slice(-2).map(({ key, body }) => [key, body]),
        [
          [FIRST_DEFAULT, { default_for_new_repos: 'all' }],
          [DEFAULTS, undefined],
        ],
      );
      assert.equal(requests.filter(({ key }) => key === ATTACH).length, 0);
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}; ${CONFIGURATION_LINES.slice(0, count).join('; ')}. Setup made "${NAME}" the default for every new repository again, as it found it. GitHub holds the defaults for new repositories as ["all 1325"].`,
      );
    });
  }

  test('says a new public repository gets no configuration when GitHub refuses the first back', async () => {
    answerEarlier();
    answerConfiguration();
    answers.set(DEFAULTS, [
      { status: 200, body: [FIRST_FOR_ALL] },
      { status: 200, body: [bothDefaults(CREATED, PUBLIC_CREATED)[0]] },
    ]);
    answers.set(FIRST_DEFAULT, [
      FIRST_FOR_PRIVATE,
      { status: 403, body: { message: 'Must have admin rights' } },
    ]);
    answers.set(PUBLIC_DEFAULT, NOT_SUPPORTED);
    const result = await setup();
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.equal(
      stateOf(result.stderr),
      `Written before the failure: ${EARLIER}; ${CONFIGURATION_LINES.slice(0, 3).join('; ')}. GitHub refused to make "${NAME}" the default for every new repository again, as setup found it. GitHub holds the defaults for new repositories as ["private_and_internal 1325"], so a new public repository gets no configuration.`,
    );
  });

  test('names the defaults alone when GitHub then holds one for new public repositories', async () => {
    answerEarlier();
    answerConfiguration();
    answers.set(DEFAULTS, [
      { status: 200, body: [FIRST_FOR_ALL] },
      {
        status: 200,
        body: [
          ...bothDefaults(CREATED, PUBLIC_CREATED),
          { default_for_new_repos: 'public', configuration: RECOMMENDED },
        ],
      },
      { status: 200, body: bothDefaults(CREATED, PUBLIC_CREATED) },
    ]);
    answers.set(FIRST_DEFAULT, [
      FIRST_FOR_PRIVATE,
      { status: 403, body: { message: 'Must have admin rights' } },
    ]);
    const result = await setup();
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.equal(
      stateOf(result.stderr),
      `Written before the failure: ${EARLIER}; ${CONFIGURATION_LINES.slice(0, 4).join('; ')}. GitHub refused to make "${NAME}" the default for every new repository again, as setup found it. GitHub holds the defaults for new repositories as ["private_and_internal 1325", "public 1326"].`,
    );
  });

  // Defaults before setup that give a new public repository no configuration: none at all, or the
  // first for private and internal repositories alone.
  const uncovered: [string, unknown[]][] = [
    ['no default', []],
    ['the first for private and internal repositories', [bothDefaults(CREATED, PUBLIC_CREATED)[0]]],
  ];
  for (const [name, found] of uncovered) {
    test(`sets nothing back, and says so, when the defaults held ${name} before setup`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(DEFAULTS, [
        { status: 200, body: found },
        { status: 200, body: [bothDefaults(CREATED, PUBLIC_CREATED)[0]] },
      ]);
      answers.set(PUBLIC_DEFAULT, NOT_SUPPORTED);
      const result = await setup();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.filter(({ key }) => key === FIRST_DEFAULT).length, 1);
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}; ${CONFIGURATION_LINES.slice(0, 3).join('; ')}. GitHub holds the defaults for new repositories as ["private_and_internal 1325"], so a new public repository gets no configuration, as before setup.`,
      );
    });
  }

  test('says so when it cannot read the defaults after a refused one', async () => {
    answerEarlier();
    answerConfiguration();
    answers.set(DEFAULTS, [
      { status: 200, body: [FIRST_FOR_ALL] },
      { status: 403, body: { message: 'Must have admin rights' } },
    ]);
    answers.set(FIRST_DEFAULT, [FIRST_FOR_PRIVATE, FIRST_BACK]);
    answers.set(PUBLIC_DEFAULT, NOT_SUPPORTED);
    const result = await setup();
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
    assert.equal(
      stateOf(result.stderr),
      `Written before the failure: ${EARLIER}; ${CONFIGURATION_LINES.slice(0, 3).join('; ')}. Setup made "${NAME}" the default for every new repository again, as it found it. Setup could not read the defaults GitHub holds after it; Settings → Advanced Security → Configurations shows them.`,
    );
  });

  // The options that make each wait short.
  const SHORT = ['--interval-ms', '10', '--timeout-ms', '200'];

  // Every public repository as GitHub lists it under the public configuration, with one status.
  const publicsWith = (status: string) => PUBLICS.map(repository => attachment(repository, status));

  // A repository of the organization that is no longer public.
  const DRAFTS = { ...publicRepository('drafts', 6), private: true, visibility: 'private' };

  // The keys of the requests from the first of `from` to the first of `to` after it.
  const keysBetween = (from: string, to: string) => {
    const keys = requests.map(({ key }) => key);
    const start = keys.indexOf(from);
    return keys.slice(start, keys.indexOf(to, start) + 1);
  };

  test('sends the requests of a run against the settings GitHub holds today, in order', async () => {
    answerEarlier();
    // The first configuration with no repository and the default for every new one, no public
    // configuration yet; its description changed, so GitHub answers the update with a body.
    answerConfiguration([RECOMMENDED, listed(CREATED)]);
    answers.set(`PATCH ${CONFIGURATIONS}/${CREATED}`, { status: 200, body: listed(CREATED) });
    answers.set(DEFAULTS, [
      { status: 200, body: [FIRST_FOR_ALL] },
      { status: 200, body: bothDefaults(CREATED, PUBLIC_CREATED) },
    ]);
    answers.set(ATTACHED, [
      { status: 200, body: [] },
      { status: 200, body: publicsWith('enforced') },
    ]);
    const result = await setup();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      requests
        .map(({ key }) => key)
        .filter(key => key.includes('code-security') || key.includes('/repos')),
      [
        CONFIGURATION_LIST,
        FIRST_ATTACHED,
        `PATCH ${CONFIGURATIONS}/${CREATED}`,
        `GET ${CONFIGURATIONS}/${CREATED}`,
        FIRST_ATTACHED,
        `POST ${CONFIGURATIONS}`,
        `GET ${CONFIGURATIONS}/${PUBLIC_CREATED}`,
        DEFAULTS,
        FIRST_DEFAULT,
        PUBLIC_DEFAULT,
        DEFAULTS,
        PUBLIC_REPOSITORIES,
        FIRST_ATTACHED,
        ATTACHED,
        ATTACH,
        ATTACHED,
        ...PUBLIC_NAMES.map(name => `GET /repos/honeyglass/${name}`),
      ],
    );
  });

  test('waits for the work of an earlier run before its first update', async () => {
    answerEarlier();
    answerConfiguration([RECOMMENDED, listed(CREATED), listedPublic(PUBLIC_CREATED)]);
    answers.set(`PATCH ${CONFIGURATIONS}/${CREATED}`, NO_CONTENT);
    answers.set(`PATCH ${CONFIGURATIONS}/${PUBLIC_CREATED}`, NO_CONTENT);
    answers.set(ATTACHED, [
      { status: 200, body: publicsWith('attaching') },
      { status: 200, body: publicsWith('enforced') },
    ]);
    const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(keysBetween(CONFIGURATION_LIST, `PATCH ${CONFIGURATIONS}/${CREATED}`), [
      CONFIGURATION_LIST,
      FIRST_ATTACHED,
      ATTACHED,
      FIRST_ATTACHED,
      ATTACHED,
      `PATCH ${CONFIGURATIONS}/${CREATED}`,
    ]);
  });

  // An update GitHub answers with the changed configuration, which GitHub then applies to its
  // repositories: the configuration's id, the list that shows the work, and its repositories
  // before and during the work.
  const changes: [string, number, string, unknown[], unknown[]][] = [
    [
      'the first configuration',
      CREATED,
      FIRST_ATTACHED,
      [attachment(DRAFTS, 'enforced')],
      [attachment(DRAFTS, 'updating')],
    ],
    [
      'the public configuration',
      PUBLIC_CREATED,
      ATTACHED,
      publicsWith('enforced'),
      publicsWith('updating'),
    ],
  ];
  for (const [name, id, key, before, during] of changes) {
    test(`waits after an update that changed ${name} before its next write`, async () => {
      answerEarlier();
      answerConfiguration([RECOMMENDED, listed(CREATED), listedPublic(PUBLIC_CREATED)]);
      answers.set(`PATCH ${CONFIGURATIONS}/${CREATED}`, NO_CONTENT);
      answers.set(`PATCH ${CONFIGURATIONS}/${PUBLIC_CREATED}`, NO_CONTENT);
      answers.set(`PATCH ${CONFIGURATIONS}/${id}`, {
        status: 200,
        body: id === CREATED ? listed(CREATED) : listedPublic(PUBLIC_CREATED),
      });
      answers.set(key, [
        { status: 200, body: before },
        { status: 200, body: during },
        { status: 200, body: before },
      ]);
      const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
      assert.equal(result.status, 0, result.stderr);
      // An update GitHub answers with 204 changed nothing, so the next request follows its
      // read-back.
      const waited = [FIRST_ATTACHED, ATTACHED, FIRST_ATTACHED, ATTACHED];
      assert.deepEqual(keysBetween(`PATCH ${CONFIGURATIONS}/${CREATED}`, DEFAULTS), [
        `PATCH ${CONFIGURATIONS}/${CREATED}`,
        `GET ${CONFIGURATIONS}/${CREATED}`,
        ...(id === CREATED ? waited : []),
        `PATCH ${CONFIGURATIONS}/${PUBLIC_CREATED}`,
        `GET ${CONFIGURATIONS}/${PUBLIC_CREATED}`,
        ...(id === PUBLIC_CREATED ? waited : []),
        DEFAULTS,
      ]);
    });
  }

  // A configuration GitHub still applies before the attachment: the request that lists it, its
  // repositories then, and once GitHub finished.
  const applying: [string, string, unknown[], unknown[]][] = [
    [
      'the public configuration attaching',
      ATTACHED,
      publicsWith('attaching'),
      publicsWith('enforced'),
    ],
    [
      'the first configuration updating',
      FIRST_ATTACHED,
      [attachment(DRAFTS, 'updating')],
      [attachment(DRAFTS, 'enforced')],
    ],
  ];
  for (const [name, key, before, finished] of applying) {
    test(`attaches nothing while GitHub applies ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(key, [
        { status: 200, body: before },
        { status: 200, body: finished },
      ]);
      const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(keysBetween(PUBLIC_REPOSITORIES, ATTACH), [
        PUBLIC_REPOSITORIES,
        FIRST_ATTACHED,
        ATTACHED,
        FIRST_ATTACHED,
        ATTACHED,
        ATTACH,
      ]);
    });
  }

  test('stops, and attaches nothing, when GitHub still applies a configuration at the time limit', async () => {
    answerEarlier();
    answerConfiguration();
    answers.set(ATTACHED, { status: 200, body: publicsWith('attaching') });
    const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'retry', step: STEP });
    assert.equal(requests.filter(({ key }) => key === ATTACH).length, 0);
    assert.equal(
      stateOf(result.stderr),
      `Written before the failure: ${EARLIER}; ${CONFIGURATION_LINES.slice(0, 4).join('; ')}. A re-run of setup writes them all again.`,
    );
  });

  test('waits while GitHub applies the public configuration, then goes on', async () => {
    answerEarlier();
    answerConfiguration();
    // Before the attachment the configuration holds no repository; after it GitHub lists none
    // yet, then each attaching, then each attached, then each enforced.
    answers.set(ATTACHED, [
      { status: 200, body: [] },
      { status: 200, body: [] },
      { status: 200, body: publicsWith('attaching') },
      { status: 200, body: publicsWith('attached') },
      { status: 200, body: publicsWith('enforced') },
    ]);
    const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(requests.filter(({ key }) => key === ATTACHED).length, 5);
    assert.deepEqual(result.stdout.trim().split('\n').slice(-7, -1), CONFIGURATION_LINES);
  });

  test('waits 5 s between two looks unless given', async () => {
    answerEarlier();
    answerConfiguration();
    answers.set(ATTACHED, [
      { status: 200, body: [] },
      { status: 200, body: publicsWith('attaching') },
      { status: 200, body: publicsWith('enforced') },
    ]);
    const start = Date.now();
    const result = await run(['setup', 'honeyglass', '1234567', '--timeout-ms', '5500']);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(Date.now() - start >= 5000);
  });

  test('gives up after 300 s unless given', async () => {
    answerEarlier();
    answerConfiguration();
    answers.set(ATTACHED, [
      { status: 200, body: [] },
      { status: 200, body: publicsWith('attaching') },
    ]);
    const result = await run(['setup', 'honeyglass', '1234567', '--interval-ms', '300001']);
    assert.equal(result.status, 2);
    assert.deepEqual(refusalOf(result.stderr), { kind: 'retry', step: STEP });
    assert.match(reasonOf(result.stderr) ?? '', /^after 300 s, /);
  });

  // Attachments in a state other than applied or applying, and the status the refusal names.
  const wrongStates: [string, string][] = [
    ['failed', 'failed'],
    ['detached', 'detached'],
    ['removed', 'removed'],
  ];
  for (const [name, status] of wrongStates) {
    test(`refuses a public repository whose attachment is ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(ATTACHED, {
        status: 200,
        body: PUBLICS.map((repository, at) =>
          attachment(repository, at === 1 ? status : 'enforced'),
        ),
      });
      const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, ATTACHED);
      assert.match(
        reasonOf(result.stderr) ?? '',
        new RegExp(`utils with "${PUBLIC_NAME}" ${status}`),
      );
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}; ${CONFIGURATION_LINES.slice(0, 5).join('; ')}. A re-run of setup writes them all again.`,
      );
    });
  }

  // Attachments after the attachment when the time runs out: GitHub still applying them is a
  // later run's to finish, a repository GitHub never listed the person's to look at; the kind and
  // the reason.
  const late: [string, unknown[], string, string][] = [
    [
      'still attaching',
      publicsWith('attaching'),
      'retry',
      'after 0.2 s, GitHub was still applying the configurations to blog (attaching), utils (attaching), actions (attaching), oriko (attaching), skills (attaching), adx (attaching)',
    ],
    [
      'not listed',
      PUBLICS.slice(1).map(repository => attachment(repository, 'enforced')),
      'ask',
      'after 0.2 s, GitHub did not list blog under the configuration setup attached',
    ],
    [
      'not listed beside one still attaching',
      PUBLICS.slice(1).map((repository, at) =>
        attachment(repository, at === 0 ? 'attaching' : 'enforced'),
      ),
      'ask',
      'after 0.2 s, GitHub was still applying the configurations to utils (attaching), and GitHub did not list blog under the configuration setup attached',
    ],
    [
      'attached without enforcement',
      PUBLICS.map((repository, at) => attachment(repository, at === 1 ? 'attached' : 'enforced')),
      'ask',
      'after 0.2 s, GitHub applied the configuration to utils without enforcing it',
    ],
    [
      'attached without enforcement beside one still updating and one not listed',
      PUBLICS.slice(1).map((repository, at) =>
        attachment(repository, ['updating', 'attached'][at] ?? 'enforced'),
      ),
      'ask',
      'after 0.2 s, GitHub was still applying the configurations to utils (updating), and GitHub applied the configuration to actions without enforcing it, and GitHub did not list blog under the configuration setup attached',
    ],
  ];
  for (const [name, holding, kind, reason] of late) {
    test(`stops when a public repository is ${name} at the time limit, kind ${kind}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(ATTACHED, [
        { status: 200, body: [] },
        { status: 200, body: holding },
      ]);
      const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
      assert.equal(reasonOf(result.stderr), reason);
      assert.equal(requests.at(-1)?.key, ATTACHED);
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}; ${CONFIGURATION_LINES.slice(0, 5).join('; ')}. A re-run of setup writes them all again.`,
      );
    });
  }

  // A repository that is not public but holds the public configuration, and its status there: a
  // private one and an internal one, each given the first configuration back.
  const notPublic: [string, Record<string, unknown>, string][] = [
    ['a private repository', DRAFTS, 'enforced'],
    [
      'an internal repository',
      { ...publicRepository('notes', 7), private: true, visibility: 'internal' },
      'enforced',
    ],
    ['a private repository attached unenforced', DRAFTS, 'attached'],
    ['a private repository whose settings were changed', DRAFTS, 'removed'],
    ['a private repository whose attachment failed', DRAFTS, 'failed'],
  ];
  for (const [name, repository, status] of notPublic) {
    test(`gives the first configuration back to ${name} that holds the public one`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(ATTACHED, {
        status: 200,
        body: [...publicsWith('enforced'), attachment(repository, status)],
      });
      answers.set(FIRST_ATTACH, { status: 202, body: null });
      answers.set(FIRST_ATTACHED, [
        { status: 200, body: [] },
        { status: 200, body: [attachment(repository, 'attaching')] },
        { status: 200, body: [attachment(repository, 'enforced')] },
      ]);
      const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(bodyOf(FIRST_ATTACH), {
        scope: 'selected',
        selected_repository_ids: [z.object({ id: z.number() }).parse(repository).id],
      });
      // Given back once, and the public configuration attached once GitHub applies neither.
      assert.deepEqual(keysBetween(FIRST_ATTACH, ATTACH), [
        FIRST_ATTACH,
        FIRST_ATTACHED,
        ATTACHED,
        FIRST_ATTACHED,
        ATTACHED,
        ATTACH,
      ]);
      assert.equal(requests.filter(({ key }) => key === FIRST_ATTACH).length, 1);
      assert.ok(
        result.stdout.includes(
          `honeyglass: code security configuration "${NAME}" attached to ${z.object({ name: z.string() }).parse(repository).name}, which is not public`,
        ),
      );
    });
  }

  test('leaves a repository no longer public that the public configuration lists as detached', async () => {
    answerEarlier();
    answerConfiguration();
    answers.set(ATTACHED, {
      status: 200,
      body: [...publicsWith('enforced'), attachment(DRAFTS, 'detached')],
    });
    const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(requests.filter(({ key }) => key === FIRST_ATTACH).length, 0);
  });

  // Statuses of a repository no longer public under the public configuration that say neither that
  // it holds a configuration nor that it is detached.
  const undecided: [string, string][] = [
    ['removed by an enterprise', 'removed_by_enterprise'],
    ['enforced by an enterprise', 'enterprise_enforced'],
    ['of a status GitHub does not document', 'archived'],
  ];
  for (const [name, status] of undecided) {
    test(`attaches nothing when a repository no longer public holds the public configuration ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(ATTACHED, {
        status: 200,
        body: [...publicsWith('enforced'), attachment(DRAFTS, status)],
      });
      const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, ATTACHED);
      assert.equal(requests.filter(({ key }) => key.endsWith('/attach')).length, 0);
      assert.match(reasonOf(result.stderr) ?? '', new RegExp(`drafts \\(${status}\\)`));
      assert.equal(
        stateOf(result.stderr),
        `Written before the failure: ${EARLIER}; ${CONFIGURATION_LINES.slice(0, 4).join('; ')}. A re-run of setup writes them all again.`,
      );
    });
  }

  // How the repository given the first configuration back ends in it, and the reason.
  // Its status under the public configuration comes first: a repository whose public attachment
  // failed may fail in the first on the same conflict.
  const movedEnds: [string, string, unknown[], string][] = [
    [
      'failed',
      'enforced',
      [attachment(DRAFTS, 'failed')],
      `GitHub reports drafts with "${NAME}" failed, not enforced`,
    ],
    [
      'failed, as its public attachment did',
      'failed',
      [attachment(DRAFTS, 'failed')],
      `GitHub reports drafts with "${NAME}" failed, not enforced`,
    ],
    [
      'never listed',
      'enforced',
      [],
      'after 0.2 s, GitHub did not list drafts under the configuration setup attached',
    ],
    [
      'attached without enforcement until the time limit',
      'enforced',
      [attachment(DRAFTS, 'attached')],
      'after 0.2 s, GitHub applied the configuration to drafts without enforcing it',
    ],
  ];
  for (const [name, status, firsts, reason] of movedEnds) {
    test(`stops when the repository given the first configuration back is ${name} there`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(ATTACHED, {
        status: 200,
        body: [...publicsWith('enforced'), attachment(DRAFTS, status)],
      });
      answers.set(FIRST_ATTACH, { status: 202, body: null });
      answers.set(FIRST_ATTACHED, [
        { status: 200, body: [] },
        { status: 200, body: firsts },
      ]);
      const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(reasonOf(result.stderr), reason);
    });
  }

  // Each attachment GitHub refuses, with a repository to give back, and the refusal's kind: a
  // conflict is GitHub's work still in progress.
  const attachStops: [string, string, Answer, string][] = [
    [
      'the public attachment with a conflict',
      ATTACH,
      { status: 409, body: { message: 'Conflict' } },
      'retry',
    ],
    [
      'the first configuration given back with a conflict',
      FIRST_ATTACH,
      { status: 409, body: { message: 'Conflict' } },
      'retry',
    ],
    [
      'the first configuration given back',
      FIRST_ATTACH,
      { status: 422, body: { message: 'Validation Failed' } },
      'ask',
    ],
  ];
  for (const [name, key, answer, kind] of attachStops) {
    test(`stops when GitHub refuses ${name}, kind ${kind}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(ATTACHED, {
        status: 200,
        body: [...publicsWith('enforced'), attachment(DRAFTS, 'enforced')],
      });
      answers.set(FIRST_ATTACH, { status: 202, body: null });
      answers.set(key, answer);
      const result = await run(['setup', 'honeyglass', '1234567', ...SHORT]);
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind, step: STEP });
      assert.equal(requests.at(-1)?.key, key);
    });
  }

  // A public repository whose own settings do not show all three features enabled.
  const off: [string, unknown, string][] = [
    ['secret scanning disabled', security('disabled'), 'secret_scanning disabled'],
    [
      'push protection disabled',
      security('enabled', 'disabled'),
      'secret_scanning_push_protection disabled',
    ],
    [
      'generic patterns disabled',
      security('enabled', 'enabled', 'disabled'),
      'secret_scanning_non_provider_patterns disabled',
    ],
    ['no settings shown', {}, 'secret_scanning left out'],
  ];
  for (const [name, settings, named] of off) {
    test(`refuses a public repository with ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set('GET /repos/honeyglass/oriko', { status: 200, body: settings });
      const result = await setup();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, 'GET /repos/honeyglass/oriko');
      assert.match(reasonOf(result.stderr) ?? '', new RegExp(`oriko shows ${named}`));
    });
  }

  // Lists setup reads whole: a full page of 100 may hide more on the next page.
  const fullLists: [string, string, unknown[]][] = [
    [
      'public repositories',
      PUBLIC_REPOSITORIES,
      Array.from({ length: 100 }, (_, at) => publicRepository(`repository-${at}`, at)),
    ],
    [
      'attachments',
      ATTACHED,
      Array.from({ length: 100 }, (_, at) =>
        attachment(publicRepository(`repository-${at}`, at), 'enforced'),
      ),
    ],
  ];
  for (const [name, key, list] of fullLists) {
    test(`refuses a full page of ${name}`, async () => {
      answerEarlier();
      answerConfiguration();
      answers.set(key, { status: 200, body: list });
      const result = await setup();
      assert.equal(result.status, 2);
      assert.deepEqual(refusalOf(result.stderr), { kind: 'ask', step: STEP });
      assert.equal(requests.at(-1)?.key, key);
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
    [
      'an interval that is no number of milliseconds',
      ['setup', 'honeyglass', '1234567', '--interval-ms', 'soon'],
    ],
    ['an unknown option', ['setup', 'honeyglass', '1234567', '--wait-ms', '50']],
    ['an interval without its value', ['setup', 'honeyglass', '1234567', '--interval-ms']],
    ['a timeout of zero milliseconds', ['setup', 'honeyglass', '1234567', '--timeout-ms', '0']],
    [
      'a timeout given twice',
      ['setup', 'honeyglass', '1234567', '--timeout-ms', '50', '--timeout-ms', '60'],
    ],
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
