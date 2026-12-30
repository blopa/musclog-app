import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type Meal from '@/database/models/Meal';
import { withMealTotals } from '@/database/services/mealResolution';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import type { MacroGrams } from '@/utils/dominantMacro';
import { normalizeExerciseText } from '@/utils/exerciseSearch';
import { spokenWords } from '@/utils/textTokens';

export type MealTagId = 'breakfast' | 'dinner' | 'high-protein' | 'keto' | 'lunch' | 'vegetarian';

export type MealTag = { id: MealTagId; label: string };

export type MealCardData = {
  isFavorite: boolean;
  id: string;
  title: string;
  tags: MealTag[];
  calories: number;
  imageUrl?: string;
  macroGrams: MacroGrams;
};

const MEAL_TAG_LABEL_KEYS: Record<MealTagId, string> = {
  breakfast: 'meals.tags.breakfast',
  dinner: 'meals.tags.dinner',
  'high-protein': 'meals.tags.highProtein',
  keto: 'meals.tags.ketoFriendly',
  lunch: 'meals.tags.lunch',
  vegetarian: 'meals.tags.vegetarian',
};

const tagWords = (words: string) => spokenWords(normalizeExerciseText(words));

const VEGETARIAN_WORDS = tagWords(
  'vegetariano vegetariana vegetarisch vegetarische végétarien végétarienne wegetariański ' +
    'wegetariańska wegetariańskie вегетарианский вегетарианская вегетарианское vejetaryen'
);
const EGG_WORDS = tagWords(
  'egg eggs veggie huevo huevos ovo ovos ei eier eieren rührei œuf œufs oeuf oeufs uovo uova ' +
    'jajko jajka jajek jajecznica яйцо яйца яиц яичница yumurta'
);
const MEAT_WORDS = tagWords(
  'meat beef pork ham veal lamb duck fish tuna cod ribs res pato atún atum bacalao bacalhau ' +
    'vis eend thon porc veau canard lard manzo maiale vitello agnello anatra tonno pesce ' +
    'ryba ryby rybą kaczka фарш фаршем рыба рыбой dana kıyma etli balık balığı ördek'
);
const MEAT_PREFIXES = [
  ...tagWords(
    'chicken turkey salmon steak bacon sausage chorizo salami pepperoni prosciutto meatball ' +
      'mince shrimp prawn anchov ' +
      'pollo pavo cerdo carne ternera cordero jamón tocino salchicha gamba ' +
      'frango peru porco presunto linguiça salsicha salmão camarão ' +
      'kip kalkoen rund varken gehakt spek worst zalm tonijn garnal ' +
      'hähnchen huhn hühn pute rind schwein hack schinken speck wurst fleisch lachs thunfisch ' +
      'poulet dinde boeuf bœuf viande jambon saucisse saumon crevette ' +
      'tacchino salsiccia salmone gamber ' +
      'kurczak indyk wołowin wieprzowin mięs szynk boczek kiełbas łosoś tuńczyk krewet ' +
      'курин курица индейк говядин свинин мяс ветчин бекон колбас лосос тунец тунц кревет ' +
      'tavuk hindi sığır kuzu sucuk sosis somon karides'
  ),
];
const MEAT_SUFFIXES = [...tagWords('fleisch schinken wurst speck vlees worst spek burger')];

const isMeatWord = (word: string) =>
  MEAT_WORDS.has(word) ||
  MEAT_PREFIXES.some((prefix) => word.startsWith(prefix)) ||
  MEAT_SUFFIXES.some((suffix) => word.endsWith(suffix));

function isVegetarianText(text: string): boolean {
  const normalized = normalizeExerciseText(text);
  const words = normalized.split(' ');

  if (normalized.includes('vegetarian') || words.some((word) => VEGETARIAN_WORDS.has(word))) {
    return true;
  }

  return words.some((word) => EGG_WORDS.has(word)) && !words.some(isMeatWord);
}

