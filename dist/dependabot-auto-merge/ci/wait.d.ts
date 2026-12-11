import type { Refusal } from '@honeyglass/utils/ts';
import type { ChecksState } from '../types.ts';
import type { Api } from './github.ts';
import type { Event } from './github.schema.ts';
/** The time between two looks at the checks, and the time after which the wait gives up. */
export type Timing = {
    intervalMs: number;
    timeoutMs: number;
};
/**
 * Reads the interval and the limit from a command line, each at most once.
 *
 * @param args - the options after the command's other arguments
 * @param defaults - the interval and the limit an option left out keeps
 * @returns the timing, or undefined for any other list
 */
export declare const timingOf: (args: readonly string[], defaults: Timing) => Timing | undefined;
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
export declare const waited: (api: Api, repository: string, event: Event, timing: Timing) => Promise<Exclude<ChecksState, {
    state: "pending";
}> | Refusal>;
