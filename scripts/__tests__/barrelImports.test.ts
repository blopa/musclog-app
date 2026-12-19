import { transformSync } from '@babel/core';
import type { ImportDeclaration } from '@babel/types';
import { isBarrelRewriteCaller } from '../../babel.config';

function importsFor(source: string) {
  const result = transformSync(source, {
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ['typescript'] },
    plugins: [require.resolve('../barrelImports')],
    ast: true,
  });

  return result!
    .ast!.program.body.filter(
      (node): node is ImportDeclaration => node.type === 'ImportDeclaration'
    )
    .map(({ source, importKind, specifiers }) => ({
      source: source.value,
      importKind,
      specifiers,
    }));
}

describe('barrel import rewrites', () => {
  it('resolves Lucide aliases to default exports and keeps local names', () => {
    const imports = importsFor(
      "import { LucideScale as ScaleIcon, ArrowDownToLine as Download } from 'lucide-react-native';"
    );

    expect(imports).toMatchObject([
      {
        source: 'lucide-react-native/icons/scale',
        specifiers: [{ type: 'ImportDefaultSpecifier', local: { name: 'ScaleIcon' } }],
      },
      {
        source: 'lucide-react-native/icons/arrow-down-to-line',
        specifiers: [{ type: 'ImportDefaultSpecifier', local: { name: 'Download' } }],
      },
    ]);
  });

  it('preserves type imports, non-icon exports and namespace imports', () => {
    const imports = importsFor(`
      import type { LucideIcon } from 'lucide-react-native';
      import { type IconNode, LucideProvider, Activity } from 'lucide-react-native';
      import * as Icons from 'lucide-react-native';
    `);

    expect(imports).toMatchObject([
      { source: 'lucide-react-native', importKind: 'type' },
      { source: 'lucide-react-native/icons/activity' },
      {
        source: 'lucide-react-native',
        specifiers: [
          { importKind: 'type', imported: { name: 'IconNode' } },
          { imported: { name: 'LucideProvider' } },
        ],
      },
      { source: 'lucide-react-native', specifiers: [{ type: 'ImportNamespaceSpecifier' }] },
    ]);
  });

  it('keeps date-fns functions as named imports with their original aliases', () => {
    expect(importsFor("import { format as pretty, addDays } from 'date-fns';")).toMatchObject([
      {
        source: 'date-fns/format',
        specifiers: [{ imported: { name: 'format' }, local: { name: 'pretty' } }],
      },
      { source: 'date-fns/addDays', specifiers: [{ imported: { name: 'addDays' } }] },
    ]);
  });
});

describe('barrel rewrite caller rule', () => {
  it.each([
    ['metro android dev', { name: 'metro', platform: 'android', isDev: true }, true],
    ['metro android release', { name: 'metro', platform: 'android', isDev: false }, true],
    ['metro ios release', { name: 'metro', platform: 'ios', isDev: false }, true],
    [
      'metro ios node_modules',
      { name: 'metro', platform: 'ios', isDev: false, isNodeModule: true },
      true,
    ],
    ['metro web dev', { name: 'metro', platform: 'web', isDev: true, isNodeModule: false }, true],
    [
      'metro web release',
      { name: 'metro', platform: 'web', isDev: false, isNodeModule: false },
      false,
    ],
    [
      'metro web dev node_modules',
      { name: 'metro', platform: 'web', isDev: true, isNodeModule: true },
      false,
    ],
    ['babel-jest', { name: 'babel-jest' }, false],
    ['no caller', undefined, false],
  ])('%s', (_label, caller, expected) => {
    expect(isBarrelRewriteCaller(caller)).toBe(expected);
  });
});
