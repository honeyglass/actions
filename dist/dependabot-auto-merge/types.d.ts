/**
 * The public types of the Dependabot auto-merge check: what it reads of a pull request and what it
 * answers.
 *
 * PullRequest: the fields of the pull request event the check decides by.
 * Commit, ChangedFile: one commit and one changed file of the pull request, as GitHub's API lists them.
 * ChangedFileContent: one changed file with its text at the commit's parent and at the commit.
 * Update: one version a lockfile adds, the version below it it moves from, and the update type.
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
/** A commit: its id, the GitHub login of its author or null, whether GitHub verified its signature, its parents' ids. */
export type Commit = {
    sha: string;
    author: string | null;
    verified: boolean;
    parents: string[];
};
/** A changed file: its path in the repository, and whether it was added, modified, removed or renamed. */
export type ChangedFile = {
    path: string;
    status: string;
};
/** A changed file: its path, its text at the commit's parent, and its text at the commit. */
export type ChangedFileContent = {
    path: string;
    before: string;
    after: string;
};
/**
 * A package of a lockfile, the version it moves from and the one it moves to, and the update type
 * in Dependabot's words, such as 'version-update:semver-patch'.
 */
export type Update = {
    name: string;
    from: string;
    to: string;
    updateType: string;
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
