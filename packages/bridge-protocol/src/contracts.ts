/**
 * 웹에서 보낼 수 있는 요청과 네이티브 응답의 payload 계약.
 *
 * 웹과 앱은 서로 다른 시점에 배포된다. 기존 요청의 응답 형태를 바꿔야 하면 새 `type`을
 * 추가한다. 구버전 앱이 모르는 `type`은 `UNSUPPORTED`로 응답한다.
 */
export interface BridgeContracts {
  APP_INFO: {
    request: Record<string, never>;
    result: { platform: 'ios' | 'android'; appVersion: string };
  };
  /**
   * 네이티브 SDK는 제공자 토큰까지만 발급한다. 서비스 세션 토큰으로의 교환은 웹이 맡는다.
   * Google·Kakao는 `idToken`, Naver는 `accessToken`, Apple은 `authorizationCode`를 반환한다.
   */
  AUTH_LOGIN: {
    request: { provider: 'google' | 'kakao' | 'naver' | 'apple' };
    result: { tokenType: 'idToken' | 'accessToken' | 'authorizationCode'; token: string };
  };
  /**
   * 앱 설정 화면을 연다. iOS는 한 번 거부한 권한(마이크 등)을 다시 묻지 못하므로
   * 사용자가 설정에서 직접 켜도록 유도할 때 쓴다.
   */
  OPEN_SETTINGS: {
    request: Record<string, never>;
    result: Record<string, never>;
  };
  /**
   * 알림 권한을 확인하고 FCM 토큰을 발급한다. 물은 적이 없으면 권한 창이 뜬다.
   * 토큰을 서버에 등록하는 일은 로그인 정보가 있는 웹이 맡는다. 푸시가 없는 앱 버전은 `UNSUPPORTED`로 응답한다.
   */
  PUSH_REGISTER: {
    request: Record<string, never>;
    result: { status: 'granted'; token: string; deviceId: string } | { status: 'denied' };
  };
}

export type BridgeRequestType = keyof BridgeContracts;
export type BridgeRequestPayload<T extends BridgeRequestType> = BridgeContracts[T]['request'];
export type BridgeResult<T extends BridgeRequestType> = BridgeContracts[T]['result'];

/**
 * 네이티브가 요청 없이 웹에 보내는 이벤트의 payload 계약.
 *
 * 구버전 앱은 새 이벤트를 보내지 않는다. 웹은 이벤트가 오지 않아도 동작이 깨지지 않게 만든다.
 */
export interface BridgeEvents {
  /**
   * 앱이 백그라운드에서 다시 앞으로 왔다(`AppState`가 `active`).
   * iOS WKWebView는 앱 복귀 때 `visibilitychange`를 보내지 않는 경우가 있어 네이티브가 직접 알린다.
   */
  APP_FOREGROUND: Record<string, never>;
}

export type BridgeEventType = keyof BridgeEvents;
export type BridgeEventPayload<T extends BridgeEventType> = BridgeEvents[T];
