import type { ChangedFileContent } from '../types.ts';
/**
 * A step's pin on one line, as Dependabot writes it: spaces, a list's dash or none, `uses: `, the
 * action as owner/name with a path below it or none, `@`, the commit's 40 lower-case hex digits,
 * and the comment of its version, `# v` and three numbers without a leading zero. No path segment
 * is `.` or `..`, and nothing stands after the version, a CR included.
 */
export declare const PIN_LINE: RegExp;
/**
 * One pin a step moves: the action as the step names it, owner/name with the path below it, and
 * the commit and the version of its comment at the parent and at the commit.
 */
export type PinMove = {
    name: string;
    from: {
        sha: string;
        version: string;
    };
    to: {
        sha: string;
        version: string;
    };
};
/**
 * Each pin the changed files move, in the order GitHub lists the files and the lines stand, each
 * named once; or the first reason a file changes more than pins: its parse, its line count, the
 * first changed line that is no pin of the same action, its documents.
 *
 * @param changes - the changed action files with their texts
 * @returns the moves, at least one per file, or the reason
 */
export declare const pinMovesOf: (changes: ChangedFileContent[]) => Promise<PinMove[] | string>;
