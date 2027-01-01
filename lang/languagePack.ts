export type LanguagePack = {
  translation: () => Record<string, unknown>;
  exercises: () => typeof import('../data/exercisesEnUS.json');
  workoutTemplates: () => typeof import('../data/workoutTemplatesEnUS.json');
  foundationFoods?: () => typeof import('../data/foundationFoodsDeDe.json');
  prompts: () => typeof import('../data/en-US/prompts.json');
  appHelp: () => Readonly<Record<string, string>>;
};
