import { MenuList } from 'platework/src/components/MenuList';
import { ComponentType, ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { BottomPopUp } from './BottomPopUp';

export type BottomPopUpMenuItem = {
  icon: ComponentType<{ size: number; color: string }>;
  iconBgColor?: never;
  iconColor?: string;
  title: string;
  description?: string;
  titleColor?: string;
  showChevron?: boolean;
  selected?: boolean;
  testID?: string;
  onPress: () => void;
  keepOpenOnPress?: boolean;
};

type BottomPopUpMenuProps = {
  visible: boolean;
  onClose?: () => void;
  title: string;
  subtitle?: string;
  items?: BottomPopUpMenuItem[];
  children?: ReactNode;
  nestedModals?: ReactNode;
  footer?: ReactNode;
  maxHeight?: number | 'auto' | `${number}%`;
  headerIcon?: ReactNode;
  fullWidthItems?: boolean;
  scrollable?: boolean;
  isLoading?: boolean;
  loadingTitle?: string;
  modalOrigin?: string;
};

export function BottomPopUpMenu({
  visible,
  onClose,
  title,
  subtitle,
  items,
  children,
  nestedModals,
  footer,
  maxHeight,
  headerIcon,
  scrollable = true,
  isLoading = false,
  loadingTitle,
  modalOrigin,
}: BottomPopUpMenuProps) {
  const theme = useTheme();
  return (
    <BottomPopUp
      modalOrigin={modalOrigin}
      visible={visible}
      onClose={isLoading ? undefined : onClose}
      title={title}
      subtitle={subtitle}
      maxHeight={maxHeight}
      headerIcon={headerIcon}
      footer={footer}
      nestedModals={nestedModals}
      scrollable={scrollable}
    >
      {isLoading ? (
        <View className="items-center justify-center p-12">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          {loadingTitle ? (
            <Text className="mt-4 text-center text-lg font-semibold text-text-primary">
              {loadingTitle}
            </Text>
          ) : null}
        </View>
      ) : (
        children ||
        (items && (
          <View
            style={{
              marginHorizontal: -theme.spacing.padding.xl,
              marginTop: -theme.spacing.padding.md,
            }}
          >
            <MenuList
              items={items.map((item) => ({
                icon: item.icon,
                title: item.title,
                description: item.description,
                titleColor: item.titleColor,
                destructive:
                  item.titleColor === theme.colors.status.error ||
                  item.iconColor === theme.colors.status.error,
                showChevron: item.showChevron,
                selected: item.selected,
                testID: item.testID,
                onPress: () => {
                  if (!item.keepOpenOnPress) {
                    onClose?.();
                  }

                  item.onPress();
                },
              }))}
            />
          </View>
        ))
      )}
    </BottomPopUp>
  );
}
