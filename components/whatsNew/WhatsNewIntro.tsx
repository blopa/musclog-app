import { FittedText } from 'platework/src/components/FittedText';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LoggyPose, type LoggyPoseName } from '@/components/LoggyPose';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { pageHeadlineDetailKeys, pageHeadlineKey, type WhatsNewFlow } from '@/utils/whatsNew/flow';

import { WhatsNewHero } from './WhatsNewHero';

const INTRO_POSE_HEIGHT = 144;

const INTRO_POSES: readonly LoggyPoseName[] = ['pointing', 'wave', 'flex', 'default'];

function pickIntroPose(): LoggyPoseName {
  return INTRO_POSES[Math.floor(Math.random() * INTRO_POSES.length)];
}

export function WhatsNewIntro({ flow }: { flow: WhatsNewFlow }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const [pose] = useState(pickIntroPose);
  const { intro } = flow;
  const listPages = !intro?.items || flow.releaseVersions.length > 1;
  const headlines = listPages
    ? flow.pages.flatMap((page) => {
        const key = pageHeadlineKey(page);
        return key ? [{ id: page.key, key, detailKeys: pageHeadlineDetailKeys(page) }] : [];
      })
    : [];

  return (
    <View className="flex-1 justify-center gap-6 py-6">
      {intro ? (
        <WhatsNewHero copy={intro} compact={listPages} />
      ) : (
        <View className="items-center gap-5">
          <LoggyPose pose={pose} height={INTRO_POSE_HEIGHT} />
          <FittedText
            accessibilityRole="header"
            size={36}
            minSize={28}
            className="text-center text-4xl font-bold text-text-primary"
          >
            {t('whatsNew.intro.title')}
          </FittedText>
          <FittedText
            size={18}
            minSize={16}
            className="text-center text-lg leading-7 text-text-secondary"
          >
            {t('whatsNew.intro.description')}
          </FittedText>
        </View>
      )}
      {flow.truncated ? (
        <Text className="text-center text-sm text-text-secondary">
          {t('whatsNew.intro.truncated')}
        </Text>
      ) : null}

      {headlines.length > 0 ? (
        <SkinBox className="gap-3 rounded-card bg-bg-tint p-4">
          <Text className="text-xs font-semibold text-text-secondary">
            {t('whatsNew.intro.inside')}
          </Text>
          {headlines.map((headline, index) => (
            <View key={headline.id} className="flex-row items-start gap-3">
              <View
                className="items-center justify-center rounded-full bg-tint-primary-strong"
                style={{ width: theme.iconSize['2xl'], height: theme.iconSize['2xl'] }}
              >
                <Text className="text-sm font-semibold text-accent-primary">
                  {formatInteger(index + 1)}
                </Text>
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <FittedText
                  size={16}
                  minSize={14}
                  className="text-base font-semibold text-text-primary"
                >
                  {t(headline.key)}
                </FittedText>
                {headline.detailKeys.length > 0 ? (
                  <FittedText size={14} minSize={12} className="text-sm text-text-secondary">
                    {headline.detailKeys
                      .map((key) => t(key))
                      .reduce((first, second) => t('common.joinDot', { first, second }))}
                  </FittedText>
                ) : null}
              </View>
            </View>
          ))}
        </SkinBox>
      ) : null}
    </View>
  );
}
