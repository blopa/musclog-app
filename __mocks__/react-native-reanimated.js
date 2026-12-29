// `react-native-reanimated` ships ESM and needs a native runtime.
const React = require('react');
const { Text, View } = require('react-native');
const identity = (value) => value;

module.exports = {
  __esModule: true,
  default: { Text, View },
  cancelAnimation: () => {},
  Easing: { ease: identity, inOut: identity },
  interpolateColor: (value, input, output) => output[0],
  LayoutAnimationConfig: ({ children }) => children,
  ReduceMotion: { Always: 'always', Never: 'never', System: 'system' },
  useSharedValue: (initial) => {
    const [shared] = React.useState(() => ({
      value: initial,
      get() {
        return this.value;
      },
      set(next) {
        this.value = next;
      },
    }));

    return shared;
  },
  useAnimatedStyle: () => ({}),
  useReducedMotion: () => false,
  FadeIn: { duration: () => undefined },
  FadeOut: { duration: () => undefined },
  withDelay: (_delay, animation) => animation,
  withRepeat: identity,
  withSpring: identity,
  withTiming: identity,
};
