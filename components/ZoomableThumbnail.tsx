import { ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { ZoomableImageModal } from './ZoomableImageModal';

type ZoomableThumbnailProps = {
  uri: string | null | undefined;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function ZoomableThumbnail({ uri, children, style }: ZoomableThumbnailProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  if (!uri) {
    return <>{children}</>;
  }

  return (
    <>
      <Pressable
        onPress={() => setIsOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={t('imageViewer.open')}
        style={style}
      >
        {children}
      </Pressable>
      {isOpen ? (
        <ZoomableImageModal visible={isOpen} onClose={() => setIsOpen(false)} uri={uri} />
      ) : null}
    </>
  );
}