const tagPhrases = (phrases: readonly string[]) =>
  phrases.map((phrase) => ` ${normalizeExerciseText(phrase)} `);

const MEAL_WORDS = [
  {
    tag: 'breakfast',
    english: ['breakfast', 'oatmeal', 'toast'],
    phrases: tagPhrases([
      ...['desayuno', 'café da manhã', 'pequeno almoço', 'ontbijt', 'frühstück'],
      ...['petit déjeuner', 'colazione', 'śniadanie', 'завтрак', 'kahvaltı'],
      ...['avena', 'aveia', 'havermout', 'haferbrei', 'porridge', 'owsianka', 'овсянка', 'yulaf'],
      ...['tostada', 'tostadas', 'torrada', 'torradas', 'tost', 'тост'],
    ]),
  },
  {
    tag: 'lunch',
    english: ['lunch', 'bowl'],
    phrases: tagPhrases([
      ...['almuerzo', 'almoço', 'mittagessen', 'déjeuner', 'pranzo', 'obiad', 'обед'],
      ...['öğle yemeği', 'cuenco', 'tigela', 'schüssel', 'bol', 'ciotola', 'miska', 'боул'],
    ]),
  },
  {
    tag: 'dinner',
    english: ['dinner', 'salad'],
    phrases: tagPhrases([
      ...['cena', 'jantar', 'avondeten', 'abendessen', 'dîner', 'kolacja', 'ужин'],
      ...['akşam yemeği', 'ensalada', 'salada', 'salade', 'salat', 'insalata', 'sałatka'],
      ...['салат', 'salata'],
    ]),
  },
] as const;

function mealTagOfName(name: string): 'breakfast' | 'lunch' | 'dinner' | undefined {
  const lowerName = name.toLowerCase();
  const padded = ` ${normalizeExerciseText(name)} `;

  return MEAL_WORDS.find(
    ({ english, phrases }) =>
      english.some((word) => lowerName.includes(word)) ||
      phrases.some((phrase) => padded.includes(phrase))
  )?.tag;
}

const deriveTags = (
  nutrients: { protein: number; carbs: number; fat: number },
  name: string,
  t: TFunction,
  description?: string
): MealTag[] => {
  const ids: MealTagId[] = [];

  if (nutrients.protein >= 40) {
    ids.push('high-protein');
  }

  if (nutrients.carbs < 20) {
    ids.push('keto');
  }

  if (isVegetarianText(`${name} ${description || ''}`)) {
    ids.push('vegetarian');
  }

  const mealTag = mealTagOfName(name);
  if (mealTag) {
    ids.push(mealTag);
  }

  return ids.map((id) => ({ id, label: t(MEAL_TAG_LABEL_KEYS[id]) }));
};

type MealWithTotals = Awaited<ReturnType<typeof withMealTotals<Meal>>>[number];

const NO_TOTALS: MealWithTotals[] = [];

const readMealTotals = async (meals: Meal[]): Promise<MealWithTotals[]> =>
  meals.length === 0 ? NO_TOTALS : withMealTotals(meals);

export function useMealCards(meals: Meal[], isLoading: boolean) {
  const { t } = useTranslation();
  const { previous: mealTotals, isLoading: isTransforming } = useKeyedAsync(
    isLoading ? null : meals,
    readMealTotals,
    NO_TOTALS,
    { scope: 'MyMealsModal.transformMeals' }
  );
  const mealCardsData = useMemo<MealCardData[]>(
    () =>
      mealTotals.map(({ meal, totals }) => ({
        id: meal.id,
        isFavorite: meal.isFavorite,
        title: meal.name ?? t('meals.untitledMeal'),
        tags: deriveTags(totals, meal.name ?? '', t, meal.description),
        calories: totals.calories,
        imageUrl: meal.imageUrl ?? undefined,
        macroGrams: totals,
      })),
    [mealTotals, t]
  );

  return { mealCardsData, isTransforming };
}
