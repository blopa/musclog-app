const DEFAULT_MAXIMUM_STATEMENTS = 1;

module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Prefer an early return over a function body that is one `if` wrapping all of its work.',
    },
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
    const maximumStatements = context.options[0]?.maximumStatements ?? DEFAULT_MAXIMUM_STATEMENTS;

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

      if (only.consequent.body.length > maximumStatements) {
        context.report({ node: only, messageId: 'preferEarly' });
      }
    };

    return {
      FunctionDeclaration: check,
      FunctionExpression: check,
      ArrowFunctionExpression: check,
    };
  },
};
