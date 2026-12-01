const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Use a custom Babel transformer so ffmpeg.wasm's `import(/* @vite-ignore */)`
// in its web worker is left as a runtime dynamic import instead of rejected by
// Metro's dependency collector. See ./babel-transformer.js.
config.transformer.babelTransformerPath = path.resolve(__dirname, 'babel-transformer.js');

// expo-sqlite's web worker imports its wa-sqlite.wasm as a module; let Metro
// treat .wasm as an asset so the web bundle can resolve it.
config.resolver.assetExts = [...config.resolver.assetExts, 'wasm'];

module.exports = config;