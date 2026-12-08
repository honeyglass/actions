import type { CheckRun, ChecksState } from '../types.ts';
/** Success, and the two outcomes GitHub counts as passing for a required check: skipped and neutral. */
export declare const PASSING_CONCLUSIONS: readonly string[];
/**
 * Failed as soon as one required check finished with another conclusion; pending while one has
 * no finished run; passed once each finished with a passing conclusion.
 *
 * @param required - the names of the checks the ruleset requires
 * @param runs - the check runs of the commit
 * @returns the state
 */
export declare const checksStateOf: (required: readonly string[], runs: readonly CheckRun[]) => ChecksState;
