import { getMessaging, getToken } from '@react-native-firebase/messaging';
import * as Application from 'expo-application';
import * as Notifications from 'expo-notifications';

import type { BridgeHandlers } from '../create-bridge';

// 정하지 않으면 앱을 보고 있을 때 온 알림은 표시되지 않는다.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * 알림 권한을 확인하고 FCM 토큰을 발급한다. 권한을 물은 적이 없으면 iOS 권한 창이 뜬다.
 * 서버 등록에는 로그인 정보가 필요해 토큰만 돌려주고, 등록은 웹이 한다.
 */
export const handlePushRegister: NonNullable<BridgeHandlers['PUSH_REGISTER']> = async () => {
  const { granted } = await Notifications.requestPermissionsAsync();

  if (!granted) {
    return { status: 'denied' };
  }

  const deviceId = await Application.getIosIdForVendorAsync();

  if (!deviceId) {
    // 기기를 재시동하고 잠금을 풀기 전에는 값이 없다.
    throw new Error('기기 식별자를 읽지 못했다');
  }

  return { status: 'granted', token: await getToken(getMessaging()), deviceId };
};
