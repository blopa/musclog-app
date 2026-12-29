import { Platform, ScrollView } from 'react-native';

// iOS: RNGH ScrollView fights SwipeToReturnWrapper's pan gesture; RN's native UIScrollView wins correctly.
export function chipRowScrollView() {
  return Platform.OS === 'ios'
    ? ScrollView
    : (require('react-native-gesture-handler') as typeof import('react-native-gesture-handler'))
        .ScrollView;
}
