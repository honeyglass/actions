/**
 * The organization's two code security configurations: Dependabot alerts and security updates for
 * every new private and internal repository, and with secret scanning and its generic patterns, push
 * protection and private vulnerability reporting for every public repository, new or existing.
 *
 * setUpConfiguration: the configurations, their defaults and the public one's attachment written,
 * one line each, or a refusal.
 *
 * It sends every field it knows, but leaves out one GitHub documents as returned only to an
 * organization with access, such as reachability analysis, when GitHub recommended, GitHub's
 * configuration in the list, does not show it, and names it in its line; any other field GitHub
 * recommended does not show stops it before the write. It creates each configuration, or updates
 * the one of its name with every field it sends, so a run restores a sent field changed by hand.
 * After each write it reads the configuration GitHub holds: a field with another value than sent,
 * or a required one left out, stops setup before any default; another field left out is named in
 * setup's line. Then the first becomes the default for new private and internal repositories and
 * the second for new public ones, and the second is attached to every public repository; a
 * repository that is no longer public but holds the second gets the first before, as the second
 * enables a product GitHub bills in a private repository. GitHub refuses an update or an
 * attachment while it applies a configuration, so setup sends one only once GitHub applies
 * neither configuration to any repository.
 *
 * @example const lines = await setUpConfiguration(api, 'honeyglass', written, { intervalMs: 5000, timeoutMs: 300000 })
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { isRefusal, quoted, shown } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { z } from 'zod';
import { requested } from '../../dependabot-auto-merge/ci/github.ts';
import type { Api } from '../../dependabot-auto-merge/ci/github.ts';
import type { Timing } from '../../dependabot-auto-merge/ci/wait.ts';
import { stateOf } from './setup.ts';

const NAME = 'dependabot: alerts and security updates';
const PUBLIC_NAME = 'public: dependabot and secret scanning';

// GitHub's value for a feature the configuration leaves as the repository has it; a feature left
// out of a new configuration takes GitHub's default instead, which for most is disabled.
const NOT_SET = 'not_set';

// Dependabot alerts and security updates, with the dependency graph they read: enabled in both.
const DEPENDABOT = {
  dependency_graph: 'enabled',
  dependabot_alerts: 'enabled',
  dependabot_security_updates: 'enabled',
};

// The features of Code Security, which both configurations hold disabled. GitHub takes no not set
// for them then: "Code scanning, Code scanning delegated alert dismissal, Dependabot delegated
// alert dismissal must be disabled when Code Security is disabled", GitHub's 422 to one run.
const CODE_SECURITY_FEATURES = {
  dependabot_delegated_alert_dismissal: 'disabled',
  code_scanning_default_setup: 'disabled',
  code_scanning_delegated_alert_dismissal: 'disabled',
};

// The features of Secret Protection beside secret scanning, its generic patterns and its push
// protection, disabled in both: in the first as Secret Protection is disabled there ("Secret
// scanning, … must be disabled when Secret Protection is disabled", the same 422), in the second as
// GitHub's docs name them paid or do not state them free in a public repository.
const OTHER_SECRET_PROTECTION_FEATURES = {
  secret_scanning_delegated_bypass: 'disabled',
  secret_scanning_validity_checks: 'disabled',
  secret_scanning_generic_secrets: 'disabled',
  secret_scanning_generic_secrets_push_protection: 'disabled',
  secret_scanning_delegated_alert_dismissal: 'disabled',
  secret_scanning_extended_metadata: 'disabled',
};

// The features neither configuration decides, left as each repository has them.
const UNDECIDED = {
  dependency_graph_autosubmit_action: NOT_SET,
  dependabot_reachability: NOT_SET,
};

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
    'Dependabot alerts and security updates for new private and internal repositories; Advanced Security and the features of Code Security and Secret Protection disabled; every other feature as GitHub sets it.',
  ...DEPENDABOT,
  // It knows no not set; disabled is the value GitHub creates it with. GitHub takes it or the
  // fields code_security and secret_protection, never both: "If code_security or secret_protection
  // are specified, then advanced_security should not be.", GitHub's 400 to one run. GitHub's
  // description calls the two fields the preferred way, but setup sends this one, as GitHub's
  // answer holds it and the read-back sees it; GitHub's answer holds neither of the two.
  advanced_security: 'disabled',
  ...CODE_SECURITY_FEATURES,
  // Enforced, a new repository's owner cannot switch them on, a public repository's free secret
  // scanning included; the public configuration below enables both in public repositories.
  secret_scanning: 'disabled',
  secret_scanning_non_provider_patterns: 'disabled',
  secret_scanning_push_protection: 'disabled',
  ...OTHER_SECRET_PROTECTION_FEATURES,
  // GitHub offers private vulnerability reporting in a public repository alone, so this
  // configuration leaves it as each repository has it.
  private_vulnerability_reporting: NOT_SET,
  ...UNDECIDED,
  // A new repository's owner can switch off no feature the configuration enables and switch on none
  // it disables: "repository owners cannot change the enablement status of features that are
  // enabled or disabled by the configuration", GitHub's docs on configuration enforcement.
  enforcement: 'enforced',
};

/**
 * The configuration for public repositories, with secret scanning, its generic patterns, its push
 * protection and private vulnerability reporting enabled. Private vulnerability reporting lets anyone report a
 * vulnerability to the repository's admins in private, as a draft security advisory, so it is not
 * public before its fix. Secret scanning and push protection are free in a public repository by
 * GitHub's docs ("Public repository without GitHub Secret Protection": secret scanning and push
 * protection available), and "Secret Protection, a paid feature for private and internal
 * repositories". GitHub takes secret scanning only with Secret Protection enabled, so the body
 * names the two product fields, Code Security disabled and Secret Protection enabled, and no
 * advanced_security.
 */
