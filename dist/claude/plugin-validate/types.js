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
export {};
