const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const separator = String.raw`[\\/]`;
const root = path.resolve(__dirname).split(path.sep)
  .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(separator);

// The native tree also holds this checkout's Gradle, SDK and npm caches.
// None of those files belong to the JavaScript dependency graph.
config.resolver.blockList = [
  ...[].concat(config.resolver.blockList ?? []),
  new RegExp(`^${root}${separator}(?:android|coverage)(?:${separator}|$)`),
  // The local AVD and temporary npm cache contain no Metro modules.
  new RegExp(`^${root}${separator}\\.expo${separator}(?:avd|static-tmp)(?:${separator}|$)`),
  // Gradle also generates files inside native npm packages during a build.
  /[\\/]node_modules[\\/].*?[\\/]android[\\/](?:build|\.cxx|\.gradle)(?:[\\/]|$)/,
];

module.exports = config;
