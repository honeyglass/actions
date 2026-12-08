/**
 * Rulesets written to an organization or a repository, each replacing the one of its name.
 *
 * setUp: the rulesets written, one line each, or a refusal.
 * stateOf: what a refusal of a setup left, by the lines written before it.
 *
 * It runs again without harm: a ruleset of the same name is replaced, never added twice, so each
 * name has one writer, the code that builds its body.
 *
 * @example const lines = await setUp(api, '/orgs/honeyglass/rulesets', 'honeyglass', rulesetsOf(1234567))
 */
import { isRefusal, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { z } from 'zod';
import { requested } from '../../dependabot-auto-merge/ci/github.ts';
import type { Api } from '../../dependabot-auto-merge/ci/github.ts';
import type { Ruleset } from '../types.ts';

const RulesetSchema = z.object({ id: z.number().int(), name: z.string() });

/**
 * Creates or replaces each ruleset by its name.
 *
 * The list reads the owner's own rulesets only: a repository's list leaves out its
 * organization's, so a ruleset of the organization is never replaced from a repository.
 * A refusal stops at the step that failed and names, as its state, the rulesets written before.
 *
 * @param api - the base URL and a token of an admin of the owner
 * @param path - the owner's rulesets, as /orgs/<org>/rulesets or /repos/<owner>/<name>/rulesets
 * @param owner - the organization or the repository as owner/name, as each line names it
 * @param rulesets - the bodies to write
 * @returns one line per ruleset written, or the refusal
 */
export const setUp = async (
  api: Api,
  path: string,
  owner: string,
  rulesets: readonly Ruleset[],
): Promise<string[] | Refusal> => {
  const lines: string[] = [];
  const existing = await requested(
    api,
    'GET',
    `${path}?includes_parents=false&per_page=100`,
    z.array(RulesetSchema),
  );
  if (isRefusal(existing)) return { ...existing, state: stateOf(lines) };
  for (const ruleset of rulesets) {
    const id = existing.find(({ name }) => name === ruleset.name)?.id;
    const saved =
      id === undefined
        ? await requested(api, 'POST', path, RulesetSchema, ruleset)
        : await requested(api, 'PUT', `${path}/${id}`, RulesetSchema, ruleset);
    if (isRefusal(saved)) return { ...saved, state: stateOf(lines) };
    lines.push(
      `${owner}: ruleset ${quoted(ruleset.name)} ${id === undefined ? 'created' : 'replaced'}`,
    );
  }
  return lines;
};

/**
 * What a refusal of a setup left: the settings written before it, or nothing.
 *
 * @param written - the lines of the settings written before the refusal
 * @returns the refusal's state
 */
export const stateOf = (written: readonly string[]): string =>
  written.length === 0
    ? 'Nothing was written.'
    : `Written before the failure: ${written.join('; ')}. A re-run of setup writes them all again.`;
