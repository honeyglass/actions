/**
 * The public types of the plugin validate check: what it reads from validate's report and what it
 * answers.
 *
 * Issue, Section, Report: a warning or error of `claude plugin validate --json`, the file it was
 * found in, and the report's parts the check decides by.
 * IgnoreList: the files a plugin's package.json lists, or why the list is refused.
 * Finding: one line of the verdict.
 *
 * @example import type { Finding } from '@honeyglass/actions/claude/plugin-validate'
 */
/** A warning or error: where in its file, its display text, which validate may cut, and its code. */
export type Issue = {
    path: string;
    message: string;
    code: string | null;
};
/** A part of the report: the file validate read, by its absolute path, and what it found there. */
export type Section = {
    file: string;
    errors: Issue[];
    warnings: Issue[];
};
/** The report's parts the check decides by: the manifest validate read, and every other file. */
export type Report = {
    manifest: Section;
    contents: Section[];
};
/**
 * The files `"claude-plugin-validate": { "ignore": [...] }` in a plugin's package.json lists, each
 * relative to the plugin root; or the reasons the list is refused, which then ignores nothing.
 */
export type IgnoreList = {
    entries: string[];
    problems: string[];
};
/**
 * One line of the verdict, by the target validate read: an error, a warning no entry allows, a
 * warning the entry `entry` allows, or a problem of the ignore list.
 */
export type Finding = {
    kind: 'error' | 'warning';
    target: string;
    issue: Issue;
} | {
    kind: 'ignored';
    target: string;
    issue: Issue;
    entry: string;
} | {
    kind: 'list';
    target: string;
    reason: string;
};
