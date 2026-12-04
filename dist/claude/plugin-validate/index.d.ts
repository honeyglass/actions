import type { Finding } from './types.ts';
export type { Finding, IgnoreList, Issue, Report, Section } from './types.ts';
export { ReportSchema } from './core/report.ts';
export { ignoreListOf } from './core/ignore.ts';
export { findingsOf } from './core/verdict.ts';
/**
 * A finding as one line: its target, what it is, where, and the message in quotes.
 *
 * The target and the path are shown bare only when plain, and the message is always quoted with
 * each unsafe character escaped, so a text from validate forges no line of its own, and no line
 * starts with '::', which GitHub's runner reads as a workflow command.
 *
 * @param finding - the finding
 * @returns the line, without a newline
 * @example const lines = findings.map(findingLine)
 */
export declare const findingLine: (finding: Finding) => string;
