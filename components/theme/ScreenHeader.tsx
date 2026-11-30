import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import type { AppLockArea, NavItemKey } from '@/constants/settings';
import { useAppLock } from '@/context/AppLockContext';
import { useNavigationItems } from '@/hooks/useNavigationItems';
import { useTheme } from '@/hooks/useTheme';

import { IconButton } from './IconButton';
import { navigateBack, resolveScreenHeaderForm } from './screenHeaderForm';

type ScreenHeaderProps = {
  title: string;
  subtitle?: ReactNode;
  destination?: NavItemKey;
  actions?: ReactNode;
  center?: ReactNode;
  lockArea?: AppLockArea | readonly AppLockArea[];
  testID?: string;
};

export function ScreenHeader({
  title,
  subtitle: subtitleProp,
  destination,
  actions: actionsProp,
  center: centerProp,
  lockArea,
  testID,
}: ScreenHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { rawSlots } = useNavigationItems();
  const { isLocked } = useAppLock();
  const form = resolveScreenHeaderForm(destination, rawSlots);
  const pushed = form === 'pushed';
  const lockedAreas: readonly AppLockArea[] =
    typeof lockArea === 'string' ? [lockArea] : (lockArea ?? []);
  const locked = lockedAreas.some((area) => isLocked(area));
  const subtitle = locked ? null : subtitleProp;
  const actions = locked ? null : actionsProp;
  const center = locked ? null : centerProp;

  return (
    <View
      className={`min-h-14 flex-row items-center gap-2 border-b border-border-light bg-bg-primary py-2 ${pushed ? 'pl-2 pr-4' : 'px-4'}`}
      testID={testID}
    >
      {pushed ? (
        <IconButton
          icon={ArrowLeft}
          variant="ghost"
          accessibilityLabel={t('common.back')}
          onPress={() => navigateBack(router)}
          testID="screen-header-back"
        />
      ) : null}
      {center ? (
        <>
          <Text accessibilityRole="header" className="absolute h-px w-px opacity-0">
            {title}
          </Text>
          <View className="min-w-0 flex-1">{center}</View>
        </>
      ) : (
        <View className="min-w-0 flex-1 py-1">
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
            className={pushed ? 'text-lg font-semibold' : 'text-2xl font-bold'}
            style={{ color: theme.colors.text.primary }}
          >
            {title}
          </Text>
          {typeof subtitle === 'string' ? (
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
              className="mt-0.5 text-sm text-text-secondary"
            >
              {subtitle}
            </Text>
          ) : (
            subtitle
          )}
        </View>
      )}
      {actions ? <View className="flex-row items-center gap-1">{actions}</View> : null}
    </View>
  );
}
