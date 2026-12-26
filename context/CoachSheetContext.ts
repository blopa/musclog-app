import { createContext, type ReactNode } from 'react';

export type RenderCoachSheet = (onClose: () => void) => ReactNode;

export const CoachSheetContext = createContext<RenderCoachSheet | null>(null);
