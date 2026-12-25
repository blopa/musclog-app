const PLATFORM_SPECIFIER = /^(?:\.|@\/).*\.(web|ios|android|native)(?:\.[cm]?[jt]sx?)?$/;

const staticString = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }

  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked;
  }

  return null;
};

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Import a module without its platform suffix' },
    schema: [],
    messages: {
      platformSuffix:
        "Drop '.{{platform}}' and let Metro pick the file. TypeScript reads the unsuffixed one, so it has to declare what you use.",
    },
  },
  create(context) {
    const check = (source) => {
      const platform = PLATFORM_SPECIFIER.exec(staticString(source) ?? '')?.[1];

      if (platform) {
        context.report({ node: source, messageId: 'platformSuffix', data: { platform } });
      }
    };

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.source),
      "CallExpression[callee.name='require']": (node) => check(node.arguments[0]),
    };
  },
};
