import { createWidget } from 'expo-widgets';

import { AndroidShortcutTile } from './AndroidShortcutTile';
import { INITIAL_LOG_FOOD_SNAPSHOT } from './widgetSnapshot';

export default createWidget('LogFood', AndroidShortcutTile, INITIAL_LOG_FOOD_SNAPSHOT);
