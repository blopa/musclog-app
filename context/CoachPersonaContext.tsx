import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ImageSourcePropType } from 'react-native';

import {
  coachDisplayName,
  type CoachPersonaId,
  type CustomCoachPersona,
  providerSupportsPersona,
  resolveCoachPersona,
} from '@/constants/coachPersonas';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { coachAvatarSource } from '@/utils/coachPersonaAvatar';

export type CoachPersonaContextType = {
  id: CoachPersonaId;
  name: string;
  avatarSource: ImageSourcePropType;
  selectedId: CoachPersonaId;
  custom: CustomCoachPersona;
  canChoose: boolean;
};

const CoachPersonaContext = createContext<CoachPersonaContextType | null>(null);

export function CoachPersonaProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { coachPersona, aiProvider } = useSettings();
  const [custom, setCustom] = useState<CustomCoachPersona>(
    SETTINGS.coachCustomPersona.defaultValue
  );

  useEffect(() => {
    const subscription = SettingsService.observe(SETTINGS.coachCustomPersona).subscribe({
      next: setCustom,
      error: (error: Error) => console.error('Error observing custom coach persona:', error),
    });

    return () => subscription.unsubscribe();
  }, []);

  const value = useMemo<CoachPersonaContextType>(() => {
    const resolved = resolveCoachPersona({ id: coachPersona, custom, provider: aiProvider });

    return {
      id: resolved.id,
      name: coachDisplayName(resolved, t),
      avatarSource: coachAvatarSource(resolved.id, resolved.avatar),
      selectedId: coachPersona,
      custom,
      canChoose: providerSupportsPersona(aiProvider),
    };
  }, [coachPersona, custom, aiProvider, t]);

  return <CoachPersonaContext.Provider value={value}>{children}</CoachPersonaContext.Provider>;
}

export function useCoachPersona(): CoachPersonaContextType {
  const context = useContext(CoachPersonaContext);
  if (!context) {
    throw new Error('useCoachPersona must be used within a CoachPersonaProvider');
  }

  return context;
}
