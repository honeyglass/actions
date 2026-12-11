#!/usr/bin/env node
/**
 * The settings of the organization as a program, the package's bin organization.
 *
 * `setup <org> <app id> [--interval-ms <ms>] [--timeout-ms <ms>]` runs once per organization, with
 * the GITHUB_TOKEN of one of its admins: it reads the id of Dependabot's GitHub App, writes the
 * rulesets 'main: only the person' and 'tags: only the person', replacing a ruleset of the same
 * name, then the settings of GitHub Actions, then the code security configurations
 * 'dependabot: alerts and security updates', the default for new private and internal repositories,
 * and 'public: dependabot and secret scanning', the default for new public repositories and attached
 * to every public one, one line each; while GitHub applies a configuration it reads the
 * attachments every interval, until each public repository stands enforced, for at most the
 * timeout each time (5 s and 300 s unless given). Last it writes the ruleset
 * 'dependabot: only Dependabot': whether GitHub takes Dependabot as its bypass shows only when
 * setup runs, so a refusal of it holds back no setting before it. The rulesets cover every
 * repository of the organization, a new one included, so no repository waits for its own setup.
 * Run again, it restores a setting changed by hand.
 *
 * Any other argument list, an organization that is no login, an app id that is no number and an
 * API URL that is neither GitHub's nor this machine's are refused. A refusal exits 2 and goes to
 * stderr, fenced off from GitHub's workflow commands; every other answer exits 0.
 *
 * @example GITHUB_TOKEN=$(gh auth token) organization setup honeyglass 1234567
 */
import { $try, isRefusal, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { z } from 'zod';
import { apiOf, requested } from '../../dependabot-auto-merge/ci/github.ts';
import { timingOf } from '../../dependabot-auto-merge/ci/wait.ts';
import type { Timing } from '../../dependabot-auto-merge/ci/wait.ts';
import { fenced } from '../../supply-check/ci/fence.ts';
import { rulesetsOf } from '../core/rulesets.ts';
import { setUpConfiguration } from './configuration.ts';
import { setUpPermissions } from './permissions.ts';
import { setUp, stateOf } from './setup.ts';

const STEP = 'organization';
const USAGE = "'organization setup <org> <app id> [--interval-ms <ms>] [--timeout-ms <ms>]'";
// The exit code of a refusal; every other answer exits 0.
const REFUSED = 2;
const ORGANIZATION = /^[A-Za-z0-9-]+$/;
const APP_ID = /^[1-9]\d{0,11}$/;
// How often setup reads the public configuration's attachments, and how long it waits for them.
const TIMING: Timing = { intervalMs: 5000, timeoutMs: 300_000 };

// Dependabot's GitHub App as GitHub answers it by its slug: GitHub's own app of that slug, whose id
// the bypass of 'dependabot: only Dependabot' names.
const DependabotSchema = z.object({
  id: z.number().int().positive(),
  slug: z.literal('dependabot'),
  owner: z.object({ login: z.literal('github') }),
});

/**
 * Runs the command the arguments name and answers the exit code: 2 for a refusal, else 0.
 *
 * Every throw becomes a refusal of kind bug, so a crash never reads as settings written.
 *
 * @param args - the arguments after the program
 * @param env - the environment
 * @returns the exit code
 */
const main = async (args: readonly string[], env: NodeJS.ProcessEnv) => {
  const { data, error } = await $try(linesOf(args, env));
  const answer = error === null ? data : bugRefusal(error);
  if (isRefusal(answer)) {
    process.stderr.write(fenced(answer));
    return REFUSED;
  }
  for (const line of answer) process.stdout.write(`${line}\n`);
  return 0;
};

// The lines the command answers, or its refusal.
const linesOf = async (
  args: readonly string[],
  env: NodeJS.ProcessEnv,
): Promise<string[] | Refusal> => {
  const [command, organization = '', appId = '', ...rest] = args;
  const timing = timingOf(rest, TIMING);
  const isSetup =
    command === 'setup' &&
    ORGANIZATION.test(organization) &&
    APP_ID.test(appId) &&
    timing !== undefined;
  if (isSetup === false || timing === undefined) return usageRefusal(args);
  const api = apiOf(env, STEP);
  if (isRefusal(api)) return api;
  const dependabot = await requested(api, 'GET', '/apps/dependabot', DependabotSchema);
  if (isRefusal(dependabot)) return { ...dependabot, state: stateOf([]) };
  const path = `/orgs/${organization}/rulesets`;
  const [main, tags, dependabotRuleset] = rulesetsOf({
    merge: Number(appId),
    dependabot: dependabot.id,
  });
  const rulesets = await setUp(api, path, organization, [main, tags], []);
  if (isRefusal(rulesets)) return rulesets;
  const permissions = await setUpPermissions(api, organization, rulesets);
  if (isRefusal(permissions)) return permissions;
  const configuration = await setUpConfiguration(
    api,
    organization,
    [...rulesets, ...permissions],
    timing,
  );
  if (isRefusal(configuration)) return configuration;
  const written = [...rulesets, ...permissions, ...configuration];
  // Last, so a refusal of Dependabot as its bypass holds back none of the settings above.
  const last = await setUp(api, path, organization, [dependabotRuleset], written);
  if (isRefusal(last)) return last;
  return [...written, ...last];
};

const usageRefusal = (args: readonly string[]): Refusal => ({
  kind: 'fix',
  step: STEP,
  reason: `the arguments [${args.map(quoted).join(',')}] name no command`,
  next: `run ${USAGE}`,
});

// The maintainer's to fix: the program threw, so it is unknown which settings were written.
const bugRefusal = (cause: Error): Refusal => ({
  kind: 'bug',
  step: STEP,
  reason: 'the program threw, so it is unknown which settings were written',
  next: 'tell the person, who reports it at honeyglass/actions with the cause',
  cause,
});

process.exitCode = await main(process.argv.slice(2), process.env);
