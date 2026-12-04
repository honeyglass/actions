/**
 * The file a warning of `claude plugin validate` names, read from the exact shape of its text.
 *
 * namedFile: the absolute path of the one file a warning names, or undefined when its text has no
 * known shape.
 *
 * SHAPES is a definition: the warnings Claude Code 2.1.336's validate writes about one file, as
 * its bundle builds their text. Each shape is anchored at both ends, so a message validate cut
 * ('… [+N chars]'), one with a line break, or one of any other shape names no file, and its warning
 * is never ignored. A new shape is added here only for a template of validate's own.
 *
 * @example const file = namedFile(warning, section, '/work/plugin')
 */
import { join } from 'node:path';
import type { Issue, Section } from '../types.ts';

type Shape = {
  // the warning's path, which says where in its file validate found it
  path: RegExp;
  // the whole message
  message: RegExp;
  // the absolute file the match names, or undefined when the section contradicts it
  fileOf: (match: RegExpExecArray, section: Section, root: string) => string | undefined;
};

const SHAPES: readonly Shape[] = [
  // A hooks module's type check met a file past validate's read limit:
  // `not type-checked: ${folder}: ${file} is over ${limit} bytes and was not read`, the folder the
  // plugin root's name, the file its absolute path. A folder's name holds no '/', so the file
  // starts at the first ': /', and it ends where the fixed tail at the message's end starts.
  {
    path: /^modules\./,
    message: /^not type-checked: [^/]*: (\/.*) is over [1-9]\d* bytes and was not read$/,
    fileOf: ([, file = '']) => file,
  },
  // A context file at the plugin root, such as CLAUDE.md, which a session does not load:
  // `${name} at the plugin root is not loaded as project context. ${advice}`. validate keeps the
  // file as the section's own, so the name counts only when that file is the root's file of
  // this name.
  {
    path: /^root$/,
    message:
      /^([^/]+) at the plugin root is not loaded as project context\. (?:To ship context with your plugin, use a skill \(skills\/<name>\/SKILL\.md\) instead\.|Remove it from the plugin root\.)$/,
    fileOf: ([, name = ''], section, root) => {
      const file = join(root, name);
      return section.file === file ? file : undefined;
    },
  },
];

/**
 * The absolute path of the one file a warning names, by the first shape its path and message match.
 *
 * @param warning - the warning, as the report holds it
 * @param section - the part of the report the warning stands in
 * @param root - the plugin root as validate was given it, absolute
 * @returns the file, or undefined when no shape matches the whole text
 * @example namedFile({ path: 'root', message: 'CLAUDE.md at the plugin root is ...', code: null }, section, root)
 */
export const namedFile = (warning: Issue, section: Section, root: string) => {
  for (const shape of SHAPES) {
    if (shape.path.test(warning.path) === false) continue;
    const match = shape.message.exec(warning.message);
    if (match !== null) return shape.fileOf(match, section, root);
  }
  return undefined;
};
