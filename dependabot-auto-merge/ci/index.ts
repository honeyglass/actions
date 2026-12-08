#!/usr/bin/env node
/**
 * The Dependabot auto-merge check as a program, the package's bin dependabot-auto-merge.
 *
 * Three commands run in a pull request's job, one step each, and read the event file
 * GITHUB_EVENT_PATH names; GITHUB_TOKEN authorizes their requests. `check` prints the verdict and
 * appends `merge=true` or `merge=false` to the file GITHUB_OUTPUT names. `wait [--interval-ms <ms>]
 * [--timeout-ms <ms>]` waits for the required checks of the head commit and appends `passed=true`
 * or `passed=false`. `merge` merges the head commit; it gets the merge app's token.
 * `setup <owner/name> <app id> -- <check>...` runs once per repository, with an admin's
 * GITHUB_TOKEN: it writes the two rulesets, one line each.
 *
 * Any other argument list, a repository that is no owner/name, an app id that is no number and an
 * API URL that is neither GitHub's nor this machine's are refused. A refusal exits 2 and goes to
 * stderr, fenced off from GitHub's workflow commands; every other answer exits 0.
 *
 * @example GITHUB_TOKEN=$(gh auth token) dependabot-auto-merge setup honeyglass/oriko 1234567 -- 'checks (ubuntu-latest)'
 */
import { appendFile, readFile } from 'node:fs/promises';
import { $try, isRefusal, parseJson, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { fenced } from '../../supply-check/ci/fence.ts';
import type { Verdict } from '../types.ts';
import { checked } from './check.ts';
import { STEP } from './github.ts';
import type { Api } from './github.ts';
import { EventSchema } from './github.schema.ts';
import type { Event } from './github.schema.ts';
import { merged } from './merge.ts';
import { setUp } from './setup.ts';
import { waited } from './wait.ts';
import type { Timing } from './wait.ts';

const USAGE =
  "'dependabot-auto-merge check|wait [--interval-ms <ms>] [--timeout-ms <ms>]|merge' in a pull request's job, or 'dependabot-auto-merge setup <owner/name> <app id> -- <check>...'";
// The exit code of a refusal; every other answer exits 0.
const REFUSED = 2;
const GITHUB_API = 'https://api.github.com';
// The token goes to GitHub, or to a server on this machine, as a test runs one.
const LOOPBACK = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;
const REPOSITORY = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
const APP_ID = /^[1-9]\d{0,11}$/;
const MS = /^[1-9]\d{0,8}$/;
// Thirty seconds between two looks, a few requests a minute; thirty minutes in all, longer than
// the slowest CI of the repositories that run the action.
const TIMING_OPTIONS = { '--interval-ms': '30000', '--timeout-ms': '1800000' };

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
  const api = apiOf(env);
  if (isRefusal(api)) return api;
  const [command, ...rest] = args;
  switch (command) {
    case 'check':
      return rest.length === 0 ? checkLines(api, env) : usageRefusal(args);
    case 'wait': {
      const timing = timingOf(rest);
      return timing === undefined ? usageRefusal(args) : waitLines(api, env, timing);
    }
    case 'merge':
      return rest.length === 0 ? mergeLines(api, env) : usageRefusal(args);
    case 'setup':
      return setupLines(api, args);
    default:
      return usageRefusal(args);
  }
};

// The API's base URL and the token, or a refusal for a URL that would send the token elsewhere.
const apiOf = (env: NodeJS.ProcessEnv): Api | Refusal => {
  const url = env['GITHUB_API_URL'] ?? GITHUB_API;
  if (url === GITHUB_API || LOOPBACK.test(url)) return { url, token: env['GITHUB_TOKEN'] };
  return {
    kind: 'ask',
    step: STEP,
    reason: `GITHUB_API_URL is ${quoted(url)}, and the token goes only to ${GITHUB_API}`,
    next: 'ask the person why GITHUB_API_URL names another server',
  };
};

// The verdict on the event's pull request as one line, written to the step's outputs too.
const checkLines = async (api: Api, env: NodeJS.ProcessEnv): Promise<string[] | Refusal> => {
  const job = await jobOf(env);
  if (isRefusal(job)) return job;
  const verdict = await checked(api, job.repository, job.event);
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

const mergeLines = async (api: Api, env: NodeJS.ProcessEnv): Promise<string[] | Refusal> => {
  const job = await jobOf(env);
  if (isRefusal(job)) return job;
  const line = await merged(api, job.repository, job.event);
  return isRefusal(line) ? line : [line];
};

const setupLines = async (api: Api, args: readonly string[]): Promise<string[] | Refusal> => {
  const [, repository = '', appId = '', end, ...checks] = args;
  const isValid =
    REPOSITORY.test(repository) && APP_ID.test(appId) && end === '--' && checks.length > 0;
  if (isValid && !checks.includes('')) return setUp(api, repository, Number(appId), checks);
  return usageRefusal(args);
};

// The interval and the limit, each at most once and a whole number of milliseconds; undefined for
// any other list.
const timingOf = (args: readonly string[]): Timing | undefined => {
  const named = new Map<string, string>();
  for (let at = 0; at < args.length; at += 2) {
    const [name = '', value = ''] = args.slice(at, at + 2);
    if (Object.hasOwn(TIMING_OPTIONS, name) === false || named.has(name)) return undefined;
    if (MS.test(value) === false) return undefined;
    named.set(name, value);
  }
  const options = { ...TIMING_OPTIONS, ...Object.fromEntries(named) };
  return {
    intervalMs: Number(options['--interval-ms']),
    timeoutMs: Number(options['--timeout-ms']),
  };
};

// The repository, the parsed event and the output file of a pull request's job, or a refusal.
const jobOf = async (env: NodeJS.ProcessEnv): Promise<Job | Refusal> => {
  const repository = env['GITHUB_REPOSITORY'] ?? '';
  const eventPath = env['GITHUB_EVENT_PATH'] ?? '';
  const outputPath = env['GITHUB_OUTPUT'] ?? '';
  const isJob = REPOSITORY.test(repository) && eventPath !== '' && outputPath !== '';
  if (isJob === false) return jobRefusal();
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
  const names = verdict.updates.map(({ name }) => quoted(name)).join(', ');
  return `merge once the required checks pass: each update is a minor or patch version: ${names}`;
};

const usageRefusal = (args: readonly string[]): Refusal => ({
  kind: 'fix',
  step: STEP,
  reason: `the arguments [${args.map(quoted).join(',')}] name no command`,
  next: `run ${USAGE}`,
});

const jobRefusal = (): Refusal => ({
  kind: 'fix',
  step: STEP,
  reason:
    'the command runs in a pull request job, which sets GITHUB_REPOSITORY, GITHUB_EVENT_PATH and GITHUB_OUTPUT',
  next: "run the action dependabot-auto-merge in a workflow on 'pull_request'",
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

// The maintainer's to fix: the program threw, so the pull request went unjudged.
const bugRefusal = (cause: Error): Refusal => ({
  kind: 'bug',
  step: STEP,
  reason: 'the program threw, so the pull request went unjudged',
  next: 'tell the person, who reports it at honeyglass/actions with the cause',
  cause,
});

process.exitCode = await main(process.argv.slice(2), process.env);
