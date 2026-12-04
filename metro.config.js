const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const blockList = config.resolver.blockList ?? [];

// Keep the cold-start Jest suite in src/app without bundling it as a route.
config.resolver.blockList = [
  ...[].concat(blockList),
  /(?:^|[\\/])src[\\/]app[\\/](?:[^\\/]+[\\/])*__tests__(?:[\\/]|$)/,
];

module.exports = config;
