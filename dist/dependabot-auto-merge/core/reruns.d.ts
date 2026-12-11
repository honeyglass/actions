/**
 * Which runs of Dependabot's open pull requests the rerun workflow re-runs, decided by time alone.
 *
 * headsOf: the head commits whose runs the finding reads.
 * rerunsOf: the runs to re-run whole and the runs whose failed jobs to re-run.
 *
 * A fix younger than minimumReleaseAge fails CI's frozen install, and nothing runs CI again. Every
 * version in a commit's lockfile was published before the commit reached GitHub, which is when
 * its first run was created; from that moment plus minimumReleaseAge on, pnpm's release age can no
 * longer refuse it. No log text decides, so a failure with another cause gets its one re-run too.
 *
 * @example const reruns = rerunsOf(pullRequests, runs, Date.now(), 4320)
 */
import type { PullRequest, Reruns, WorkflowRun } from '../types.ts';
/**
 * The head commit of each open pull request Dependabot opened against the default branch from a
 * branch under `dependabot/` of the repository itself, as headBranchFault admits it, once.
 *
 * @param pullRequests - the repository's open pull requests
 * @returns the head commits
 */
export declare const headsOf: (pullRequests: readonly Omit<PullRequest, "sender">[]) => string[];
/**
 * The runs of each head commit headsOf names, in two passes.
 *
 * Pass 1, once minimumReleaseAge has passed since the commit's first run was created: each run
 * beside the auto-merge run that Dependabot's event started, that failed on its first attempt,
 * and that started before that moment, has its failed jobs re-run.
 * Pass 2, once every run beside the auto-merge run succeeded and one of them on an attempt that
 * started after the auto-merge run's, which succeeded on its first attempt without a merge as
 * the pull request is open: the newest auto-merge run of Dependabot's event is re-run whole, so
 * it reads the checks as they now stand.
 * Both passes take a run on its first attempt only, as GitHub counts it, so each run is re-run
 * once; a run someone already re-ran is left to the person. Both count Dependabot's own runs of
 * the pull request alone: a pull_request run of dependabot[bot] whose commit came from the
 * repository it ran in, so no run of another actor, event or fork holds a pass back. A run
 * created more than 30 days ago is left, as GitHub re-runs it no more.
 *
 * @param pullRequests - the repository's open pull requests
 * @param runs - the runs GitHub lists for their head commits; a run of another commit is left,
 * and a run listed twice counts once
 * @param now - the time in milliseconds since the epoch
 * @param minimumReleaseAge - the minutes pnpm waits before it installs a new version
 * @returns the ids of the runs to re-run
 */
export declare const rerunsOf: (pullRequests: readonly Omit<PullRequest, "sender">[], runs: readonly WorkflowRun[], now: number, minimumReleaseAge: number) => Reruns;
