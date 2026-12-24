import type { ScrollViewProps } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

export const renderKeyboardAwareListScroll = (props: ScrollViewProps) => (
  <KeyboardAwareScrollView {...props} bottomOffset={16} />
);
