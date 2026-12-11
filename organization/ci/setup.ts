/**
 * Rulesets written to an organization or a repository, each replacing the one of its name.
 *
 * setUp: the rulesets written, one line each, or a refusal.
 * stateOf: what a refusal of a setup left, by the lines written before it.
 *
 * It runs again without harm: a ruleset of the same name is replaced, never added twice, so each
 * name has one writer, the code that builds its body. A list GitHub may have cut at a full page,
 * or one with two rulesets of a name it writes, is refused before anything is written.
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

// How many rulesets GitHub lists at most on one page; a full page may hide one of a name.
const PER_PAGE = 100;

/**
 * Creates or replaces each ruleset by its name.
 *
 * The list reads the owner's own rulesets only: a repository's list leaves out its
 * organization's, so a ruleset of the organization is never replaced from a repository.
 * The list counts as whole only with fewer rulesets than a page holds; a full page is the
 * person's to clear before anything is written. A name is created when no ruleset carries it and
 * replaced when exactly one does; two or more are the person's to clear, also before anything is
 * written.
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
    `${path}?includes_parents=false&per_page=${PER_PAGE}`,
    z.array(RulesetSchema),
  );
  if (isRefusal(existing)) return { ...existing, state: stateOf(lines) };
  if (existing.length >= PER_PAGE)
    return {
      ...fullPageRefusal(api.step, owner, existing.length, rulesets),
      state: stateOf(lines),
    };
  const named = rulesets.map(ruleset => ({
    ruleset,
    ids: existing.filter(({ name }) => name === ruleset.name).map(({ id }) => id),
  }));
  // Only two states go on for a name: no ruleset carries it, or exactly one does.
  const doubled = named.filter(({ ids }) => ids.length > 1);
  if (doubled.length > 0)
    return { ...namedRefusal(api.step, owner, doubled), state: stateOf(lines) };
  for (const { ruleset, ids } of named) {
    const [id] = ids;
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

// The person's to clear: a full page may hide a ruleset of a name setup writes on the next one, so
// setup cannot tell whether to create or replace it.
const fullPageRefusal = (
  step: string,
  owner: string,
  count: number,
  rulesets: readonly Ruleset[],
): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub lists ${count} rulesets of ${owner}, a full page of ${PER_PAGE}, so one named ${rulesets.map(({ name }) => quoted(name)).join(' or ')} may stand on a later page`,
  next: `ask the person to delete rulesets ${owner} no longer uses until fewer than ${PER_PAGE} remain, then run setup again`,
});

// The person's to clear: more than one ruleset carries a name setup writes, so setup cannot tell
// which one to replace.
const namedRefusal = (
  step: string,
  owner: string,
  doubled: readonly { ruleset: Ruleset; ids: readonly number[] }[],
): Refusal => {
  const names = doubled.map(({ ruleset }) => quoted(ruleset.name));
  return {
    kind: 'ask',
    step,
    reason: `GitHub lists ${doubled.map(({ ruleset, ids }) => `${ids.length} rulesets of ${owner} named ${quoted(ruleset.name)}`).join(' and ')}, and setup writes a single one of each name`,
    next: `ask the person to keep at most one ruleset of ${owner} named ${names.join(' or ')}, and to rename or delete the others, then run setup again`,
  };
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
