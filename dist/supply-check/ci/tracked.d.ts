import type { Refusal } from '@honeyglass/utils/ts';
import type { Fetch, SupplyHit } from '../index.ts';
/**
 * The hits of every tracked dependency file and symlink, read as the index holds it.
 *
 * Every tracked file counts as staged, so the check sees the whole tree that a commit past the
 * commit tool may have changed, and a root pnpm-workspace.yaml the index lacks counts as deleted.
 * The workflow files are judged by the repository the job runs in, as GitHub's runner names it,
 * never by `repository`, which a caller sets and which selects the exceptions. GitHub's refusal
 * of either check stands only where no hit does, so the hits come first.
 */
export declare const trackedHits: (top: string, repository: string, token: string | undefined, jobRepository: string | undefined) => Promise<SupplyHit[] | Refusal>;
/**
 * GitHub's answer through Node's fetch, its header names in lower case as Headers gives them, its
 * body read up to ANSWER_BYTES; a larger body throws, and the rest is not read. A redirect is an
 * answer, never followed, so the token goes to the address asked alone.
 *
 * @param url - the URL of the GET
 * @param init - the headers and the signal that aborts the request past FETCH_MS
 * @returns the status, the headers and the body as text
 * @example const answer = await nodeFetch('https://api.github.com/repos/honeyglass/actions', init)
 */
export declare const nodeFetch: Fetch;
