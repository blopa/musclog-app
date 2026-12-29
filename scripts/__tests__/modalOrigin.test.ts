import { transformSync } from '@babel/core';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { isIosBundleCaller } from '../../babel.config';
import { MODAL_COMPONENTS } from '../modalOrigin';

const ROOT = path.resolve(__dirname, '../..');

function stamped(source: string, filename = 'components/modals/MealModal.tsx') {
  return transformSync(source, {
    filename: path.join(ROOT, filename),
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ['jsx', 'typescript'] },
    plugins: [require.resolve('../modalOrigin')],
  })!.code!;
}

function builtFor(platform: string) {
  return transformSync(
    'export const MealModal = () => <FullScreenModal visible={true}>x</FullScreenModal>;',
    {
      filename: path.join(ROOT, 'components/modals/MealModal.tsx'),
      cwd: ROOT,
      caller: { name: 'metro', platform } as never,
    }
  )!.code!;
}

function sourceFiles(directory: string): string[] {
  return readdirSync(path.join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
    const relative = `${directory}/${entry.name}`;

    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sourceFiles(relative);
    }

    return entry.name.endsWith('.tsx') ? [relative] : [];
  });
}

describe('modal origin stamp', () => {
  it('names the file and the element on every modal wrapper', () => {
    for (const component of MODAL_COMPONENTS) {
      expect(stamped(`<${component} visible />;`)).toContain(
        `modalOrigin="MealModal:${component}"`
      );
    }
  });

  it('drops the platform suffix and names an index route after its folder', () => {
    expect(stamped('<CenteredModal />;', 'components/theme/Sheet.ios.tsx')).toContain(
      'modalOrigin="Sheet:CenteredModal"'
    );
    expect(stamped('<CenteredModal />;', 'app/app/workout/index.tsx')).toContain(
      'modalOrigin="workout:CenteredModal"'
    );
  });

  it('keeps the origin a wrapper forwards, also through spread props', () => {
    expect(stamped('<Modal modalOrigin={modalOrigin} />;')).not.toContain('MealModal:Modal');
    expect(stamped('<Modal {...props} />;')).toMatch(
      /modalOrigin="MealModal:Modal" \{\.\.\.props\}/
    );
  });

  it('leaves other elements and dependencies alone', () => {
    expect(stamped('<View />;')).not.toContain('modalOrigin');
    expect(stamped('<Modal />;', 'node_modules/some-library/Sheet.tsx')).not.toContain(
      'modalOrigin'
    );
  });

  it('is built into the iOS app only', () => {
    expect(isIosBundleCaller({ name: 'metro', platform: 'ios' } as never)).toBe(true);
    expect(isIosBundleCaller({ name: 'babel-jest' } as never)).toBe(false);
    expect(builtFor('ios')).toContain('"MealModal:FullScreenModal"');
    expect(builtFor('android')).not.toContain('modalOrigin');
  });

  it('covers every component that presents the themed modal, and each one forwards it', () => {
    const files = [...sourceFiles('components'), ...sourceFiles('app')];
    const presenting = files.filter((file) =>
      /from '(@\/components\/theme|\.\/theme)\/Modal'/.test(
        readFileSync(path.join(ROOT, file), 'utf8')
      )
    );

    expect(presenting.length).toBeGreaterThan(0);

    for (const file of presenting) {
      expect(MODAL_COMPONENTS).toContain(path.basename(file, '.tsx'));
    }

    for (const component of MODAL_COMPONENTS.filter((name) => name !== 'Modal')) {
      const file = files.find((candidate) => candidate.endsWith(`/${component}.tsx`));

      expect({
        component,
        forwards: readFileSync(path.join(ROOT, file!), 'utf8').includes(
          'modalOrigin={modalOrigin}'
        ),
      }).toEqual({ component, forwards: true });
    }
  });
});
