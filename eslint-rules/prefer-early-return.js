const DEFAULT_MAXIMUM_STATEMENTS = 1;

const INVERTED_EQUALITY = { '===': '!==', '!==': '===', '==': '!=', '!=': '==' };

const NEGATABLE_AS_IS = new Set([
  'Identifier',
  'MemberExpression',
  'CallExpression',
  'ChainExpression',
  'ThisExpression',
  'Literal',
  'TSNonNullExpression',
]);

const kindOf = (node) => {
  if (node.type === 'LogicalExpression') {
    if (node.operator === '&&') {
      return 'and';
    }

    return node.operator === '||' ? 'or' : 'low';
  }

  const isOperand =
    NEGATABLE_AS_IS.has(node.type) ||
    node.type === 'BinaryExpression' ||
    node.type === 'UnaryExpression' ||
    node.type === 'TSAsExpression';

  return isOperand ? 'atom' : 'low';
};

const wrapFor = (operator, { text, kind }) => {
  const needsParens = operator === '&&' ? kind !== 'atom' && kind !== 'and' : kind === 'low';

  return needsParens ? `(${text})` : text;
};

const negate = (node, sourceCode) => {
  if (node.type === 'UnaryExpression' && node.operator === '!') {
    return { text: sourceCode.getText(node.argument), kind: kindOf(node.argument) };
  }

  if (node.type === 'BinaryExpression' && INVERTED_EQUALITY[node.operator]) {
    const operator = sourceCode.getFirstTokenBetween(
      node.left,
      node.right,
      (token) => token.type === 'Punctuator' && token.value === node.operator
    );
    const text = sourceCode.getText(node);
    const start = operator.range[0] - node.range[0];
    const end = operator.range[1] - node.range[0];

    return {
      text: `${text.slice(0, start)}${INVERTED_EQUALITY[node.operator]}${text.slice(end)}`,
      kind: 'atom',
    };
  }

  if (node.type === 'LogicalExpression' && (node.operator === '&&' || node.operator === '||')) {
    const operator = node.operator === '&&' ? '||' : '&&';
    const left = negate(node.left, sourceCode);
    const right = negate(node.right, sourceCode);

    return {
      text: `${wrapFor(operator, left)} ${operator} ${wrapFor(operator, right)}`,
      kind: operator === '||' ? 'or' : 'and',
    };
  }

  const text = sourceCode.getText(node);

  return { text: NEGATABLE_AS_IS.has(node.type) ? `!${text}` : `!(${text})`, kind: 'atom' };
};

module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Prefer an early return over a function body that is one `if` wrapping all of its work.',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: { maximumStatements: { type: 'integer', minimum: 0 } },
        additionalProperties: false,
      },
    ],
    messages: {
      preferEarly:
        'This function is one `if` around all of its work. Invert the condition and return early.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;
    const maximumStatements = context.options[0]?.maximumStatements ?? DEFAULT_MAXIMUM_STATEMENTS;

    const isSafeToHoist = (fn, statement) => {
      const commentsInside = sourceCode.getCommentsInside(statement).length;
      if (commentsInside !== sourceCode.getCommentsInside(statement.consequent).length) {
        return false;
      }

      const blockScope = sourceCode.scopeManager.acquire(statement.consequent);
      if (!blockScope) {
        return true;
      }

      const declared = new Set(blockScope.variables.map((variable) => variable.name));
      const functionScope = sourceCode.scopeManager.acquire(fn, true);
      const collidesWithParameter = [...declared].some((name) => functionScope?.set.has(name));
      const shadowsTest = sourceCode
        .getTokens(statement.test)
        .some((token) => token.type === 'Identifier' && declared.has(token.value));

      return !collidesWithParameter && !shadowsTest;
    };

    const check = (node) => {
      if (node.body.type !== 'BlockStatement') {
        return;
      }

      const statements = node.body.body.filter((statement) => !statement.directive);
      if (statements.length !== 1) {
        return;
      }

      const [only] = statements;
      if (
        only.type !== 'IfStatement' ||
        only.alternate ||
        only.consequent.type !== 'BlockStatement'
      ) {
        return;
      }

      if (only.consequent.body.length <= maximumStatements) {
        return;
      }

      context.report({
        node: only,
        messageId: 'preferEarly',
        fix: isSafeToHoist(node, only)
          ? (fixer) => {
              const body = sourceCode.text
                .slice(only.consequent.range[0] + 1, only.consequent.range[1] - 1)
                .trim();
              const guard = negate(only.test, sourceCode).text;

              return fixer.replaceText(only, `if (${guard}) {\nreturn;\n}\n\n${body}`);
            }
          : null,
      });
    };

    return {
      FunctionDeclaration: check,
      FunctionExpression: check,
      ArrowFunctionExpression: check,
    };
  },
};
