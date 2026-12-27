import { isNativeApp, requestNative } from '@/shared/api';
import { registerFcmToken } from '@/shared/api/generated/fcm-token-api/fcm-token-api';
import { writePushDeviceId } from '@/entities/push-device';

/** 사용자가 알림 권한 창 앞에서 고민하는 시간의 상한. */
const PERMISSION_TIMEOUT_MS = 120_000;

/**
 * 앱에서 FCM 토큰을 받아 현재 사용자의 기기로 서버에 등록한다. 권한을 물은 적이 없으면 권한 창이 뜬다.
 * 브라우저이거나 사용자가 알림을 허용하지 않았으면 등록하지 않는다.
 */
export async function registerPushToken(): Promise<void> {
  if (!isNativeApp()) {
    return;
  }

  const registration = await requestNative(
    'PUSH_REGISTER',
    {},
    { timeoutMs: PERMISSION_TIMEOUT_MS },
  );

  if (registration.status === 'denied') {
    return;
  }

  // 등록 응답을 받지 못해도 서버에는 등록됐을 수 있어, 로그아웃 때 지울 수 있게 먼저 저장한다.
  writePushDeviceId(registration.deviceId);

  const { platform } = await requestNative('APP_INFO', {});

  await registerFcmToken({
    deviceId: registration.deviceId,
    fcmToken: registration.token,
    platform: platform === 'ios' ? 'IOS' : 'ANDROID',
  });
}
