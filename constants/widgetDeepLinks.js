'use strict';

const WIDGET_URL_SCHEME = 'com.werules.logger';

const WIDGET_ACTIONS = Object.freeze({
  Nutrition: 'open-nutrition',
  NutritionCompact: 'open-nutrition',
  SmartCamera: 'open-camera',
  Cycle: 'open-cycle',
  ActivityHeatmap: 'open-home',
  LogFood: 'open-add-food',
  BalanceScores: 'open-progress',
});

function widgetActionUrl(action) {
  return `${WIDGET_URL_SCHEME}://?action=${action}`;
}

module.exports = {
  WIDGET_ACTIONS,
  WIDGET_URL_SCHEME,
  widgetActionUrl,
};
