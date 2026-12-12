import { createContext } from 'react';
import type { ViewStyle } from 'react-native';

export const RestoredInkContext = createContext<ViewStyle | null>(null);
