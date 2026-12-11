/**
 * The organization's code security configuration: Dependabot alerts and security updates, the
 * default for every new repository.
 *
 * setUpConfiguration: the configuration and its default written, one line each, or a refusal.
 *
 * It creates the configuration, or updates the one of its name with every field it sends, so a run
 * restores a sent field changed by hand. After the write it reads the configuration GitHub holds: a
 * field with another value than sent, or a required one left out, stops setup before the
 * configuration becomes the default; another field left out is named in setup's line.
 * It attaches the configuration to no repository: GitHub applies a default to each repository
 * created after it, and an update reaches every repository attached to the configuration.
 *
 * @example const lines = await setUpConfiguration(api, 'honeyglass', written)
 */
import { isRefusal, quoted, shown } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { z } from 'zod';
import { requested } from '../../dependabot-auto-merge/ci/github.ts';
import type { Api } from '../../dependabot-auto-merge/ci/github.ts';
import { stateOf } from './setup.ts';

const NAME = 'dependabot: alerts and security updates';

// GitHub's value for a feature the configuration leaves as the repository has it; a feature left
// out of a new configuration takes GitHub's default instead, which for most is disabled.
const NOT_SET = 'not_set';

/**
 * Dependabot alerts and security updates, with the dependency graph they read, enabled and
 * enforced; GitHub Advanced Security disabled; every other feature not set. A field left out keeps
 * its value on an update, so the body names every feature, and a run restores one changed by hand.
 */
const CONFIGURATION = {
  name: NAME,
  description:
    'Dependabot alerts and security updates for every new repository; every other feature as GitHub sets it.',
  dependency_graph: 'enabled',
  dependabot_alerts: 'enabled',
  dependabot_security_updates: 'enabled',
  // It knows no not set; disabled is the value GitHub creates it with. GitHub's docs do not say
  // how it combines with code_security and secret_protection, sent as not set below.
  advanced_security: 'disabled',
  dependency_graph_autosubmit_action: NOT_SET,
  dependabot_reachability: NOT_SET,
  dependabot_delegated_alert_dismissal: NOT_SET,
  code_security: NOT_SET,
  code_scanning_default_setup: NOT_SET,
  code_scanning_delegated_alert_dismissal: NOT_SET,
  secret_protection: NOT_SET,
  secret_scanning: NOT_SET,
  secret_scanning_push_protection: NOT_SET,
  secret_scanning_delegated_bypass: NOT_SET,
  secret_scanning_validity_checks: NOT_SET,
  secret_scanning_non_provider_patterns: NOT_SET,
  secret_scanning_generic_secrets: NOT_SET,
  secret_scanning_generic_secrets_push_protection: NOT_SET,
  secret_scanning_delegated_alert_dismissal: NOT_SET,
  secret_scanning_extended_metadata: NOT_SET,
  private_vulnerability_reporting: NOT_SET,
  // A new repository's owner cannot switch off a feature the configuration enables.
  enforcement: 'enforced',
};

/**
 * The fields that are the measure: the configuration GitHub holds after a write must have each
 * with the value sent, or setup stops before the default. Any other field sent stops it only when
 * GitHub holds another value; one GitHub leaves out is named in setup's line, as GitHub's answer
 * omits some fields.
 */
const REQUIRED: ReadonlySet<string> = new Set<keyof typeof CONFIGURATION>([
  'name',
  'dependency_graph',
  'dependabot_alerts',
  'dependabot_security_updates',
  'advanced_security',
  'enforcement',
]);

// A configuration as GitHub lists it: one of the organization's own, or GitHub's or the
// enterprise's, which the organization cannot update.
const ListedSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  target_type: z.enum(['global', 'organization', 'enterprise']),
});
type Listed = z.infer<typeof ListedSchema>;

// How many configurations GitHub lists at most on one page; a full page may hide one of the name.
const PER_PAGE = 100;

// The configuration as GitHub holds it, the organization's own, every field kept, so each sent one
// can be compared with it.
const HeldSchema = z.looseObject({
  id: z.number().int(),
  target_type: z.literal('organization'),
});
type Held = z.infer<typeof HeldSchema>;

/**
 * Creates or updates the configuration by its name, then makes it the default for every new
 * repository.
 *
 * Only two states of the list go on: no configuration of the name, or one of the organization's
 * own. Any other, such as two of the name, is the person's to clear. A configuration GitHub holds
 * with a field other than sent, or without a required one, is not made the default. A refusal
 * stops at the step that failed and names, as its state, every setting written before, the ones
 * of earlier steps included.
 *
 * @param api - the base URL and a token of an admin of the organization
 * @param organization - the organization's login
 * @param written - the lines of the settings earlier steps wrote
 * @returns one line per setting this step wrote, or the refusal
 */
