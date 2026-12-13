import { WORKFLOWS } from '../../supply-check/core/workflows.ts';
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
/**
 * The first reason GitHub's records of the Dependabot workflows do not fit the repository's
 * visibility, or undefined when they do.
 *
 * The name of each workflow template of the visibility must have a record at
 * `.github/workflows/<name>` that is `active`; a name only another visibility holds must have no
 * record, a 404, or one that is `deleted`. Any other answer is a reason, so a private repository
 * made public, of which GitHub holds no record of dependabot-rerun-active.yml, or one whose
 * workflow GitHub turned off, re-runs nothing. A record is GitHub's, not the default branch's: it
 * can stay `active` for a file that ran only on another branch, while a file deleted from the
 * default branch had no record after that push where it was measured.
 * A name the caller did not ask counts as one without a record.
 *
 * @param repository - the repository as owner/name
 * @param visibility - the visibility GitHub names for it
 * @param workflows - each name of WORKFLOWS with GitHub's workflow, or undefined for a 404
 * @returns the reason, or undefined
 * @example const fault = workflowsFault('honeyglass/oriko', 'public', workflows)
 */
export declare const workflowsFault: (repository: string, visibility: keyof typeof WORKFLOWS, workflows: ReadonlyMap<string, {
    path: string;
    state: string;
} | undefined>) => string | undefined;
