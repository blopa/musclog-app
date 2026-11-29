import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import { Chip } from '@/components/theme/Chip';
import { useIsCramped } from '@/hooks/useIsCramped';
import type { WhatsNewBlock } from '@/utils/whatsNew/schema';

import { WhatsNewIconBadge } from './WhatsNewIconBadge';
import { whatsNewIcons } from './whatsNewIcons';
import { WhatsNewText } from './WhatsNewText';

/** Loggy's slot is square: no pose here is wider than it is tall, so none moves the words. */
const STAGE_SIZE = 112;

/**
 * Sentences to try, as speech bubbles around a stage. Tapping one puts it on the stage: Loggy acts
 * it out beside what Musclog would do with it. The stage sits between the two halves of the bubbles
 * so the answer stays on screen wherever a short phone has scrolled. With "Show Loggy" off the
 * sentence's icon stands in, and a cramped window gives the stage's whole width to the words.
 */
export function WhatsNewPhrases({ block }: { block: Extract<WhatsNewBlock, { type: 'phrases' }> }) {
  const { t } = useTranslation();
  const loggyVisible = useLoggyVisible();
  const cramped = useIsCramped();
  const [selectedId, setSelectedId] = useState(block.items[0].id);
  // The stage only ever grows, so a shorter answer never pulls the bubbles up under the finger.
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
        <WhatsNewText
          accessibilityRole="header"
          size={30}
          minSize={24}
          className="text-3xl font-bold text-text-primary"
        >
          {t(block.titleKey)}
        </WhatsNewText>
        <WhatsNewText size={16} minSize={14} className="text-base text-text-secondary">
          {t(block.descriptionKey)}
        </WhatsNewText>
      </View>
      <View accessibilityRole="radiogroup" className="gap-4">
        {bubbles(block.items.slice(0, half))}
        <View
          accessibilityLiveRegion="polite"
          className="flex-row items-center gap-3 rounded-card bg-accent-primary/10 p-3"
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
            <WhatsNewText size={18} minSize={15} className="text-lg font-bold text-text-primary">
              {t(selected.labelKey)}
            </WhatsNewText>
            <WhatsNewText size={14} minSize={12} className="text-sm text-text-primary">
              {t(selected.descriptionKey)}
            </WhatsNewText>
          </View>
        </View>
        {bubbles(block.items.slice(half))}
      </View>
    </View>
  );
}