const PUBLIC_CONFIGURATION = {
  name: PUBLIC_NAME,
  description:
    'Dependabot alerts and security updates, secret scanning with generic patterns, push protection and private vulnerability reporting for public repositories; Code Security and other Secret Protection features disabled; every other feature as GitHub sets it.',
  ...DEPENDABOT,
  code_security: 'disabled',
  secret_protection: 'enabled',
  ...CODE_SECURITY_FEATURES,
  secret_scanning: 'enabled',
  // Generic patterns, secrets of no provider such as private keys and connection strings, which push
  // protection then refuses too. GitHub's docs state no price for them in a public repository; they
  // bill Secret Protection by the active committers of private and internal repositories.
  secret_scanning_non_provider_patterns: 'enabled',
  secret_scanning_push_protection: 'enabled',
  ...OTHER_SECRET_PROTECTION_FEATURES,
  private_vulnerability_reporting: 'enabled',
  ...UNDECIDED,
  enforcement: 'enforced',
};

/**
 * The fields that are the measure: the configuration GitHub holds after a write must have each
 * with the value sent, or setup stops before any default. Any other field sent stops it only when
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

// The public configuration's measure: Dependabot's three, secret scanning with its generic patterns
// and its push protection, and private vulnerability reporting.
const PUBLIC_REQUIRED: ReadonlySet<string> = new Set<keyof typeof PUBLIC_CONFIGURATION>([
  'name',
  'dependency_graph',
  'dependabot_alerts',
  'dependabot_security_updates',
  'secret_scanning',
  'secret_scanning_non_provider_patterns',
  'secret_scanning_push_protection',
  'private_vulnerability_reporting',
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

// The fields GitHub takes in a configuration's request body but returns for no organization: a
// definition, the fields of the request bodies that the answer schema code-security-configuration
// of GitHub's OpenAPI description lacks
// (https://docs.github.com/en/rest/code-security/configurations). Only the public configuration
// sends them; whether GitHub shows them cannot decide, so setup always sends them, and the
// read-back compares nothing of them.
const WRITE_ONLY: ReadonlySet<string> = new Set<keyof typeof PUBLIC_CONFIGURATION>([
  'code_security',
  'secret_protection',
]);

// What to do when GitHub refuses a configuration's request: its answer in the cause names the
// reason, such as a feature the organization does not have, as one run's 422 named reachability.
const WRITE_REFUSED =
  "ask the person to read GitHub's answer in the cause: a feature it names is decided in CONFIGURATION or PUBLIC_CONFIGURATION of organization/ci/configuration.ts, so a change there and a re-run of setup clear it; a missing right is the token's";

// A configuration setup writes: its body and the fields the read-back requires.
type Configuration = {
  name: string;
  body: Readonly<Record<string, string>>;
  required: ReadonlySet<string>;
};

const FIRST: Configuration = { name: NAME, body: CONFIGURATION, required: REQUIRED };
const PUBLIC: Configuration = {
  name: PUBLIC_NAME,
  body: PUBLIC_CONFIGURATION,
  required: PUBLIC_REQUIRED,
};

// A configuration as GitHub lists it: one of the organization's own, or GitHub's or the
// enterprise's, which the organization cannot update; every field kept, as GitHub recommended shows
// which fields GitHub returns to the organization.
const ListedSchema = z.looseObject({
  id: z.number().int(),
  name: z.string(),
  target_type: z.enum(['global', 'organization', 'enterprise']),
});
type Listed = z.infer<typeof ListedSchema>;

// How many entries GitHub lists at most on one page; a full page may hide more on the next.
const PER_PAGE = 100;

// The configuration as GitHub holds it, the organization's own, every field kept, so each sent one
// can be compared with it.
const HeldSchema = z.looseObject({
  id: z.number().int(),
  target_type: z.literal('organization'),
});
type Held = z.infer<typeof HeldSchema>;

// A repository's name as GitHub allows it, and not made of dots alone, so it can stand in a
// request's path as one segment.
const REPOSITORY_NAME = /^(?!\.+$)[A-Za-z0-9._-]+$/;

// A repository as a list of GitHub's answers it: its id, its name, and whether it is private.
const RepositorySchema = z.object({
  id: z.number().int(),
  name: z.string().regex(REPOSITORY_NAME),
  private: z.boolean(),
});

// A repository a configuration is associated with, and the attachment's status.
const AttachedSchema = z.object({ status: z.string(), repository: RepositorySchema });
type Attached = z.infer<typeof AttachedSchema>;

// The statuses of an attachment GitHub is still applying: a definition, the transient ones of
// GitHub's docs on configuration statuses ("attaching", "updating").
const APPLYING: ReadonlySet<string> = new Set(['attaching', 'updating']);

// The statuses an attachment of an enforced configuration may show before it stands enforced: a
// definition, the applying ones and "attached" ("The configuration is actively applied") of
// GitHub's docs on configuration statuses, which do not say that GitHub enforces it at once.
const PENDING: ReadonlySet<string> = new Set([...APPLYING, 'attached']);

// The statuses of a repository that holds a configuration, or part of its settings, while GitHub
// applies nothing to it: a definition from GitHub's docs on configuration statuses, "attached" and
// "enforced" ("The configuration is actively applied") and "removed" ("The configuration is still
// associated with the repository"), and from its docs on configuration issue diagnosis, "failed"
// ("only some settings are applied"). "detached" is none: "No configuration is applied".
const HOLDING: ReadonlySet<string> = new Set(['attached', 'enforced', 'removed', 'failed']);

// The defaults for new repositories as GitHub lists them, each the visibility of the repositories
// it applies to: the values of GitHub's OpenAPI description, schema
// code-security-default-configurations.
const DefaultsSchema = z.array(
  z.object({
    default_for_new_repos: z.enum(['public', 'private_and_internal', 'all']),
    configuration: z.object({ id: z.number().int() }),
  }),
);
type Defaults = z.infer<typeof DefaultsSchema>;

// The defaults that apply to new public repositories, with the repositories each names: a
// definition, the values of default_for_new_repos in GitHub's OpenAPI description whose
// visibility includes public.
const PUBLIC_DEFAULTS = { all: 'every new repository', public: 'new public repositories' };

const coversPublic = (visibility: string): visibility is keyof typeof PUBLIC_DEFAULTS =>
  Object.hasOwn(PUBLIC_DEFAULTS, visibility);

// A repository's own secret scanning settings as GitHub shows them to an admin.
const SecuritySchema = z.object({
  security_and_analysis: z
    .object({
      secret_scanning: z.object({ status: z.string() }).optional(),
      secret_scanning_non_provider_patterns: z.object({ status: z.string() }).optional(),
      secret_scanning_push_protection: z.object({ status: z.string() }).optional(),
    })
    .optional(),
});

/**
 * Creates or updates both configurations by their names, makes each the default for its
 * repositories, and attaches the public one to every public repository.
 *
 * Only two states of the list go on for each name: no configuration of the name, or one of the
 * organization's own. Any other, such as two of the name, is the person's to clear. A list without
 * exactly one configuration of GitHub's, or a field GitHub recommended does not show that GitHub
 * does not document as returned only with access, is the person's to look at before any write. A
 * configuration GitHub holds with a field other than sent, or without a required one, stops setup
 * before any default. The defaults must read back as exactly the two set, and a refusal after the
 * first default sets back a default of the first that covered public repositories. The public
 * configuration must stand enforced in every public repository within the time limit, and each
 * public repository must show secret scanning, its generic patterns and push protection enabled.
 * Before its first write, after an update that changed a configuration and after each attachment,
 * setup waits until GitHub applies neither configuration, for at most the time limit each. A
 * refusal stops at the step that failed and names, as its state, every setting written before, the
 * ones of earlier steps included.
 *
 * @param api - the base URL and a token of an admin of the organization
 * @param organization - the organization's login
 * @param written - the lines of the settings earlier steps wrote
 * @param timing - how often setup reads the attachments, and how long it waits each time
 * @returns one line per setting this step wrote, or the refusal
 */
