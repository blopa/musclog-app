function isCallable(type) {
  return type.isUnion() ? type.types.some(isCallable) : type.getCallSignatures().length > 0;
}

module.exports = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      functionStyle:
        'NativeWind drops a function `style` on phones, so none of it is applied (docs/FIXES.md). Pass a style object and use an `active:` class for press feedback.',
    },
  },
  create(context) {
    const services = context.sourceCode.parserServices;
    if (!services?.program) {
      return {};
    }

    return {
      'JSXAttribute[name.name="style"] > JSXExpressionContainer > .expression'(node) {
        if (isCallable(services.getTypeAtLocation(node))) {
          context.report({ node, messageId: 'functionStyle' });
        }
      },
    };
  },
};
