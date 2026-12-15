#!/usr/bin/env node
/**
 * The Dependabot auto-merge check as a program, the package's bin dependabot-auto-merge.
 *
 * Two commands run in a pull request's check job, one step each, and read the event file
 * GITHUB_EVENT_PATH names; the job's read-only GITHUB_TOKEN authorizes their requests. `check`
 * prints the verdict and appends `merge=true` or `merge=false` to the file GITHUB_OUTPUT names; it
 * also reads registry.npmjs.org, with no token, for the package names new to a lockfile and the
 * publishers of the versions it adds, or the server on this machine npm_config_registry names, as
 * a test runs one; and, with the job's token, GitHub's facts of the actions whose pins an action
 * file moves.
 * `wait [--interval-ms <ms>] [--timeout-ms <ms>]` waits for the required checks of the head commit
 * and appends `passed=true` or `passed=false`. The merge is not this program's: merge/merge.sh
 * runs it in a job of its own, where no npm code runs beside the merge app's key.
 * `find-reruns` runs in the rerun workflow's scheduled job with its read-only GITHUB_TOKEN: once
 * GitHub's records of the Dependabot workflows fit the repository's visibility, it
 * appends the ids of the runs of Dependabot's open pull requests to re-run, as `rerun=<id>...` and
 * `rerun-failed-jobs=<id>...`, to the file GITHUB_OUTPUT names. The re-run is not this program's:
 * rerun/rerun.sh runs it in a job of its own, where no npm code runs beside the token that re-runs.
 * `setup <owner/name> -- <check>...` runs once per repository, with an admin's GITHUB_TOKEN: it
 * writes the ruleset 'main: required checks', one line. The organization's rulesets come from the
 * program organization.
 *
 * `check`, `wait` and `find-reruns` run only from the workflow template of their action, as
 * WORKFLOW_REF, which each action passes from github.workflow_ref, names it.
 *
 * Any other argument list, a repository that is no owner/name and an API URL that is neither
 * GitHub's nor this machine's are refused. A registry that is neither registry.npmjs.org nor this
 * machine's is refused when `check` reads the registry, which it does only for a pull request
 * that nothing else leaves to the person. A refusal exits 2 and goes to stderr, fenced off from
 * GitHub's workflow commands; every other answer exits 0.
 *
 * @example GITHUB_TOKEN=$(gh auth token) dependabot-auto-merge setup honeyglass/oriko -- 'checks (ubuntu-latest)'
 */
