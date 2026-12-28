import ts from 'typescript';
import { relative, dirname, resolve } from 'node:path';

// Astro handles static HTML at export time. Apply the same URL mapping to
// client-rendered links, including elements that only appear after a click.
export function pageLinks() {
  return {
    name: 'double-marker-page-links',
    enforce: 'pre',
    transform(code, id) {
      if (!id.startsWith(resolve('src') + '/') || !id.endsWith('.tsx')) return;
      const tree = ts.createSourceFile(id, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const edits = [];
      function visit(node) {
        if (
          ts.isJsxAttribute(node) &&
          /^(href|src|poster|action)$/.test(node.name.getText(tree)) &&
          /^[a-z][\w-]*$/.test(node.parent.parent.tagName.getText(tree))
        ) {
          const init = node.initializer;
          const literal = init && ts.isStringLiteral(init);
          const expr = literal ? init : init && ts.isJsxExpression(init) && init.expression;
          if (expr) {
            edits.push([expr.getStart(tree), literal ? '{urlForSchool(' : 'urlForSchool(']);
            edits.push([expr.end, literal ? ')}' : ')']);
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(tree);
      if (!edits.length) return;
      for (const [pos, value] of edits.sort(([a], [b]) => b - a))
        code = code.slice(0, pos) + value + code.slice(pos);
      const path = relative(dirname(id), resolve('src/lib/host.ts'));
      return (
        'import {siteUrl as urlForSchool} from "' + (path.startsWith('.') ? path : './' + path) + '";\n' + code
      );
    },
  };
}
