/**
 * The documents of a YAML text as plain values, or why the check cannot read them.
 *
 * yamlOf, workflowYamlOf: the one place the supply check reads YAML through the yaml package, for
 * a file pnpm reads and for a workflow file.
 *
 * pnpm writes no anchor, alias or merge key, and a merge key can hold a resolution beside the one
 * the check reads, so each refuses the file before a value is read. A workflow file is refused for
 * the same, and for an explicit tag, by which GitHub may read a value otherwise than the yaml
 * package. A reason names yaml's code and position alone, never its message, as CI prints it.
 *
 * @example const documents = await yamlOf(text);
 */
import { $try, anyError } from '@honeyglass/utils/ts';
import { isScalar, parseAllDocuments, visit } from 'yaml';

// The documents of a YAML text as plain values, or why the check cannot read them; reading one
// nested past the stack throws, and counts as unreadable.
export const yamlOf = (text: string) =>
  $try(() => valuesOf(text, shortcutsIn, 'which pnpm never writes'), {
    or: 'YAML the check could not read whole',
    expected: anyError,
  });

// The documents of a workflow file as plain values, or why the check cannot read them: yamlOf's
// refusals, and an explicit tag such as !!binary or !x.
export const workflowYamlOf = (text: string) =>
  $try(
    () =>
      valuesOf(
        text,
        document => [...shortcutsIn(document), ...tagsIn(document)],
        'which the check does not read in a workflow',
      ),
    { or: 'YAML the check could not read whole', expected: anyError },
  );

const valuesOf = (
  text: string,
  refusedIn: (document: Parameters<typeof visit>[0]) => string[],
  why: string,
): unknown[] | string => {
  const documents = parseAllDocuments(text, { merge: false });
  const [error] = documents.flatMap(document => document.errors);
  if (error !== undefined) return `YAML with an error (${codeAt(error)})`;
  const [refused] = documents.flatMap(document => refusedIn(document));
  if (refused !== undefined) return `YAML with ${refused}, ${why}`;
  return documents.map(document => {
    const value: unknown = document.toJS();
    return value;
  });
};

// A YAML error by yaml's closed fields, its code and where it starts. Its message quotes the text,
// which CI prints, so a CR there could start a line GitHub's runner reads as a workflow command.
const codeAt = ({
  code,
  linePos,
}: {
  code: string;
  linePos?: readonly { line: number; col: number }[];
}) => {
  const start = linePos?.[0];
  return start === undefined ? code : `${code} at line ${start.line}, column ${start.col}`;
};

/**
 * The anchors, aliases and merge keys of a document, YAML's ways to let one value stand twice.
 *
 * pnpm writes none, and a merge key can hold a resolution beside the one the check reads, so each
 * refuses the file before a value is read. Their names stay out of the hit, which CI prints.
 */
const shortcutsIn = (document: Parameters<typeof visit>[0]) => {
  const found: string[] = [];
  visit(document, {
    Alias: () => {
      found.push('an alias');
    },
    Node: (_, node) => {
      if (node.anchor !== undefined) found.push('an anchor');
    },
    Pair: (_, pair) => {
      if (isScalar(pair.key) && pair.key.value === '<<') found.push('a merge key <<');
    },
  });
  return found;
};

// The explicit tags of a document, each a node the source names a tag for; an implicit tag the
// yaml package resolves itself leaves a node's tag unset. Their names stay out of the hit.
const tagsIn = (document: Parameters<typeof visit>[0]) => {
  const found: string[] = [];
  visit(document, {
    Node: (_, node) => {
      if (node.tag !== undefined) found.push('an explicit tag');
    },
  });
  return found;
};
