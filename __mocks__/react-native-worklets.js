// `react-native-worklets` ships ESM and needs a native runtime.
module.exports = {
  scheduleOnRN: (callback, ...args) => callback(...args),
};
