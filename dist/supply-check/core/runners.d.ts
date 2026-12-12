/**
 * Whether every job of a workflow file runs on a runner of ALLOWED_RUNNERS, read from the file
 * alone, with no request to GitHub.
 *
 * ALLOWED_RUNNERS: the runners a job may run on.
 * runnerHits: the hits of a workflow file's jobs that may run on another runner.
 *
 * CI runs on Linux alone: macOS runner minutes cost about ten times Linux ones, and one runner
 * image keeps CI the same in every repository. A job passes in two forms alone: `runs-on` a runner
 * of ALLOWED_RUNNERS, or exactly MATRIX_OS with `strategy.matrix.os` a list of them and no
 * `include` that sets `os`. Every other form fails, one nobody planned for included: another
 * label, a list, an object, any other expression, a missing `runs-on`, and a job that calls a
 * reusable workflow, whose runner the check does not see.
 *
 * @example const hits = runnerHits(file.path, documents);
 */
import type { SupplyHit } from '../types.ts';
/**
 * The runners a job may run on, by the label its `runs-on` names. An allow-list: only the person
 * adds to it.
 */
export declare const ALLOWED_RUNNERS: readonly string[];
/**
 * The hits of a workflow file's jobs that may run on a runner not on ALLOWED_RUNNERS, one per job.
 *
 * @param file - the workflow file, as git names it from the top level
 * @param documents - its YAML documents, as workflowYamlOf reads them
 * @returns a hit at the field of each job's fault, a hit for the whole file when it holds no map
 * of jobs, none when every job passes
 * @example const hits = runnerHits('.github/workflows/ci.yml', documents)
 */
export declare const runnerHits: (file: string, documents: readonly unknown[]) => SupplyHit[];
