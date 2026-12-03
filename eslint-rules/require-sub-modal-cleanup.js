const { hookName } = require('./reactAst');

// A React Native <Modal> left visible after its parent modal closes stays as a native window that
// swallows every touch (a "ghost" modal), so state that opens a sub-modal must reset with its host.

const CONTAINER_MODALS = new Set(['FullScreenModal', 'CenteredModal', 'BaseModal', 'RNModal']);
const SUB_MODAL_STATE_HOOKS = new Set(['useSubModalVisibility', 'useSubModalState']);

const isSubModalComponent = (name) =>
  typeof name === 'string' &&
  name.endsWith('Modal') &&
  name.length > 5 &&
  !CONTAINER_MODALS.has(name);

const elementName = (name) => {
  if (name.type === 'JSXIdentifier') {
    return name.name;
  }

  return name.type === 'JSXMemberExpression' ? name.property.name : null;
};

const isKeyedOnVisible = (node) =>
  hookName(node.callee) === 'useKeyedState' &&
  node.arguments[1]?.type === 'ArrayExpression' &&
  node.arguments[1].elements.some(
    (element) => element?.type === 'Identifier' && element.name === 'visible'
  );

const resetsWithHost = (node) =>
  SUB_MODAL_STATE_HOOKS.has(hookName(node.callee)) || isKeyedOnVisible(node);

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Modal files that render sub-modals must reset the state that opens them when the host closes.',
    },
    schema: [],
    messages: {
      missingCleanup:
        'This modal renders <{{subModal}}> but nothing resets with the host. Hold the state that opens it with `useSubModalVisibility(visible)` or `useSubModalState(visible, initial)` instead of `useState`.',
    },
  },

  create(context) {
    if (!context.filename.match(/Modal\.[jt]sx?$/)) {
      return {};
    }

    const subModals = [];
    let hasReset = false;

    return {
      JSXOpeningElement(node) {
        const name = elementName(node.name);

        if (isSubModalComponent(name)) {
          subModals.push({ node, name });
        }
      },

      CallExpression(node) {
        if (resetsWithHost(node)) {
          hasReset = true;
        }
      },

      'Program:exit'() {
        if (subModals.length === 0 || hasReset) {
          return;
        }

        context.report({
          node: subModals[0].node,
          messageId: 'missingCleanup',
          data: { subModal: subModals[0].name },
        });
      },
    };
  },
};