export const setUpConfiguration = async (
  api: Api,
  organization: string,
  written: readonly string[],
): Promise<string[] | Refusal> => {
  const path = `/orgs/${organization}/code-security/configurations`;
  const listed = await requested(api, 'GET', `${path}?per_page=${PER_PAGE}`, z.array(ListedSchema));
  if (isRefusal(listed)) return { ...listed, state: stateOf(written) };
  if (listed.length >= PER_PAGE)
    return { ...fullPageRefusal(api.step, listed.length), state: stateOf(written) };
  const named = listed.filter(({ name }) => name === NAME);
  const [found] = named;
  if (named.length > 1 || (found !== undefined && found.target_type !== 'organization'))
    return { ...namedRefusal(api.step, named), state: stateOf(written) };
  const id = await savedIdOf(api, path, found);
  if (isRefusal(id)) return { ...id, state: stateOf(written) };
  const line = `${organization}: code security configuration ${quoted(NAME)} ${found === undefined ? 'created' : 'updated'}`;
  // Read back after every write, as GitHub answers an update that changed nothing with no body.
  const held = await requested(
    api,
    'GET',
    `${path}/${id}`,
    HeldSchema.extend({ id: z.literal(id) }),
  );
  if (isRefusal(held)) return { ...held, state: stateOf([...written, line]) };
  const sent = Object.entries(CONFIGURATION);
  const missing = sent
    .filter(([field]) => held[field] === undefined && !REQUIRED.has(field))
    .map(([field]) => field);
  const lines = [missing.length === 0 ? line : `${line}; GitHub answers no ${missing.join(', ')}`];
  // A field GitHub holds with another value, or a required one it leaves out, would spread to
  // every new repository.
  const differing = sent.filter(
    ([field, value]) => held[field] !== value && (held[field] !== undefined || REQUIRED.has(field)),
  );
  if (differing.length > 0)
    return {
      ...differingRefusal(api.step, differing, held),
      state: stateOf([...written, ...lines]),
    };
  // GitHub answers the new default; an answer that names another configuration or fewer
  // repositories is refused.
  const DefaultSchema = z.object({
    default_for_new_repos: z.literal('all'),
    configuration: z.object({ id: z.literal(id) }),
  });
  const made = await requested(api, 'PUT', `${path}/${id}/defaults`, DefaultSchema, {
    default_for_new_repos: 'all',
  });
  if (isRefusal(made)) return { ...made, state: stateOf([...written, ...lines]) };
  lines.push(
    `${organization}: code security configuration ${quoted(NAME)} default for new repositories`,
  );
  return lines;
};

// The id of the configuration created, or of the one updated, whose answer GitHub may leave empty
// with 204 when nothing changed.
const savedIdOf = async (
  api: Api,
  path: string,
  found: Listed | undefined,
): Promise<number | Refusal> => {
  if (found === undefined) {
    const created = await requested(
      api,
      'POST',
      path,
      z.object({ id: z.number().int() }),
      CONFIGURATION,
    );
    return isRefusal(created) ? created : created.id;
  }
  const UpdatedSchema = z.object({ id: z.literal(found.id) }).nullable();
  const updated = await requested(
    api,
    'PATCH',
    `${path}/${found.id}`,
    UpdatedSchema,
    CONFIGURATION,
  );
  return isRefusal(updated) ? updated : found.id;
};

// The person's to look at: GitHub holds the configuration with fields other than setup sent, so it
// is not made the default.
const differingRefusal = (
  step: string,
  differing: readonly [string, unknown][],
  held: Held,
): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub holds the code security configuration ${quoted(NAME)} with ${differing.map(([field, value]) => `${field} ${heldOf(held[field])}, not ${shown(String(value))}`).join('; ')}`,
  next: 'ask the person to compare the configuration on GitHub with the fields named; setup did not make it the default',
});

// A field's value as GitHub holds it, or that GitHub left it out.
const heldOf = (held: unknown) => {
  if (held === undefined) return 'left out';
  return shown(typeof held === 'string' ? held : JSON.stringify(held));
};

// The person's to clear: a full page may hide a configuration of the name on the next one, so
// setup cannot tell whether to create or update it.
const fullPageRefusal = (step: string, count: number): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub lists ${count} code security configurations, a full page of ${PER_PAGE}, so one named ${quoted(NAME)} may stand on a later page`,
  next: `ask the person to delete configurations the organization no longer uses until fewer than ${PER_PAGE} remain, then run setup again`,
});

// The person's to clear: no single configuration of the organization's own carries the name, so
// setup cannot tell which one it writes.
const namedRefusal = (step: string, named: readonly Listed[]): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub lists ${named.length} code security configurations named ${quoted(NAME)}, owned by ${named.map(({ target_type }) => target_type).join(', ')}, and setup writes only a single one of the organization's own`,
  next: `ask the person to keep at most one configuration named ${quoted(NAME)}, the organization's own, and to rename or delete the others`,
});