export const setUpConfiguration = async (
  api: Api,
  organization: string,
  written: readonly string[],
  timing: Timing,
): Promise<string[] | Refusal> => {
  const path = `/orgs/${organization}/code-security/configurations`;
  const listed = await requested(api, 'GET', `${path}?per_page=${PER_PAGE}`, z.array(ListedSchema));
  if (isRefusal(listed)) return { ...listed, state: stateOf(written) };
  if (listed.length >= PER_PAGE)
    return { ...fullPageRefusal(api.step, listed.length), state: stateOf(written) };
  const foundOf = (configuration: Configuration) =>
    listed.filter(({ name }) => name === configuration.name);
  for (const configuration of [FIRST, PUBLIC]) {
    const named = foundOf(configuration);
    const [found] = named;
    if (named.length > 1 || (found !== undefined && found.target_type !== 'organization'))
      return { ...namedRefusal(api.step, configuration.name, named), state: stateOf(written) };
  }
  // GitHub recommended, GitHub's configuration, shows the fields GitHub returns to the
  // organization; one field it returns only with access is hidden without it.
  const globals = listed.filter(({ target_type }) => target_type === 'global');
  const [recommended] = globals;
  if (globals.length !== 1 || recommended === undefined)
    return { ...recommendedRefusal(api.step, globals), state: stateOf(written) };
  const hiddenOf = (configuration: Configuration) =>
    Object.keys(configuration.body).filter(
      field => !WRITE_ONLY.has(field) && !Object.hasOwn(recommended, field),
    );
  for (const configuration of [FIRST, PUBLIC]) {
    // A hidden field passes only when GitHub returns it only with access; setup then leaves it out.
    const refused = hiddenOf(configuration).filter(field => !ONLY_WITH_ACCESS.has(field));
    if (refused.length > 0)
      return {
        ...hiddenRefusal(api.step, configuration.name, refused),
        state: stateOf(written),
      };
  }
  // GitHub refuses an update or an attachment while it applies a configuration, so setup writes
  // only once it applies neither, an earlier run's work included.
  const settled = async (ids: readonly number[], before: readonly string[]) => {
    const lists = await settledOf(api, path, ids, timing);
    return isRefusal(lists) ? { ...lists, state: stateOf([...written, ...before]) } : lists;
  };
  const publicIds = foundOf(PUBLIC).map(({ id }) => id);
  const idle = await settled([...foundOf(FIRST).map(({ id }) => id), ...publicIds], []);
  if (isRefusal(idle)) return idle;
  // The first configuration as before, then the public one, each read back before the next step.
  const saveOne = (configuration: Configuration, before: readonly string[]) =>
    savedOf(
      api,
      path,
      organization,
      configuration,
      foundOf(configuration)[0],
      hiddenOf(configuration),
      [...written, ...before],
    );
  const first = await saveOne(FIRST, []);
  if (isRefusal(first)) return first;
  // An update that changed a configuration has GitHub apply it to the repositories it holds.
  if (first.isChanged) {
    const updated = await settled([first.id, ...publicIds], first.lines);
    if (isRefusal(updated)) return updated;
  }
  const second = await saveOne(PUBLIC, first.lines);
  if (isRefusal(second)) return second;
  const lines = [...first.lines, ...second.lines];
  if (second.isChanged) {
    const updated = await settled([first.id, second.id], lines);
    if (isRefusal(updated)) return updated;
  }
  const defaults = await defaultsOf(api, path, organization, first.id, second.id, [
    ...written,
    ...lines,
  ]);
  if (isRefusal(defaults)) return defaults;
  lines.push(...defaults);
  const attached = await attachedOf(api, path, organization, first.id, second.id, timing, [
    ...written,
    ...lines,
  ]);
  if (isRefusal(attached)) return attached;
  return [...lines, ...attached];
};

