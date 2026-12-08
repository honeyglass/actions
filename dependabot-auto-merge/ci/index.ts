#!/usr/bin/env node
/**
 * The Dependabot auto-merge check as a program, the package's bin dependabot-auto-merge.
 *
 * `check` runs in a pull request's job: it reads the event file GITHUB_EVENT_PATH names, asks
 * GitHub's API with GITHUB_TOKEN, prints the verdict as one line and appends `merge=true` or
 * `merge=false` to the file GITHUB_OUTPUT names. It exits 0 for either verdict.
 * `setup <owner/name> <app id> -- <check>...` runs once per repository, with an admin's
 * GITHUB_TOKEN: it allows auto-merge and writes the two rulesets, one line each.
 *
 * Any other argument list, a repository that is no owner/name, an app id that is no number and an
 * API URL that is neither GitHub's nor this machine's are refused. A refusal exits 2 and goes to
 * stderr, fenced off from GitHub's workflow commands.
 *
 * @example GITHUB_TOKEN=$(gh auth token) dependabot-auto-merge setup honeyglass/oriko 1234567 -- 'checks (ubuntu-latest)'
 */
import { appendFile, readFile } from 'node:fs/promises';
import { $try, isRefusal, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { fenced } from '../../supply-check/ci/fence.ts';
import type { Verdict } from '../types.ts';
import { checked } from './check.ts';
import { STEP } from './github.ts';
import type { Api } from './github.ts';
import { setUp } from './setup.ts';

const USAGE =
  "'dependabot-auto-merge check' in a pull request's job, or 'dependabot-auto-merge setup <owner/name> <app id> -- <check>...'";
// The exit code of a refusal; either verdict exits 0.
const REFUSED = 2;
const GITHUB_API = 'https://api.github.com';
// The token goes to GitHub, or to a server on this machine, as a test runs one.
const LOOPBACK = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;
const REPOSITORY = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
const APP_ID = /^[1-9]\d{0,11}$/;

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
  const [command, repository = '', appId = '', end, ...checks] = args;
  if (command === 'check' && args.length === 1) return checkLines(api, env);
  const isSetup =
    command === 'setup' && REPOSITORY.test(repository) && APP_ID.test(appId) && end === '--';
  if (isSetup && checks.length > 0 && !checks.includes(''))
    return setUp(api, repository, Number(appId), checks);
  return usageRefusal(args);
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
  const repository = env['GITHUB_REPOSITORY'] ?? '';
  const eventPath = env['GITHUB_EVENT_PATH'] ?? '';
  const outputPath = env['GITHUB_OUTPUT'] ?? '';
  const isJob = REPOSITORY.test(repository) && eventPath !== '' && outputPath !== '';
  if (isJob === false) return jobRefusal();
  const { data: eventText, error } = await $try(readFile(eventPath, 'utf8'));
  if (error !== null) return eventRefusal(eventPath, error);
  const verdict = await checked(api, repository, eventText);
  if (isRefusal(verdict)) return verdict;
  const { error: unwritten } = await $try(appendFile(outputPath, `merge=${verdict.merge}\n`));
  if (unwritten !== null) return outputRefusal(outputPath, unwritten);
  return [verdictLine(verdict)];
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
    'check runs in a pull request job, which sets GITHUB_REPOSITORY, GITHUB_EVENT_PATH and GITHUB_OUTPUT',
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
