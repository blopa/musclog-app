module.exports = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      longBlock: 'Keep block comments short; put extended explanations in documentation.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type !== 'Block' || comment.loc.end.line - comment.loc.start.line < 4) {
            continue;
          }

          if (
            /\b(?:license|licence|copyright|SPDX-License-Identifier)\b|https?:\/\/|(?:eslint|prettier|@ts-|@jest-)/i.test(
              comment.value
            )
          ) {
            continue;
          }

          context.report({ loc: comment.loc, messageId: 'longBlock' });
        }
      },
    };
  },
};
