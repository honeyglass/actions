/**
 * Whether a repository's Dependabot workflows are honeyglass/actions' workflow templates for its
 * visibility, at the one commit they pin.
 *
 * WORKFLOWS: the file names of the workflow templates of each visibility.
 * ACTION_WORKFLOWS: the workflow template that alone may run each action of dependabot-auto-merge.
 * isWorkflowFile: whether GitHub runs a path as a workflow, as far as the check reads it.
 * WORKFLOW_FOLDER: the folder GitHub runs workflows from, which dependabot-auto-merge shares.
 * workflowHits: the hits of the workflow files, or why GitHub left them unchecked.
 *
 * Every job of every workflow file must run on a runner of ALLOWED_RUNNERS, which runners.ts
 * checks with no request to GitHub, in every repository.
 *
 * A Dependabot workflow is a workflow file under the name of a workflow template, in any letter
 * case, or one whose YAML names an action of honeyglass/actions/dependabot-auto-merge/ in a string
 * value. Where one stands, the files must be exactly those of dependabot-auto-merge/workflows/public/
 * or .../private/ of honeyglass/actions, by the visibility GitHub names for the repository, byte
 * for byte, with every pin one commit that GitHub places on honeyglass/actions' main, at which the
 * workflow templates are read. A file that runs the actions without naming them, through an action
 * of the repository or a reusable workflow, is not seen here; the actions themselves refuse to run
 * from any workflow but the one ACTION_WORKFLOWS names, which this check holds to its template.
 *
 * @example const hits = await workflowHits(files, process.env.GITHUB_REPOSITORY, github);
 */
