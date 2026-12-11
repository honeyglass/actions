/**
 * The organization's code security configuration: Dependabot alerts and security updates, the
 * default for every new repository.
 *
 * setUpConfiguration: the configuration and its default written, one line each, or a refusal.
 *
 * It sends every field it knows, but leaves out one GitHub documents as returned only to an
 * organization with access, such as reachability analysis, when GitHub recommended, GitHub's
 * configuration in the list, does not show it, and names it in its line; any other field GitHub
 * recommended does not show stops it before the write. It creates the configuration, or updates
 * the one of its name with every field it sends, so a run restores a sent field changed by hand.
 * After the write it reads the configuration GitHub holds: a field with another value than sent,
 * or a required one left out, stops setup before the configuration becomes the default; another
 * field left out is named in setup's line.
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
 * enforced; GitHub Advanced Security disabled, and with it every feature of Code Security and of
 * Secret Protection; every other feature not set. Code Security and Secret Protection themselves
 * GitHub takes only without Advanced Security, so the body does not name them. GitHub's docs do not
 * say what an update does with a field it leaves out, so the body names every other feature, and a
 * run restores one changed by hand; it restores neither of the two.
 */
const CONFIGURATION = {
  name: NAME,
  description:
    'Dependabot alerts and security updates for every new repository; Advanced Security and the features of Code Security and Secret Protection disabled; every other feature as GitHub sets it.',
  dependency_graph: 'enabled',
  dependabot_alerts: 'enabled',
  dependabot_security_updates: 'enabled',
  // It knows no not set; disabled is the value GitHub creates it with. GitHub takes it or the
  // fields code_security and secret_protection, never both: "If code_security or secret_protection
  // are specified, then advanced_security should not be.", GitHub's 400 to one run. GitHub's
  // description calls the two fields the preferred way, but setup sends this one, as GitHub's
  // answer holds it and the read-back sees it; GitHub's answer holds neither of the two.
  advanced_security: 'disabled',
  dependency_graph_autosubmit_action: NOT_SET,
  dependabot_reachability: NOT_SET,
  // GitHub takes no not set for a feature of Code Security or Secret Protection beside Advanced
  // Security disabled: "Code scanning, Code scanning delegated alert dismissal, Dependabot
  // delegated alert dismissal must be disabled when Code Security is disabled, Secret scanning, …
  // must be disabled when Secret Protection is disabled", GitHub's 422 to one run. Enforced, a new
  // repository's owner cannot switch one on, a public repository's free secret scanning included;
  // switching one on is a change here.
  dependabot_delegated_alert_dismissal: 'disabled',
  code_scanning_default_setup: 'disabled',
  code_scanning_delegated_alert_dismissal: 'disabled',
  secret_scanning: 'disabled',
  secret_scanning_push_protection: 'disabled',
  secret_scanning_delegated_bypass: 'disabled',
  secret_scanning_validity_checks: 'disabled',
  secret_scanning_non_provider_patterns: 'disabled',
  secret_scanning_generic_secrets: 'disabled',
  secret_scanning_generic_secrets_push_protection: 'disabled',
  secret_scanning_delegated_alert_dismissal: 'disabled',
  secret_scanning_extended_metadata: 'disabled',
  private_vulnerability_reporting: NOT_SET,
  // A new repository's owner can switch off no feature the configuration enables and switch on none
  // it disables: "repository owners cannot change the enablement status of features that are
  // enabled or disabled by the configuration", GitHub's docs on configuration enforcement.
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

// The fields GitHub returns only to an organization with access to the feature, the only ones
// setup leaves out when GitHub recommended does not show them: a definition from GitHub's OpenAPI
// description, schema code-security-configuration, "Only returned for organizations and
// enterprises with access to reachability analysis" for dependabot_reachability, the one field
// with such a sentence (https://docs.github.com/en/rest/code-security/configurations).
const ONLY_WITH_ACCESS: ReadonlySet<string> = new Set<keyof typeof CONFIGURATION>([
  'dependabot_reachability',
]);

// What to do when GitHub refuses the configuration's request: its answer in the cause names the
// reason, such as a feature the organization does not have, as one run's 422 named reachability.
const WRITE_REFUSED =
  "ask the person to read GitHub's answer in the cause: a feature it names is decided in CONFIGURATION of organization/ci/configuration.ts, so a change there and a re-run of setup clear it; a missing right is the token's";

// A configuration as GitHub lists it: one of the organization's own, or GitHub's or the
// enterprise's, which the organization cannot update; every field kept, as GitHub recommended shows
// which fields GitHub returns to the organization.
const ListedSchema = z.looseObject({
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
 * own. Any other, such as two of the name, is the person's to clear. A list without exactly one
 * configuration of GitHub's, or a field GitHub recommended does not show that GitHub does not
 * document as returned only with access, is the person's to look at before any write. A
 * configuration GitHub holds with a field other than sent, or without a required one, is not made
 * the default. A refusal stops at the step that failed and names, as its state, every setting
 * written before, the ones of earlier steps included.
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
  // GitHub recommended, GitHub's configuration, shows the fields GitHub returns to the
  // organization; one field it returns only with access is hidden without it.
  const globals = listed.filter(({ target_type }) => target_type === 'global');
  const [recommended] = globals;
  if (globals.length !== 1 || recommended === undefined)
    return { ...recommendedRefusal(api.step, globals), state: stateOf(written) };
  const hidden = Object.keys(CONFIGURATION).filter(field => !Object.hasOwn(recommended, field));
  // A hidden field passes only when GitHub returns it only with access; setup then leaves it out.
  const refused = hidden.filter(field => !ONLY_WITH_ACCESS.has(field));
  if (refused.length > 0) return { ...hiddenRefusal(api.step, refused), state: stateOf(written) };
  const body = Object.fromEntries(
    Object.entries(CONFIGURATION).filter(([field]) => !hidden.includes(field)),
  );
  const id = await savedIdOf(api, path, found, body);
  if (isRefusal(id))
    return {
      ...id,
      ...(id.kind === 'ask' ? { next: WRITE_REFUSED } : {}),
      state: stateOf(written),
    };
  const line = `${organization}: code security configuration ${quoted(NAME)} ${found === undefined ? 'created' : 'updated'}`;
  // Read back after every write, as GitHub answers an update that changed nothing with no body.
  const held = await requested(
    api,
    'GET',
    `${path}/${id}`,
    HeldSchema.extend({ id: z.literal(id) }),
  );
  if (isRefusal(held)) return { ...held, state: stateOf([...written, line]) };
  const sent = Object.entries(body);
  const missing = sent
    .filter(([field]) => held[field] === undefined && !REQUIRED.has(field))
    .map(([field]) => field);
  const notes = [
    ...(hidden.length === 0
      ? []
      : [
          `setup leaves out ${hidden.join(', ')}, which GitHub returns only to an organization with access and does not return to ${organization}`,
        ]),
    ...(missing.length === 0 ? [] : [`GitHub answers no ${missing.join(', ')}`]),
  ];
  const lines = [[line, ...notes].join('; ')];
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
  body: Readonly<Record<string, string>>,
): Promise<number | Refusal> => {
  if (found === undefined) {
    const created = await requested(api, 'POST', path, z.object({ id: z.number().int() }), body);
    return isRefusal(created) ? created : created.id;
  }
  const UpdatedSchema = z.object({ id: z.literal(found.id) }).nullable();
  const updated = await requested(api, 'PATCH', `${path}/${found.id}`, UpdatedSchema, body);
  return isRefusal(updated) ? updated : found.id;
};

// The code's to change: setup reads the fields GitHub returns to the organization from exactly one
// configuration of GitHub's, GitHub recommended, and GitHub lists none or several.
const recommendedRefusal = (step: string, globals: readonly Listed[]): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub lists ${globals.length} code security configurations of target type global${globals.length === 0 ? '' : ` (${globals.map(({ id, name }) => `${id} ${quoted(name)}`).join(', ')})`}, and setup reads the fields GitHub returns to the organization from exactly one, GitHub recommended`,
  next: "ask the person to have setup's code in organization/ci/configuration.ts changed to read the configurations GitHub lists now, as nothing the person sets on GitHub clears this; setup wrote no configuration",
});

// The code's to decide: GitHub recommended shows no field setup sends that GitHub does not document
// as returned only with access, so setup cannot tell whether GitHub takes it.
const hiddenRefusal = (step: string, refused: readonly string[]): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub recommended shows no ${refused.join(', ')}, which setup sends, and GitHub documents none of them as returned only to an organization with access`,
  next: `ask the person to decide in CONFIGURATION of organization/ci/configuration.ts whether setup sends ${refused.join(', ')}, a change of the code and then a re-run of setup; setup wrote no configuration`,
});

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
