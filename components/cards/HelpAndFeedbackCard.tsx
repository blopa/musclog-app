import { Bug, Heart, Lightbulb, Mail, MessageCircle, Star } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { SupporterModal } from '@/components/modals/SupporterModal';
import { GOOGLE_PLAY_URL } from '@/components/website/storeLinks';
import { DISCORD_INVITE_URL } from '@/constants/misc';
import { useSnackbar } from '@/context/SnackbarContext';
import { useSupporterRecord } from '@/hooks/useSupporter';
import { useTheme } from '@/hooks/useTheme';
import { getAppBuildInfo } from '@/utils/appBuildInfo';
import { buildIssueUrl, buildSupportMailto, type FeedbackEnvironment } from '@/utils/feedbackLinks';
import {
  isSupporterSellingEnabled,
  isSupporterStoreAvailable,
} from '@/utils/supporter/supporterAvailability';

import { SettingsCard } from './SettingsCard';

/**
 * One place to report a bug, ask for a feature, join the community or email support. Every route
 * is a link the user's own browser or mail app opens with the version, platform and language
 * pre-filled — nothing is sent from here, and nothing about the person is included.
 */
export function HelpAndFeedbackCard() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [isSupporterVisible, setIsSupporterVisible] = useState(false);
  const isSupporter = useSupporterRecord()?.owned === true;

  const open = (url: string) => {
    Linking.openURL(url).catch(() =>
      showSnackbar('error', t('settings.helpAndFeedback.openFailed'))
    );
  };

  const environment = (): FeedbackEnvironment => ({
    ...getAppBuildInfo(),
    locale: i18n.resolvedLanguage ?? i18n.language,
  });

  const item = (
    icon: BottomPopUpMenuItem['icon'],
    title: string,
    description: string,
    onPress: () => void
  ): BottomPopUpMenuItem => ({
    icon,
    iconColor: theme.colors.accent.primary,
    title,
    description,
    onPress,
  });

  // The one way in to the supporter screen. It stays while buying is off (iOS before its release,
  // or the kill switch), because Restore and the badge settings live there.
  const supporterHint = () => {
    if (isSupporter) {
      return t('supporter.row.thanksSubtitle');
    }

    return isSupporterSellingEnabled()
      ? t('supporter.row.subtitle')
      : t('supporter.row.restoreSubtitle');
  };

  const discordUrl = DISCORD_INVITE_URL;
  const items: BottomPopUpMenuItem[] = [
    item(
      Bug,
      t('settings.helpAndFeedback.reportBug'),
      t('settings.helpAndFeedback.githubHint'),
      () => open(buildIssueUrl('bug', environment()))
    ),
    item(
      Lightbulb,
      t('settings.helpAndFeedback.requestFeature'),
      t('settings.helpAndFeedback.githubHint'),
      () => open(buildIssueUrl('feature', environment()))
    ),
    // No community server yet: the item simply does not exist until there is an invite.
    ...(discordUrl
      ? [
          item(
            MessageCircle,
            t('settings.helpAndFeedback.community'),
            t('settings.helpAndFeedback.communityHint'),
            () => open(discordUrl)
          ),
        ]
      : []),
    // The iOS build is TestFlight-only, so there is no public listing to rate yet. A button opens
    // the store page (Google's guidance); only the idle-moment prompt uses `requestReview()`.
    ...(Platform.OS === 'ios'
      ? []
      : [
          item(
            Star,
            t('settings.helpAndFeedback.rate'),
            t('settings.helpAndFeedback.rateHint'),
            () => open(GOOGLE_PLAY_URL)
          ),
        ]),
    item(Mail, t('settings.helpAndFeedback.email'), t('settings.helpAndFeedback.emailHint'), () =>
      open(buildSupportMailto(environment()))
    ),
    // Last, so it is found by someone looking and never pushed at anyone.
    ...(isSupporterStoreAvailable()
      ? [item(Heart, t('supporter.row.title'), supporterHint(), () => setIsSupporterVisible(true))]
      : []),
  ];

  return (
    <>
      <SettingsCard
        icon={<MessageCircle size={theme.iconSize['2xl']} color={theme.colors.accent.primary} />}
        title={t('settings.helpAndFeedback.title')}
        subtitle={t('settings.helpAndFeedback.subtitle')}
        onPress={() => setIsMenuVisible(true)}
      />
      <BottomPopUpMenu
        visible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        title={t('settings.helpAndFeedback.title')}
        items={items}
      />
      {/* The menu closes before this opens, so the two are never up together. */}
      {/* eslint-disable-next-line local/no-sibling-modals */}
      <SupporterModal visible={isSupporterVisible} onClose={() => setIsSupporterVisible(false)} />
    </>
  );
}
