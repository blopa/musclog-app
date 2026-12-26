import { useRouter } from 'expo-router';
import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

import { aiSettingsHref } from '@/constants/aiSettingsRoute';
import type { ChatIntention } from '@/constants/chat';
import { CoachSheetContext, type CoachSheetHost } from '@/context/CoachSheetContext';
import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { useSettings } from '@/hooks/useSettings';
import { aiReadiness } from '@/utils/aiReadiness';

import { AINotConfiguredModal } from './modals/AINotConfiguredModal';
import { CoachModal } from './modals/CoachModal';
import MyMealsModal from './modals/MyMealsModal';

export type OpenCoachOptions = {
  composerText?: string;
  intention?: ChatIntention;
};

type CoachContextType = {
  /**
   * Never pass this straight to an `onPress` handler — React Native supplies a
   * `GestureResponderEvent` as the first argument, which would be read as `options`.
   * Wrap it: `() => openCoach()`.
   */
  openCoach: (options?: OpenCoachOptions) => void;
};

const CoachContext = createContext<CoachContextType | undefined>(undefined);

type CoachSheetProps = OpenCoachOptions & { onClose: () => void };

function CoachSheet({ onClose, composerText, intention }: CoachSheetProps) {
  const [showsMyMeals, setShowsMyMeals] = useState(false);

  return showsMyMeals ? (
    <MyMealsModal visible onClose={onClose} />
  ) : (
    <CoachModal
      visible
      onClose={onClose}
      onOpenMyMeals={() => setShowsMyMeals(true)}
      initialComposerText={composerText}
      initialIntention={intention}
    />
  );
}

const coachSheetHost: CoachSheetHost = {
  renderSheet: (onClose) => <CoachSheet onClose={onClose} />,
};

export function CoachProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAiConfigured, aiProvider } = useSettings();
  const onDeviceStatus = useOnDeviceStatus();
  const [notConfiguredVariant, setNotConfiguredVariant] = useState<
    'notConfigured' | 'localNotReady'
  >('notConfigured');
  const [isVisible, setIsVisible] = useState(false);
  const [isNotConfiguredVisible, setIsNotConfiguredVisible] = useState(false);
  const [openOptions, setOpenOptions] = useState<OpenCoachOptions | null>(null);

  const openCoach = useCallback(
    (options?: OpenCoachOptions) => {
      const readiness = aiReadiness({
        isAiConfigured,
        aiProvider,
        onDeviceState: onDeviceStatus.state,
      });
      if (readiness !== 'ready') {
        setNotConfiguredVariant(readiness);
        setIsNotConfiguredVisible(true);
        return;
      }

      setOpenOptions(options ?? null);
      setIsVisible(true);
    },
    [isAiConfigured, aiProvider, onDeviceStatus.state]
  );

  const closeCoach = useCallback(() => {
    setIsVisible(false);
    setOpenOptions(null);
  }, []);

  const contextValue = useMemo(() => ({ openCoach }), [openCoach]);

  return (
    <CoachContext.Provider value={contextValue}>
      <CoachSheetContext.Provider value={coachSheetHost}>
        {children}
        {isVisible ? <CoachSheet onClose={closeCoach} {...openOptions} /> : null}
        <AINotConfiguredModal
          visible={isNotConfiguredVisible}
          variant={notConfiguredVariant}
          onClose={() => setIsNotConfiguredVisible(false)}
          onOpenAISettings={() => {
            setIsNotConfiguredVisible(false);
            router.navigate(aiSettingsHref());
          }}
        />
      </CoachSheetContext.Provider>
    </CoachContext.Provider>
  );
}

export function useCoach() {
  const context = useContext(CoachContext);
  if (context === undefined) {
    throw new Error('useCoach must be used within a CoachProvider');
  }

  return context;
}
