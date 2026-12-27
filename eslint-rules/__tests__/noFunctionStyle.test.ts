import path from 'node:path';

import { RuleTester } from 'eslint';

const rule = require('../no-function-style');

const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    parserOptions: {
      ecmaFeatures: { jsx: true },
      projectService: { allowDefaultProject: ['*.tsx'] },
      tsconfigRootDir: path.resolve(__dirname, '../..'),
    },
  },
});

const ERROR = { messageId: 'functionStyle' };
const filename = path.resolve(__dirname, '../../fixture.tsx');
const inFile = (code: string) => ({ code, filename });

tester.run('no-function-style', rule, {
  valid: [
    inFile(`const a = <Pressable style={{ opacity: 1 }} />;`),
    inFile(
      `declare const on: boolean; const a = <Pressable style={[on ? { opacity: 1 } : null]} />;`
    ),
    inFile(`const getStyle = () => ({ opacity: 1 }); const a = <Pressable style={getStyle()} />;`),
    inFile(`const a = <List getItemStyle={() => null} />;`),
  ],
  invalid: [
    { ...inFile(`const a = <Pressable style={() => ({ opacity: 1 })} />;`), errors: [ERROR] },
    {
      ...inFile(
        `const a = <Pressable style={({ pressed }: { pressed: boolean }) => [pressed]} />;`
      ),
      errors: [ERROR],
    },
    {
      ...inFile(`const pressedStyle = () => ({}); const a = <Pressable style={pressedStyle} />;`),
      errors: [ERROR],
    },
    {
      ...inFile(
        `declare const style: { opacity: number } | (() => object); const a = <Pressable style={style} />;`
      ),
      errors: [ERROR],
    },
  ],
});
