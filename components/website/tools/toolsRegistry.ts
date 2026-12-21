import websiteRoutes from '@/components/website/websiteRoutes.json';

export const TOOLS = [
  { key: 'oneRepMax', routeKey: 'toolOneRepMax', group: 'strength' },
  { key: 'plateCalculator', routeKey: 'toolPlateCalculator', group: 'strength' },
  { key: 'strengthLevel', routeKey: 'toolStrengthLevel', group: 'strength' },
  { key: 'warmUpCalculator', routeKey: 'toolWarmUpCalculator', group: 'strength' },
  { key: 'rpeChart', routeKey: 'toolRpeChart', group: 'training' },
  { key: 'proteinCalculator', routeKey: 'toolProteinCalculator', group: 'nutrition' },
  { key: 'calorieDeficit', routeKey: 'toolCalorieDeficit', group: 'nutrition' },
  { key: 'netCarbs', routeKey: 'toolNetCarbs', group: 'nutrition' },
  { key: 'progressiveOverload', routeKey: 'toolProgressiveOverload', group: 'training' },
  { key: 'deloadCalculator', routeKey: 'toolDeloadCalculator', group: 'training' },
  { key: 'workoutLogTemplate', routeKey: 'toolWorkoutLogTemplate', group: 'training' },
  { key: 'nutritionLogTemplate', routeKey: 'toolNutritionLogTemplate', group: 'nutrition' },
  { key: 'workoutBuilder', routeKey: 'toolWorkoutBuilder', group: 'training' },
] as const;

export const TOOL_GROUPS = ['strength', 'training', 'nutrition'] as const;
export type ToolGroup = (typeof TOOL_GROUPS)[number];

export type ToolKey = (typeof TOOLS)[number]['key'];
export type ToolRouteKey = (typeof TOOLS)[number]['routeKey'];

export function toolPath(key: ToolKey): string {
  const tool = TOOLS.find((entry) => entry.key === key)!;
  return websiteRoutes[tool.routeKey].path;
}

export function stripSiteName(title: string): string {
  return title.replace(/\s*\|\s*Musclog\s*$/, '');
}
