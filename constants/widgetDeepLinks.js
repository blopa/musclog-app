'use strict';

const WIDGET_URL_SCHEME = 'com.werules.logger';

const WIDGET_ACTIONS = Object.freeze({
  Nutrition: 'open-nutrition',
  SmartCamera: 'open-camera',
  Cycle: 'open-cycle',
  ActivityHeatmap: 'open-home',
  LogFood: 'open-add-food',
});

/**
 * Build the deep-link URL for a widget action.
 * @param {string} action
 * @returns {string}
 */
function widgetActionUrl(action) {
  return `${WIDGET_URL_SCHEME}://?action=${action}`;
}

module.exports = {
  WIDGET_ACTIONS,
  WIDGET_URL_SCHEME,
  widgetActionUrl,
};
