import type { Refusal } from '@honeyglass/utils/ts';
import type { PinMove } from '../core/pin.ts';
import type { ActionFacts } from '../types.ts';
import type { Api } from './github.ts';
/**
 * What GitHub holds of each action the pins name, by its repository: the repository's id and
 * name; of each version, the git object its tag `v<version>` names, one annotated tag resolved,
 * null without such a tag; of each commit a pin moves to, the status of GitHub's compare of the
 * default branch with it, null when GitHub knows no such commit, and the `runs.using` of the
 * action.yml at each path the pins name below the repository, null without one; of each version
 * a pin moves to, its release, null without one.
 *
 * Requests go one at a time, and each starts only while the reads have taken less than
 * `timeoutMs`; one under way keeps GitHub's own bound of 30 s. Nothing is read for no reads.
 *
 * @param api - the base URL and the job's token
 * @param reads - the pins to read, as actionReadsOf answers them
 * @param timeoutMs - how long the reads may go on before a request starts
 * @returns the facts, or the refusal: kind retry when GitHub did not answer in time, failed or
 *   limited the requests, kind ask for more reads than the check makes, a redirect or an answer it
 *   cannot read, kind bug for an answer whose JSON GitHub's schema refuses, as for every read of
 *   GitHub, and for a pin outside the grammar
 */
export declare const actionFactsOf: (api: Api, reads: PinMove[], timeoutMs: number) => Promise<ActionFacts | Refusal>;
