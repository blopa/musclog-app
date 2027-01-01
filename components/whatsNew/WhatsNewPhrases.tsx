import { Chip } from 'platework/src/components/Chip';
import { FittedText } from 'platework/src/components/FittedText';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import type { WhatsNewBlock } from '@/utils/whatsNew/schema';

import { WhatsNewIconBadge } from './WhatsNewIconBadge';
import { whatsNewIcons } from './whatsNewIcons';

const STAGE_SIZE = 112;

export function WhatsNewPhrases({ block }: { block: Extract<WhatsNewBlock, { type: 'phrases' }> }) {
  const { t } = useTranslation();
  const loggyVisible = useLoggyVisible();
  const cramped = useIsCramped();
  const [selectedId, setSelectedId] = useState(block.items[0].id);
  const [stageHeight, setStageHeight] = useState(0);
  const selected = block.items.find((item) => item.id === selectedId) ?? block.items[0];
  const half = Math.ceil(block.items.length / 2);

  const bubbles = (items: typeof block.items) => (
    <View className="flex-row flex-wrap justify-center gap-2">
      {items.map((item) => (
        <Chip
          key={item.id}
          variant="speech"
          label={t(item.sayKey)}
          icon={cramped ? undefined : whatsNewIcons[item.icon]}
          selected={item.id === selected.id}
          onPress={() => setSelectedId(item.id)}
        />
      ))}
    </View>
  );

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
      <View accessibilityRole="radiogroup" className="gap-4">
        {bubbles(block.items.slice(0, half))}
        <SkinBox
          tone="info"
          accessibilityLiveRegion="polite"
          className="rounded-card bg-tint-primary p-3"
        >
          <View
            className="flex-row items-center gap-3"
            style={{ minHeight: stageHeight }}
            onLayout={(event) => {
              const { height } = event.nativeEvent.layout;
              setStageHeight((previous) => Math.max(previous, Math.ceil(height)));
            }}
          >
            {cramped ? null : (
              <View
                className="items-center justify-center"
                style={{ width: STAGE_SIZE, height: STAGE_SIZE }}
              >
                {loggyVisible ? (
                  <LoggyPose pose={selected.pose} height={STAGE_SIZE} />
                ) : (
                  <WhatsNewIconBadge icon={whatsNewIcons[selected.icon]} />
                )}
              </View>
            )}
            <View className="min-w-0 flex-1 gap-1">
              <FittedText size={18} minSize={15} className="text-lg font-bold text-text-primary">
                {t(selected.labelKey)}
              </FittedText>
              <FittedText size={14} minSize={12} className="text-sm text-text-primary">
                {t(selected.descriptionKey)}
              </FittedText>
            </View>
          </View>
        </SkinBox>
        {bubbles(block.items.slice(half))}
      </View>
    </View>
  );
}
