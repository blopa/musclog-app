import { createWidget } from 'expo-widgets';

import { AndroidShortcutTile } from './AndroidShortcutTile';
import { INITIAL_CAMERA_SNAPSHOT } from './widgetSnapshot';

export default createWidget('SmartCamera', AndroidShortcutTile, INITIAL_CAMERA_SNAPSHOT);
