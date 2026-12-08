/**
 * The repository settings the merge needs: auto-merge allowed, and the two rulesets.
 *
 * setUp: the settings written to a repository, one line each, or a refusal.
 *
 * It runs again without harm: a ruleset of the same name is replaced, never added twice.
 *
 * @example const lines = await setUp(api, 'honeyglass/oriko', 1234567, ['checks (ubuntu-latest)'])
 */
import { isRefusal, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { rulesetsOf } from '../core/rulesets.ts';
import { requested } from './github.ts';
import type { Api } from './github.ts';
import { RepositorySchema, RulesetListSchema, RulesetSchema } from './github.schema.ts';

/**
 * Turns on auto-merge for the repository, then creates or replaces each ruleset by its name.
 *
 * A refusal stops at the step that failed; the lines it did not reach were not written.
 *
 * @param api - the base URL and a token of an admin of the repository
 * @param repository - the repository as owner/name
 * @param appId - the merge app's id
 * @param checks - the names of the checks the default branch requires
 * @returns one line per setting written, or the refusal
 */
export const setUp = async (
  api: Api,
  repository: string,
  appId: number,
  checks: readonly string[],
): Promise<string[] | Refusal> => {
  const settings = { allow_auto_merge: true };
  const patched = await requested(api, 'PATCH', `/repos/${repository}`, RepositorySchema, settings);
  if (isRefusal(patched)) return patched;
  const lines = [`${repository}: auto-merge allowed`];
  const path = `/repos/${repository}/rulesets`;
  const existing = await requested(
    api,
    'GET',
    `${path}?includes_parents=false&per_page=100`,
    RulesetListSchema,
  );
  if (isRefusal(existing)) return existing;
  for (const ruleset of rulesetsOf(appId, checks)) {
    const id = existing.find(({ name }) => name === ruleset.name)?.id;
    const saved =
      id === undefined
        ? await requested(api, 'POST', path, RulesetSchema, ruleset)
        : await requested(api, 'PUT', `${path}/${id}`, RulesetSchema, ruleset);
    if (isRefusal(saved)) return saved;
    lines.push(
      `${repository}: ruleset ${quoted(ruleset.name)} ${id === undefined ? 'created' : 'replaced'}`,
    );
  }
  return lines;
};
