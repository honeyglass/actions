/**
 * The plugin validate check through the package's bin claude-plugin-validate, with a fake `claude`
 * that answers each target with a prepared report and exit code.
 *
 * Each case builds plugin roots in a temp folder, runs the file the bin names with node and
 * `--claude <fake>`, as pnpm's shim runs it, and asserts the exit code and the lines. The real
 * warnings are the texts Claude Code 2.1.336's validate wrote for stamina, lean-code and lab's
 * compactor, show-impact and todo, with each plugin's root in place of its path.
 * Run with `pnpm test`, which runs the committed build in 'dist/'.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readRefusal } from '@honeyglass/utils/ts';
import { z } from 'zod';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MANIFEST = z
  .object({ bin: z.object({ 'claude-plugin-validate': z.string() }) })
  .parse(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')));
const BIN = join(ROOT, MANIFEST.bin['claude-plugin-validate']);
// Its real path, as Node's working folder is one, and a relative root resolves against it.
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'plugin-validate.')));
after(() => rmSync(scratch, { recursive: true, force: true }));

const STEP = 'claude plugin validate';
const PLUGIN = '.claude-plugin/plugin.json';
const MARKETPLACE = '.claude-plugin/marketplace.json';
const TYPES = 'types/claude-code.d.ts';
const CONTEXT_ADVICE =
  'at the plugin root is not loaded as project context. To ship context with your plugin, use a skill (skills/<name>/SKILL.md) instead.';

type Issue = { path: string; message: string; code: string | null };
type Section = { file: string; errors?: Issue[]; warnings?: Issue[] };
// What the fake answers a target: its exit and report, or no end at all when it hangs.
type Answer = { status: number; stdout: string; hangs?: boolean };

// A plugin root named `name` in a fresh folder, with its manifest and each file written.
const plugin = (name: string, files: Record<string, string> = {}) => {
  const root = join(mkdtempSync(join(scratch, 'repo.')), name);
  for (const [path, text] of Object.entries({ [PLUGIN]: '{}\n', ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

// package.json with the given value under the check's key.
const listing = (value: unknown) => `${JSON.stringify({ 'claude-plugin-validate': value })}\n`;
const ignoring = (...entries: string[]) => listing({ ignore: entries });

// The report validate writes for a target, with the plugin manifest and the given sections.
const report = (root: string, sections: Section[], manifest: Section = { file: '' }) =>
  JSON.stringify({
    success: true,
    strict: false,
    target: join(root, PLUGIN),
    manifest: { type: 'plugin', errors: [], warnings: [], ...manifest, file: join(root, PLUGIN) },
    contents: sections.map(section => ({ type: 'hooks', errors: [], warnings: [], ...section })),
    directory: null,
  });

// The type check's warning about `file` below the root, as validate writes it.
const typeWarning = (root: string, file = TYPES): Issue => ({
  path: 'modules../register.ts',
  message: `not type-checked: ${root.split('/').at(-1) ?? ''}: ${root}/${file} is over 1048576 bytes and was not read`,
  code: null,
});
const hooksWith = (root: string, ...warnings: Issue[]): Section => ({
  file: join(root, 'hooks/hooks.json'),
  warnings,
});
// The section validate writes for a context file at the root, such as CLAUDE.md.
const contextSection = (root: string, name: string): Section => ({
  file: join(root, name),
  warnings: [{ path: 'root', message: `${name} ${CONTEXT_ADVICE}`, code: null }],
});

// A fake `claude` that answers `plugin validate <target> --strict --json` from `answers` by target, logs
// each argument list, and exits 3 on any other list.
const fakeClaude = (answers: Record<string, Answer>) => {
  const dir = mkdtempSync(join(scratch, 'claude.'));
  const file = join(dir, 'claude');
  const log = join(dir, 'log');
  writeFileSync(
    file,
    `#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
const answers = ${JSON.stringify(answers)};
const args = process.argv.slice(2);
appendFileSync(${JSON.stringify(log)}, JSON.stringify(args) + '\\n');
const [command, sub, target, strict, json] = args;
const answer = command === 'plugin' && sub === 'validate' && strict === '--strict' && json === '--json' && args.length === 5 ? answers[target] : undefined;
if (answer === undefined) process.exitCode = 3;
else if (answer.hangs) setInterval(() => {}, 1000);
else {
  process.stdout.write(answer.stdout);
  process.exitCode = answer.status;
}
`,
    { mode: 0o755 },
  );
  const calls = () =>
    readFileSync(log, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line): unknown => JSON.parse(line));
  return { file, calls };
};

// The bin run with node in `cwd` on the roots, after the options: its exit code, stdout lines
// and stderr.
const check = (claude: string, roots: string[], cwd = scratch, options: string[] = []) => {
  const args = [BIN, '--claude', claude, ...options, '--', ...roots];
  const { status, stdout, stderr } = spawnSync('node', args, { cwd, encoding: 'utf8' });
  return { status, lines: stdout.split('\n').filter(Boolean), stderr };
};

// The answers for roots whose plugin.json report holds the given sections, with the exit --strict
// gives: 1 when a section holds an error or a warning, else 0.
const passing = (...roots: [string, Section[]][]) =>
  Object.fromEntries(
    roots.map(([root, sections]) => [
      join(root, PLUGIN),
      { status: sections.some(isIssued) ? 1 : 0, stdout: report(root, sections) },
    ]),
  );
const isIssued = ({ errors = [], warnings = [] }: Section) => errors.length + warnings.length > 0;

// The kind and step of the refusal on stderr, the text between its stop-commands lines.
const refusalOf = (stderr: string) => {
  const found = readRefusal(stderr.split('\n').slice(1, -2).join('\n'));
  return found === undefined ? undefined : { kind: found.kind, step: found.step };
};

// What each line is: an ignored warning, a failing warning or an error; a list's line as it is.
const kindsOf = (lines: string[]) =>
  lines.map(line => /: (ignored warning|warning|error) at /.exec(line)?.[1] ?? line);

describe('a plugin whose warnings all name listed files', () => {
  test('passes and names the entry that allowed each warning', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const claude = fakeClaude(passing([root, [hooksWith(root, typeWarning(root))]]));
    const answer = check(claude.file, [root]);
    assert.equal(answer.status, 0);
    assert.deepEqual(kindsOf(answer.lines), ['ignored warning']);
    assert.match(answer.lines[0] ?? '', /as the ignore list names types\/claude-code\.d\.ts: /);
    assert.deepEqual(claude.calls(), [
      ['plugin', 'validate', join(root, PLUGIN), '--strict', '--json'],
    ]);
  });

  test('passes two plugins that each have such a warning', () => {
    const roots = ['compactor', 'todo'].map(name =>
      plugin(name, { 'package.json': ignoring(TYPES), [TYPES]: '' }),
    );
    const claude = fakeClaude(
      passing(
        ...roots.map((root): [string, Section[]] => [root, [hooksWith(root, typeWarning(root))]]),
      ),
    );
    const answer = check(claude.file, roots);
    assert.equal(answer.status, 0);
    assert.deepEqual(kindsOf(answer.lines), ['ignored warning', 'ignored warning']);
  });

  // The warnings validate wrote for each real plugin, its root put in for its path.
  const REAL: [string, string[], [string, string, string][]][] = [
    [
      'stamina',
      [TYPES],
      [
        [
          'hooks/hooks.json',
          'modules../dashboard.tsx',
          'not type-checked: stamina: ${root}/types/claude-code.d.ts is over 1048576 bytes and was not read',
        ],
      ],
    ],
    [
      'lean-code',
      [TYPES, 'CLAUDE.md'],
      [
        [
          'CLAUDE.md',
          'root',
          'CLAUDE.md at the plugin root is not loaded as project context. To ship context with your plugin, use a skill (skills/<name>/SKILL.md) instead.',
        ],
        [
          'hooks/hooks.json',
          'modules../register.ts',
          'not type-checked: lean-code: ${root}/types/claude-code.d.ts is over 1048576 bytes and was not read',
        ],
      ],
    ],
    [
      'compactor',
      [TYPES],
      [
        [
          'hooks/hooks.json',
          'modules../register.ts',
          'not type-checked: compactor: ${root}/types/claude-code.d.ts is over 1048576 bytes and was not read',
        ],
      ],
    ],
    [
      'show-impact',
      [TYPES],
      [
        [
          'hooks/hooks.json',
          'modules../register.ts',
          'not type-checked: show-impact: ${root}/types/claude-code.d.ts is over 1048576 bytes and was not read',
        ],
      ],
    ],
    [
      'todo',
      [TYPES],
      [
        [
          'hooks/hooks.json',
          'modules../register.ts',
          'not type-checked: todo: ${root}/types/claude-code.d.ts is over 1048576 bytes and was not read',
        ],
      ],
    ],
  ];
  for (const [name, entries, warnings] of REAL) {
    test(`passes ${name} with its real warnings and its list`, () => {
      const files = Object.fromEntries(entries.map(entry => [entry, '']));
      const root = plugin(name, { 'package.json': ignoring(...entries), ...files });
      const sections = warnings.map(([file, path, message]) => ({
        file: join(root, file),
        warnings: [{ path, message: message.replace('${root}', root), code: null }],
      }));
      const answer = check(fakeClaude(passing([root, sections])).file, [root]);
      assert.equal(answer.status, 0, answer.lines.join('\n'));
      assert.deepEqual(
        kindsOf(answer.lines),
        warnings.map(() => 'ignored warning'),
      );
    });
  }

  test('validates the marketplace manifest too where the root holds one, without --strict', () => {
    const root = plugin('stamina', { [MARKETPLACE]: '{}\n' });
    const claude = fakeClaude({
      ...passing([root, []]),
      [join(root, MARKETPLACE)]: { status: 0, stdout: report(root, []) },
    });
    const answer = check(claude.file, [root]);
    assert.deepEqual(answer, { status: 0, lines: [], stderr: '' });
    assert.deepEqual(claude.calls(), [
      ['plugin', 'validate', join(root, PLUGIN), '--strict', '--json'],
      ['plugin', 'validate', join(root, MARKETPLACE), '--strict', '--json'],
    ]);
  });

  test('passes a plugin without package.json that has no warning', () => {
    const root = plugin('bare');
    const answer = check(fakeClaude(passing([root, []])).file, [root]);
    assert.deepEqual(answer, { status: 0, lines: [], stderr: '' });
  });

  test('shows a relative root as given', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const claude = fakeClaude(passing([root, [hooksWith(root, typeWarning(root))]]));
    const answer = check(claude.file, ['todo'], dirname(root));
    assert.equal(answer.status, 0);
    assert.match(answer.lines[0] ?? '', /^todo\/\.claude-plugin\/plugin\.json: ignored warning/);
  });
});

describe('a warning no entry allows', () => {
  test('fails when the same warning names an unlisted file', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const warning = typeWarning(root, 'types/claude-code-tools.d.ts');
    const answer = check(fakeClaude(passing([root, [hooksWith(root, warning)]])).file, [root]);
    assert.equal(answer.status, 1);
    assert.deepEqual(kindsOf(answer.lines), ['warning']);
  });

  test('fails a listed and an unlisted warning, and shows both', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const sections = [hooksWith(root, typeWarning(root), typeWarning(root, 'hooks/big.ts'))];
    const answer = check(fakeClaude(passing([root, sections])).file, [root]);
    assert.equal(answer.status, 1);
    assert.deepEqual(kindsOf(answer.lines), ['ignored warning', 'warning']);
  });

  test('fails a warning when the plugin has no list', () => {
    const root = plugin('todo', { 'package.json': '{ "private": true }\n', [TYPES]: '' });
    const answer = check(fakeClaude(passing([root, [hooksWith(root, typeWarning(root))]])).file, [
      root,
    ]);
    assert.equal(answer.status, 1);
    assert.deepEqual(kindsOf(answer.lines), ['warning']);
  });

  test('fails a message validate cut', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const { message } = typeWarning(root);
    const cut = { ...typeWarning(root), message: `${message.slice(0, -30)}… [+30 chars]` };
    const answer = check(fakeClaude(passing([root, [hooksWith(root, cut)]])).file, [root]);
    assert.equal(answer.status, 1);
    assert.deepEqual(kindsOf(answer.lines), ['warning']);
  });

  test('fails a warning whose code is not null, and shows the code', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const coded = { ...typeWarning(root), code: 'TOO_LARGE' };
    const answer = check(fakeClaude(passing([root, [hooksWith(root, coded)]])).file, [root]);
    assert.equal(answer.status, 1);
    assert.match(
      answer.lines[0] ?? '',
      /: warning at modules\.\.\/register\.ts with code "TOO_LARGE": /,
    );
  });

  test('fails a listed file named in another spelling of its path', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const warning = typeWarning(root, `types/../${TYPES}`);
    const answer = check(fakeClaude(passing([root, [hooksWith(root, warning)]])).file, [root]);
    assert.equal(answer.status, 1);
  });

  test('fails a known text under another path of the warning', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const moved = { ...typeWarning(root), path: 'root' };
    const answer = check(fakeClaude(passing([root, [hooksWith(root, moved)]])).file, [root]);
    assert.equal(answer.status, 1);
  });

  test('fails a context file warning whose section names another file', () => {
    const root = plugin('lean-code', { 'package.json': ignoring('CLAUDE.md'), 'CLAUDE.md': '' });
    const section = { ...contextSection(root, 'CLAUDE.md'), file: join(root, 'README.md') };
    const answer = check(fakeClaude(passing([root, [section]])).file, [root]);
    assert.equal(answer.status, 1);
    assert.deepEqual(kindsOf(answer.lines), ['warning']);
  });

  test('fails a context file the list does not name', () => {
    const root = plugin('lean-code', { 'package.json': ignoring('CLAUDE.md'), 'CLAUDE.md': '' });
    const answer = check(
      fakeClaude(passing([root, [contextSection(root, 'CLAUDE.local.md')]])).file,
      [root],
    );
    assert.equal(answer.status, 1);
  });

  test('fails a warning in the manifest the same way', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const manifest = { file: '', warnings: [{ path: 'name', message: 'odd', code: null }] };
    const claude = fakeClaude({
      [join(root, PLUGIN)]: { status: 1, stdout: report(root, [], manifest) },
    });
    const answer = check(claude.file, [root]);
    assert.equal(answer.status, 1);
    assert.deepEqual(kindsOf(answer.lines), ['warning']);
  });
});

describe('an error', () => {
  test('fails whatever the list names', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
    const error = {
      path: 'name',
      message: 'Invalid input: expected string, received number',
      code: null,
    };
    const claude = fakeClaude({
      [join(root, PLUGIN)]: { status: 1, stdout: report(root, [], { file: '', errors: [error] }) },
    });
    const answer = check(claude.file, [root]);
    assert.equal(answer.status, 1);
    assert.deepEqual(kindsOf(answer.lines), ['error']);
  });
});

describe('a report the check cannot read', () => {
  const NO_CODE = (root: string) =>
    report(root, [{ file: join(root, 'x'), warnings: [{ path: 'x', message: 'y' } as Issue] }]);
  const cases: [string, (root: string) => Answer, string][] = [
    [
      'a report that is no JSON',
      () => ({ status: 0, stdout: 'Validating plugin manifest' }),
      'bug',
    ],
    ['an exit 0 without a report', () => ({ status: 0, stdout: '' }), 'bug'],
    ['a report whose issue has no code', root => ({ status: 0, stdout: NO_CODE(root) }), 'bug'],
    // validate counted an issue outside the parts the check reads, or skipped --strict on them
    [
      'an exit 1 whose parts hold neither an error nor a warning',
      root => ({ status: 1, stdout: report(root, []) }),
      'bug',
    ],
    [
      'an exit 0 whose parts hold a warning',
      root => ({ status: 0, stdout: report(root, [hooksWith(root, typeWarning(root))]) }),
      'bug',
    ],
    ['validate exit 2', () => ({ status: 2, stdout: '' }), 'ask'],
  ];
  for (const [name, answerOf, kind] of cases) {
    test(`refuses ${name}`, () => {
      const root = plugin('todo', { 'package.json': ignoring(TYPES), [TYPES]: '' });
      const answer = check(fakeClaude({ [join(root, PLUGIN)]: answerOf(root) }).file, [root]);
      assert.equal(answer.status, 2);
      assert.deepEqual(answer.lines, []);
      assert.deepEqual(refusalOf(answer.stderr), { kind, step: STEP });
    });
  }

  test('refuses a validate that runs past its limit', () => {
    const root = plugin('todo');
    const claude = fakeClaude({ [join(root, PLUGIN)]: { status: 0, stdout: '', hangs: true } });
    const answer = check(claude.file, [root], scratch, ['--timeout-ms', '500']);
    assert.equal(answer.status, 2);
    assert.deepEqual(refusalOf(answer.stderr), { kind: 'ask', step: STEP });
  });

  test('refuses a claude that does not exist', () => {
    const answer = check(join(scratch, 'no-claude'), [plugin('todo')]);
    assert.equal(answer.status, 2);
    assert.deepEqual(refusalOf(answer.stderr), { kind: 'ask', step: STEP });
  });
});

describe('an ignore list the check refuses', () => {
  // The root's warning about types/claude-code.d.ts fails beside the list's own line.
  const refusedList = (root: string, problem: RegExp) => {
    const answer = check(fakeClaude(passing([root, [hooksWith(root, typeWarning(root))]])).file, [
      root,
    ]);
    assert.equal(answer.status, 1);
    assert.match(answer.lines[0] ?? '', problem);
    assert.deepEqual(kindsOf(answer.lines.slice(1)), ['warning']);
  };

  for (const entry of [
    '../outside.d.ts',
    'types/../types/claude-code.d.ts',
    './types/claude-code.d.ts',
    '/etc/hosts',
    'types//claude-code.d.ts',
    '',
  ]) {
    test(`refuses the entry ${JSON.stringify(entry)}, which is no plain relative path`, () => {
      const root = plugin('todo', { 'package.json': ignoring(entry, TYPES), [TYPES]: '' });
      refusedList(
        root,
        /package\.json: claude-plugin-validate\.ignore lists .*, which is no plain path/,
      );
    });
  }

  test('refuses an entry that is a symlink leaving the root', () => {
    const outside = plugin('outside', { [TYPES]: '' });
    const root = plugin('todo', { 'package.json': ignoring(TYPES) });
    mkdirSync(join(root, 'types'));
    symlinkSync(join(outside, TYPES), join(root, TYPES));
    refusedList(root, /, which resolves outside the plugin root$/);
  });

  // The second case of the same cause: the entry is no symlink, a folder on its way is one.
  test('refuses an entry whose folder is a symlink leaving the root', () => {
    const outside = plugin('outside', { [TYPES]: '' });
    const root = plugin('todo', { 'package.json': ignoring(TYPES) });
    symlinkSync(join(outside, 'types'), join(root, 'types'));
    refusedList(root, /, which resolves outside the plugin root$/);
  });

  test('refuses a package.json that is a symlink leaving the root', () => {
    const outside = plugin('outside', { 'package.json': ignoring(TYPES) });
    const root = plugin('todo', { [TYPES]: '' });
    symlinkSync(join(outside, 'package.json'), join(root, 'package.json'));
    refusedList(root, /package\.json: package\.json resolves outside the plugin root$/);
  });

  test('refuses an entry whose file does not exist', () => {
    const root = plugin('todo', { 'package.json': ignoring(TYPES) });
    refusedList(root, /, which does not resolve$/);
  });

  for (const [name, text] of [
    ['an ignore that is no list', listing({ ignore: TYPES })],
    ['a key without ignore', listing({})],
    ['a key with another field', listing({ ignore: [TYPES], extra: true })],
    ['a key that is null', listing(null)],
    ['a key that is a list', listing([TYPES])],
    ['an entry that is no string', listing({ ignore: [1] })],
    ['a package.json that is no JSON', '{ "claude-plugin-validate": '],
  ] as const) {
    test(`refuses ${name}`, () => {
      const root = plugin('todo', { 'package.json': text, [TYPES]: '' });
      refusedList(root, /package\.json: package\.json holds no claude-plugin-validate of the form/);
    });
  }
});

describe('the arguments', () => {
  for (const args of [
    [],
    ['--'],
    ['.'],
    ['--claude'],
    ['--claude', '', '--', '.'],
    ['--', ''],
    ['--claude', 'a', '--claude', 'b', '--', '.'],
    ['--timeout-ms', '0', '--', '.'],
    ['--timeout-ms', '1.5', '--', '.'],
    ['--strict', 'x', '--', '.'],
  ]) {
    test(`refuses ${JSON.stringify(args)}`, () => {
      const { status, stderr } = spawnSync('node', [BIN, ...args], {
        cwd: scratch,
        encoding: 'utf8',
      });
      assert.equal(status, 2);
      assert.deepEqual(refusalOf(stderr), { kind: 'fix', step: STEP });
    });
  }
});
