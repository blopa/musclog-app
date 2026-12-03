const { enclosingFunction, isComponentOrHook, isStateSetter } = require('./reactAst');

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow setting state while a component or hook renders; such an update is dropped when React replays a skipped one',
    },
    schema: [],
    messages: {
      renderPhase:
        '`{{name}}()` sets state while rendering, and React drops that update when it replays one it skipped. State that follows a prop or another state is `useKeyedState(seed, deps)` (`useSubModalState(visible, initial)` for a sub-modal); a value computed from others is derived in render, not stored (docs/RESEARCH.md → Effects and refs).',
    },
  },
  create(context) {
    const { sourceCode } = context;

    return {
      CallExpression(node) {
        if (node.callee.type !== 'Identifier') {
          return;
        }

        const owner = enclosingFunction(node);

        if (!owner || !isComponentOrHook(owner) || !isStateSetter(sourceCode, node.callee)) {
          return;
        }

        context.report({ node, messageId: 'renderPhase', data: { name: node.callee.name } });
      },
    };
  },
};
