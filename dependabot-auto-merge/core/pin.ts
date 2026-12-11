/**
 * The pins a pull request's action files move, read from each file at the commit's parent and at
 * the commit.
 *
 * pinMovesOf: each pin a changed action file moves, in file and line order, each named once; or
 * the first reason a change is more than pins.
 * PinMove: one pin a step moves: the action as the step names it, and the commit and version
 * before and after.
 * PIN_LINE: the one form of a line that pins a step's action, Dependabot's.
 *
 * Both texts of a file are read in two views, and both must hold. The text: the same number of
 * lines, and each pair equal or two pin lines of the same action that differ in the commit and the
 * version alone, so nothing else changes, comments and spacing included. The documents: one YAML
 * document each, without an anchor, an alias or a merge key, equal once each step's `uses` at
 * `runs.steps` is cut at its `@`, and the steps whose `uses` changed are exactly the changed lines,
 * so each changed line is the value the runner resolves, and not a line of the same form inside a
 * script or at another key.
 *
 * @example const moves = await pinMovesOf(changes)
 */
import { quoted } from '@honeyglass/utils/ts';
import { actionYamlOf } from '../../supply-check/core/parse.ts';
import { isList, isMap, isSame } from '../../supply-check/core/values.ts';
import type { ChangedFileContent } from '../types.ts';

/**
 * A step's pin on one line, as Dependabot writes it: spaces, a list's dash or none, `uses: `, the
 * action as owner/name with a path below it or none, `@`, the commit's 40 lower-case hex digits,
 * and the comment of its version, `# v` and three numbers without a leading zero. No path segment
 * is `.` or `..`, and nothing stands after the version, a CR included.
 */
export const PIN_LINE =
  /^ *(?:- )?uses: ([A-Za-z0-9-]+(?:\/(?!\.\.?[/@])[A-Za-z0-9._-]+)+)@([0-9a-f]{40}) # v((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/;

/**
 * One pin a step moves: the action as the step names it, owner/name with the path below it, and
 * the commit and the version of its comment at the parent and at the commit.
 */
export type PinMove = {
  name: string;
  from: { sha: string; version: string };
  to: { sha: string; version: string };
};

/**
 * Each pin the changed files move, in the order GitHub lists the files and the lines stand, each
 * named once; or the first reason a file changes more than pins: its parse, its line count, the
 * first changed line that is no pin of the same action, its documents.
 *
 * @param changes - the changed action files with their texts
 * @returns the moves, at least one per file, or the reason
 */
export const pinMovesOf = async (changes: ChangedFileContent[]): Promise<PinMove[] | string> => {
  const moves: PinMove[] = [];
  for (const change of changes) {
    const found = await fileMovesOf(change);
    if (typeof found === 'string') return found;
    for (const move of found) if (moves.every(other => !isSame(other, move))) moves.push(move);
  }
  return moves;
};

// The pins one file moves, or the first reason it changes more.
const fileMovesOf = async ({ path, before, after }: ChangedFileContent) => {
  const file = quoted(path);
  const parent = await documentOf(before);
  if (typeof parent === 'string') return `${file} at the parent: ${parent}`;
  const commit = await documentOf(after);
  if (typeof commit === 'string') return `${file}: ${commit}`;
  const [olds, news] = [before.split('\n'), after.split('\n')];
  if (olds.length !== news.length)
    return `${file} holds ${news.length} lines, and ${olds.length} at the parent, and only a pin may change`;
  const moves: PinMove[] = [];
  for (const [at, line] of news.entries()) {
    const old = olds[at] ?? '';
    if (old === line) continue;
    const move = lineMove(old, line);
    if (typeof move === 'string') return `line ${at + 1} of ${file} ${move}`;
    moves.push(move);
  }
  if (moves.length === 0) return `${file} moves no pin`;
  const [was, now] = [usesOf(parent.document), usesOf(commit.document)];
  if (isSame(was.cut, now.cut) === false)
    return `${file} changes more than the uses of the steps at runs.steps`;
  const changed = now.uses.flatMap((uses, at) => (uses === was.uses[at] ? [] : [at]));
  const isEach =
    changed.length === moves.length &&
    moves.every(({ name, from, to }, at) => {
      const step = changed[at] ?? -1;
      return was.uses[step] === `${name}@${from.sha}` && now.uses[step] === `${name}@${to.sha}`;
    });
  return isEach ? moves : `${file} changes a pin line that is no step's uses at runs.steps`;
};

// How a changed line moves a pin: both lines pin the same action, and the commit and the version
// change together; else why not, after the line's number.
const lineMove = (old: string, line: string): PinMove | string => {
  const [was, now] = [PIN_LINE.exec(old), PIN_LINE.exec(line)];
  if (was === null || now === null)
    return 'is no pin of the form "uses: <owner>/<name>@<commit> # v<major>.<minor>.<patch>"';
  const [, name = '', fromSha = '', fromVersion = ''] = was;
  const [, , toSha = '', toVersion = ''] = now;
  // The text before the commit holds the indent, the dash and the action, which stay.
  if (old.slice(0, old.indexOf('@')) !== line.slice(0, line.indexOf('@')))
    return 'changes more than the commit and the version it pins';
  if (fromSha === toSha) return 'changes the version of its comment alone';
  return {
    name,
    from: { sha: fromSha, version: fromVersion },
    to: { sha: toSha, version: toVersion },
  };
};

// The one document of an action file's text, or why there is none.
const documentOf = async (text: string): Promise<{ document: unknown } | string> => {
  const documents = await actionYamlOf(text);
  if (typeof documents === 'string') return documents;
  if (documents.length !== 1)
    return `${documents.length} YAML documents, and an action file holds one`;
  return { document: documents[0] };
};

// The document with the `uses` of each step at runs.steps cut at its `@`, and those `uses` in step
// order, undefined for a step without one.
const usesOf = (document: unknown) => {
  const runs = isMap(document) ? document['runs'] : undefined;
  const steps = isMap(runs) ? runs['steps'] : undefined;
  if (isMap(document) === false || isMap(runs) === false || isList(steps) === false)
    return { cut: document, uses: [] };
  const uses = steps.map(step =>
    isMap(step) && typeof step['uses'] === 'string' ? step['uses'] : undefined,
  );
  const cut = steps.map((step, at) => {
    const value = uses[at];
    return value === undefined || isMap(step) === false
      ? step
      : { ...step, uses: value.split('@', 1)[0] };
  });
  return { cut: { ...document, runs: { ...runs, steps: cut } }, uses };
};
