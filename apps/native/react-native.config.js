// Android에는 아직 google-services.json이 없어 Firebase를 iOS에만 연결한다.
module.exports = {
  dependencies: {
    '@react-native-firebase/app': { platforms: { android: null } },
    '@react-native-firebase/messaging': { platforms: { android: null } },
  },
};
