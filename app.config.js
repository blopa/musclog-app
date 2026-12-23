// Only the opt-in app dev server skips Expo Router's HTML rendering pass.
// Website development and production exports keep app.json's static output.
module.exports = ({ config }) => {
  // Storybook has its own entry, so the web catalogue is a single-page bundle.
  if (process.env.STORYBOOK_ENABLED === 'true') {
    return {
      ...config,
      web: { ...config.web, output: 'single' },
      experiments: {
        ...config.experiments,
        baseUrl: process.env.STORYBOOK_BASE_PATH || config.experiments?.baseUrl,
      },
    };
  }

  if (process.env.MUSCLOG_WEB_SPA !== '1' || process.env.NODE_ENV !== 'development') {
    return config;
  }

  return { ...config, web: { ...config.web, output: 'single' } };
};
