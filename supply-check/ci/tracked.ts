/**
 * The check before the install: every tracked dependency file and symlink, and every workflow
 * file, read as the index holds it.
 *
 * trackedHits: the hits of the tracked files, and of each file the worktree holds otherwise.
 * nodeFetch: GitHub's answer through Node's fetch, its body read up to a bound, no redirect
 * followed.
 *
 * The check asks GitHub's API through Node's fetch, so this file alone lends the network.
 *
 * @example const hits = await trackedHits(top, 'honeyglass/blog', process.env.GITHUB_TOKEN, process.env.GITHUB_REPOSITORY);
 */
import { lstat, readFile, readlink } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { $try, anyError, isRefusal } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { isInModules, isSupplyFile, isWorkflowFile, supplyHits, workflowHits } from '../index.ts';
import type { Entry, Fetch, PathKind, SupplyHit } from '../index.ts';
import { entriesIn, indexedFiles } from './git.ts';
import { kindsIn, LINK_MODE } from './kind.ts';
import type { Indexed } from './types.ts';

// The root workspace pnpm reads its settings from; the check refuses a tree without it.
const WORKSPACE = 'pnpm-workspace.yaml';
const DRIFT =
  'the worktree, which pnpm reads, holds other bytes here than the index, as a .gitattributes conversion or a local change writes them';

/**
 * The hits of every tracked dependency file and symlink, read as the index holds it.
 *
 * Every tracked file counts as staged, so the check sees the whole tree that a commit past the
 * commit tool may have changed, and a root pnpm-workspace.yaml the index lacks counts as deleted.
 * The workflow files are judged by the repository the job runs in, as GitHub's runner names it,
 * never by `repository`, which a caller sets and which selects the exceptions. GitHub's refusal
 * of either check stands only where no hit does, so the hits come first.
 */
export const trackedHits = async (
  top: string,
  repository: string,
  token: string | undefined,
  jobRepository: string | undefined,
): Promise<SupplyHit[] | Refusal> => {
  const entries = await entriesIn(top, { tree: undefined, paths: [] });
  if (isRefusal(entries)) return entries;
  const read = entries.filter(({ path, mode }) => isSupplyFile(path, mode));
  // a path in node_modules fails by its path alone, so its blob, which git may not even hold as
  // one, is never read, nor compared with the worktree
  const files = await indexedFiles(
    top,
    read.filter(({ path }) => isInModules(path) === false),
  );
  if (isRefusal(files)) return files;
  const unread = read.filter(({ path }) => isInModules(path));
  const kindOf = kindsIn(entries);
  const hits = await supplyHits({
    staged: [
      ...files.map(({ path, mode, bytes }) => ({ path, mode, text: bytes.toString() })),
      ...unread.map(({ path, mode }) => ({ path, mode, text: '' })),
    ],
    deleted: entries.some(({ path }) => path === WORKSPACE) ? [] : [WORKSPACE],
    kindOf: async path => kindOf(path),
    repository,
    fetch: nodeFetch,
    sleep: unrefSleep,
    token,
  });
  if (isRefusal(hits)) return hits;
  const workflows = await workflowsOf(top, entries, kindOf, jobRepository, token);
  const found = [
    ...(await driftHits(top, files)),
    ...hits,
    ...(isRefusal(workflows) ? [] : workflows),
  ];
  return isRefusal(workflows) && found.length === 0 ? workflows : found;
};

// The hits of the workflow files, each regular file read as the index holds it, as GitHub runs
// the pushed commit; an entry of another kind goes in with no text, which the check refuses.
const workflowsOf = async (
  top: string,
  entries: readonly Entry[],
  kindOf: (path: string) => PathKind | undefined,
  jobRepository: string | undefined,
  token: string | undefined,
) => {
  const workflows = entries.filter(({ path }) => isWorkflowFile(path));
  const read = await indexedFiles(
    top,
    workflows.filter(({ path }) => kindOf(path) === 'file'),
  );
  if (isRefusal(read)) return read;
  const texts = new Map(read.map(({ path, bytes }) => [path, bytes.toString()]));
  const files = workflows.map(({ path, mode }) => ({ path, mode, text: texts.get(path) ?? '' }));
  return workflowHits(files, jobRepository, { fetch: nodeFetch, sleep: unrefSleep, token });
};

/**
 * GitHub's answer through Node's fetch, its header names in lower case as Headers gives them, its
 * body read up to ANSWER_BYTES; a larger body throws, and the rest is not read. A redirect is an
 * answer, never followed, so the token goes to the address asked alone.
 *
 * @param url - the URL of the GET
 * @param init - the headers and the signal that aborts the request past FETCH_MS
 * @returns the status, the headers and the body as text
 * @example const answer = await nodeFetch('https://api.github.com/repos/honeyglass/actions', init)
 */
export const nodeFetch: Fetch = async (url, init) => {
  const answer = await fetch(url, { ...init, redirect: 'manual' });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of answer.body ?? []) {
    size += chunk.byteLength;
    if (size > ANSWER_BYTES)
      throw new RangeError(`GitHub's answer at ${url} holds more than ${ANSWER_BYTES} bytes`);
    chunks.push(chunk);
  }
  const text = new TextDecoder().decode(Buffer.concat(chunks));
  return { status: answer.status, headers: Object.fromEntries(answer.headers), text };
};

// 10 MiB, the most bytes the check reads of one answer of GitHub's API. On 2026-12-11 the largest
// answer of each read was under 25 KB: a compare of a pinned commit on main lists no commit and no
// file, and a repository, a folder's entries and a workflow template are small; a compare of a
// commit off main, which can list 300 files with their patches, fails the check either way.
const ANSWER_BYTES = 10 * 1024 * 1024;

// A wait that holds no exit, so the deadline of a fetch that answered keeps the job no longer.
const unrefSleep = (ms: number) => wait(ms, undefined, { ref: false });

/**
 * A hit for each file the worktree holds otherwise than the index.
 *
 * pnpm reads the worktree, and a .gitattributes conversion, such as working-tree-encoding, eol,
 * ident or a filter, writes other bytes there than the check read. Any difference fails, a file
 * missing or of another type too, so no conversion passes unseen.
 */
const driftHits = async (top: string, files: readonly Indexed[]) => {
  const held = await Promise.all(files.map(file => isAsIndexed(top, file)));
  return files
    .filter((_, i) => held[i] === false)
    .map(({ path }): SupplyHit => ({ file: path, field: '', value: '', reason: DRIFT }));
};

// Every failure to read the worktree counts as a difference, so the check fails closed.
const isAsIndexed = async (top: string, { path, mode, bytes }: Indexed) => {
  const worktree = await $try(worktreeBytes(`${top}/${path}`, mode === LINK_MODE), {
    or: undefined,
    expected: anyError,
  });
  return worktree?.equals(bytes) === true;
};

// A symlink's target or a regular file's content; undefined when the path holds the other type.
const worktreeBytes = async (path: string, isLink: boolean) => {
  const stats = await lstat(path);
  if (isLink) return stats.isSymbolicLink() ? readlink(path, { encoding: 'buffer' }) : undefined;
  return stats.isFile() ? readFile(path) : undefined;
};
