// 3D 모델(.glb)을 앱에 묶어 require() 로 불러올 수 있게 한다.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('glb');

module.exports = config;
