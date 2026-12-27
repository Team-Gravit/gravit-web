import { useEffect } from 'react';

import { isBridgeError } from '@/shared/api';

import { registerPushToken } from '../api/register-push-token';

/**
 * 로그인한 사용자가 앱에 들어올 때 이 기기를 푸시 수신 대상으로 등록한다.
 * 토큰은 바뀔 수 있고 서버 등록은 멱등이라 매번 보낸다. 실패해도 화면은 막지 않고 다음 진입에서 다시 시도한다.
 */
export function usePushRegistration() {
  useEffect(() => {
    registerPushToken().catch((error: unknown) => {
      // 푸시가 없는 앱 버전과 Android는 UNSUPPORTED로 응답한다.
      if (isBridgeError(error, 'UNSUPPORTED')) {
        return;
      }

      console.warn('[push] 기기를 등록하지 못했다', error);
    });
  }, []);
}
