#!/usr/bin/env node
/**
 * The plugin validate check as a program, the package's bin claude-plugin-validate: CI runs it on
 * each plugin root, and a caller's type refresh on its copy of the plugin.
 *
 * `[--claude <bin>] [--timeout-ms <ms>] -- <plugin root>...` runs
 * `<bin> plugin validate <target> --strict --json` on each root's .claude-plugin/plugin.json,
 * which validates the plugin manifest and every file of the plugin, and on its
 * .claude-plugin/marketplace.json where one exists, which validates the marketplace manifest
 * alone. The bin is the `claude` on PATH unless --claude names another, and each run may take
 * 60000 ms unless --timeout-ms names another limit.
 * Every error fails, and every warning unless it names exactly a file the root's package.json
 * lists under `"claude-plugin-validate": { "ignore": [...] }`.
 *
 * It prints one line per finding on stdout: each error, each failing warning, each ignored warning
 * with the entry that allowed it, and each problem of an ignore list. It exits 0 when every
 * warning was ignored, 1 for a failing finding, and 2 for a refusal on stderr, fenced off from
 * GitHub's workflow commands: arguments it does not take, a validate that did not run or exited
 * other than 0 or 1, ran past its limit, a report it could not read or whose exit it contradicts,
 * or a throw of its own.
 *
 * @example node dist/claude/plugin-validate/ci/index.js -- . plugins/todo
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { $try, isRefusal, parseJson, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { fenced } from '../../../supply-check/ci/fence.ts';
import { findingLine, findingsOf, ignoreListOf, ReportSchema } from '../index.ts';
import type { Finding, Report } from '../index.ts';

const STEP = 'claude plugin validate';
const USAGE = 'claude-plugin-validate [--claude <bin>] [--timeout-ms <ms>] -- <plugin root>...';
// The options the program takes, each at most once, with their defaults; any other is refused.
// 60 s is the limit a caller's type refresh gives its own validate run.
const OPTIONS = { '--claude': 'claude', '--timeout-ms': '60000' };
// The exit code of a refusal, apart from 1 for a failing finding, so a caller tells the two apart.
const REFUSED = 2;
// The largest report seen runs to 43 KB; a larger one than this fails the run, never the verdict.
const MAX_BUFFER = 64 * 1024 * 1024;
const PLUGIN = '.claude-plugin/plugin.json';
const MARKETPLACE = '.claude-plugin/marketplace.json';

/**
 * Runs the check on its arguments and answers the exit code: 2 for a refusal, 1 for a failing
 * finding, else 0.
 *
 * Every throw becomes a refusal of kind bug, so a crash never reads as a check that passed.
 *
 * @param args - the arguments after the program
 * @returns the exit code
 */
const main = async (args: readonly string[]) => {
  const { data, error } = await $try(findingsFor(args));
  const answer = error === null ? data : bugRefusal(error);
  if (isRefusal(answer)) {
    process.stderr.write(fenced(answer));
    return REFUSED;
  }
  for (const finding of answer) process.stdout.write(`${findingLine(finding)}\n`);
  return answer.every(({ kind }) => kind === 'ignored') ? 0 : 1;
};

// The findings of every root the arguments name, or the first refusal.
const findingsFor = async (args: readonly string[]): Promise<Finding[] | Refusal> => {
  const request = requestOf(args);
  if (request === undefined) return usageRefusal(args);
  const findings: Finding[] = [];
  for (const root of request.roots) {
    const found = await rootFindings(request, root);
    if (isRefusal(found)) return found;
    findings.push(...found);
  }
  return findings;
};

// How each validate runs: the bin, and how long one run may take.
type Run = { claude: string; timeoutMs: number };

// The options of OPTIONS, each at most once, then '--' and at least one root; undefined for any
// other list. The limit is a whole number of milliseconds above 0.
const requestOf = (args: readonly string[]): (Run & { roots: string[] }) | undefined => {
  const end = args.indexOf('--');
  const pairs = args.slice(0, end === -1 ? args.length : end);
  const named = new Map<string, string>();
  for (let at = 0; at < pairs.length; at += 2) {
    const [name = '', value = ''] = pairs.slice(at, at + 2);
    if (Object.hasOwn(OPTIONS, name) === false || value === '' || named.has(name)) return undefined;
    named.set(name, value);
  }
  const { '--claude': claude, '--timeout-ms': limit } = {
    ...OPTIONS,
    ...Object.fromEntries(named),
  };
  const roots = args.slice(end + 1);
  const isValid =
    end !== -1 && /^[1-9]\d{0,8}$/.test(limit) && roots.length > 0 && !roots.includes('');
  return isValid ? { claude, timeoutMs: Number(limit), roots } : undefined;
};

