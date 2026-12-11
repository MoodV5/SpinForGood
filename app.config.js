module.exports = ({ config }) => {
  if (process.env.SPINFORGOOD_EXPO_GO_PREVIEW === '1') {
    return {
      ...config,
      runtimeVersion: { policy: 'sdkVersion' },
    };
  }

  return config;
};
