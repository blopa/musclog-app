const {
  EFFECT_HOOKS,
  functionDefinition,
  hookName,
  isFunction,
  isStateSetter,
} = require('./reactAst');

const contains = (outer, inner) =>
  inner.range[0] >= outer.range[0] && inner.range[1] <= outer.range[1];

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow wrapping a state setter in a local function that an effect calls synchronously',
    },
    schema: [
      {
        type: 'object',
        properties: { checkAsyncPrefix: { type: 'boolean' } },
        additionalProperties: false,
      },
    ],
    messages: {
      wrapper:
        '`{{name}}()` sets state synchronously inside this effect (for an async function: before its first await), which react-hooks/set-state-in-effect cannot see through a local function. Derive the value during render, set it in the event handler that causes it, or keep it in useKeyedState; a justified one-off takes an eslint-disable naming the reason.',
    },
  },
  create(context) {
    const { sourceCode } = context;
    const { visitorKeys } = sourceCode;
    const checkAsyncPrefix = context.options[0]?.checkAsyncPrefix !== false;

    const ownCalls = (root) => {
      const calls = [];
      const step = (node) => {
        if (!node || typeof node.type !== 'string') {
          return;
        }

        if (node.type === 'CallExpression') {
          calls.push(node);
        }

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
      return calls;
    };

    const helperInside = (identifier, effect) => {
      const helper = functionDefinition(sourceCode, identifier);

      return helper && contains(effect, helper) ? helper : null;
    };

    const firstAwaitEnd = (fn) => {
      if (!fn.async) {
        return Infinity;
      }

      let end = Infinity;
      const step = (node) => {
        if (!node || typeof node.type !== 'string') {
          return;
        }

        if (node.type === 'AwaitExpression') {
          end = Math.min(end, node.range[1]);
        }

        if (node !== fn.body && isFunction(node)) {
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

      step(fn.body);
      return end;
    };

    const setsStateSynchronously = (fn, effect, seen) => {
      if (seen.has(fn) || (fn.async && !checkAsyncPrefix)) {
        return false;
      }

      seen.add(fn);

      const awaitEnd = firstAwaitEnd(fn);

      return ownCalls(fn.body).some((call) => {
        if (call.callee.type !== 'Identifier' || call.range[1] > awaitEnd) {
          return false;
        }

        if (isStateSetter(sourceCode, call.callee)) {
          return true;
        }

        const helper = helperInside(call.callee, effect);
        return helper !== null && setsStateSynchronously(helper, effect, seen);
      });
    };

    return {
      CallExpression(node) {
        if (!EFFECT_HOOKS.has(hookName(node.callee))) {
          return;
        }

        const effect = node.arguments[0];

        if (!isFunction(effect)) {
          return;
        }

        for (const call of ownCalls(effect.body)) {
          if (call.callee.type === 'Identifier') {
            const helper = helperInside(call.callee, effect);

            if (helper && setsStateSynchronously(helper, effect, new Set())) {
              context.report({
                node: call,
                messageId: 'wrapper',
                data: { name: call.callee.name },
              });
            }
          } else if (
            isFunction(call.callee) &&
            setsStateSynchronously(call.callee, effect, new Set())
          ) {
            context.report({ node: call, messageId: 'wrapper', data: { name: 'this function' } });
          }
        }
      },
    };
  },
};
