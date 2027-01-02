import { readFileSync } from 'fs';
import { join } from 'path';

const { datedWidgetProviderSource, widgetProviderSource } = require('../withWidgetDeepLinks');
const { WIDGET_ACTIONS } = require('../../constants/widgetDeepLinks');

const packageName = 'com.werules.logger';
const committed = (file: string) =>
  readFileSync(
    join(__dirname, '../../android/app/src/main/java/com/werules/logger', `${file}.kt`),
    'utf8'
  );

const DATED = ['ActivityHeatmap', 'BalanceScores', 'Cycle', 'Nutrition', 'NutritionCompact'];

it.each([
  ['Nutrition', 'open-nutrition'],
  ['SmartCamera', 'open-camera'],
  ['LogFood', 'open-add-food'],
  ['Cycle', 'open-cycle'],
  ['ActivityHeatmap', 'open-home'],
])('routes %s clicks without requiring the JS process', (name, action) => {
  const source = widgetProviderSource(packageName, name, action);
  expect(source).toContain(`class ${name}Provider : `);
  expect(source).toContain(`Uri.parse("com.werules.logger://?action=${action}")`);
  expect(source).toContain('Intent.FLAG_ACTIVITY_NEW_TASK');
  expect(source).toContain(`== "${name}"`);
  expect(source).toContain('== "__expo_widgets_target_0"');
  expect(source).toContain('super.onReceive(context, intent)');
});

it.each(DATED)('%s shows a day’s figures, so it is redrawn after midnight', (name) => {
  expect(widgetProviderSource(packageName, name, 'open-home')).toContain(
    `class ${name}Provider : DatedWidgetProvider("${name}")`
  );
});

it.each(['SmartCamera', 'LogFood'])('%s shows nothing dated and needs no alarm', (name) => {
  expect(widgetProviderSource(packageName, name, 'open-home')).toContain(
    `class ${name}Provider : ExpoWidgetsAppWidgetProvider("${name}")`
  );
});

it('redraws at midnight without an exact alarm, a wake-up or the JS process', () => {
  const source = datedWidgetProviderSource(packageName);

  expect(source).toContain('setWindow(AlarmManager.RTC,');
  expect(source).not.toContain('setExact');
  expect(source).not.toContain('RTC_WAKEUP');
  expect(source).toContain('glanceAppWidget.refresh(');
});

it('also wakes when a stored figure expires before midnight, as a late day start makes it', () => {
  const source = datedWidgetProviderSource(packageName);
  const storage = readFileSync(
    join(
      __dirname,
      '../../node_modules/expo-widgets/android/src/main/java/expo/modules/widgets/WidgetObject.kt'
    ),
    'utf8'
  );

  expect(source).toContain('getSharedPreferences("expo.modules.widgets"');
  expect(source).toContain('"__expo_widgets_${widgetName}_props"');
  expect(source).toContain('optLong("expiresAt"');
  expect(storage).toContain('"__expo_widgets_${name}_props"');
});

it('the committed providers are the ones the plugin writes', () => {
  expect(committed('DatedWidgetProvider')).toBe(datedWidgetProviderSource(packageName));
  for (const [name, action] of Object.entries(WIDGET_ACTIONS)) {
    expect(committed(`${name}Provider`)).toBe(widgetProviderSource(packageName, name, action));
  }
});
