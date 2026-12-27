/* global __dirname */
const noJsxLogical = require('./no-jsx-logical-expression');
const preferReactLazy = require('./prefer-react-lazy');
const noReactLazy = require('./no-react-lazy');
const noThemeImport = require('./no-theme-import');
const requireSubModalCleanup = require('./require-sub-modal-cleanup');
const noSiblingModals = require('./no-sibling-modals');
const closeHostAfterNestedModals = require('./close-host-after-nested-modals');
const noKeyboardAwareContentContainerClass = require('./no-keyboard-aware-content-container-class');
const noLongBlockComment = require('./no-long-block-comment');
const noSetStateInEffectWrapper = require('./no-set-state-in-effect-wrapper');
const preferUseEffectEvent = require('./prefer-use-effect-event');
const noRenderPhaseSetState = require('./no-render-phase-set-state');
const preferEarlyReturn = require('./prefer-early-return');
const noPlatformSuffixImport = require('./no-platform-suffix-import');
const noFunctionStyle = require('./no-function-style');
const { createHash } = require('node:crypto');
const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');

// ESLint's cache knows a plugin by its name and version, not by its rule code. The version is a
// hash of this folder, so editing a rule lints every file again.
const sources = createHash('sha1');
for (const file of readdirSync(__dirname).sort()) {
  if (file.endsWith('.js')) {
    sources.update(readFileSync(path.join(__dirname, file)));
  }
}

module.exports = {
  meta: { name: 'eslint-plugin-local', version: sources.digest('hex') },
  rules: {
    'no-jsx-logical-expression': noJsxLogical,
    'prefer-react-lazy': preferReactLazy,
    'no-react-lazy': noReactLazy,
    'no-theme-import': noThemeImport,
    'require-sub-modal-cleanup': requireSubModalCleanup,
    'close-host-after-nested-modals': closeHostAfterNestedModals,
    'no-sibling-modals': noSiblingModals,
    'no-keyboard-aware-content-container-class': noKeyboardAwareContentContainerClass,
    'no-long-block-comment': noLongBlockComment,
    'no-set-state-in-effect-wrapper': noSetStateInEffectWrapper,
    'prefer-use-effect-event': preferUseEffectEvent,
    'no-render-phase-set-state': noRenderPhaseSetState,
    'prefer-early-return': preferEarlyReturn,
    'no-platform-suffix-import': noPlatformSuffixImport,
    'no-function-style': noFunctionStyle,
  },
};