// One configuration created or updated and read back: its id, its line and whether an update
// changed it, or the refusal, whose state names what was written before.
const savedOf = async (
  api: Api,
  path: string,
  organization: string,
  configuration: Configuration,
  found: Listed | undefined,
  hidden: readonly string[],
  written: readonly string[],
): Promise<{ id: number; lines: string[]; isChanged: boolean } | Refusal> => {
  const body = Object.fromEntries(
    Object.entries(configuration.body).filter(([field]) => !hidden.includes(field)),
  );
  const saved = await savedIdOf(api, path, found, body);
  if (isRefusal(saved))
    return {
      ...saved,
      ...(saved.kind === 'ask' ? { next: WRITE_REFUSED } : {}),
      state: stateOf(written),
    };
  const { id, isChanged } = saved;
  const line = `${organization}: code security configuration ${quoted(configuration.name)} ${found === undefined ? 'created' : 'updated'}`;
  // Read back after every write, as GitHub answers an update that changed nothing with no body.
  const held = await requested(
    api,
    'GET',
    `${path}/${id}`,
    HeldSchema.extend({ id: z.literal(id) }),
  );
  if (isRefusal(held)) return { ...held, state: stateOf([...written, line]) };
  // GitHub returns no write-only field, so the read-back compares none of them.
  const sent = Object.entries(body).filter(([field]) => !WRITE_ONLY.has(field));
  const missing = sent
    .filter(([field]) => held[field] === undefined && !configuration.required.has(field))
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
    ([field, value]) =>
      held[field] !== value && (held[field] !== undefined || configuration.required.has(field)),
  );
  if (differing.length > 0)
    return {
      ...differingRefusal(api.step, configuration.name, differing, held),
      state: stateOf([...written, ...lines]),
    };
  return { id, lines, isChanged };
};

