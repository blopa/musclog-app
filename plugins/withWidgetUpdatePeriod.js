const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

// expo-widgets writes `updatePeriodMillis="0"`, so Android never redraws a widget on its own. These
// show a day's figures and their layouts can only drop old ones when something redraws them.
const DATED_WIDGETS = {
  ActivityHeatmap: 'activity_heatmap',
  BalanceScores: 'balance_scores',
  Cycle: 'cycle',
  Nutrition: 'nutrition',
  NutritionCompact: 'nutrition_compact',
};
const UPDATE_PERIOD_MS = 6 * 60 * 60 * 1000;
const PROVIDER_INFO_FILES = Object.values(DATED_WIDGETS).map(
  (name) => `src/main/res/xml/${name}_info.xml`
);

function withUpdatePeriod(xml) {
  const attribute = /android:updatePeriodMillis="\d+"/;
  if (!attribute.test(xml)) {
    throw new Error('The widget provider info has no updatePeriodMillis to set');
  }

  return xml.replace(attribute, `android:updatePeriodMillis="${UPDATE_PERIOD_MS}"`);
}

module.exports = function withWidgetUpdatePeriod(config) {
  return withDangerousMod(config, [
    'android',
    (mod) => {
      for (const file of PROVIDER_INFO_FILES) {
        const target = path.join(mod.modRequest.platformProjectRoot, 'app', file);
        if (!fs.existsSync(target)) {
          throw new Error(`expo-widgets must generate ${file} before withWidgetUpdatePeriod`);
        }

        fs.writeFileSync(target, withUpdatePeriod(fs.readFileSync(target, 'utf8')));
      }

      return mod;
    },
  ]);
};

module.exports.DATED_WIDGETS = DATED_WIDGETS;
module.exports.PROVIDER_INFO_FILES = PROVIDER_INFO_FILES;
module.exports.UPDATE_PERIOD_MS = UPDATE_PERIOD_MS;
module.exports.withUpdatePeriod = withUpdatePeriod;
