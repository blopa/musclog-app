import { ChevronRight } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { ListGroup } from 'platework/src/components/ListGroup';
import { ListRow } from 'platework/src/components/ListRow';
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

function orderMenuItems(
  items: BottomPopUpMenuItem[],
  isDestructive: (item: BottomPopUpMenuItem) => boolean
): BottomPopUpMenuItem[] {
  return [...items.filter((item) => !isDestructive(item)), ...items.filter(isDestructive)];
}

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
  const isDestructive = (item: BottomPopUpMenuItem) =>
    item.titleColor === theme.colors.status.error || item.iconColor === theme.colors.status.error;

  const trailingFor = (item: BottomPopUpMenuItem) => {
    if (item.selected !== undefined) {
      return item.selected ? undefined : null;
    }

    return item.showChevron ? (
      <ChevronIndicator
        compact
        icon={ChevronRight}
        size={theme.iconSize.sm}
        color={theme.colors.text.tertiary}
      />
    ) : null;
  };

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
            <ListGroup flush>
              {orderMenuItems(items, isDestructive).map((item, index) => (
                <ListRow
                  key={`${item.title}-${index}`}
                  variant="grouped"
                  icon={item.icon}
                  iconColor={isDestructive(item) ? theme.colors.status.error : undefined}
                  title={item.title}
                  titleColor={item.titleColor}
                  subtitle={item.description}
                  selected={item.selected}
                  testID={item.testID}
                  trailing={trailingFor(item)}
                  onPress={() => {
                    if (!item.keepOpenOnPress) {
                      onClose?.();
                    }

                    item.onPress();
                  }}
                />
              ))}
            </ListGroup>
          </View>
        ))
      )}
    </BottomPopUp>
  );
}
