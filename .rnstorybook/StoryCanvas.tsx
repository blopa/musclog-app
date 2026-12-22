import { createInstance } from 'i18next';
import { colorScheme } from 'nativewind';
import { type ReactNode, useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { MemphisBackground } from '@/components/skin/MemphisBackground';
import { Switch } from '@/components/theme/Switch';
import { THEME_IDS, type ThemeId } from '@/constants/settings';
import { ThemeScope } from '@/context/ThemeContext';
import { useTheme, useThemeMode } from '@/hooks/useTheme';
import common from '@/lang/locales/en-us/common.json';
import cycle from '@/lang/locales/en-us/cycle.json';
import food from '@/lang/locales/en-us/food.json';
import foodSearch from '@/lang/locales/en-us/foodSearch.json';
import nutrition from '@/lang/locales/en-us/nutrition.json';
import portionSizes from '@/lang/locales/en-us/portionSizes.json';
import workoutSession from '@/lang/locales/en-us/workoutSession.json';
import workoutSummary from '@/lang/locales/en-us/workoutSummary.json';

const i18n = createInstance();
void i18n.init({
  lng: 'en-US',
  fallbackLng: 'en-US',
  resources: {
    'en-US': {
      translation: {
        ...common,
        ...cycle,
        ...food,
        ...foodSearch,
        ...nutrition,
        ...portionSizes,
        ...workoutSummary,
        ...workoutSession,
      },
    },
  },
  interpolation: { escapeValue: false },
  initAsync: false,
});

function CanvasBody({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const mode = useThemeMode();
  useEffect(() => {
    colorScheme.set(mode);
    return () => colorScheme.set('system');
  }, [mode]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background.primary }}>
      <MemphisBackground repeat />
      <ScrollView contentContainerStyle={{ padding: 16, flexGrow: 1 }}>{children}</ScrollView>
    </View>
  );
}

export function StoryCanvas({ children }: { children: ReactNode }) {
  const [themeId, setThemeId] = useState<ThemeId>('kinetic-scope');
  const [plated, setPlated] = useState(true);
  const [background, setBackground] = useState(true);
  const currentIndex = THEME_IDS.indexOf(themeId);
  const nextTheme = () => setThemeId(THEME_IDS[(currentIndex + 1) % THEME_IDS.length]);

  return (
    <I18nextProvider i18n={i18n}>
      <ThemeScope themeId={themeId} isPlated={plated} hasBackground={background}>
        <CanvasBody>
          <View style={{ gap: 8, marginBottom: 20 }}>
            <Text className="text-sm font-bold text-text-primary">Story preview</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next Musclog theme"
              onPress={nextTheme}
            >
              <Text className="text-sm text-text-primary">{themeId} ›</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text className="text-sm text-text-primary">Plated</Text>
                <Switch
                  value={plated}
                  onValueChange={setPlated}
                  accessibilityLabel="Preview Plated"
                />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text className="text-sm text-text-primary">Background</Text>
                <Switch
                  value={background}
                  onValueChange={setBackground}
                  accessibilityLabel="Preview background"
                />
              </View>
            </View>
          </View>
          {children}
        </CanvasBody>
      </ThemeScope>
    </I18nextProvider>
  );
}
