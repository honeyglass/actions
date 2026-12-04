/**
 * The verdict on one report of validate: which errors and warnings fail, and which warnings the
 * ignore list allows.
 *
 * findingsOf: every error and warning of the report as a finding.
 *
 * Every error fails. A warning is ignored only when its code is null, its text has a shape that
 * names one file exactly, and that file is the plugin root joined with a listed entry. Any other
 * warning fails, the same rule as validate's --strict, minus the listed files.
 *
 * @example const findings = findingsOf(report, '.claude-plugin/plugin.json', root, entries)
 */
import { join } from 'node:path';
import type { Finding, Report } from '../types.ts';
import { namedFile } from './shapes.ts';

/**
 * Every error and warning of the report as a finding, in the report's order.
 *
 * @param report - the parsed report
 * @param target - the target as the finding shows it
 * @param root - the plugin root as validate was given it, absolute
 * @param entries - the ignore list's entries, relative to the root
 * @returns the findings; the verdict passes when each one is ignored
 * @example findingsOf(report, 'plugins/todo/.claude-plugin/plugin.json', root, ['types/claude-code.d.ts'])
 */
export const findingsOf = (
  report: Report,
  target: string,
  root: string,
  entries: readonly string[],
): Finding[] =>
  [report.manifest, ...report.contents].flatMap(section => [
    ...section.errors.map((issue): Finding => ({ kind: 'error', target, issue })),
    ...section.warnings.map((issue): Finding => {
      const file = issue.code === null ? namedFile(issue, section, root) : undefined;
      const entry = entries.find(listed => file !== undefined && join(root, listed) === file);
      return entry === undefined
        ? { kind: 'warning', target, issue }
        : { kind: 'ignored', target, issue, entry };
    }),
  ]);
