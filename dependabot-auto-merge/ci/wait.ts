/**
 * The wait for the required checks of the pull request's head commit, before the merge.
 *
 * Timing: how often the wait asks GitHub, and how long it waits in all.
 * timingOf: the Timing that `--interval-ms` and `--timeout-ms` give, the defaults for one left out.
 * waited: passed, or failed with its reason, once each required check finished; or a refusal.
 *
 * GitHub's auto-merge never uses the merge app's bypass of 'main: only the person', so the step
 * waits for the checks itself and merges through the API, which does use it.
 *
 * @example const state = await waited(api, 'honeyglass/oriko', event, { intervalMs: 30_000, timeoutMs: 1_800_000 })
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { isRefusal } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { checksStateOf } from '../core/checks.ts';
import type { CheckRun, ChecksState } from '../types.ts';
import { requested, STEP } from './github.ts';
import type { Api } from './github.ts';
import { CheckRunsSchema } from './github.schema.ts';
import type { Event } from './github.schema.ts';
import { requiredChecksOf } from './rules.ts';

/** The time between two looks at the checks, and the time after which the wait gives up. */
export type Timing = { intervalMs: number; timeoutMs: number };

// The options that set a Timing, and their value: a whole number of milliseconds.
const TIMING_OPTIONS = ['--interval-ms', '--timeout-ms'];
const MS = /^[1-9]\d{0,8}$/;

/**
 * Reads the interval and the limit from a command line, each at most once.
 *
 * @param args - the options after the command's other arguments
 * @param defaults - the interval and the limit an option left out keeps
 * @returns the timing, or undefined for any other list
 */
export const timingOf = (args: readonly string[], defaults: Timing): Timing | undefined => {
  const named = new Map<string, string>();
  for (let at = 0; at < args.length; at += 2) {
    const [name = '', value = ''] = args.slice(at, at + 2);
    if (TIMING_OPTIONS.includes(name) === false || named.has(name)) return undefined;
    if (MS.test(value) === false) return undefined;
    named.set(name, value);
  }
  return {
    intervalMs: Number(named.get('--interval-ms') ?? defaults.intervalMs),
    timeoutMs: Number(named.get('--timeout-ms') ?? defaults.timeoutMs),
  };
};

/**
 * Asks GitHub for the head commit's check runs until every required check finished or one failed.
 *
 * A wait that runs out of time is a refusal, so the job fails and nothing merges. So is a page
 * that does not hold every check run GitHub counts, as the newest run of a required check may
 * stand on a later page.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param event - the pull request event
 * @param timing - the interval and the limit of the wait
 * @returns passed or failed, or the refusal
 */
export const waited = async (
  api: Api,
  repository: string,
  event: Event,
  timing: Timing,
): Promise<Exclude<ChecksState, { state: 'pending' }> | Refusal> => {
  const required = await requiredChecksOf(api, repository, event.pull_request.base.ref);
  if (isRefusal(required)) return required;
  const deadline = Date.now() + timing.timeoutMs;
  for (;;) {
    const runs = await checkRunsOf(api, repository, event.pull_request.head.sha);
    if (isRefusal(runs)) return runs;
    const state = checksStateOf(required, runs);
    if (state.state !== 'pending') return state;
    if (Date.now() + timing.intervalMs > deadline) return lateRefusal(state.waitingFor, timing);
    await sleep(timing.intervalMs);
  }
};

// The commit's newest check runs, by name, as the check reads them.
const checkRunsOf = async (
  api: Api,
  repository: string,
  sha: string,
): Promise<CheckRun[] | Refusal> => {
  const path = `/repos/${repository}/commits/${sha}/check-runs?filter=latest&per_page=100`;
  const answer = await requested(api, 'GET', path, CheckRunsSchema);
  if (isRefusal(answer)) return answer;
  // The runs count as whole only when the page holds every run GitHub counts.
  if (answer.total_count !== answer.check_runs.length)
    return cutRefusal(sha, answer.total_count, answer.check_runs.length);
  return answer.check_runs.map(({ id, name, status, conclusion, app }) => ({
    id,
    name,
    status,
    conclusion,
    appId: app?.id ?? null,
  }));
};

// The person's to look at: GitHub counts more or fewer check runs than it listed, so the newest run
// of a required check may stand on a later page, behind an older one that passed.
const cutRefusal = (sha: string, total: number, listed: number): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `GitHub counts ${total} check runs of the commit ${sha} but listed ${listed}, so a newer run of a required check may stand on a later page`,
  next: `ask the person to look at why the commit has ${total} check runs`,
  state: 'Nothing was merged.',
});

const lateRefusal = (waitingFor: string[], { timeoutMs }: Timing): Refusal => ({
  kind: 'retry',
  step: STEP,
  reason: `the required checks ${waitingFor.join(', ')} did not finish within ${timeoutMs / 1000} s`,
  next: 're-run the job once the checks finished',
  state: 'Nothing was merged.',
});
