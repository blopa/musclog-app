/**
 * close-host-after-nested-modals
 *
 * Flags a modal rendered inside another modal whose callback closes the host modal directly.
 * On iOS that closes both in one commit, and a host that is unmounted with a modal still on
 * top of it leaves an empty full-screen modal over the app. Route the close through
 * useCloseAfterNestedModals and wrap the nested modals in NestedModalScope (docs/FIXES.md).
 */

const MODAL_LIKE = /(Modal|Sheet|PopUp|PopUpMenu|Shell)$/;
const FUNCTION_TYPES = new Set(['ArrowFunctionExpression', 'FunctionExpression']);

function jsxName(node) {
  const name = node.openingElement.name;

  if (name.type === 'JSXIdentifier') {
    return name.name;
  }

  if (name.type === 'JSXMemberExpression') {
    return name.property.name;
  }

  return '';
}

function callsAny(node, names) {
  let found = false;
  const visit = (current) => {
    if (found || !current || typeof current.type !== 'string') {
      return;
    }

    if (
      current.type === 'CallExpression' &&
      current.callee.type === 'Identifier' &&
      names.has(current.callee.name)
    ) {
      found = true;
      return;
    }

    for (const key of Object.keys(current)) {
      if (key === 'parent') {
        continue;
      }

      const value = current[key];
      if (Array.isArray(value)) {
        value.forEach(visit);
      } else if (value && typeof value.type === 'string') {
        visit(value);
      }
    }
  };

  visit(node);

  return found;
}

function localFunction(init) {
  if (!init) {
    return null;
  }

  if (FUNCTION_TYPES.has(init.type)) {
    return init;
  }

  if (
    init.type === 'CallExpression' &&
    init.callee.type === 'Identifier' &&
    init.callee.name === 'useCallback' &&
    init.arguments[0] &&
    FUNCTION_TYPES.has(init.arguments[0].type)
  ) {
    return init.arguments[0];
  }

  return null;
}

function hostClosers(component) {
  const param = component.params[0];
  if (
    !param ||
    param.type !== 'ObjectPattern' ||
    !param.properties.some((p) => p.type === 'Property' && p.key.name === 'onClose')
  ) {
    return null;
  }

  const locals = [];
  const collect = (node) => {
    if (!node || typeof node.type !== 'string') {
      return;
    }

    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') {
      const fn = localFunction(node.init);
      if (fn) {
        locals.push({ name: node.id.name, fn });
      }
    } else if (node.type === 'FunctionDeclaration' && node.id) {
      locals.push({ name: node.id.name, fn: node });
    }

    if (
      node !== component &&
      (FUNCTION_TYPES.has(node.type) || node.type === 'FunctionDeclaration')
    ) {
      return;
    }

    for (const key of Object.keys(node)) {
      if (key === 'parent') {
        continue;
      }

      const value = node[key];
      if (Array.isArray(value)) {
        value.forEach(collect);
      } else if (value && typeof value.type === 'string') {
        collect(value);
      }
    }
  };

  collect(component.body);

  const names = new Set(['onClose']);
  let grew = true;
  while (grew) {
    grew = false;
    for (const { name, fn } of locals) {
      if (!names.has(name) && callsAny(fn.body, names)) {
        names.add(name);
        grew = true;
      }
    }
  }

  return names;
}

function enclosingComponent(node) {
  let current = node.parent;
  let found = null;
  while (current) {
    if (FUNCTION_TYPES.has(current.type) || current.type === 'FunctionDeclaration') {
      found = current;
    }

    current = current.parent;
  }

  return found;
}

function isNested(element, component) {
  let current = element.parent;
  while (current && current !== component) {
    if (current.type === 'JSXElement' && MODAL_LIKE.test(jsxName(current))) {
      return true;
    }

    current = current.parent;
  }

  return false;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Close a host modal only after the modals nested in it have left (iOS).',
    },
    messages: {
      direct:
        '"{{name}}" closes the host modal from inside a nested modal. Use useCloseAfterNestedModals and NestedModalScope so the nested modal leaves first (docs/FIXES.md).',
    },
    schema: [],
  },
  create(context) {
    const cache = new Map();

    return {
      JSXElement(node) {
        if (!MODAL_LIKE.test(jsxName(node))) {
          return;
        }

        const component = enclosingComponent(node);
        if (!component || !isNested(node, component)) {
          return;
        }

        if (!cache.has(component)) {
          cache.set(component, hostClosers(component));
        }

        const names = cache.get(component);
        if (!names) {
          return;
        }

        for (const attribute of node.openingElement.attributes) {
          if (
            attribute.type !== 'JSXAttribute' ||
            attribute.value?.type !== 'JSXExpressionContainer'
          ) {
            continue;
          }

          const expression = attribute.value.expression;
          const direct = expression.type === 'Identifier' && names.has(expression.name);
          const wrapped = FUNCTION_TYPES.has(expression.type) && callsAny(expression.body, names);
          if (direct || wrapped) {
            context.report({
              node: attribute,
              messageId: 'direct',
              data: { name: attribute.name.name },
            });
          }
        }
      },
    };
  },
};
