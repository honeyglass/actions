/**
 * Where the checks a ruleset requires stand on a commit, as GitHub counts them for a merge.
 *
 * PASSING_CONCLUSIONS: the conclusions GitHub lets a required check pass with.
 * checksStateOf: pending while a required check has no finished run, else passed or failed.
 *
 * A check counts only when the GitHub Actions app reported it, as the ruleset binds each check to
 * that app; of several runs under one name the newest counts, as in GitHub's own check.
 *
 * @example const state = checksStateOf(['checks (ubuntu-latest)'], runs)
 */
import { quoted } from '@honeyglass/utils/ts';
import type { CheckRun, ChecksState } from '../types.ts';
import { ACTIONS_APP_ID } from './rulesets.ts';

/** Success, and the two outcomes GitHub counts as passing for a required check: skipped and neutral. */
export const PASSING_CONCLUSIONS: readonly string[] = ['success', 'skipped', 'neutral'];

/**
 * Failed as soon as one required check finished with another conclusion; pending while one has
 * no finished run; passed once each finished with a passing conclusion.
 *
 * @param required - the names of the checks the ruleset requires
 * @param runs - the check runs of the commit
 * @returns the state
 */
export const checksStateOf = (
  required: readonly string[],
  runs: readonly CheckRun[],
): ChecksState => {
  const newest = required.map(name => newestRun(name, runs));
  const failed = newest.find(
    run => run?.status === 'completed' && !PASSING_CONCLUSIONS.includes(run.conclusion ?? ''),
  );
  if (failed !== undefined)
    return {
      state: 'failed',
      reason: `${quoted(failed.name)} ended with ${quoted(failed.conclusion ?? 'no conclusion')}`,
    };
  const waitingFor = required.filter((_, at) => newest[at]?.status !== 'completed');
  if (waitingFor.length > 0) return { state: 'pending', waitingFor };
  return { state: 'passed' };
};

// The newest run of the GitHub Actions app under the name; GitHub's ids grow with time.
const newestRun = (name: string, runs: readonly CheckRun[]) =>
  runs
    .filter(run => run.name === name && run.appId === ACTIONS_APP_ID)
    .reduce<CheckRun | undefined>(
      (newest, run) => (run.id > (newest?.id ?? 0) ? run : newest),
      undefined,
    );
