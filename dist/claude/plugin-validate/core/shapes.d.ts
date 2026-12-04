import type { Issue, Section } from '../types.ts';
/**
 * The absolute path of the one file a warning names, by the first shape its path and message match.
 *
 * @param warning - the warning, as the report holds it
 * @param section - the part of the report the warning stands in
 * @param root - the plugin root as validate was given it, absolute
 * @returns the file, or undefined when no shape matches the whole text
 * @example namedFile({ path: 'root', message: 'CLAUDE.md at the plugin root is ...', code: null }, section, root)
 */
export declare const namedFile: (warning: Issue, section: Section, root: string) => string | undefined;
