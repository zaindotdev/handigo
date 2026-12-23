const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = withNativewind(getDefaultConfig(__dirname));

const wrapped = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const fromExpoAsset = /[\\/]expo-asset[\\/]/.test(context.originModulePath);

  // react-native-css's wrapper drops AssetRegistry, which expo-asset needs.
  // Remove this once react-native-css exports it.
  if (platform !== "web" && moduleName === "react-native" && fromExpoAsset) {
    return context.resolveRequest(context, moduleName, platform);
  }

  return (wrapped ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
