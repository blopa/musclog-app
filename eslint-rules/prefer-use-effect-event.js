const EFFECT_HOOKS = new Set(['useEffect', 'useLayoutEffect']);

const isFunction = (node) =>
  node.type === 'ArrowFunctionExpression' ||
  node.type === 'FunctionExpression' ||
  node.type === 'FunctionDeclaration';

const hookName = (callee) => {
  if (callee.type === 'Identifier') {
    return callee.name;
  }

  return callee.type === 'MemberExpression' && callee.property.type === 'Identifier'
    ? callee.property.name
    : null;
};

const isEffectCallback = (fn) =>
  fn.parent?.type === 'CallExpression' &&
  fn.parent.arguments[0] === fn &&
  EFFECT_HOOKS.has(hookName(fn.parent.callee));

const isCurrentOf = (identifier) =>
  identifier.parent.type === 'MemberExpression' &&
  identifier.parent.object === identifier &&
  !identifier.parent.computed &&
  identifier.parent.property.type === 'Identifier' &&
  identifier.parent.property.name === 'current'
    ? identifier.parent
    : null;

const isSyncOnlyEffect = (effect) =>
  effect.body.type === 'BlockStatement' &&
  effect.body.body.length > 0 &&
  effect.body.body.every(
    (statement) =>
      statement.type === 'ExpressionStatement' &&
      statement.expression.type === 'AssignmentExpression' &&
      statement.expression.operator === '=' &&
      statement.expression.left.type === 'MemberExpression'
  );

const enclosingFunctions = (node) => {
  const chain = [];

  for (let current = node.parent; current; current = current.parent) {
    if (isFunction(current)) {
      chain.push(current);
    }
  }

  return chain;
};

module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Prefer useEffectEvent over a ref that an effect keeps in step with the latest value and only effects read',
    },
    schema: [],
    messages: {
      latestValue:
        '`{{name}}` only holds the latest value for effects to read. Use `useEffectEvent` instead of a ref that an effect keeps up to date. Keep the ref when the callback must be a stable function that is passed to a child or returned from a hook.',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (hookName(node.callee) !== 'useRef') {
          return;
        }

        const declarator = node.parent;

        if (declarator.type !== 'VariableDeclarator' || declarator.id.type !== 'Identifier') {
          return;
        }

        const [variable] = context.sourceCode.getDeclaredVariables(declarator);
        const uses = variable.references.filter(
          (reference) => reference.identifier !== declarator.id
        );
        let syncWrites = 0;
        let reads = 0;

        for (const { identifier } of uses) {
          const member = isCurrentOf(identifier);

          if (!member) {
            return;
          }

          const assignment = member.parent;

          if (assignment.type === 'AssignmentExpression' && assignment.left === member) {
            const statement = assignment.parent;
            const effect = statement.parent?.parent;

            if (
              statement.type !== 'ExpressionStatement' ||
              !effect ||
              !isFunction(effect) ||
              !isEffectCallback(effect) ||
              !isSyncOnlyEffect(effect)
            ) {
              return;
            }

            syncWrites += 1;
          } else {
            if (!enclosingFunctions(identifier).some(isEffectCallback)) {
              return;
            }

            reads += 1;
          }
        }

        if (syncWrites > 0 && reads > 0) {
          context.report({ node, messageId: 'latestValue', data: { name: declarator.id.name } });
        }
      },
    };
  },
};
