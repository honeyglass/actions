/**
 * Rulesets written to an organization or a repository, each replacing the one of its name.
 *
 * setUp: the rulesets written, one line each, or a refusal.
 * stateOf: what a refusal of a setup left, by the lines written before it.
 *
 * It runs again without harm: a ruleset of the same name is replaced, never added twice, so each
 * name has one writer, the code that builds its body. A list GitHub may have cut at a full page,
 * or one with two rulesets of a name it writes, is refused before anything is written. After each
 * write it reads the ruleset back, and one GitHub holds otherwise than sent stops it.
 *
 * @example const lines = await setUp(api, '/orgs/honeyglass/rulesets', 'honeyglass', [main, tags], [])
 */
import { isRefusal, quoted, shown } from '@honeyglass/utils/ts';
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
export const setUp = async (
  api: Api,
  path: string,
  owner: string,
  rulesets: readonly Ruleset[],
  written: readonly string[],
): Promise<string[] | Refusal> => {
  const lines: string[] = [];
  const left = () => stateOf([...written, ...lines]);
  const existing = await requested(
    api,
    'GET',
    `${path}?includes_parents=false&per_page=${PER_PAGE}`,
    z.array(RulesetSchema),
  );
  if (isRefusal(existing)) return { ...existing, state: left() };
  if (existing.length >= PER_PAGE)
    return { ...fullPageRefusal(api.step, owner, existing.length, rulesets), state: left() };
  const named = rulesets.map(ruleset => ({
    ruleset,
    ids: existing.filter(({ name }) => name === ruleset.name).map(({ id }) => id),
  }));
  // Only two states go on for a name: no ruleset carries it, or exactly one does.
  const doubled = named.filter(({ ids }) => ids.length > 1);
  if (doubled.length > 0) return { ...namedRefusal(api.step, owner, doubled), state: left() };
  for (const { ruleset, ids } of named) {
    const [id] = ids;
    const saved =
      id === undefined
        ? await requested(api, 'POST', path, RulesetSchema, ruleset)
        : await requested(api, 'PUT', `${path}/${id}`, RulesetSchema, ruleset);
    if (isRefusal(saved)) return { ...saved, state: left() };
    lines.push(
      `${owner}: ruleset ${quoted(ruleset.name)} ${id === undefined ? 'created' : 'replaced'}`,
    );
    // What GitHub holds now, read apart from the write's answer, so a bypass GitHub kept other
    // than sent shows before any later setting is written.
    const held = await requested(
      api,
      'GET',
      `${path}/${saved.id}`,
      z.looseObject({ id: z.literal(saved.id) }),
    );
    if (isRefusal(held)) return { ...held, state: left() };
    // It passes when GitHub holds each field setup sent with the value sent, and beside them only
    // GitHub's own fields.
    const differing = Object.entries(ruleset).filter(
      ([field, value]) =>
        canonical(comparable(field, held[field])) !== canonical(comparable(field, value)),
    );
    const isKnown = (field: string) => Object.hasOwn(ruleset, field) || GITHUBS_OWN.has(field);
    const unknown = Object.keys(held)
      .filter(field => !isKnown(field))
      .map((field): [string, unknown] => [field, undefined]);
    if (differing.length > 0 || unknown.length > 0)
      return {
        ...differingRefusal(api.step, owner, ruleset.name, [...differing, ...unknown], held),
        state: left(),
      };
  }
  return lines;
};

// The fields GitHub's answer holds of its own beside the ones setup sends: a definition, the
// properties of the schema `repository-ruleset` in GitHub's OpenAPI description
// (https://github.com/github/rest-api-description, descriptions/api.github.com), the answer of
// https://docs.github.com/en/rest/orgs/rules#get-an-organization-repository-ruleset.
const GITHUBS_OWN: ReadonlySet<string> = new Set([
  '_links',
  'created_at',
  'current_user_can_bypass',
  'id',
  'node_id',
  'source',
  'source_type',
  'updated_at',
]);

// GitHub ignores the actor id of the role OrganizationAdmin and holds none, so that one id is not
// compared: a definition, from the schema `repository-ruleset-bypass-actor` of GitHub's OpenAPI
// description, "If `actor_type` is `OrganizationAdmin`, `actor_id` is ignored"
// (https://docs.github.com/en/rest/orgs/rules#create-an-organization-repository-ruleset).
const AdminSchema = z.looseObject({ actor_type: z.literal('OrganizationAdmin') });
const comparable = (field: string, value: unknown) => {
  if (field !== 'bypass_actors' || !Array.isArray(value)) return value;
  return value.map((actor: unknown) => {
    const admin = AdminSchema.safeParse(actor);
    if (!admin.success) return actor;
    const { actor_id: _ignored, ...rest } = admin.data;
    return rest;
  });
};

// A value as text in one form: the keys of an object sorted, and the entries of a list too, as no
// list of a ruleset carries meaning in its order.
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonical).sort().join(',')}]`;
  if (value !== null && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .map(key => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`)
      .join(',')}}`;
  return JSON.stringify(value) ?? 'undefined';
};

// The person's to look at: GitHub holds the ruleset with a field other than setup sent, such as
// another bypass, and it stands so on GitHub now; setup writes nothing after it.
const differingRefusal = (
  step: string,
  owner: string,
  name: string,
  differing: readonly [string, unknown][],
  held: Record<string, unknown>,
): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub holds the ruleset ${quoted(name)} of ${owner} with ${differing.map(([field, value]) => `${field} ${heldOf(comparable(field, held[field]))}, not ${sentOf(comparable(field, value))}`).join('; ')}`,
  next: `ask the person to look at the ruleset ${quoted(name)}, which now stands on GitHub as GitHub holds it, and to set its enforcement to disabled or delete it in the rulesets of ${owner} until it holds the fields named as setup sends them`,
});

// A field's value as GitHub holds it, or that GitHub left it out.
const heldOf = (value: unknown) => (value === undefined ? 'left out' : shown(canonical(value)));

// A field's value as setup sent it, or that setup sent no such field.
const sentOf = (value: unknown) => (value === undefined ? 'sent' : shown(canonical(value)));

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
