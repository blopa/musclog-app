import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { FittedText } from 'platework/src/components/FittedText';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import type { WhatsNewBlock } from '@/utils/whatsNew/schema';

import { whatsNewIcons } from './whatsNewIcons';

const TRACK_WIDTH = 56;
const CIRCLE_SIZE = 40;

export function WhatsNewSteps({ block }: { block: Extract<WhatsNewBlock, { type: 'steps' }> }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const start = block.items.findIndex((item) => item.highlight);

  return (
    <View className="gap-4">
      <View className="gap-2">
        <FittedText
          accessibilityRole="header"
          size={30}
          minSize={24}
          className="text-3xl font-bold text-text-primary"
        >
          {t(block.titleKey)}
        </FittedText>
        <FittedText size={16} minSize={14} className="text-base text-text-secondary">
          {t(block.descriptionKey)}
        </FittedText>
      </View>
      <SkinBox className="rounded-card bg-bg-tint p-3">
        {block.items.map((item, index) => {
          const Icon = whatsNewIcons[item.icon];
          const size = item.highlight ? TRACK_WIDTH : CIRCLE_SIZE;
          const Chevron = index <= start ? ChevronUp : ChevronDown;

          return (
            <Fragment key={item.id}>
              {index > 0 ? (
                <View className="items-center" style={{ width: TRACK_WIDTH }}>
                  <Chevron size={theme.iconSize.md} color={theme.colors.text.tertiary} />
                </View>
              ) : null}
              <View className="flex-row items-center gap-4">
                <View className="items-center" style={{ width: TRACK_WIDTH }}>
                  <View
                    className={`items-center justify-center rounded-full ${
                      item.highlight ? 'bg-accent-primary' : 'bg-tint-primary-strong'
                    }`}
                    style={{ width: size, height: size }}
                  >
                    <Icon
                      size={item.highlight ? theme.iconSize['2xl'] : theme.iconSize.md}
                      color={
                        item.highlight ? theme.colors.text.onAccent : theme.colors.accent.primary
                      }
                    />
                  </View>
                </View>
                <View className="min-w-0 flex-1 gap-1">
                  <FittedText
                    size={item.highlight ? 20 : 16}
                    minSize={14}
                    className={`font-semibold text-text-primary ${
                      item.highlight ? 'text-xl' : 'text-base'
                    }`}
                  >
                    {t(item.labelKey)}
                  </FittedText>
                  <FittedText size={14} minSize={12} className="text-sm text-text-secondary">
                    {t(item.descriptionKey)}
                  </FittedText>
                </View>
              </View>
            </Fragment>
          );
        })}
      </SkinBox>
    </View>
  );
}
