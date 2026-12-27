import type { LogoutRequest } from '@/shared/api/generated/model';
import { logout } from '@/shared/api/generated/authtoken-api/authtoken-api';

interface RevokeSessionOptions {
  /** 앱이 저장해 두었던 토큰. 웹은 쿠키가 대신하므로 null이다. */
  refreshToken: string | null;
  /** 푸시 수신 기기로 등록할 때 쓴 식별자. 보내면 서버가 이 기기의 푸시 토큰도 지운다. */
  deviceId: string | null;
}

/**
 * 서버의 refreshToken을 무효화하고 쿠키를 만료시킨다. 결과를 기다리지 않는다.
 *
 * 이 기기의 세션은 호출 전에 이미 끝났으므로, 실패해도 다시 시도하지 않고 기록만 남긴다. (FEAT-080 ADR-5)
 */
export function revokeSession(options: RevokeSessionOptions): void {
  // 세션이 이미 지워져 401을 받아도 재발급할 수 없다. 재발급 재시도에서 뺀다.
  logout(createLogoutBody(options), { skipAuthRefresh: true }).catch((error: unknown) => {
    console.warn('[auth] 로그아웃 요청이 실패했다. 서버 토큰은 만료까지 남는다', error);
  });
}

// 웹은 보낼 값이 없어 본문 없이 호출한다.
function createLogoutBody({
  refreshToken,
  deviceId,
}: RevokeSessionOptions): LogoutRequest | undefined {
  if (!refreshToken && !deviceId) {
    return undefined;
  }

  return {
    ...(refreshToken && { refreshToken }),
    ...(deviceId && { deviceId }),
  };
}
