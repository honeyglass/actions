import type { Refusal } from '@honeyglass/utils/ts';
import type { GitHub, Staged, SupplyHit } from '../types.ts';
/**
 * The file names of the workflow templates of each visibility, the files of
 * dependabot-auto-merge/workflows/public/ and .../private/, which a test keeps equal to the folders.
 * Their names differ, so a change of visibility shows by names alone.
 */
export declare const WORKFLOWS: {
    readonly public: readonly ["dependabot-auto-merge.yml", "dependabot-rerun-active.yml", "dependabot-rerun.yml"];
    readonly private: readonly ["dependabot-auto-merge.yml", "dependabot-rerun.yml"];
};
/**
 * The workflow template that alone may run each action of dependabot-auto-merge, by the action's
 * folder: the file in .github/workflows/ of the repository the job runs in. An allow-list, which
 * the program and the three scripts each hold to; a test keeps each file the workflow template
 * that uses the action.
 */
export declare const ACTION_WORKFLOWS: {
    readonly check: "dependabot-auto-merge.yml";
    readonly merge: "dependabot-auto-merge.yml";
    readonly 'find-reruns': "dependabot-rerun.yml";
    readonly rerun: "dependabot-rerun.yml";
    readonly 'rerun-active': "dependabot-rerun-active.yml";
};
/**
 * The folder GitHub runs workflows from: "You must store workflow files in the `.github/workflows`
 * directory of your repository." (GitHub's workflow syntax page); a file in a folder below it is
 * never run.
 */
export declare const WORKFLOW_FOLDER = ".github/workflows/";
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
export declare const isWorkflowFile: (path: string) => boolean;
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
export declare const workflowHits: (files: readonly Staged[], repository: string | undefined, github: GitHub) => Promise<SupplyHit[] | Refusal>;
