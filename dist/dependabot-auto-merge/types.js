/**
 * The public types of the Dependabot auto-merge check: what it reads of a pull request and what it
 * answers.
 *
 * PullRequest: the fields of the pull request event the check decides by.
 * Commit, ChangedFile: one commit and one changed file of the pull request, as GitHub's API lists them.
 * ChangedFileContent: one changed file with its text at the commit's parent and at the commit.
 * Update: one version a lockfile adds, the version below it it moves from, and the update type;
 * or one a step of the lockfile rule let through.
 * RegistryFacts: what the npm registry serves of the package names a pull request adds.
 * Verdict: merge once the required checks pass, or leave the pull request to the person, and why.
 * CheckRun, ChecksState: one check run of a commit, and where the required checks stand.
 * WorkflowRun, Reruns: one workflow run of a commit, and the runs the rerun workflow re-runs.
 *
 * @example import type { Verdict } from '@honeyglass/actions/dependabot-auto-merge'
 */
export {};
