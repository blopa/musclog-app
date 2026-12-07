import { RuleTester } from 'eslint';

const rule = require('../prefer-early-return');

const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const ERROR = { messageId: 'preferEarly' };

const guarded = (guard: string, body: string) => `if (${guard}) {\nreturn;\n}\n\n${body}`;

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
    {
      code: `function f() { if (a) { b(); c(); } }`,
      output: `function f() { ${guarded('!a', 'b(); c();')} }`,
      errors: [ERROR],
    },
    {
      code: `const f = () => { if (a) { b(); c(); } };`,
      output: `const f = () => { ${guarded('!a', 'b(); c();')} };`,
      errors: [ERROR],
    },
    {
      code: `const f = function () { if (a) { b(); c(); } };`,
      output: `const f = function () { ${guarded('!a', 'b(); c();')} };`,
      errors: [ERROR],
    },
    {
      code: `class K { m() { if (a) { b(); c(); } } }`,
      output: `class K { m() { ${guarded('!a', 'b(); c();')} } }`,
      errors: [ERROR],
    },
    {
      code: `const o = { m() { if (a) { b(); c(); } } };`,
      output: `const o = { m() { ${guarded('!a', 'b(); c();')} } };`,
      errors: [ERROR],
    },
    {
      code: `async function f() { if (a) { b(); c(); } }`,
      output: `async function f() { ${guarded('!a', 'b(); c();')} }`,
      errors: [ERROR],
    },
    {
      code: `useEffect(() => { if (a) { b(); return () => c(); } }, []);`,
      output: `useEffect(() => { ${guarded('!a', 'b(); return () => c();')} }, []);`,
      errors: [ERROR],
    },
    {
      code: `function f() { 'worklet'; if (a) { b(); c(); } }`,
      output: `function f() { 'worklet'; ${guarded('!a', 'b(); c();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a) { b(); } }`,
      output: `function f() { ${guarded('!a', 'b();')} }`,
      options: [{ maximumStatements: 0 }],
      errors: [ERROR],
    },
    {
      code: `function f() { if (a) { b(); c(); d(); } }`,
      output: `function f() { ${guarded('!a', 'b(); c(); d();')} }`,
      options: [{ maximumStatements: 2 }],
      errors: [ERROR],
    },
    {
      code: `function f() { if (!a) { b(); c(); } }`,
      output: `function f() { ${guarded('a', 'b(); c();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a === 1) { b(); c(); } }`,
      output: `function f() { ${guarded('a !== 1', 'b(); c();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a != null) { b(); c(); } }`,
      output: `function f() { ${guarded('a == null', 'b(); c();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if ((a ?? b) === c) { d(); e(); } }`,
      output: `function f() { ${guarded('(a ?? b) !== c', 'd(); e();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a && b) { c(); d(); } }`,
      output: `function f() { ${guarded('!a || !b', 'c(); d();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a || b) { c(); d(); } }`,
      output: `function f() { ${guarded('!a && !b', 'c(); d();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a && (b || c)) { d(); e(); } }`,
      output: `function f() { ${guarded('!a || !b && !c', 'd(); e();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if ((a || b) && c) { d(); e(); } }`,
      output: `function f() { ${guarded('!a && !b || !c', 'd(); e();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a && (b ?? c)) { d(); e(); } }`,
      output: `function f() { ${guarded('!a || !(b ?? c)', 'd(); e();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (typeof a === 'string' && a.length > 0) { b(); c(); } }`,
      output: `function f() { ${guarded("typeof a !== 'string' || !(a.length > 0)", 'b(); c();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (!(a && b)) { c(); d(); } }`,
      output: `function f() { ${guarded('a && b', 'c(); d();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a < b) { c(); d(); } }`,
      output: `function f() { ${guarded('!(a < b)', 'c(); d();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a ?? b) { c(); d(); } }`,
      output: `function f() { ${guarded('!(a ?? b)', 'c(); d();')} }`,
      errors: [ERROR],
    },
    {
      code: `async function f() { if (await a()) { b(); c(); } }`,
      output: `async function f() { ${guarded('!(await a())', 'b(); c();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a ? b : c) { d(); e(); } }`,
      output: `function f() { ${guarded('!(a ? b : c)', 'd(); e();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a.b?.c) { d(); e(); } }`,
      output: `function f() { ${guarded('!a.b?.c', 'd(); e();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a) { // keep\n b(); c(); } }`,
      output: `function f() { ${guarded('!a', '// keep\n b(); c();')} }`,
      errors: [ERROR],
    },
    {
      code: `function f() { if (a /* why */ && b) { c(); d(); } }`,
      output: null,
      errors: [ERROR],
    },
    {
      code: `function f() { if (x) { const x = 1; use(x); } }`,
      output: null,
      errors: [ERROR],
    },
    {
      code: `function f(a) { if (b) { const a = 1; use(a); } }`,
      output: null,
      errors: [ERROR],
    },
  ],
});
