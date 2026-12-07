import { RuleTester } from 'eslint';

const rule = require('../prefer-early-return');

const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const ERROR = { messageId: 'preferEarly' };

tester.run('prefer-early-return', rule, {
  valid: [
    `function f() { if (!a) { return; } b(); c(); }`,
    `function f() { if (a) { b(); } }`,
    `function f() { if (a) { b(); } else { c(); } }`,
    `function f() { if (a) { b(); } c(); }`,
    `function f() { if (a) b(); }`,
    `const f = () => a && b();`,
    `function f() {}`,
    {
      code: `function f() { if (a) { b(); c(); } }`,
      options: [{ maximumStatements: 2 }],
    },
    `function f() { if (a) { if (b) { c(); d(); } } }`,
  ],
  invalid: [
    { code: `function f() { if (a) { b(); c(); } }`, errors: [ERROR] },
    { code: `const f = () => { if (a) { b(); c(); } };`, errors: [ERROR] },
    { code: `const f = function () { if (a) { b(); c(); } };`, errors: [ERROR] },
    { code: `class K { m() { if (a) { b(); c(); } } }`, errors: [ERROR] },
    { code: `const o = { m() { if (a) { b(); c(); } } };`, errors: [ERROR] },
    { code: `async function f() { if (a) { b(); c(); } }`, errors: [ERROR] },
    { code: `useEffect(() => { if (a) { b(); return () => c(); } }, []);`, errors: [ERROR] },
    { code: `function f() { 'worklet'; if (a) { b(); c(); } }`, errors: [ERROR] },
    {
      code: `function f() { if (a) { b(); } }`,
      options: [{ maximumStatements: 0 }],
      errors: [ERROR],
    },
    {
      code: `function f() { if (a) { b(); c(); d(); } }`,
      options: [{ maximumStatements: 2 }],
      errors: [ERROR],
    },
  ],
});