// The id of the configuration created, or of the one updated, and whether the update changed it:
// GitHub answers an update with the configuration when it changed, and with 204 when not. A new
// configuration holds no repository, so its creation changes none.
const savedIdOf = async (
  api: Api,
  path: string,
  found: Listed | undefined,
  body: Readonly<Record<string, string>>,
): Promise<{ id: number; isChanged: boolean } | Refusal> => {
  if (found === undefined) {
    const created = await requested(api, 'POST', path, z.object({ id: z.number().int() }), body);
    return isRefusal(created) ? created : { id: created.id, isChanged: false };
  }
  const UpdatedSchema = z.object({ id: z.literal(found.id) }).nullable();
  const updated = await requested(api, 'PATCH', `${path}/${found.id}`, UpdatedSchema, body);
  return isRefusal(updated) ? updated : { id: found.id, isChanged: updated !== null };
};

// The two defaults, the first configuration's for private and internal repositories before the
// public one's, so no step relies on how GitHub resolves two defaults for one visibility; then the
// defaults must read back as exactly these two. They are read before, so that a refusal from the
// first default on leaves the first's default no narrower than setup found it.
const defaultsOf = async (
  api: Api,
  path: string,
  organization: string,
  firstId: number,
  publicId: number,
  written: readonly string[],
): Promise<string[] | Refusal> => {
  const found = await requested(api, 'GET', `${path}/defaults`, DefaultsSchema);
  if (isRefusal(found)) return { ...found, state: stateOf(written) };
  const lines: string[] = [];
  const restored = (refusal: Refusal) =>
    restoredOf(api, path, refusal, found, firstId, [...written, ...lines]);
  const wanted: [Configuration, number, 'private_and_internal' | 'public', string][] = [
    [FIRST, firstId, 'private_and_internal', 'new private and internal repositories'],
    [PUBLIC, publicId, 'public', 'new public repositories'],
  ];
  for (const [configuration, id, visibility, repositories] of wanted) {
    const made = await requested(
      api,
      'PUT',
      `${path}/${id}/defaults`,
      defaultSchemaOf(id, visibility),
      { default_for_new_repos: visibility },
    );
    if (isRefusal(made)) return restored(made);
    lines.push(
      `${organization}: code security configuration ${quoted(configuration.name)} default for ${repositories}`,
    );
  }
  const held = await requested(api, 'GET', `${path}/defaults`, DefaultsSchema);
  if (isRefusal(held)) return restored(held);
  // They pass only as exactly the two set, in any order.
  const heldText = entriesOf(held);
  const wantedText = [`private_and_internal ${firstId}`, `public ${publicId}`].sort();
  if (heldText.join(', ') !== wantedText.join(', '))
    return restored(defaultsRefusal(api.step, heldText));
  return lines;
};

// GitHub's answer to a new default: one that names another configuration or other repositories is
// refused.
const defaultSchemaOf = (id: number, visibility: string) =>
  z.object({
    default_for_new_repos: z.literal(visibility),
    configuration: z.object({ id: z.literal(id) }),
  });

// The defaults as text, each its visibility and the configuration's id, sorted.
const entriesOf = (defaults: Defaults) =>
  defaults
    .map(
      ({ default_for_new_repos, configuration }) => `${default_for_new_repos} ${configuration.id}`,
    )
    .sort();

// A refusal from the first default on, its state naming what was written before, the first
// configuration's default set back when setup found it covering public repositories, as the first
// default took them from it, and the defaults GitHub then holds.
const restoredOf = async (
  api: Api,
  path: string,
  refusal: Refusal,
  found: Defaults,
  firstId: number,
  written: readonly string[],
): Promise<Refusal> => {
  const sentences = [`Written before the failure: ${written.join('; ')}.`];
  const before = found.find(({ configuration }) => configuration.id === firstId);
  const visibility = before?.default_for_new_repos;
  if (visibility !== undefined && coversPublic(visibility)) {
    const back = await requested(
      api,
      'PUT',
      `${path}/${firstId}/defaults`,
      defaultSchemaOf(firstId, visibility),
      { default_for_new_repos: visibility },
    );
    const repositories = PUBLIC_DEFAULTS[visibility];
    sentences.push(
      isRefusal(back)
        ? `GitHub refused to make ${quoted(NAME)} the default for ${repositories} again, as setup found it.`
        : `Setup made ${quoted(NAME)} the default for ${repositories} again, as it found it.`,
    );
  }
  const held = await requested(api, 'GET', `${path}/defaults`, DefaultsSchema);
  sentences.push(
    isRefusal(held)
      ? 'Setup could not read the defaults GitHub holds after it; Settings → Advanced Security → Configurations shows them.'
      : heldSentenceOf(held, found),
  );
  return { ...refusal, state: sentences.join(' ') };
};