// The findings of one root: its ignore list's problems, then each target's errors and warnings.
// A refused list ignores nothing, so each warning still shows.
const rootFindings = async (run: Run, root: string): Promise<Finding[] | Refusal> => {
  const absolute = resolve(root);
  const list = await ignoreListOf(absolute);
  const findings: Finding[] = list.problems.map(reason => ({
    kind: 'list',
    target: join(root, 'package.json'),
    reason,
  }));
  const targets = existsSync(join(absolute, MARKETPLACE)) ? [PLUGIN, MARKETPLACE] : [PLUGIN];
  for (const target of targets) {
    const report = await reportOf(run, join(absolute, target));
    if (isRefusal(report)) return report;
    findings.push(...findingsOf(report, join(root, target), absolute, list.entries));
  }
  return findings;
};

/**
 * The report of `<claude> plugin validate <target> --strict --json`, or a refusal.
 *
 * With --strict validate exits 1 when it counts an error or a warning, and 0 when it counts none.
 * The check reads the manifest's and each file's part alone, so the exit must agree with them:
 * an exit 1 whose parts hold neither, or an exit 0 whose parts hold one, says validate counted
 * what the check does not read, or did not count what it reads. Either one refuses, as does any
 * other exit, a run past its limit, and a report that does not match its schema.
 */
const reportOf = async ({ claude, timeoutMs }: Run, target: string): Promise<Report | Refusal> => {
  const run = spawnSync(claude, ['plugin', 'validate', target, '--strict', '--json'], {
    encoding: 'utf8',
    maxBuffer: MAX_BUFFER,
    timeout: timeoutMs,
  });
  const what = `${quoted(claude)} plugin validate ${quoted(target)}`;
  if (run.error !== undefined && 'code' in run.error && run.error.code === 'ETIMEDOUT') {
    return { ...ASK, reason: `${what} did not end within ${timeoutMs} ms, so it gave no verdict` };
  }
  if (run.error !== undefined) {
    return { ...ASK, reason: `${what} could not run`, cause: run.error };
  }
  if (run.status !== 0 && run.status !== 1) {
    const exit = run.status === null ? `signal ${run.signal ?? 'none'}` : `exit ${run.status}`;
    return {
      ...ASK,
      reason: `${what} ended with ${exit}, so it gave no verdict`,
      cause: run.stderr,
    };
  }
  const report = await parseJson(run.stdout, ReportSchema);
  if (isRefusal(report)) {
    return {
      ...BROKEN,
      reason: `${what} printed a report the check cannot read`,
      cause: report.cause,
    };
  }
  const hasIssue = [report.manifest, ...report.contents].some(
    ({ errors, warnings }) => errors.length > 0 || warnings.length > 0,
  );
  if (hasIssue !== (run.status === 1)) {
    const parts = hasIssue ? 'hold an error or a warning' : 'hold neither an error nor a warning';
    return {
      ...BROKEN,
      reason: `${what} exited ${run.status}, but the parts the check reads ${parts}`,
    };
  }
  return report;
};

const ASK = {
  kind: 'ask',
  step: STEP,
  next: 'check that Claude Code is installed and runs, then run the check again',
} as const;

const BROKEN = {
  kind: 'bug',
  step: STEP,
  next: 'tell the user, who reports it at honeyglass/actions with the cause, as validate may have changed its report',
} as const;

const usageRefusal = (args: readonly string[]): Refusal => ({
  kind: 'fix',
  step: STEP,
  reason: `the arguments [${args.map(quoted).join(',')}] name no plugin root`,
  next: `run '${USAGE}'`,
});

// The maintainer's to fix: the check threw, so the plugins went unjudged.
const bugRefusal = (cause: Error): Refusal => ({
  kind: 'bug',
  step: STEP,
  reason: 'the check threw, so the plugins went unjudged',
  next: 'tell the user, who reports it at honeyglass/actions with the cause',
  cause,
});

process.exitCode = await main(process.argv.slice(2));
