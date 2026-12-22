import * as Linking from 'expo-linking';

import type { BridgeHandlers } from '../create-bridge';

/**
 * 앱 설정 화면(권한 토글이 있는 곳)을 연다.
 * iOS는 한 번 거부한 마이크 권한을 다시 묻지 못해, 사용자가 여기서 직접 켜야 한다.
 */
export const handleOpenSettings: BridgeHandlers['OPEN_SETTINGS'] = async () => {
  await Linking.openSettings();
  return {};
};
