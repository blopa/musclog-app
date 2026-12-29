const path = require('node:path');

const MODAL_COMPONENTS = [
  'BottomPopUp',
  'BottomPopUpMenu',
  'CenteredModal',
  'ConfirmationModal',
  'DatePickerModal',
  'EndWorkoutModal',
  'FullScreenModal',
  'Modal',
  'UserMenuModal',
  'ZoomableImageModal',
];

function originFile(filename) {
  const name = path.basename(filename).replace(/(\.(ios|android|native|web))?\.[tj]sx?$/, '');

  return name === 'index' || name === '_layout' ? path.basename(path.dirname(filename)) : name;
}

// A release build has no readable component names, so the file that renders each modal is written
// into it: utils/modalTelemetry.ts sends it when iOS does not show one.
module.exports = function modalOrigin({ types: t }) {
  return {
    visitor: {
      JSXOpeningElement(elementPath, { filename }) {
        const { name, attributes } = elementPath.node;
        if (
          !MODAL_COMPONENTS.includes(name.name) ||
          !filename ||
          /[\\/]node_modules[\\/]/.test(filename) ||
          attributes.some((attribute) => attribute.name?.name === 'modalOrigin')
        ) {
          return;
        }

        attributes.unshift(
          t.jsxAttribute(
            t.jsxIdentifier('modalOrigin'),
            t.stringLiteral(`${originFile(filename)}:${name.name}`)
          )
        );
      },
    },
  };
};

module.exports.MODAL_COMPONENTS = MODAL_COMPONENTS;