import { appendFile, readFile } from 'node:fs/promises';
import { $try, isRefusal, parseJson, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { setUp } from '../../organization/ci/setup.ts';
import { fenced } from '../../supply-check/ci/fence.ts';
import { OWNER_NAME } from '../../supply-check/core/grammar.ts';
import { ACTION_WORKFLOWS } from '../../supply-check/core/workflows.ts';
import { rulesetsOf } from '../core/rulesets.ts';
import type { Update, Verdict } from '../types.ts';
import { checked } from './check.ts';
import { found } from './find.ts';
import { apiOf, STEP } from './github.ts';
import type { Api } from './github.ts';
import { EventSchema } from './github.schema.ts';
import type { Event } from './github.schema.ts';
import { timingOf, waited } from './wait.ts';
import type { Timing } from './wait.ts';

const USAGE =
  "'dependabot-auto-merge check|wait [--interval-ms <ms>] [--timeout-ms <ms>]' in a pull request's job, 'dependabot-auto-merge find-reruns' in the rerun workflow's job, or 'dependabot-auto-merge setup <owner/name> -- <check>...'";
// The exit code of a refusal; every other answer exits 0.
const REFUSED = 2;
// Thirty seconds between two looks, a few requests a minute; thirty minutes in all, longer than
// the slowest CI of the repositories that run the action.
const TIMING: Timing = { intervalMs: 30_000, timeoutMs: 1_800_000 };
// The minutes of a day, as the merge line names a release age in whole days.
const DAY_MINUTES = 1440;

/** What a command in a pull request's job reads: the repository, the event, and the output file. */
type Job = { repository: string; event: Event; outputPath: string };

/**
 * Runs the command the arguments name and answers the exit code: 2 for a refusal, else 0.
 *
 * Every throw becomes a refusal of kind bug, so a crash never reads as a verdict.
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
  const api = apiOf(env, STEP);
  if (isRefusal(api)) return api;
  const [command, ...rest] = args;
  switch (command) {
    case 'check':
      return rest.length === 0 ? checkLines(api, env) : usageRefusal(args);
    case 'wait': {
      const timing = timingOf(rest, TIMING);
      return timing === undefined ? usageRefusal(args) : waitLines(api, env, timing);
    }
    case 'find-reruns':
      return rest.length === 0 ? findLines(api, env) : usageRefusal(args);
    case 'setup':
      return setupLines(api, args);
    default:
      return usageRefusal(args);
  }
};

// The verdict on the event's pull request as one line, written to the step's outputs too.
const checkLines = async (api: Api, env: NodeJS.ProcessEnv): Promise<string[] | Refusal> => {
  const job = await jobOf(env);
  if (isRefusal(job)) return job;
  // The registry's reads get the one value they use, so no environment, and with it no token,
  // reaches them.
  const registry = env['npm_config_registry'];
  const verdict = await checked(api, registry, job.repository, job.event);
  if (isRefusal(verdict)) return verdict;
  const written = await output(job.outputPath, `merge=${verdict.merge}`);
  return isRefusal(written) ? written : [verdictLine(verdict)];
};

// Whether the required checks passed as one line, written to the step's outputs too.
const waitLines = async (
  api: Api,
  env: NodeJS.ProcessEnv,
  timing: Timing,
): Promise<string[] | Refusal> => {
  const job = await jobOf(env);
  if (isRefusal(job)) return job;
  const state = await waited(api, job.repository, job.event, timing);
  if (isRefusal(state)) return state;
  const isPassed = state.state === 'passed';
  const written = await output(job.outputPath, `passed=${isPassed}`);
  if (isRefusal(written)) return written;
  return [
    isPassed ? 'the required checks passed' : `no merge, left to the person: ${state.reason}`,
  ];
};

// The runs to re-run as one line, written to the step's outputs too.
const findLines = async (api: Api, env: NodeJS.ProcessEnv): Promise<string[] | Refusal> => {
  const repository = env['GITHUB_REPOSITORY'] ?? '';
  const outputPath = env['GITHUB_OUTPUT'] ?? '';
  if (OWNER_NAME.test(repository) === false || outputPath === '') return scheduleRefusal();
  const refused = workflowRefRefusal('find-reruns', repository, env);
  if (refused !== undefined) return refused;
  const reruns = await found(api, repository, Date.now());
  if (isRefusal(reruns)) return reruns;
  const rerun = reruns.rerun.join(' ');
  const rerunFailedJobs = reruns.rerunFailedJobs.join(' ');
  const written = await output(outputPath, `rerun=${rerun}\nrerun-failed-jobs=${rerunFailedJobs}`);
  if (isRefusal(written)) return { ...written, state: 'Nothing was re-run.' };
  return [`rerun: ${rerun || 'none'}; rerun-failed-jobs: ${rerunFailedJobs || 'none'}`];
};

const setupLines = async (api: Api, args: readonly string[]): Promise<string[] | Refusal> => {
  const [, repository = '', end, ...checks] = args;
  const isValid = OWNER_NAME.test(repository) && end === '--' && checks.length > 0;
  if (isValid === false || checks.includes('')) return usageRefusal(args);
  return setUp(api, `/repos/${repository}/rulesets`, repository, rulesetsOf(checks), []);
};

// The repository, the parsed event and the output file of a pull request's job, or a refusal.
const jobOf = async (env: NodeJS.ProcessEnv): Promise<Job | Refusal> => {
  const repository = env['GITHUB_REPOSITORY'] ?? '';
  const eventPath = env['GITHUB_EVENT_PATH'] ?? '';
  const outputPath = env['GITHUB_OUTPUT'] ?? '';
  const isJob = OWNER_NAME.test(repository) && eventPath !== '' && outputPath !== '';
  if (isJob === false) return jobRefusal();
  const refused = workflowRefRefusal('check', repository, env);
  if (refused !== undefined) return refused;
  const { data: text, error } = await $try(readFile(eventPath, 'utf8'));
  if (error !== null) return eventRefusal(eventPath, error);
  const event = await parseJson(text, EventSchema);
  if (isRefusal(event)) return { ...event, step: STEP, reason: `the event file: ${event.reason}` };
  return { repository, event, outputPath };
};

// Appends one line `name=value` to the step's outputs.
const output = async (path: string, line: string): Promise<true | Refusal> => {
  const { error } = await $try(appendFile(path, `${line}\n`));
  return error === null ? true : outputRefusal(path, error);
};

const verdictLine = (verdict: Verdict) => {
  if (verdict.merge === false) return `no merge, left to the person: ${verdict.reason}`;
  const { updates } = verdict;
  const moves = updates.map(update => {
    if ('sha' in update) {
      const days = Math.floor(update.releaseAge / DAY_MINUTES);
      const facts = `${update.sha.slice(0, 7)}, immutable release, ${days} days public`;
      return `${versionsText(update)} (${typeText(update)}, ${facts})`;
    }
    if ('allowedBy' in update === false) return `${versionsText(update)} (${typeText(update)})`;
    const { updateType, allowedBy, consumer, releaseAge, repository } = update;
    // The consumer's own move is the first update of its key; there is none when it stays.
    const own = updates.find(({ name, to }) => `${name}@${to}` === consumer);
    const under = own === undefined ? `${quoted(consumer)}, which stays` : moveText(own);
    const named = [
      ...(updateType === undefined ? [] : [typeText(update)]),
      allowedBy,
      ...(releaseAge === undefined ? [] : [`${Math.floor(releaseAge / DAY_MINUTES)} days public`]),
      ...(repository === undefined ? [] : [repository]),
    ];
    return `${versionsText(update)} (${named.join(', ')}, under ${under})`;
  });
  const allowed = updates.some(update => 'allowedBy' in update)
    ? 'each update is a minor or patch version, or a step named beside it lets it through'
    : 'each update is a minor or patch version';
  return `merge once the required checks pass: ${allowed}: ${moves.join(', ')}`;
};

// An update's package and versions, with its type when it has one.
const moveText = (update: Update) =>
  update.updateType === undefined
    ? versionsText(update)
    : `${versionsText(update)} (${typeText(update)})`;

const versionsText = ({ name, from, to }: Update) =>
  `${quoted(name)} ${from === undefined ? to : `${from} → ${to}`}`;

const typeText = ({ updateType = '' }: Update) => updateType.replace('version-update:semver-', '');

const usageRefusal = (args: readonly string[]): Refusal => ({
  kind: 'fix',
  step: STEP,
  reason: `the arguments [${args.map(quoted).join(',')}] name no command`,
  next: `run ${USAGE}`,
});

// The caller's to fix, or undefined: WORKFLOW_REF, which the action passes from
// github.workflow_ref, must name the workflow template that alone may run `action`, in the
// repository the job runs in, at any ref; another file, another repository or none is refused.
const workflowRefRefusal = (
  action: keyof typeof ACTION_WORKFLOWS,
  repository: string,
  env: NodeJS.ProcessEnv,
): Refusal | undefined => {
  const file = ACTION_WORKFLOWS[action];
  const workflowRef = env['WORKFLOW_REF'] ?? '';
  if (workflowRef.startsWith(`${repository}/.github/workflows/${file}@`)) return undefined;
  const named = workflowRef === '' ? 'no workflow' : `the workflow ${quoted(workflowRef)}`;
  return {
    kind: 'fix',
    step: STEP,
    reason: `${named} runs the action dependabot-auto-merge/${action}, which only .github/workflows/${file} of ${repository} may run`,
    next: `run dependabot-auto-merge/${action} from .github/workflows/${file} alone, the workflow template of dependabot-auto-merge's REFERENCE.md`,
  };
};

const jobRefusal = (): Refusal => ({
  kind: 'fix',
  step: STEP,
  reason:
    'the command runs in a pull request job, which sets GITHUB_REPOSITORY, GITHUB_EVENT_PATH and GITHUB_OUTPUT',
  next: "run the action dependabot-auto-merge in a workflow on 'pull_request'",
});

const scheduleRefusal = (): Refusal => ({
  kind: 'fix',
  step: STEP,
  reason: 'the command runs in a job, which sets GITHUB_REPOSITORY and GITHUB_OUTPUT',
  next: 'run the action dependabot-auto-merge/find-reruns in the workflow dependabot-rerun.yml',
});

const eventRefusal = (path: string, cause: unknown): Refusal => ({
  kind: 'bug',
  step: STEP,
  reason: `the event file ${quoted(path)} could not be read`,
  next: 'tell the person, who reports it at honeyglass/actions with the cause',
  cause,
});

const outputRefusal = (path: string, cause: unknown): Refusal => ({
  kind: 'bug',
  step: STEP,
  reason: `the output file ${quoted(path)} could not be written`,
  next: 'tell the person, who reports it at honeyglass/actions with the cause',
  state: 'Nothing was merged.',
  cause,
});

// The maintainer's to fix: the program threw, so its command gave no answer.
const bugRefusal = (cause: Error): Refusal => ({
  kind: 'bug',
  step: STEP,
  reason: 'the program threw, so its command gave no answer',
  next: 'tell the person, who reports it at honeyglass/actions with the cause',
  cause,
});

process.exitCode = await main(process.argv.slice(2), process.env);
