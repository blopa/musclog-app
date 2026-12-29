import { createWidget } from 'expo-widgets';

import { AndroidNutritionCard } from './AndroidNutritionCard';
import { INITIAL_NUTRITION_SNAPSHOT } from './widgetSnapshot';

export default createWidget('NutritionCompact', AndroidNutritionCard, INITIAL_NUTRITION_SNAPSHOT);
