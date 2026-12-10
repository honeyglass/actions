/**
 * The public types of the Dependabot auto-merge check: what it reads of a pull request and what it
 * answers.
 *
 * PullRequest: the fields of the pull request event the check decides by.
 * Commit, ChangedFile: one commit and one changed file of the pull request, as GitHub's API lists them.
 * Update: one dependency the commit's metadata names, and how its version moves.
 * Verdict: merge once the required checks pass, or leave the pull request to the person, and why.
 * CheckRun, ChecksState: one check run of a commit, and where the required checks stand.
 * WorkflowRun, Reruns: one workflow run of a commit, and the runs the rerun workflow re-runs.
 *
 * @example import type { Verdict } from '@honeyglass/actions/dependabot-auto-merge'
 */
/**
 * Who opened the pull request and who sent the event, the branch it targets, its head commit, and
 * the repository's default branch.
 */
export type PullRequest = {
    author: string;
    sender: string;
    base: string;
    head: string;
    defaultBranch: string;
};
/** A commit: its id, the GitHub login of its author or null, whether GitHub verified its signature, its message. */
export type Commit = {
    sha: string;
    author: string | null;
    verified: boolean;
    message: string;
};
/** A changed file: its path in the repository, and whether it was added, modified, removed or renamed. */
export type ChangedFile = {
    path: string;
    status: string;
};
/** A dependency of the commit's metadata, and its update type, such as 'version-update:semver-patch'. */
export type Update = {
    name: string;
    updateType: string | undefined;
};
/** Merge, with the updates that allow it; or no merge, with the reason the person reads. */
export type Verdict = {
    merge: true;
    updates: Update[];
} | {
    merge: false;
    reason: string;
};
/** A check run: its id, its name, whether it finished, its outcome, and the app that reported it. */
export type CheckRun = {
    id: number;
    name: string;
    status: string;
    conclusion: string | null;
    appId: number | null;
};
/** Pending with the checks not yet finished, passed, or failed with the reason the person reads. */
export type ChecksState = {
    state: 'pending';
    waitingFor: string[];
} | {
    state: 'passed';
} | {
    state: 'failed';
    reason: string;
};
/**
 * A workflow run as GitHub's API lists it, with its newest attempt: its id, the commit it ran on,
 * the event and the actor whose privileges it runs with, the repository it ran in and the one its
 * commit came from as owner/name, null when GitHub no longer knows it, its workflow file, the
 * number of its newest attempt, when the run was created and when that attempt started, in
 * milliseconds since the epoch, and the attempt's outcome, null while it runs.
 */
export type WorkflowRun = {
    id: number;
    head: string;
    event: string;
    actor: string;
    repository: string;
    headRepository: string | null;
    path: string;
    attempt: number;
    createdAt: number;
    startedAt: number;
    conclusion: string | null;
};
/** The ids of the runs to re-run whole, and of the runs whose failed jobs to re-run. */
export type Reruns = {
    rerun: number[];
    rerunFailedJobs: number[];
};
