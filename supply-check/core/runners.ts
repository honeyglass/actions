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
import { hitOf, wholeHit } from './hits.ts';
import { isList, isMap } from './values.ts';

/**
 * The runners a job may run on, by the label its `runs-on` names. An allow-list: only the person
 * adds to it.
 */
export const ALLOWED_RUNNERS: readonly string[] = ['ubuntu-latest'];

// The one expression `runs-on` may hold: the runner of the job's matrix.
const MATRIX_OS = '${{ matrix.os }}';
const ALLOWED = `ALLOWED_RUNNERS (${ALLOWED_RUNNERS.join(', ')})`;

const RUNNER = `a runner not on ${ALLOWED}, as CI runs on Linux alone; write runs-on: <runner>, or runs-on: ${MATRIX_OS} with strategy.matrix.os a list of such runners and no include that sets os`;
const REUSABLE = `a job that calls a reusable workflow, whose runner the supply check does not see, while a job runs only on ${ALLOWED}; write the job's steps into this file`;
const NO_JOBS = `a workflow file the supply check cannot read as one YAML document with a map of jobs, so its runners went unseen, while a job runs only on ${ALLOWED}; write it as one document with jobs`;

/**
 * The hits of a workflow file's jobs that may run on a runner not on ALLOWED_RUNNERS, one per job.
 *
 * @param file - the workflow file, as git names it from the top level
 * @param documents - its YAML documents, as workflowYamlOf reads them
 * @returns a hit at the field of each job's fault, a hit for the whole file when it holds no map
 * of jobs, none when every job passes
 * @example const hits = runnerHits('.github/workflows/ci.yml', documents)
 */
export const runnerHits = (file: string, documents: readonly unknown[]): SupplyHit[] => {
  const [document] = documents;
  if (documents.length !== 1 || isMap(document) === false || isMap(document['jobs']) === false)
    return [wholeHit(file, NO_JOBS)];
  return Object.entries(document['jobs']).flatMap(([id, job]) => jobHits(file, id, job));
};

// The hit of one job, at the field of its fault; none when it runs on a runner of ALLOWED_RUNNERS.
const jobHits = (file: string, id: string, job: unknown): SupplyHit[] => {
  const at = (...field: string[]) => ['jobs', id, ...field];
  if (isMap(job) && 'uses' in job) return [hitOf(file, at('uses'), job['uses'], REUSABLE)];
  const runsOn = isMap(job) ? job['runs-on'] : undefined;
  if (typeof runsOn === 'string' && ALLOWED_RUNNERS.includes(runsOn)) return [];
  const os = matrixOf(job)?.['os'];
  if (runsOn !== MATRIX_OS || isList(os) === false || os.length === 0 || setsOs(job))
    return [hitOf(file, at('runs-on'), runsOn, RUNNER)];
  const isListed = os.every(item => typeof item === 'string' && ALLOWED_RUNNERS.includes(item));
  return isListed ? [] : [hitOf(file, at('strategy', 'matrix', 'os'), os, RUNNER)];
};

// The job's strategy.matrix, undefined when it holds no map there.
const matrixOf = (job: unknown) => {
  const strategy = isMap(job) ? job['strategy'] : undefined;
  const matrix = isMap(strategy) ? strategy['matrix'] : undefined;
  return isMap(matrix) ? matrix : undefined;
};

// Whether the matrix's include may set os: true unless it is missing or a list of maps without os.
const setsOs = (job: unknown) => {
  const include = matrixOf(job)?.['include'];
  if (include === undefined) return false;
  return isList(include) === false || include.some(item => isMap(item) === false || 'os' in item);
};
