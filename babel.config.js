function isBarrelRewriteCaller(caller) {
  return (
    caller?.name === 'metro' &&
    (caller.platform !== 'web' || (caller.isDev === true && !caller.isNodeModule))
  );
}

function isIosBundleCaller(caller) {
  return caller?.name === 'metro' && caller.platform === 'ios';
}

module.exports = function (api) {
  const jest = api.caller((caller) => caller?.name === 'babel-jest');
  const rewriteBarrelImports = api.caller(isBarrelRewriteCaller);
  const stampModalOrigins = api.caller(isIosBundleCaller);

  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
    plugins: [
      // Keep import() inside Jest's CommonJS module registry so provider mocks still work.
      ...(jest ? ['@babel/plugin-transform-dynamic-import'] : []),
      ...(rewriteBarrelImports ? [require.resolve('./scripts/barrelImports')] : []),
      ...(stampModalOrigins ? [require.resolve('./scripts/modalOrigin')] : []),
      ['@babel/plugin-transform-runtime', { helpers: false }],
      'react-native-reanimated/plugin',
    ],
    overrides: [
      {
        // WatermelonDB legacy decorators require TypeScript → decorators → class-properties.
        // isTSX:true is safe here; the codebase uses `as` casts, not legacy `<T>foo` assertions.
        test: (filename) => filename != null && /\.tsx?$/.test(filename),
        plugins: [
          [
            '@babel/plugin-transform-typescript',
            { allowDeclareFields: true, allowNamespaces: true, isTSX: true },
          ],
          ['@babel/plugin-proposal-decorators', { legacy: true }],
          ['@babel/plugin-transform-class-properties', { loose: true }],
          ['@babel/plugin-transform-private-methods', { loose: true }],
        ],
      },
      {
        // React Native JS source uses #privateMethod syntax.
        test: (filename) => filename != null && /\.(js|jsx)$/.test(filename),
        plugins: [['@babel/plugin-transform-private-methods', { loose: true }]],
      },
    ],
  };
};

module.exports.isBarrelRewriteCaller = isBarrelRewriteCaller;
module.exports.isIosBundleCaller = isIosBundleCaller;