// The defaults GitHub holds after a refusal, and whether a new public repository gets a
// configuration then and before setup.
const heldSentenceOf = (held: Defaults, found: Defaults) => {
  const text = `GitHub holds the defaults for new repositories as [${entriesOf(held)
    .map(entry => shown(entry))
    .join(', ')}]`;
  const isCovered = (defaults: Defaults) =>
    defaults.some(({ default_for_new_repos }) => coversPublic(default_for_new_repos));
  if (isCovered(held)) return `${text}.`;
  return `${text}, so a new public repository gets no configuration${isCovered(found) ? '' : ', as before setup'}.`;
};

// The public configuration attached to every public repository and read back until each stands
// enforced. Before, a repository no longer public that holds it gets the first configuration, and
// each attachment waits until GitHub applies neither configuration. Then each public repository
// must show secret scanning, its generic patterns and push protection enabled.
const attachedOf = async (
  api: Api,
  path: string,
  organization: string,
  firstId: number,
  publicId: number,
  timing: Timing,
  written: readonly string[],
): Promise<string[] | Refusal> => {
  const lines: string[] = [];
  const left = () => stateOf([...written, ...lines]);
  const publics = await requested(
    api,
    'GET',
    `/orgs/${organization}/repos?type=public&per_page=${PER_PAGE}`,
    z.array(RepositorySchema.extend({ private: z.literal(false) })),
  );
  if (isRefusal(publics)) return { ...publics, state: left() };
  if (publics.length >= PER_PAGE)
    return { ...fullListRefusal(api.step, 'public repositories', publics.length), state: left() };
  const ids = [firstId, publicId];
  const before = await settledOf(api, path, ids, timing);
  if (isRefusal(before)) return { ...before, state: left() };
  // A repository no longer public that holds the public configuration gets the first, as the
  // public one enables Secret Protection, which GitHub bills in a private repository; one with a
  // status that neither holds a configuration nor is detached is the person's to look at.
  const [, holders = []] = before;
  const privates = holders.filter(({ repository }) => repository.private);
  const unknown = privates.filter(({ status }) => status !== 'detached' && !HOLDING.has(status));
  if (unknown.length > 0) return { ...holderRefusal(api.step, unknown), state: left() };
  const leaving = privates.filter(({ status }) => HOLDING.has(status));
  if (leaving.length > 0) {
    const back = await requested(
      api,
      'POST',
      `${path}/${firstId}/attach`,
      z.looseObject({}).nullable(),
      {
        scope: 'selected',
        selected_repository_ids: leaving.map(({ repository }) => repository.id),
      },
    );
    if (isRefusal(back))
      return { ...back, ...(back.kind === 'ask' ? { next: WRITE_REFUSED } : {}), state: left() };
    for (const { repository } of leaving)
      lines.push(
        `${organization}: code security configuration ${quoted(NAME)} attached to ${shown(repository.name)}, which is not public`,
      );
    const moved = await settledOf(api, path, ids, timing);
    if (isRefusal(moved)) return { ...moved, state: left() };
  }
  // GitHub answers 202 and applies the configuration in the background.
  const attach = await requested(
    api,
    'POST',
    `${path}/${publicId}/attach`,
    z.looseObject({}).nullable(),
    { scope: 'public' },
  );
  if (isRefusal(attach))
    return { ...attach, ...(attach.kind === 'ask' ? { next: WRITE_REFUSED } : {}), state: left() };
  lines.push(
    `${organization}: code security configuration ${quoted(PUBLIC_NAME)} attached to every public repository`,
  );
  const deadline = Date.now() + timing.timeoutMs;
  for (;;) {
    const holding = await attachmentsOf(api, path, publicId);
    if (isRefusal(holding)) return { ...holding, state: left() };
    const firsts = leaving.length === 0 ? [] : await attachmentsOf(api, path, firstId);
    if (isRefusal(firsts)) return { ...firsts, state: left() };
    // Each public repository must stand enforced in the public configuration, and each moved one
    // in the first; one on its way there waits, any other status is the person's to look at.
    const statusOf = (list: readonly Attached[], id: number) =>
      list.find(({ repository }) => repository.id === id)?.status;
    const states = [
      ...publics.map(({ id, name }) => ({
        name,
        configuration: PUBLIC_NAME,
        status: statusOf(holding, id),
      })),
      ...leaving.map(({ repository }) => ({
        name: repository.name,
        configuration: NAME,
        status: statusOf(firsts, repository.id),
      })),
    ];
    const wrong = states.filter(
      ({ status }) => status !== undefined && status !== 'enforced' && !PENDING.has(status),
    );
    if (wrong.length > 0) return { ...attachmentRefusal(api.step, wrong), state: left() };
    const waiting = states.filter(({ status }) => status !== 'enforced');
    if (waiting.length === 0) break;
    if (Date.now() + timing.intervalMs > deadline)
      return { ...lateRefusal(api.step, waiting, timing), state: left() };
    await sleep(timing.intervalMs);
  }
  // Each public repository shows secret scanning, its generic patterns and push protection enabled,
  // as GitHub holds them.
  for (const { name } of publics) {
    const repository = await requested(
      api,
      'GET',
      `/repos/${organization}/${name}`,
      SecuritySchema,
    );
    if (isRefusal(repository)) return { ...repository, state: left() };
    const settings = repository.security_and_analysis;
    const off = (
      [
        ['secret_scanning', settings?.secret_scanning?.status],
        [
          'secret_scanning_non_provider_patterns',
          settings?.secret_scanning_non_provider_patterns?.status,
        ],
        ['secret_scanning_push_protection', settings?.secret_scanning_push_protection?.status],
      ] as const
    ).filter(([, status]) => status !== 'enabled');
    if (off.length > 0) return { ...offRefusal(api.step, name, off), state: left() };
  }
  lines.push(
    `${organization}: secret scanning, its generic patterns and push protection enabled in ${publics.map(({ name }) => shown(name)).join(', ')}`,
  );
  return lines;
};

