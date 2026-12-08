/**
 * The public types of the Dependabot auto-merge check: what it reads of a pull request and what it
 * answers.
 *
 * PullRequest: the fields of the pull request event the check decides by.
 * Commit, ChangedFile: one commit and one changed file of the pull request, as GitHub's API lists them.
 * Update: one dependency the commit's metadata names, and how its version moves.
 * Verdict: merge once the required checks pass, or leave the pull request to the person, and why.
 * Ruleset: the body of a ruleset as GitHub's API takes it.
 * CheckRun, ChecksState: one check run of a commit, and where the required checks stand.
 *
 * @example import type { Verdict } from '@honeyglass/actions/dependabot-auto-merge'
 */
export {};
