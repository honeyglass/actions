import type { IgnoreList } from '../types.ts';
/**
 * The files the plugin's package.json lists as ignored, or the reasons the list is refused.
 *
 * @param root - the plugin root, absolute
 * @returns the entries as listed, or none with each problem
 * @example const list = await ignoreListOf(resolve('plugins/todo'))
 */
export declare const ignoreListOf: (root: string) => Promise<IgnoreList>;
