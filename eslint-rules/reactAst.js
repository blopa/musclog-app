const EFFECT_HOOKS = new Set(['useEffect', 'useLayoutEffect']);

const STATE_HOOKS = new Set([
  'useState',
  'useReducer',
  'useKeyedState',
  'useSubModalState',
  'useSubModalVisibility',
]);

const WRAPPERS = new Set(['memo', 'forwardRef']);

const isFunction = (node) =>
  node?.type === 'ArrowFunctionExpression' ||
  node?.type === 'FunctionExpression' ||
  node?.type === 'FunctionDeclaration';

const hookName = (callee) => {
  if (callee.type === 'Identifier') {
    return callee.name;
  }

  return callee.type === 'MemberExpression' && callee.property.type === 'Identifier'
    ? callee.property.name
    : null;
};

const resolveVariable = (sourceCode, identifier) => {
  for (let scope = sourceCode.getScope(identifier); scope; scope = scope.upper) {
    const variable = scope.set.get(identifier.name);

    if (variable) {
      return variable;
    }
  }

  return null;
};

const isStateSetter = (sourceCode, identifier) => {
  const definition = resolveVariable(sourceCode, identifier)?.defs[0];
  const declarator = definition?.node;

  return (
    definition?.type === 'Variable' &&
    declarator.id.type === 'ArrayPattern' &&
    declarator.id.elements[1] === definition.name &&
    declarator.init?.type === 'CallExpression' &&
    STATE_HOOKS.has(hookName(declarator.init.callee))
  );
};

const functionDefinition = (sourceCode, identifier) => {
  const definition = resolveVariable(sourceCode, identifier)?.defs[0];

  if (!definition) {
    return null;
  }

  if (definition.type === 'FunctionName') {
    return definition.node;
  }

  return definition.type === 'Variable' && isFunction(definition.node.init)
    ? definition.node.init
    : null;
};

const enclosingFunction = (node) => {
  for (let current = node.parent; current; current = current.parent) {
    if (isFunction(current)) {
      return current;
    }
  }

  return null;
};

const functionName = (fn) => {
  if (fn.id?.type === 'Identifier') {
    return fn.id.name;
  }

  return fn.parent?.type === 'VariableDeclarator' && fn.parent.id.type === 'Identifier'
    ? fn.parent.id.name
    : null;
};

const isWrappedComponent = (fn) =>
  fn.parent?.type === 'CallExpression' &&
  fn.parent.arguments[0] === fn &&
  WRAPPERS.has(hookName(fn.parent.callee));

const isComponentOrHook = (fn) => {
  const name = functionName(fn);

  return isWrappedComponent(fn) || (name !== null && /^(?:[A-Z]|use[A-Z0-9])/.test(name));
};

const isEffectCallback = (fn) =>
  fn.parent?.type === 'CallExpression' &&
  fn.parent.arguments[0] === fn &&
  EFFECT_HOOKS.has(hookName(fn.parent.callee));

module.exports = {
  EFFECT_HOOKS,
  enclosingFunction,
  functionDefinition,
  hookName,
  isComponentOrHook,
  isEffectCallback,
  isFunction,
  isStateSetter,
  resolveVariable,
};
