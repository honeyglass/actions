/**
 * The public types of the Dependabot auto-merge check: what it reads of a pull request and what it
 * answers.
 *
 * PullRequest: the fields of the pull request event the check decides by.
 * Commit, ChangedFile: one commit and one changed file of the pull request, as GitHub's API lists them.
 * ChangedFileContent: one changed file with its text at the commit's parent and at the commit.
 * Update: one version a lockfile adds, the version below it it moves from, and the update type;
 * or one a step of the lockfile rule let through; or a pin of a GitHub Action the Actions rule let
 * through.
 * RegistryFacts: what the npm registry serves of the package names a pull request adds.
 * ActionFacts: what GitHub holds of the actions whose pins a pull request moves.
 * Verdict: merge once the required checks pass, or leave the pull request to the person, and why.
 * CheckRun, ChecksState: one check run of a commit, and where the required checks stand.
 * WorkflowRun, Reruns: one workflow run of a commit, and the runs the rerun workflow re-runs.
 *
 * @example import type { Verdict } from '@honeyglass/actions/dependabot-auto-merge'
 */
/**
 * Who opened the pull request and who sent the event, the branch it targets, its head commit, its
 * head branch, the repository it targets and the one its head branch is in as owner/name, null
 * when GitHub no longer knows it, and the repository's default branch.
 */
export type PullRequest = {
    author: string;
    sender: string;
    base: string;
    head: string;
    headBranch: string;
    repository: string;
    headRepository: string | null;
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
 *
 * Or one a step of the lockfile rule let through, which the update type alone would leave to the
 * person: the step, and the package key that depends on it; a move outside `^from` with its
 * versions and type, a new name or a new dependency with the version alone, or for an alias the
 * key it names. `release-age` also holds the minutes since the registry published the version,
 * and `same-maintainers` the source repository its provenance names, as owner/name, when it has
 * one.
 *
 * Or a pin of a GitHub Action the Actions rule let through: the action as its step names it, the
 * versions and type of the move, the commit it moves to, and the minutes since GitHub published
 * that version's release.
 */
export type Update = {
    name: string;
    from: string;
    to: string;
    updateType: string;
} | {
    name: string;
    from: string;
    to: string;
    updateType: string;
    sha: string;
    releaseAge: number;
} | {
    name: string;
    from?: string;
    to: string;
    updateType?: string;
    allowedBy: 'held-version' | 'held-name' | 'same-maintainers' | 'alias' | 'consumer-move' | 'release-age';
    consumer: string;
    releaseAge?: number;
    repository?: string;
};
/**
 * What the npm registry serves of each package name the check read, by name: the account names
 * of its maintainers, and of each version read when the registry published it, in milliseconds
 * since the epoch, its integrity, and the source repository its provenance names as owner/name in
 * lower case, null without provenance, left out when its provenance was not read, as for a version
 * read for its release age alone. `versionManifests`
 * holds, of each version whose version manifest was read, its publisher, `trusted:<id>:<uuid>`
 * for trusted publishing, else `account:<name>`, and its integrity, each null when the registry
 * names none the check reads, whether its `dist` marks attestations, as a version published with
 * provenance has them, and the source repository its provenance names, as for `versions`: null
 * without provenance, left out when its provenance was not read. Maintainers and versions are empty for a name whose version
 * manifests alone were read. A name the record lacks is one the registry does not serve, or one
 * not read.
 */
export type RegistryFacts = Record<string, {
    maintainers: string[];
    versions: Record<string, {
        publishedAt: number;
        integrity: string;
        repository?: string | null;
    }>;
    versionManifests: Record<string, {
        publisher: string | null;
        integrity: string | null;
        isAttested: boolean;
        repository?: string | null;
    }>;
}>;
/**
 * What GitHub holds of each action whose pins a pull request moves, by its repository as
 * owner/name: the repository's id and name as GitHub answers them; by version, the object its tag
 * `v<version>` names once one annotated tag is resolved, as git's type and id, null when GitHub
 * holds no such tag; by version, its release, its publish time in milliseconds since the epoch,
 * null when GitHub holds no such release; by commit, the status of GitHub's compare of the
 * repository's default branch with it, null when GitHub knows no such commit, and by the path
 * below the repository, '' for its root, the `runs.using` of the action.yml at that commit, null
 * when there is none. A repository, version, commit or path the record lacks was not read.
 */
export type ActionFacts = Record<string, {
    id: number;
    name: string;
    tags: Record<string, {
        type: string;
        sha: string;
    } | null>;
    releases: Record<string, {
        tagName: string;
        draft: boolean;
        prerelease: boolean;
        immutable: boolean;
        publishedAt: number | null;
    } | null>;
    commits: Record<string, {
        status: string | null;
        using: Record<string, string | null>;
    }>;
}>;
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
