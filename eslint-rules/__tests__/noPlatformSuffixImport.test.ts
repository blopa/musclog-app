import { RuleTester } from 'eslint';

const rule = require('../no-platform-suffix-import');

const tester = new RuleTester({
  languageOptions: { parser: require('@typescript-eslint/parser') },
});

const errorFor = (platform: string) => ({ messageId: 'platformSuffix', data: { platform } });

tester.run('no-platform-suffix-import', rule, {
  valid: [
    { filename: 'components/Card.tsx', code: `import { Chart } from '@/components/Chart';` },
    { filename: 'components/Card.tsx', code: `import { web } from '@/utils/web';` },
    {
      filename: 'utils/installer.ts',
      code: `require('@nozbe/watermelondb/adapters/sqlite/makeDispatcher/index.native');`,
    },
    { filename: 'components/Card.tsx', code: `const load = (name: string) => import(name);` },
  ],
  invalid: [
    {
      filename: 'components/Card.tsx',
      code: `import { Chart } from '@/components/Chart.web';`,
      errors: [errorFor('web')],
    },
    {
      filename: 'services/prefill.ts',
      code: `import { health } from './health.ios';`,
      errors: [errorFor('ios')],
    },
    {
      filename: 'services/prefill.ios.ts',
      code: `import { health } from './health.ios';`,
      errors: [errorFor('ios')],
    },
    {
      filename: 'components/Card.web.tsx',
      code: `import { haptics } from '../utils/haptics.native.ts';`,
      errors: [errorFor('native')],
    },
    {
      filename: 'components/Card.tsx',
      code: `export * from './Card.android';`,
      errors: [errorFor('android')],
    },
    {
      filename: 'components/Card.tsx',
      code: `export { Card } from './Card.web';`,
      errors: [errorFor('web')],
    },
    {
      filename: 'components/Card.tsx',
      code: `const load = () => import('@/components/Chart.web');`,
      errors: [errorFor('web')],
    },
    {
      filename: 'components/Card.tsx',
      code: 'const chart = require(`@/components/Chart.web`);',
      errors: [errorFor('web')],
    },
    {
      filename: 'components/Card.tsx',
      code: `let chart: typeof import('@/components/Chart.web');`,
      errors: [errorFor('web')],
    },
  ],
});