// The repositories a configuration is associated with, read whole or refused.
const attachmentsOf = async (api: Api, path: string, id: number): Promise<Attached[] | Refusal> => {
  const attached = await requested(
    api,
    'GET',
    `${path}/${id}/repositories?status=all&per_page=${PER_PAGE}`,
    z.array(AttachedSchema),
  );
  if (isRefusal(attached)) return attached;
  if (attached.length >= PER_PAGE)
    return fullListRefusal(
      api.step,
      'repositories of a code security configuration',
      attached.length,
    );
  return attached;
};

// The repositories of each configuration, in the order of the ids, once GitHub applies none of
// them, read every interval for at most the time limit.
const settledOf = async (
  api: Api,
  path: string,
  ids: readonly number[],
  timing: Timing,
): Promise<Attached[][] | Refusal> => {
  const deadline = Date.now() + timing.timeoutMs;
  for (;;) {
    const lists: Attached[][] = [];
    for (const id of ids) {
      const list = await attachmentsOf(api, path, id);
      if (isRefusal(list)) return list;
      lists.push(list);
    }
    const applying = lists.flat().filter(({ status }) => APPLYING.has(status));
    if (applying.length === 0) return lists;
    if (Date.now() + timing.intervalMs > deadline)
      return lateRefusal(
        api.step,
        applying.map(({ repository, status }) => ({ name: repository.name, status })),
        timing,
      );
    await sleep(timing.intervalMs);
  }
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
const hiddenRefusal = (step: string, name: string, refused: readonly string[]): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub recommended shows no ${refused.join(', ')}, which setup sends in ${quoted(name)}, and GitHub documents none of them as returned only to an organization with access`,
  next: `ask the person to decide in CONFIGURATION or PUBLIC_CONFIGURATION of organization/ci/configuration.ts whether setup sends ${refused.join(', ')}, a change of the code and then a re-run of setup; setup wrote no configuration`,
});

// The person's to look at: GitHub holds the configuration with fields other than setup sent, so no
// configuration is made a default.
const differingRefusal = (
  step: string,
  name: string,
  differing: readonly [string, unknown][],
  held: Held,
): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub holds the code security configuration ${quoted(name)} with ${differing.map(([field, value]) => `${field} ${heldOf(held[field])}, not ${shown(String(value))}`).join('; ')}`,
  next: 'ask the person to compare the configuration on GitHub with the fields named; setup made no configuration a default, so the first stays the default it was',
});

// A field's value as GitHub holds it, or that GitHub left it out.
const heldOf = (held: unknown) => {
  if (held === undefined) return 'left out';
  return shown(typeof held === 'string' ? held : JSON.stringify(held));
};

// The person's to look at: GitHub holds other defaults for new repositories than the two setup set.
const defaultsRefusal = (step: string, held: readonly string[]): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub holds the defaults for new repositories as [${held.map(entry => shown(entry)).join(', ')}], not the first configuration for private and internal repositories and the public one for public repositories alone`,
  next: 'ask the person to look at the defaults under Settings → Advanced Security → Configurations; setup attached nothing',
});

// The person's to look at: GitHub reports an attachment with a status other than enforced or one
// on its way there.
const attachmentRefusal = (
  step: string,
  wrong: readonly { name: string; configuration: string; status: string | undefined }[],
): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub reports ${wrong.map(({ name, configuration, status }) => `${shown(name)} with ${quoted(configuration)} ${status === undefined ? 'absent' : shown(status)}`).join('; ')}, not enforced`,
  next: "ask the person to look at each repository's configuration status under Settings → Advanced Security → Configurations → Repositories",
});

