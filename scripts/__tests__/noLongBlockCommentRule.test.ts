/* eslint-disable @typescript-eslint/no-require-imports */
const { Linter } = require('eslint');
const rule = require('../../eslint-rules/no-long-block-comment');

function lint(comment: string) {
  return new Linter().verify(`${comment}\nconst x = 1;`, [
    { plugins: { local: { rules: { comment: rule } } }, rules: { 'local/comment': 'error' } },
  ]);
}

test('rejects a long block comment', () => {
  expect(lint('/**\n * One\n * Two\n * Three\n */')).toEqual([
    expect.objectContaining({ ruleId: 'local/comment' }),
  ]);
});

test.each([
  '/**\n * Short external constraint: Hermes lacks this feature.\n */',
  '/**\n * SPDX-License-Identifier: MIT\n * One\n * Two\n */',
  '/**\n * https://example.com/spec\n * One\n * Two\n */',
  '/*\n * eslint-disable some-rule\n * One\n * Two\n */',
])('allows a short note or an exempt comment', (comment) => {
  expect(lint(comment)).toEqual([]);
});
