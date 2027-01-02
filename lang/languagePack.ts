type CommonLanguagePack = {
  translation: () => Record<string, unknown>;
  exercises: () => typeof import('../data/exercisesEnUS.json');
  workoutTemplates: () => typeof import('../data/workoutTemplatesEnUS.json');
  prompts: () => typeof import('../data/en-US/prompts.json');
  appHelp: () => Readonly<Record<string, string>>;
};

export type EnglishLanguagePack = CommonLanguagePack;

export type TranslatedLanguagePack = CommonLanguagePack & {
  foundationFoods: () => typeof import('../data/foundationFoodsDeDe.json');
};

export type LanguagePack = EnglishLanguagePack | TranslatedLanguagePack;

export function assertTranslatedPack(pack: LanguagePack, language: string): TranslatedLanguagePack {
  if (!('foundationFoods' in pack)) {
    throw new Error(`${language} is not a translated language pack`);
  }

  return pack;
}
