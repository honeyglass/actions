import type { Finding, Report } from '../types.ts';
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
export declare const findingsOf: (report: Report, target: string, root: string, entries: readonly string[]) => Finding[];