// When the time ran out: a later run's to finish while GitHub was still applying a configuration;
// the person's to look at when GitHub applied it without enforcing it, or never listed a
// repository under the configuration setup attached to it, as a re-run attaches it no differently.
const lateRefusal = (
  step: string,
  waiting: readonly { name: string; status: string | undefined }[],
  { timeoutMs }: Timing,
): Refusal => {
  const applying = waiting.flatMap(({ name, status }) =>
    status !== undefined && APPLYING.has(status) ? [`${shown(name)} (${shown(status)})`] : [],
  );
  const unenforced = waiting.flatMap(({ name, status }) =>
    status !== undefined && !APPLYING.has(status) ? [shown(name)] : [],
  );
  const unlisted = waiting.flatMap(({ name, status }) =>
    status === undefined ? [shown(name)] : [],
  );
  const reasons = [
    ...(applying.length === 0
      ? []
      : [`GitHub was still applying the configurations to ${applying.join(', ')}`]),
    ...(unenforced.length === 0
      ? []
      : [`GitHub applied the configuration to ${unenforced.join(', ')} without enforcing it`]),
    ...(unlisted.length === 0
      ? []
      : [`GitHub did not list ${unlisted.join(', ')} under the configuration setup attached`]),
  ];
  const named = [...unenforced, ...unlisted];
  return {
    kind: named.length === 0 ? 'retry' : 'ask',
    step,
    reason: `after ${timeoutMs / 1000} s, ${reasons.join(', and ')}`,
    next:
      named.length === 0
        ? 're-run setup once GitHub finished applying them'
        : `ask the person why GitHub does not enforce the configuration in ${named.join(', ')} or skips them, such as for a configuration an enterprise enforces there, under Settings → Advanced Security → Configurations → Repositories; a re-run of setup attaches them no differently`,
  };
};

// The person's to look at: a repository no longer public holds the public configuration with a
// status that neither holds a configuration nor is detached, such as one an enterprise decides.
const holderRefusal = (step: string, unknown: readonly Attached[]): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub lists ${unknown.map(({ repository, status }) => `${shown(repository.name)} (${shown(status)})`).join(', ')} under ${quoted(PUBLIC_NAME)}, not public, with a status other than ${[...HOLDING, 'detached'].join(', ')}`,
  next: "ask the person to look at each repository's configuration status under Settings → Advanced Security → Configurations → Repositories; setup attached nothing",
});

// The person's to look at: a public repository does not show secret scanning, its generic patterns
// or its push protection enabled, though the public configuration stands enforced there.
const offRefusal = (
  step: string,
  name: string,
  off: readonly (readonly [string, string | undefined])[],
): Refusal => ({
  kind: 'ask',
  step,
  reason: `the public repository ${shown(name)} shows ${off.map(([field, status]) => `${field} ${status === undefined ? 'left out' : shown(status)}`).join(', ')}, not enabled`,
  next: `ask the person to look at the security settings of ${shown(name)} on GitHub`,
});

// The person's to clear: a full page may hide a configuration of a name setup writes on the next
// one, so setup cannot tell whether to create or update it.
const fullPageRefusal = (step: string, count: number): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub lists ${count} code security configurations, a full page of ${PER_PAGE}, so one named ${quoted(NAME)} or ${quoted(PUBLIC_NAME)} may stand on a later page`,
  next: `ask the person to delete configurations the organization no longer uses until fewer than ${PER_PAGE} remain, then run setup again`,
});

// The code's to change: a full page of a list setup reads whole may hide more on the next page.
const fullListRefusal = (step: string, list: string, count: number): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub lists ${count} ${list}, a full page of ${PER_PAGE}, so more may stand on a later page`,
  next: "ask the person to have setup's code in organization/ci/configuration.ts read the list page by page",
});

// The person's to clear: no single configuration of the organization's own carries the name, so
// setup cannot tell which one it writes.
const namedRefusal = (step: string, name: string, named: readonly Listed[]): Refusal => ({
  kind: 'ask',
  step,
  reason: `GitHub lists ${named.length} code security configurations named ${quoted(name)}, owned by ${named.map(({ target_type }) => target_type).join(', ')}, and setup writes only a single one of the organization's own`,
  next: `ask the person to keep at most one configuration named ${quoted(name)}, the organization's own, and to rename or delete the others`,
});
