export declare const WIDGET_URL_SCHEME = 'com.werules.logger';

export declare const WIDGET_ACTIONS: {
  readonly Nutrition: 'open-nutrition';
  readonly NutritionCompact: 'open-nutrition';
  readonly SmartCamera: 'open-camera';
  readonly Cycle: 'open-cycle';
  readonly ActivityHeatmap: 'open-home';
  readonly LogFood: 'open-add-food';
  readonly BalanceScores: 'open-progress';
};

export type WidgetName = keyof typeof WIDGET_ACTIONS;
export type WidgetAction = (typeof WIDGET_ACTIONS)[WidgetName];

export declare function widgetActionUrl(action: WidgetAction): string;
