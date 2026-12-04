/**
 * The public names of the plugin validate check, at the package's subpath
 * './claude/plugin-validate'.
 *
 * ReportSchema: the schema of validate's JSON report, for the parts the check decides by.
 * ignoreListOf: the files a plugin's package.json lists as ignored, or why the list is refused.
 * findingsOf: every error and warning of one report as a finding, ignored or failing.
 * findingLine: a finding as one line.
 * Issue, Section, Report, IgnoreList, Finding: what the check reads and answers.
 *
 * @example import { findingsOf, ignoreListOf } from '@honeyglass/actions/claude/plugin-validate'
 */
import { quoted, shown } from '@honeyglass/utils/ts';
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
export const findingLine = (finding: Finding) => {
  const target = shown(finding.target);
  if (finding.kind === 'list') return `${target}: ${finding.reason}`;
  const { path, message, code } = finding.issue;
  const at = `${shown(path)}${code === null ? '' : ` with code ${quoted(code)}`}`;
  const what =
    finding.kind === 'ignored'
      ? `ignored warning at ${at}, as the ignore list names ${shown(finding.entry)}`
      : `${finding.kind} at ${at}`;
  return `${target}: ${what}: ${quoted(message)}`;
};