import { isRefusal, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import type { GitHub, Staged, SupplyHit } from '../types.ts';
import { contentsOf, mainAnswer, rawTextOf, visibilityOf } from './github.ts';
import { hitOf, wholeHit } from './hits.ts';
import { workflowYamlOf } from './parse.ts';
import { offMain } from './reasons.ts';
import { runnerHits } from './runners.ts';
import type { Field } from './types.ts';
import { isList, isMap } from './values.ts';

/**
 * The file names of the workflow templates of each visibility, the files of
 * dependabot-auto-merge/workflows/public/ and .../private/, which a test keeps equal to the folders.
 * Their names differ, so a change of visibility shows by names alone.
 */
export const WORKFLOWS = {
  public: ['dependabot-auto-merge.yml', 'dependabot-rerun-active.yml', 'dependabot-rerun.yml'],
  private: ['dependabot-auto-merge.yml', 'dependabot-rerun.yml'],
} as const;

/**
 * The workflow template that alone may run each action of dependabot-auto-merge, by the action's
 * folder: the file in .github/workflows/ of the repository the job runs in. An allow-list, which
 * the program and the three scripts each hold to; a test keeps each file the workflow template
 * that uses the action.
 */
export const ACTION_WORKFLOWS = {
  check: 'dependabot-auto-merge.yml',
  merge: 'dependabot-auto-merge.yml',
  'find-reruns': 'dependabot-rerun.yml',
  rerun: 'dependabot-rerun.yml',
  'rerun-active': 'dependabot-rerun-active.yml',
} as const;

const STEP = 'supply check';

/**
 * The folder GitHub runs workflows from: "You must store workflow files in the `.github/workflows`
 * directory of your repository." (GitHub's workflow syntax page); a file in a folder below it is
 * never run.
 */
export const WORKFLOW_FOLDER = '.github/workflows/';
// The repository that holds the actions and the workflow templates, and the folder of each
// visibility's workflow templates in it.
const ACTIONS = 'honeyglass/actions';
const WORKFLOW_TEMPLATES = 'dependabot-auto-merge/workflows';
// The names of every visibility's workflow templates, a file under any of which, in any letter
// case, is a Dependabot workflow.
const WORKFLOW_TEMPLATE_NAMES: ReadonlySet<string> = new Set(Object.values(WORKFLOWS).flat());
// A file runs a Dependabot action when a string value of it, lower-cased, holds this, as GitHub
// resolves an owner and a repository in any letter case.
const DEPENDABOT_ACTIONS = 'honeyglass/actions/dependabot-auto-merge/';
// A value of a Dependabot workflow names honeyglass/actions when, lower-cased, it holds this; it
// then pins a path of it at a full commit, with the commit as the group.
const NAMED = 'honeyglass/actions/';
const PINNED_ACTION = /^honeyglass\/actions\/[a-z0-9-]+(?:\/[a-z0-9-]+)*@([0-9a-f]{40})$/;
// Where a workflow template holds the commit its caller pins.
const COMMIT = '<commit>';
// The visibilities honeyglass/actions holds workflow templates for; any other is refused.
const VISIBILITIES: readonly string[] = Object.keys(WORKFLOWS);
// A workflow template's name, checked before it goes into a URL.
const WORKFLOW_TEMPLATE_NAME = /^[a-z0-9-]+\.yml$/;
// git's modes of a regular file, whose blob is the text GitHub reads.
const REGULAR = ['100644', '100755'];

const NOT_REGULAR = `a workflow file tracked as no regular file, such as a symlink, whose content the supply check does not read, while it may run an action of ${DEPENDABOT_ACTIONS}; track it as a regular file`;
const UNREADABLE = `a workflow file the supply check cannot read, as it reads workflow files only as YAML without errors, anchors, aliases, merge keys and explicit tags, and one it cannot read whole may run an action of ${DEPENDABOT_ACTIONS} unseen; fix the YAML and write it without them`;
const PIN_FORM = `a value of a Dependabot workflow which names ${NAMED} other than as ${NAMED}<path>@<commit>, a full commit sha in lower case`;
const NO_PIN = `a workflow file under the name of a workflow template of ${WORKFLOW_TEMPLATES}/, while no Dependabot workflow pins a commit of ${ACTIONS} at which the check reads the workflow template it must equal; copy the workflow templates of the repository's visibility, or rename the file`;
const twoCommits = (count: number) =>
  `one of ${count} commits of ${ACTIONS} that the Dependabot workflows pin, and they pin one, at which the workflow templates are read`;
const noTemplates = (folder: string, sha: string) =>
  `a commit of ${ACTIONS}, ${sha}, whose ${folder}/ holds no workflow templates, so the Dependabot workflows pin a commit that holds them`;
const missing = (folder: string, name: string, sha: string, visibility: string) =>
  `missing, while a ${visibility} repository with a Dependabot workflow holds every workflow template of ${folder}/ of ${ACTIONS} at ${sha}; copy ${folder}/${name} here, with ${COMMIT} as ${sha}`;
const differs = (folder: string, name: string, sha: string) =>
  `other bytes than the workflow template ${folder}/${name} of ${ACTIONS} at ${sha}, with ${COMMIT} read as ${sha}; copy that workflow template here again`;
const foreign = (folder: string, sha: string) =>
  `a Dependabot workflow, by its name or an action of ${DEPENDABOT_ACTIONS} it names, while ${folder}/ of ${ACTIONS} at ${sha} holds no workflow template of its name; delete the file, or rename it to the workflow template it equals`;

/**
 * Whether GitHub runs the path as a workflow, as far as the check reads it: a file directly in
 * .github/workflows/ whose name, lower-cased, ends in .yml or .yaml, as GitHub runs both.
 *
 * Lower-cased, as a file read in excess only refuses more.
 *
 * @param path - the file, as git names it from the top level
 * @returns true when the caller passes it to workflowHits
 * @example const workflows = entries.filter(({ path }) => isWorkflowFile(path))
 */
export const isWorkflowFile = (path: string) => {
  const name = path.slice(WORKFLOW_FOLDER.length);
  return (
    path.startsWith(WORKFLOW_FOLDER) &&
    name.includes('/') === false &&
    /\.ya?ml$/.test(name.toLowerCase())
  );
};

/**
 * The hits of the workflow files, or why GitHub left them unchecked.
 *
 * Every file is a regular file the check reads as YAML, or nothing else is read. Then every job of
 * every file runs on a runner of ALLOWED_RUNNERS, read with no request; its hits come first, beside
 * the hits of the steps below and in place of GitHub's refusal of them.
 * Each step below runs only once the one before it passed: where no file is a Dependabot
 * workflow, nothing is asked and nothing refused;
 * every value of those that names honeyglass/actions pins one commit, and one at least does;
 * GitHub names the repository public or private and places the commit on honeyglass/actions'
 * main; the folder of that visibility at the commit holds files alone, which are read. Then a hit
 * stands for each workflow template the repository lacks, each file under a workflow template's
 * name with other bytes, and each Dependabot workflow under a name no workflow template has.
 *
 * @param files - every file isWorkflowFile names, with its git mode and its text as the index holds it
 * @param repository - the repository the job runs in, GITHUB_REPOSITORY of GitHub's runner
 * @param github - GitHub's API as CI lends it
 * @returns each hit, none when the files fit; or why GitHub left them unchecked
 * @example const hits = await workflowHits(files, 'honeyglass/oriko', { fetch, sleep, token })
 */
export const workflowHits = async (
  files: readonly Staged[],
  repository: string | undefined,
  github: GitHub,
): Promise<SupplyHit[] | Refusal> => {
  const notRegular = files.filter(({ mode }) => REGULAR.includes(mode) === false);
  const read = await Promise.all(
    files
      .filter(({ mode }) => REGULAR.includes(mode))
      .map(async file => ({ file, documents: await workflowYamlOf(file.text) })),
  );
  const unreadable = read.filter(({ documents }) => typeof documents === 'string');
  if (notRegular.length > 0 || unreadable.length > 0)
    return [
      ...notRegular.map(({ path }) => wholeHit(path, NOT_REGULAR)),
      ...unreadable.map(({ file }) => wholeHit(file.path, UNREADABLE)),
    ];
  const runners = read.flatMap(({ file, documents }) =>
    typeof documents === 'string' ? [] : runnerHits(file.path, documents),
  );
  const templates = await templateHits(read, files, repository, github);
  if (runners.length === 0) return templates;
  return isRefusal(templates) ? runners : [...runners, ...templates];
};

// The hits of the Dependabot workflows against the workflow templates of the repository's
// visibility, or why GitHub left them unchecked; every file read as YAML.
const templateHits = async (
  read: readonly { file: Staged; documents: unknown[] | string }[],
  files: readonly Staged[],
  repository: string | undefined,
  github: GitHub,
): Promise<SupplyHit[] | Refusal> => {
  const dependabots = read.flatMap(({ file, documents }) => {
    const strings = typeof documents === 'string' ? [] : stringsIn(documents);
    const name = file.path.slice(WORKFLOW_FOLDER.length).toLowerCase();
    const isNamed = strings.some(({ value }) => value.toLowerCase().includes(DEPENDABOT_ACTIONS));
    return isNamed || WORKFLOW_TEMPLATE_NAMES.has(name) ? [{ file, strings }] : [];
  });
  if (dependabots.length === 0) return [];
  const pins = dependabots.flatMap(({ file, strings }) =>
    strings
      .filter(({ value }) => value.toLowerCase().includes(NAMED))
      .map(({ field, value }) => ({
        file: file.path,
        field,
        value,
        sha: PINNED_ACTION.exec(value)?.[1],
      })),
  );
  if (pins.length === 0) return dependabots.map(({ file }) => wholeHit(file.path, NO_PIN));
  const misformed = pins.filter(({ sha }) => sha === undefined);
  if (misformed.length > 0)
    return misformed.map(({ file, field, value }) => hitOf(file, field, value, PIN_FORM));
  const shas = new Set(pins.map(({ sha }) => sha ?? ''));
  const pinHits = (reason: string) =>
    pins.map(({ file, field, value }) => hitOf(file, field, value, reason));
  if (shas.size > 1) return pinHits(twoCommits(shas.size));
  const [sha = ''] = shas;
  const visibility = await visibilityOf(repository, github);
  if (isRefusal(visibility)) return visibility;
  if (VISIBILITIES.includes(visibility) === false) return visibilityRefusal(visibility);
  const isOnMain = await mainAnswer(ACTIONS, sha, github);
  if (isRefusal(isOnMain)) return isOnMain;
  if (isOnMain === false) return pinHits(offMain(ACTIONS));
  const folder = `${WORKFLOW_TEMPLATES}/${visibility}`;
  const workflowTemplates = await workflowTemplatesOf(folder, sha, github);
  if (workflowTemplates === undefined) return pinHits(noTemplates(folder, sha));
  if (isRefusal(workflowTemplates)) return workflowTemplates;
  const held = new Map(files.map(file => [file.path.slice(WORKFLOW_FOLDER.length), file]));
  return [
    ...[...workflowTemplates.keys()]
      .filter(name => held.has(name) === false)
      .map(name => wholeHit(`${WORKFLOW_FOLDER}${name}`, missing(folder, name, sha, visibility))),
    ...[...workflowTemplates].flatMap(([name, text]) => {
      const file = held.get(name);
      return file === undefined || file.text === text
        ? []
        : [wholeHit(file.path, differs(folder, name, sha))];
    }),
    ...dependabots
      .filter(
        ({ file }) => workflowTemplates.has(file.path.slice(WORKFLOW_FOLDER.length)) === false,
      )
      .map(({ file }) => wholeHit(file.path, foreign(folder, sha))),
  ];
};

// Each string value of the documents with its field's path, keys left out, walked without
// recursion, so no nesting workflowYamlOf read runs the stack out.
const stringsIn = (documents: readonly unknown[]) => {
  const found: { field: Field; value: string }[] = [];
  const stack: { field: Field; value: unknown }[] = documents
    .map(value => ({ field: [], value }))
    .reverse();
  for (let next = stack.pop(); next !== undefined; next = stack.pop()) {
    const { field, value } = next;
    if (typeof value === 'string') found.push({ field, value });
    const entries: [string | number, unknown][] = isList(value)
      ? value.map((item, at) => [at, item])
      : isMap(value)
        ? Object.entries(value)
        : [];
    for (const [key, item] of entries.reverse())
      stack.push({ field: [...field, key], value: item });
  }
  return found;
};

// Each workflow template of the folder at the commit, its text with every COMMIT read as the
// commit, undefined when GitHub knows no such folder there, or why GitHub did not answer. Every
// entry must be a file of a workflow template's name before its name goes into a URL.
const workflowTemplatesOf = async (
  folder: string,
  sha: string,
  github: GitHub,
): Promise<Map<string, string> | undefined | Refusal> => {
  const entries = await contentsOf(ACTIONS, folder, sha, github);
  if (entries === undefined || isRefusal(entries)) return entries;
  const odd = entries.find(
    ({ name, type }) => type !== 'file' || WORKFLOW_TEMPLATE_NAME.test(name) === false,
  );
  if (odd !== undefined) return entryRefusal(folder, sha, odd);
  const workflowTemplates = new Map<string, string>();
  for (const { name } of entries) {
    const text = await rawTextOf(ACTIONS, `${folder}/${name}`, sha, github);
    if (isRefusal(text)) return text;
    workflowTemplates.set(name, text.replaceAll(COMMIT, sha));
  }
  return workflowTemplates;
};

// The person's to decide: honeyglass/actions holds no workflow templates for this visibility.
const visibilityRefusal = (visibility: string): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `GitHub's API names the visibility of this repository ${quoted(visibility)}, and ${ACTIONS} holds workflow templates for ${VISIBILITIES.join(' and ')} repositories alone, so the Dependabot workflows went unchecked`,
  next: 'ask the user which workflow templates this repository takes; the CI job stays red until GitHub names it public or private',
});

// The person's to look at: the folder holds an entry the check does not read as a workflow
// template.
const entryRefusal = (
  folder: string,
  sha: string,
  { name, type }: { name: string; type: string },
): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `${folder}/ of ${ACTIONS} at ${sha} holds ${quoted(name)} of type ${quoted(type)}, and a workflow template is a file named of a-z, 0-9 and - with .yml, so the Dependabot workflows went unchecked`,
  next: `ask the user to look at that commit of ${ACTIONS}; the CI job stays red until the folder holds such files alone`,
});
