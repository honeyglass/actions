import type { Refusal } from '@honeyglass/utils/ts';
import type { FormOnly, GitHub, SupplyHit } from '../types.ts';
import type { Found } from './types.ts';
/** Thirty seconds for GitHub's answer, so an API that hangs refuses the check instead of holding it. */
export declare const FETCH_MS = 30000;
/**
 * The statuses of GitHub's compare of a branch with a commit by which the branch holds the commit:
 * "identical" for its head, "behind" for a commit below it. A commit GitHub does not know, which
 * the compare answers 404, the branch does not hold.
 */
export declare const ON_MAIN: readonly string[];
/**
 * The hits once GitHub placed each pinned commit on main or not: a field drops when main holds
 * every commit it names.
 *
 * A pin passes only under a name the checked repository's entry binds to the repository it pins;
 * a field with any other pin is refused by that alone, and GitHub is asked about no repository
 * the entry does not name.
 * A check passes one commit per repository, so a repository pinned at two is refused before
 * GitHub is asked about it, and the requests stay one per repository. GitHub's refusal stands
 * only where no other hit does, so those come first. With formOnly the pins' fields drop
 * unasked, as their form passed; a fetch beside it is asked.
 */
export declare const settledHits: (found: Found[], github: GitHub | FormOnly, repository: string | undefined) => Promise<SupplyHit[] | Refusal>;
/**
 * Whether GitHub's compare of the repository's main with `sha` says main holds it, or why
 * GitHub did not say.
 *
 * GitHub serves a fork's commit under the repository's URL too, so owner and sha prove
 * nothing; only main's history does: "identical" for its head, "behind" for a commit below it.
 * A commit GitHub does not know answers 404. Every other answer refuses, so none passes unasked,
 * and an answer past FETCH_MS refuses too, its request aborted where the fetch honors the signal.
 * The repository and the sha come from a grammar's allow-list alone.
 */
export declare const mainAnswer: (repository: string, sha: string, github: GitHub) => Promise<boolean | Refusal>;
/**
 * The visibility GitHub's API names for the repository, as it names it, or why GitHub did not
 * answer; the caller judges the value.
 *
 * The repository is GITHUB_REPOSITORY of GitHub's runner, which goes into the URL only as an
 * owner/name of OWNER_NAME; any other value, none included, is refused before the request.
 */
export declare const visibilityOf: (repository: string | undefined, github: GitHub) => Promise<string | Refusal>;
/**
 * The entries of the folder `path` of the repository at `sha`, each by name and type, undefined
 * when GitHub answers 404, or why GitHub did not answer.
 *
 * The repository, the path and the sha come from the caller's constants and grammars alone.
 */
export declare const contentsOf: (repository: string, path: string, sha: string, github: GitHub) => Promise<{
    name: string;
    type: string;
}[] | undefined | Refusal>;
/**
 * The text of the file `path` of the repository at `sha`, as GitHub's raw media type serves it,
 * or why GitHub did not answer; a 404 refuses as any other status, as the caller asks only for a
 * file the folder listed.
 *
 * The repository, the path and the sha come from the caller's constants and grammars alone.
 */
export declare const rawTextOf: (repository: string, path: string, sha: string, github: GitHub) => Promise<string | Refusal>;
/**
 * Whether GitHub refused a request by its rate limit: 429, or 403 with no request left or a time
 * to wait, as GitHub's docs on rate limits name the answer.
 *
 * @param status - the answer's status
 * @param headers - the answer's headers, their names in lower case
 * @returns true for an answer of the rate limit
 */
export declare const isLimited: (status: number, headers: Record<string, string>) => boolean;
/**
 * When GitHub lets the next request through, as its headers name it: after a time, in a number of
 * seconds, or in an hour when they name neither.
 *
 * @param headers - the answer's headers, their names in lower case
 * @returns the words that follow "re-run the job"
 */
export declare const resetOf: (headers: Record<string, string>) => string;
