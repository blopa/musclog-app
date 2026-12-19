const { parseSync } = require('@babel/core');
const { readFileSync } = require('node:fs');
const { findPackageJSON } = require('node:module');
const path = require('node:path');

// Lucide includes aliases and renamed icons, so converting PascalCase to kebab-case
// would sometimes pick the wrong file. Read the installed ESM re-exports once per worker.
function getIconPaths() {
  const manifest = findPackageJSON('lucide-react-native', module.filename);
  const entry = path.resolve(path.dirname(manifest), require(manifest).module);
  const { program } = parseSync(readFileSync(entry, 'utf8'), { babelrc: false, configFile: false });
  const icons = new Map();

  for (const statement of program.body) {
    if (statement.type !== 'ExportNamedDeclaration') {
      continue;
    }

    const match = statement.source?.value.match(/^\.\/icons\/([^/]+)\.mjs$/);
    if (match) {
      for (const specifier of statement.specifiers) {
        if (specifier.local?.name === 'default') {
          icons.set(specifier.exported.name, `lucide-react-native/icons/${match[1]}`);
        }
      }
    }
  }

  return icons;
}

const icons = getIconPaths();
const dateFns = require('date-fns/package.json').exports;

// Metro bundles follow the entire package index even for a single named import, so the rewrite runs for every native and web-dev bundle.
module.exports = function barrelImports({ types: t }) {
  return {
    visitor: {
      ImportDeclaration(path) {
        const { node } = path;
        const source = node.source.value;
        if (
          node.importKind === 'type' ||
          (source !== 'lucide-react-native' && source !== 'date-fns')
        ) {
          return;
        }

        const imports = [];
        const remaining = [];
        for (const specifier of node.specifiers) {
          const name =
            t.isImportSpecifier(specifier) && specifier.importKind !== 'type'
              ? specifier.imported.name
              : undefined;
          if (source === 'lucide-react-native' && icons.has(name)) {
            imports.push(
              t.importDeclaration(
                [t.importDefaultSpecifier(specifier.local)],
                t.stringLiteral(icons.get(name))
              )
            );
          } else if (source === 'date-fns' && name && dateFns[`./${name}`]) {
            imports.push(t.importDeclaration([specifier], t.stringLiteral(`date-fns/${name}`)));
          } else {
            remaining.push(specifier);
          }
        }

        if (imports.length) {
          if (remaining.length) {
            imports.push(t.importDeclaration(remaining, node.source));
          }

          path.replaceWithMultiple(imports);
        }
      },
    },
  };
};
