const firebasePlugin = require('@react-native-firebase/app/app.plugin.js');

/**
 * Firebase 설정을 iOS에만 적용한다.
 *
 * 패키지 플러그인은 Android 설정까지 함께 바꾸고, google-services.json이 없으면 Android 빌드를 실패시킨다.
 * Android 푸시를 붙일 때 이 파일과 react-native.config.js를 지우고 패키지 플러그인을 바로 쓴다.
 */
module.exports = (config) => {
  const androidMods = { ...config.mods?.android };
  // Google 로그인이 CocoaPods로 받는 GoogleUtilities를 함께 쓴다. SPM으로 받으면 같은 코드가 두 번 들어간다.
  const withFirebase = firebasePlugin(config, { ios: { disableSPM: true } });

  return { ...withFirebase, mods: { ...withFirebase.mods, android: androidMods } };
};
