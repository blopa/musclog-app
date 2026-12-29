import { PlatedChip } from 'platework/src/skin/PlatedChip';
import { isPlated, type ToneName } from 'platework/src/theme/skin';
import { addOpacityToHex } from 'platework/theme/color';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export type ExerciseFact = { caption: string; value: string; tone: ToneName };

type ExerciseFactChipsProps = { facts: ExerciseFact[] };

export function ExerciseFactChips({ facts }: ExerciseFactChipsProps) {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return (
      <View className="mb-4 flex-row flex-wrap gap-3">
        {facts.map((fact, index) => (
          <PlatedChip
            key={fact.caption}
            caption={fact.caption}
            label={fact.value}
            tone={fact.tone}
            index={index}
          />
        ))}
      </View>
    );
  }

  return (
    <View className="mb-6 flex-row flex-wrap gap-3">
      {facts.map((fact, index) => {
        const isLead = index === 0;

        return (
          <View
            key={fact.caption}
            className={`flex-row items-center gap-2 rounded-full px-4 py-2 ${isLead ? 'overflow-hidden' : 'border'}`}
            style={
              isLead
                ? { backgroundColor: theme.colors.accent.primary }
                : {
                    backgroundColor: theme.colors.background.notificationCard,
                    borderColor: theme.colors.background.hairline,
                  }
            }
          >
            <Text
              className="text-xs font-medium"
              style={{
                color: isLead
                  ? addOpacityToHex(theme.colors.text.onAccent, 0.8)
                  : theme.colors.overlay.ink80,
              }}
            >
              {fact.caption}
            </Text>
            <Text
              className="font-bold"
              style={{ color: isLead ? theme.colors.text.onAccent : theme.colors.text.primary }}
            >
              {fact.value}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
