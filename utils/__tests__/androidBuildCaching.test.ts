import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const { COMPILE_JOBS_PROPERTY } = require('../../plugins/withNativeBuildJobPools');

const LOCAL_SCRIPT = 'scripts/run-eas-local-android-build.sh';
const CI_SETUP = '.github/actions/setup-android-build/action.yml';

describe('Android build speed settings', () => {
  it('raises the compile jobs through the property the job pool block reads', () => {
    expect(read(LOCAL_SCRIPT)).toContain(`export ORG_GRADLE_PROJECT_${COMPILE_JOBS_PROPERTY}=`);
  });

  it.each([LOCAL_SCRIPT, CI_SETUP])(
    'compiles C and C++ through ccache, whatever the directory, in %s',
    (file) => {
      const source = read(file);

      for (const variable of [
        'CMAKE_C_COMPILER_LAUNCHER',
        'CMAKE_CXX_COMPILER_LAUNCHER',
        'CCACHE_BASEDIR',
        'CCACHE_NOHASHDIR',
      ]) {
        expect(source).toContain(variable);
      }
    }
  );

  it('keeps the compiler cache between CI runs', () => {
    expect(read(CI_SETUP)).toContain('path: ~/.cache/ccache');
  });
});
