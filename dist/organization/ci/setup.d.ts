import type { Refusal } from '@honeyglass/utils/ts';
import type { Api } from '../../dependabot-auto-merge/ci/github.ts';
import type { Ruleset } from '../types.ts';
/**
 * Creates or replaces each ruleset by its name.
 *
 * The list reads the owner's own rulesets only: a repository's list leaves out its
 * organization's, so a ruleset of the organization is never replaced from a repository.
 * The list counts as whole only with fewer rulesets than a page holds; a full page is the
 * person's to clear before anything is written. A name is created when no ruleset carries it and
 * replaced when exactly one does; two or more are the person's to clear, also before anything is
 * written. After each write GitHub's ruleset is read back: it passes when it holds each field
 * setup sent with the value sent, in any order of a list and with any id for the role
 * OrganizationAdmin, which GitHub ignores, and beside them only GitHub's own fields; any other is
 * the person's to look at.
 * A refusal stops at the step that failed and names, as its state, the settings written before,
 * the ones of earlier steps included.
 *
 * @param api - the base URL and a token of an admin of the owner
 * @param path - the owner's rulesets, as /orgs/<org>/rulesets or /repos/<owner>/<name>/rulesets
 * @param owner - the organization or the repository as owner/name, as each line names it
 * @param rulesets - the bodies to write
 * @param written - the lines of the settings earlier steps wrote
 * @returns one line per ruleset written, or the refusal
 */
export declare const setUp: (api: Api, path: string, owner: string, rulesets: readonly Ruleset[], written: readonly string[]) => Promise<string[] | Refusal>;
/**
 * What a refusal of a setup left: the settings written before it, or nothing.
 *
 * @param written - the lines of the settings written before the refusal
 * @returns the refusal's state
 */
export declare const stateOf: (written: readonly string[]) => string;
