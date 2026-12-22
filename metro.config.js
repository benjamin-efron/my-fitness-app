const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Co-located test files (per the `testing` skill) live inside src/app,
// which Expo Router scans as its route directory. Without this, Metro
// evaluates *.test.tsx to check whether it's a route, executing its
// top-level imports — @testing-library/react-native pulls in Node's
// `console` module, which crashes the on-device bundle.
const testFilePattern = /\.test\.[jt]sx?$/;
const existingBlockList = config.resolver.blockList;
config.resolver.blockList = Array.isArray(existingBlockList)
  ? [...existingBlockList, testFilePattern]
  : existingBlockList
    ? [existingBlockList, testFilePattern]
    : [testFilePattern];

// expo-sqlite runs on web (screenshots, prototypes) from a WebAssembly file.
config.resolver.assetExts.push('wasm');

// expo-sqlite's web build needs SharedArrayBuffer, which browsers only allow on
// pages sent with these headers, so `npx expo start --web` works too. The built
// app is served with the same ones by scripts/serve.py. It doesn't affect iOS.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  return middleware(req, res, next);
};

module.exports = config;
