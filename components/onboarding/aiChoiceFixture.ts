import { createContext } from 'react';

export const AiChoiceFixtureContext = createContext<{ freeTierAvailable: boolean } | null>(null);
