import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LoggyPose, type LoggyPoseName } from '@/components/LoggyPose';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { pageHeadlineDetailKeys, pageHeadlineKey, type WhatsNewFlow } from '@/utils/whatsNew/flow';

import { WhatsNewHero } from './WhatsNewHero';
import { WhatsNewText } from './WhatsNewText';

/** Modest on purpose: an intro that lists the pages already fills the screen. */
const INTRO_POSE_HEIGHT = 144;

/** The poses that can open the tour; one is picked each time it opens. */
const INTRO_POSES: readonly LoggyPoseName[] = ['pointing', 'wave', 'flex', 'default'];

function pickIntroPose(): LoggyPoseName {
  return INTRO_POSES[Math.floor(Math.random() * INTRO_POSES.length)];
}

/**
 * The tour's first page. It is centred in the space the footer leaves, leads with Loggy (a random
 * pose, or the one a release's own intro names) and larger type than the pages after it, and lists
 * what the pages cover, so the person knows what the tour holds before choosing to take it or skip
 * it.
 */
export function WhatsNewIntro({ flow }: { flow: WhatsNewFlow }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  // Lazy initial state: picked once per mount, so a re-render never swaps the pose under the reader.
  const [pose] = useState(pickIntroPose);
  const { intro } = flow;
  // A release whose intro makes its own promises already says what its pages are about; the list
  // is then kept only when the tour also carries pages from older releases it does not mention.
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
        // Loggy is drawn big unless the list of pages follows.
        <WhatsNewHero copy={intro} compact={listPages} />
      ) : (
        <View className="items-center gap-5">
          {/* Loggy opens the tour, and only the first page: every later page keeps its own icon. */}
          <LoggyPose pose={pose} height={INTRO_POSE_HEIGHT} />
          <WhatsNewText
            accessibilityRole="header"
            size={36}
            minSize={28}
            className="text-center text-4xl font-bold text-text-primary"
          >
            {t('whatsNew.intro.title')}
          </WhatsNewText>
          <WhatsNewText
            size={18}
            minSize={16}
            className="text-center text-lg leading-7 text-text-secondary"
          >
            {t('whatsNew.intro.description')}
          </WhatsNewText>
        </View>
      )}
      {flow.truncated ? (
        <Text className="text-center text-sm text-text-secondary">
          {t('whatsNew.intro.truncated')}
        </Text>
      ) : null}

      {headlines.length > 0 ? (
        <View className="gap-3 rounded-card bg-bg-tint p-4">
          <Text className="text-xs font-semibold text-text-secondary">
            {t('whatsNew.intro.inside')}
          </Text>
          {headlines.map((headline, index) => (
            <View key={headline.id} className="flex-row items-start gap-3">
              <View
                className="items-center justify-center rounded-full bg-accent-primary/15"
                style={{ width: theme.iconSize['2xl'], height: theme.iconSize['2xl'] }}
              >
                <Text className="text-sm font-semibold text-accent-primary">
                  {formatInteger(index + 1)}
                </Text>
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <WhatsNewText
                  size={16}
                  minSize={14}
                  className="text-base font-semibold text-text-primary"
                >
                  {t(headline.key)}
                </WhatsNewText>
                {headline.detailKeys.length > 0 ? (
                  <WhatsNewText size={14} minSize={12} className="text-sm text-text-secondary">
                    {headline.detailKeys.map((key) => t(key)).join(' · ')}
                  </WhatsNewText>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
