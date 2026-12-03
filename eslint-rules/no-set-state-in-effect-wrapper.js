const EFFECT_HOOKS = new Set(['useEffect', 'useLayoutEffect']);
const SETTER = /^set[A-Z0-9]/;
const TIMERS = new Set(['setTimeout', 'setInterval', 'setImmediate']);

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

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow wrapping a state setter in a local function that an effect calls synchronously',
    },
    schema: [],
    messages: {
      wrapper:
        '`{{name}}()` sets state synchronously inside this effect, which react-hooks/set-state-in-effect cannot see through a local function. Derive the value during render, set it in the event handler that causes it, or use useOnChange; a justified one-off takes an eslint-disable naming the reason.',
    },
  },
  create(context) {
    const { visitorKeys } = context.sourceCode;

    const walkOwnCode = (root, visit) => {
      const step = (node) => {
        if (!node || typeof node.type !== 'string') {
          return;
        }

        visit(node);

        if (node !== root && isFunction(node)) {
          return;
        }

        for (const key of visitorKeys[node.type] ?? []) {
          const child = node[key];

          if (Array.isArray(child)) {
            child.forEach(step);
          } else if (child) {
            step(child);
          }
        }
      };

      step(root);
    };

    const setsStateSynchronously = (helper) => {
      if (helper.async) {
        return false;
      }

      let found = false;

      walkOwnCode(helper.body, (node) => {
        if (
          node.type === 'CallExpression' &&
          node.callee.type === 'Identifier' &&
          SETTER.test(node.callee.name) &&
          !TIMERS.has(node.callee.name)
        ) {
          found = true;
        }
      });

      return found;
    };

    return {
      CallExpression(node) {
        if (!EFFECT_HOOKS.has(hookName(node.callee))) {
          return;
        }

        const effect = node.arguments[0];

        if (!effect || !isFunction(effect)) {
          return;
        }

        const helpers = new Map();

        walkOwnCode(effect.body, (inner) => {
          if (
            inner.type === 'VariableDeclarator' &&
            inner.id.type === 'Identifier' &&
            inner.init &&
            isFunction(inner.init)
          ) {
            helpers.set(inner.id.name, inner.init);
          }

          if (inner.type === 'FunctionDeclaration' && inner.id) {
            helpers.set(inner.id.name, inner);
          }
        });

        walkOwnCode(effect.body, (inner) => {
          if (inner.type !== 'CallExpression') {
            return;
          }

          if (inner.callee.type === 'Identifier' && helpers.has(inner.callee.name)) {
            if (setsStateSynchronously(helpers.get(inner.callee.name))) {
              context.report({
                node: inner,
                messageId: 'wrapper',
                data: { name: inner.callee.name },
              });
            }

            return;
          }

          if (isFunction(inner.callee) && setsStateSynchronously(inner.callee)) {
            context.report({ node: inner, messageId: 'wrapper', data: { name: 'this function' } });
          }
        });
      },
    };
  },
};
